# Eigenständiger Betrieb von abgen

Dieser Stand ist ein lokaler Entwicklungs- und Integrationsstand. Er ist nicht
als Produktionsrelease veröffentlicht. Native pnpm-Workspaces und Lockfile bleiben
eigenständig; die Schulplattform ist für den Standalone-Start nicht erforderlich.

## Start und Identitäten

Die Befehle stehen im README. Zuerst private Datenbankdateien mit
`prepare_secrets.py` erzeugen, `ABGEN_SECRETS_DIR` setzen und die Images bauen.
Compose startet PostgreSQL 18, die gemeinsame SPA/API und den privaten PDF-Dienst.
Migrationen werden ausschließlich explizit mit
`node apps/server/dist/db/migrate.js` ausgeführt. Normale Starts verändern kein
Schema und erzeugen keine Benutzer. Bereits protokollierte Migrations-Hashes
müssen zum Release passen; unbekannte Bestandsdatenbanken ohne passende Historie
werden vor Änderungen zurückgewiesen. Die bisherigen Migrationen 0000–0005
bleiben unverändert; 0006 ergänzt Sitzungsbindung und dauerhaften Yjs-Zustand.

Die erste Administration entsteht über ein echtes lokales Terminal mit
`docker compose exec app node apps/server/dist/setup.js person@example.org "Eigener Name"`.
Das Passwort wird verdeckt abgefragt und bestätigt (mindestens zwölf Zeichen).
Vorhandene Konten, ein zweiter Einrichtungsversuch und Einrichtung ohne Terminal
werden abgewiesen. HTTP-Registrierung erzeugt niemals die erste Administration.
Nach Einrichtung öffnet `ALLOW_REGISTRATION=true` ausdrücklich Lehrkraftkonten.
Die Betreuung kann native Kontenverwaltung und Einmalpasswörter verwenden.
Serverseitig gespeicherte Sitzungen sind gehasht, zeitlich begrenzt und an aktuelle
Zugangsdaten gebunden. Logout, Sperrung, Rollen- und Passwortwechsel widerrufen
betroffene Sitzungen. Ein eigener Passwortwechsel rotiert das aktuelle Cookie.

Die Bildsuche („Bild einfügen“: ARASAAC, BildWort, Schulgalerie) läuft über den
API-Container. Er braucht dafür ausgehende HTTPS-Verbindungen zu `api.arasaac.org`,
`static.arasaac.org`, `symbole.urff.app`, `bilder.bildwort.app` und zur Schulgalerie
(`GALLERY_ORIGIN`, Vorgabe `https://bilder.gsndk.de`; leer schaltet sie ab, einen
Zugangsschlüssel liest `GALLERY_TOKEN_FILE`). Browser sprechen diese Dienste nie an;
gewählte Bilder liegen danach mit ihrer Lizenz im eigenen Bildlager.

Fotos vom Smartphone (QR-Code im Dialog „Bild einfügen“) gehen ohne Anmeldung über
einen Link `/handy/<Token>`, der 15 Minuten gilt (höchstens 20 Bilder à 10 MB). Die
Bilder liegen bis dahin nur im Arbeitsspeicher des API-Containers – das setzt einen
API-Prozess voraus. Das Smartphone muss `WEB_ORIGIN` erreichen können.

Native Namen wie `WEB_PORT`, `WEB_ORIGIN`, `COOKIE_SECURE`, `STORAGE`,
`ASSET_DIR`, `PDF_SERVICE_URL` und `DATABASE_URL` bleiben erhalten.
Für native Starts außerhalb Compose sind `DATABASE_URL` oder alternativ
`DATABASE_URL_FILE` gegenseitig ausschließend. Compose verwendet nur die private
Dateiprojektion. Geheimnisse gehören weder in Git noch in Befehlsargumente oder
eine öffentliche .env. Dateien sind unter einem 0700-Verzeichnis projiziert;
die Projektionen sind 0444, damit UID 10001 sie lesen kann.

## Daten, Zusammenarbeit und Grenzen

PostgreSQL enthält Identitäten, Rollen, Sitzungen, Dokumente und Revisionen,
Freigaben, Kinder-Kurzcodes, Abgaben, Vorlagen, Wörterbücher und Asset-Metadaten.
Das eigene Asset-Volume enthält die über SHA-256 adressierten Mediendateien.
Dateien werden über eine synchronisierte temporäre Datei und atomare Umbenennung
veröffentlicht. Fremde Originaldaten wurden nicht übernommen.

Yjs-Zustände liegen in `collab_state`, gebunden an die bestehende Dokument-ID.
Ein gültiges Update wird zuerst in PostgreSQL bestätigt und anschließend an andere
Teilnehmer gesendet. Fehlerhafte Updates und fehlgeschlagene Speicherungen werden
nicht verteilt. Neue Teilnehmer bekommen den gespeicherten Zustand; ein normaler
Dokumentabruf wird daraus aktualisiert. Explizite Dokumentersetzung außerhalb eines
aktiven Raums und Revisionswiederherstellung ersetzen den bisherigen Zustand.
Private Räume verlangen Sitzung und Eigentümerschaft; schulweit freigegebene
Dokumente erlauben angemeldeten Lehrkräften die gemeinsame Bearbeitung.
Zugriff und Sitzung werden pro Nachricht erneut geprüft; Sitzungen zusätzlich
alle 15 Sekunden. Freigabelinks geben keinen anonymen WebSocket-Zugang.

**Genau ein API-Prozess, keine mehreren Replikate.** Raumkoordination ist lokal.
Grenzen: 32 Räume, 16 Teilnehmer je Raum, 1 MiB je Nachricht, 4 MiB je Snapshot,
64 ausstehende Nachrichten und 16 MiB ausstehende Nachrichtendaten insgesamt.
Bei einer unterbrochenen Verbindung die Zusammenarbeit in der Oberfläche erneut
einschalten. Ein Client-Reconnect mit dauerhaftem Offline-Änderungsjournal ist
nicht implementiert; ein abgeschicktes Update ist ohne bestätigenden zweiten
Teilnehmer noch kein sichtbarer Speicherbeleg für die schreibende Person.

## Netzwerk, Druck und Ressourcen

Nur der SPA/API-Port ist auf Host-Loopback veröffentlicht. PostgreSQL und PDF haben
keine Hostports. Die App-Rolle besitzt keine PostgreSQL-Clusteradministration.
Der PDF-Dienst besitzt keine Datenbank-Zugangsdaten.
API und PDF laufen als UID 10001 auf schreibgeschütztem Rootdateisystem mit
begrenzten tmpfs, CPU, RAM und PIDs. Externer Zugriff verlangt einen eigenen
TLS-Proxy, exakte öffentliche `WEB_ORIGIN` und `COOKIE_SECURE=true`.
Fremde Origins werden verworfen, schreibende Requests benötigen
`X-Abgen-Request: 1`; der native Webclient setzt diesen Header.

Die interne Druckadresse verwendet `http://abgen-web:3000`. Der Alias verhindert
die im Browserversuch beobachtete HTTPS-Umleitung des Hostnamens `app`.
Nur lesende interne Druckzugriffe sind als zusätzliche Origin zugelassen.
Chromium darf nur diese interne Origin sowie data-/blob-Ressourcen laden.
Ein PDF-Slot, keine Warteschlange: weiterer Auftrag 429; Renderdeadline 45 Sekunden,
Browserstart höchstens zehn Sekunden, maximal 80 berechnete Seiten und 64 MiB PDF.
Temporäre Render-Freigaben werden nach dem Auftrag entfernt; sie sind zusätzlich
zeitlich begrenzt. Die exakten Chromium-Images enthalten Node 26; die API und der
SPA-Build verwenden Node 22. Das ist bewusst im Imagebeleg getrennt erfasst.

`/api/health/live` prüft den API-Prozess, `/api/health/ready` Datenbank und
Migrationshistorie. Ein Datenbankausfall liefert Readiness 503 bei weiterlaufendem
Prozess. `/api/health` zeigt zusätzlich einen PDF-Ausfall. Der PDF-Dienst meldet
unter `/health/ready` kalt/warm und frei/belegt. Prozessgesundheit ist keine
Kapazitätsmessung und ersetzt keinen echten Drucktest.

## Sicherung, Restore und Abschalten

Vor einer gemeinsamen Sicherung alle API- und PDF-Schreiber anhalten.
Der ausschließlich über Container-Loopback erreichbare
`POST /_platform/prepare-stop` (Header wie oben) drainiert die Zusammenarbeit,
schließt Räume und wartet auf übernommene Schreibaufträge.
`/_platform/cancel-stop` hebt eine abgebrochene Wartung wieder auf.
Anschließend App und PDF stoppen; PostgreSQL für einen konsistenten
`pg_dump -Fc` laufen lassen. Das Asset-Volume synchronisiert sichern.
Datenbankdump und Asset-Archiv gehören als ein gemeinsamer Sicherungsstand
zusammen. Private Datenbankdateien und Plattform-Schlüssel getrennt verschlüsselt
sichern. Kein automatisches Löschen von Volumes.

Restore nur in eine isolierte leere PostgreSQL-Datenbank und ein leeres
Asset-Volume. Abgen-Rolle und Datenbank aus den separat gesicherten Zugangsdaten
vorbereiten, Dump transaktional einspielen, Assets mit UID 10001 wiederherstellen,
erst danach App/PDF starten. Kein Setup, Seed oder Bootstrap über restaurierte
Konten ausführen. Die Akzeptanzskripte im Plattformrepository prüfen identische
Fachzeilen, Fremdschlüssel, Rollen, Originalfreigaben, Kinderzugänge, Yjs und PDF.
Ein Container-Rollback ist kein Datenbank-Rollback: nach einer Schemaänderung
müssen kompatible Images oder der gemeinsam gesicherte frühere Datenstand gewählt
werden. Für konkrete Produktionsupgrades fehlen noch signierte Releases und
geprüfte Kompatibilitätsmatrizen.

## Noch nicht abgenommen

Der lokale Zehn-App-Pilot ist separat mit dem Standalone-Compose und ergänzenden
Overrides geprüft: eigenes PostgreSQL 18, privater PDF-Dienst, nur Proxy-TLS am
Host-Loopback, exakte öffentliche WEB_ORIGIN und sichere Cookies. Der Installationsplan
bindet auch PDF- und PostgreSQL-Image-IDs. Zwei unveränderte Läufe behalten
Container, Schlüssel und Checkpoints. Ein ausgefallener PDF-Dienst degradiert den
Appstatus und die Gesamtreadiness. Stop drainiert offene Räume, stoppt API/PDF
und erhält die Datenbank; Start führt keine Migration oder Einrichtung erneut aus.
Ein lokaler Domainwechsel und erzwungener Rückfall erhalten Fachzeilen und
bestehende Freigaben/Kinder-Codes. Neue Links und der native dynamische Kinder-QR
verwenden die aktuelle Origin. Statisch im Dokument eingetragene QR-Zieladressen
bleiben Benutzerdaten und werden nicht umgeschrieben.
Das eigene Dashboard wurde mit TOTP, ausdrücklicher Kachelfreigabe und begrenztem
Unix-Steuerdienst geprüft; dessen Sitzung eröffnet keinen nativen abgen-Zugang.
Zielserver-/Lastmessung und Produktionsabnahme stehen weiter aus.
Keine Ubuntu-24.04-Abnahme, keine öffentlichen DNS-/ACME-Änderungen, kein Offsite-
Transport und keine bestätigten RPO/RTO-Ziele. Die vollständige native Playwright-
Suite und visuelle/Offline-Abnahme wurden nicht ausgeführt. Schriftinventar:
elf von zwölf nativen Familien vorhanden; Gruschudru Basic bleibt als fehlend
ausgewiesen. Lizenzentscheidung und Freigabe sämtlicher Fremdmaterialien stehen
aus. Keine Lizenz oder fehlende Schrift wurde erfunden oder nachgeladen.
