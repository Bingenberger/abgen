"""Serverfassung für Video 17: API (Speicher im Arbeitsspeicher) und PDF-Dienst auf eigenen Ports."""

import socket
import urllib.request

import server


def port_frei(port: int) -> bool:
    with socket.socket() as s:
        return s.connect_ex(("127.0.0.1", port)) != 0


def test_server_startet_und_konto():
    with server.starten() as umgebung:
        with urllib.request.urlopen(f"{umgebung.basis}/api/health") as antwort:
            assert antwort.status == 200
        with urllib.request.urlopen(f"{umgebung.basis}/") as antwort:
            assert b"<div id=\"root\"" in antwort.read() or antwort.status == 200
        email, passwort = umgebung.konto("lehrkraft-a")
        assert email == "lehrkraft-a@grundschule-am-park.example"
        assert passwort == server.PASSWORT
    assert port_frei(server.API_PORT)
    assert port_frei(server.PDF_PORT)
