"""python3 -m unittest discover -s desktop"""
import json
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

import lan


class LanTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = lan.Server(Path(__file__).parent, lambda: [], port=18765)

    @classmethod
    def tearDownClass(cls):
        cls.server.stop()

    def url(self, path):
        return f"http://127.0.0.1:{self.server.port}{path}"

    def post(self, name, /, **data):
        request = urllib.request.Request(self.url(f"/api/r/{name}"), json.dumps(data).encode(),
                                         {"Content-Type": "application/json"})
        return json.load(urllib.request.urlopen(request))

    def state(self, who, after=0):
        return json.load(urllib.request.urlopen(
            self.url(f"/api/r/state?room={who['room']}&token={who['token']}&after={after}")))

    def pair(self, color="white", seconds=0):
        host = self.post("create", name="Ali", color=color, seconds=seconds)
        guest = self.post("join", room=host["room"], name="Ayşe")
        return host, guest

    def move(self, who, ply, uci, game=1, **more):
        return self.post("move", **who, ply=ply, uci=uci, game=game, **more)

    def test_join_and_moves(self):
        host, guest = self.pair()
        self.assertEqual(self.state(host)["you"], "white")
        self.assertEqual(self.state(guest)["players"]["white"]["name"], "Ali")
        self.assertEqual(self.move(guest, 0, "e7e5"), {"error": "conflict"})
        self.assertEqual(self.move(host, 0, "e2e4"), {"ok": True})
        self.assertEqual(self.move(host, 0, "e2e4"), {"ok": True})  # repeated request
        self.assertEqual(self.move(host, 1, "d2d4"), {"error": "conflict"})
        self.assertEqual(self.state(guest)["moves"], ["e2e4"])

    def test_room_takes_two(self):
        host, _ = self.pair()
        self.assertEqual(self.post("join", room=host["room"], name="x"), {"error": "taken"})
        self.assertEqual(self.state({"room": host["room"], "token": "wrong"}), {"error": "gone"})
        self.assertNotIn(host["room"], [r["id"] for r in self.server.lobby.open_rooms()])

    def test_long_poll_wakes_up(self):
        host, guest = self.pair()
        version = self.state(guest)["version"]
        threading.Timer(0.3, lambda: self.move(host, 0, "e2e4")).start()
        start = time.monotonic()
        self.assertEqual(self.state(guest, version)["moves"], ["e2e4"])
        self.assertLess(time.monotonic() - start, 1)

    def test_clock_and_flag(self):
        host, guest = self.pair(seconds=1)
        time.sleep(0.3)
        self.move(host, 0, "e2e4")
        clocks = self.state(guest)["clocks"]
        self.assertTrue(500 < clocks["white"] < 750, clocks)
        time.sleep(1.1)
        self.assertEqual(self.state(host)["result"], {"winner": "white", "reason": "timeout"})
        self.assertEqual(self.move(guest, 1, "e7e5"), {"error": "conflict"})

    def test_draw_resign_rematch_leave(self):
        host, guest = self.pair()
        self.post("act", **host, action="offer")
        self.assertEqual(self.state(guest)["drawOffer"], "white")
        self.post("act", **guest, action="decline")
        self.assertIsNone(self.state(host)["drawOffer"])
        self.post("act", **host, action="offer")
        self.post("act", **guest, action="offer")
        self.assertEqual(self.state(host)["result"], {"winner": None, "reason": "draw"})
        self.post("act", **host, action="rematch")
        self.assertEqual(self.state(host)["status"], "over")
        self.post("act", **guest, action="rematch")
        state = self.state(host)
        self.assertEqual((state["game"], state["you"], state["moves"]), (2, "black", []))
        self.post("act", **host, action="resign")
        self.assertEqual(self.state(guest)["result"], {"winner": "white", "reason": "resign"})
        self.post("act", **guest, action="leave")
        self.assertEqual(self.state(host)["left"], "white")
        self.assertEqual(self.post("act", **host, action="rematch"), {"error": "conflict"})

    def test_rejects_bad_requests(self):
        self.assertIn("error", self.post("create", name="a", color="red", seconds=0))
        self.assertIn("error", self.post("create", name="a", color="white", seconds="5"))
        for path in ("/../lan.py/../../README.md", "/%2e%2e/README.md"):
            with self.assertRaises(urllib.error.HTTPError):
                urllib.request.urlopen(self.url(path))
        with self.assertRaises(urllib.error.HTTPError):  # form post from a foreign page
            urllib.request.urlopen(self.url("/api/r/create"), b"{}")


if __name__ == "__main__":
    unittest.main()
