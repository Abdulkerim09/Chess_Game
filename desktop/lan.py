"""Rooms for playing over the local network. Standard library only.

One port (8765) is used for both parts:
  TCP  HTTP server with the game files and the room API
  UDP  a small broadcast that announces open rooms

Clients follow a room with long polling: GET /api/r/state returns as soon as
the state is newer than ?after=. The state is always sent as a whole, so a
client that lost its connection only has to ask again.
"""
import json
import mimetypes
import random
import secrets
import socket
import socketserver
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

PORT = 8765
POLL_SECONDS = 10
OFFLINE_SECONDS = 5      # no poll for this long: shown as disconnected
WAITING_GONE_SECONDS = 15
ROOM_GONE_SECONDS = 300
MAX_ROOMS = 20
MAX_BODY = 4096
OTHER = {"white": "black", "black": "white"}

# Set explicitly: on Windows the registry can hold wrong types
mimetypes.add_type("text/html", ".html")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/png", ".png")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("application/wasm", ".wasm")


class ApiError(Exception):
    pass


def clean_name(value):
    name = "".join(c for c in str(value or "") if c.isprintable()).strip()[:16]
    return name or "Oyuncu"


class Player:
    def __init__(self, name):
        self.name = clean_name(name)
        self.token = secrets.token_urlsafe(16)
        self.color = None
        self.polls = 0
        self.seen = time.monotonic()
        self.online = True

    def is_online(self, now):
        return self.polls > 0 or now - self.seen < OFFLINE_SECONDS


class Room:
    def __init__(self, name, color, seconds):
        self.id = secrets.token_hex(3)
        self.choice = color
        self.seconds = seconds
        self.host = Player(name)
        self.guest = None
        self.version = 1
        self.game = 0
        self.status = "waiting"  # waiting, playing, over
        self.start_position()

    def start_position(self):
        self.moves = []
        self.result = None
        self.draw_offer = None
        self.rematch = set()
        self.left = None
        self.clocks = {c: self.seconds * 1000 for c in OTHER}
        self.turn_since = time.monotonic()

    def start(self, host_color):
        self.game += 1
        self.host.color = host_color
        self.guest.color = OTHER[host_color]
        self.start_position()
        self.status = "playing"
        self.version += 1

    @property
    def turn(self):
        return "black" if len(self.moves) % 2 else "white"

    def players(self):
        return [p for p in (self.host, self.guest) if p]

    def finish(self, winner, reason):
        self.clocks = self.current_clocks()
        self.status = "over"
        self.result = {"winner": winner, "reason": reason}
        self.draw_offer = None
        self.version += 1

    def current_clocks(self):
        clocks = dict(self.clocks)
        if self.seconds and self.status == "playing":
            used = (time.monotonic() - self.turn_since) * 1000
            clocks[self.turn] = max(0, int(clocks[self.turn] - used))
        return clocks

    def refresh(self):
        """Things that change by themselves: presence and flag fall."""
        now = time.monotonic()
        for player in self.players():
            online = player.is_online(now)
            if online != player.online:
                player.online = online
                self.version += 1
        if self.status == "playing" and self.seconds and self.current_clocks()[self.turn] <= 0:
            self.finish(OTHER[self.turn], "timeout")

    def view(self, player):
        return {
            "version": self.version, "game": self.game, "status": self.status,
            "you": player.color, "seconds": self.seconds,
            "players": {p.color or "host": {"name": p.name, "online": p.online} for p in self.players()},
            "moves": self.moves, "clocks": self.current_clocks(), "result": self.result,
            "drawOffer": self.draw_offer, "rematch": sorted(self.rematch), "left": self.left,
        }


class Lobby:
    """All rooms of this server. Every access happens under one lock."""

    def __init__(self):
        self.rooms = {}
        self.changed = threading.Condition()

    def cleanup(self):
        now = time.monotonic()
        for room in list(self.rooms.values()):
            room.refresh()
            limit = WAITING_GONE_SECONDS if room.status == "waiting" else ROOM_GONE_SECONDS
            if all(p.polls == 0 and now - p.seen > limit for p in room.players()):
                del self.rooms[room.id]

    def open_rooms(self):
        with self.changed:
            self.cleanup()
            return [
                {"id": r.id, "name": r.host.name, "seconds": r.seconds,
                 "color": {"white": "black", "black": "white"}.get(r.choice, "random")}
                for r in self.rooms.values() if r.status == "waiting"
            ]

    def find(self, data):
        room = self.rooms.get(str(data.get("room")))
        if not room:
            raise ApiError("gone")
        for player in room.players():
            if secrets.compare_digest(player.token.encode(), str(data.get("token")).encode()):
                return room, player
        raise ApiError("gone")

    def create(self, data):
        color = data.get("color")
        seconds = data.get("seconds")
        if color not in ("white", "black", "random") or type(seconds) is not int or not 0 <= seconds <= 7200:
            raise ApiError("bad request")
        with self.changed:
            self.cleanup()
            if len(self.rooms) >= MAX_ROOMS:
                raise ApiError("full")
            room = Room(data.get("name"), color, seconds)
            self.rooms[room.id] = room
            return {"room": room.id, "token": room.host.token}

    def join(self, data):
        with self.changed:
            self.cleanup()
            room = self.rooms.get(str(data.get("room")))
            if not room:
                raise ApiError("gone")
            if room.status != "waiting":
                raise ApiError("taken")
            room.guest = Player(data.get("name"))
            room.start(room.choice if room.choice in OTHER else random.choice(list(OTHER)))
            self.changed.notify_all()
            return {"room": room.id, "token": room.guest.token}

    def state(self, data):
        after = int(data.get("after") or 0)
        deadline = time.monotonic() + POLL_SECONDS
        with self.changed:
            room, player = self.find(data)
            player.polls += 1
            try:
                while True:
                    room.refresh()
                    if room.version > after or time.monotonic() >= deadline or room.id not in self.rooms:
                        return room.view(player)
                    self.changed.wait(0.5)
            finally:
                player.polls -= 1
                player.seen = time.monotonic()

    def move(self, data):
        uci = str(data.get("uci"))
        if not (4 <= len(uci) <= 5 and uci.isascii() and uci.isalnum()):
            raise ApiError("bad request")
        with self.changed:
            room, player = self.find(data)
            room.refresh()
            ply = data.get("ply")
            # The answer to an earlier attempt may have been lost
            if ply == len(room.moves) - 1 and room.moves[ply] == uci and data.get("game") == room.game:
                return {"ok": True}
            if (room.status != "playing" or data.get("game") != room.game
                    or player.color != room.turn or ply != len(room.moves)):
                raise ApiError("conflict")
            room.clocks = room.current_clocks()
            room.moves.append(uci)
            room.turn_since = time.monotonic()
            room.version += 1
            if room.draw_offer != player.color:
                room.draw_offer = None  # playing on declines the offer
            if data.get("over") == "checkmate":
                room.finish(player.color, "checkmate")
            elif data.get("over") == "stalemate":
                room.finish(None, "stalemate")
            self.changed.notify_all()
            return {"ok": True}

    def act(self, data):
        action = data.get("action")
        with self.changed:
            room, player = self.find(data)
            room.refresh()
            me = player.color
            if action == "leave":
                if room.status == "waiting":
                    del self.rooms[room.id]
                else:
                    room.left = me
                    room.version += 1
                    if room.status == "playing":
                        room.finish(OTHER[me], "left")
            elif action == "rematch" and room.status == "over" and not room.left:
                room.rematch.add(me)
                room.version += 1
                if len(room.rematch) == 2:
                    room.start(OTHER[room.host.color])
            elif room.status != "playing":
                raise ApiError("conflict")
            elif action == "resign":
                room.finish(OTHER[me], "resign")
            elif action == "offer":
                if room.draw_offer == OTHER[me]:
                    room.finish(None, "draw")
                else:
                    room.draw_offer = me
                    room.version += 1
            elif action == "decline" and room.draw_offer == OTHER[me]:
                room.draw_offer = None
                room.version += 1
            else:
                raise ApiError("conflict")
            self.changed.notify_all()
            return {"ok": True}


def own_address():
    """Address of this computer on the network (nothing is sent)."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))
            return s.getsockname()[0]
        except OSError:
            return "127.0.0.1"


class HttpServer(ThreadingHTTPServer):
    # On Windows this option would let two programs share the port
    allow_reuse_address = sys.platform != "win32"

    def server_bind(self):
        # HTTPServer also looks up the host name, which can block for seconds
        socketserver.TCPServer.server_bind(self)


class Server:
    """Serves the game and its rooms, and announces the open ones."""

    def __init__(self, www, broadcasts=lambda: ["255.255.255.255"], port=PORT):
        self.lobby = Lobby()
        self.broadcasts = broadcasts
        self.www = Path(www).resolve()
        handler = type("Handler", (Handler,), {"server_ref": self})
        for candidate in range(port, port + 10):
            try:
                self.http = HttpServer(("", candidate), handler)
                break
            except OSError:
                if candidate == port + 9:
                    raise
        self.port = self.http.server_address[1]
        self.stopped = threading.Event()
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        threading.Thread(target=self.announce, daemon=True).start()

    def announce(self):
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
            while not self.stopped.wait(1):
                rooms = self.lobby.open_rooms()
                if not rooms:
                    continue
                message = json.dumps({"satranc": 1, "port": self.port, "rooms": rooms[:5]}).encode()
                for address in {*self.broadcasts(), "127.255.255.255"}:
                    try:
                        s.sendto(message, (address, PORT))
                    except OSError:
                        pass  # that network is down

    def stop(self):
        self.stopped.set()
        self.http.shutdown()
        self.http.server_close()


class Handler(BaseHTTPRequestHandler):
    server_ref = None
    protocol_version = "HTTP/1.1"
    timeout = 30

    def log_message(self, *args):
        pass

    def send_body(self, status, mime, body):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        try:
            self.end_headers()
            self.wfile.write(body)
        except ConnectionError:
            self.close_connection = True  # the client left while waiting

    def api(self, path, data):
        lobby = self.server_ref.lobby
        routes = {
            "/api/lan/info": lambda _: {"desktop": False},
            "/api/lan/rooms": lambda _: {"rooms": [{**r, "host": ""} for r in lobby.open_rooms()]},
            "/api/lan/host": lambda _: {"host": "", "address": f"{own_address()}:{self.server_ref.port}"},
            "/api/r/rooms": lambda _: {"rooms": lobby.open_rooms()},
            "/api/r/create": lobby.create, "/api/r/join": lobby.join, "/api/r/state": lobby.state,
            "/api/r/move": lobby.move, "/api/r/act": lobby.act,
        }
        try:
            if path not in routes:
                raise ApiError("bad request")
            answer = routes[path](data)
        except ApiError as error:
            answer = {"error": str(error)}
        except (ValueError, TypeError):
            answer = {"error": "bad request"}
        self.send_body(200, "application/json", json.dumps(answer).encode())

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path.startswith("/api/"):
            self.api(url.path, {k: v[0] for k, v in parse_qs(url.query).items()})
            return
        root = self.server_ref.www
        file = (root / (unquote(url.path).lstrip("/") or "index.html")).resolve()
        if not file.is_relative_to(root) or not file.is_file():
            self.send_body(404, "text/plain", b"404")
            return
        self.send_body(200, mimetypes.guess_type(file.name)[0] or "application/octet-stream", file.read_bytes())

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        # The JSON type also keeps foreign web pages out: browsers ask for
        # permission first, and this server never grants it.
        if length > MAX_BODY or self.headers.get("Content-Type") != "application/json":
            self.close_connection = True
            self.send_body(400, "text/plain", b"400")
            return
        try:
            data = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            data = None
        if not isinstance(data, dict):
            data = {}
        self.api(urlsplit(self.path).path, data)


class Finder:
    """Collects the announcements of other computers."""

    EXPIRES = 4

    def __init__(self):
        self.found = {}
        self.lock = threading.Lock()
        self.socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.socket.bind(("", PORT))
        threading.Thread(target=self.listen, daemon=True).start()

    def listen(self):
        while True:
            try:
                message, (address, _) = self.socket.recvfrom(4096)
            except OSError:
                return
            try:
                data = json.loads(message)
                if data["satranc"] != 1:
                    continue
                port = int(data["port"])
                rooms = [{"id": str(r["id"])[:12], "name": clean_name(r["name"]), "seconds": int(r["seconds"]),
                          "color": r["color"] if r["color"] in OTHER else "random"} for r in data["rooms"][:5]]
            except (ValueError, KeyError, TypeError):
                continue
            with self.lock:
                if len(self.found) < 100:
                    for room in rooms:
                        self.found[room["id"]] = (time.monotonic(), {**room, "host": f"{address}:{port}"})

    def rooms(self):
        now = time.monotonic()
        with self.lock:
            self.found = {k: v for k, v in self.found.items() if now - v[0] < self.EXPIRES}
            return [room for _, room in self.found.values()]
