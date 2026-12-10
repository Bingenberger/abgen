# Server einrichten (Apache)

Die Homepage besteht nur aus statischen Dateien. Ein Apache mit HTTPS reicht. Diese Anleitung geht von
Debian/Ubuntu aus und vom Ordner `/var/www/abgen`. Passe Pfade und Namen bei Bedarf an.

## 1. DNS

`abgen.foerster.rocks` muss auf die öffentliche Adresse des Servers zeigen (A- bzw. AAAA-Eintrag beim
DNS-Anbieter). Steht der Server hinter einem Router, braucht er Portfreigaben für 80 und 443.

## 2. Module und Ordner

```bash
sudo a2enmod headers ssl rewrite
sudo mkdir -p /var/www/abgen
sudo chown "$USER":www-data /var/www/abgen   # damit rsync ohne sudo schreiben kann
```

## 3. vhost

`/etc/apache2/sites-available/abgen.conf`:

```apache
<VirtualHost *:80>
    ServerName abgen.foerster.rocks
    RewriteEngine on
    RewriteRule ^ https://abgen.foerster.rocks%{REQUEST_URI} [END,R=301]
</VirtualHost>

<VirtualHost *:443>
    ServerName abgen.foerster.rocks
    DocumentRoot /var/www/abgen

    <Directory /var/www/abgen>
        Options -Indexes
        # Die .htaccess der Seite setzt Header (CSP, CORS für .ablatt) und MIME-Typen.
        AllowOverride FileInfo Indexes Options
        Require all granted
    </Directory>

    # Zugriffsprotokoll: Die Datenschutzerklärung nennt die Speicherdauer (konfig.json).
    ErrorLog ${APACHE_LOG_DIR}/abgen-error.log
    CustomLog ${APACHE_LOG_DIR}/abgen-access.log combined

    # Die Zertifikatszeilen ergänzt certbot.
</VirtualHost>
```

```bash
sudo a2ensite abgen
sudo apache2ctl configtest && sudo systemctl reload apache2
```

## 4. Zertifikat

```bash
sudo apt install certbot python3-certbot-apache
sudo certbot --apache -d abgen.foerster.rocks
```

certbot trägt das Zertifikat in den vhost ein und erneuert es von selbst.

## 5. Speicherdauer der Protokolle

Die Datenschutzerklärung nennt, wie lange die Zugriffsprotokolle aufbewahrt werden (Wert
`datenschutz.speicherdauerLogs` in `konfig.json`). Stelle logrotate passend ein, z. B. für 14 Tage in
`/etc/logrotate.d/apache2`: `daily` und `rotate 14`. Wer die IP-Adressen kürzen möchte, kann statt
`combined` ein eigenes LogFormat ohne `%h` oder mit gekürzter Adresse verwenden. Dann die
Datenschutzerklärung entsprechend anpassen (`bau/rechtliches.mjs`).

## 6. Prüfen

Nach dem ersten Hochladen (`docs/homepage/bau/hochladen.sh`):

```bash
# Sicherheits-Header sichtbar? (Content-Security-Policy, X-Content-Type-Options, Referrer-Policy)
curl -sI https://abgen.foerster.rocks/ | grep -iE 'content-security|x-content-type|referrer'

# „In abgen öffnen“: Freigabe für GitHub Pages vorhanden?
curl -sI -H "Origin: https://bingenberger.github.io" \
  https://abgen.foerster.rocks/materialien/dateien/<Datei>.ablatt | grep -i access-control

# Untertitel mit richtigem Typ?
curl -sI https://abgen.foerster.rocks/videos/01-erstes-blatt.vtt | grep -i content-type

# Keine Cookies?
curl -sI https://abgen.foerster.rocks/ | grep -i set-cookie || echo "keine Cookies"
```

Im Browser: Entwicklerwerkzeuge → Netzwerk, Seite neu laden. Alle Anfragen gehen an
`abgen.foerster.rocks`, nirgendwo sonst hin.
