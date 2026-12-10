"""Serverfassung von abgen für Video 17 – ohne Datenbank, nur mit Beispielkonten.

Startet die API mit Speicher im Arbeitsspeicher (wie die E2E-Tests, apps/server/dist/testing/
server.js) und den PDF-Dienst. Die API liefert den gebauten Editor (apps/web/dist) selbst aus.
Eigene Ports (3100/3101), damit nichts mit `pnpm dev` (5173/3000) oder den E2E-Tests
(4173/3000/3001) kollidiert.

    with server.starten() as umgebung:
        email, passwort = umgebung.konto("lehrkraft-a")
        seite.goto(umgebung.basis)
"""

from __future__ import annotations

import json
import os
import subprocess
import time
import urllib.error
import urllib.request
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path

import demo

PROJEKT = demo.PROJEKT
API_PORT = 3100
PDF_PORT = 3101
BASIS = f"http://127.0.0.1:{API_PORT}"
PASSWORT = "Demo-Passwort-2026"
# Die Instanzbetreuung; nur nötig, weil der Testserver ein erstes Konto verlangt.
BETREUUNG = ("betreuung@grundschule-am-park.example", "Betreuung-Demo-2026")

BUILDS = [
    (PROJEKT / "apps" / "web" / "dist" / "index.html", [PROJEKT / "apps" / "web" / "src"]),
    (PROJEKT / "apps" / "server" / "dist" / "testing" / "server.js", [PROJEKT / "apps" / "server" / "src"]),
]
PAKETE = [p / "src" for p in sorted((PROJEKT / "packages").iterdir()) if (p / "src").is_dir()]


@dataclass
class Umgebung:
    basis: str = BASIS
    prozesse: list[subprocess.Popen] = field(default_factory=list)

    def konto(self, name: str, anzeigename: str | None = None) -> tuple[str, str]:
        """Lehrkraftkonto anlegen (Registrierung ist im Testserver offen)."""
        email = f"{name}@grundschule-am-park.example"
        daten = {"email": email, "password": PASSWORT,
                 "displayName": anzeigename or name.replace("-", " ").title()}
        anfrage = urllib.request.Request(
            f"{self.basis}/api/auth/register", data=json.dumps(daten).encode(), method="POST",
            headers={"Content-Type": "application/json", "X-Abgen-Request": "1"})
        try:
            urllib.request.urlopen(anfrage).close()
        except urllib.error.HTTPError as fehler:
            if fehler.code != 409:  # gibt es schon
                raise
        return email, PASSWORT


def _bauen() -> None:
    if any(demo.veraltet(ziel, quellen + PAKETE) for ziel, quellen in BUILDS):
        print("Serverfassung ist älter als die Quellen – baue neu (pnpm build) …", flush=True)
        subprocess.run(["pnpm", "build"], cwd=PROJEKT, check=True, stdout=subprocess.DEVNULL,
                       env=demo._mit_pnpm())


def _warten(url: str, prozess: subprocess.Popen, sekunden: float = 60) -> None:
    ende = time.time() + sekunden
    while time.time() < ende:
        if prozess.poll() is not None:
            raise RuntimeError(f"{prozess.args[-1]} ist beendet (Code {prozess.returncode}) – Port belegt?")
        try:
            urllib.request.urlopen(url, timeout=1).close()
            return
        except (urllib.error.URLError, ConnectionError):
            time.sleep(0.3)
    raise RuntimeError(f"{url} antwortet nicht")


@contextmanager
def starten():
    _bauen()
    basis_env = {**os.environ, "LOG_LEVEL": "warn", "HOST": "127.0.0.1", "WEB_ORIGIN": BASIS}
    umgebung = Umgebung()
    try:
        pdf = subprocess.Popen(["node", "apps/server/dist/pdf/index.js"], cwd=PROJEKT,
                               env={**basis_env, "PORT": str(PDF_PORT)})
        umgebung.prozesse.append(pdf)
        api = subprocess.Popen(["node", "apps/server/dist/testing/server.js"], cwd=PROJEKT, env={
            **basis_env, "NODE_ENV": "test", "PORT": str(API_PORT), "STORAGE": "memory",
            "ALLOW_REGISTRATION": "true", "PDF_SERVICE_URL": f"http://127.0.0.1:{PDF_PORT}",
            "ABGEN_FIXTURE_EMAIL": BETREUUNG[0], "ABGEN_FIXTURE_PASSWORD": BETREUUNG[1]})
        umgebung.prozesse.append(api)
        _warten(f"http://127.0.0.1:{PDF_PORT}/health", pdf)
        _warten(f"{BASIS}/api/health", api)
        yield umgebung
    finally:
        for p in umgebung.prozesse:
            p.terminate()
        for p in umgebung.prozesse:
            try:
                p.wait(10)
            except subprocess.TimeoutExpired:
                p.kill()
