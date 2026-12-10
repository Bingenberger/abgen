#!/usr/bin/env bash
# Baut, prüft und lädt die Homepage per rsync auf den Server.
#   docs/homepage/bau/hochladen.sh           hochladen
#   docs/homepage/bau/hochladen.sh --probe   alles prüfen, rsync nur als Probelauf (--dry-run)
# Konfiguration: docs/homepage/konfig.json (oder ABGEN_HOMEPAGE_KONFIG), Vorlage konfig.beispiel.json.
set -euo pipefail

HOMEPAGE=$(cd "$(dirname "$0")/.." && pwd)
REPO=$(cd "$HOMEPAGE/../.." && pwd)
KONFIG=${ABGEN_HOMEPAGE_KONFIG:-$HOMEPAGE/konfig.json}
PROBE=0
[[ "${1:-}" == "--probe" ]] && PROBE=1

if [[ ! -f "$KONFIG" ]]; then
  echo "konfig.json fehlt – kopiere konfig.beispiel.json nach konfig.json und fülle sie aus." >&2
  exit 1
fi
MATERIALIEN=${ABGEN_HOMEPAGE_MATERIALIEN:-$HOMEPAGE/materialien}
# Ohne Materialliste wäre die Seite leer und rsync --delete löschte alle Materialien auf dem Server.
if [[ ! -f "$MATERIALIEN/materialien.json" ]]; then
  echo "materialien.json fehlt in $MATERIALIEN – ohne sie würden alle Materialien auf dem Server gelöscht." >&2
  echo "Noch keine Materialien? Lege die Datei mit dem Inhalt [] an." >&2
  exit 1
fi
# Zuerst die Konfiguration: Platzhalter oder fehlendes Ziel brechen ab, bevor etwas gebaut wird.
ZIEL=$(node "$HOMEPAGE/bau/konfig-pruefen.mjs" "$KONFIG")

cd "$REPO"
echo "Tests …"
TESTLOG=$(mktemp)
if ! node --test 'docs/homepage/tests/*.test.mjs' > "$TESTLOG" 2>&1; then
  cat "$TESTLOG" >&2
  echo "Tests fehlgeschlagen – nichts hochgeladen." >&2
  exit 1
fi
rm -f "$TESTLOG"
echo "Bauen …"
ABGEN_HOMEPAGE_KONFIG="$KONFIG" ABGEN_HOMEPAGE_MATERIALIEN="$MATERIALIEN" node docs/homepage/bau/bau.mjs
echo "Strenge Prüfung …"
node docs/homepage/bau/pruefen.mjs --streng docs/homepage/dist

if [[ $PROBE == 1 ]]; then
  echo "Probelauf – nichts wird hochgeladen:"
  rsync -avz --delete --dry-run docs/homepage/dist/ "$ZIEL"
else
  rsync -avz --delete docs/homepage/dist/ "$ZIEL"
  echo "Hochgeladen nach $ZIEL"
fi
