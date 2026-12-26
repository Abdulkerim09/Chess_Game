#!/usr/bin/python3
"""Satranç: web derlemesini kendi penceresinde açar.

Dosyalar "satranc://oyun/" adresinden sunulur. Adres sabit olduğu için
tarayıcı deposundaki ayarlar (seçilen tasarım vb.) kalıcıdır.
"/api/" ile başlayan istekler yerel ağ oyunları içindir: "/api/lan/" burada
yanıtlanır, "/api/r/" odanın bulunduğu bilgisayara iletilir.
"""
import ipaddress
import json
import mimetypes
import sys
from pathlib import Path

import shiboken6
from PySide6.QtCore import QBuffer, QByteArray, QIODevice, QUrl, QUrlQuery
from PySide6.QtGui import QIcon
from PySide6.QtNetwork import (
    QNetworkAccessManager, QNetworkInterface, QNetworkProxy, QNetworkReply, QNetworkRequest)
from PySide6.QtWebEngineCore import (
    QWebEnginePage, QWebEngineProfile, QWebEngineUrlScheme,
    QWebEngineUrlRequestJob, QWebEngineUrlSchemeHandler)
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import QApplication

import lan

HERE = Path(__file__).resolve().parent
WWW = HERE / "www"
PROFILE = "satranc"
TAILSCALE = ipaddress.ip_network("100.64.0.0/10")


def broadcast_addresses():
    return [entry.broadcast().toString()
            for interface in QNetworkInterface.allInterfaces()
            if interface.flags() & QNetworkInterface.InterfaceFlag.IsRunning
            for entry in interface.addressEntries()
            if not entry.broadcast().isNull()]


def parse_host(text):
    """"192.168.1.5" veya "192.168.1.5:8765"; yalnızca yerel ağ adresleri."""
    address, _, port = text.strip().removeprefix("http://").rstrip("/").partition(":")
    ip = ipaddress.IPv4Address(address)
    if not (ip.is_private or ip in TAILSCALE):
        raise ValueError("not a local address")
    port = int(port or lan.PORT)
    if not 0 < port < 65536:
        raise ValueError("bad port")
    return f"{ip}:{port}"


class Files(QWebEngineUrlSchemeHandler):
    def __init__(self, parent):
        super().__init__(parent)
        self.network = QNetworkAccessManager(self)
        self.network.setProxy(QNetworkProxy(QNetworkProxy.ProxyType.NoProxy))
        self.server = None
        self.finder = None

    def requestStarted(self, job):
        url = job.requestUrl()
        if url.path().startswith("/api/"):
            try:
                self.api(job, url)
            except (ValueError, OSError) as error:
                self.answer(job, {"error": "address" if isinstance(error, ValueError) else "network"})
            return
        root = WWW.resolve()
        path = (root / (url.path().lstrip("/") or "index.html")).resolve()
        if not path.is_relative_to(root) or not path.is_file():
            job.fail(QWebEngineUrlRequestJob.Error.UrlNotFound)
            return
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        self.reply(job, mime, path.read_bytes())

    def reply(self, job, mime, body):
        buffer = QBuffer(job)
        buffer.setData(QByteArray(body))
        buffer.open(QIODevice.OpenModeFlag.ReadOnly)
        job.reply(mime.encode(), buffer)

    def answer(self, job, data):
        self.reply(job, "application/json", json.dumps(data).encode())

    def api(self, job, url):
        path = url.path()
        if path == "/api/lan/info":
            self.answer(job, {"desktop": True})
        elif path == "/api/lan/rooms":
            # Dinleme, oda listesi ilk açıldığında başlar
            self.finder = self.finder or lan.Finder()
            self.answer(job, {"rooms": self.finder.rooms()})
        elif path == "/api/lan/host":
            # Ağa açılan sunucu, ilk oda kurulduğunda başlar
            self.server = self.server or lan.Server(WWW, broadcast_addresses)
            self.answer(job, {"host": f"127.0.0.1:{self.server.port}",
                              "address": f"{lan.own_address()}:{self.server.port}"})
        elif path.startswith("/api/r/"):
            self.forward(job, url)
        else:
            self.answer(job, {"error": "bad request"})

    def forward(self, job, url):
        query = QUrlQuery(url)
        host = parse_host(query.queryItemValue("host", QUrl.ComponentFormattingOption.FullyDecoded))
        query.removeQueryItem("host")
        target = QUrl(f"http://{host}{url.path()}")
        target.setQuery(query)
        request = QNetworkRequest(target)
        request.setTransferTimeout(15000)
        request.setAttribute(QNetworkRequest.Attribute.RedirectPolicyAttribute,
                             QNetworkRequest.RedirectPolicy.ManualRedirectPolicy)
        if job.requestMethod() == QByteArray(b"POST"):
            request.setHeader(QNetworkRequest.KnownHeaders.ContentTypeHeader, "application/json")
            body = job.requestBody()
            if not body.isOpen():
                body.open(QIODevice.OpenModeFlag.ReadOnly)
            response = self.network.post(request, body.readAll())
        else:
            response = self.network.get(request)

        # Sayfa isteği iptal ederse (odadan ayrılma) iş silinir. abort(),
        # finished sinyalini hemen, iş silinirken yollar; o anda yanıt yazmak
        # uygulamayı çökertir. shiboken6.isValid() bunu henüz göremez.
        dropped = False

        def finished():
            if not dropped and shiboken6.isValid(job):
                if response.error() == QNetworkReply.NetworkError.NoError:
                    self.reply(job, "application/json", response.readAll().data())
                else:
                    self.answer(job, {"error": "network"})
            response.deleteLater()

        def cancelled():
            nonlocal dropped
            dropped = True
            if shiboken6.isValid(response) and response.isRunning():
                response.abort()

        response.finished.connect(finished)
        job.destroyed.connect(cancelled)


def main():
    scheme = QWebEngineUrlScheme(b"satranc")
    scheme.setSyntax(QWebEngineUrlScheme.Syntax.Host)
    scheme.setFlags(QWebEngineUrlScheme.Flag.SecureScheme
                    | QWebEngineUrlScheme.Flag.CorsEnabled
                    | QWebEngineUrlScheme.Flag.FetchApiAllowed)
    QWebEngineUrlScheme.registerScheme(scheme)

    app = QApplication(sys.argv)
    app.setApplicationName("satranc")
    app.setApplicationDisplayName("Satranç")
    app.setDesktopFileName("satranc")
    app.setWindowIcon(QIcon.fromTheme("satranc", QIcon(str(HERE / "satranc.png"))))

    view = QWebEngineView()
    profile = QWebEngineProfile(PROFILE, app)
    files = Files(app)
    profile.installUrlSchemeHandler(b"satranc", files)
    view.setPage(QWebEnginePage(profile, view))
    view.setWindowTitle("Satranç")
    view.resize(1280, 860)
    view.load(QUrl("satranc://oyun/"))
    view.show()
    return app, view


if __name__ == "__main__":
    app, view = main()
    code = app.exec()
    del view  # sayfa, profilinden önce kapanmalı
    sys.exit(code)
