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
# Zuerst die Konfiguration: Platzhalter oder fehlendes Ziel brechen ab, bevor etwas gebaut wird.
ZIEL=$(node "$HOMEPAGE/bau/konfig-pruefen.mjs" "$KONFIG")

cd "$REPO"
echo "Tests …"
node --test 'docs/homepage/tests/*.test.mjs' > /dev/null
echo "Bauen …"
ABGEN_HOMEPAGE_KONFIG="$KONFIG" node docs/homepage/bau/bau.mjs
echo "Strenge Prüfung …"
node docs/homepage/bau/pruefen.mjs --streng docs/homepage/dist

if [[ $PROBE == 1 ]]; then
  echo "Probelauf – nichts wird hochgeladen:"
  rsync -avz --delete --dry-run docs/homepage/dist/ "$ZIEL"
else
  rsync -avz --delete docs/homepage/dist/ "$ZIEL"
  echo "Hochgeladen nach $ZIEL"
fi
