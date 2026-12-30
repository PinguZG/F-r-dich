# Einrichtung auf dem Pi (PocketBase 0.40.5)

> **Seit 04.11.2026 läuft Wir auf einem VPS** (Tailscale-Name `wir`, x86_64), nicht mehr auf dem Pi. Pfade, Nutzer und Dienste sind gleich geblieben, „auf dem Pi“ heißt in dieser Anleitung also „auf dem Server“ (`ssh pingu@wir`). Details und Rücksetz-Weg: Abschnitt „Umzug auf den VPS 04.11.2026“ ganz unten.

Reihenfolge einhalten. Getestet mit einer lokalen PocketBase 0.40.5.

## 1. Code holen

```bash
git pull
```

PocketBase muss nicht neu gestartet werden, der `publicDir` zeigt ja auf `app/`.

## 2. `photos` anpassen (von Hand, im Admin-UI)

Collections → **photos** → ⚙️ (Edit collection):

1. **New field → Number**, Name: `order` (nicht required). Speichern.
2. Tab **API Rules → Update rule** ersetzen durch:

   ```
   @request.auth.id != "" && @request.body.author:changed = false && (author = @request.auth.id || (@request.body.caption:isset = false && @request.body.image:isset = false))
   ```

   Damit dürft ihr **beide** die Reihenfolge ändern (auch bei Fotos der anderen Person),
   aber Bild und Bildunterschrift nur bei den eigenen Fotos. Löschen bleibt nur beim eigenen Foto.

## 3. Neue Collections importieren

Settings → **Import collections** → **Load from JSON file** → `pocketbase/collections.json`
(oder den Inhalt reinkopieren).

> ⚠️ **Unbedingt den Haken „Merge with the existing collections“ setzen!**
> Ohne den Haken würde PocketBase `users` und `photos` (inkl. Fotos) **löschen**.
> Unter „Detected changes“ dürfen danach nur diese 5 stehen, **kein „Deleted“**:
> `dates`, `clay_photos`, `tabs`, `tab_entries`, `tab_locks`.

Dann **Review → Confirm and import**.

Was die Collections machen:

| Collection | Zweck |
|---|---|
| `dates` | Unsere Daten (Emoji, Titel, Datum, Geburtstag ja/nein) |
| `clay_photos` | 📁 Fotos der fertigen Clay-Figuren (geschützt wie `photos`) |
| `tabs` | eigene Reiter (Name, Emoji, `unlock_at` = geplante Freigabe) |
| `tab_entries` | Einträge in einem Reiter (Titel, optional Bild, ❤️ `selected`) |
| `tab_locks` | View: zeigt von gesperrten Reitern **nur** Autor + Freigabezeit |

Die Sperre wird von PocketBase selbst durchgesetzt (nicht nur ausgeblendet):
`tabs` und `tab_entries` (inkl. Bilder) sind für die andere Person erst ab `unlock_at <= @now` lesbar.
Vorher bekommt sie bei direktem API-Aufruf eine leere Liste bzw. 404.

## 4. Erster Start

- App öffnen → mit dem PocketBase-Account anmelden. Ihr bleibt angemeldet (bis „Abmelden“ unten im Menü).
- Beim ersten Login werden die 5 bisherigen Daten (Zusammengekommen, Erster Kuss, …) automatisch
  in `dates` übernommen.
- Die 8 alten Erinnerungs-Fotos liegen auf dem PC unter `Desktop\app\export\` → über
  „📷 Foto hinzufügen“ hochladen.
- Falls noch die alte Version angezeigt wird: App einmal schließen und neu öffnen
  (der Service Worker lädt die neue Version, Cache `wir-v2`).

## Bedienung

- **Erinnerungen:** Foto gedrückt halten, dann ziehen → neue Reihenfolge wird gespeichert.
- **Unsere Daten:** „➕ Neues Datum“ unter der Liste. Eigene Einträge haben ein ✕.
- **Clay Date:** 📁 oben rechts → fertige Figuren.
- **Neuer Reiter:** im Menü. Mit „🔒 Geplante Freigabe“ sieht die andere Person bis dahin nur
  „Neues Date geplant 🔒 Freigabe am …“, danach öffnet sich der Reiter automatisch.
  Im eigenen gesperrten Reiter kann man die Zeit ändern oder sofort freigeben.
  ❤️ markiert einen Eintrag als ausgewählt (nur einer pro Reiter).

---

# Push-Benachrichtigungen + „Wir zwei“ (Schritt 2)

## A. Neue Collections/Felder importieren

Settings → **Import collections** → `pocketbase/collections-push.json` laden.

> ⚠️ **Wieder unbedingt „Merge with the existing collections“ anhaken!**
> Ohne den Haken löscht PocketBase alle Collections, die nicht in der Datei stehen
> (`users`, `photos`, `dates`, `clay_photos` … inkl. aller Fotos!).
> Unter „Detected changes“ darf **nichts mit „Deleted“** stehen. Erwartet:
> - **Changed:** `tabs` (neu: `notified_created`, `notified_unlock` + Regeln), `tab_entries` (neu: `selected_by` + Regeln)
> - **New:** `pings`, `push_subs`, `push_prefs`, `push_state`

Vorher am besten ein Backup machen: Settings → **Backups** → „Initialize new backup“.

| Collection | Zweck | Regeln |
|---|---|---|
| `pings` | Herz, Anruf, Liebe, Support, Nachricht | anlegen nur `from` = ich und `to` = der andere; sehen nur wenn ich `from` oder `to` bin; kein Update; löschen nur eigene |
| `push_subs` | Push-Abos pro Handy (`endpoint` unique) | jeder sieht/löscht nur eigene |
| `push_prefs` | Schalter pro Person (JSON, fehlender Schalter = an) | nur eigene |
| `push_state` | „zuletzt verarbeitet“ des Push-Dienstes | nur Superuser |
| `tabs.notified_*` | merkt, welche Reiter-Benachrichtigung schon raus ist | für Clients nicht setzbar |
| `tab_entries.selected_by` | wer die ❤️-Auswahl getroffen hat | nur man selbst |

## B. Push-Dienst `wir-push` (Ordner `push/`)

- Node.js aus apt + Bibliothek `web-push`, läuft als systemd-Dienst `wir-push` (Benutzer `pingu`).
- Meldet sich mit einem eigenen Superuser `wir-push@wir.local` an.
- Zugangsdaten + VAPID-Private-Key liegen **nur** in `/etc/wir-push.env` (root, chmod 600), nie im Repo.
  Der VAPID-Public-Key steht in `app/app.js` (der ist öffentlich).
- Fragt PocketBase alle 30 s ab; Pings kommen zusätzlich sofort über Realtime.
- Schickt immer nur an die **andere** Person. Fotos (Erinnerungen/Clay) und Einträge werden gebündelt,
  wenn mehrere innerhalb ~1 Minute kommen. Gesperrte Reiter verraten nie Titel oder Inhalt:
  bei Erstellung nur „💌 Neues Date geplant – Freigabe am …“, zur Freigabezeit „🎉 Dein Date ist da!“ mit Name.
- Gegen Doppelte: Reiter über `notified_created`/`notified_unlock`, alles andere über Zeit-Cursor + „seen“-Liste in `push_state`
  (erst gemerkt, dann gesendet). Beim allerersten Start wird nichts nachgeholt.
- Abgelaufene Abos (404/410) werden aus `push_subs` gelöscht.

Einmalige Einrichtung auf dem Pi:

```bash
cd ~/F-r-dich && git pull
sudo bash ~/F-r-dich/push/setup.sh
```

Das Skript installiert `nodejs`/`npm`, die Abhängigkeiten, verschiebt die vorbereiteten Zugangsdaten
(`~/.wir-push.env.pending`) nach `/etc/wir-push.env`, richtet den Dienst ein und erlaubt `pingu`
**nur** `sudo systemctl restart|status wir-push` ohne Passwort.

Updates später: `cd ~/F-r-dich && git pull && sudo systemctl restart wir-push`

Logs: `journalctl -u wir-push -f`

`/etc/wir-push.env` enthält:

```
PB_URL=http://127.0.0.1:8090
PB_EMAIL=wir-push@wir.local
PB_PASSWORD=…
VAPID_SUBJECT=https://wir.geep-flops.ts.net
VAPID_PUBLIC_KEY=…   (muss zu app/app.js passen)
VAPID_PRIVATE_KEY=…
```

## C. Auf dem iPhone (iOS 16.4+)

Push geht auf dem iPhone **nur in der Home-Bildschirm-App**, nicht im Safari-Tab.
App öffnen → Menü → **🔔 Benachrichtigungen aktivieren** → „Erlauben“.
Unter ⚙️ **Einstellungen** kann jede*r wählen, welche Arten man bekommt (alles standardmäßig an).
Beim Abmelden wird das Abo dieses Handys gelöscht.

---

# Update 21.10.2026: Treffen-Countdown, „Öffne wenn …“, Update-Hinweis, Auto-Deploy

Getestet mit einer lokalen PocketBase 0.40.5 (Windows) und zwei Test-Accounts:
- 31 API-Sicherheitstests: Die Empfängerin bekommt Nachrichten weder per List, View, Filter, Expand noch Realtime.
- UI-Test auf iPhone-Größe
- Auto-Deploy-Skript gegen Test-Repos

## Was neu im Repo ist

| Datei | Zweck |
|---|---|
| `app/extra.js`, `app/extra.css` | Countdown, Treffen, „Öffne wenn …“, „Für dich schreiben“, Schalter, Update-Banner, „↻ App neu laden“. Baut sich selbst ins Menü ein. |
| `pocketbase/collections_v3.json` | neue Collections `meetings`, `open_when_categories`, `open_when_messages`, `notify_prefs`, `push_queue` |
| `pocketbase/pb_hooks/wir_extra.pb.js` + `wir_lib.js` | Empfänger automatisch setzen; Routen `/api/open-when/categories`, `/api/open-when/random?category=…`, `/api/wir/partner`; Cron für Treffen-Pushs; Push-Bündelung |
| `push/index.js` | **wir-push** verschickt zusätzlich alles aus `push_queue` (Schritt `doQueue`) |
| `deploy/` | Auto-Deploy: `autodeploy.sh`, `wir-deploy.service`, `wir-deploy.timer`, `sudoers-wir-deploy` |

**Nur ein Push-Dienst:** Es läuft ausschließlich **wir-push**. Der zwischenzeitlich geplante Extra-Dienst `wir-notify` ist entfallen,
weil wir-push jetzt im Repo liegt. Die Hooks legen Treffen-/Öffne-wenn-Pushs in `push_queue` ab, wir-push verschickt sie –
mit denselben VAPID-Schlüsseln und demselben Superuser aus `/etc/wir-push.env`. Gegen Doppelte: wir-push setzt `sent_at`,
**bevor** gesendet wird; Treffen-Pushs haben zusätzlich einen eindeutigen `key` pro Tag und Person.

**Ablauf der Pushs:**
- **Treffen:** an beide, am Vortag ab 18:00 („Morgen sehen wir uns 💗“) und am Tag selbst ab 08:00 („Heute sehen wir uns 💗“), jeweils nur einmal pro Tag und Person. War der Pi um 18:00 bzw. 08:00 aus, wird bis 21:59 bzw. 11:59 nachgeholt.
- **Öffne wenn:** an die Empfängerin, ohne Inhalt. Die erste neue Nachricht startet eine Minute Wartezeit. Alles, was in dieser Minute dazukommt, geht als *ein* Push raus („💌 3 neue Öffne-wenn-Nachrichten für dich“). Tippen öffnet „Öffne wenn …“.
- **Schalter:** Menü → „🔔 Benachrichtigungen: Treffen & Briefe“ (pro Person, gespeichert in `notify_prefs`).

---

## (a) Collections importieren (erledigt am 21.10.2026)

1. https://wir.geep-flops.ts.net/_/ → **Settings → Import collections**
2. **Load from JSON file** → `pocketbase/collections_v3.json`.
3. > ⚠️ **Haken „Merge with the existing collections“ setzen!**
   > Ohne den Haken würden `users`, `photos`, `push_subs` usw. **gelöscht**.
4. **Review**. Unter „Detected changes“ dürfen **nur diese 5 neuen** stehen, **nichts als „Deleted“**:
   `meetings`, `open_when_categories`, `open_when_messages`, `notify_prefs`, `push_queue`
5. **Confirm and import**.

---

## (b) Auf dem Pi: neue Version live bringen

```bash
cd /home/pingu/F-r-dich
git status                      # muss sauber sein
git pull --ff-only origin main
mkdir -p /home/pingu/pb/pb_hooks && cp -a pocketbase/pb_hooks/. /home/pingu/pb/pb_hooks/
sudo systemctl restart pocketbase
journalctl -u pocketbase -n 30 --no-pager          # keine JS-Fehler zu wir_extra.pb.js?
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8090/api/wir/partner   # erwartet: 401
sudo systemctl restart wir-push
journalctl -u wir-push -n 20 --no-pager             # "wir-push startet …", keine Fehler
```

Ab jetzt gilt: **Bei jeder neuen App-Version die Nummer `CACHE` in `app/sw.js` erhöhen.** Nur dann erkennt der
Service Worker das Update und zeigt das Banner „✨ Neue Version – tippen zum Aktualisieren“.

---

## (c) Auto-Deploy einrichten (eingerichtet am 21.10.2026)

**Was es macht:** Alle 2 Minuten `git fetch`. Nur wenn `origin/main` neuer ist: `git pull --ff-only`.
- Bei lokalen Änderungen oder wenn der Stand nicht fast-forward ist: **Abbruch mit Log-Eintrag**. Es wird nie etwas überschrieben.
- `pocketbase/pb_hooks/` geändert → nach `/home/pingu/pb/pb_hooks` kopieren und PocketBase neu starten. Es wird nur kopiert, nie etwas gelöscht.
- `pocketbase/pb_migrations/` geändert (seit 22.10.2026) → nach `/home/pingu/pb/pb_migrations` kopieren und PocketBase neu starten; PocketBase spielt neue Migrationen beim Start selbst ein. Danach prüft das Skript bis zu 30 s lang `/api/health` und meldet „FEHLER: pocketbase antwortet … nicht“, falls PocketBase nicht hochkommt.
- `push/` (wir-push) geändert → bei geänderter `package.json` `npm ci`, dann den Dienst neu starten.
- Lock gegen parallele Läufe. Die Ausgaben landen im journal (`wir-deploy`).

**Gewählte Lösung:** Der Dienst läuft als **pingu**, dazu kommt eine **eng begrenzte sudoers-Regel** nur für `systemctl restart pocketbase|wir-push`.
Begründung: Das Skript kommt selbst aus dem Repo und aktualisiert sich bei jedem Pull mit. Liefe es als root, könnte jeder, der auf GitHub pushen kann, Root-Rechte auf dem Pi bekommen. So bekommt er höchstens die Rechte von pingu (die PocketBase ohnehin hat) und darf zwei Dienste neu starten.

```bash
cd /home/pingu/F-r-dich
# 1. sudoers-Regel prüfen und installieren
sudo visudo -cf deploy/sudoers-wir-deploy         # muss "parsed OK" melden
sudo install -m 0440 -o root -g root deploy/sudoers-wir-deploy /etc/sudoers.d/wir-deploy
sudo -l -U pingu | grep systemctl                  # zeigt die erlaubten Befehle
ls -l /usr/bin/systemctl                           # Pfad muss stimmen

# 2. systemd-Dateien installieren
sudo cp deploy/wir-deploy.service deploy/wir-deploy.timer /etc/systemd/system/
sudo systemctl daemon-reload

# 3. einmal von Hand testen
sudo systemctl start wir-deploy.service
journalctl -u wir-deploy -n 30 --no-pager          # ohne neue Commits: keine Ausgabe = alles gut
systemctl status wir-deploy.service --no-pager     # "status=0/SUCCESS"

# 4. Timer aktivieren
sudo systemctl enable --now wir-deploy.timer
systemctl list-timers wir-deploy.timer             # nächster Lauf
```

**Testen:** Am PC eine kleine Änderung pushen, z. B. an der ANLEITUNG. Nach spätestens 2 Minuten:
```bash
journalctl -u wir-deploy -n 30 --no-pager    # "aktualisiert abc1234 -> def5678 …"
journalctl -u wir-deploy -f                  # live mitlesen (Strg+C)
```

**Abschalten:**
```bash
sudo systemctl disable --now wir-deploy.timer        # pausieren / aus
# ganz entfernen:
sudo rm /etc/systemd/system/wir-deploy.service /etc/systemd/system/wir-deploy.timer /etc/sudoers.d/wir-deploy
sudo systemctl daemon-reload
```

**Wenn es „ABBRUCH: lokale Änderungen“ meldet:** `cd /home/pingu/F-r-dich && git status` → Änderungen committen und pushen, oder mit `git checkout -- <datei>` verwerfen.

**Hinweise:**
- Ändern sich `.service`- oder `.timer`-Dateien, werden sie **nicht** automatisch installiert. Dann die Schritte oben wiederholen.
- Eine aus dem Repo gelöschte Hook-Datei bleibt in `/home/pingu/pb/pb_hooks` liegen und muss von Hand entfernt werden.

### Tailscale SSH als Notzugang

Damit du auch ohne SSH-Key von jedem deiner Geräte mit Tailscale auf den Pi kommst:

```bash
sudo tailscale set --ssh
tailscale status            # Pi ist online
```
Danach von einem deiner Geräte im Tailnet: `ssh pingu@<pi-name>` (Name aus `tailscale status`).

**In der Tailscale-Admin-Konsole → Access controls prüfen:**
1. Im Policy-File gibt es einen Abschnitt `"ssh"`. Der darf **nur dich selbst** als Quelle erlauben und nur den Nutzer `pingu` (nicht root), im Modus `check` (dann wird ab und zu per Browser-Login nachgefragt). Sinnvoll ist so etwas:
   ```json
   "ssh": [
     {
       "action": "check",
       "src":    ["deine-tailscale-login@…"],
       "dst":    ["autogroup:self"],
       "users":  ["pingu"]
     }
   ]
   ```
   `autogroup:self` bedeutet: nur Geräte, die **dir** gehören. Der Pi muss also mit deinem Account im Tailnet angemeldet sein (Machines → Spalte „Owner“).
2. Es darf **keine** SSH-Regel mit `"src": ["autogroup:member"]`, `"*"` oder Gruppen geben, in denen andere Personen sind, und keine mit `"action": "accept"` für fremde Quellen.
3. **Machines → Pi → Share:** Falls der Pi mit anderen geteilt ist, z. B. mit dem Account deiner Freundin: Geteilte Nutzer bekommen kein SSH, solange die Regel oben nur dich erlaubt. Trotzdem prüfen.
4. Falls Tailscale-**Funnel** für https://wir.geep-flops.ts.net läuft: Funnel gibt nur den Web-Port frei, nicht SSH. Zur Kontrolle: `tailscale funnel status`.
5. In der Konsole unter Access controls → **Preview rules** prüfen: Nur deine Geräte → Pi → pingu.

Abschalten: `sudo tailscale set --ssh=false`.

---

## (d) Testplan für beide iPhones

Vorher: Auf beiden iPhones die App schließen (aus dem App-Umschalter wischen) und neu öffnen. Steht noch die alte Version da, im Menü unten auf **„↻ App neu laden“** tippen.

**Countdown / Treffen (beide):**
1. Startseite ohne Treffen: Unter der Überschrift steht dezent „+ Nächstes Treffen eintragen“.
2. Antippen → Treffen in 4 Tagen anlegen → Startseite zeigt groß „Noch 4 Tage 💗“ und Datum/Notiz. Das andere iPhone zeigt es nach dem Öffnen auch.
3. Am anderen iPhone über den Countdown → „Unsere Treffen“ → ✎ auf morgen früh ändern → zeigt „Noch … Std. … Min. 💗“. Auf heute ändern → „Heute sehen wir uns 💗“.
4. ✕ löschen geht bei beiden.

**Öffne wenn (Daniel schreibt, sie liest):**
5. Daniel: Menü → „Für dich schreiben“ → die 4 Startkategorien sind da. Eine Kategorie aufklappen, eine Nachricht schreiben → „0 von 1 geöffnet“.
   (Die Startkategorien werden angelegt, wenn der Name oder die E-Mail deines Accounts mit „Daniel“ beginnt bzw. „daniel“ enthält, und nur solange du noch gar keine Kategorie hast.)
6. Sie: Menü → „Öffne wenn …“ → nur Kategorien **mit** Nachricht sind zu sehen, mit Punkt „Ein neuer Brief wartet“. Antippen → Brief-Animation → genau eine Nachricht als Brief → „Schließen 💗“.
7. Daniel: Zurück und wieder „Für dich schreiben“ öffnen → „1 von 1 geöffnet“.
8. Zwei weitere Nachrichten in dieselbe Kategorie → Sie öffnet zweimal und bekommt die zwei *neuen* (ungeöffnete zuerst), danach zufällig aus allen.
9. Andersherum: Sie legt unter „Für dich schreiben“ eine eigene Kategorie für Daniel an → Daniel sieht sie unter „Öffne wenn …“.
10. Sortieren (▲▼), umbenennen (✎), Nachricht bearbeiten und löschen, Kategorie löschen.

**Sicherheit (am PC, optional):** Mit ihrem Login in der Browser-Konsole von https://wir.geep-flops.ts.net
`await (await fetch('/api/collections/open_when_messages/records',{headers:{Authorization:JSON.parse(localStorage.pocketbase_auth).token}})).json()` → `totalItems: 0`.

**Pushs (Benachrichtigungen müssen auf beiden aktiviert sein):**
11. Daniel schreibt 2 Nachrichten kurz hintereinander → etwa 1 Minute später bekommt sie **einen** Push „💌 2 neue Öffne-wenn-Nachrichten für dich“.
12. Treffen für morgen eintragen → heute ab 18:00 bei beiden „Morgen sehen wir uns 💗“, morgen ab 08:00 „Heute sehen wir uns 💗“.
    Schneller testen: Treffen für *heute später* eintragen, wenn es zwischen 08:00 und 11:59 ist → innerhalb von 1 Minute kommt „Heute sehen wir uns 💗“.
13. Menü → „🔔 Benachrichtigungen: Treffen & Briefe“ → Schalter aus → Schritt 11 wiederholen → kein Push.
14. Falls nichts ankommt: `journalctl -u wir-push -n 30` (zeigt „gesendet …“ oder den Fehler). In `push_queue` im Admin-UI steht der Fehler in der Spalte `error`.

**Update-Hinweis:** Nach dem nächsten Push auf GitHub, bei dem die Nummer in `sw.js` erhöht wurde, erscheint nach dem Öffnen der App unten „✨ Neue Version – tippen zum Aktualisieren“. Tippen lädt die neue Version.

---

# Redesign 22.10.2026

Getestet mit einer lokalen PocketBase 0.40.5 und einer **Kopie der Live-Datenbank** (beide Accounts, über 50 UI-Prüfungen in Edge auf iPhone-Größe, alle vier Farbwelten) und einem lokalen Test des Push-Dienstes mit Fake-Endpunkt.

## Was neu ist und wo es liegt

| Wo | Was |
|---|---|
| **Leiste unten** | 🏡 Start · 📸 Erinnerungen · 📅 Dates · 💌 Öffne wenn · 💞 Wir zwei. Der rote Punkt an 💌 zeigt einen neuen Brief. |
| **Avatar oben links** | Einstellungen: Profilbild, Farbwelt, „Zusammen seit“, Benachrichtigungen, App neu laden, 🎁 Wieder einpacken, Abmelden |
| **Start** | Zusammen-Timer im Glow-Kreis (Tage + live Jahre/Monate/Tage/Std./Min./Sek.), beide Profilbilder, Liebe-Glas mit zwei Herzen (füllen sich bis 20, Reset um 00:00 Berlin), „💗 Liebe senden“, darunter Anruf/Support/Nachricht, darunter die Treffen-Karte |
| **Erinnerungen** | Polaroids mit Handschrift (Caveat). Oben Ordner („Alle“ + eigene, ➕ Ordner). Foto antippen → 📁 Ordner / 🗑 Löschen. Ordner löschen lässt die Fotos stehen (dann ohne Ordner). Sortieren per Gedrückthalten bleibt. |
| **Dates** | Kacheln für Treffen, Unsere Daten, Clay Date, Unsere Figuren; darunter die eigenen Reiter + „Neuer Reiter“ |
| **Öffne wenn** | Umschalter „Für mich“ / „Schreiben“. Briefe werden im Briefpapier-Sheet geschrieben (Linien, Handschrift-Überschrift, Zeichenzähler). |
| **Wir zwei** | Alle Aktionen + Verlauf; viele Liebe-Tipps erscheinen als eine Zeile („7× Liebe“) |

„Herz senden“ und „Liebe senden“ sind jetzt **ein** Knopf (Typ `love`; alte `heart`-Pings zählen mit).
Push bei Liebe: gesammelt, **höchstens alle 5 Minuten** einer pro Person: „💗 Daniel hat dir 7× Liebe geschickt“ (+ „Heute schon …×“). Nach einer Serie wartet der Dienst ~20 s, nie länger als 90 s.

## Datenbank (nur additiv, per Migration)

`pocketbase/pb_migrations/1792660000_wir_redesign.js` – wird vom Auto-Deploy kopiert und beim PocketBase-Start eingespielt. Nichts wird umbenannt oder gelöscht:
- neu `photo_folders` (name, emoji, order, author) – beide dürfen anlegen/umbenennen/löschen
- neu `photos.folder` (optional)
- neu `shared_settings` (key, value, updated_by) mit `together_since = 2026-04-10`
- neu `users.theme` (Farbwelt pro Person; zusätzlich im localStorage für den schnellen Start)
- `users.avatar` bekommt das Vorschaubild `200x200`

Der Service Worker steht auf `wir-v6` → auf den iPhones erscheint „✨ Neue Version – tippen zum Aktualisieren“.

## Sicherung vor dem Umbau

- Git-Tag **`vor-redesign`** = Commit `24dbd40` (Stand vorher), auf GitHub gepusht.
- Datenbank-Backup (konsistent über die SQLite-Backup-Funktion, Integritätsprüfung „ok“):
  `/home/pingu/backups/vor-redesign-2026-10-22/` mit `data.db`, `auxiliary.db`, `storage/` (Fotos), `pb_migrations/`, `pb_hooks/`.

---

# Zurück zur alten Version

Die alte App läuft mit der neuen Datenbank unverändert (das Schema wurde nur erweitert). **Normalerweise reicht Schritt 1.**

## 1. Code auf „vor-redesign“ zurücksetzen (am PC)

```bash
cd Documents/F-r-dich
git checkout main && git pull
git checkout vor-redesign -- app push      # App + Push-Dienst wie vorher
git commit -m "Zurück zur Version vor dem Redesign"
git push
```

Das Auto-Deploy holt den Commit innerhalb von 2 Minuten und startet `wir-push` neu. Die App-Dateien liest PocketBase direkt aus dem Repo.
Auf den iPhones erscheint das Update-Banner, weil sich `app/sw.js` geändert hat. Falls nicht: in der alten Version im Menü unten auf „↻ App neu laden“ tippen.

> Bitte **kein** `git reset --hard` + `git push --force`: Dann ist der Stand auf GitHub kein fast-forward mehr und das Auto-Deploy bricht ab („ABBRUCH: … kein fast-forward“).

Prüfen auf dem Pi:
```bash
journalctl -u wir-deploy -n 20 --no-pager     # "aktualisiert … -> …", "wir-push neu gestartet"
cd /home/pingu/F-r-dich && git log --oneline -1
```

Wieder zum Redesign: `git revert --no-edit HEAD && git push`.

## 2. Nur falls Daten kaputt sind: Datenbank-Backup zurückspielen (auf dem Pi)

⚠️ Alles, was nach dem 22.10.2026 00:47 angelegt wurde (Fotos, Pings, Briefe …), geht dabei verloren. Der aktuelle Stand wird vorher beiseitegelegt, nicht gelöscht.

```bash
sudo systemctl stop wir-deploy.timer wir-push pocketbase
cd /home/pingu/pb/pb_data
D=/home/pingu/pb/pb_data.vorher-$(date +%F-%H%M)
mkdir -p "$D" && mv data.db* auxiliary.db* storage "$D"/
cp -a /home/pingu/backups/vor-redesign-2026-10-22/{data.db,auxiliary.db,storage} .
sudo systemctl start pocketbase
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8090/api/health    # erwartet: 200
sudo systemctl start wir-push wir-deploy.timer
```

Beim Start spielt PocketBase die Redesign-Migration wieder ein (sie legt nur die neuen Collections/Felder an). Das schadet der alten App nicht.

---

# Liebe-Update 22.10.2026

Kurz getestet mit einer lokalen PocketBase 0.40.5 und einer Kopie der Live-Datenbank (PocketBase startet, Migration läuft, ein Liebe-Tipp, doppelte Herzfarbe wird abgelehnt).

## Was neu ist

| Wo | Was |
|---|---|
| **Start** | **Ein** großes Glas-Herz statt zwei. Füllstand = Liebe-Tipps von euch beiden heute / 200 (ab 200 voll, leuchtet). Die Flüssigkeit zeigt das Verhältnis in euren Herzfarben (oben deine, unten die der anderen Person, weicher Übergang, Wellen). Darunter die Tageszahlen beider. Reset um 00:00 Europe/Berlin. |
| **💗 Liebe senden** | 0,5 s Pause nach jedem Tipp (Knopf kurz gesperrt, Balken läuft ab, kurze Vibration auf Android – iPhones können im Browser nicht vibrieren). Jeder Tipp zählt sofort im Glas, auch beim anderen (Realtime). |
| **Einstellungen → 💗 Meine Herzfarbe** | 12 runde Farbknöpfe. Die Farbe der anderen Person ist ausgegraut, mit ihrem kleinen Profilbild. |
| **Einstellungen → 🔔** | Keine Schalter mehr, nur noch „Benachrichtigungen aktivieren“ (iOS-Erlaubnis). |

**Push bei Liebe: unverändert gebündelt** wie vorher (höchstens alle 5 Minuten eine: „💗 Daniel hat dir 7× Liebe geschickt“).
**Benachrichtigungen nicht mehr abschaltbar:** wir-push ignoriert `push_prefs`, die Hooks ignorieren `notify_prefs`. Beide Collections bleiben mit ihren Daten bestehen.

## Datenbank (nur additiv)

`pocketbase/pb_migrations/1792700000_wir_liebe.js`:
- neu `users.heart_color` (Text, nur Werte aus der Palette) + **Unique-Index** `idx_users_heart_color` (leere Werte ausgenommen) → zwei Personen können serverseitig nie dieselbe Farbe haben (Fehler `validation_not_unique`)
- Standardfarben beim ersten Lauf: Daniel = Rosa, Ida = Himmel (nach Anlegedatum)
- neu `pings.series` (Serien-Zähler: Tipps innerhalb von 10 s nach dem letzten = selbe Serie, setzt der Hook `pb_hooks/wir_liebe.pb.js`)

Service Worker: `wir-v7`.

## Sicherung vorher

- Git-Tag **`vor-liebe-update`** = Commit `8a2b584`, auf GitHub gepusht.
- Datenbank-Backup (SQLite-Backup-Funktion, Integritätsprüfung „ok“): `/home/pingu/backups/vor-liebe-update-2026-10-22/` mit `data.db`, `auxiliary.db`, `storage/`, `pb_migrations/`, `pb_hooks/`.

## Zurück zur Version davor

Das Schema wurde nur erweitert, die alte App läuft damit unverändert. **Normalerweise reicht Schritt 1.**

**1. Code zurück (am PC):**
```bash
cd Documents/F-r-dich
git checkout main && git pull
git checkout vor-liebe-update -- app push pocketbase/pb_hooks
git rm -q --cached pocketbase/pb_hooks/wir_liebe.pb.js; rm pocketbase/pb_hooks/wir_liebe.pb.js
git commit -m "Zurück zur Version vor dem Liebe-Update"
git push
```
Danach auf dem Pi die Hook-Datei entfernen (das Auto-Deploy löscht keine Dateien) und PocketBase neu starten:
```bash
rm /home/pingu/pb/pb_hooks/wir_liebe.pb.js
sudo systemctl restart pocketbase
```
Kein `git reset --hard` + `push --force` (sonst bricht das Auto-Deploy ab). Wieder vor: `git revert --no-edit HEAD && git push`.

**2. Nur falls Daten kaputt sind:** wie oben unter „Zurück zur alten Version → 2.“, aber mit dem Ordner
`/home/pingu/backups/vor-liebe-update-2026-10-22/`. ⚠️ Alles nach dem 22.10.2026 06:57 geht dabei verloren.

---

# Spiele-Update 22.10.2026

Getestet mit einer lokalen PocketBase 0.40.5 und einer **Kopie der Live-Datenbank**: 43 API-Tests (u. a. Rechte, Zugprüfung, Matt, Remis, en passant, Rochade, Umwandlung, Sudoku-Prüfung) und 42 UI-Prüfungen mit beiden Accounts parallel in Edge auf iPhone-Größe, alle vier Farbwelten, alle bisherigen Bereiche.

## Was neu ist und wo es liegt

| Wo | Was |
|---|---|
| **Leiste unten** | 🏡 Start · 📸 Erinnerungen · 📅 Dates · 💌 Öffne wenn · 🎲 **Spiele**. Roter Punkt an 🎲, wenn du in Schach/Tic Tac Toe am Zug bist oder ein Remis-Angebot wartet. |
| **Start → „💞 Wir zwei“** | „Wir zwei“ (Anruf, Support, Nachricht, Verlauf) ist jetzt eine Karte unten auf der Startseite. Liebe/Anruf/Support/Nachricht gibt es dort ohnehin schon. Pushs, die nach „Wir zwei“ führen, funktionieren weiter. |
| **Spiele** | Drei Glas-Karten mit Icon, Statuszeile und Spielstand-Kacheln (DU / REMIS bzw. UNENTSCHIEDEN / Partnerin) und rundem ▶-Knopf. |
| **Schach** | Ohne Zeitlimit, asynchron. Figur antippen → Zielfelder (Punkte, Schlagen = Ring) → Zielfeld antippen. Letzter Zug hell markiert, Schach rot am König, Brett aus eigener Sicht, Zugliste mit deutschen Kürzeln (Sf3), geschlagene Figuren + Materialvorteil, Remis anbieten/annehmen/ablehnen/zurückziehen, Aufgeben, Umwandlung mit Auswahl. Mehrere Partien nacheinander (immer eine aktive), Farben wechseln automatisch ab oder „Ich will Weiß/Schwarz“. Bilanz + letzte Partien. Eigene runde SVG-Figuren, Brettfarben pro Farbwelt. |
| **Sudoku** | Leicht/Mittel/Schwer (38/31/≈25 Vorgaben), jedes Rätsel neu generiert mit garantiert eindeutiger Lösung. Zahlenleiste mit Restanzahl, ✏️ Notizen, Radierer, Rückgängig, Hervorhebung (Zeile/Spalte/Block + gleiche Zahlen), Schalter „Fehler rot markieren“. Speichert automatisch (Handy sofort, Server alle paar Sekunden + beim Schließen). Punkte: 10/25/50 + Zeitbonus (bis zur Zielzeit 10/20/35 min, max. noch einmal so viel) − 2/4/6 pro Fehler, mindestens 20 %. Rangliste für beide (Punkte, gelöst pro Stufe, Bestzeiten). |
| **Tic Tac Toe** | „Gegen KI“ (Leicht, Mittel, Schwer = Minimax, unschlagbar; wer anfängt wechselt) und „Gegeneinander“ (asynchron, Anfang wechselt). Zeichen in euren Herzfarben, Gewinnlinie wird gezeichnet, Kacheln Du/Unentschieden/Gegner. |

**Pushs** (über `push_queue`, verschickt von wir-push, Tippen öffnet das Spiel):
„♟️ Du bist am Zug – Daniel spielte Sf3“, „♟️ Schach! Du bist am Zug“, „♟️ Schachmatt“, „♟️ Remis“, „🤝 Remis-Angebot“, „♟️ Du hast gewonnen 🎉 – … hat aufgegeben“, „⭕ Du bist am Zug – … hat gesetzt“, „⭕ Tic Tac Toe – … hat gewonnen“. Noch nicht verschickte Spiel-Pushs werden durch den neuesten ersetzt (keine Flut). wir-push hört jetzt zusätzlich per Realtime auf `push_queue` → Spiel-Pushs kommen sofort.

## Sicherheit (serverseitig)

Alle Züge laufen über Routen in `pocketbase/pb_hooks/wir_spiele.pb.js` (Logik in `spiele_lib.js`, Regeln über `chess.js`):
`POST /api/games/chess/new | {id}/move | {id}/resign | {id}/draw`, `POST /api/games/ttt/new | {id}/move | {id}/resign | ai`, `POST /api/games/sudoku/finish`.
- `chess_games`, `ttt_games`, `sudoku_scores`: Anlegen/Ändern/Löschen über die normale API **verboten** (Regel leer = nur Superuser). Lesen nur, wer mitspielt (Rangliste: beide).
- Zug nur in eigener Partie, nur wenn man am Zug ist, nur legale Züge (Server spielt die ganze Zugliste nach, erkennt Matt/Patt/3-fache Wiederholung/zu wenig Material/50 Züge). Doppeltipp/veralteter Stand → 409.
- Sudoku-Punkte vergibt der Server: Vorgaben müssen zur Stufe passen und erhalten bleiben, Lösung muss gültig sein.
- `sudoku_progress`: nur die eigene Person sieht/ändert ihren Stand.
- `app/lib/chess.js` (Browser) und `pocketbase/pb_hooks/chess.js` (Server) sind dieselbe Datei: chess.js 0.13.4 (BSD-2), nur `export` entfernt.

## Datenbank (nur additiv)

`pocketbase/pb_migrations/1792800000_wir_spiele.js` legt vier neue Collections an, an bestehenden ändert sich nichts: `chess_games`, `ttt_games`, `sudoku_progress` (eindeutig pro Person), `sudoku_scores`. Service Worker: `wir-v9`.

## Sicherung vorher

- Git-Tag **`vor-spiele`** = Commit `b5bbc9f`, auf GitHub gepusht.
- Datenbank-Backup (SQLite-Backup-Funktion, Integritätsprüfung „ok“): `/home/pingu/backups/vor-spiele-2026-10-22/` mit `data.db`, `auxiliary.db`, `storage/`, `pb_migrations/`, `pb_hooks/` (Stand 22.10.2026 16:52).

## Zurück auf „vor-spiele“

Das Schema wurde nur erweitert, die alte App läuft damit unverändert. **Normalerweise reicht Schritt 1.**

**1. Code zurück (am PC):**
```bash
cd Documents/F-r-dich
git checkout main && git pull
git checkout vor-spiele -- app push pocketbase/pb_hooks
git rm -q app/games.js app/games.css app/lib/chess.js pocketbase/pb_hooks/wir_spiele.pb.js pocketbase/pb_hooks/spiele_lib.js pocketbase/pb_hooks/chess.js
git commit -m "Zurück zur Version vor den Spielen"
git push
```
Das Auto-Deploy holt das innerhalb von 2 Minuten, startet PocketBase und wir-push neu. Danach auf dem Pi die Spiele-Hooks entfernen (das Auto-Deploy löscht keine Dateien) und PocketBase neu starten:
```bash
rm /home/pingu/pb/pb_hooks/wir_spiele.pb.js /home/pingu/pb/pb_hooks/spiele_lib.js /home/pingu/pb/pb_hooks/chess.js
sudo systemctl restart pocketbase
```
Die vier Spiele-Collections bleiben einfach ungenutzt stehen. Kein `git reset --hard` + `push --force` (sonst bricht das Auto-Deploy ab). Wieder vor: `git revert --no-edit HEAD && git push`.

**2. Nur falls Daten kaputt sind:** wie oben unter „Zurück zur alten Version → 2.“, aber mit dem Ordner
`/home/pingu/backups/vor-spiele-2026-10-22/`. ⚠️ Alles nach dem 22.10.2026 16:52 geht dabei verloren.

---

# Herzstadt 22.10.2026 (Immobilienspiel)

Eigenes Spiel nach den klassischen Regeln. **Kein** „Monopoly“-Name, keine Original-Straßen oder -Karten (Marke von Hasbro): eigene Straßen, eigene Texte, eigenes Design.
Getestet: Engine mit 400 Zufallspartien und knapp 2 Mio. Aktionen (nie negatives Geld, Häuserbilanz der Bank stimmt immer, abgelehnte Aktionen ändern nichts), 16 API-Tests, 18 UI-Prüfungen mit beiden Accounts parallel, alle Farbwelten; dazu der Spiele-Test von vorher erneut grün.

## Was es kann

- 40 Felder: 22 Straßen in 8 Farbgruppen, 4 Bahnhöfe, 2 Werke, Steuern, 🎁 Überraschung, 💌 Liebesbrief (je 16 Karten), Gefängnis, Kuschelpause, Ab ins Gefängnis.
- Kaufen oder **Versteigern** (beide bieten verdeckt, höheres Gebot gewinnt, Gleichstand = bleibt bei der Bank).
- Miete, doppelte Miete bei ganzer Farbgruppe, Häuser gleichmäßig bauen/verkaufen, Hotels, Bank mit 32 Häusern/12 Hotels, Hypotheken (+10 % beim Ablösen).
- Pasch = nochmal, dreimal Pasch = Gefängnis; Gefängnis: 50 € / Karte / Pasch (3 Versuche).
- Schulden: Geld durch Verkaufen/Hypotheken auftreiben, sonst aufgeben → die andere Person gewinnt.
- Handeln jederzeit: Grundstücke, Geld, Gefängnis-frei-Karten.
- Der **Server würfelt** und prüft jede Aktion (`/api/games/mono/new`, `/api/games/mono/{id}/act`), Versionsnummer gegen Doppeltipps.
- Pushs: „🏙️ Du bist am Zug“ (mit Zusammenfassung), „🔨 Versteigerung – dein Gebot“, „⚠️ Du musst zahlen“, „🤝 Tauschangebot“, Spielende.

## Dateien

`app/lib/mono.js` (= `pocketbase/pb_hooks/mono.js`, dieselbe Datei: Brett, Karten, Regeln), `app/mono-ui.js` (Oberfläche), Styles in `app/games.css`, Routen in `pb_hooks/wir_spiele.pb.js`, Laden/Speichern in `spiele_lib.js`, Migration `pb_migrations/1792850000_wir_herzstadt.js` (neue Collection `mono_games`, nur additiv). Service Worker `wir-v11`.

Hinweis: PocketBase hat ein Rate-Limit (300 Anfragen / 10 s pro Gerät) – beim Spielen kommt man da nicht hin.

## Sicherung vorher

Git-Tag **`vor-herzstadt`** = `297c693`; DB-Backup `/home/pingu/backups/vor-herzstadt-2026-10-22/` (17:50, Integritätsprüfung „ok“).

## Zurück auf „vor-herzstadt“

```bash
cd Documents/F-r-dich
git checkout main && git pull
git checkout vor-herzstadt -- app push pocketbase/pb_hooks
git rm -q app/mono-ui.js app/lib/mono.js pocketbase/pb_hooks/mono.js
git commit -m "Zurück zur Version vor Herzstadt" && git push
```
Auf dem Pi danach: `rm /home/pingu/pb/pb_hooks/mono.js && sudo systemctl restart pocketbase`. Die Collection `mono_games` bleibt ungenutzt stehen.

---

# 22.10.2026: 0,5-s-Pause beim Liebe-Herz wieder drin

Die kurz entfernte Pause nach jedem Tipp ist auf Wunsch wieder aktiv (Stand wie vorher). Service Worker `wir-v13`.

---

# 22.10.2026: Am-Zug-Hinweise + Erinnern-Knopf

- Wer in einem Spiel (Schach, Tic Tac Toe, Herzstadt) dran ist, sieht oben auf **Start** einen Hinweis „Du bist am Zug: …“ (antippen → Spiel), einen Punkt am Spiele-Tab, eine Zahl am App-Symbol (wo unterstützt) und – wenn die App gerade woanders offen ist – eine kurze Einblendung. Pushs gab es schon vorher.
- **🔔 Erinnern**: Wer auf die andere Person wartet, hat im Spiel einen Knopf „🔔 Name erinnern“. Der schickt einen Push („Erinnerung: Du bist am Zug“). Pro Spiel höchstens alle **10 Minuten** (prüft der Server, Antwort 429).
- Route `POST /api/games/nudge` `{ game: 'chess' | 'ttt' | 'mono' }` in `wir_spiele.pb.js`, Logik `nudge()` in `spiele_lib.js`. Die Pause wird über `push_queue.key = nudge:<spiel>:<partie>:<zeit>` erkannt – **keine Schemaänderung**.
- Client: `app/games.js` (Abschnitt „Wer ist dran?“), Herzstadt meldet sich per Event `wir:turn` aus `mono-ui.js`. Service Worker `wir-v14`.

Zurück: Git-Tag **`vor-erinnern`** = `87bd2a3`.
```bash
git checkout vor-erinnern -- app pocketbase/pb_hooks && git commit -m "Zurück vor Erinnern" && git push
```
Keine DB-Änderung, daher kein Backup nötig (Einträge in `push_queue` sind normale Pushs).

---

# Heart Coins + Gutschein-Shop 23.10.2026 (Etappe 1)

Getestet mit einer lokalen PocketBase 0.40.5 und einer **Kopie der Live-Datenbank**: 35 API-Tests mit beiden Accounts (u. a. 5× parallel Tagesbonus → genau eine Gutschrift, Dreifachtipp beim Verschenken → ein Gutschein und eine Abbuchung, Client kann Konto/Ledger/Gutscheine weder anlegen noch ändern noch löschen, fremdes Ledger unsichtbar, kein negativer Kontostand, Summe Ledger = Kontostand) und UI-Test mit beiden Accounts parallel (Verschenken → Push-Ziel → Einlösen → Realtime beim Schenkenden → Erfüllt ✓), alle bisherigen Bereiche geöffnet, keine Konsolenfehler.
Das Casino kommt als **Etappe 2**; im Sheet steht dort vorerst „Bald verfügbar“.

## Was neu ist und wo es liegt

| Wo | Was |
|---|---|
| **Oben neben dem Avatar** | Coin-Chip mit Kontostand. Bei Gutschrift hüpft er und zeigt „+N“. Roter Punkt, wenn ein Gutschein aufs Einlösen oder Erfüllen wartet. |
| **Chip antippen** | Bottom-Sheet „Heart Coins“: **Verlauf** (heute verdient, „So sammelst du Heart Coins“, alle Buchungen), **Shop** (🎁 Verschenken / 🎟️ Gutscheine), **Casino** (bald verfügbar). Kein neuer Reiter unten. |
| **Shop → Verschenken** | Gutschein antippen → Karte „Von Daniel für Ida“, optional ein kleiner Gruß → „Ida schenken“. Man kauft nie für sich selbst. |
| **Shop → Gutscheine** | „Für dich“: erhaltene Karten mit **Einlösen** (Push an den Schenkenden). „Von dir verschenkt“: bei eingelösten **Erfüllt ✓**. Darunter „Eingelöste Gutscheine“ (Verlauf). |

**Verdienen** (alles bucht der Server):
- Start: 500 · Tagesbonus beim ersten Öffnen am Tag (Berlin): +20
- 💗 Liebe senden: +1 pro Tipp (zum Schutz höchstens 200 pro Tag, so viel wie das volle Glas)
- 💌 Öffne-wenn-Brief ab 40 Zeichen: +25, höchstens 5 pro Tag
- 📸 Foto (Erinnerungen oder Clay): +5, höchstens 5 pro Tag
- ✓ Geschenkten Gutschein erfüllen: +15
Coins kann man **nicht** mit echtem Geld kaufen, es gibt keine Kauf-Option.

**Pushs** (Art `gift` in `push_queue`, Tippen öffnet das Gutschein-Fach): „🎁 Daniel hat dir einen Gutschein geschenkt: Massage 15 min“, „🎟️ Ida löst deinen Gutschein ein: …“, „✓ Daniel hat deinen Gutschein erfüllt: …“.

## Sortiment ändern

Admin-UI → Collections → **shop_items**: `name`, `emoji`, `description`, `price`, `active` (aus = nicht mehr im Shop), `order`. 16 Startgutscheine von 100 bis 800 (Wunsch frei). Schon verschenkte Gutscheine behalten Name/Preis (Kopie in `vouchers`).

## Sicherheit / Technik

- `pocketbase/pb_hooks/wir_coins.pb.js` (Routen + Verdienen-Hooks), Logik in `coins_lib.js`.
  Routen: `GET /api/coins/me`, `POST /api/coins/daily`, `POST /api/shop/gift {item, note, key}`, `POST /api/vouchers/{id}/redeem`, `POST /api/vouchers/{id}/fulfill`.
- Jede Buchung läuft über `book()`: **eine Transaktion** schreibt Ledger-Eintrag und Kontostand zusammen, prüft „nicht unter 0“ und hat einen **Idempotenz-Schlüssel** (`coin_ledger.key`, eindeutiger Index, für Clients versteckt). Gleicher Schlüssel nochmal → keine zweite Buchung.
- `coin_wallets`, `coin_ledger`, `vouchers`, `shop_items`: Anlegen/Ändern/Löschen über die API verboten (nur Superuser/Hooks). Lesen: Konto und Ledger nur die eigenen, Gutscheine nur wer schenkt oder beschenkt wird.
- Client: `app/coins.js`, `app/coins.css`; Chip + Sheets in `app/index.html`. `push/index.js`: `gift` → `coins:vouchers`. Service Worker `wir-v15`.

## Datenbank (nur additiv)

`pocketbase/pb_migrations/1792900000_wir_coins.js`: neue Collections `coin_wallets`, `coin_ledger`, `shop_items` (+ Startsortiment), `vouchers`. An bestehenden Collections ändert sich nichts. Konten entstehen beim ersten Aufruf (mit Startguthaben).

## Sicherung vorher

- Git-Tag **`vor-shop`** = Commit `91ca702`, auf GitHub gepusht.
- DB-Backup (SQLite-Backup-Funktion, Integritätsprüfung „ok“): `/home/pingu/backups/vor-shop-2026-10-23/` mit `data.db`, `auxiliary.db`, `storage/`, `pb_migrations/`, `pb_hooks/` (Stand 23.10.2026 06:54).

## Zurück auf „vor-shop“

Das Schema wurde nur erweitert, die alte App läuft damit unverändert. **Normalerweise reicht Schritt 1.**

**1. Code zurück (am PC):**
```bash
cd Documents/F-r-dich
git checkout main && git pull
git checkout vor-shop -- app push pocketbase/pb_hooks
git rm -q app/coins.js app/coins.css pocketbase/pb_hooks/wir_coins.pb.js pocketbase/pb_hooks/coins_lib.js
git commit -m "Zurück zur Version vor dem Shop" && git push
```
Das Auto-Deploy holt das innerhalb von 2 Minuten und startet wir-push neu. Danach auf dem Pi die Hooks entfernen (das Auto-Deploy löscht keine Dateien) und PocketBase neu starten:
```bash
rm /home/pingu/pb/pb_hooks/wir_coins.pb.js /home/pingu/pb/pb_hooks/coins_lib.js
sudo systemctl restart pocketbase
```
Die vier neuen Collections bleiben ungenutzt stehen. Kein `git reset --hard` + `push --force` (sonst bricht das Auto-Deploy ab). Wieder vor: `git revert --no-edit HEAD && git push`.

**2. Nur falls Daten kaputt sind:** wie oben unter „Zurück zur alten Version → 2.“, aber mit dem Ordner
`/home/pingu/backups/vor-shop-2026-10-23/`. ⚠️ Alles nach dem 23.10.2026 06:54 geht dabei verloren.

---

# 23.10.2026: Shop wieder raus

Auf Wunsch sind **Shop und Gutschein-Fach entfernt**. Es bleiben: Coin-Chip, Kontostand, Verdienen (Liebe, Briefe, Fotos, Tagesbonus), Sheet mit **Verlauf** und **Casino (bald verfügbar)**.
- Entfernt: Routen `/api/shop/gift`, `/api/vouchers/{id}/redeem|fulfill` (jetzt 404), Shop-Bereich und Schenken-Sheet in der App, der +15-Bonus fürs Erfüllen, Push-Art `gift` in wir-push.
- Datenbank unverändert: `shop_items` und `vouchers` bleiben leer bzw. ungenutzt stehen (live waren noch keine Gutscheine verschenkt). Service Worker `wir-v16`.
- Shop zurückholen: `git revert --no-edit <commit "Shop wieder raus"> && git push`.
- Ganz zurück auf „vor-shop“: siehe Abschnitt davor. Bei `git rm` dann nur noch die Dateien angeben, die es noch gibt.

---

# Blackjack 23.10.2026 (Casino, nur Spielgeld)

Getestet:
- **Regeln:** 19 Engine-Tests und 200.000 Zufallsrunden in Node. Die Blackjack-Quote liegt bei 4,6 %, alle Runden wurden korrekt abgerechnet.
- **API:** 25 Tests gegen eine lokale PocketBase 0.40.5 mit einer Kopie der Live-DB und beiden Accounts:
  - Dreifachtipp ergibt eine Runde.
  - Doppeltipp auf „Karte“ wird nur einmal ausgeführt.
  - Fremde Runden lassen sich nicht spielen.
  - Stapel und verdeckte Karte sind unsichtbar.
  - Bei 40 Runden mit Teilen und Verdoppeln stimmt jede Runde mit dem Ledger überein.
  - Das Tageslimit greift.
- **UI:** im Browser mit Teilen und Verdoppeln getestet, in der hellen und der dunklen Farbwelt, keine Konsolenfehler.

## Was es kann

- **Wo:** Coin-Chip → Sheet → **Casino** → Blackjack. Der Pfeil zurück führt wieder dorthin. Es gibt keinen neuen Reiter.
- **Regeln:**
  - 6 Decks, jede Runde frisch gemischt.
  - Der Dealer steht auf allen 17 und schaut bei Ass oder Zehn sofort nach Blackjack.
  - Blackjack zahlt 3:2 (aufgerundet).
  - Verdoppeln geht mit zwei Karten, auch nach dem Teilen. Ausnahme: geteilte Asse.
  - Teilen geht einmal pro Runde, bei gleichwertigen Karten (z. B. K + D). Geteilte Asse bekommen je eine Karte.
  - Keine Versicherung.
- **Einsatz:** 5–100 Coins über Chips (5/10/25/50/100). Der letzte Einsatz wird gemerkt.
- **Schutz:** Pro Berliner Tag kann man höchstens **300 Coins** verlieren. Offene Einsätze zählen schon als Verlust. Danach steht auf dem Knopf „Tageslimit erreicht – morgen wieder“. Hinweis unter dem Tisch: „Spielgeld – kein echtes Geld“.
- **Animationen:** Karten fliegen auf den Tisch, die Dealer-Karte wird umgedreht, Ergebnis-Banner, Herzchen bei Gewinn, der Coin-Chip zählt mit.

## Technik / Sicherheit

- Routen in `pocketbase/pb_hooks/wir_casino.pb.js`:
  - `GET /api/casino/bj`: aktuelle bzw. letzte Runde, Kontostand, Limits
  - `POST /api/casino/bj/start {bet, key}`
  - `POST /api/casino/bj/{id}/act {action: hit|stand|double|split, v}`
- Logik in `casino_lib.js`, die Regeln liegen rein in `blackjack.js`.
- **Zufall:** `$security.randomStringWithAlphabet` (kryptografisch sicher), Mischen ohne Verzerrung.
- **Buchungen:** Einsatz, Verdoppeln, Teilen und Gewinn laufen über `coins.book()`. Jede Buchung hat einen eindeutigen Schlüssel `bj:<runde>:bet|double:<hand>|split:<hand>|payout` und läuft in derselben Transaktion wie der Spielzug. Den Start schützt zusätzlich der Client-Schlüssel (`casino_rounds.ckey`, eindeutig). Jeder Zug prüft die Versionsnummer `v`, ein Doppeltipp gibt 409.
- **Rechte:** `casino_rounds` kann man über die API weder anlegen noch ändern noch löschen. Lesen darf nur die eigene Person. Die Felder `state` (Stapel und Karten) und `ckey` sind versteckt, nur der Server sieht sie.
- **Client:** `app/casino.js`, `app/casino.css`, Seite `s-bj` in `app/index.html`. Service Worker `wir-v17`.

## Datenbank (nur additiv)

`pocketbase/pb_migrations/1792950000_wir_casino.js` legt die neue Collection `casino_rounds` an.

## Sicherung vorher

- Git-Tag **`vor-blackjack`** = `0974681`
- DB-Backup: `/home/pingu/backups/vor-blackjack-2026-10-23/` (07:20, Integritätsprüfung „ok“)

## Zurück auf „vor-blackjack“

```bash
cd Documents/F-r-dich
git checkout main && git pull
git checkout vor-blackjack -- app pocketbase/pb_hooks
git rm -q app/casino.js app/casino.css pocketbase/pb_hooks/wir_casino.pb.js pocketbase/pb_hooks/casino_lib.js pocketbase/pb_hooks/blackjack.js
git commit -m "Zurück zur Version vor Blackjack" && git push
```
Danach auf dem Pi:
```bash
rm /home/pingu/pb/pb_hooks/wir_casino.pb.js /home/pingu/pb/pb_hooks/casino_lib.js /home/pingu/pb/pb_hooks/blackjack.js
sudo systemctl restart pocketbase
```
`casino_rounds` bleibt ungenutzt stehen. Falls Daten kaputt sind: Backup wie oben unter „Zurück zur alten Version → 2.“ mit dem Ordner `vor-blackjack-2026-10-23`.

---

# Konsole, Aktivitäts-Log, Online-Punkt 23.10.2026

Getestet mit einer lokalen PocketBase 0.40.5 (Kopie der Live-DB):
- **API:** 26 Tests mit beiden Accounts. Unter anderem: ohne Login 401, Collection direkt weder lesbar noch beschreibbar, zwei Herzschläge ergeben eine Sitzung, unbekannte Bereiche und Ansichten unter 2 s werden verworfen, höchstens 60 Ereignisse pro Herzschlag, Push „Brief geöffnet“ kommt nur einmal, Sudoku-Pushs.
- **Löschung:** Der Cron löscht einen 91 Tage alten Eintrag, alle anderen bleiben.
- **Browser:** beide Accounts parallel (Online-Punkt, Konsole, gebündelter Minuten-Herzschlag), keine Konsolenfehler.

## Was neu ist

| Wo | Was |
|---|---|
| **Einstellungen → ganz unten „⌨️ Konsole“** | Für **beide** gleich, mit denselben Daten über beide Personen. Kein Admin-Schalter. (Der Hinweis-Satz darunter wurde am 23.10.2026 auf Wunsch entfernt.) |
| **Konsole** | Kleines Terminal in der Farbwelt. Ausgabe oben (scrollbar), unten die Eingabezeile `> `. Es gibt keine Hilfe, keine Vorschläge und keine Befehlsliste. Alles andere ergibt „Unbekannter Befehl“. |
| **Startseite / Wir zwei** | Grüner Punkt (pulsierend) am Profilbild der anderen Person, solange sie online ist |
| **Push** | „💌 Ida hat deinen Brief geöffnet“ an die schreibende Person, sobald ein Öffne-wenn-Brief zum ersten Mal geöffnet wird. Tippen öffnet „Öffne wenn“. |
| **Push** | „🧩 Ida hat ein Sudoku angefangen“ (mit Stufe) und „🧩 Ida hat ein Sudoku gelöst“ (Stufe, Zeit, Punkte) an die andere Person. Noch nicht verschickte Sudoku-Pushs werden durch den neuesten ersetzt. |

## Befehle (nur hier dokumentiert)

| Befehl | Ausgabe |
|---|---|
| `/online` | pro Person: gerade online ja/nein, zuletzt online, die letzten 12 Sitzungen mit Start, Ende und Dauer |
| `/log` | Aktivitäts-Log beider Personen, neueste zuerst (60 Einträge), nach Tagen gruppiert: App geöffnet/geschlossen (mit Online-Dauer), besuchte Bereiche mit Dauer (Spiele mit 🎲), 👀 Öffne-wenn-Brief geöffnet (Kategorie), Foto angesehen, Bild im Reiter angesehen, 🎲 Sudoku angefangen/gelöst. Bei Reitern (Dates/Überraschungen) steht der Reitername dabei. |
| `/b` | zuletzt verschickte Benachrichtigungen (30), nach Tagen: Uhrzeit, ✓ zugestellt / ✗ nicht zugestellt (mit Grund, z. B. „kein Push-Abo“), Empfänger, Titel – Text. `/b ida`, `/b 100`, `/b 100 ida` wie bei `/log`. Gilt erst ab Einführung (17.11.2026, wir-v88). |
| `/log 150` | mehr Einträge (höchstens 300) |
| `/log ida` / `/log daniel` | nur eine Person (Namensanfang reicht). Kombinierbar: `/log 100 ida` |
| `/heute` | Zusammenfassung von heute pro Person: wie oft geöffnet, Online-Zeit der abgeschlossenen Sitzungen, die 6 längsten Bereiche |
| `/clear` | Ausgabe leeren |

## Wie erfasst wird (sparsam)

- Die App sammelt Bereichswechsel (mit Dauer) und Gesehen-Ereignisse im Speicher. Sie schickt sie gebündelt per `POST /api/act/beat`: höchstens einmal pro Minute, sofort beim Schließen bzw. In-den-Hintergrund-Gehen, oder ab 20 gesammelten Ereignissen. Ohne Verbindung bleiben sie liegen und gehen beim nächsten Mal mit (höchstens 150).
- **Sitzung** = App sichtbar von–bis. Ein Herzschlag verlängert die Sitzung. War man unter 30 s weg, läuft dieselbe Sitzung weiter.
- **Online:** Die Sitzung ist nicht beendet und der letzte Herzschlag liegt unter 150 s zurück. Die Antwort auf jeden Herzschlag enthält den Online-Status beider Personen, daraus kommt der grüne Punkt. Beim Öffnen der Startseite wird er zusätzlich frisch geholt (`GET /api/act/presence`).
- **Serverseitig erfasst:** Öffne-wenn-Brief geöffnet (Hook auf `open_when_messages.opened_at`), Sudoku angefangen (neues Rätsel in `sudoku_progress`) und gelöst (`sudoku_scores`).
- **Server prüft:** nur bekannte Bereiche, Zeiten werden gekappt (höchstens 6 h zurück, nicht in der Zukunft), Text höchstens 120 Zeichen.
- **Aufbewahrung:** Cron `wir_activity_cleanup` täglich 03:33 löscht alles, was älter als **90 Tage** ist.

## Technik

- Collection `activity` (Migration `pb_migrations/1793000000_wir_activity.js`, nur additiv). Alle API-Regeln sind leer: Lesen und Schreiben geht nur über die Routen, die einen Login verlangen.
- Routen: `pb_hooks/wir_activity.pb.js` mit `POST /api/act/beat`, `GET /api/act/presence`, `GET /api/console/online`, `GET /api/console/log?limit=&user=`. Logik in `activity_lib.js`.
- Push-Arten `owread` → Öffne wenn und `sudoku` → Sudoku (`push/index.js`).
- Client: `app/activity.js`, `app/activity.css`. Service Worker `wir-v18`.

## Sicherung vorher / zurück

Git-Tag **`vor-konsole`** = `92be96a`; DB-Backup `/home/pingu/backups/vor-konsole-2026-10-23/` (11:50, Integritätsprüfung „ok“).
```bash
cd Documents/F-r-dich && git checkout main && git pull
git checkout vor-konsole -- app push pocketbase/pb_hooks
git rm -q app/activity.js app/activity.css pocketbase/pb_hooks/wir_activity.pb.js pocketbase/pb_hooks/activity_lib.js
git commit -m "Zurück vor die Konsole" && git push
# auf dem Pi:
rm /home/pingu/pb/pb_hooks/wir_activity.pb.js /home/pingu/pb/pb_hooks/activity_lib.js && sudo systemctl restart pocketbase
```
Die Collection `activity` bleibt ungenutzt stehen. Sollen die Daten ganz weg, im Admin-UI die Collection `activity` löschen.

---

# Eigene Spiele-App 26.10.2026 (https://wir.geep-flops.ts.net:8443)

Alle Spiele, Heart Coins, Shop und Casino sind aus Wir in eine eigene PWA **„Spiele“** gezogen. Eigener Origin (Port 8443) = eigenes Symbol auf dem Home-Bildschirm, eigener Service Worker (`spiele-v1`), eigenes Manifest. Backend bleibt **dieselbe PocketBase** (gleiche Accounts, gleiche Daten): Die Spiele-App ruft die API unter https://wir.geep-flops.ts.net auf (CORS: PocketBase erlaubt alle Origins, geprüft).

Getestet mit einer lokalen PocketBase 0.40.5 und einer **Kopie des Backups** (nicht der echten DB), beide Accounts parallel:
- **API:** 20 Tests: Shop (Dreifachtipp → ein Gutschein, genau eine Abbuchung, Einlösen/Erfüllen nur durch die richtige Person, +15 beim Erfüllen, nichts direkt änderbar), `push_subs.app` (nur `wir`/`spiele`, fremde Abos verboten), neue Bereiche im Aktivitäts-Log, `/shared/` über PocketBase.
- **Push-Dienst** mit Fake-Endpunkt: Schachzug → nur Spiele-Abo, Anruf-Ping → nur Wir-Abo (auch altes Abo ohne `app`), ohne Spiele-Abo → ersatzweise an Wir.
- **UI:** 45 Prüfungen in Edge auf iPhone-Größe (Login, alle Spiele, Live-Züge, Coins, Shop mit Einlösen/Erfüllen zwischen beiden, Blackjack, Konsole, Farbwelt im Profil, Push-Ziel per `#go=`), alle vier Farbwelten, keine Konsolenfehler.

## Was wo ist

| Wo | Was |
|---|---|
| **Leiste unten** | 🏠 Start · 💞 Zu zweit (Schach, Tic Tac Toe, Herzstadt; roter Punkt, wenn du dran bist) · 🧩 Denkspiele (Sudoku; Solitär + Schach gegen KI als „bald“) · 🎰 Casino (Blackjack) · 🎁 Shop (Punkt, wenn ein Gutschein aufs Einlösen/Erfüllen wartet) |
| **Start** | „Hallo …“, beide Profilbilder (grüner Punkt = online), **Wer ist dran** pro Spiel (antippen → Spiel), Heart-Coins-Karte (Kontostand, heute verdient → Verlauf), **Letzte Aktivitäten** (Züge, Ergebnisse, Sudoku, Gutscheine, eigene Coin-Buchungen) |
| **Oben** | Avatar → Einstellungen, Coin-Chip → Verlauf |
| **Einstellungen** | Farbwelt (gespeichert in `users.theme`, gilt auch in Wir), Herzfarbe, Benachrichtigungen (nur für diese App), „Wir öffnen“, App neu laden, Abmelden, ⌨️ Konsole (gleiche Befehle wie in Wir) |
| **Shop** | Der Gutschein-Shop von 23.10. ist wieder da (Verschenken + Gutschein-Fach, Erfüllen +15). Sortiment weiter in `shop_items`. |

Coins verdient man weiter in Wir (Liebe, Briefe, Fotos); der Tagesbonus kommt beim ersten Öffnen einer der beiden Apps. Gebucht wird nur auf dem Server.

## Dateien

| Wo | Was |
|---|---|
| `spiele/` | die Spiele-App: `index.html`, `app.js` (Login, Start, Push-Ziele), `games.js`, `mono-ui.js`, `coins.js`, `shop.js`, `casino.js`, CSS, `lib/chess.js`, `lib/mono.js`, `sw.js`, `manifest.json`, `icons/` |
| `shared/` | **gemeinsam für beide Apps:** `pocketbase.umd.js`, `base.css` (Farbwelten + Grundbausteine), `ui.js` (Seiten, Sheets, Herzen, Berlin-Zeit), `look.js` (Farbwelt + Herzfarbe), `push.js` (Push-Abo mit App-Kennung), `activity.js` + `activity.css` (Online-Punkt + Konsole), `update.js` (Update-Hinweis) |
| `pocketbase/pb_hooks/wir_shared.pb.js` | liefert `shared/` für Wir unter `/shared/…` aus |
| `pocketbase/pb_hooks/wir_coins.pb.js`, `coins_lib.js` | Shop-Routen wieder drin: `POST /api/shop/gift`, `/api/vouchers/{id}/redeem`, `/api/vouchers/{id}/fulfill` |
| `push/index.js` | Spiel-Pushs (`chess`, `ttt`, `mono`, `sudoku`, `gift`) gehen an Abos mit `app = "spiele"`, alles andere an `app = "wir"` (oder leer = alte Abos). Ohne Spiele-Abo ersatzweise an Wir mit `app: "spiele"` – Wir öffnet dann beim Tippen die Spiele-App. |

## Datenbank (nur additiv)

`pocketbase/pb_migrations/1793100000_wir_spiele_app.js`: neues Feld `push_subs.app` (Auswahl `wir` | `spiele`, optional). Sonst nichts – alle Spiel-, Ranglisten-, Coin- und Herzstadt-Daten bleiben, wie sie sind.

## Ausliefern auf Port 8443 (Tailscale direkt aus dem Repo)

Kein eigener Webserver: Tailscale liefert die Ordner aus dem Repo direkt aus. Ein `git pull` (Auto-Deploy) aktualisiert die App sofort; das Auto-Deploy prüft außerdem bei jedem Update, dass die Freigabe noch steht, und legt sie sonst neu an.

Einmalig (sudo, vom Nutzer – Ordner freigeben darf bei Tailscale nur root; die Freigabe bleibt gespeichert, auch nach Neustarts):
```bash
sudo tailscale set --operator=pingu      # erlaubt pingu u. a. "tailscale funnel status"
sudo tailscale funnel --bg --https=8443 /home/pingu/F-r-dich/spiele
sudo tailscale funnel --bg --https=8443 --set-path=/shared /home/pingu/F-r-dich/shared
```
```bash
tailscale funnel status        # zeigt :443 (Wir) und :8443 (Spiele, / und /shared)
```
Abschalten: `sudo tailscale funnel --https=8443 off`.

## Auf dem iPhone

https://wir.geep-flops.ts.net:8443 in Safari öffnen → Teilen → **Zum Home-Bildschirm** → App öffnen → mit dem Wir-Konto anmelden → Avatar → 🔔 **Benachrichtigungen aktivieren**. Ohne das kommen Spiel-Pushs weiter über Wir an (Tippen öffnet dann die Spiele-Seite in Safari).

## Sicherung vorher

- Git-Tag **`vor-spiele-app`** = Commit `d59ceac`, auf GitHub gepusht.
- DB-Backup (SQLite-Backup-Funktion, Integritätsprüfung „ok“): `/home/pingu/backups/vor-spiele-app-2026-10-26/` mit `data.db`, `auxiliary.db`, `storage/`, `pb_migrations/`, `pb_hooks/` (Stand 26.10.2026 19:54).

## Zurück auf „vor-spiele-app“

Das Schema wurde nur erweitert, die alte Wir-App läuft damit unverändert. **Normalerweise reicht Schritt 1.**

**1. Code zurück (am PC):**
```bash
cd Documents/F-r-dich
git checkout main && git pull
git checkout vor-spiele-app -- app push pocketbase/pb_hooks deploy
git rm -rq spiele shared pocketbase/pb_hooks/wir_shared.pb.js
git commit -m "Zurück zur Version vor der Spiele-App" && git push
```
Auf dem Pi danach (das Auto-Deploy löscht keine Hook-Dateien):
```bash
rm /home/pingu/pb/pb_hooks/wir_shared.pb.js && sudo systemctl restart pocketbase
sudo tailscale funnel --https=8443 off
```
Wir hat dann wieder Spiele, Coins und Casino (Stand 23.10., ohne Shop). Das Feld `push_subs.app` bleibt ungenutzt stehen. Kein `git reset --hard` + `push --force` (sonst bricht das Auto-Deploy ab). Wieder vor: `git revert --no-edit HEAD && git push`.

**2. Nur falls Daten kaputt sind:** wie oben unter „Zurück zur alten Version → 2.“, aber mit dem Ordner
`/home/pingu/backups/vor-spiele-app-2026-10-26/`. ⚠️ Alles nach dem 26.10.2026 19:54 geht dabei verloren.

## Wir nach dem Umzug (Service Worker `wir-v20`)

Erst nachdem die Spiele-App live lief, wurden aus Wir **Spiele, Coins-Chip, Coin-Sheet und Casino entfernt** (`app/games.*`, `mono-ui.js`, `coins.*`, `casino.*`, `activity.*`, `app/lib/` – liegen jetzt in `spiele/` bzw. `shared/`).
Getestet lokal mit beiden Accounts: 30 UI-Prüfungen (alle Bereiche, Liebe live, Lightbox, Sheets, Einstellungen, Farbwelten, Konsole, Online-Punkt, alte Push-Ziele), keine Konsolenfehler.

| Wo | Was |
|---|---|
| **Leiste unten** | 🏡 Start · 📸 Erinnerungen · 📅 Dates · 💌 Öffne wenn · 💞 **Wir zwei** (wieder als Reiter, statt 🎲 Spiele) |
| **Start** | Kachel **„🎲 Spiele öffnen“** unten (öffnet https://wir.geep-flops.ts.net:8443). Steht „Du bist am Zug: Schach · Tic Tac Toe“ drin und leuchtet, wenn du dran bist. |
| **Einstellungen** | unverändert; Farbwelt, Herzfarbe, Push und Konsole kommen jetzt aus `shared/` (dieselben Dateien wie in der Spiele-App) |
| **Coins** | werden weiter in Wir verdient (Liebe, Briefe, Fotos, Tagesbonus beim Öffnen) – angezeigt nur noch in der Spiele-App |
| **Alte Pushs** | Tippen auf eine alte Spiel-Benachrichtigung öffnet Wir auf Start. Spiel-Pushs ohne Spiele-Abo öffnen die Spiele-App. |

Wir lädt `/shared/…` über die Route in `pb_hooks/wir_shared.pb.js`; `app/style.css` enthält nur noch Wir-eigene Styles, die Grundlage steht in `shared/base.css`.

**Nur Wir zurück auf den Stand mit Spielen (Spiele-App bleibt):**
```bash
git checkout vor-spiele-app -- app && git commit -m "Wir wieder mit Spielen" && git push
```
(Wir braucht dafür keine `shared/`-Dateien.) Ganz zurück: siehe „Zurück auf vor-spiele-app“ oben.

---

# Sync-Knopf + Schütteln 26.10.2026 (Wir `wir-v21`, Spiele `spiele-v2`)

Gilt für beide gleich und in **beiden Apps**. Getestet mit einer lokalen PocketBase 0.40.5 und einer Kopie des Backups:
- **API, 21 Tests:** Rechte, Sync nach ≥ 1 s gemeinsamem Halten genau einmal, erst nach Loslassen wieder, 0,5 s reicht nicht, Halten ohne Heartbeat nach 3 s veraltet, Push „hält den Sync-Knopf“ nur wenn die andere Person offline ist und höchstens alle 10 Minuten, AHHHH-Push höchstens alle 30 s, Log-Einträge, `live_state` bleibt bei 2 Datensätzen.
- **UI, 23 Prüfungen:** Daniel in Wir, Ida gleichzeitig in der Spiele-App und in Wir (eins davon mit „Bewegung reduzieren“). Halten wird live angezeigt, „You are in sync“ erscheint bei allen, Schütteln während Ida Schach spielt: Die App wackelt, das Brett bleibt bedienbar, der Spielstand bleibt unverändert. Mit reduzierter Bewegung wackelt nichts. Keine Konsolenfehler.

## Was es kann

| Wo | Was |
|---|---|
| **Start (Wir und Spiele)** | Runder **Sync-Knopf** mit pochendem Herz in deiner Herzfarbe, „Gedrückt halten“. Beim Halten leuchtet ein Ring in deiner Farbe, hält die andere Person gerade, siehst du einen zweiten Ring in ihrer Farbe („Ida hält gerade – halt mit! 💞“). |
| **Sync** | Halten beide gleichzeitig mindestens 1 s: bei beiden groß **„You are in sync“** + Herzen in beiden Herzfarben über den ganzen Bildschirm (~4 s). Danach erst wieder, wenn ihr beide losgelassen habt. |
| **Push** | Fängt jemand an zu halten, während die andere Person die App nicht offen hat: „💞 Daniel hält den Sync-Knopf“ (höchstens alle 10 Minuten pro Person). |
| **Schütteln** | Kräftiges Schütteln (mehrere starke Ausschläge in < 1 s, Gehen reicht nicht) in jeder Ansicht, auch in Spielen. Bei der anderen Person regnen ~3 s lang Herzen in deiner Farbe und die ganze App wackelt (nur wenn ihre App offen ist). Dazu ein Push **„AHHHH“ – „Daniel schüttelt das Handy 💥“** (höchstens alle 30 s, Tippen öffnet Wir). Du selbst siehst einen kleinen Herz-Puff als Bestätigung. |
| **Einstellungen → 💥 Schütteln** | Schalter „Schütteln erkennen“. Auf dem iPhone fragt Safari dabei einmal nach dem Bewegungssensor. Ist er aus, fragt die App beim ersten Antippen des Sync-Knopfs einmal freundlich nach. Der Zustand wird pro Gerät gemerkt. |
| **Konsole `/log`** | „💞 In sync 💞 mit Ida“ und „💥 hat geschüttelt 💥“ |

iPhones können im Browser nicht vibrieren, deshalb wackelt nur die Oberfläche. Mit „Bewegung reduzieren“ (iOS-Einstellung) gibt es weniger Herzen und kein Wackeln.

## Technik / Sicherheit

- **Server:** `pb_hooks/wir_sync.pb.js` (Routen), Logik in `sync_lib.js`:
  - `POST /api/sync/hold {down}`: Heartbeat alle 0,5 s beim Halten. Der Server entscheidet den Sync in einer Transaktion und setzt bei beiden `sync_at`.
  - `POST /api/shake`: Lebenszeichen höchstens 1×/s.
  - Pushs über `push_queue` (Arten `sync`, `shake` → Wir, Start).
  - Log über `activity` (Art `fx`).
- **Datenbank (nur additiv):** `pb_migrations/1793200000_wir_sync_shake.js` legt `live_state` an.
  - Genau **ein Datensatz pro Person** (eindeutiger Index), der immer überschrieben wird. Es häuft sich nichts an, ein Cron ist nicht nötig.
  - Lesen dürfen nur Eingeloggte (für Realtime). Anlegen, Ändern und Löschen geht nur über die Routen.
  - Die Push-Pausen stehen in versteckten Feldern.
- **Client:** `shared/fx.js` + `shared/fx.css` (ein Modul für beide Apps):
  - Herz-Regen per Canvas, höchstens 70 Herzen, läuft nur, solange etwas zu sehen ist.
  - Wackeln über die Klasse `fx-wobble` auf `<html>`, die Animation läuft auf dem `body`.
  - Das Overlay hat `pointer-events: none`.
  - Der Bewegungssensor läuft nur bei sichtbarer App und eingeschaltetem Schütteln.
  - Der Sync-Knopf erscheint in `#syncSlot`, der Schalter ist `#shakeSwitch`.
- **Testen lokal:** In der Browser-Konsole `WIR_FX.simulateShake()`. Das gibt es nur außerhalb von `*.ts.net`, live nicht.

## Sicherung vorher

Git-Tag **`vor-sync-schuetteln`** = `86fc393`; DB-Backup `/home/pingu/backups/vor-sync-schuetteln-2026-10-26/` (20:54, Integritätsprüfung „ok“).

## Zurück auf „vor-sync-schuetteln“

```bash
cd Documents/F-r-dich && git checkout main && git pull
git checkout vor-sync-schuetteln -- app spiele shared push pocketbase/pb_hooks
git rm -q shared/fx.js shared/fx.css pocketbase/pb_hooks/wir_sync.pb.js pocketbase/pb_hooks/sync_lib.js
git commit -m "Zurück vor Sync-Knopf und Schütteln" && git push
# auf dem Pi (das Auto-Deploy löscht keine Hook-Dateien):
rm /home/pingu/pb/pb_hooks/wir_sync.pb.js /home/pingu/pb/pb_hooks/sync_lib.js && sudo systemctl restart pocketbase
```
`live_state` bleibt ungenutzt stehen (oder im Admin-UI löschen, enthält nur Kurzzeit-Daten). Nur falls Daten kaputt sind: Backup wie unter „Zurück zur alten Version → 2.“ mit dem Ordner `vor-sync-schuetteln-2026-10-26`.

---

# Spiele zurück in Wir 26.10.2026 (Etappe 1, Wir `wir-v22`)

Die separate Spiele-App (:8443) ist wieder in Wir aufgegangen. Vorwärts umgebaut, Sync-Knopf und Schütteln bleiben. Alle Daten sind unverändert.

| Wo | Was |
|---|---|
| **Leiste unten** | 🏡 Start · 📸 Erinnerungen · 📅 Dates · 💌 Öffne wenn · 🎲 **Spiele** (wie vor der Trennung). „Wir zwei“ ist wieder eine Karte auf Start, darüber der Hinweis „Du bist am Zug: …“. |
| **Kopf** | links Avatar (→ Einstellungen) und daneben das kleine **Sync-Herz**. Es pulst sanft, beim Halten wächst ein Ring in deiner Farbe, hält die andere Person, leuchtet der Rand in ihrer Farbe (+ kurzer Hinweis oben). Rechts im Spielebereich die **Coins** (Tippen → Verlauf + Shop). |
| **Spiele** | Übersicht in drei Gruppen: **Zu zweit** (Schach, Tic Tac Toe, Herzstadt, Herzspur*, Poker*), **Denkspiele** (Sudoku, Solitär*, Schach gegen KI*), **Casino** (Blackjack, Poker gegen KI*). Große Karten mit Badge „Du bist dran“ / „Läuft“ (* = kommt in den nächsten Etappen). |
| **In jedem Spiel** | gleicher Kopf: ← Zurück · Titel · ⋯ Menü (Remis/Aufgeben/Bilanz, Regeln, Handeln, Neues Rätsel, Fehler markieren …) |
| **Pushs** | Alle Spiel-Pushs gehen wieder an Wir. Abos mit `app = "spiele"` bleiben in der DB, werden aber nicht mehr bedient. |
| **Alte Spiele-App** | `spiele/` ist nur noch eine Weiterleitungsseite, ihr Service Worker entfernt sich selbst. Port 8443 wird danach abgeschaltet. |

Der alte Gutschein-Shop ist raus (live gab es keine Gutscheine, die Collections bleiben). Der neue Shop kommt in Etappe 2.

**Zurück (am PC):**
```bash
git checkout vor-spiele-zurueck -- app spiele shared push && git commit -m "Zurück vor Spiele-Rückumzug" && git push
```
Backup: `/home/pingu/backups/vor-spiele-zurueck-2026-10-26/` (21:23, „ok“).

# Etappe 2 (Wir `wir-v23`): neuer Shop, Schach gegen KI, Solitär, Tipps

Getestet lokal mit einer Kopie des Backups: 21 API-Prüfungen (Rechte, Doppelkäufe, Bomben-Limit, Nachtruhe, Prüfung der Ergebnisse) und ein Browser-Test (Shop, Rahmen, Solitär, Stockfish-Zug + Tipp, Aufgeben).

## Shop (Coins oben rechts im Spielebereich → „Shop“)

**Alle Preise und Regeln stehen an EINER Stelle: `pocketbase/pb_hooks/shop_lib.js` (`PRICES`, `GAME_EARN`).** Gekauft wird nur auf dem Server: Login und Guthaben werden geprüft, die Coins atomar über `coin_ledger` abgezogen und der Kauf in `shop_purchases` gespeichert. Vor jedem Kauf erscheint eine Bestätigung mit Preis und Guthaben.

| Was | Preis | Regel |
|---|---|---|
| 💡 Tipp Solitär | 5 | nächster sinnvoller Zug oder „kein Zug möglich“ |
| 💡 Tipp Sudoku | 10 | Server deckt ein sinnvolles Feld auf (zuerst ein falsches, sonst das mit den wenigsten Möglichkeiten) |
| 💡 Tipp Schach gegen KI | 15 | bester Zug wird markiert (Stockfish volle Stärke). Im Duell gegeneinander gibt es keine Tipps. |
| 🖼️ Profilrahmen einfach | 150 | Rosa Doppelring, Goldrand, Perlenkette |
| 🖼️ Profilrahmen besonders | 300 | Herzkranz, Blumenkranz, Mondnacht-Sterne |
| 🖼️ Profilrahmen animiert | 600 | Pulsierendes Herz, Glitzer, Zuckerwatte-Wirbel |
| 💣 Herz-Bombe | 80 | 30 Pushs „❤️“ im Abstand von 1,5 s |
| 💣 Nachrichten-Bombe | 150 | 10 Pushs mit eigenem Text (max. 60 Zeichen, Steuerzeichen raus) |

- Ergebnisse mit Tipp tragen in der Rangliste ein 💡. Die Tipps zählt der Server aus `shop_purchases`.
- Profilrahmen: einmal kaufen, für immer behalten. Auswählen oder abnehmen geht in den Einstellungen (🖼️ Profilrahmen). Der Rahmen erscheint überall am Profilbild, auch bei der anderen Person, und der Online-Punkt liegt darüber. Direkt über die users-API lässt er sich nicht setzen (Hook in `wir_shop.pb.js`).
- Bomben: höchstens 3 pro Person und Tag. In der Nachtruhe (23–7 Uhr Berlin) wird die Bombe angenommen und um 7:00 verschickt, der Käufer sieht das vorher. Beim Empfänger erscheint „💣 Daniel hat eine Herz-Bombe gezündet“ mit Herzen, dazu ein Eintrag im `/log`. wir-push verschickt jede Bombe einzeln (eigener tag, kein Topic) und plant künftige Pushs punktgenau ein.
- Der alte Gutschein-Shop ist ersetzt. `shop_items` und `vouchers` bleiben unverändert in der DB.

**Coins fürs Spielen** (zusätzlich, bestehende EARN-Regeln unverändert, höchstens 15 Spiel-Gutschriften pro Tag): Sudoku gelöst 5/10/20 (Leicht/Mittel/Schwer), Solitär 10 (1 Karte) bzw. 20 (3 Karten), Sieg gegen die KI 3/6/10/15/25 (Anfänger … Meister), Herzspur-Sieg 5 (Etappe 4).

## Schach gegen KI

- **Stockfish 10** (stockfish.js 10.0.2, WebAssembly, 62 KB + 367 KB) in `app/lib/stockfish/`. **Lizenz: GNU GPL v3** (`app/lib/stockfish/COPYING-GPL3.txt`), unverändert aus dem npm-Paket.
- Läuft als Web Worker und wird erst beim ersten Öffnen geladen. Der Service Worker cacht ihn danach.
- 5 Stufen (Anfänger, Leicht, Mittel, Stark, Meister), Farbe Weiß/Schwarz/Zufall. Die Partie bleibt beim Schließen erhalten (localStorage).
- Das Ergebnis prüft der Server: `/api/games/chessai/result` spielt die Zugliste nach, erkennt Matt/Remis und vergibt Coins nur einmal pro Partie. Bilanz beider im Menü ⋯.

## Solitär (Klondike)

- 1 oder 3 Karten ziehen. Ziehen & Ablegen oder Antippen (legt automatisch ab), Rückgängig, Zeit, Züge, „⚡ Ablegen“, sobald alles offen liegt.
- Die Partie (Seed fürs Mischen) gibt der Server aus. Gespielt wird im Browser, der Stand bleibt im localStorage.
- Ein Gewinn wird erst nach mindestens 40 s angenommen. Punkte: 40 bzw. 80 + Zeitbonus unter 15 min, −5 pro Tipp.
- Rangliste für beide, Log-Eintrag und Push „🃏 … hat ein Solitär gelöst“.

## Datenbank (nur additiv)

`pb_migrations/1793300000_wir_shop_neu.js`: `users.frame`, `sudoku_scores.hints`, neue Collections `shop_purchases`, `bombs`, `solitaire_games`, `chessai_games` (für Clients nur lesbar).

**Zurück vor Etappe 2:** `git checkout ebb35b1~2 -- app push pocketbase/pb_hooks && git commit -m "Zurück vor Etappe 2" && git push`. Danach auf dem Pi die neuen Hooks entfernen: `rm /home/pingu/pb/pb_hooks/{wir_shop.pb.js,shop_lib.js,solo_lib.js} && sudo systemctl restart pocketbase`.

# Etappe 3 (Wir `wir-v24`): Poker (Texas Hold’em, nur Spielgeld)

Getestet: Engine mit 4.077 Zufallshänden (2–4 Spieler, zufällige und KI-Aktionen). Die Chips bleiben immer gleich, nichts wird negativ, die Handbewertung stimmt inklusive Kicker. Dazu 14 API-Prüfungen gegen eine Kopie des Backups (verdeckte Karten unsichtbar, nur eigene Karten, Versionsprüfung, Buy-in und Auszahlung stimmen) und ein Browser-Test.

| Wo | Was |
|---|---|
| **Spiele → Zu zweit → Poker** | Heads-up gegen die andere Person, asynchron. Einladen → Push „♠️ Daniel lädt dich zum Poker ein“ → Platz nehmen. Danach „♠️ Poker: Du bist dran“ (zählt beim Spiele-Punkt und bei „Du bist am Zug“ mit). |
| **Spiele → Casino → Poker** | solo gegen 1–3 KI: Mimi 🐱 (vorsichtig), Bruno 🐻 (Draufgänger), Foxi 🦊 (Fuchs, blufft öfter). Die KI schätzt ihre Gewinnchance per Monte-Carlo und entscheidet nach Pot-Odds und Stil. |
| **Tisch** | Gegner oben (Chips, Einsatz, verdeckte Karten), Filz mit Board und Pot, eigene Karten unten. Passen / Schieben / Mitgehen, Erhöhen mit Schieberegler und ½ Pot / Pot / All-in. Nach jeder Hand zeigt ein Banner die Gewinnerhand („Ida gewinnt 120 mit Zwei Paaren“). Menü ⋯: Aufstehen & auszahlen, Regeln. |
| **Coins** | Platz nehmen kostet 50–200 Coins (= Chips), Blinds 5/10. Beim Aufstehen oder Spielende werden die Chips 1:1 zurückgetauscht. Ein- und Auszahlung laufen über `coin_ledger` (Grund `poker`) und zählen zum **Casino-Tageslimit** (300 Coins Verlust pro Tag, gemeinsam mit Blackjack). |

**Sicherheit:**
- Mischen (sicherer Zufall), Austeilen, Setzrunden, Side-Pots, Bewertung und Auszahlung macht nur der Server: `pb_hooks/poker.js` (Regeln) und `poker_lib.js` (Tische/Coins), Routen in `wir_poker.pb.js`.
- `poker_tables.state` (Stapel und alle Karten) ist versteckt. Gegnerkarten stehen erst beim Showdown in `pub`, die eigenen Karten gibt es nur über `GET /api/poker/{id}`.
- Jede Aktion prüft die Versionsnummer, ein Doppeltipp gibt 409.

**Datenbank (nur additiv):** `pb_migrations/1793400000_wir_poker.js` legt `poker_tables` an.

**Zurück vor Etappe 3:** im Repo `app/poker.js` und die Poker-Karten entfernen, oder die Commits von Etappe 3 per `git revert` zurücknehmen. Auf dem Pi danach: `rm /home/pingu/pb/pb_hooks/{wir_poker.pb.js,poker_lib.js,poker.js} && sudo systemctl restart pocketbase`.

# Etappe 4 (Wir `wir-v25`): Herzspur (Lichtrennen zu zweit, live)

Getestet mit zwei Browserfenstern (Daniel + Ida) gegen eine Kopie des Backups: Einladung, Mitfahren, Countdown, Live-Frames beim Gast, Runde entschieden mit gleichem Stand auf beiden Geräten, Abbruch.

| Wo | Was |
|---|---|
| **Spiele → Zu zweit → Herzspur** | „🏁 Herausfordern“ → Push „🏁 Daniel will Herzspur spielen“ → „💗 Mitfahren“. Beide brauchen die App offen. |
| **Spiel** | Raster 24×34. Jede Person fährt eine Spur in ihrer Herzfarbe. Lenken per Wischen auf dem Feld oder mit den Pfeiltasten (auch Tastatur-Pfeile), umdrehen geht nicht. Wand oder Spur = Runde verloren, Herz-Explosion beim Crash. Fahren beide gleichzeitig gegen etwas, ist die Runde unentschieden. |
| **Match** | Best of 5: wer zuerst 3 Runden hat. Der Sieg bringt Heart Coins (Grund `game`, nur einmal pro Match über den Ledger-Schlüssel). Statistik Siege/Niederlagen auf der Lobby-Karte und in der Übersicht, Log-Einträge für beide. |
| **Abbruch** | App schließen, in den Hintergrund oder auf eine andere Seite wechseln beendet das Match sauber. Kommt 6 s lang nichts von der anderen Seite, wird ebenfalls abgebrochen („Verbindung weg“). |

**Technik:**
- Das Gerät der einladenden Person (Host, `p1`) rechnet mit festen **10 Ticks/s** und schickt nach jedem Tick die Köpfe. Das andere Gerät schickt nur Richtungswechsel. Synchroner Start mit 3-s-Countdown vom Host.
- Nachrichten laufen über `POST /api/trail/{id}/msg`. PocketBase reicht sie als **Realtime-Nachricht** (Topic `trail/<id>`) nur an die andere Person des Matches weiter. Nichts davon wird in der Datenbank gespeichert, ein eigener WebSocket-Dienst ist nicht nötig.
- Spielstand, Gewinner und Coins nur über `/api/trail/{id}/result` (nur der Host). Routen in `pb_hooks/wir_herzspur.pb.js` + `trail_lib.js`.
- **Datenbank (nur additiv):** `pb_migrations/1793500000_wir_herzspur.js` legt `trail_matches` an.

**Zurück vor Etappe 4:** die Commits von Etappe 4 per `git revert` zurücknehmen. Auf dem Pi danach: `rm /home/pingu/pb/pb_hooks/{wir_herzspur.pb.js,trail_lib.js} && sudo systemctl restart pocketbase`.

# Port 8443 entfernt (separate Spiele-App abgeschaltet)

Alles läuft wieder in Wir. Der Ordner `spiele/` ist aus dem Repo gelöscht, das Auto-Deploy prüft :8443 nicht mehr. `shared/` bleibt (Wir lädt daraus über `/shared/…`).
Freigabe auf dem Pi beenden (einmalig, sudo):
```bash
sudo tailscale funnel --https=8443 off
tailscale funnel status        # nur noch https://wir.geep-flops.ts.net (443 -> 8090)
```
Alte Push-Abos mit `app = "spiele"` bleiben in `push_subs`, werden aber nicht mehr bedient. Auf den iPhones das Spiele-Symbol vom Home-Bildschirm löschen.

**Zurück zur separaten Spiele-App:** siehe oben „Eigene Spiele-App 26.10.2026“ (Tag `vor-spiele-zurueck`).

---

# Fixes 26.10.2026 (Wir `wir-v26`)

- **Blackjack hing:** Seit dem Rückumzug fehlte im Blackjack-Kopf das Guthaben-Element (`#bjBal`), `casino.js` stürzte beim Zeichnen ab, und Austeilen/Aktionen reagierten nicht. Behoben (das Guthaben steht oben rechts im Kopf).
  - Die Migration `1793600000_wir_bj_reset.js` beendet einmalig alle nicht abgeschlossenen Runden. Offene Einsätze erstattet sie mit eigenem Ledger-Eintrag „🃏 Blackjack: Runde abgebrochen – Einsatz erstattet“ (Schlüssel `bj:<runde>:refund`). Gelöscht wird nichts.
  - Live gab es beim Backup keine offene Runde.
- **Profilrahmen:** 6 von 9 Rahmen hatten kein sichtbares Design, weil eine allgemeine Regel spezifischer war und ihren Hintergrund überschrieb. Behoben (`:where()` in `frames.css`). Alle Rahmen sind in jeder Farbwelt geprüft, die Shop-Vorschau ist die echte Darstellung. Gekaufte Rahmen bleiben gekauft.
- **Bomben:** kein Tageslimit und keine Nachtruhe mehr. Sie gehen sofort raus, so oft man will (nur der Preis begrenzt). Texte im Shop angepasst.
- **Sync-Herz:** größer (48 px), gefüllt in der eigenen Herzfarbe mit weißem Herz und weißem Rand, sanftes Leuchten. Beim ersten Mal erscheint der Hinweis „Gedrückt halten – gemeinsam in sync 💞“. Die Logik ist unverändert.
- **Öffne wenn:** Alle Kategorien sind immer sichtbar, auch leere („Noch kein Brief – bald 💭“). Die Liste erscheint sofort aus dem Zwischenspeicher und lädt dann frisch.
- **Formatierung:** alle 21 Bildschirme automatisch auf SE (375), Standard (390) und Pro Max (430) geprüft.
  - Die „Du bist am Zug“-Einblendung liegt nicht mehr über dem Kopf.
  - Titel und Tab-Beschriftungen werden nicht mehr abgeschnitten, kein seitliches Überlaufen in der Spiele-Übersicht.
  - Bottom-Sheets bleiben über der Bildschirmtastatur (`--kb` aus `visualViewport`), Eingabefelder scrollen beim Antippen in die Mitte.

**Zurück:** `git checkout vor-fixes -- app shared pocketbase/pb_hooks && git commit -m "Zurück vor Fixes" && git push` (Backup `/home/pingu/backups/vor-fixes-2026-10-26`).

# Dates neu 26.10.2026 (Wir `wir-v27`)

| Wo | Was |
|---|---|
| **Dates (Reiter unten)** | Umschalter **Geplant** (nächstes zuerst, „in 3 Tagen“/„Morgen“/„Heute“) · **Vergangen** (neuestes zuerst) · **Zeitstrahl** (eure Geschichte von neu nach alt mit Monatsmarken, „Heute 💗“-Marke und Bildstreifen). „➕ Date planen“ öffnet das Formular: Art (Date, Treffen, Essen, Film, Ausflug, Reise, Clay Date, Sonstiges), Emoji, Titel, Zeitpunkt, Ort, Notiz. |
| **Ein Date** | Antippen → Detail mit Art, Zeit, Ort, Notiz. Bilder: direkt hochladen oder Fotos aus Erinnerungen verknüpfen („🔗 Aus Erinnerungen“, in Erinnerungen bleiben sie). Im Großbild: Verknüpfung lösen bzw. Bild löschen. ✎ = bearbeiten/löschen. |
| **Automatisch vergangen** | 3 Std. nach Beginn rutscht ein Date zu „Vergangen“. Hat es noch keine Bilder, steht „📷 Bilder hinzufügen?“ an der Karte und im Detail. |
| **Clay Date** | ist jetzt ein normales Date (Art „clay“). Im Detail gibt es die Unterbereiche Ideen und Unsere Figuren (dieselben Seiten und Daten wie vorher). |
| **Mehr** | Unsere Daten (Jahrestage), Clay-Ideen. Darunter wie gehabt die Listen & Überraschungen (Reiter). |
| **Start** | Der Countdown zeigt das nächste Date (Titel, Ort). „+ Nächstes Date planen“ öffnet das Formular. Die Pushs „Morgen/Heute sehen wir uns 💗“ kommen jetzt für alle Dates. |

**Datenbank (nur additiv):** `pb_migrations/1793700000_wir_dates.js` legt `date_events` an (Bilder geschützt wie bei Erinnerungen) und kopiert jedes Treffen als Date der Art „treffen“ (`legacy = meeting:<id>`, nie doppelt) sowie das Clay Date (`legacy = clay`). `meetings`, `clay_photos`, `dates`, `tabs` bleiben unverändert stehen. Der Treffen-Cron (`wir_lib.js` → `meetingTick`) liest jetzt `date_events`.

**Zurück:** `git checkout vor-dates -- app pocketbase/pb_hooks && git commit -m "Zurück vor Dates" && git push` (Backup `/home/pingu/backups/vor-dates-2026-10-26`). `date_events` bleibt dann ungenutzt stehen, die alten Treffen sind unverändert.

# Einkaufsliste 26.10.2026 (Wir `wir-v28`)

| Wo | Was |
|---|---|
| **Start → 🛒 Einkaufsliste** | Kachel über „Wir zwei“ (zeigt, wie viele Sachen drauf sind). Kein neuer Reiter unten. |
| **Liste** | Oben die Listen als Chips (Standard „🛒 Einkauf“, „➕ Liste“ für weitere, z. B. Drogerie; umbenennen/löschen). Darunter alles, was drauf ist, als bunte Kacheln nach Kategorien. **Antippen = gekauft** (wandert zu „Zuletzt verwendet“), **gedrückt halten = Angabe** (2x, bio, 500 g). |
| **Hinzufügen** | Suche mit Vorschlägen beim Tippen (Enter nimmt den ersten). Katalog mit ~200 gängigen deutschen Artikeln in 12 Kategorien (Obst & Gemüse, Kühlregal, Fleisch & Fisch, Brot, Vorrat, Gewürze & Backen, Süßes, Getränke, Tiefkühl, Haushalt, Drogerie, Sonstiges). Findet die Suche nichts: „➕ <Text>“ legt einen eigenen Artikel an (bleibt im Katalog). „Zuletzt verwendet“: ein Tipp, und er ist wieder drauf. |
| **Live** | Änderungen erscheinen sofort bei beiden (Realtime). |
| **Push** | „🛒 Ida hat 3 Sachen auf die Einkaufsliste gesetzt“ mit den Artikeln. Gesammelt (erste Minute) und höchstens alle 10 Minuten (`pb_hooks/grocery_lib.js`). Tippen öffnet die Liste. |

**Datenbank (nur additiv):** `pb_migrations/1793800000_wir_einkauf.js` legt `grocery_lists` (mit „Einkauf“), `grocery_entries` und `grocery_custom` an. Beide dürfen lesen und schreiben, angelegt wird nur mit sich selbst als Autor.

**Zurück:** `git checkout vor-einkauf -- app pocketbase/pb_hooks push && git rm -q app/grocery.js pocketbase/pb_hooks/wir_einkauf.pb.js pocketbase/pb_hooks/grocery_lib.js && git commit -m "Zurück vor Einkauf" && git push`, danach auf dem Pi `rm /home/pingu/pb/pb_hooks/{wir_einkauf.pb.js,grocery_lib.js} && sudo systemctl restart pocketbase`.

# Stimmung, Support & Chat 26.10.2026 (Wir `wir-v29`)

| Wo | Was |
|---|---|
| **Start → „Wie geht’s euch?“** | Stimmung beider (Emoji, %, „vor 2 Std.“). Antippen öffnet den **Drehregler** (0–100 %, mit dem Finger im Kreis drehen; Farbe und Emoji wandern mit) plus Verlauf der letzten 14 Tage für beide. |
| **Stimmungs-Push** | Fällt die eigene Stimmung unter 50 %, bekommt die andere Person **einmal** „💗 Daniel geht es gerade nicht so gut“. Erneut erst, wenn zwischendurch ≥ 50 % gespeichert wurde. Entscheidet der Server (`mood_flags`, `pb_hooks/chat_lib.js`). |
| **🫂 Ich brauche dich** | Auf der Karte (und „Support“ auf Start und in „Wir zwei“): Art wählen (Anruf, Ablenkung, einfach da sein, reden) + kurze Nachricht → sofort Push. Bei der anderen Person bleibt die Anfrage oben sichtbar, bis sie antwortet („Bin da 💗“, „Ruf dich gleich an 📞“, „Bin gleich für dich da ⏳“). Die Antwort kommt per Push zurück. ✕ blendet aus. |
| **💬 Chat** | Knopf oben rechts mit Ungelesen-Zahl (auch „Chat“ auf Start). Text, Emojis, 📷 Bilder, Enter sendet (Shift+Enter = neue Zeile). **Gedrückt halten** auf einer Nachricht: Reaktion, Antworten, Kopieren, Löschen (eigene). **Doppeltipp** = ❤️. ✓ gesendet, ✓✓ gelesen, „Ida schreibt …“. |
| **Chat-Push** | Nur wenn die Nachricht 15 s lang nicht gelesen wurde. Mehrere Nachrichten werden zu einem Push gebündelt („💬 Ida (3 Nachrichten)“). |

**Sicherheit:** Chat und Anfragen lesen nur Absender und Empfänger. Den Empfänger, „gelesen“ und Reaktionen setzt nur der Server. Anfragen und Antworten laufen nur über `/api/support…`.

**Datenbank (nur additiv):** `pb_migrations/1793900000_wir_chat.js` legt `moods`, `mood_flags`, `support_requests` und `chat_messages` an.

**Zurück:** `git checkout vor-chat -- app pocketbase/pb_hooks push shared && git rm -q app/care.js app/chat.js pocketbase/pb_hooks/wir_chat.pb.js pocketbase/pb_hooks/chat_lib.js && git commit -m "Zurück vor Chat" && git push`, danach auf dem Pi `rm /home/pingu/pb/pb_hooks/{wir_chat.pb.js,chat_lib.js} && sudo systemctl restart pocketbase`. DB-Sicherung: `/home/pingu/backups/vor-chat-2026-10-26 23:25`.

# Snake 26.10.2026 (Wir `wir-v30`)

| Wo | Was |
|---|---|
| **Spiele → 🧩 Solo & Denkspiele → 🐍 Snake** | Herzen 💗 sammeln, nicht an die Wand oder in sich selbst fahren. Startet bei der ersten Eingabe. Alle 5 Herzen ein Level und schneller. Punkte: 10 × Level pro Herz. |
| **Steuerung** | Wischen auf dem Feld, Pfeiltasten darunter (⋯-Menü: „Pfeiltasten anzeigen“ an/aus), am PC Pfeile/WASD, Leertaste/Enter = Pause/Weiter. |
| **Pause** | Verlassen des Spiels oder der App pausiert und speichert die Runde (auch nach Neuladen). Im Hub steht dann „Pausiert“. |
| **Coins** | Pro Runde ab 100 Punkten 3, ab 250 6, ab 500 10, ab 1000 15. Vergibt nur der Server, genau einmal pro Runde (Schlüssel `game:snake:<id>`), zählt zum Tageslimit der Spiele-Coins. Unplausible Ergebnisse (mehr als ~2 Herzen pro Sekunde) lehnt er ab. |
| **Rangliste** | Rekord, Runden, bestes Level und gesammelte Herzen für beide. Bei einem neuen Rekord bekommt die andere Person einen Push. |

**Datenbank (nur additiv):** `pb_migrations/1794000000_wir_snake.js` legt `snake_games` an (lesen beide, schreiben nur der Server).

**Zurück:** `git checkout vor-snake -- app pocketbase/pb_hooks push shared && git rm -q app/snake.js pocketbase/pb_hooks/wir_snake.pb.js pocketbase/pb_hooks/snake_lib.js && git commit -m "Zurück vor Snake" && git push`, danach auf dem Pi `rm /home/pingu/pb/pb_hooks/{wir_snake.pb.js,snake_lib.js} && sudo systemctl restart pocketbase`. DB-Sicherung: `/home/pingu/backups/vor-snake-2026-10-26 23:33`.

# Tablet & PC 26.10.2026 (Wir `wir-v31`)

Alles in `app/layout.css` (wird zuletzt geladen). Auf dem Handy ändert sich nichts.

| Breite | Was |
|---|---|
| **Handy (< 768 px)** | wie bisher, Leiste unten |
| **Tablet (ab 768 px)** | Seitenleiste links statt Leiste unten. Inhalte bis 640 px breit. Spiele-Übersicht 3 Spalten, Erinnerungen 3 Spalten. Einkaufsliste nebeneinander: links Liste + Zuletzt verwendet, rechts Suche + Katalog. |
| **PC (ab 1100 px)** | breite Seitenleiste mit Beschriftung. Start in Spalten (bis 3). Spiele zentriert auf max. 560 px. **💬 oben rechts dockt den Chat rechts als Seitenpanel an** (bleibt beim Seitenwechsel offen, ✕ schließt, Zustand wird gemerkt). Tastatur: Enter sendet im Chat, Pfeile/WASD in Snake und Herzspur, Leertaste pausiert Snake. |

Login und Push funktionieren im normalen Browser wie in der App (Push, wo der Browser ihn unterstützt: Chrome/Edge/Firefox, Safari ab macOS 13 / iPadOS 16.4 als Home-Bildschirm-App).

**Zurück:** `git checkout vor-layout -- app && git rm -q app/layout.css && git commit -m "Zurück vor Layout" && git push` (keine DB-Änderung).

# Redesign A1 · Karten 27.10.2026 (Etappe 1, Wir `wir-v32`)

| Wo | Was |
|---|---|
| **Look** | helle Glas-Karten, weiche Farbwolken statt Herzchen, große Rundungen, Verläufe in den Akzentfarben. Alles in `app/a1.css` (zuletzt geladen) + `app/a1.js` (Verdrahtung: „+“ in Erinnerungen, Shop-Kachel). |
| **Leiste unten** | Start · Erinnerungen · Dates · Spiele · **Wir zwei** (Strich-Symbole, aktiver Reiter im Akzent-Verlauf). Öffne wenn liegt jetzt in „Wir zwei“ (alte Links/Pushs auf `s-openwhen` landen dort). |
| **Start** | „Zusammen seit … · X Tage“ (ohne Sekunden), nächstes Treffen + Stimmung der anderen Person, Liebe-Glas (Funktion unverändert), Kacheln Öffne wenn / Einkauf / Support / Shop / Anruf / Chat |
| **Wir zwei** | Ich brauche dich, Stimmung als Ringe (Tippen = Drehregler), Öffne-wenn-Raster, Schicken, Verlauf |
| **Farbwelten** | neu **Pfirsich** und **Lavendel** (`shared/base.css`, `shared/look.js`, Spielbretter in `app/games.css`). Rosé, Glühwein, Mondnacht, Zuckerwatte unverändert. |
| **Sync-Knopf** | 48 px, Trefferfläche 56 px, kein Dauerleuchten, sanfter Puls; Ring wächst beim Halten, zweiter Ring in der Herzfarbe der anderen Person. Kein Kontextmenü, kein Scrollen beim Halten. Logik unverändert. |
| **Texte** | Hilfs- und Erklärzeilen entfernt. |

Keine DB-Änderung in dieser Etappe.

**Sicherung:** Git-Tag `vor-redesign-a1` (= `5df6433`), DB + Fotos + Hooks + **komplette alte Oberfläche** (`oberflaeche/app`, `oberflaeche/shared`) unter `/home/pingu/backups/vor-redesign-a1-2026-10-27/` (Integrität „ok“).

## Zurück zur alten Oberfläche (Daten bleiben)

Am PC (2 Befehle):
```bash
cd Documents/F-r-dich && git checkout main && git pull
git checkout vor-redesign-a1 -- app shared && git commit -m "Alte Oberfläche (vor A1)" && git push
```
Nach ≤ 2 Min. ist sie live (Update-Banner). Alle Daten bleiben, auch spätere (Dates-Felder, Zeichnungen bleiben einfach ungenutzt in der DB). Wer Pfirsich/Lavendel gewählt hatte, sieht in der alten Oberfläche Rosé. Wieder zu A1: `git revert --no-edit HEAD && git push`.

# Dates vollständig anpassbar 27.10.2026 (Etappe 2, Wir `wir-v33`)

Getestet lokal mit Kopie der Live-DB in zwei Fenstern (Daniel + Ida, 15 Prüfungen: eigene Art, ohne Uhrzeit, Bilder hochladen, Titelbild, Reihenfolge, Geplant/Vergangen folgt dem Datum, Clay Date bearbeitbar, Löschen – alles live beim anderen).

| Wo | Was |
|---|---|
| **Date → ✎** (oder „+“ in Dates) | Bottom-Sheet: Art (8 feste + eigene, „＋ Eigene“ legt eine an, ✕ entfernt sie), Emoji, Name, Datum, Uhrzeit (Schalter „Ohne Uhrzeit“), Ort, Notiz. Bei bestehenden Dates: Bilder-Leiste mit ‹ › (Reihenfolge), ★ (Titelbild), ✕ (lösen/löschen), „📷 Hochladen“, „🔗 Erinnerungen“. „🗑 Date löschen“ mit Bestätigung. Gilt für alle Dates inkl. Clay Date und übernommene Treffen. |
| **Detail** | Titelbild oben, Bilder in gespeicherter Reihenfolge; Großbild: „★ Titelbild“, „Lösen/Löschen“ |
| **Übersicht/Zeitstrahl** | Titelbild als Symbol bzw. Karte. Ohne Uhrzeit: nur Tag, vergangen ab dem Folgetag. |

**Datenbank (nur additiv):** `pb_migrations/1794100000_wir_dates_edit.js`: `date_events.all_day`, `kind_label`, `kind_emoji`, `cover`, `img_order`, neue Collection `date_kinds` (beide lesen/schreiben, Anlegen nur mit sich als Autor). Eigene Arten speichern `kind = "sonstiges"` → alte Oberfläche zeigt sie als „Sonstiges“.

**Sicherung:** Tag `vor-dates-anpassbar` (= `c7772d1`), DB-Backup `/home/pingu/backups/vor-dates-anpassbar-2026-10-27/` (08:44, „ok“).
**Zurück:** `git checkout vor-dates-anpassbar -- app && git commit -m "Zurück vor Dates-Bearbeiten" && git push` (neue Felder bleiben ungenutzt stehen).

# Zusammen zeichnen 27.10.2026 (Etappe 3, Wir `wir-v34`)

Getestet lokal mit Kopie der Live-DB: Daniel (PC, Maus) + Ida (Handy, Touch) gleichzeitig, 28 Prüfungen – Live-Strich + Cursor beim anderen, alle Werkzeuge, Rückgängig/Wiederholen pro Person, Füllen, Quick-Shape, Ebenen live, Pipette, Sperre (auch serverseitig 423), direkte API-Schreibzugriffe verboten (403), Umbenennen, In Erinnerungen, Vorschaubild, Löschen bei beiden.

| Wo | Was |
|---|---|
| **Start → 🎨 Zeichnen**, **Wir zwei → 🎨 Zeichnen** | Galerie eurer Bilder (Vorschau, wer zuletzt, wann) + „＋ Neues Bild“. Alte Bilder öffnen und weitermalen. |
| **Zeichenfläche** | Vollbild. Oben: ‹ Galerie · Name · ↶ ↷ · Werkzeug · Ebenen · Farbe · ⋯. Links: Größe und Deckkraft. |
| **Werkzeuge** | Stift, Bleistift (körnig), Marker, Airbrush, Radierer, Füllen. Apple Pencil: Druck (`PointerEvent.pressure`), Handballen wird ignoriert. Linien werden geglättet. |
| **Gesten** | Am Strichende halten = gerade Linie (bzw. Ellipse, wenn der Strich fast geschlossen ist), danach ziehen verschiebt das Ende. Lange halten ohne Bewegung = Pipette. 2 Finger: zoomen/verschieben/drehen, 2 Finger tippen = rückgängig, 3 Finger tippen = wiederholen, 2× mit 2 Fingern tippen = einpassen. PC: Mausrad/Trackpad zoomt (Strg/Pinch), mittlere Maustaste verschiebt, Strg+Z / Strg+Y, „0“ = einpassen. |
| **Farbe** | Feld + Farbton-Regler + Hex, gespeicherte Palette (＋ speichert, lange halten entfernt), zuletzt genutzt. |
| **Ebenen** | bis 12: hinzufügen, löschen, ein/aus, Reihenfolge, Deckkraft – gilt für beide. |
| **⋯** | Umbenennen, Ganzes Bild, **Ansicht sperren** (nur bei dir: kein Zoomen/Verschieben), **Bild sperren** (für beide sichtbar, niemand kann zeichnen), Als PNG, In Erinnerungen, Löschen (mit Bestätigung). |
| **Push** | „🎨 Daniel hat ein neues Bild angefangen“ bzw. „… zeichnet an „Bild 3““, wenn nach ≥ 20 Min. Pause wieder gezeichnet wird. Gebündelt, höchstens alle 15 Min. pro Person (`pb_hooks/zeichnen_lib.js`). |

**Technik / Sicherheit:** Jeder Strich ist ein Datensatz in `drawing_strokes` (Punkte x, y, Druck; Werkzeug, Farbe, Größe, Deckkraft, fester Zufallswert). Geschrieben wird nur über `/api/draw/…` (`pb_hooks/wir_zeichnen.pb.js`): Sperre, Ebene und Größe werden geprüft, die Reihenfolge (`seq`) vergibt der Server in einer Transaktion. Rückgängig setzt `undone`, nichts wird gelöscht. Live-Punkte und Cursor laufen über `/api/draw/{id}/live` als Realtime-Nachricht nur an die andere Person (nicht gespeichert). Lesen dürfen nur eure zwei Konten.

**Datenbank (nur additiv):** `pb_migrations/1794200000_wir_zeichnen.js` legt `drawings` und `drawing_strokes` an.

**Sicherung:** Tag `vor-zeichnen` (= `ca79b95`), DB-Backup `/home/pingu/backups/vor-zeichnen-2026-10-27/` (09:27, „ok“).
**Zurück:** `git checkout vor-zeichnen -- app push pocketbase/pb_hooks/activity_lib.js shared && git rm -q app/draw.js app/draw.css pocketbase/pb_hooks/wir_zeichnen.pb.js pocketbase/pb_hooks/zeichnen_lib.js && git commit -m "Zurück vor Zeichnen" && git push`, danach auf dem Pi `rm /home/pingu/pb/pb_hooks/{wir_zeichnen.pb.js,zeichnen_lib.js} && sudo systemctl restart pocketbase`. Die Bilder bleiben in der DB.

---

# Umzug auf den VPS 04.11.2026

Wir läuft jetzt auf einem gemieteten VPS (Debian 13, **x86_64**). Pfade, Nutzer und Dienste sind dieselben wie vorher auf dem Pi:
`/home/pingu/pb` (PocketBase, `pb_data`, `pb_hooks`, `pb_migrations`), `/home/pingu/F-r-dich`, `/home/pingu/backups`, `/etc/wir-push.env`,
`pocketbase.service`, `wir-push.service`, `wir-deploy.service` + `.timer`, `/etc/sudoers.d/020_wir-push` + `/etc/sudoers.d/wir-deploy`.
Die URL bleibt https://wir.geep-flops.ts.net (Tailscale Funnel 443 → 127.0.0.1:8090).

| Gerät | Tailscale-Name | Rolle |
|---|---|---|
| VPS | `wir` | live (`ssh pingu@wir`) |
| Raspberry Pi | `wir-pi` | Rückfallebene, Dienste + Funnel aus (disabled, nichts gelöscht) |

**Wichtig beim Aktualisieren von PocketBase:** Auf dem VPS das Paket `pocketbase_<version>_linux_amd64.zip` nehmen (nicht `arm64` wie auf dem Pi), Checksumme aus `checksums.txt` prüfen.
Node.js + npm kommen wie auf dem Pi aus apt (Node 20).

**Server-Grundlagen:** ufw (offen sind nur 22/tcp, 41641/udp und `tailscale0`), automatische Sicherheitsupdates ohne Auto-Neustart, SSH nur mit Key, Tailscale SSH an.

**Sicherung vorher:** Tag `vor-vps-umzug` (= `8d40841`), DB-Backup `/home/pingu/backups/vor-vps-umzug-2026-11-04/` auf dem Pi („ok“). Die Daten wurden bei gestoppter PocketBase komplett übertragen (Prüfsummen identisch).

## Zurück auf den Pi (Rücksetz-Weg)

⚠️ Was inzwischen auf dem VPS entstanden ist (Fotos, Pings, Briefe …), muss **vorher** zurück auf den Pi, sonst fehlt es dort.

```bash
# 1. VPS: alles stoppen, Funnel aus
sudo systemctl stop wir-deploy.timer wir-push pocketbase
sudo tailscale funnel reset

# 2. Daten vom VPS auf den Pi (vom PC aus; den alten Stand auf dem Pi vorher beiseitelegen, nicht löschen)
ssh pingu@wir-pi 'mv /home/pingu/pb/pb_data /home/pingu/pb/pb_data.vor-ruecksetzen-$(date +%F-%H%M)'
ssh pingu@wir 'cd /home/pingu/pb && tar cf - pb_data' | ssh pingu@wir-pi 'cd /home/pingu/pb && tar xf -'
```
3. Tailscale umbenennen: **zuerst** den VPS `wir` → `wir-vps`, **dann** den Pi `wir-pi` → `wir`. Das geht in der Admin-Konsole unter Machines oder auf den Geräten mit `sudo tailscale set --hostname=…` (gleiche Reihenfolge).
```bash
# 4. Pi: Dienste + Funnel wieder an
sudo systemctl enable --now pocketbase wir-push wir-deploy.timer
sudo tailscale funnel --bg http://127.0.0.1:8090
tailscale funnel status
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8090/api/health    # 200
```
Danach am PC den alten Host-Key entfernen: `ssh-keygen -R wir`.
Nie beide Server gleichzeitig mit laufendem `wir-push` betreiben, sonst kommen Pushs doppelt.

---

# Zuhause (Smart Home) + Farbwelten Glut und Rosé-Nacht 04.11.2026 (Wir `wir-v35`)

## Was neu ist

| Wo | Was |
|---|---|
| **Leiste unten** | Start · Erinnerungen · **Zuhause** (Haus, Mitte) · Spiele · Wir zwei. Start hat jetzt ein Stern-Symbol. |
| **Dates** | nicht mehr in der Leiste, sondern als **breite Kachel „📅 Dates“ auf Start** (oben bei den Kacheln). Die Dates-Seite hat einen Zurück-Pfeil, alle Unterseiten (Unsere Daten, Clay, Reiter) gehören jetzt zu „Start“. Push-Links auf Dates funktionieren unverändert, „Nächstes Treffen“ auf Start führt weiter dorthin. |
| **Zuhause** | Smart-Home-Dashboard. Unter 900 px Breite Handy-Layout (eine Spalte, Szenen seitlich wischbar), ab 900 px Tablet-Layout (Uhr, Begrüßung, „… Tage zusammen · Wiedersehen in …“, große Kugeln, rechts Wetter/Klima/Sensoren/Routinen). Wechselt live beim Drehen. Auf breiten Bildschirmen wird die Seitenleiste in Zuhause schmal. |
| **Lampen** | Kugel antippen = an/aus, senkrecht wischen = Helligkeit, lange drücken (PC: Rechtsklick) = Sheet/Panel mit Helligkeit, Weißton, 8 Farben. Leuchten immer in der echten Lampenfarbe. „Alle an“ / „Alle aus“. |
| **Szenen, Routinen** | Szenen tippen (aktive ist markiert). Routinen: Schalter = aktiv/inaktiv, Zeile antippen = Panel mit „Jetzt ausführen“ und „zuletzt ausgeführt“. |
| **Raumklima, Wetter** | Temperatur + Luftfeuchte mit 24-h-Kurve, Wetter Kiel (Open-Meteo, auf dem Server alle 20 Min. geholt). |
| **Optional** | Geräte-Schalter, Fernseher (an/aus, Lautstärke, Play/Pause, App-Auswahl, was gerade läuft), Sensoren (Fenster/Tür/Bewegung), weitere Klimawerte (CO₂, Strom …). Erscheinen automatisch, sobald sie in der Konfiguration stehen, sonst unsichtbar. |
| **Status oben** | „Testmodus“ (gelb), „HA“ (grün = verbunden), „Getrennt“/„Offline“ (rot). Antippen zeigt Details. |
| **Farbwelten** | neu **Glut** (Nachtblau, Bernstein/Orange, Petrol + Violett) und **Rosé-Nacht** (fast schwarz, Pink + Lila). Auswahl wie bisher unter Einstellungen → Farbwelt, gilt für die ganze App. |
| **Einstellungen** | **⚡ Leistungsmodus**: weniger Unschärfe und Leuchten, nur auf diesem Gerät (z. B. für ein älteres Wandtablet). |
| **Konsole `/log`** | Aktionen erscheinen mit 🏠, z. B. `Daniel 🏠 Stehlampe an`, `🏠 Szene Filmabend`, `🏠 Routine Sanft wecken ausgeführt`. |

## Farbwelten-Variablen (shared/base.css)

Neu für **alle** Farbwelten: `--accent3`, `--accent4` (weitere Akzente), `--card`/`--card-line` (Kacheln),
`--ok`/`--warn`, `--cloud1..4` (Farbwolken im Hintergrund, `a1.css`), `--sc-ink`/`--sc-mix` (aktive Szene),
`--orb-off` (Kugel aus), `--switch-on`, `--clock-to`. Für die alten Farbwelten sind sie so belegt, dass alles aussieht wie vorher.
Spielbretter (`games.css`), Sudoku-Ziffern und Coin-Beträge haben eigene Werte für Glut/Rosé-Nacht.
Die Farbwelt steht weiter in `users.theme` (Text) – „glut“ und „rosenacht“ passen ohne Schemaänderung.

## Konfiguration = Freigabeliste: `home/config.jsonc`

Eine Datei im Repo, **ohne Geheimnisse**, kommentiert: Wetter-Koordinaten, Raumname, Lampen (Name, entity_id,
Standardfarbe), Szenen, Routinen, Klima, Schalter, Fernseher, Sensoren.
**Ändern:** auf GitHub die Datei öffnen → Stift → ändern → „Commit changes“. Nach ≤ 2 Min. holt der Server sie,
`wir-home` startet neu und die App zeigt die Änderung sofort. Ist die Datei kaputt (z. B. Komma vergessen), startet
der Dienst nicht – Fehler steht in `journalctl -u wir-home -n 30`. Ungültige entity_ids werden übersprungen und im Log genannt.

## Technik und Sicherheit

```
Handy/Tablet ──(Login)──> PocketBase ──POST /api/home/cmd──> wir-home (Node, 127.0.0.1:8095) ──WebSocket──> Home Assistant
       ^                       │                                  │
       └──── Realtime ──── home_state <──── schreibt Zustände ────┘
```
- **Der Browser redet nie mit Home Assistant.** HA-Adresse und Token kennt nur `wir-home` (`/etc/wir-home.env`).
- **Lesen:** Collection `home_state` (Migration `1794300000_wir_zuhause.js`, nur additiv). Lesen/Realtime nur für
  eingeloggte Nutzer der Collection `users`; anlegen/ändern/löschen ist für alle gesperrt, nur `wir-home` schreibt als Superuser.
- **Befehle:** `pb_hooks/wir_zuhause.pb.js` (`POST /api/home/cmd`, ohne Login 401) → `wir-home` prüft gegen die
  Freigabeliste (`home/config.js`): nur eingetragene entity_ids und nur passende Dienste – `light.turn_on/off/toggle`
  (nur `brightness_pct`, `color_temp_kelvin`, `rgb_color`), `scene.turn_on`, `script.turn_on`,
  `automation.turn_on/off/trigger`, `switch`/`input_boolean`/`fan` `turn_on/off`, `media_player` `turn_on/off`,
  `volume_set`, `media_play_pause`, `select_source` (nur Apps aus der Liste). Sensoren sind nur lesbar.
  Alles andere → 400. **Rate-Limit:** 30 Befehle / 10 s pro Person, 60 insgesamt (→ 429).
- **Live:** Änderung → `wir-home` → `home_state` → Realtime an beide Geräte (lokal gemessen ~0,7 s inkl. simulierter HA-Verzögerung).
- **Klima-Verlauf:** `wir-home` speichert alle 10 Min. einen Punkt (24 h) in `home_state` (`_klima`); nach einem Neustart
  holt es Lücken aus dem HA-Verlauf.
- Dateien: `home/index.js` (Dienst), `home/ha.js` (HA-WebSocket), `home/sim.js` (Testmodus), `home/config.js`
  (Prüfung), `home/wir-home.service`, `home/setup.sh`; Client `app/zuhause.js`, `app/zuhause-data.js`
  (Datenschicht: Transport „wir“, später „ha-direct“), `app/zuhause.css`. Vorlagen + Bilder: `docs/zuhause/`.
- **Später:** eigenständige Seite für HA (`/config/www`, Wandtablet, ohne Internet) – Gerüst in `home/export/` (README).

## Testmodus

Solange `HA_URL` oder `HA_TOKEN` in `/etc/wir-home.env` leer sind, simuliert `wir-home` Home Assistant komplett
(Lampen, Szenen, Routinen, Fernseher, Sensoren, Temperatur/Luftfeuchte mit Verlauf, 0,1–0,45 s Verzögerung,
gelegentlich ein Fehler). Oben in Zuhause steht dann „Testmodus“.

## Nach der Home-Assistant-Installation (Schritt für Schritt)

1. **Pi ins Tailnet:** In HA das Add-on „Tailscale“ installieren und im Tailnet „geep-flops“ anmelden. Den Namen merken
   (z. B. `homeassistant`). Test vom VPS: `ssh pingu@wir 'curl -s -o /dev/null -w "%{http_code}\n" http://homeassistant:8123/'` → 200.
2. **Hue einbinden:** HA → Einstellungen → Geräte & Dienste → „Philips Hue“ hinzufügen (Knopf an der Bridge drücken).
3. **Token erzeugen:** HA → unten links auf deinen Namen (Profil) → Reiter **Sicherheit** → ganz unten
   **Langlebige Zugriffstoken** → „Token erstellen“, Name `wir-home` → Token **einmal** kopieren (wird nur einmal angezeigt).
   Tipp: dafür in HA einen eigenen Nutzer „wir-home“ (kein Admin) anlegen und das Token dort erzeugen.
4. **entity_ids finden:** HA → Einstellungen → Geräte & Dienste → Reiter **Entitäten**, nach „light.“, „scene.“,
   „automation.“, „sensor.“, „media_player.“ … filtern. Spalte „Entitäts-ID“ abschreiben.
   Szenen/Automationen legst du in HA unter Einstellungen → Automationen & Szenen an.
5. **Konfiguration eintragen:** `home/config.jsonc` auf GitHub bearbeiten (entity_ids ersetzen, optionale Bereiche füllen) → Commit.
6. **Token + Adresse auf dem VPS eintragen** (nie in den Chat, nie ins Repo):
   ```bash
   ssh pingu@wir
   sudo nano /etc/wir-home.env        # HA_URL=http://homeassistant:8123   HA_TOKEN=<Token einfügen>
   sudo systemctl restart wir-home
   journalctl -u wir-home -n 20       # erwartet: "Modus: echt (Home Assistant)" und "Status: verbunden"
   ```
7. **Testen:** App → Zuhause: oben „HA“ grün. Lampe antippen → echte Lampe schaltet, zweites Handy zeigt es sofort.
   Steht bei einer Lampe „nicht erreichbar“, stimmt die entity_id nicht. Zurück in den Testmodus: `HA_TOKEN=` leeren, Dienst neu starten.

## Dienst `wir-home` auf dem VPS

Eingerichtet am 04.11.2026 mit `sudo bash ~/F-r-dich/home/setup.sh` (legt `/etc/wir-home.env` mit Platzhaltern an,
root:root 600 wie `/etc/wir-push.env`, übernimmt `PB_URL/PB_EMAIL/PB_PASSWORD` aus `/etc/wir-push.env` ohne sie
anzuzeigen, installiert `wir-home.service`, erweitert `/etc/sudoers.d/wir-deploy` um `systemctl restart wir-home`).
Das Auto-Deploy installiert bei Änderungen in `home/` die Abhängigkeiten (`npm ci`) und startet `wir-home` neu.
Logs: `journalctl -u wir-home -f`. Token und Adresse erscheinen nie im Log.

## Getestet (lokal, eigene PocketBase mit Kopie der DB, Testpasswörter)

- **API (17 Prüfungen):** ohne Login 401, `home_state` ohne Login nicht lesbar, direkt schreiben 403; Lampe an/Helligkeit/
  Farbe, Szene, Routine aus/ausführen, alle aus = 200; nicht freigegebene entity_id, falscher Dienst, falsche Domain,
  `lock.unlock`, Sensor schalten, fremde Werte (`effect`), Helligkeit 500, `homeassistant.restart` = 400; Rate-Limit greift.
- **Browser, zwei Accounts gleichzeitig (21 Prüfungen):** Tippen/Wischen/Langdruck/Farbe/Weißton, Alle an/aus, Szene,
  Routine-Schalter + „Jetzt ausführen“, Geräte, Fernseher (an, App, Pause, Lautstärke) – jeweils live beim zweiten Account;
  Layoutwechsel bei 900 px; keine Konsolenfehler.
- **Screenshots** Handy 390×844 und Tablet 1180×820 in allen acht Farbwelten, Start/Spiele/Einstellungen/Konsole in Glut + Rosé-Nacht.

## Sicherung vorher

Git-Tag **`vor-zuhause`** (= `b4b5005`), DB-Backup `/home/pingu/backups/vor-zuhause-2026-11-04/` (`data.db`,
`auxiliary.db` per SQLite-Online-Backup, Integrität „ok“, dazu `storage/`, `pb_hooks/`, `pb_migrations/`).

## Zurück auf „vor-zuhause“

Am PC:
```bash
cd Documents/F-r-dich && git checkout main && git pull
git checkout vor-zuhause -- app shared deploy pocketbase/pb_hooks/activity_lib.js
git rm -rq home pocketbase/pb_hooks/wir_zuhause.pb.js docs/zuhause
git commit -m "Zurück vor Zuhause" && git push
```
Auf dem VPS (danach, ≤ 2 Min. warten):
```bash
sudo systemctl disable --now wir-home
rm /home/pingu/pb/pb_hooks/wir_zuhause.pb.js && sudo systemctl restart pocketbase
```
Die Collection `home_state` bleibt ungenutzt stehen (Migration bleibt im Repo, nichts geht verloren). Wer Glut oder
Rosé-Nacht gewählt hatte, sieht danach Rosé. Nur falls Daten kaputt sind: DB aus dem Backup zurückspielen wie unter
„Zurück zur alten Version → 2.“ beschrieben (Ordner `vor-zuhause-2026-11-04`).

---

# Zuhause (Aurora) + Farbwelt Aurora 04.11.2026 (Wir `wir-v36`)

Ersetzt das Zuhause von heute Vormittag (`wir-v35`). Design und Bedienung kommen 1:1 aus der Vorlage
`docs/zuhause/dashboard-demo-aurora.html` (Screenshots der Vorlage: `docs/zuhause/`).

## Was neu ist

| Wo | Was |
|---|---|
| **Zuhause, Tablet** (quer, ab 900 px) | Vollbild genau wie die Vorlage: Seitenleiste Start · Fernseher · Kalender · Wecker · Einstellungen, unten ein dezentes **Herz = zurück zur Wir-App**. Kopf und Leiste der Wir-App sind dann ausgeblendet. Bildschirmschoner (1/5/10 Min), Nachtdimmung (22–6 Uhr), Weckvorgang (testen). |
| **Zuhause, Handy** (schmal oder hochkant) | Gleiche Inhalte in einer Spalte, die Unterseiten als wischbare Tab-Reihe oben, Wir-Leiste bleibt. Keine große Uhr, kein Bildschirmschoner. Ziele ≥ 48 px, Text ≥ 15 px. Wechsel beim Drehen sofort. |
| **Wandtablet-Link** | https://wir.geep-flops.ts.net/#zuhause öffnet Zuhause direkt (bleibt auch nach Neuladen dort). |
| **Start** | Wetter Kiel (echt, Open-Meteo, „Regen ab …“), Raumklima + CO₂, Strom heute + gerade, Tage zusammen + Wiedersehen, Hinweise (Wecker, Fenster, Tür), Szenen, Licht (Tippen = an/aus, waagerecht wischen = Helligkeit), Fernseher-Karte, Geräte, Routinen. |
| **Szenen** | schalten mehrere Geräte zugleich, z. B. „Filmabend“: Licht dimmen + Fernseher mit Netflix. Was eine Szene schaltet, steht in der Konfiguration. |
| **Fernseher** | an/aus, Apps (Fernseher an + App öffnen), Quellen, Fernbedienung (nur Navigationstasten), Lautstärke (+/−, Balken, stumm), Play/Pause, vor/zurück, was gerade läuft. |
| **Kalender** | Monatsansicht + Tagesliste. Jetzt Testtermine aus der Vorlage, später iCloud über HA (CalDAV). |
| **To-dos (echt)** | Listen Gemeinsam/Einkauf/Haushalt, live zwischen euren Handys. Tippen = abhaken, Kreis D/I/W tippen = Zuordnung wechseln, **nach links wischen = löschen**, oben hinzufügen. Abgehakte bleiben durchgestrichen sichtbar. |
| **Wecker** | Serien (z. B. 5:00–6:00 alle 10 Min), Tage, ein/aus, Sonnenaufgang vorher, Ton, „Morgen aussetzen“, „Wecker hinzufügen“, **Uhrzeit antippen = ändern**, **nach links wischen = löschen**. Wird gespeichert und ist bei beiden gleich. Der echte Weckvorgang (Licht hochdimmen, Ton am Tablet) kommt später über HA – jetzt nur „Weckvorgang testen“. |
| **Farbwelt Aurora** | Einstellungen → Farbwelt → **Aurora** (fast schwarz, Polarlicht Türkis/Violett/Pink). Gilt für die ganze App. In Aurora sieht Zuhause exakt wie die Vorlage aus, in allen anderen Farbwelten gleiches Layout mit deren Farben. Lampen leuchten immer in ihrer echten Farbe. |
| **Leistungsmodus** | statischer Hintergrund, kein Weichzeichner, kleine Glows. **Automatisch an auf iPhone/iOS**, auf schwachen Geräten und auf dem Tablet, wenn weniger als 45 Bilder/s gemessen werden. Umschaltbar in Zuhause → Einstellungen und in den Einstellungen der Wir-App (gilt nur für dieses Gerät). |
| **Konsole `/log`** | z. B. `Ida 🏠 Szene Filmabend`, `🏠 Fernseher: YouTube`, `🏠 To-do erledigt: …` |

**Navigation:** unverändert seit heute Vormittag – Start · Erinnerungen · **Zuhause (Mitte)** · Spiele · Wir zwei.
**Dates** ist die breite Kachel „📅 Dates“ auf Start (seltener genutzt als Erinnerungen und Spiele, und Start zeigt ohnehin schon das nächste Treffen).

## iPhone-Abstürze (WebKit) – was dagegen getan wurde

- Zuhause zeichnet nur, solange es sichtbar ist: beim Verlassen des Bereichs oder wenn die App in den Hintergrund geht, werden
  Realtime-Abos (home_state, home_todos, home_settings), alle Intervalle, Messungen und Overlays beendet und der Bereich auf
  `display:none` gesetzt; beim Zurückkehren genau einmal neu gestartet (keine doppelten Abos – im Dauertest geprüft).
- Alle Ereignisse werden einmal beim ersten Aufbau an Elemente in Zuhause gehängt, nie erneut.
- iPhone: Leistungsmodus standardmäßig (statische Verläufe statt animierter `filter:blur`-Flächen, kein `backdrop-filter`,
  kleine statische Schatten). Volle Effekte nur auf dem Tablet bei stabilen Bildraten.
- Testmodus sendet sparsam: Klima/Strom einmal pro Minute, Sensoren nur bei Änderung, Herzschlag alle 30 s.
- Ergebnis des Dauertests: siehe unten „Getestet“.

## Konfiguration = Freigabeliste: `home/config.jsonc`

Kommentiert, ohne Geheimnisse, auf GitHub bearbeiten → nach ≤ 2 Min. live. Enthält Lampen (+ Startwerte im Testmodus),
Farbnamen, Geräte (+ Watt), Fernseher (entity_id, `remote`, Apps mit Android-Paketname, Quellen), Szenen (mit `aktionen`
oder HA-`scene.`/`script.`), Routinen, Klima (Temperatur, Luftfeuchte, CO₂, Strom heute, Leistung), Sensoren, Kalender
(Quellen `calendar.…` mit d/i/g + Testtermine), Wetter-Koordinaten.

**Erlaubte Dienste** (alles andere → 400, ohne Login → 401, 30 Befehle/10 s pro Person):
`light.turn_on/off/toggle` (nur `brightness_pct`, `color_temp_kelvin`, `rgb_color`) · `scene.turn_on` · `script.turn_on` ·
`automation.turn_on/off/trigger` · `switch`/`input_boolean`/`fan` `turn_on/off` · `media_player` `turn_on/turn_off/volume_up/
volume_down/volume_set/volume_mute/media_play_pause/media_next_track/media_previous_track/select_source` (nur Quellen aus der
Liste) · `remote.send_command` nur `DPAD_UP/DOWN/LEFT/RIGHT/CENTER, BACK, HOME, MENU, SEARCH` · App-Start nur für Apps aus der
Liste (intern `remote.turn_on` mit der Activity bzw. `select_source`). Szenen-Aktionen werden beim Laden und beim Ausführen
gegen dieselbe Liste geprüft.

## Technik

- Dienst `wir-home` (home/): `config.js` (Prüfung), `sim.js` (Testmodus mit Daten/Verhalten der Vorlage), `ha.js` (HA-WebSocket),
  `index.js` (PocketBase, Szenen, Kalender alle 10 Min über HA-REST `/api/calendars/…`, Wetter alle 20 Min, Klima-Verlauf).
- PocketBase: `home_state` (nur Server schreibt), neu `home_todos` + `home_settings` (Migration `1794400000_wir_zuhause_todos.js`,
  nur additiv; lesen/schreiben nur eure zwei Konten). Hook `wir_zuhause.pb.js`: Befehle + Log, To-do-Log.
- Client: `app/zuhause-vorlage.css` + `app/zuhause-markup.js` werden **automatisch aus der Vorlage erzeugt**
  (`node home/export/vorlage-css.js`: Präfix `z-`/`zh-` gegen Namenskollisionen, Farben als Variablen). `app/zuhause.css`
  (Farbwelten, Handy, Leistungsmodus), `app/zuhause.js` (Bedienung + Lebenszyklus), `app/zuhause-data.js` (Datenschicht:
  Transport „wir“, später „ha-direct“ – siehe `home/export/README.md`).
- Abweichung von der Vorlage (bewusst): abgehakte To-dos bleiben sichtbar (in der Vorlage versteckte `.done` sie versehentlich),
  Herz in der Seitenleiste, Texte/Zeiten/Termine kommen vom Server.

## Nach der Home-Assistant-Installation

Wie im Abschnitt „Zuhause (Smart Home) … Schritt für Schritt“ oben (Tailscale-Add-on, Hue, Token, `sudo nano /etc/wir-home.env`
→ `HA_URL` + `HA_TOKEN`, `sudo systemctl restart wir-home`). Zusätzlich jetzt:
1. **Fernseher (Xiaomi Android-TV):** Integration „Android TV Remote“ hinzufügen → liefert `media_player.…` und `remote.…`.
   In `home/config.jsonc` unter `fernseher` beide entity_ids eintragen. Quellen so schreiben, wie HA sie beim Fernseher unter
   „Quelle“ zeigt; Apps starten über den Paketnamen (`start`), Liste ggf. anpassen.
2. **Kalender (iCloud):** Integration „CalDAV“ mit iCloud (app-spezifisches Passwort von appleid.apple.com) → `calendar.…`.
   In `kalender.quellen` eintragen und `wer` setzen (d = Daniel, i = Ida, g = gemeinsam).
3. **Strom/CO₂/Sensoren:** passende `sensor.…`/`binary_sensor.…` unter `klima` und `sensoren` eintragen (oder leer lassen).
4. **Szenen:** entweder `aktionen` anpassen oder in HA Szenen anlegen und `"entity_id": "scene.…"` eintragen.

## Getestet (lokal, eigene PocketBase mit DB-Kopie + Testpasswörtern)

- **Vergleich mit der Vorlage** bei 1180×820 in Aurora, alle 10 Seiten/Zustände (Start, Szene Filmabend, Fernseher an/aus,
  Kalender, Wecker, Weckvorgang, aufgestanden, Einstellungen, Bildschirmschoner): 0,1–1,9 % abweichende Pixel – nur echte
  Uhrzeit/Wetter/Termine und das Herz. Bilder: `.\screenshots\vergleich2\` (lokal).
- **Zwei Konten gleichzeitig (36 Prüfungen):** Lampen tippen/wischen, Szene, Fernseher (aus, App, lauter, stumm, Pause, Quelle,
  Taste), Gerät, Routine, Alle aus – jeweils live beim anderen in 0,3–0,6 s; To-dos (anlegen, abhaken, Zuordnung, wischen = löschen)
  live; Wecker (aussetzen, Tag) live; 9 verbotene Befehle → 400, ohne Login → 401, To-dos ohne Login nicht les-/schreibbar;
  Drehen wechselt Layout; `/#zuhause`; `/log`. Keine Konsolenfehler.
- **Speicher-Dauertest** (WebKit 27.2, iPhone-13-Emulation, alle Bereiche + Zuhause-Unterseiten, Lampen/Szenen schalten,
  pro Durchgang zweimal Hintergrund/Vordergrund; Arbeitsspeicher von WebKit-Web- + GPU-Prozess):
  | | Start | nach 5 Min | nach 10 Min | Realtime-Abos |
  |---|---|---|---|---|
  | alte Zuhause-Version (v1, ohne Leistungsmodus) | 209 MB | 347 MB | 419 MB (Spitze 438) | konstant 29 |
  | neue Version (Leistungsmodus wie auf dem iPhone) | 177 MB | 349 MB | – (Test auf 5 Min gekürzt) | konstant 31 |
  Keine Abstürze, keine Fehler. Die Abos bleiben über alle Wechsel gleich (keine doppelten). Der Gesamtspeicher wächst in
  beiden Versionen ähnlich; der Test läuft durch die ganze App, ob das Wachstum von Zuhause oder anderen Bereichen kommt, zeigt er
  nicht. Der eigentliche Absturz auf dem iPhone ließ sich in der Windows-Emulation nicht nachstellen.
- **Screenshots:** Handy 390×844 alle Unterseiten (Aurora + Rosé), Tablet hochkant, Tablet quer in Rosé/Glut/Zuckerwatte/Mondnacht,
  übrige App (Login, Start, Erinnerungen, Tic Tac Toe, Sudoku, Einstellungen, Konsole) in Aurora und Rosé.

## Sicherung vorher

Git-Tag **`vor-zuhause-aurora`** (= `647adb8`, Zuhause v1), DB-Backup `/home/pingu/backups/vor-zuhause-aurora-2026-11-04/`
(SQLite-Online-Backup, „ok“, + `storage/`, `pb_hooks/`, `pb_migrations/`). Der Tag `vor-zuhause` (= Stand ganz ohne Zuhause) bleibt.

## Zurück

**Auf Zuhause v1 (heute Vormittag):**
```bash
cd Documents/F-r-dich && git checkout main && git pull
git checkout vor-zuhause-aurora -- app shared home pocketbase/pb_hooks deploy
git rm -q app/zuhause-vorlage.css app/zuhause-markup.js home/export/vorlage-css.js
git commit -m "Zurück auf Zuhause v1" && git push
```
**Ganz ohne Zuhause:** siehe Abschnitt „Zurück auf vor-zuhause“ weiter oben.
Die Collections `home_todos`/`home_settings` bleiben ungenutzt stehen (Migration bleibt im Repo). Wer Aurora gewählt hatte,
sieht danach Rosé. Daten zurückspielen nur bei Bedarf aus `vor-zuhause-aurora-2026-11-04` (wie unter „Zurück zur alten Version → 2.“).

---

# Home Assistant angebunden 05.11.2026 (Wir `wir-v37`)

Zuhause spricht jetzt mit dem echten Home Assistant (HA OS 2026.11 auf dem Raspberry Pi, im Tailnet als `http://ha`).
HA bleibt **nicht öffentlich**: kein Funnel/Serve, nur `wir-home` auf dem VPS spricht über das Tailnet mit HA.

## Was echt läuft

| Bereich | Entitäten | Was geht |
|---|---|---|
| **Lampen** | `light.bett` (OmniGlow), `light.kuche`, `light.tisch` | Tippen = an/aus, waagerecht wischen = Helligkeit, **lange drücken (PC: Rechtsklick) = Panel** mit Helligkeit, 5 Weißtönen und 8 Farben. Leuchtet in der echten Farbe aus HA (`rgb_color` bzw. `color_temp_kelvin`). Alles mit sanftem Übergang (`transition`). |
| **Szenen** | `script.wir_gemuetlich`, `…_filmabend`, `…_lesen`, `…_gute_nacht`, `…_alles_aus` | aus dem HA-Paket `ha/packages/wir.yaml` (Filmabend = Licht dimmen + Fernseher an + Netflix). |
| **Fernseher** | `media_player.fernseher` + `remote.fernseher` (Android TV Remote), `media_player.mitv_mssp3` (Cast, nur lesen) | an/aus, lauter/leiser (der Fernseher kann nur Schritte – der Balken wird serverseitig in Lautstärke-Tasten umgerechnet), stumm, Play/Pause, vor/zurück, Steuerkreuz/OK/Zurück/Home/Menü/Suche, Apps per Startlink, „läuft gerade“ aus Cast + App-Paketname. Klappt Einschalten nicht: „Einschalten nicht möglich – Netzwerk-Standby am TV prüfen“. |
| **Kalender** | alle `calendar.…` automatisch | sobald CalDAV in HA eingerichtet ist. Bis dahin **Testtermine** (HA meldet keine Kalender). |
| **Lichtwecker** | `input_boolean.wir_wecker_*`, `input_datetime.wir_wecker_zeit`, `input_number.wir_wecker_vorlauf`, `script.wir_sonnenaufgang`, `automation.wir_lichtwecker` | läuft **lokal in HA**. Die Wecker-Einstellungen aus Zuhause werden bei jeder Änderung übertragen. „Weckvorgang testen“ startet zusätzlich einen echten 1-Minuten-Sonnenaufgang. |
| **Status** | – | oben „HA verbunden“ / „HA getrennt“ (verbindet sich selbst neu: 2 s … 60 s), „Testmodus“ nur ohne Token. |

**Ausgeblendet** (gibt es noch nicht, ohne Lücke): Geräte, Routinen, Raumklima/CO₂, Strom, Sensoren (Fenster/Tür), Quellen.

**Startlinks** (Doku HA + Community-Liste „Android TV Remote – App Links/Deep Linking“): Netflix `netflix://`, YouTube
`https://www.youtube.com`, Prime Video `https://app.primevideo.com`, Disney+ `https://www.disneyplus.com`, ARD
`https://www.ardmediathek.de`, ZDF `https://www.zdf.de/filme`, Spotify `spotify://`, Twitch `twitch://home`.
Am Fernseher getestet: Netflix, YouTube, Prime Video, ARD, Spotify starten. **Disney+, ZDF, Twitch** starten nicht (auch nicht per
Paketname) – vermutlich nicht installiert; nach der Installation einfach erneut probieren. Startet eine App nicht, zeigt Zuhause
nach 12 s „… nicht gestartet – auf dem Fernseher installiert?“.

## Technik / Sicherheit

- `/etc/wir-home.env`: `HA_URL=http://ha`, `HA_TOKEN=…` (root:root, 600). Token vom HA-Benutzer **„Wir-App“ (kein Admin)**. Nie im Repo, Log oder Chat.
- `home/ha.js`: WebSocket mit `subscribe_entities` **nur für die freigegebenen entity_ids** (HA schickt nichts anderes), Ping alle 20 s
  (keine Antwort in 10 s = Verbindung tot), Wiederverbinden mit wachsendem Abstand + Zufall; bei falschem Token höchstens 1×/Min.
- Freigabeliste (`home/config.jsonc` + `home/config.js`), zusätzlich zu oben: Licht auch `transition` (0–10 s); die Wecker-Helfer darf
  die App **nicht** schalten (nur `wir-home` beim Übertragen); einziger Wecker-Befehl der App ist `wecker.test`
  (= `script.wir_sonnenaufgang` mit `dauer: 60`); Cast und Kalender nur lesen.
- Wecker-Übertragung: Hook `wir_zuhause.pb.js` (Änderung an `home_settings` „wecker“) → `POST 127.0.0.1:8095/wecker` → `wir-home`
  setzt nur abweichende Helfer; außerdem beim Verbinden und alle 15 Min. **Der erste eingeschaltete Wecker der Liste** bestimmt
  Zeit und Tage (HA hat einen Lichtwecker); „Morgen aussetzen“ → `wir_wecker_aussetzen`, HA setzt es zur Weckzeit selbst zurück.
- Kein Schemawechsel (keine neue Migration).
- In HA gibt es außerdem deine eigene `automation.aufwachen` – die fasst die App nicht an. Falls sie morgens auch Licht schaltet,
  eine von beiden ausschalten.

## HA-Paket einspielen (einmalig, Klickanleitung)

1. HA öffnen → Seitenleiste **File editor** (falls nicht in der Leiste: Einstellungen → Apps → File editor → „In Seitenleiste anzeigen“).
2. Oben links **Ordner-Symbol** → du bist in `/homeassistant`. Symbol **„Neuer Ordner“** → Name `packages` → OK.
3. In den Ordner `packages` wechseln → Symbol **„Neue Datei“** → Name `wir.yaml` → OK.
4. Inhalt von https://github.com/PinguZG/F-r-dich/blob/main/ha/packages/wir.yaml (Knopf „Copy raw file“) einfügen → rotes **Speichern**-Symbol.
5. Ordner-Symbol → zurück nach `/homeassistant` → `configuration.yaml` öffnen. Den `http:`-Block **nicht anfassen**.
   - Gibt es schon eine Zeile `homeassistant:` (ganz links, ohne Einrückung)? Dann direkt darunter, **2 Leerzeichen** eingerückt:
     `  packages: !include_dir_named packages`
   - Gibt es keine, ganz ans Ende der Datei (zweite Zeile mit 2 Leerzeichen am Anfang):
     ```yaml
     homeassistant:
       packages: !include_dir_named packages
     ```
   → Speichern.
6. **Einstellungen → System → oben rechts Power-Symbol → „Konfiguration prüfen“**. Erst wenn „Konfiguration gültig“ steht:
   **Home Assistant neu starten**. (Bei Fehler: Meldung abschreiben/fotografieren, nicht neu starten.)
7. Nach ca. 1 Min. prüfen: Einstellungen → Automationen & Szenen → **Skripte**: 6 × „Wir: …“, **Automationen**: „Wir: Lichtwecker“.
   `wir-home` überträgt die Wecker-Einstellungen automatisch, sobald die Helfer auftauchen (Log: `Wecker übertragen …`).

## Neue Geräte / Szenen hinzufügen

- **Lampe:** in `home/config.jsonc` unter `lampen` eine Zeile `{ "name": "…", "entity_id": "light.…", "farbe": "#ffb35c" }` → Commit
  auf GitHub → nach ≤ 2 Min. live.
- **Szene:** in HA ein Skript anlegen (oder in `ha/packages/wir.yaml` ergänzen und wie oben einspielen) und unter `szenen`
  `{ "name": "…", "icon": "stars", "farbe": "#…", "entity_id": "script.…" }` eintragen.
- **Gerät / Routine / Klima / Sensor:** Beispiele stehen als Kommentar in `home/config.jsonc` – eintragen, erscheint automatisch.
- **Kalender:** in HA Integration „CalDAV“ (iCloud mit app-spezifischem Passwort) → alle `calendar.…` erscheinen von selbst
  (als „gemeinsam“). Zuordnen in `kalender.quellen`: `{ "entity_id": "calendar.…", "wer": "d" }` (d/i/g); Farben in `kalender.farben`.

## Getestet

- **Gegen das echte HA (vom VPS):** Das Abo liefert nur die 23 freigegebenen Entitäten. Jede Lampe aus/an/30 %/Farbe/4500 K: Zustand
  in HA geändert nach 126–237 ms, danach Ausgangszustand wiederhergestellt. Fernseher: lauter (319 ms), Lautstärke-Taste leiser
  (106 ms), App-Starts (s. o.), danach zurück auf Netflix.
- **Nach dem Einspielen des Pakets (live, 12 Prüfungen):** Helfer = App-Einstellungen (Mo–Fr 5:00, Vorlauf 15); App-Änderung
  (6:35, +Sa, Vorlauf 22) nach 629 ms in HA; „Morgen aussetzen“ → `wir_wecker_aussetzen` an; zurückgesetzt. Weckvorgang testen:
  alle drei Lampen 1 % Glut-Orange → 25 % → 65 %/3000 K → nach 1 Min. 100 %/6000 K. Alle fünf Szenen schalten wie im Paket
  (Filmabend: Fernseher + Netflix). Freigabeliste live: 15 verbotene Befehle → 400, ohne Login → 401. Ende-zu-Ende App → HA →
  Realtime 221–310 ms, Änderung direkt in HA → Zuhause 257 ms. Ausfalltest (HA per Firewall gesperrt): „getrennt“ nach 19 s,
  nach Freigabe in 2 s wieder verbunden. Lampen danach auf Ausgangszustand.
- **Fernseher ein-/ausschalten:** Ausschalten geht (2 s). **Einschalten übers Netz geht nicht**: nach dem Ausschalten ist der Xiaomi
  für HA „nicht erreichbar“ (bekannt bei Xiaomi laut HA-Doku). Abhilfe am TV: Einstellungen → Geräteeinstellungen → Strom/Energie →
  Netzwerk-Standby bzw. „Wake on LAN/WLAN“ einschalten. Bis dahin zeigt Zuhause „Einschalten nicht möglich – Netzwerk-Standby am TV prüfen“.
- **Lokal (Testmodus, zwei Konten, 25 Prüfungen):** Ausblenden ohne Lücke, Langdruck-/Rechtsklick-Panel (Farbe, Weißton, Helligkeit),
  Tippen, Szene, Fernseher-App + lauter, Test-Sonnenaufgang (Lampen 1 % → 25 %), Wecker-Vorlauf → Übertragung im Log, Kalender,
  keine Konsolenfehler. Freigabeliste: Wecker-Helfer direkt schalten → 400.

## Sicherung vorher

Git-Tag **`vor-ha-anbindung`** (= `64410b1`), DB-Backup `/home/pingu/backups/vor-ha-anbindung-2026-11-05/` (`data.db`, `auxiliary.db`
per SQLite-Online-Backup, Integrität „ok“, + `storage/`, `pb_hooks/`, `pb_migrations/`).

## Zurück

**Nur zurück in den Testmodus** (Code bleibt, HA wird simuliert):
```bash
ssh -t pingu@wir
sudo sed -i 's/^HA_TOKEN=/#HA_TOKEN=/' /etc/wir-home.env    # Token-Zeile auskommentieren (wieder aktiv: Raute entfernen)
sudo systemctl restart wir-home
journalctl -u wir-home -n 5        # erwartet: "Modus: TEST"
```
**Code auf den Stand vor der Anbindung** (am PC):
```bash
cd Documents/wir-zuhause/F-r-dich && git checkout main && git pull
git checkout vor-ha-anbindung -- app home pocketbase/pb_hooks/wir_zuhause.pb.js
git rm -rq ha
git commit -m "Zurück vor HA-Anbindung" && git push
```
Danach in HA (optional) `/homeassistant/packages/wir.yaml` löschen und HA neu starten. Die Datenbank wurde nicht verändert
(kein Schemawechsel); nur bei Bedarf aus `vor-ha-anbindung-2026-11-05` zurückspielen wie unter „Zurück zur alten Version → 2.“.

## Speicher-Suche Zuhause 05.11.2026 (Wir `wir-v38`)

**Gemessen** (lokal, DB-Kopie, Testmodus):
- **Chromium mit erzwungener Speicherbereinigung (CDP), 5 Min. Zuhause-Bedienschleife nach 90 s Aufwärmen:** JS-Heap 4,0 → 4,2 MB,
  DOM-Knoten konstant 6709, Event-Listener konstant 643. Der Heap-Snapshot-Vergleich zeigt keine wachsenden App-Objekte (nur
  Netzwerk-Protokolldaten der Messung selbst). **Kein Leck in Zuhause-JS/DOM.**
- **WebKit (iPhone-13-Emulation, Windows), je 3 Min., Bedienung in der Seite selbst gesteuert:** Leerlauf ±0 MB; Unterseiten wechseln
  +53, Vordergrund/Hintergrund +70, Lampen/Szenen +39 MB. Nach der Bedienung gibt WebKit nichts zurück (4 Min. Ruhe: bleibt).
  **Vordergrund/Hintergrund wächst in den Einstellungen sogar stärker (+90 MB) als in Zuhause (+59 MB)** – dieser Anteil kommt aus
  der übrigen App (viele Bereiche laden beim Zurückkehren neu) bzw. der WebKit-Engine, nicht aus Zuhause.

**Behoben** (ohne Design-/Funktionsänderung):
- Inhalte werden nur neu aufgebaut, wenn sie sich ändern (Play/Pause-Symbol – lief auf der TV-Seite alle 5 s –, Tagesliste,
  To-do-Vorschau); das Vergleichs-HTML liegt in einer `WeakMap` statt als großes `data-h`-Attribut im DOM (Monat, Wecker, To-dos, Hinweise).
- Unterseitenwechsel auf dem Handy: `scrollTo`/`scrollIntoView` nur noch, wenn nötig (direkt `scrollTop`/`scrollLeft`).
- Abmelden der Realtime-Abos beim schnellen Hintergrund-Wechsel warf unbehandelte Fehler („Missing or invalid client id“) – abgefangen.

**Ergebnis** (gleicher 10-Min.-Test, nur Zuhause, inkl. Vorder-/Hintergrund): vorher 177 → 400 MB, nachher 175 → 368 MB.
**Ziel (±20 MB) in der Windows-WebKit-Emulation nicht erreicht.** Der Rest wächst auch außerhalb von Zuhause und lässt sich keinem
App-Objekt zuordnen. Die Emulation nutzt eine andere Grafik-/Speicherschicht als Safari auf dem iPhone; belastbar ist nur eine
Messung am echten Gerät (Safari-Webinformationen → Zeitleisten → Speicher, braucht einen Mac).

# Zuhause-Extras 06.11.2026 (Wir `wir-v48`): Partner, Abfahrten, Pakete, System

Vier neue Reiter in **Zuhause** (wie Fernseher/Wecker; Tablet: Seitenleiste, Handy: Tab-Reihe oben). **Keine neuen Reiter in der unteren Leiste.**

| Reiter | Wer | Was |
|---|---|---|
| **Partner** | beide | Profilbild + Online-Punkt des anderen, „zuletzt aktiv“, letzter Ping, kleiner Countdown zum Wiedersehen. Knopf **„Ich denk an dich“** = vorhandene Ping-Logik (Typ `support`, inkl. Push) über `window.WIR_PING` aus `app.js`; 10 s Sperre gegen Doppeltipps. |
| **Abfahrten** | beide, jeder mit eigener Haltestelle | Ohne Haltestelle: Hinweis + Knopf zu den Einstellungen. Sonst die nächsten 5 Abfahrten, Verspätung farbig, Ausfälle durchgestrichen, „Stand hh:mm“ bei alten Daten; nach 20 Min. ohne frische Daten ein Hinweis statt der Liste. **„Fahrt zu <Partner>“** mit bis zu 3 Verbindungen, wenn laut Countdown (`date_events`) ein Treffen in den nächsten 24 h liegt. |
| **Pakete** | nur Besitzer | 17TRACK aus HA über die Aktion `seventeentrack.get_packages` (Antwort), alle 10 Min.; zugestellte verschwinden nach 2 Tagen; Sendungsnummern werden nie ausgegeben. Leer: „Keine Pakete unterwegs“. |
| **System** | nur Besitzer | Ampel **VPS / Home Assistant · Pi / Backups**, Details beim Antippen. Push an den Besitzer, wenn ein Punkt 15 Min. rot ist (1× pro Problem und Tag; Erholung wird gemeldet). |

## Datenquelle Abfahrten

**Transitous** (`api.transitous.org`, MOTIS), weil `v6.db.transport.rest` abgeschaltet ist (Abweichung vom ursprünglichen Auftrag).
Serverseitig in `wir-home` gecacht (60 s je Haltestelle), nach außen gedrosselt auf 30 Anfragen/Min.

## Rechte und Sicherheit

- Der Browser fragt **nur PocketBase** (`/api/home/rechte`, `/abfahrten`, `/orte`, `/pakete`, `/system`). PocketBase schickt die angemeldete
  Nutzer-ID an `wir-home` (`127.0.0.1:8095`); `wir-home` prüft `extras.besitzer`.
- Haltestellen liegen in der neuen Collection **`home_prefs`** (additiv per Migration `1794600000_wir_home_prefs.js`), ein Datensatz pro Person.
  Regeln: list/view/delete nur `@request.auth.collectionName = "users" && user = @request.auth.id`; create nur mit
  `@request.body.user = @request.auth.id`; update wie list + `user` nicht auf jemand anderen änderbar. Die andere Person kann es nicht lesen.
  Der Inhalt wird im Hook gesäubert. **Keine Haltestellen/Orte im Repo.**

## Leistung

Abgefragt wird nur, solange Zuhause sichtbar und der jeweilige Reiter offen ist (ein 15-s-Takt; Abfahrten 60 s, Pakete 10 Min., System 60 s).
Kein neuer Blur/Glow.

## Konfiguration

`home/config.jsonc`, Abschnitt `extras`: `besitzer`, `abfahrten` (Quelle, Cache, Anzahl, Drossel), `pakete` (aktiv, Cache, `zugestellt_tage`),
`system` (Dienste, Pfade, `ha`-Entitäten, `schwellen`, `push_rot_minuten`). Schwellen `[gelb ab, rot ab]`:

| Wert | gelb | rot |
|---|---|---|
| CPU-Temperatur (°C) | 70 | 80 |
| CPU-Auslastung (%) | 85 | 95 |
| Festplatte (%) | 80 | 90 |
| RAM (%) | 85 | 95 |
| Last pro Kern (5 Min.) | 1,5 | 3 |
| Backup-Alter (Tage) | 2 | 4 |

## Was Daniel tun muss

- In Zuhause → Einstellungen **Haltestelle** und ggf. Start/Ziel für „Fahrt zu …“ wählen (Ida auf ihrem Handy genauso).
- Sendungen in der **17TRACK**-App/Website **mit Namen** anlegen (der Name erscheint in der Karte).
- Automatische PocketBase-Backups: schaltet die Migration `1794700000_wir_backup_cron.js` ein (täglich 03:00, 7 behalten, nur wenn noch kein Zeitplan gesetzt war). Bis zum ersten Lauf bleibt „Backups“ rot.

## Sicherung vorher

Git-Tag **`vor-dashboard-extras`** (= `fa0cf44`), DB-Backup `/home/pingu/backups/vor-dashboard-extras-2026-11-06/`
(`data.db`, `auxiliary.db`, `storage/`, `pb_migrations/`, `pb_hooks/`). Für den Umbau zu Reitern zusätzlich Git-Tag **`vor-zuhause-reiter`** (= `83c4b5e`) und DB-Backup `/home/pingu/backups/vor-zuhause-reiter-2026-11-06/` (Integritätsprüfung „ok“).

## Zurück

**Nur Reiter → Karten:**
```bash
git checkout vor-zuhause-reiter -- app && git commit -m "Zurück zu Karten statt Reitern" && git push
```
**Ganz ohne Extras:**
```bash
git checkout vor-dashboard-extras -- app home pocketbase/pb_hooks push shared
git commit -m "Zurück vor Zuhause-Extras" && git push
```
Der Auto-Deploy löscht keine Hook-Dateien, daher auf dem Server:
```bash
rm /home/pingu/pb/pb_hooks/wir_zuhause_extra.pb.js /home/pingu/pb/pb_hooks/zuhause_extra_lib.js
sudo systemctl restart pocketbase
```
Die Collection `home_prefs` bleibt (schadet nicht). Kein `reset --hard`, kein force-push.

- Zuhause-Licht-Design (2026-11-06, sw wir-v51) zurücksetzen: `git revert <commit>` oder `git checkout vor-zuhause-design -- app/zuhause.css app/sw.js` (danach sw-Version hochzählen), Tag `vor-zuhause-design`.
- Zuhause-Kacheln einheitlich (2026-11-06, sw wir-v52) zurücksetzen: `git revert <commit>` oder `git checkout vor-zuhause-kacheln -- app/zuhause.css` (danach sw-Version hochzählen), Tag `vor-zuhause-kacheln`.

# Lokale Vorschau am PC 06.11.2026 (nur Entwicklung, ändert nichts live)

Die App läuft komplett auf dem Heim-PC unter http://127.0.0.1:8090: eigene PocketBase, **leere Test-Datenbank** (keine echten Daten), zwei Test-Accounts (Daniel/Ida), `wir-home` im Testmodus (simuliertes Home Assistant). Änderungen an `app/` sieht man nach dem Neuladen sofort, Änderungen an `pb_hooks/` lädt PocketBase selbst neu.

| Was | Wo |
|---|---|
| Start | `node dev/lokal.js` (oder in Claude Code: Vorschau `wir-lokal` aus `.claude/launch.json`, öffnet sich im Browser-Bereich der Desktop-App) |
| PocketBase | `lokal/pocketbase.exe` – offiziell von github.com/pocketbase/pocketbase/releases, Version **0.40.5**, `windows_amd64.zip`, SHA-256 mit `checksums.txt` prüfen |
| Datenbank | `lokal/pb_data/` (löschen = frisch anfangen) |
| Test-Zugänge | `lokal/zugang.env` (beim ersten Start zufällig erzeugt; Superuser für `/_/` und beide Accounts) |
| Schema | `dev/lokal-basis/1700000000_lokal_basis.js` baut das alte Hand-/JSON-Schema (`photos` + `collections*.json`) nach, danach laufen die echten `pocketbase/pb_migrations/`. **Nur lokal**, liegt bewusst nicht in `pb_migrations`. |

- `lokal/` steht in `.gitignore` und kommt nie ins Repo.
- Der Service Worker wird lokal im Browser-Bereich nicht registriert → kein Cache, immer der aktuelle Stand.
- Nicht lokal testbar: Push aufs iPhone, echtes Home Assistant, Abfahrten/Pakete (brauchen Server-Zugänge). Das bleibt Live-Test nach dem Push.

**Zurück:** `dev/`, `.claude/launch.json` und den Eintrag `lokal/` in `.gitignore` löschen, Ordner `lokal/` löschen. Live ist nichts betroffen.

## Zuhause → Claude (Claude-Cockpit, 07.11.2026)
**Was neu ist:** Reiter „Claude“ in Zuhause. Zeigt live, was Claude Code auf Daniels PC tut: Okti (Claude) mit Tätigkeit, das Helfer-Team (Pip, Bubbles, Inky, Coral) mit Status, weitere Agenten, Limits (5 Std./Woche), Kontext, Cache. Kommt 3 Min. nichts, zeigt die Kachel „Claude schläft“.
- Sender: der Cockpit-Mod (Claude Code) schickt bei Änderungen (höchstens alle 3 s) an `POST /api/cockpit/status`, Header `x-cockpit-key`.
- Server: `pb_hooks/wir_cockpit.pb.js` prüft den Schlüssel gegen `/home/pingu/pb/cockpit.key` (Datei nur für pingu, `chmod 600`, nie im Repo; fehlt sie, ist die Route aus) und speichert in den einen Datensatz `cockpitstatus00`.
- App: `app/zuhause-claude.js` (Reiter, Realtime-Abo nur solange der Reiter offen ist), `app/zuhause-claude.css`, `app/zuhause-claude-svg.js` (automatisch aus dem Mod `hooks/svg.ts` erzeugt, nicht von Hand ändern).
- Schlüssel tauschen: neuen Wert in `/home/pingu/pb/cockpit.key` und in `wir.key` im Mod-Ordner schreiben, fertig (kein Neustart nötig).
- Lokal: Testschlüssel in `pocketbase/cockpit.key` (per .gitignore ausgeschlossen).

**Datenbank:** neue Collection `cockpit` (Migration `1794800000_wir_cockpit.js`), nur additiv. Lesen: angemeldete Nutzer. Schreiben: nur der Hook.

**Sicherung:** Tag `vor-claude-cockpit`, DB-Backup `/home/pingu/backups/vor-claude-cockpit-2026-11-07/`.

**Rücksetz-Weg:** `git checkout vor-claude-cockpit -- app/index.html app/sw.js` und die neuen Dateien `app/zuhause-claude*.{js,css}`, `pocketbase/pb_hooks/wir_cockpit.pb.js` entfernen, committen, pushen (kein reset/force). Die Collection `cockpit` darf bleiben (stört nicht) oder im Admin gelöscht werden. Den Mod stoppt man, indem man `wir.key` im Mod-Ordner löscht.

### Nachtrag 07.11.2026: Cockpit abgeschottet + Chat-Liste (wir-v54)
**Was neu ist:** Das Cockpit-SVG steckt jetzt in einem Shadow-DOM. Vorher galten seine Animationen (`.page`, `.live`, `.shake` …) für die ganze App (alles wackelte) und die App-Stile für das Cockpit (fette Schrift mit Kontur). Neu im Cockpit: die Liste „CHATS“ (an welchem Claude-Chat auf dem PC gerade gearbeitet wird); nur der zuletzt aktive Chat sendet.
- Mod-Ordner jetzt dauerhaft: `C:\Users\Danie\.claude\mods\cockpit` (dort liegt auch `wir.key`), geladen über `CLAUDE_CODE_PLUGIN_DIRS` in `~/.claude/settings.json`.
- `app/zuhause-claude-svg.js` neu erzeugt aus `hooks/svg.ts` (Node: `stripTypeScriptTypes`, `export ` entfernt, in IIFE mit `window.WIR_COCKPIT_SVG`).

**Datenbank:** unverändert.

**Sicherung:** Tag `vor-cockpit-shadow`, DB-Backup `/home/pingu/backups/vor-cockpit-shadow-2026-11-07/`.

**Rücksetz-Weg:** `git checkout vor-cockpit-shadow -- app/sw.js app/zuhause-claude.js app/zuhause-claude.css app/zuhause-claude-svg.js`, `wir-vNN` in `app/sw.js` hochzählen, committen, pushen (kein reset/force).

### Nachtrag 07.11.2026: Cockpit ruhig aktualisieren, nur zuletzt genutzter Chat (wir-v55)
**Was neu ist:** Neue Daten ändern im Cockpit-SVG nur noch die geänderten Teile (kleiner DOM-Abgleich in `app/zuhause-claude.js`) statt das ganze Bild neu zu setzen: kein Flackern, Animationen laufen weiter. Die Chat-Liste zeigt nur noch den zuletzt genutzten Chat. Neue Chats zeigen die zuletzt gemessenen Limits.
**Datenbank:** unverändert. **Sicherung:** Tag `vor-cockpit-ruhig` (reine App-Änderung, DB-Stand wie `vor-cockpit-shadow`).
**Rücksetz-Weg:** `git checkout vor-cockpit-ruhig -- app/zuhause-claude.js app/zuhause-claude-svg.js`, `wir-vNN` hochzählen, committen, pushen.

### Nachtrag 07.11.2026: Cockpit für Handy/Tablet, Fernbedienung zuerst (wir-v56)
**Was neu ist:** Zuhause → Claude zeigt oben auf einen Blick Okti mit Status, Limits und Kontext (Ringe) und das ganze Team; Kacheln (Kontext, Cache, Session, Wert) und „Letzter Chat & Helfer“ sind Bereiche zum Aufklappen (Zustand bleibt per localStorage `zc-open`). Unter 560 px Kartenbreite Handy-Grafik (360 breit), sonst Tablet (640 breit); Grafiken aus `overviewSvg`/`tilesSvg`/`moreSvg` im Mod (`hooks/svg.ts`). Fernseher: auf dem Handy steht die Fernbedienung (mit Lautstärke) vor den Apps (`app/zuhause.css`, Regeln `#zh.z-phone #zh-p-tv … {order:…}`).
**Datenbank:** unverändert. **Sicherung:** Tag `vor-cockpit-mobil`.
**Rücksetz-Weg:** `git checkout vor-cockpit-mobil -- app/zuhause-claude.js app/zuhause-claude-svg.js app/zuhause.css`, `wir-vNN` hochzählen, committen, pushen.

### Nachtrag 07.11.2026: Cockpit-Tablet-Ansicht kompakt (wir-v57)
**Was neu ist:** Tablet-Grafiken im Breitformat (900 breit): links Okti mit Status, rechts Ringe und Team; die vier Kacheln stehen immer sichtbar in einer flachen Reihe darunter, nur „Letzter Chat & Helfer“ ist aufklappbar. Passt quer (1024×768) und hochkant auf einen Bildschirm. Handy unverändert.
**Datenbank:** unverändert. **Sicherung:** Tag `vor-cockpit-tablet`.
**Rücksetz-Weg:** `git checkout vor-cockpit-tablet -- app/zuhause-claude.js app/zuhause-claude-svg.js`, `wir-vNN` hochzählen, committen, pushen.

### Nachtrag 07.11.2026: Cowork-Status (Testversion, nur Server)

**Was neu ist:** Route `POST /api/cockpit/cowork` in `pb_hooks/wir_cockpit.pb.js`. Das Cowork-Plugin „cockpit-team“ (liegt auf Daniels PC unter `Documents/Claude-Terminal/cowork-cockpit-team`) meldet per Hook, was Cowork gerade tut. Testversion: speichert zusätzlich ein paar Angaben, wo der Hook läuft (`diag`).
- Ausweis: Header `x-cowork-key` gegen `/home/pingu/pb/cowork.key` (nur pingu, `chmod 600`, nie im Repo; fehlt die Datei, ist die Route aus). Eigener Schlüssel, getrennt von `cockpit.key`: er darf nur den Datensatz `coworkstatus000` setzen, nur bekannte Felder, kurze Texte.
- Prüfen: `ssh pingu@wir 'sqlite3 /home/pingu/pb/pb_data/data.db "select sent_at, data from cockpit where id=\"coworkstatus000\""'`
- Abschalten: `rm /home/pingu/pb/cowork.key` (kein Neustart nötig).

**Datenbank:** keine Schemaänderung, nur ein weiterer Datensatz in `cockpit`. App unverändert (kein neues `wir-vNN`).

**Sicherung:** Tag `vor-cowork-status`, DB-Backup `/home/pingu/backups/vor-cowork-status-2026-11-07/`.

**Rücksetz-Weg:** `git checkout vor-cowork-status -- pocketbase/pb_hooks/wir_cockpit.pb.js`, committen, pushen (kein reset/force). `cowork.key` löschen. Der Datensatz `coworkstatus000` darf bleiben oder im Admin gelöscht werden.

### Nachtrag 07.11.2026: Cowork im Cockpit (wir-v58)

**Was neu ist:** Zuhause → Claude zeigt jetzt auch Cowork. Die Hooks des Cowork-Plugins „cockpit-team“ laufen in Anthropics Cloud-VM und melden über `POST /api/cockpit/cowork` (siehe Nachtrag „Cowork-Status“) in den Datensatz `coworkstatus000`. Die App liest ihn zusätzlich per Realtime (`app/zuhause-claude.js`, `withCowork`).
- War Cowork zuletzt dran (innerhalb 1 Std.), steht die Cowork-Aufgabe unter „Zuletzt genutzter Chat“ (Projekt „Cowork“).
- Arbeitet Cowork gerade (Meldung jünger als 3 Min.) und Claude Code ruht, zeigt Okti „Cowork: …“, die Kopfzeile „Cowork aktiv“, und der laufende Helfer (Pip/Bubbles/Inky/Coral) leuchtet im Team.

**Datenbank:** keine Änderung.

**Sicherung:** Tag `vor-cowork-anzeige`, DB-Backup `/home/pingu/backups/vor-cowork-anzeige-2026-11-07/`.

**Rücksetz-Weg:** `git checkout vor-cowork-anzeige -- app/zuhause-claude.js app/sw.js`, dann `CACHE` in `app/sw.js` auf eine neue Nummer über wir-v58 setzen, committen, pushen (kein reset/force).

### Nachtrag 07.11.2026: Luma (Limit-Coach), Verlauf, Kontext vom letzten Chat, Tablet-Reiter mit Diagrammen (wir-v59)
- **Kontext/Cache vom zuletzt benutzten Chat:** Das Cowork-Plugin `cockpit-team` (ab 0.4.0) liest im Hook die Token-Zahlen der letzten Antwort aus dem Gesprächsprotokoll (nur Zahlen, keine Inhalte) und schickt sie mit an `POST /api/cockpit/cowork` (`ctx`, `win`, `cread`, `cwrite`, `fresh`, `model`). War Cowork zuletzt dran, zeigt Zuhause → Claude Kontext-Ring, Kontext- und Cache-Kachel von Cowork, sonst wie bisher von Claude Code. Die Diagnose-Felder der Testversion (`diag`) sind entfernt.
- **Verlauf:** Der Cockpit-Mod schickt höchstens alle 10 Min. seine Tagesstatistik (bis 60 Tage) an `POST /api/cockpit/verlauf` (gleicher Schlüssel wie `/api/cockpit/status`); gespeichert wird nur Zahlenwerk im Datensatz `cockpitverlauf0` der Collection `cockpit` (keine neue Collection, keine Migration). Zusätzlich legt der Mod `~/.claude/cockpit-chats/verlauf.json` ab (für den Helfer `cockpit:luma`).
- **App:** In Zuhause → Claude zwei neue aufklappbare Bereiche: „🪼 Luma · Limit-Coach“ (Heute / 7 Tage / 30 Tage, Tendenz gegen den Zeitraum davor, Kennzahlen, Säulen je Tag bzw. Stunde, Tipps – gerechnet in der App, kostet kein Limit; `app/zuhause-claude-luma.js`) und „📈 Verlauf“ (dieselbe Verlaufs-Grafik wie im Mod; `app/zuhause-claude-verlauf.js`, erzeugt aus `hooks/historyview.ts`). `zuhause-claude-svg.js` neu erzeugt (Team mit Shelly und Luma).
- **Neue Helfer:** Shelly (Sicherheitsprüfung, Sonnet, nur lesend/passiv) und Luma (Limit-Coach, Haiku) – im Cockpit-Mod (`hooks/team.ts`) und im Cowork-Plugin (`agents/shelly.md`, `agents/luma.md`).
- **Tablet-Reiter Partner, Abfahrten, Pakete, System:** füllen die ganze Seite, zwei Spalten; Partner mit Tage-Kacheln, Countdown-Ring und Ping-Diagramm (14 Tage, liest `pings` der letzten 14 Tage), Abfahrten mit „Nächste Abfahrt“, Kennzahlen und Zeitstrahl der nächsten Stunde, Pakete als Karten mit Fortschritt, System mit Gesamtstatus und 24-Stunden-Kurven (Last, RAM, Festplatte). Die Kurven sammelt wir-home (`home/extras.js`) im Speicher, alle 5 Min. ein Punkt (nach Neustart von wir-home beginnt die Kurve neu; im Testmodus ausgedachte Werte).
- Lokal: Testschlüssel `pocketbase/cowork.key` (per .gitignore ausgeschlossen, wie `cockpit.key`).
- **Sicherung:** Tag `vor-luma-tablet`, DB `/home/pingu/backups/vor-luma-tablet-2026-11-07/data.db` (integrity ok).
- **Rücksetz-Weg:** `git revert` des Commits (oder Dateien aus Tag `vor-luma-tablet` wiederherstellen) und pushen; der Datensatz `cockpitverlauf0` kann bleiben oder im Admin gelöscht werden. Nur Cowork-Kontext abschalten: altes Plugin 0.3.0 in Cowork wieder hochladen. Nur Verlauf abschalten: Route in `wir_cockpit.pb.js` entfernen.

### Nachtrag 07.11.2026: Umschalter Claude Code / Cowork, Cowork-Verbrauch im Verlauf, Fehlerbehebungen (wir-v60)
- **Umschalter oben in Zuhause → Claude:** „Zuletzt“ (zeigt automatisch die Quelle mit der jüngsten Meldung – Kontext und Cache gehören damit immer zum zuletzt benutzten Chat), „Claude Code“, „Cowork“. Die Wahl merkt sich das Gerät (`localStorage` `zc-mode`). Die Cowork-Ansicht ist ein eigenes Dashboard (`coworkDash` in `app/zuhause-claude.js`): Okti mit der Cowork-Aufgabe, Team mit dem laufenden Helfer, Kontext/Cache von Cowork, „Session“ = Cowork-Antworten heute, „Wert“ = Cowork-Verbrauchspunkte heute. 5-Std.-/Wochenlimit gelten fürs ganze Konto und kommen aus Claude Code (Cowork liefert sie nicht). Ersetzt die frühere Mischlogik `withCowork` (die eine ältere Cowork-Meldung über eine neuere Claude-Code-Meldung stellen konnte).
- **Cowork-Verbrauch:** Das Plugin `cockpit-team` (ab 0.4.3) schickt beim Antwort-Ende den Verbrauch der neuen Nachrichten (`turn: { units, out, msgs }`, jede Nachricht nur einmal). `POST /api/cockpit/cowork` zählt ihn pro Tag (Berliner Zeit) im Datensatz `coworkverlauf00` zusammen (höchstens 62 Tage). Luma und „Verlauf“ zählen Claude Code + Cowork zusammen.
- **Fehler behoben:** Der Datumsfilter in `/api/cockpit/verlauf` hatte keine Backslashes (`/^d{4}-…/`) und verwarf alle Tage – der Verlauf blieb leer. Jetzt `/^\d{4}-\d{2}-\d{2}$/`.
- **Sicherer:** `/api/cockpit/status` übernimmt nur noch bekannte Felder des Dash (Texte max. 300 Zeichen, Listen max. 40, Tiefe max. 5).
- **Plugin 0.4.2/0.4.3:** meldet nur noch aus der Cowork-VM. Die Claude-Desktop-App lädt Konto-Plugins auch in Claude Code; dort meldete es Claude-Code-Sitzungen fälschlich als „Cowork“. Schlüssel geht per stdin an curl (nicht mehr in der Befehlszeile). Beim Start jeder Cowork-Sitzung ein kurzer Hinweis, das Helfer-Team zu nutzen.
- **Cockpit-Mod (nicht im Repo):** sendet an die Wir-App jetzt auch bei geschlossenem Cockpit-Panel (Takt 5 s, nur bei Änderung); hängende Helfer gelten nach 30 Min. als beendet.
- **Sicherung:** Tag `vor-cockpit-umschalter`, DB `/home/pingu/backups/vor-cockpit-umschalter-2026-11-07/data.db` (integrity ok).
- **Rücksetz-Weg:** `git checkout vor-cockpit-umschalter -- app/zuhause-claude.js app/zuhause-claude.css pocketbase/pb_hooks/wir_cockpit.pb.js`, dann `CACHE` in `app/sw.js` auf eine Nummer über wir-v60 setzen, committen, pushen (kein reset/force). Der Datensatz `coworkverlauf00` kann bleiben oder im Admin gelöscht werden.

### Nachtrag 07.11.2026: App-Dateien immer frisch (wir-v61)
- Problem: Nach dem Update auf wir-v60 zeigte das Tablet die neuen Zuhause-Reiter nicht. Der Server schickt kein Cache-Control, der Browser durfte Dateien daher „heuristisch“ aus seinem eigenen Cache nehmen – der Service Worker bekam alte Dateien trotz neuer Version.
- Lösung `app/sw.js`: Dateien werden mit `cache: 'no-cache'` geholt (Browser fragt immer beim Server nach, unverändert = kurze 304-Antwort), beim Installieren mit `cache: 'reload'`. Seitenaufrufe (navigate) unverändert.
- System-Kurven: Beschriftung „24 Std.“ nur, wenn wirklich 24 Stunden Daten da sind, sonst „seit HH:MM Uhr“.
- **Sicherung:** Tag `vor-sw-frisch`, DB `/home/pingu/backups/vor-sw-frisch-2026-11-07/`. **Rücksetz-Weg:** `git revert` des Commits, pushen.

### Nachtrag 07.11.2026: Verlauf rückwirkend, Tage zusammenführen (nur Server)
- `POST /api/cockpit/verlauf` ersetzt den Verlauf nicht mehr, sondern führt zusammen: Tage, die nur der Server kennt, bleiben; kennen Mod und Server einen Tag, gilt je Wert das Größere. So bleibt ein rückwirkend eingespielter Verlauf erhalten, wenn der Mod alle 10 Min. seinen (kürzeren) Verlauf schickt.
- Rückwirkend eingespielt aus den Claude-Code-Gesprächsprotokollen (`~/.claude/projects`, nur Zahlen/Zeiten/Helfer-Arten, Skript außerhalb des Repos). Limit-Spitzen (5 Std./Woche) stehen nicht in den Protokollen und fehlen für ältere Tage. Cowork-Protokolle liegen in Anthropics Cloud und lassen sich nicht rückwirkend lesen; Cowork zählt ab Plugin 0.4.3.
- **Sicherung:** Tag `vor-verlauf-rueckwirkend`, DB `/home/pingu/backups/vor-verlauf-rueckwirkend-2026-11-07/data.db` (integrity ok).
- **Rücksetz-Weg:** `git checkout vor-verlauf-rueckwirkend -- pocketbase/pb_hooks/wir_cockpit.pb.js`, committen, pushen (kein reset/force). Nur den Verlauf leeren: Datensatz `cockpitverlauf0` im Admin löschen (der Mod füllt ihn wieder ab heute).

## Spiele-Shop: Kartendecks, Sudoku-Schriften, Sudoku-Bedienung, Solitär-Sackgassen (12.11.2026, wir-v62)
- **Sudoku:** Zahl unten antippen = auswählen (nochmal = abwählen), dann Felder antippen zum Setzen; gleiche Zahl nochmal antippen entfernt sie. Gewählte Zahl wird überall hervorgehoben (auch Notizen). Bei „Fehler rot markieren“: falsches Feld rot umrandet mit Punkt, doppelte Zahlen in Zeile/Spalte/Block rot umrandet, Hinweiszeile unter dem Brett nennt die Ursache.
- **Shop:** 9 Solitär-Kartendecks (je 250 Coins) und 5 Sudoku-Schriften (je 120 Coins). Preise in `pb_hooks/shop_lib.js` (`PRICES.decks`/`PRICES.fonts`), Kauf über `POST /api/shop/cosmetic` (`shop_purchases.kind` = `deck`/`font`, keine Migration nötig). Anlegen/Abnehmen pro Gerät (localStorage), reine Optik. Motive als SVG-Masken in `app/games.css`.
- **Solitär:** Nach jedem Zug prüft ein Solver (volle Kartenkenntnis über den Seed, in kleinen Häppchen) die Lösbarkeit. Ist die Partie sicher unlösbar, erscheint ein Hinweis mit „Zurück zum lösbaren Stand“ (letzter bestätigter Stand). Bei vielen verdeckten Karten (>15) wird kein Beweis versucht (Handy schonen).
- **Sicherung:** Tag `vor-spiele-shop`, Backup `/home/pingu/backups/vor-spiele-shop-2026-11-12/` (data.db + auxiliary.db integrity ok, storage, Hooks, Migrationen).
- **Rücksetz-Weg:** `git checkout vor-spiele-shop -- app/games.js app/solitaire.js app/shop.js app/games.css app/index.html app/sw.js pocketbase/pb_hooks/shop_lib.js pocketbase/pb_hooks/wir_shop.pb.js`, sw-Version hochzählen, committen, pushen (kein reset/force). Gekaufte Decks/Schriften bleiben als Zeilen in `shop_purchases` stehen.

## Zuhause: neues Design Tablet + Handy (12.11.2026, wir-v63, Branch `zuhause-neues-design`)
- **Was:** Zuhause im neuen Design aus `wir-zuhause/zuhause.html` (Tablet/Breitbild ≥ 900 px quer: festes 800×600-Raster, skaliert) und `wir-zuhause/zuhause-handy.html` (Handy: Lila-Glas, untere Leiste Home/Fernseher/✦ Szenen/Kalender/Mehr). Beide Ansichten laufen im Shadow-DOM von `#zh`, App- und Zuhause-Stile beißen sich nicht. Auf dem Handy ist Zuhause jetzt Vollbild; zurück zur Wir-App über „zurück zur Wir-App“ oben bzw. unter „Mehr“, auf dem Tablet über den Namen oben rechts.
- **Dateien:** `app/zuhause.js` (Kern: Zustand, Befehle, Lebenszyklus, `window.ZH`), `app/zuhause-tab.js` + `zuhause-tab-markup.js` + `zuhause-tab.css`, `app/zuhause-handy.js` + `zuhause-handy.css`, `app/zuhause-extra.js` (nur noch Datendienst `window.ZHX` für Partner/Abfahrten/Pakete/System), `app/zuhause-claude.js` (Reiter über `ZH.registerPage`). Entfernt: `zuhause-markup.js`, `zuhause-vorlage.css`, `zuhause.css`, `zuhause-extra.css`. Vollbild- und Leistungsmodus-Regeln jetzt in `app/layout.css`.
- **Daten:** unverändert (Home Assistant über wir-home, PocketBase für Kalender, To-dos, Pings, Abfahrten, Pakete, System). Stromkarte: ohne `klima.leistung`/`strom_heute` geschätzt aus dem, was an ist (Lampe 8 W bei 100 %, Fernseher 90 W; je Gerät per `"watt"` in `home/config.jsonc` änderbar).
- **Lokal:** `pb_hooks/wir_zuhause.pb.js` nimmt wie `zuhause_extra_lib.js` die Umgebung `WIR_HOME_URL` (Standard `http://127.0.0.1:8095`), damit zwei lokale Vorschauen nebeneinander laufen können.
- **Vor dem Deploy:** Tag `vor-zuhause-neudesign` setzen + DB-Backup wie üblich (keine Migration nötig).
- **Rücksetz-Weg:** `git checkout vor-zuhause-neudesign -- app/ pocketbase/pb_hooks/wir_zuhause.pb.js` (stellt auch die entfernten Dateien wieder her), `CACHE` in `app/sw.js` hochzählen, commit, push.

## Spiele-Shop 2: Sudoku-Bretter/-Rahmen, Sonder-Kartendecks, Lösbarkeits-Anzeige, Sudoku-Schutz (13.11.2026, wir-v64)
- **Sudoku:** Über dem Brett steht dauerhaft „✓ Noch lösbar“ bzw. „✗ So nicht mehr lösbar“. Bei gewählter Zahl: Felder, in denen sie noch möglich ist, sind hell; unmögliche sind schraffiert. Brett liegt jetzt in `#sdFrame` (für Rahmen).
- **Shop:** 4 neue Decks (Ganz in Rosa, Sternennacht, Regenbogen, Glitzer) und alle Decks mit eingefärbter Vorderseite + Motiv-Wasserzeichen. Neu: 6 Sudoku-Bretter (`PRICES.boards`, kind `board`) und 5 Sudoku-Rahmen (`PRICES.sdframes`, kind `sdframe`). Katalog liefert `ownedCos` (alle Kosmetik in einer Abfrage).
- **Sicherheit (Shelly-Prüfung):** neue Migration `1794900000_wir_sudoku_start.js` (Feld `sudoku_progress.started`, nur additiv). Hook in `wir_spiele.pb.js` setzt die Startzeit selbst (Client-Werte werden ignoriert). `/api/games/sudoku/finish` gibt Coins und Punkte nur bei realistischer Dauer (Leicht 60 s, Mittel 120 s, Schwer 180 s).
- **Offen aus der Prüfung:** `wir_header.pb.js` (CSP/HSTS) ist noch nicht committet; PocketBase-Admin `/_/` ist über Funnel erreichbar.
- **Sicherung:** Tag `vor-spiele-shop2`, Backup `/home/pingu/backups/vor-spiele-shop2-2026-11-13/` (integrity ok).
- **Rücksetz-Weg:** `git checkout vor-spiele-shop2 -- app/games.js app/shop.js app/games.css app/index.html app/sw.js pocketbase/pb_hooks/shop_lib.js pocketbase/pb_hooks/spiele_lib.js pocketbase/pb_hooks/wir_spiele.pb.js`, sw-Version hochzählen, committen, pushen (kein reset/force). Das Feld `started` darf bleiben (stört nicht).

## Pastell-Farbwelt + Wischen 13.11.2026 (Wir `wir-v103`)

- **Neue Farbwelt „Pastell“** (hell: Rosa, Flieder, Pfirsich, weiße Glas-Kacheln mit weichem Glow). Variablen `html[data-theme="pastell"]` in `shared/base.css`, Eintrag in `shared/look.js` (`THEMES`) und Auswahl-Kachel in `app/index.html`. `users.theme` ist Text, kein Schemawechsel. Die alten Farbwelten bleiben unverändert.
- **Zuhause hell:** `app/zuhause-pastell.css` (neu) überschreibt die dunklen Zuhause-Farben nur bei Pastell (Handy und Tablet). Zuhause läuft im Shadow-DOM, deshalb setzt `zuhause.js` die aktuelle Farbwelt als Attribut `data-th` am Host (MutationObserver). Aurora und die anderen Farbwelten sehen aus wie vorher. Bewusst dunkel: Claude-Cockpit (Rahmen pastell), Raumansicht im Tablet, Wecker-Klingeln, Bildschirmschoner. Pakete/System/Claude-Seite lokal ohne Daten, optisch ungeprüft.
- **Wischen:** `app/a1.js` – links/rechts wischen wechselt zwischen Start · Erinnerungen · Zuhause · Spiele · Wir zwei (klickt den Leistenknopf). Nicht in Zuhause, auf Unterseiten, in Eingaben, Zeichenfläche, waagerechten Scrollern oder bei offenem Sheet.
- **Datenbank:** keine Änderung, kein Backup nötig.
- **Sicherung:** Git-Tag `vor-pastell-redesign`.
- **Rücksetz-Weg:** `git checkout vor-pastell-redesign -- app/a1.js app/index.html app/sw.js app/zuhause.js shared/base.css shared/look.js && git rm -q app/zuhause-pastell.css && git commit -m "Zurück vor Pastell" && git push`. Wer Pastell gewählt hatte, fällt automatisch auf Rosé zurück.

## Mockup live: Start, Wir zwei, Zuhause-Handy, Verlauf 13.11.2026 (Wir `wir-v66`)

- **Start:** große Uhr + Datum, „N Tage zusammen“, „Wiedersehen in N Tagen“, Stimmungsbalken mit Knopf „Wie geht es dir?“. Das Herz ist der Sync: kurz tippen = Liebe senden, gedrückt halten = blinkt in beiden Farben, halten beide, „explodiert“ es nach 5 s („You are in sync“). Keine Begrüßung und keine Kommentartexte mehr.
- **„Wie geht es dir?“:** neuer Endpunkt `POST /api/mood/ask` (Rate-Limit 1 pro 5 Min.). Die Aufforderung liegt in `support_requests` mit `kind='mood'` (keine neue Migration). Bei der anderen Person öffnet sich beim Öffnen der App ein Pop-up mit Prozentzahl und Regler; Speichern legt einen `moods`-Eintrag an und schließt die Aufforderung (Hook `moodSaved` in `chat_lib.js`).
- **Zuhause Handy:** Reiter oben Start · Fernbedienung · Kalender · Wecker · Verlauf · Mehr statt Lila-Glas-Leiste; Start mit Uhr, Fakten, Szenen, Licht-Pillen, TV-Karte, Routinen. `app/zuhause-handy.js/.css`.
- **Zuhause-Verlauf:** neuer Reiter (`app/zuhause-verlauf.js`), zeigt wer wann was geändert hat; Wecker-Änderungen werden serverseitig ins Aktivitäts-Log geschrieben (`wir_zuhause.pb.js`).
- **Spiele:** Schach, Tic Tac Toe, Herzstadt, Herzspur, Poker nur ausgeblendet (`HIDDEN_GAMES` in `app/games.js`, Zurückholen: Liste auf `[]`). Solitär zeigt „Lösbar/Nicht mehr lösbar“ und kann zum letzten lösbaren Stand zurück.
- **Konsole:** neu `/zuhause [name]`, `/spiele [name]`; unbekannte Befehle antworten „unbekannt“. Server-Filter `GET /api/console/log?kind=` (home, game, fx, seen, view).
- **Pastell:** Farbverlauf unten, Regler im Pastell-Look.
- **Datenbank:** keine Änderung, kein Schema-Update. Backup: nicht nötig (nur Hooks + App-Dateien).
- **Sicherung:** Git-Tag `vor-mockup-live`.
- **Rücksetz-Weg:** `git checkout vor-mockup-live -- app shared pocketbase/pb_hooks && git rm -q --cached app/zuhause-verlauf.js; git commit -m "Zurück vor Mockup-Live" && git push` (kein reset/force); sw-Version hochzählen.

## Mockup-Abgleich: Kopfleiste, Überschriften, Herz, Spiele, Zuhause-Szenen 13.11.2026 (Wir `wir-v67`)
- **Neu:** `app/match.css` (lädt zuletzt): Titel links, Coins/Chat/Avatar rechts, Überschriften 18px, Herz flächig mit rosa Umriss, Spiele-Karten 2 Spalten, Schicken-Kacheln mit Icon-Badge. `zuhause-handy.css`: Szenen als runde Knöpfe, Reiter mit Beschriftung. Emojis aus Einstellungs-Überschriften, Kommentartext bei „Öffne wenn“ entfernt.
- **Datenbank:** keine Änderung, Backup nicht nötig.
- **Sicherung:** Git-Tag `vor-mockup-abgleich`.
- **Rücksetz-Weg:** `git checkout vor-mockup-abgleich -- app && git rm -q --cached app/match.css; rm app/match.css`, dann `wir-v68` hochzählen und pushen.

## Update-Log (2026-11-13, sw wir-v70)
- Neu: `shared/changelog.js` – nach einem Update zeigt ein Fenster „Was ist neu?“ (Neue Funktionen / Kleine Features / Hotfix). Einträge oben in `ENTRIES`, Nummer = `wir-vNN`. Knopf „Was ist neu?“ in den Einstellungen.
- Datenbank: keine Änderung, kein Backup nötig. Gemerkt wird die Version nur im Browser (`localStorage`).
- Rücksetz-Weg: `git checkout vor-update-log -- app/index.html app/sw.js`, Datei `shared/changelog.js` löschen, Version hochzählen, committen (kein reset/force).

## Draw Pro, Zusammen spielen, Tablet (2026-11-13, sw wir-v71/v72)
Tags zum Zurücksetzen: `vor-draw-pro`, `vor-zusammen-spielen` (beide auf GitHub). Kein DB-Backup gemacht (nur additive Schema-Änderungen; der VPS sichert per Cron, siehe `1794700000_wir_backup_cron.js`).

### Tablet (nur `app/tablet.css`, lädt nach `match.css`)
- Alles nach Fensterbreite (Handy < 768, Tablet 768–1180, groß > 1180), nicht nach Gerät – schmale Split-View-Fenster bekommen das Handy-Layout. Größere Touch-Ziele, Fokus-Rahmen (Tastatur), Hover (Maus/Trackpad), breitere Raster. Seitenleiste, Start-Spalten und Zuhause-Tablet gab es schon (`layout.css`, `a1.css`).
- Zurücksetzen: Zeile `tablet.css` aus `index.html`/`sw.js` nehmen.

### Draw Pro (Zeichnen)
- Neu: `app/brushes.js` (Pinselbibliothek: 33 Pinsel, Stempel-Engine), `app/drawpro.js` + `drawpro.css` (Oberfläche: Bibliothek mit Vorschau, Pinsel-Einstellungen, „Stift & Eingabe“, Auswahl, Symmetrie). `draw.js` bindet sie ein (Mischmodi, Auswahl-Replay, Verlauf/Rechteck/Text, lokaler Modus).
- Ein Strich speichert nur Pinsel-ID `t` + optional Parameter `bp` (Abstand, Streuung, Fluss, Härte, Druck→Größe/Deckkraft, Körnung, Drehung), Druckkurven `cs`/`co`, Neigung `tl`, Symmetrie `mir`. Neue Strich-Arten: `g` Verlauf, `r` Rechteck, `tx` Text, `x` Auswahl verschieben/kopieren (auch Ebene duplizieren/zusammenführen). Alte Striche sehen unverändert aus.
- Ebenen: Mischmodus (Normal, Multiplizieren, Bildschirm, Überlagern, Addieren, Farbe), Sperre, Alpha-Sperre, Schnittmaske. Server (`zeichnen_lib.js`) prüft alles (Pinsel-ID nur `[a-z0-9_]`, Parameter-Grenzen, Quell-Ebene, gesperrte Ebene = 423).
- „Allein zeichnen“: `drawings.solo` (Migration `1795000000_wir_draw_pro.js`); solo-Bilder sieht nur der Autor, bis er sie per „An Schatz schicken“ freigibt. Lese-Regeln von `drawings`/`drawing_strokes` wurden dafür enger.
- Eingabe: Pointer Events (Stift/Finger/Maus), Stift-Druck + Neigung, Geschwindigkeit als Ersatz-Druck für Finger/Maus, „Nur Stift zeichnet“ (Finger schieben/zoomen), Handballen-Schutz 1,5 s, Zeitraffer, Export PNG/PNG transparent/JPEG.
- Nicht dabei: Zauberstab nur als Außenkontur ohne Löcher, kein Wischfinger (Smudge), keine echte Farbmischung bei Öl, Leinwand fest 1200×1600, eigene Pinsel nur lokal pro Gerät (`localStorage`).
- Zurücksetzen: `git checkout vor-draw-pro -- app/draw.js app/index.html app/sw.js pocketbase/pb_hooks/zeichnen_lib.js pocketbase/pb_hooks/wir_zeichnen.pb.js`, `brushes.js`/`drawpro.*` löschen, sw-Version hochzählen. Die Spalte `solo` bleibt (schadet nicht); Regeln bei Bedarf zurück auf `@request.auth.id != ""`.

### Zusammen spielen (Spiele → „Zusammen spielen“)
- Dateien: `app/party.js` + `party.css`, `pocketbase/pb_hooks/wir_party.pb.js` + `party_lib.js`, Migration `1795100000_wir_party.js` (Collections `party_games`, `party_steps`; Lesen nur Beteiligte, Schreiben nur über Routen).
- Modi (Annahmen, mit Daniel zu bestätigen): Normal (Text → Zeichnung → Text …), Complement (Thema → linke Hälfte → rechte Hälfte ergänzen), Story (wie Normal, mit allen bisherigen Panels sichtbar, Comic-Streifen), Animation (Bilder mit Onion-Skin, Wiedergabe + APNG), Knock Off (Original kurz sehen, aus dem Gedächtnis nachzeichnen).
- Ablauf: beide ziehen gleichzeitig an je einer Kette; Kette c wird in Runde r von Person (c + r) % 2 bearbeitet. Server prüft Mitspielende, Reihenfolge, ein Zug pro Runde, Zugart (Text/Bild, ≤ 1 MB), Zeitlimit (+30 s), Pause. Cron `wir_party_tick` (jede Minute) füllt abgelaufene Züge mit „übersprungen“, `wir_party_cleanup` löscht nach 30/21 Tagen.
- Coins: 15 pro fertiger Partie und Person, höchstens 3 pro Tag (`reason 'party'`). Push „Du bist dran“ (Art `party`, Ziel `s-party`, Dienst `push/index.js`).
- Bilder liegen als geschützte Dateien (≈ 600×800 WebP/PNG). Lokaler Zeichenmodus: `WIR_DRAW.openLocal(...)`.
- Zurücksetzen: `git checkout vor-zusammen-spielen -- app/draw.js app/index.html app/sw.js push/index.js`, die neuen Dateien löschen. Collections bleiben leer liegen.

## Draw Pro, Zusammen spielen, Puzzle (2026-11-13, sw wir-v73)
- **Draw Pro:** `app/brushes.js` (33 Pinsel als Datensätze), `app/drawpro.js/.css` (Bibliothek, Einstellungen, Auswahl), Änderungen in `draw.js`. Server: `zeichnen_lib.js` (neue Stricharten g/r/tx/x, Pinsel-Parameter bp, Druckkurven cs/co, Spiegelung mir, Ebenen-Optionen). Migration `1795000000_wir_draw_pro.js`: `drawings.solo` („Allein zeichnen“, nur Autor sieht es, Lese-Regeln enger).
- **Zusammen spielen:** Migration `1795100000_wir_party.js` (party_games, party_steps), Hooks `wir_party.pb.js` + `party_lib.js` (Routen /api/party/new|step|fav|pause|delete, Cron Tick/Cleanup), UI `party.js/.css`. Coins 15 pro Partie, max. 3/Tag. Push-Art `party` → `push/index.js`.
- **Puzzle:** Migration `1795200000_wir_puzzle.js` (puzzles), Hooks `wir_puzzle.pb.js` + `puzzle_lib.js` (new|move|hint|delete), UI `puzzle.js/.css`. Server prüft Einrasten, Teil-Besitz (Aufgeteilt), Zeit; Tipp −5 Coins.
- **Rücksetz-Weg:** Tags `vor-draw-pro`, `vor-zusammen-spielen`: `git checkout <tag> -- app pocketbase/pb_hooks shared push`, neue Dateien (brushes/drawpro/party/puzzle, drei Migrationen) entfernen, sw hochzählen. Migrationen sind additiv; neue Collections/Feld können bleiben.
- **Offen/ungeprüft:** Apple Pencil/iPad nicht getestet; Zauberstab nur grob, kein Wischfinger, Leinwand fest 1200×1600; Puzzle: kein Live-Halten in Partnerfarbe, kein „Parallel“, Teileanzahl nur über Stufen; Oberfläche von Zusammen spielen/Puzzle nicht im Browser durchgeklickt (nur Server per API getestet).

## Zuhause Tablet: Reiter klickbar (2026-11-16, sw wir-v75)
- **Fehler:** Im Tablet-Layout (`zuhause-tab`) war die Home-Seite 800×600 groß und lag über Kopf und Reiter-Leiste. Klicks auf Reiter, Suche, Glocke, Avatar kamen nie an, nur Lampen/Raum (innerhalb der Seite) gingen.
- **Fix:** `zuhause-tab.css` (Ende): `z-index:6` für `.nav` und Kopf-Elemente. `zuhause-tab.js`: Deko-Pflanze schon ab 8 Reitern ausgeblendet (verdeckte „Verlauf/Einstellungen“).
- Keine Datenbank-Änderung, keine Sicherung nötig.
- **Rücksetz-Weg:** `git checkout vor-tablet-reiter -- app/zuhause-tab.css app/zuhause-tab.js app/sw.js`

## Foto-Swipen in Erinnerungen (16.11.2026, wir-v76)
**Neu:** In Erinnerungen oben Umschalter „Galerie | 💗 Swipen“. Zufällige Fotos, rechts wischen (oder ♥) = Like, links (oder ✕) = weiter. Wenn alle durch sind, wird neu gemischt. Zwei Herzen in den Herzfarben zeigen, wie oft jede Person das Foto geliked hat.
**Datenbank:** neue Collection `photo_likes` (photo, user, count; Migration `1795300000_wir_swipe.js`, nur additiv). Schreiben nur über `POST /api/wir/photo-like` (`wir_swipe.pb.js`, zählt serverseitig +1).
**Sicherung:** laut Workflow vor dem Deploy (Tag `vor-swipe` ist gesetzt).
**Rücksetz-Weg:** `git checkout vor-swipe -- app pocketbase/pb_hooks pocketbase/pb_migrations`, dann committen (kein reset/force). Collection `photo_likes` bleibt harmlos liegen.

## Wisch-Reiterwechsel entfernt (16.11.2026, wir-v77)
Das Wischen links/rechts zwischen den Hauptreitern (a1.js) ist raus, weil es das Foto-Swipen störte. Rücksetz-Weg: `git checkout vor-swipe -- app/a1.js`.

## „For you my love": Blumen-Überraschung (17.11.2026, wir-v80, Terminal-Look, realistische Lilien v82, Schmetterlinge + Brief-Symbol v83)
**Neu:** `app/blume.js` + `app/blume.css` (ersetzen `brief.js/css`). Beim App-Start (einmal pro Gerät) und jederzeit unter *Wir zwei → For you my love*: Strichfigur mit Rosenstrauß → Tipp auf die Blume → geblurtes Mac-Terminal (Ausgabe steuert den Strauß live, Zeilen steuern Stängel/Blüten/Feuerwerk), Strauß pinker Lilien, Raketen- und Herz-Feuerwerk, Bokeh, Lichtstrahlen → Brief fährt von oben, Text tippt sich (Schreibmaschine) → Brief-Symbol oben rechts packt ein.
**Test-Stand:** nur für Daniel (`FUER = /daniel/i`). Brieftext: Konstante `LETTER` in `blume.js`. Für Ida: `FUER` auf `/ida/i`, `ID` ändern, `LETTER` setzen, `wir-vNN` hochzählen.
**Datenbank:** keine Änderung („gesehen" nur im Gerät: `localStorage` `wir-<ID>-<userId>`).
**Rücksetz-Weg:** `git checkout vor-blume -- app/index.html app/sw.js` (blume.js/css können liegen bleiben).
**v83:** weniger Effekte (kein Bokeh/Glow/Blur-Nebel, wenig Feuerwerk), Terminal lesbar, Strauß größer. Ende: zwei Schmetterlinge landen oben auf der Blume und küssen sich, kleines „us" + Herz; 1 s nach Ende klappt ein Brief-Symbol auf (unten rechts). Tippen öffnet den Brief über den ganzen Bildschirm (Text tippt sich beim ersten Öffnen), Pfeil oben rechts klappt ihn wieder ein. Das „us" steht in `butter()` in `blume.js`.
**v84:** Hintergrund = schnell durchlaufender, zufälliger Code (8 Snippets in `SNIPS`, `blume.js`) in VS-Code-Dark+-Farben, Blur dauerhaft per `text-shadow` (kein Flackern mehr). Blume/Feuerwerk laufen per Zeitplan (`schedule()`), nicht mehr nach den Code-Zeilen. Schmetterlinge (weiß + orange) fliegen ein, umkreisen sich 3×, landen und „küssen" sich; „us" größer.
**v85 (für Ida freigegeben):** Auto-Start beim App-Öffnen jetzt für Ida (= wer nicht Daniel ist), einmal pro Gerät; Kategorie „For you my love" unter Wir zwei sehen beide und können sie neu abspielen. Brief ist raus (`MIT_BRIEF = false` in `blume.js`; Text `LETTER` + `true` bringt Symbol und Vollbild-Brief zurück). Rücksetz-Weg: `git checkout vor-ida -- app/blume.js app/sw.js` (zeigt es wieder nur Daniel).

## Lernen: AP2-Lernmappen nur für Daniel (17.11.2026, wir-v86)
**Neu:** Kachel „Lernen“ auf Start (nur Daniel, kein neuer Reiter in der unteren Leiste) öffnet `s-lernen` mit Heute (Countdown bis 25.11.2026, Aufgaben, fällige Karten, Fortschrittsringe), To-dos (Plan + eigene, „Los“ springt zum Ziel), Stoff (Suche, Priorität MUSS/SOLL/KANN, „Gelesen“), Karten (Leitner: Box 1 sofort, Box 2 nach 1 Tag, Box 3 nach 3 Tagen; falsch = Box 1 und nach ca. 5 Karten nochmal), Rechnen (Generatoren, Toleranz 2 %), Probe (Timer, falsche Karten → Box 1), Dateien (Offline-Mappen, Prüfungsstruktur/Lernmethoden, eigene Uploads). Nach dem 25.11. zeigt „Heute“ „Geschafft“.
**Dateien:** `app/lernen.js`, `app/lernen.css`, Inhalte in `app/lernen/` (`lernen-data.js` = Kapitel, Karten, Plan, Texte; `lernen-gens.js` = Rechengeneratoren; `files/*.html` = die vier Offline-Mappen). Die Excel-Listen sind absichtlich NICHT im Repo (Daniel lädt sie bei Bedarf unter „Dateien“ hoch).
**Plan/Karten ändern:** `lernen-data.js` ist aus `ap2-lernen/json` erzeugt (`window.LERN_DATA = { areas:{netz,elek,wiso:{sections,cards,gens}}, plan:{examDate,tasks}, docs }`). Direkt bearbeiten: Plan = `plan.tasks` (Felder id, date, title, area, action stoff|karten|rechnen|probe|notiz|pruefung, target), Karten = `areas.<bereich>.cards` (`{id,s,q,a}`). Karten-ID = Bereich + „:“ + Hash der Frage; ändert man den Fragetext, ändert sich die ID (Fortschritt dieser Karte startet neu), also nur die Antwort ändern, wenn der Fortschritt bleiben soll. Neue Plan-Aufgaben werden beim nächsten Öffnen automatisch in `lern_todos` angelegt. Danach `wir-vNN` in `sw.js` hochzählen.
**Datenbank (nur additiv, `1795400000_wir_lernen.js`):** `lern_karten`, `lern_todos`, `lern_gens`, `lern_proben`, `lern_stoff`, `lern_dateien` (Datei geschützt, Token nötig). Alle API-Regeln (List/View/Create/Update/Delete) nur für Daniel und nur eigene Datensätze; Daniels ID wird beim Anlegen gesucht (Log „[lernen] Daniel-Treffer: 1“), sonst gilt „E-Mail beginnt mit daniel“. Getestet: Ida und Anonym bekommen leere Listen, 404/400 beim Zugriff und keine Dateien.
**Offline:** Inhalte stehen im Service-Worker-Cache, Fortschritt wird lokal gespeichert und später nach PocketBase geschrieben (letzter Stand gewinnt). Hochladen braucht Netz.
**Ausblenden:** Einstellungen → „Lernen anzeigen“ (nur für Daniel sichtbar, gilt pro Gerät).
**Sicherung:** `/home/pingu/backups/vor-lernen-<Datum>/` (Tag `vor-lernen`).
**Rücksetz-Weg:** `git checkout vor-lernen -- app pocketbase/pb_migrations` (+ `git rm -r app/lernen app/lernen.js app/lernen.css`), committen, pushen (kein reset/force). Collections entfernen: im Admin (/_/) die sechs `lern_*` löschen, oder DB-Stand aus dem Backup zurückspielen (Dienst `pocketbase` stoppen, `data.db` kopieren, starten).

### Lernen v87 (17.11.2026): Profilwahl, Handy-Tabellen, Flow
- Kachel „Lernen“ sehen jetzt beide; Tipp öffnet „Wer lernt?“ (Daniel / Ida). Ida: Platzhalter „kommt bald“; Daniels Bereich ist für sie gesperrt (UI und API-Regeln). Wenn Ida Inhalte bekommt: in `lernen.js` `pickWho('ida')` ausbauen, Collections/Regeln erweitern.
- Stoff-Tabellen werden unter 700 px Breite als Karten dargestellt (Spaltenname als Beschriftung), ab Tablet bleibt die scrollbare Tabelle.
- Neu `app/flow.css` + `app/flow.js`: stärkerer Blur/Deckkraft der unteren Leiste, weiche Seitenübergänge, versetztes Einblenden, federnder Druck, Tipp-Welle (aus bei „Bewegung reduzieren“).
- Keine Datenbank-Änderung. **Rücksetz-Weg:** `git checkout ab53ad4 -- app/index.html app/sw.js app/lernen.js app/lernen.css` und `git rm app/flow.css app/flow.js`.

### Konsole /b: Benachrichtigungs-Log (17.11.2026, wir-v88)
Der Dienst `wir-push` schreibt jede verschickte Push-Nachricht in die neue Collection `push_log` (Migration `1795500000_wir_push_log.js`, nur additiv, API gesperrt). Lesen über `/api/console/push` (`pb_hooks/wir_pushlog.pb.js`, Cron löscht nach 90 Tagen). Befehl `/b` in der Konsole. Frühere Nachrichten sind nicht nachträglich sichtbar.
**Sicherung:** `/home/pingu/backups/vor-lernen-<Datum>` (heute) bzw. Tag `vor-benachrichtigungslog`. **Rücksetz-Weg:** `git checkout vor-benachrichtigungslog -- push shared/activity.js app/sw.js`, `git rm pocketbase/pb_hooks/wir_pushlog.pb.js`, committen; Collection `push_log` im Admin löschen (optional).

## Englisch-Vokabeln bei Ida (18.11.2026, wir-v89)
**Neu:** Lernen → „Ida“ hat jetzt den Reiter **Englisch**: *Übersicht* (alle 88 Wörter nach Buchseite gruppiert, Suche, Filter, Tipp auf ein Wort zeigt die englische Erklärung und die drei Knöpfe) und *Karteikarten* (Auswahl: alle außer „gut“ / neu + nicht / alle, Richtung EN→DE oder DE→EN, Teil; Karte tippen → Antwort → **Kann ich nicht / Kann ich / Kann ich gut**; „nicht“ kommt in der Runde nach 5 Karten nochmal). Wörter: Focus on Success PLUS, Unit 7 Multiculturalism (Buch S. 91–92, Wortliste S. 264–266; S. 266 im Foto nach 5 Einträgen abgeschnitten).
**Dateien:** `app/englisch.js` (Logik, wird von `lernen.js` für Ida eingehängt), `app/lernen/englisch-data.js` (Wörter, Format `[Englisch, Erklärung, Deutsch, Teil]` – hier ergänzen), CSS am Ende von `app/lernen.css`, `sw.js` (v89).
**Datenbank (nur additiv, `1795600000_wir_lern_vokabeln.js`):** `lern_vokabeln` (user, wordId, level 0/1/2). Regeln: jeder Angemeldete, aber nur eigene Zeilen. Stand liegt auch lokal (`lernen-en-v1-<userId>`) und wird bei Netz geschrieben.
**Sicherung:** vor dem Deploy auf dem VPS `/home/pingu/backups/vor-englisch-<Datum>/` anlegen (Tag `vor-englisch` lokal gesetzt).
**Rücksetz-Weg:** `git checkout vor-englisch -- app/index.html app/sw.js app/lernen.js app/lernen.css`, `git rm app/englisch.js app/lernen/englisch-data.js`, committen, pushen (kein reset/force). Collection bei Bedarf im Admin löschen.
**v90:** Lautschrift entfernt (nur noch Wörter), alle Einträge geprüft: Kürzel n/v/adj/<> ausgeschrieben, pl/AE aus den Wörtern genommen, „aufrechterhalten“ korrigiert. Rücksetz-Weg: `git checkout c060ec5 -- app/englisch.js app/lernen/englisch-data.js app/sw.js`.

### v91 (18.11.2026): Lautschrift zurück, Leiste, „Ich liebe dich“-Pop-up
- Englisch: Lautschrift wieder drin (Format `[Englisch, Lautschrift, Erklärung, Deutsch, Teil]`), Kürzel/Korrekturen aus v90 bleiben.
- Untere Leiste: `#s-lernen` (lernen.css) und `.pz-page.page` (puzzle.css) hatten ein eigenes `padding-bottom` ohne `--nav-h` → Inhalt verschwand hinter der Leiste. Jetzt `calc(var(--nav-h) + …)` wie bei `.page`.
- Neu `app/liebe.js`: Pop-up für Ida beim nächsten Start („Ich liebe dich s ooo… “ läuft endlos, nach 2 s der zweite Satz), einmal pro Gerät bis ✕ (`localStorage` `wir-liebe-1-<userId>`), wartet auf die Blumen-Überraschung. Nochmal zeigen: `ID` in liebe.js ändern.
- Keine Datenbank-Änderung. **Rücksetz-Weg:** `git checkout fb5e4f8 -- app/index.html app/sw.js app/lernen.css app/puzzle.css app/englisch.js app/lernen/englisch-data.js`, `git rm app/liebe.js`.

### v92 (19.11.2026): Englisch-Karteikarten neu
- Karteikarten wie echte Karteikarten: oben drei Ordner-Reiter **Kann ich nicht / Kann ich / Kann ich gut** (Tipp wechselt den Stand, die Karte dreht sich dabei nicht), Karte dreht sich beim Tippen (vorne Englisch + Lautschrift, hinten Deutsch + Erklärung), Wörter mittig.
- Zwei Modi: **Lernen** (blättern mit ‹ ›, Reiter setzt den Stand) und **Abfrage** (Auswahl, erst umdrehen, dann Reiter → nächste Karte; „nicht“ kommt nach 5 Karten wieder).
- ⚙︎ öffnet Einstellungen: Schrift (Handschrift, Schulheft, Zart, Verspielt, Klar – Google Fonts bei Bedarf), Richtung, Teil. Gespeichert pro Gerät (`localStorage` `wir-en-karten`).
- Hintergrund: 6 Zeichnungen aus Daniels Vorlagen (potrace), zufällig je Karte, 9 % Deckkraft, Farbe folgt der Farbwelt: `app/lernen/englisch-doodles.js` (nachgeladen, im SW-Cache).
- Keine Datenbank-Änderung. **Rücksetz-Weg:** `git checkout f918cc7 -- app/englisch.js app/lernen.css app/sw.js`, `git rm app/lernen/englisch-doodles.js`.

- **v93:** Schieberegler „Bilder“ oben neben ⚙︎ schaltet die Zeichnungen auf den Karten an/aus (pro Gerät, `wir-en-karten.pics`). Rücksetz-Weg: `git checkout 68fe150 -- app/englisch.js app/lernen.css app/sw.js`.

### v94 (19.11.2026): Englisch schlanker, Vokabelstände
- Alle Wörter liegen jetzt in **„Vokabelstand 1“** statt nach Buchseiten (5. Feld in `englisch-data.js`). Neuer Stand = Zeilen mit `'Vokabelstand 2'` anhängen, erscheint automatisch (Auswahl oben).
- Kopf neu: „Englisch / Vokabelstand 1“, schmaler Fortschritt, „x von y gekonnt“. Rechts ✓ = **abhaken** nach der Prüfung (zweiter Tipp bestätigt), erledigt → grüner Haken, Tipp öffnet wieder. Gespeichert in `lern_vokabeln` als `wordId 'stand:<Name>'`, `level 1` = erledigt (keine Schema-Änderung).
- Karteikarten: Modus Abfrage entfernt, alle Hilfstexte raus, oben nur „Bilder“-Regler + ⚙︎ (Schrift, Vorderseite), mehr Abstand zur Umdrehen-Leiste, Kartenkopf zeigt Seite + „n / 88“.
- Übersicht: Suche + kleine Filter-Chips, ruhigere Zeilen. Obere Reiterleiste in Lernen kleiner, bei Ida nicht mehr klebend (`.ln-nav.solo`).
- **Rücksetz-Weg:** `git checkout b7cb3d6 -- app/englisch.js app/lernen.css app/lernen.js app/sw.js app/lernen/englisch-data.js`.

### v95 (19.11.2026): Karteikarten bewerten + Auswahl über Reiter
- Unten drei Knöpfe **Sehr gut · Okay · Schlecht** (setzen den Stand, springen automatisch zur nächsten Karte); ‹ › und „Umdrehen“ entfernt – umdrehen nur per Tipp auf die Karte.
- Die drei Reiter oben wählen, **welche** Karten drankommen (mehrfach wählbar, mindestens einer bleibt an; „Schlecht“ enthält auch noch nicht bewertete Wörter). Runde gemischt; am Ende „Runde geschafft · Nochmal“. Auswahl pro Gerät gespeichert (`wir-en-karten.sel`).
- Namen überall: Schlecht (0) / Okay (1) / Sehr gut (2). **Rücksetz-Weg:** `git checkout eefcbb4 -- app/englisch.js app/lernen.css app/sw.js`.

- **v96:** Okay = gelb (`--en-y`), Schlecht = rot (`--en-r`), fest in jeder Farbwelt (Reiter, Knöpfe, Punkte, Balken); Sehr gut bleibt `--ok`. Rücksetz-Weg: `git checkout ff4bbf1 -- app/lernen.css app/sw.js`.

- **v97:** Fortschrittsbalken oben dick wie in der Fahrschul-App: ein Balken, füllt sich anteilig grün (Sehr gut) · gelb (Okay) · rot (Schlecht), grau = noch nicht bewertet. Rücksetz-Weg: `git checkout 295d45d -- app/lernen.css app/sw.js`.

- **v98:** Pastellfarben für Reiter, Knöpfe, Punkte und Balken: Sehr gut `--en-g` #9fdcb0 (mint), Okay `--en-y` #f9dc8a (butter), Schlecht `--en-r` #f6a39b (koralle), Schrift darauf `--en-on`. Rücksetz-Weg: `git checkout a1ca592 -- app/lernen.css app/sw.js`.

- **v99:** ⚙︎ → „Farben“: für Sehr gut / Okay / Schlecht je ein Farbwähler (iOS-Farbrad), wirkt sofort auf Reiter, Knöpfe, Punkte und Balken; Schrift darauf automatisch hell/dunkel. „Standardfarben“ setzt zurück. Pro Gerät (`wir-en-karten.colors`). Rücksetz-Weg: `git checkout 9499945 -- app/englisch.js app/lernen.css app/sw.js`.

- **v100:** Einstellungs-Blatt deckend (Farbwelt-Hintergrund statt Glas), über allem (z-index 1000), max. 88 % Höhe und scrollbar. Rücksetz-Weg: `git checkout cf23f45 -- app/englisch.js app/lernen.css app/sw.js`.

## Zuhause: Szene „Gaming“ + Routinen für Anwesenheit/TV (18.11.2026, nur Konfiguration)
- Neu in `home/config.jsonc`: Szenen **Kaminfeuer** (`script.kaminfeuer`) und **Kerze** (`script.kerze`, eingebaute Hue-Effekte auf dem Bett-Streifen), Szene **Gaming** (`script.gaming` in HA: alle Lampen, Bett-Streifen mit Farbverlauf über den Philips-Cluster 0xFC03) und drei **Routinen** (Schalter aktiv/inaktiv): `automation.anwesenheit_daniel_kommt_gemutlich`, `automation.anwesenheit_daniel_geht_alle_lichter_aus`, `automation.fernseher_selbststart_wieder_ausschalten`.
- Skript und Automationen liegen in Home Assistant (nicht im Repo). Keine App- oder Datenbankänderung, daher kein neues `wir-vNN` und kein DB-Backup nötig; `wir-home` startet nach dem Auto-Deploy neu.
- Gemütlich: In HA startet die Automation `automation.gemutlich_kaminfeuer_am_bett` nach `script.wir_gemuetlich` (4 s später) den Kaminfeuer-Effekt am Bett. `ha/packages/wir.yaml` bleibt dafür unverändert.
- Lichtwecker (18.11.2026): `automation.lichtwecker_sanft_in_gemutlich_statt_sonnenaufgang` stoppt `script.wir_sonnenaufgang` sofort und startet `script.aufwachen_gemuetlich` (Überblendung über den Vorlauf in Gemütlich, App-Test 60 s). Die alte UI-Automation `automation.aufwachen` (05:00, voll hell) ist deaktiviert. Filmabend: `automation.filmabend_alles_rot_bett_rotes_kaminfeuer`. Zurück: diese Automationen in HA deaktivieren bzw. `automation.aufwachen` wieder aktivieren.
- Rücksetzen: `git checkout e71140b -- home/config.jsonc` (Stand davor; Tag ließ sich nicht pushen), committen, pushen.

## Lernen: AP2-Prüfungsaufgaben, 6-Tage-Plan, Karten im Look von Idas Bereich (19.11.2026, v101)
- Neu in **Lernen (nur Daniel)**: Reiter **Aufgaben** mit 579 Prüfungsaufgaben aus allen AP2-Prüfungen (Elektro 152, Netz 187, WiSo 240), nach Themen sortiert, Zahl am Thema = in wie vielen Prüfungen es vorkam. Lösung aufklappbar, Aufgabe wird beim Aufklappen als „gesehen“ markiert; „Nur offene“-Filter. Daten in `app/lernen/lernen-pruef.js` (wird erst beim ersten Öffnen geladen).
- **Plan** ist jetzt nach Tagen (Do 19.11. – Di 24.11., Prüfung Mi 25.11.) in aufklappbaren Tagen; „Los“ springt direkt zum Thema. Alte Plan-Einträge (`planId` ohne neuen Plan) werden ausgeblendet; `app/lernen/files/plan.html` entfällt.
- **Karten** wie bei Ida: Reiter Sehr gut / Okay / Schlecht, Umdrehen per Tipp, drei Bewertungsknöpfe (Schlecht → Box 1, Okay → Box 2, Sehr gut → Box 3). Heute-Seite zeigt Fortschritt je Bereich.
- Datenbank: **keine Schemaänderung**. „Gesehen“ wird als Karte `pq:<id>` in `lern_karten` gespeichert. Kein DB-Backup nötig.
- Hinweis: einzelne Aufgaben stammen aus gescannten PDFs (Texterkennung), GA2 S26 teils rekonstruiert (im Text markiert).
- **Rücksetz-Weg:** `git checkout vor-lernen-pruef -- app/lernen.js app/lernen.css app/sw.js app/lernen/lernen-data.js app/lernen/files/plan.html` (und `app/lernen/lernen-pruef.js` löschen), committen, pushen.

## Lernen: Original-Prüfungsblätter mit Stift/Text, neuer Plan (19.11.2026, v102)
- Neuer Reiter **Prüfungen** (Lernen, nur Daniel): die echten AP2-PDFs je Bereich (GA2 Elektro, GA1 Netz, WiSo) und Prüfung, Reiter Aufgaben · Belegsatz · Antwortbogen · Lösung (Lösung erst nach zweitem Tippen). Beschriften: Stift, Marker, Text, Radierer, Rückgängig, Seite leeren, Zoom, „Nur Stift“ (Finger scrollt, Stift zeichnet), Timer (90/60 min), Nebeneinander (Aufgaben | Belegsatz) ab 900 px Breite. Viewer = `app/lernen/lernen-klausur.js` (wird beim Öffnen geladen), pdf.js lokal in `app/lernen/vendor/` (Apache-2.0).
- **PDFs liegen nicht im Repo** (öffentlich, IHK-Material): Daniel lädt sie im Reiter „Prüfungen → PDFs hochladen“ hoch (Mehrfachauswahl). Sie landen privat in `lern_dateien` (geschützte Dateien). Einsortiert wird per Dateiname (`GA1|GA2|WiSo`, `APS25`/`APW2425`, „Belegsatz“, „Loesungsbogen“, „Loesungen“).
- Datenbank: **neue Collection `lern_notizen`** (additiv, Migration `1795700000_wir_lern_notizen.js`): je Datei ein Datensatz (`user`, `fileId`, `data` JSON). Nur Daniel, nur eigene. Schlägt die Migration fehl, läuft PocketBase trotzdem weiter und Notizen bleiben lokal (localStorage `ln-ann:<fileId>`). PDFs werden zusätzlich im Browser-Cache `wir-klausur` für offline gehalten.
- Plan (Do 19.11. – Di 24.11.): pro Tag erst Wissen (Stoff, Rechentrainer, Karten), dann eine oder zwei Original-Prüfungen. „Los“ öffnet die Prüfung direkt. In „Aufgaben“ gibt es je Aufgabe „Im Original ansehen“.
- Sicherung: DB-Backup vorher nur per SSH auf dem VPS möglich (`sqlite3 … ".backup …"`), nicht aus der Claude-Sitzung.
- **Rücksetz-Weg:** `git checkout vor-lernen-klausur -- app/lernen.js app/lernen.css app/sw.js app/lernen/lernen-data.js`, `app/lernen/lernen-klausur.js` und `app/lernen/vendor/` löschen, committen, pushen. Die Collection `lern_notizen` kann bleiben (schadet nicht).
## Einkaufsliste ↔ Home Assistant (Sprachassistent) (19.11.2026, wir-v103)
- **Was:** Die Wir-Liste „🛒 Einkauf“ und die HA-To-do-Liste `todo.einkaufsliste` gleichen sich in beide Richtungen ab – Daniel kann per Sprachassistent Sachen draufsetzen, abfragen und abhaken. Andere Wir-Listen (z. B. Drogerie) bleiben unberührt.
- **Wer macht es:** `wir-home` (`home/einkauf.js`) über die vorhandene HA-Verbindung (kein neues Token): alle 60 s und ~1,5 s nach jeder Änderung von `todo.einkaufsliste` (Zustand = Anzahl offen). HA-Seite per `todo.get_items` (mit Antwort), `add_item`, `update_item`, `remove_item`.
- **Regeln:**
  - Neu in HA (offen) → in „Einkauf“: gleichnamigen Eintrag (ohne Groß/Klein/Akzente) verknüpfen, erledigten wieder öffnen; sonst neu mit Emoji/Kategorie aus dem App-Katalog (`app/lib/grocery-catalog.js`, gemeinsam mit der App) bzw. `grocery_custom`, sonst „Sonstiges“. Katalog-Schreibweise gewinnt („brot“ → „Brot“, auch in HA). Autor = `einkauf.autor` (Daniel) → der Push an Ida aus `grocery_lib.js` läuft normal.
  - Neu in Wir (offen) → in HA anlegen. Abhaken (`done` ↔ `completed`) und Löschen (nur verknüpfte) in beide Richtungen. Angabe (`spec`) ↔ `description` nur, wenn die HA-Liste Beschreibungen kann – die jetzige lokale Liste kann es nicht (`supported_features` 15), dann bleibt die Angabe nur in Wir.
  - Ändern sich beide Seiten zwischen zwei Abgleichen, gewinnt PocketBase (je Feld).
  - Zuordnung über das neue Feld `grocery_entries.ha_uid` (Migration `1795800000_wir_einkauf_ha.js`, nur additiv; setzt nur wir-home – Werte aus der App ignoriert der Hook in `wir_einkauf.pb.js`). Der zuletzt abgeglichene Stand je Paar liegt in `home_state` unter `_einkauf` (statt einer Datei: der Dienst läuft mit `ProtectHome=read-only`).
  - Robust: HA getrennt/Fehler → nichts passiert, nächster Lauf holt nach; Fehler nur ins Log (gleiche Meldung einmal). Fehlen in HA auf einmal ≥ 2 und mehr als die Hälfte der verknüpften Einträge (Liste geleert/neu angelegt), löscht Wir nichts, sondern löst die Verknüpfungen und überträgt offene neu.
- **Einstellungen:** `home/config.jsonc` → `"einkauf": { "an": true, "entity": "todo.einkaufsliste", "liste": "Einkauf", "autor": "<PocketBase-ID oder Name>" }`. `"an": false` schaltet ab.
- **Log:** `journalctl -u wir-home -n 50 --no-pager | grep Einkauf` („HA → Wir neu „Brot““, „Wir → HA {"status":"completed"}“ …).
- **Lokal testen:** Testmodus simuliert die To-do-Liste (startet mit „Milch“). Nur im Testmodus: `curl localhost:8095/sim/einkauf` (lesen), `curl -X POST localhost:8095/sim/einkauf -d '{"service":"add_item","data":{"item":"Brot"}}'` (auch `update_item` mit `status`/`rename`, `remove_item`).
- **Sicherung:** Tag `vor-einkauf-ha`, Backup `/home/pingu/backups/vor-einkauf-ha-2026-11-19/`.
- **Rücksetz-Weg (nur Abgleich aus):** in `home/config.jsonc` `"an": false`, commit, push (wir-home lädt neu).
- **Rücksetz-Weg (Code):** `git checkout vor-einkauf-ha -- home/index.js home/ha.js home/sim.js home/config.jsonc app/grocery.js app/index.html pocketbase/pb_hooks/wir_einkauf.pb.js && git rm -q home/einkauf.js app/lib/grocery-catalog.js`, `CACHE` in `app/sw.js` hochzählen, commit, push (kein reset/force). Feld `ha_uid` und `home_state` `_einkauf` dürfen bleiben (stören nicht). Die Einträge in HA bleiben ebenfalls stehen.

## Politik für Ida (Lernen → Ida → Reiter „Politik“, 20.11.2026)
- **Neu:** Zweiter Reiter in Idas Lernbereich: Lernplan bis zur Kurzarbeit am Mi 25.11.2026 (Aufgaben abhaken), Übersichten je Thema, 65 Karteikarten (Sehr gut/Okay/Schlecht). Themen: Grundwissen, Rechtsstaat und Demokratie, Gewaltenteilung, Grundgesetz (Art. 1, 20, 79 (3)), Grundrechte im Konflikt (Art. 1–5, 8, 14), Karikaturanalyse.
- **Dateien:** `app/politik.js` (Oberfläche), `app/lernen/politik-data.js` (Inhalt, Plan, Karten), Einbindung in `app/lernen.js` (`showIda`), `app/index.html`, `app/sw.js` (wir-v104), Styles am Ende von `app/lernen.css`. In `app/englisch.js` ignoriert der Abgleich jetzt fremde Zeilen.
- **Inhalte pflegen:** Nur `politik-data.js` ändern. Neue Karten immer hinten an die Liste des Themas anhängen (die Karten-ID ist Thema + Position, Umsortieren würde den Lernstand vermischen). Fakten (Amtsinhaber) mit „Stand der Fakten“ oben in der Datei prüfen.
- **Datenbank:** Kein neues Schema. Nutzt `lern_vokabeln` (nur eigene Zeilen): Karte `wordId = pol:<id>`, level 0–2; Plan-Aufgabe `wordId = pplan:<id>`, level 1 = erledigt.
- **Sicherung:** Tag `vor-politik`. Kein DB-Backup nötig (keine Schemaänderung, nur neue Zeilen in einer bestehenden Collection).
- **Rücksetz-Weg:** `git checkout vor-politik -- app/lernen.js app/englisch.js app/index.html app/sw.js app/lernen.css && git rm -q app/politik.js app/lernen/politik-data.js`, dann `wir-vNN` in `app/sw.js` hochzählen, committen, pushen. Gespeicherte `pol:`/`pplan:`-Zeilen bleiben harmlos in der Datenbank.

## Seitenmenü statt unterer Leiste (20.11.2026, wir-v105)
Neu: Die untere 5-Reiter-Leiste ist weg. Am linken Rand sitzt ein kleiner Pfeil; Tippen klappt ein Menü von links aus (Start, Erinnerungen, Zuhause, Spiele, Wir zwei). Schließt per Reiter-Wechsel, Tippen daneben oder Esc. Neue Reiter: einfach weitere `<button class="tab-btn" data-go="…">` in `<nav class="tabbar">`.
Dateien: `app/drawer.css`, `app/drawer.js`, Markup in `app/index.html`. Keine Datenbank-Änderung, keine Sicherung nötig.
Rücksetz-Weg: `git checkout vor-seitenmenue -- app/index.html app/sw.js` und `app/drawer.css`/`app/drawer.js` löschen (neuen Commit, kein reset/force).

## Tutorial „Wo ist die Leiste hin?“ + Update-Hinweis (20.11.2026, wir-v106)
Neu: Beim nächsten Öffnen (bei beiden, einmal pro Gerät) tippt eine Sprechblase langsam „Wo ist die Leiste hin?“ mit nach unten schauenden Augen, nach 1 s Pause zeigt ein Pfeil auf den Menü-Pfeil. Sprechblase und Pfeil sind deckend. Ein Tipp irgendwo schließt es, sobald der Text durchgelaufen ist. Gemerkt in `localStorage` (`wir-tut-menu-v1`). Erneut sehen: den Eintrag im Browser löschen.
Update-Hinweis: `shared/changelog.js` zeigt nach jedem Update das Fenster „Was ist neu?“ auf beiden Handys (auch bei Ida). Dafür bei jeder Version oben einen Eintrag ergänzen (Nummer = `wir-vNN`); ohne Eintrag kommt nichts.
Dateien: `app/tutorial.js`, `app/tutorial.css`. Keine Datenbank-Änderung.
Rücksetz-Weg: `git checkout vor-tutorial -- app/index.html app/sw.js shared/changelog.js`, `app/tutorial.*` löschen (neuer Commit).

## Push bei jedem App-Update (20.11.2026)
Neu: `wir-push` liest alle 30 s `app/sw.js` im Repo. Steigt `wir-vNN`, bekommt Ida (Nutzername „ida“, ohne Groß/Klein) einen Push „✨ Neue Version von Wir“; Tippen öffnet Start. Andere/weitere Empfänger: in `/etc/wir-push.env` `UPDATE_PUSH_TO=ida,daniel` (Namen, Komma) und `sudo systemctl restart wir-push` (über Daniel). Der erste Lauf meldet die aktuelle Version einmal (Stand in `push_state.value.appVersion`), danach nur noch Erhöhungen. Datei: `push/index.js` (`doUpdate`). Keine Schema-Änderung.
Rücksetz-Weg: `git checkout vor-update-push -- push/index.js`, committen, pushen (Auto-Deploy startet `wir-push` neu).

## Kunst für Ida (Lernen → Ida → Reiter „Kunst“, 21.11.2026, wir-v107)
- **Neu:** Dritter Reiter in Idas Lernbereich für Experimentelles Gestalten (Prüfung). Unterreiter: Stoff (Impressionismus, Japonismus & Manet, Wegbereiter der Moderne mit Merkmal-Tabellen und Bildern), Bilder (Galerie mit Vergrößern), Fragen (die Aufgaben aus den Unterrichts-PDFs mit Musterantwort), Karten (Text- und Bildkarten, Sehr gut/Okay/Schlecht), Originale (5 PDFs: 3 Unterrichts-PDFs, Steckbriefe Cézanne/Gauguin/van Gogh, Japonismus-Blatt, dazu Idas 3 Handzettel als Fotos).
- **Dateien:** `app/kunst.js`, `app/kunst.css`, `app/lernen/kunst-data.js` (Inhalt), `app/lernen/kunst/*.jpg` (aus den PDFs gezogene Bilder), `app/lernen/files/kunst-*.pdf` (Originale, nicht im Offline-Cache), Einbindung in `app/lernen.js` (`showIda`), `app/index.html`, `app/sw.js`, `shared/changelog.js`.
- **Inhalte pflegen:** Nur `kunst-data.js` ändern. Neue Karten hinten anhängen (ID = Thema + Position, Bildkarten `b-<Dateiname>`).
- **Hinweis:** Fragen-Antworten stammen aus den PDFs/dem Handzettel, ergänzt durch Allgemeinwissen (z. B. Öffnung Japans, Name „Impressionismus“); vor der Prüfung mit dem Buchtext (S. 188–191, 204–207) abgleichen.
- **Datenbank:** Kein neues Schema. Nutzt `lern_vokabeln` (nur eigene Zeilen): `wordId = kun:<id>`, level 0–2.
- **Sicherung:** Tag `vor-kunst`. Kein DB-Backup nötig (keine Schemaänderung).
- **Rücksetz-Weg:** `git checkout vor-kunst -- app/lernen.js app/index.html app/sw.js shared/changelog.js && git rm -rq app/kunst.js app/kunst.css app/lernen/kunst-data.js app/lernen/kunst app/lernen/files/kunst-*.pdf`, dann `wir-vNN` in `app/sw.js` hochzählen, committen, pushen.

### Kunst: Anpassung an die Kurzarbeit (21.11.2026, wir-v108)
- **Anlass:** Mail der Lehrkraft: Themen sind Impressionismus, Japonismus, Wegbereiter der Moderne; Bilder der Epoche zuordnen, Gestaltungsmerkmale erkennen, bei Wegbereitern auch den Künstler; Teil einer Werkanalyse; Hintergrundwissen aus Präsentationen/Buchtexten.
- **Neu:** Reiter „Zuordnen“ (Bild → Epoche, bei Wegbereitern → Künstler, danach Merkmale der Epoche), Werkanalyse-Hinweis je Epoche. Nicht Prüfungsrelevantes entfernt (Bilder von Picasso, Klimt, Kirchner, Braque, Balla, Vermeer, Courbet, Millet u. a.; Künstlerlisten Impressionismus/Japonismus). Manet gehört jetzt zum Impressionismus.
- **Achtung Karten-IDs:** Beim Kürzen wurden Karten entfernt/verschoben, dadurch ändern sich Karten-IDs (`kun:<id>`); alter Lernstand einzelner Karten kann nicht mehr passen. Danach wieder nur anhängen.
- **Rücksetz-Weg:** `git checkout vor-kunst-kurzarbeit -- app/kunst.js app/kunst.css app/lernen/kunst-data.js app/lernen/kunst app/sw.js shared/changelog.js`, `wir-vNN` hochzählen.

### Kunst: Merkmale, Analyse, Künstler-Training (21.11.2026, wir-v109)
- **Neu:** Thema „Epochen unterscheiden“ (Vergleichstabelle, Entscheidungshilfe, Erkennungs-Karten), Reiter „Analyse“ (Vorgehen, worauf je Epoche achten, Musteranalysen: Monet Sonnenschirm, Hiroshige Abendregen, Cézanne Mont Sainte-Victoire, Gauguin, van Gogh Gachet), im „Zuordnen“-Training zusätzlich Modus „Nur Künstler“ mit Merkmalen von Cézanne/Gauguin/van Gogh.
- **Entfernt:** Bildkarten in den Karteikarten, Realismus (Vorläufer-Abschnitt, Courbet-Bild, Realismus-Bezüge in Fragen), Werkanalyse-Abschnitte im Stoff (jetzt im Reiter Analyse).
- **Datenbank:** Kein neues Schema; `kun:b-…`-Zeilen (alte Bildkarten) bleiben ungenutzt in `lern_vokabeln`.
- **Rücksetz-Weg:** `git checkout vor-kunst-kurzarbeit -- app/kunst.js app/kunst.css app/lernen/kunst-data.js app/lernen/kunst app/sw.js shared/changelog.js`, `wir-vNN` hochzählen.

## Prüfungen: Antworten schreiben (Lernen → Prüfungen → Reiter „Antworten“, 22.11.2026, wir-v110)
- **Neu:** Im Prüfungs-Viewer (Original-PDFs mit Belegsatz) gibt es den Reiter „Antworten“: je Aufgabe Nummer + Textfeld (Rechenweg), automatisch gespeichert (lokal + `lern_notizen`, `fileId = ans:<bereich>:<AP-Term>`), „Antworten kopieren“ liefert Text zur Korrektur im Chat (enthält auch Text-Notizen aus den PDF-Seiten). Liste zeigt „Antworten ✎“.
- **Korrektur:** Antworten in den Chat einfügen; Claude korrigiert (Lösungen in `lernen-pruef.js`/Lösungs-PDF) und pflegt `docs/lernen/fehlerlog.md`.
- **Dateien:** `app/lernen/lernen-klausur.js`, `app/lernen.css`, `docs/lernen/fehlerlog.md`, `app/sw.js`, `shared/changelog.js`. Kein neues Schema.
- **Rücksetz-Weg:** `git checkout vor-pruefung-antworten -- app/lernen/lernen-klausur.js app/lernen.css app/sw.js shared/changelog.js`, `wir-vNN` hochzählen, committen, pushen.

### Prüfungen: Antwortfelder direkt auf den Zeilen (22.11.2026, wir-v111)
- **Geändert:** Der Reiter „Antworten“ (v110) ist weg. Stattdessen erkennt der Prüfungs-Viewer auf jeder PDF-Seite die Antwortzeilen (`detectFields` in `app/lernen/lernen-klausur.js`: waagerechte Linien, auch helle/wellige Scans; gleich abständige Linien = ein Block; Tabellen mit senkrechten Linien werden übersprungen) und legt ein Textfeld mit „Nr.“-Feld darüber. Tabellenzellen und Skizzen: weiter das Textwerkzeug.
- **Speicherung:** in den Notizen der Datei (`lern_notizen`, je Seite `a[<Feld>] = {n, t}`), lokal + Server wie Stift/Text. „Antworten kopieren“ (oben) liefert Text zur Korrektur im Chat.
- **Grenzen:** Erkennung getestet mit künstlichen Scan-Seiten, nicht mit den echten PDFs. Falsche/fehlende Felder bitte melden (Seite + Aufgabe), Schwellwerte in `detectFields` anpassen.
- **Rücksetz-Weg:** `git checkout vor-pruefung-antworten -- app/lernen/lernen-klausur.js app/lernen.css app/sw.js shared/changelog.js` (Stand v110) oder `vor-kunst-kurzarbeit`-Stand davor, `wir-vNN` hochzählen.
- **Nachtrag (v111):** Die Werkzeugleiste (Hand/Stift/Marker/Text/Radierer, Farben, Strich, Rückgängig, Seite leeren) ist im Prüfungs-Viewer entfernt; es bleiben Zoom, Timer und „Nebeneinander“. Stift-/Textnotizen früherer Versionen werden nicht mehr angezeigt, bleiben aber in `lern_notizen` erhalten.

### Prüfungen: Stift-Eingabe und freies Zoomen (22.11.2026, wir-v112)
- **Stift:** Gezeichnet wird nur mit Stift (`pointerType` pen) oder Maus; Finger (`touch`) zeichnen nie. Fingers scrollen (eigene Pan-Logik mit Schwung) und zoomen frei mit zwei Fingern (0,35–5×, Knöpfe − / + / Breite, Strg + Mausrad am PC). Handballen-Schutz: Berührungen werden ignoriert, solange der Stift in der Nähe war (900 ms) oder die Berührungsfläche groß ist (> 40 px). Stift auf einem Antwortfeld zeichnet, öffnet aber keine Tastatur; Finger-Tipp auf ein Feld tippt wie gewohnt.
- **Leiste:** nur Rückgängig, Radierer (Stift-Knopf/Radierende radiert ebenfalls), Zoom, Timer, Nebeneinander.
- **Grenzen:** Getestet mit simulierten Pointer-Events, nicht am Xiaomi Pad 5. Bei Problemen bitte beschreiben (Finger zeichnet / Stift zeichnet nicht / Scrollen ruckelt).
- **Rücksetz-Weg:** `git checkout vor-pruefung-antworten -- app/lernen/lernen-klausur.js app/lernen.css app/sw.js shared/changelog.js` (Stand v110), `wir-vNN` hochzählen.
- **Nachtrag (v113):** Handballen-Schwelle von 40 auf 120 px angehoben (Finger auf dem Tablet wurden teils ignoriert), Zoom-Anzeige in % neben „Breite“, Doppeltipp = Breite ↔ 2,2×.

### Lernen: SQL-Kapitel, Karten und Übungsaufgaben (23.11.2026, wir-v113)
- **Neu:** Abschnitt „9 · Datenbanken & Diagramme“ (netz) um eine SQL-Übersicht erweitert (SELECT-Reihenfolge, GROUP BY/HAVING, JOIN, INSERT/UPDATE/DELETE, CREATE/ALTER TABLE mit Fremdschlüssel, CREATE USER/GRANT, typische Fehler). 23 neue SQL-Karten (`netz:c<hash>`, Abschnitt `db`) und 9 Übungsaufgaben im IHK-Stil (`netz-UEB-sql1…9`, `ex: 'Übung'`) unter „Aufgaben“, zählen nicht als Prüfungsvorkommen.
- **Dateien:** `app/lernen/lernen-data.js`, `app/lernen/lernen-pruef.js`, `app/lernen.js` (Übungen ans Ende, nicht in der Prüfungs-Zählung), `app/sw.js`, `shared/changelog.js`. Datenbank/Schema unverändert, kein Backup nötig; bestehender Lernfortschritt bleibt (Karten-IDs unverändert).
- **Rücksetz-Weg:** `git checkout vor-sql -- app/lernen/lernen-data.js app/lernen/lernen-pruef.js app/lernen.js app/sw.js shared/changelog.js` (kein reset/force), `wir-vNN` hochzählen.

### Politik für Ida: Inhalte neu (24.11.2026, wir-v114)
- **Neu:** `app/lernen/politik-data.js` komplett ersetzt, jetzt genau nach der Themenliste der Lehrkraft und den Unterlagen (PDF „Pug“: Arbeitsblatt Leitfrage, Infoblatt Grundrechte im Konflikt, Schaubilder Gewaltenteilung/Staatsorgane, Musterlösung Grundgesetz, Notizen Grundwissen/Rechtsstaat/Demokratie). Themen: Grundwissen, Rechtsstaat/Demokratie/Gewaltenteilung, Gewaltenteilung, Grundgesetz und Grundrechte, Grundrechte im Konflikt (Art. 1–5, 8, 14), Karikaturanalyse. 71 Karten, Plan für Di 24.11. und Mi 25.11.
- **Karten-IDs neu** (`basis`, `rsdem`, `gewalt`, `ggart`, `konfl`, `kari`), alter Lernstand (`pol:grund-…` usw.) in `lern_vokabeln` wird nicht mehr angezeigt und bleibt unberührt in der Datenbank.
- **Nicht aus den PDFs:** Art. 3, 4 (Wortlaut im PDF unleserlich), Wahlorgane Bundesversammlung/BVerfG, Karikaturanalyse-Schema (die Themenliste nennt sie, die PDF enthält keinen Arbeitsbogen dazu). Bitte mit dem Unterricht abgleichen.
- **Rücksetz-Weg:** `git checkout vor-politik-neu -- app/lernen/politik-data.js app/sw.js shared/changelog.js`, `wir-vNN` hochzählen.
- **Nachtrag (v115):** Politik weiter gekürzt auf die Themenliste: direkte/repräsentative Demokratie zu „Grundwissen“, Staatsorgane und Konflikt-Beispiele knapper, Menschenrechte/Bürgerrechte, Verfassungsbeschwerde, Schutzpflicht, Satzanfänge entfernt (59 Karten). Karten-IDs verschieben sich dadurch erneut.
- **Nachtrag (v115, Grundgesetz):** „Grundgesetz und Grundrechte“ strikt nach Themenliste neu gegliedert: eigene Abschnitte für Art. 1, Art. 20 und Art. 79 Abs. 3 (Ewigkeitsklausel), keine Randartikel (Art. 38, 103, 19 u. a.). 61 Karten gesamt.

## Geburtstags-Diashow auf der Startseite (25.11.2026, wir-v116)
- **Neu:** Am 26.11. (Idas Geburtstag) ab 0:00 Uhr erscheint oben auf der Startseite eine Diashow aller Erinnerungen (Collection `photos`, chronologisch, alle 5 s Überblendung) mit „Alles Gute zum Geburtstag“ und „Ich liebe dich mehr als alles andere“. Jedes Jahr am 26.11. (ganzer Tag). Daniel sieht sie als **Vorschau** schon 14 Tage vorher (mit Hinweiszeile), Ida erst ab 0:00 Uhr (Gerätezeit, Prüfung alle 4 s, auch beim Zurückkehren in die App).
- **Dateien:** `app/geburtstag.js`, `app/geburtstag.css`, Einbindung in `app/index.html`, `app/sw.js`. Kein neues Schema, nur Lesen von `photos`. Der Update-Hinweis („Was ist neu?“) nennt es absichtlich nicht (keine Vorab-Überraschung).
- **Anpassen:** Datum/Texte oben in `geburtstag.js` (`MONTH`/`DAY`) bzw. im Markup in `mount()`; Dauer pro Bild `SLIDE_MS`. Ausschalten: Script-Zeile aus `index.html` nehmen.
- **Rücksetz-Weg:** `git checkout vor-geburtstag -- app/index.html app/sw.js shared/changelog.js`, `app/geburtstag.js`/`.css` löschen, `wir-vNN` hochzählen.

### Geburtstags-Diashow in der Kamera (25.11.2026, wir-v117)
- **Geändert:** Die Diashow läuft jetzt im Display einer rosa Kamera (Bild von Daniel, `app/img/geburtstag-kamera.png`, Original unverändert, nur das weiße Display ist durchsichtig). Die Fotos schieben jede Sekunde von rechts nach links durch (Streifen-Effekt, 0,6 s Übergang). Darunter weiter „Alles Gute zum Geburtstag“ / „Ich liebe dich mehr als alles andere“.
- **Anpassen:** Display-Position in `app/geburtstag.css` (`.bd-win`, Prozentwerte aus dem Bild 736×524, Display x 102–445, y 169–426), Tempo `SLIDE_MS` in `app/geburtstag.js`.
- **Rücksetz-Weg:** `git checkout vor-geburtstag -- app/index.html app/sw.js shared/changelog.js`, `app/geburtstag.*` und `app/img/geburtstag-kamera.png` löschen, `wir-vNN` hochzählen.

### Geburtstag: Kamera als einmaliges Pop-up mit Filmrolle (25.11.2026, wir-v118)
- **Geändert:** Statt der Dauer-Diashow springt am 26.11. ab 0:00 Uhr **einmalig** ein Pop-up mit der rosa Kamera auf (Hintergrund des Kamerabilds ist jetzt durchsichtig, `app/img/geburtstag-kamera.png`). Im Display läuft ein Filmstreifen aller Erinnerungen von rechts nach links: jedes Bild 2 s, dazwischen 0,55 s Schiebeübergang, die Bilder hängen mit Filmrand und Lochreihen zusammen. Nach dem letzten Bild schließt sich das Pop-up (Tippen aufs ✕ oder daneben schließt früher). Erscheint nur einmal pro Gerät und Jahr (`localStorage` `wir-bday-<Jahr>-<Nutzer>`).
- **Startseite:** Den Tag über bleibt die Karte „Alles Gute zum Geburtstag / Ich liebe dich mehr als alles andere“ mit Knopf „Erinnerungen ansehen“ (spielt das Pop-up nochmal). Daniel sieht die Karte als Vorschau ab 14 Tage vorher (mit Hinweiszeile), das Pop-up bei ihm einmal beim nächsten Öffnen auf der Startseite.
- **Anpassen:** Zeiten `HOLD_MS`/`MOVE_MS` und Datum in `app/geburtstag.js`, Display-Position und Filmoptik in `app/geburtstag.css`.
- **Rücksetz-Weg:** `git checkout vor-geburtstag -- app/index.html app/sw.js shared/changelog.js`, `app/geburtstag.*` und `app/img/geburtstag-kamera.png` löschen, `wir-vNN` hochzählen.
- **Nachtrag (v119):** Im Pop-up läuft hinter der Kamera Daniels Text wie der Code bei der Blume weich geblurt Zeichen für Zeichen „runtergeschrieben“ (Text `LOVE` in `app/geburtstag.js`, ca. 26 Zeichen/s, nach dem Ende kurze Pause und von vorn; Look `.bdp-t` in `app/geburtstag.css`).
- **Nachtrag (v120):** Text im Pop-up zentriert (Platz wird vorab reserviert, kein Springen). Nach dem letzten Bild beginnt die Lesephase: Kamera und Gruß blenden in 2 s aus, der Blur am Text wird aufgehoben (weiß, scharf, Hintergrund dunkler), der Text wird zu Ende geschrieben und bleibt stehen; das ✕ oben rechts schließt (Tippen daneben schließt in dieser Phase nicht mehr). Klassen `.bdp.read` in `app/geburtstag.css`, `readPhase()` in `app/geburtstag.js`.
- **Nachtrag (v121):** Pop-up-Hintergrund jetzt deckend (kein Blur, Startseite nicht mehr sichtbar). Der Text wird nur einmal geschrieben und bleibt stehen (größere Schrift `clamp(27px,7.8vw,40px)`). Das ✕ oben rechts wirkt zweistufig: 1. Klick schließt nur die Kamera (Lesephase, Text scharf), 2. Klick schließt das Pop-up; Tippen daneben schließt nichts.

### Geburtstag: Geschenk-Knopf neben der Uhr (25.11.2026, wir-v122)
- **Geändert:** Die große Karte oben auf der Startseite ist weg (Seitenaufbau wieder wie vorher). Stattdessen sitzt neben der Uhr ein kleiner runder Geschenk-Knopf (`#bdGift`, die Uhr steckt dafür in einer Zeile `.bd-row`). Tippen öffnet das Kamera-Pop-up, es startet **nie** automatisch.
- **Ida:** Knopf ausgegraut (nicht tippbar, wackelt nur) von 14 Tagen vor dem 26.11. bis 0:00 Uhr, dann den ganzen 26.11. aktiv (pulsiert, bis sie es einmal geöffnet hat). **Daniel:** als Vorschau im selben Zeitraum immer aktiv. Außerhalb des Zeitraums gibt es keinen Knopf. Prüfung alle 4 s, daher wird er um 0:00 Uhr sofort frei.
- **Dateien:** `app/geburtstag.js`, `app/geburtstag.css`.
- **Rücksetz-Weg:** `git checkout vor-geburtstag -- app/index.html app/sw.js shared/changelog.js`, `app/geburtstag.*` und `app/img/geburtstag-kamera.png` löschen, `wir-vNN` hochzählen.
- **Nachtrag (v123):** Pop-up-Hintergrund jetzt heller Pastell-Verlauf (rosa → lavendel → hellblau, `.bdp` in `app/geburtstag.css`); Text, Gruß und ✕ in dunklem Pflaumenton `#5b2b57`, Blur-Glühen in dunklem Pink.

### Update-Push mit eigenem Text (25.11.2026)
- **Neu:** Der Push „Neue Version von Wir“ an Ida (`push/index.js`, `doUpdate`) kann pro Version einen eigenen Text haben: Datei `app/update-push.json` mit `{ "v": <Version>, "title": "…", "body": "…" }`. Passt `v` zur aktuellen `wir-vNN`, wird dieser Text gesendet, sonst der Standardtext. Die Datei bei jedem Update, das einen eigenen Text braucht, anpassen (nicht nötig sonst).
- **Wichtig:** Jede Versionserhöhung in `app/sw.js` löst einen Push an Ida aus (alle 30 s Prüfung). Mehrere Versionen kurz hintereinander = mehrere Pushs. Mehrere Änderungen deshalb möglichst in **einer** Version bündeln.
- **Reihenfolge:** Erst `push/index.js` mergen (Auto-Deploy startet `wir-push` neu), danach erst die App-Version erhöhen, sonst kann noch der alte Standardtext rausgehen.
- **Rücksetz-Weg:** `git checkout vor-update-push-text -- push/index.js`, `app/update-push.json` löschen.
- **Nachtrag (wir-v124, Geburtstag):** Bei Ida steht neben dem ausgegrauten Geschenk-Knopf klein „Ab 0 Uhr verfügbar“ (`#bdNote`). `openPop()` prüft zusätzlich die Zeit (vor 0:00 nie öffnen, keine Fotos geladen); nichts öffnet sich je von allein. Update-Push an Ida mit eigenem Text „Startseite überarbeitet“ (`app/update-push.json`, `v` = 124).

## Lernseite NEW + Stimmungskatzen (27.11.2026, wir-v125)
- **Neu:** Kachel „Lernen NEW“ auf der Startseite (`#s-lernennew`, kein neuer Reiter). Idas 14 Fächer aus dem Stundenplan (GT, D, M, GP, PuG, SLZ, E, Gex, E-Con, Eth, Smw, Me, AdP, Nw) sind je ein Pixel-Tier (14 Arten, 3 Stufen Baby/Teen/Adult ab 0/300/900 XP, 4 Stimmungen). Aufgabe erledigt +40 XP, Karteikarte gewusst +5 (neu gelernt +15). Stimmung = Gelerntes in % gegen Soll, das mit dem Prüfungstermin steigt (28 Tage vorher 30 % → am Prüfungstag 90 %, ohne Termin 50 %). Reiter „Erledigt“, Karteikarten (Leitner), „Viele Karten“ (Zeile `Frage ; Antwort`) zum Einfügen, Einstellungen (Schrift, Größe, Kartenfarbe, Szene, Fächer umbenennen/Tier/ausblenden). Daniel sieht und befüllt Idas Daten (Konto = sein Partner).
- **Stimmungskatzen:** 12 Pixel-Katzen links im Stimmungs-Kasten der Startseite, automatisch nach eigener Stimmung (`wir:mood` aus `care.js`), Antippen = manuell wählen (nur auf dem Gerät gemerkt, `wir-katze-<id>`).
- **Datenbank:** neue Migration `1795900000_wir_lernen_new.js` (nur additiv): `lnew_faecher`, `lnew_items`. Regeln: jeder angemeldete Nutzer (Zwei-Personen-App). Fächernamen sind zunächst die Kürzel und können in den Einstellungen umbenannt werden.
- **Dateien:** `app/pixel.js` (Tiere + Katzen als Pixel-Raster per Canvas), `app/lernen-new.js/.css`, `app/katzen.js`; Schriften Pixelify Sans / Press Start 2P / Silkscreen per Google-Fonts-Link in `index.html`.
- **Sicherung:** vor dem Rollout `data.db`/`auxiliary.db` nach `/home/pingu/backups/vor-lernen-new-2026-11-27/` (siehe Workflow oben).
- **Rücksetz-Weg:** `git checkout vor-lernen-new -- app/index.html app/care.js app/sw.js shared/changelog.js`, `app/pixel.js`, `app/lernen-new.*`, `app/katzen.js` löschen, `wir-vNN` hochzählen. Die zwei Collections dürfen bleiben (unsichtbar).
- **Nachtrag (wir-v126):** Menü-Hinweis (`tutorial.js/.css`) entfernt; Menü-Pfeil am linken Rand größer (34×96 px, Icon 22 px, unsichtbar erweiterte Tippfläche, `.nav-handle` in `app/drawer.css`). Rücksetz-Weg: `git checkout vor-lernen-new -- app/tutorial.js app/tutorial.css app/drawer.css app/index.html`.
- **Nachtrag (wir-v127):** (1) Geschenk-Startbildschirm `#s-gift` samt „Wieder einpacken“ entfernt, der Tagesbonus läuft unabhängig davon weiter (`coins.js`). (2) `shared/ui.js`: Verlauf der besuchten Seiten, `.back-btn` geht auf die zuletzt besuchte Seite (Rückfall: fest verdrahtetes Ziel). (3) Menü-Pfeil per Ziehen frei verschiebbar (`wir-nav-pos`, `app/drawer.js`). (4) Stimmungskasten auf Start: Katze der anderen Person (nur ansehen), Tippen öffnet „Deine Stimmung“ (Wert + eigene Katze). Neue Migration `1796000000_wir_mood_katze.js` (nur additiv: Feld `moods.katze`, -1 = automatisch). Rücksetz-Weg: `git checkout vor-lernen-new -- app/katzen.js app/care.js app/app.js app/index.html shared/ui.js app/drawer.js app/drawer.css`.
- **Nachtrag (wir-v128):** Lernen NEW: Im Fach (und in To-Do/Karten) ist die Kopfzeile „← Lernen NEW“ ausgeblendet (`.lnn-in-fach`), der Inhalt rückt nach oben; zurück über den Pfeil in der Szene. Rücksetz-Weg: `git checkout vor-lernen-new -- app/lernen-new.js app/lernen-new.css`.
- **Nachtrag (wir-v129):** Lernen NEW: keine Standard-Fächer mehr. Fächer legt man selbst an (Name + Tier, „+ Fach erstellen“). Unbenutzte Alt-Standardfächer (Kürzel-Name, 0 XP, kein Termin, kein Stoff) werden beim Öffnen automatisch gelöscht; benutzte oder umbenannte bleiben. Rücksetz-Weg: `git checkout vor-lernen-new -- app/lernen-new.js`.

## Ethik – Klausur KAE1 (Lernen → Ida → Reiter „Ethik“, 27.11.2026, wir-v130)
- **Neu:** Reiter „Ethik“ neben Englisch/Politik/Kunst: Übersicht (Themen aufklappbar) + Karteikarten (Schlecht/Okay/Sehr gut, wie Politik). Themen: Vorgaben der Lehrkraft, Begriffe, ethisch bewerten, Sokrates/Platon/Aristoteles, Kant, Utilitarismus. Jede Karte und jeder Abschnitt zeigt die Quelle (PDF-Kürzel + Seite).
- **Inhalte:** nur aus den sechs PDFs (`app/lernen/ethik-data.js`), Abgleichsliste Karte → Quelle: `docs/ethik/KAE1-Pruefliste.md`.
- **Technik:** `app/ethik.js` (Kopie des Politik-Musters, ohne Plan/Datum), Fortschritt lokal + Collection `lern_vokabeln` (wordId `eth:<id>`), kein neues Schema.
- **Sicherung:** nicht nötig (keine DB-Änderung).
- **Rücksetz-Weg:** `git checkout vor-lernen-new -- app/lernen.js app/index.html app/sw.js app/lernen.css shared/changelog.js`; `app/ethik.js`, `app/lernen/ethik-data.js`, `docs/ethik/` löschen, `wir-vNN` hochzählen.
- **Nachtrag (wir-v131):** Lernen NEW: Ein Fach, dessen Name „Ethik“ enthält, bekommt beim ersten Öffnen (wenn es noch keinen Stoff hat) automatisch die 98 KAE1-Karten aus `app/lernen/ethik-data.js` als `lnew_items` (typ karte, `by`='ethik-kae1', Quelle steht in der Antwort). Im Fach: Knopf „Übersicht (Themen mit Quelle)“ und „KAE1-Karten einfügen / ergänzen“ (ergänzt nur fehlende, keine Doppelten). Rücksetz-Weg: `git checkout vor-lernen-new -- app/lernen-new.js app/lernen-new.css`; eingefügte Karten löscht man im Fach unter „Alle Inhalte“.
- **Nachtrag (wir-v132):** Der Reiter „Ethik“ im alten Lernbereich (Lernen → Ida) ist entfernt, `app/ethik.js` gelöscht. Der Ethik-Stoff liegt nur noch in Lernen NEW (Fach „Ethik“, Daten aus `app/lernen/ethik-data.js`). Rücksetz-Weg: `git checkout vor-lernen-new -- app/lernen.js app/index.html` plus `app/ethik.js` aus der Historie (Commit „Ethik (Klausur KAE1): Reiter …“).
- **Nachtrag (wir-v133):** Lernen NEW, Karteikarten: Stufen Schlecht/Okay/Sehr gut (gespeichert in `lnew_items.box` = 1/2/3, 3 = gelernt) mit An-/Abwählen der Stufen (oben, mit Zähler) wie im alten Lernbereich; Bewertung nach dem Umdrehen. XP: Sehr gut +5 (neu gelernt +15), Okay +2. Die Fälligkeits-/Leitner-Logik (`due`) entfällt. Ethik-Import: 5er-Pakete mit Wiederholung bei Fehlern. Rücksetz-Weg: `git checkout vor-lernen-new -- app/lernen-new.js app/lernen-new.css`.
- **Nachtrag (wir-v134):** Ethik wieder im alten Lernbereich (Lernen → Ida → Reiter „Ethik“, `app/ethik.js` wiederhergestellt) UND in Lernen NEW. Karten von 98 auf 240 erweitert (Einzelkarten hinten angehängt, `ETHIK_EXTRA` in `app/lernen/ethik-data.js`, IDs der ersten Karten bleiben stabil). Lernen NEW holt fehlende Karten beim Öffnen des Fachs „Ethik“ automatisch nach (merkt sich die Gesamtzahl je Fach in `wir-lnn-eth-imp-<id>`; gelöschte Karten kommen erst bei einer größeren Gesamtzahl oder per Knopf zurück). `docs/ethik/KAE1-Pruefliste.md` neu erzeugt. Rücksetz-Weg: `git checkout vor-lernen-new -- app/lernen-new.js app/lernen.js app/index.html app/sw.js app/lernen/ethik-data.js`.
- **Nachtrag (wir-v135):** Ethik-Karten zurück auf die ursprünglichen Einzelkarten (ohne die Zusatzkarten aus v134 und ohne die Meta-Karten „Vorgaben der Lehrkraft“; die Übersicht dazu bleibt). Lernen NEW löscht beim Öffnen des Fachs „Ethik“ automatisch Karten mit `by`='ethik-kae1', die nicht mehr in `app/lernen/ethik-data.js` stehen (eigene Karten bleiben). Rücksetz-Weg: `git revert` dieses Commits bzw. `git checkout <v134-Commit> -- app/lernen/ethik-data.js app/lernen-new.js`.

## Fernschalter „Küss mich“ (28.11.2026, wir-v136)
- **Neu:** Einstellungen (nur bei Daniel sichtbar): Schalter „💋 „Küss mich“-Pop-up bei Ida anzeigen“. An = bei Ida erscheint mitten auf dem Bildschirm ein großes Pop-up „Küss mich“ ohne Schließen-Knopf (Hintergrund gesperrt). Aus = sofort weg, alles normal. Ida kann es nicht selbst ausschalten.
- **Datenbank:** neue Migration `1796100000_wir_flags.js` (nur additiv): Collection `app_flags` (`key`, `on`). Lesen alle Angemeldeten, Anlegen/Ändern nur Daniel (Regel mit seiner User-ID, Rückfall E-Mail „daniel…“), Löschen niemand. Schalter: `key` = `kuss`.
- **Technik:** `app/kuss.js` + `app/kuss.css`; Live-Update per Realtime, dazu Abfrage alle 30 s und beim Zurückkehren in die App.
- **Sicherung:** DB-Backup vor dem Rollout (siehe Workflow), da neue Migration.
- **Notausschalter ohne App:** in PocketBase-Admin die Zeile `kuss` in `app_flags` auf `on = false` setzen.
- **Rücksetz-Weg:** `git checkout vor-kuss -- app/index.html app/sw.js shared/changelog.js`, `app/kuss.js`, `app/kuss.css` löschen; die Collection darf bleiben.
- **Nachtrag (wir-v137):** Ethik: Die Karten „Lebensdaten“ (Platon, Aristoteles) sind raus, die Sokrates-Karte heißt „Sokrates – Vorgehen“ ohne Jahreszahlen. In `ethik-data.js` stehen an den Stellen `null` (Platzhalter, damit die Karten-IDs stabil bleiben; Code überspringt `null`). Lernen NEW räumt die entfernten Karten beim Öffnen des Fachs automatisch auf. Die Übersicht (Abschnittsüberschriften) nennt die Jahreszahlen weiterhin. Rücksetz-Weg: `git revert` dieses Commits.

## Redesign Etappe 1: Lernen NEW entfernt (30.11.2026, wir-v138)
- **Neu:** Kachel „Lernen NEW“ (`#lnnTile`), Screen `#s-lernennew`, `app/lernen-new.js/.css` samt Einträgen in `index.html`/`sw.js` entfernt. Bleibt: `pixel.js`, `katzen.js` (Stimmungs-Katzen), alter Lernbereich inkl. Ethik.
- **Datenbank:** keine Änderung. Collections `lnew_faecher`/`lnew_items` bleiben unangetastet (Daten erhalten, Migration bleibt).
- **Sicherung:** Git-Tag `vor-redesign-2` (der ältere Tag `vor-redesign` zeigt auf einen alten Stand, nicht verwenden). DB-Backup auf dem VPS siehe Statusdatei `docs/redesign-status.md`.
- **Rücksetz-Weg:** `git checkout vor-redesign-2 -- app/index.html app/sw.js app/lernen-new.js app/lernen-new.css shared/changelog.js`

## Redesign Etappe 2: Design-System Soft-UI Hell/Dunkel (30.11.2026, wir-v139)
- **Neu:** `shared/base.css` hat jetzt nur noch zwei Farbwelten: Hell (`:root`/`data-theme="light"`) und Dunkel (`data-theme="dark"`). Alle Farben, Schatten (`--sh-out/--sh-out-sm/--sh-in`), Radien (`--r-*`), Abstände (`--sp-*`), Schriftgrößen (`--fs-*`) stehen als Variablen dort. Bausteine am Dateiende: `.card .card-in .btn(.primary/.soft/.ghost/.chip) .icon-bubble .tile .list-row .sheet .done-sheet .fab .toggle .input .chip .segmented`. Alte Klassen (`mem-btn`, `pack-btn`, `chip-btn`, `link-btn`, `opt`, `date`, `hub-card`) sind Aliase auf dieselben Regeln. Neue Zeilenklasse heißt `.list-row` (`.row` bleibt der alte Flex-Helfer).
- **Einstellungen:** „Darstellung“ = Hell / Dunkel / Automatisch (Standard). Wird nur lokal gespeichert (`localStorage wir-theme`), keine Schemaänderung. Alte Werte: `mondnacht` → dunkel, alle anderen → hell. `look.js` + Inline-Skript in `index.html` (kein Aufblitzen); `theme-color`, `manifest.json` angepasst. Leistungsmodus (`html.perf`): flachere Schatten, kein Blur.
- **Schriften:** selbst gehostet in `app/fonts/` (Fraunces, DM Sans, Caveat), in `sw.js` gecacht. Quicksand/Pixel-Schriften und der Google-Fonts-Link entfallen.
- **Fertig-Fenster:** `snDoneSheet/solDoneSheet/sdDoneSheet` → ein `#doneSheet`, Aufruf `UI.done({ico,title,pts,text})` (`shared/ui.js`).
- **Spielfarben:** Brettfarben bleiben (`games.css`: Hell = bisher Rosé, Dunkel = bisher Mondnacht). Alte Farbwelt-Regeln entfernt. `.a1-fab` → `.fab`.
- **Datenbank:** keine Änderung. **Sicherung:** Tag `vor-redesign-2`.
- **Rücksetz-Weg:** `git checkout vor-redesign-2 -- app shared` (danach `app/fonts/` löschen, sw.js-Version höher als aktuell setzen).

## Redesign Etappe 3: Navigation, Kopf, Start (30.11.2026, wir-v140)
- **Neu:** Seitenmenü (`drawer.js/.css`, Pfeil `#navHandle`) entfernt. Untere Leiste (`nav.tabbar`) randbündig, obere Ecken rund, Fläche `--tab-bg`, Safe-Area unten. Ball mit Akzent-Verlauf trägt das Icon des aktiven Reiters; die Leistenform ist ein SVG-Pfad mit Mulde, der in `app/nav.js` per Feder-Berechnung (requestAnimationFrame) aktualisiert wird (Ball nur `transform`). Sprung im Bogen mit Strecken/Stauchen/Nachfedern, Mulde folgt verzögert; schnelles Antippen lenkt um. Bei `prefers-reduced-motion` und Leistungsmodus (`html.perf`): kein Sprung, nur schneller Wechsel. Stile: Dateiende `shared/base.css` (`.tabbar`, `.tab-ball`, `.tab-shape`).
- **Kopf:** Avatar links (Einstellungen), Titel mittig, Chat-Symbol (+ Coins) rechts, alles im Soft-Stil. `+`-Knopf heißt jetzt `.fab` (schwebt rechts über der Leiste).
- **Start:** Gruß „Mach den Tag schön.“, Stimmung, Liebe-Herz, Countdown (Tage zusammen / Wiedersehen), Abschnitt „Täglich“ (große Kacheln Lernen, Chat, Dates, Einkauf), darunter einklappbares „Mehr“ (`<details id="homeMore">`: Öffne wenn, Support, Shop, Anruf, Zeichnen, Einstellungen, Konsole). Alle Funktions-IDs/`data-*` unverändert. Was früher nur im Seitenmenü stand (die fünf Reiter) sitzt jetzt in der unteren Leiste.
- **Datenbank:** keine Änderung. **Sicherung:** Tag `vor-redesign-2`.
- **Rücksetz-Weg:** `git checkout vor-redesign-2 -- app/index.html app/sw.js app/a1.css app/layout.css app/flow.css app/tablet.css app/match.css app/style.css app/drawer.js app/drawer.css shared/base.css shared/changelog.js` und `app/nav.js` löschen (sw.js-Version danach höher als aktuell setzen).

## Redesign Etappe 4: Bereiche (30.11.2026, wir-v141)
- **Lernen:** öffnet direkt den eigenen Bereich (Daniel → Lernmappe, Ida → Idas Bereich); „Wer lernt?“ nur noch über „Wechseln“ (`lernen.js open()`). `lernen.css`: Chips/Knöpfe erhaben, Eingaben/Segmente eingelassen, Karten mit Doppelschatten.
- **Spiele:** „Zuletzt gespielt“ (`app/recent.js`, nur localStorage `wir-recent-games`, max. 3) oben; die drei parallelen `.g-card`-Regelsätze (games/a1/match.css) sind in `games.css` zu einem Kartenstil zusammengeführt. Spiele selbst unverändert.
- **Zuhause:** Hell nutzt jetzt das frühere Pastell-Stylesheet (`zuhause-pastell.css`, auf Lavendel umgefärbt, Schalter `:host([data-th="light"])`), Dunkel den bisherigen dunklen Look. `zuhause-claude-verlauf.js` ist aus dem Cockpit-Mod generiert („nicht von Hand bearbeiten“) und wird bewusst NICHT mit `zuhause-verlauf.js` zusammengelegt.
- **Leistungsmodus:** Schalter in Einstellungen (`#perfSwitch`); nur der ausdrückliche Schalter (`html[data-perf-user]`) macht Schatten flach und schaltet den Ballsprung ab; die Auto-Erkennung (`html.perf`) entfernt weiterhin nur Unschärfe/Filter.
- **Übrige Bereiche** (Dates, Einkauf, Chat, Erinnerungen, Wir zwei, Einstellungen) bekommen den neuen Stil über die Bausteine/Variablen aus Etappe 2 (Alias-Klassen). `.toggle` gilt nur für `input.toggle` (die Einkaufs-Kategorien nutzen `.gr-cat.toggle`).
- **Datenbank:** keine Änderung. **Sicherung:** Tag `vor-redesign-2`.
- **Rücksetz-Weg:** `git checkout vor-redesign-2 -- app/lernen.js app/lernen.css app/games.css app/a1.css app/match.css app/zuhause.js app/zuhause-pastell.css app/zuhause-handy.css app/zuhause-tab.css app/index.html app/sw.js shared/base.css shared/changelog.js` und `app/recent.js` löschen.

## Redesign Etappe 5: Aufräumen (30.11.2026, wir-v142)
- **Entfernt:** alte Farbwelt-Regeln (games/coins/a1.css), `.theme-picker`, Seitenmenü-Reste, doppelte Karten-/Knopf-/Sheet-Regeln in `a1.css`, `layout.css`, `flow.css`, `tablet.css`, `match.css`, `style.css`. Geprüft: keine unreferenzierten Dateien in `app/` und `shared/`.
- **Bewusst nicht gemacht:** Umbenennen der Seiten-IDs (`s-…`), weil `data-go`, JS, `sw.js` und `activity.js` daran hängen und kein Nutzen gegen das Risiko steht; Zusammenlegen der Verlauf-Dateien (siehe Etappe 4).
- **CLAUDE.md:** „Design-Regeln“ auf Hell/Dunkel, Soft-UI, neue Schriften und neue Navigation aktualisiert.
- **Rücksetz-Weg:** `git checkout vor-redesign-2 -- <Datei>` je Datei (keine Datenbankänderung in allen fünf Etappen); Gesamtrücksetzung: `git checkout vor-redesign-2 -- app shared CLAUDE.md` und `app/fonts/`, `app/nav.js`, `app/recent.js` löschen, danach `wir-vNN` in `sw.js` über den aktuellen Wert setzen.

## Pink-Update (30.11.2026, wir-v143)
- **Neu:** Farbe Pink statt Lavendel (Hell: Rosa-Verlauf, Dunkel: Pflaumenschwarz; nur Variablen in `shared/base.css`, Zuhause-Hell mit umgefärbt). Überschriften in Playfair Display (statt Fraunces, `app/fonts/playfair-display-*.woff2`). Mehr Grafik: große Icon-Blasen auf Start/Spiele, Untertitel in Spiele-/Hub-Karten und im „Mehr“-Eintrag ausgeblendet, Start ohne Unterzeile.
- **Datenbank:** keine Änderung. **Sicherung:** Tag `vor-pink`.
- **Rücksetz-Weg:** `git checkout vor-pink -- app shared CLAUDE.md` und `app/fonts/playfair-display-*` löschen (Fraunces-Dateien stehen dann wieder da); `wir-vNN` danach hochzählen.

## Start ohne Grußspruch (30.11.2026, wir-v144)
- **Neu:** Der Gruß „Mach den Tag schön.“ ist entfernt, die Uhrzeit steht groß oben. Sonst keine Änderung, keine Datenbank.
- **Rücksetz-Weg:** `git checkout vor-pink -- app/index.html app/a1.css app/sw.js shared/changelog.js` (sw.js-Version danach hochzählen).

## Zuhause mit unterer Leiste (30.11.2026, wir-v145)
- **Neu:** Zuhause blendet die untere Leiste nicht mehr aus (`layout.css`: `body.zh-full` versteckt nur noch die obere Leiste; die Seite endet über der Leiste, `bottom:var(--nav-h)`).
- **Datenbank:** keine Änderung.
- **Rücksetz-Weg:** `git checkout vor-pink -- app/layout.css app/sw.js shared/changelog.js` (sw.js-Version danach hochzählen).

## Überschriften-Schrift Fredoka (30.11.2026, wir-v146)
- **Neu:** Überschriften jetzt in Fredoka (rund) statt Playfair Display (`app/fonts/fredoka-latin*.woff2`, `--font-head` in `shared/base.css`). Fließtext bleibt DM Sans.
- **Datenbank:** keine Änderung.
- **Rücksetz-Weg:** `git checkout vor-pink -- app/index.html app/sw.js shared/base.css CLAUDE.md shared/changelog.js`, `app/fonts/fredoka-*` löschen (Playfair-Dateien stehen dann wieder da); `wir-vNN` hochzählen.

## Rücksetzung des Redesigns (30.11.2026, wir-v147)
- **Was:** Auf Wunsch zurück auf den Stand vor dem Redesign: `app/`, `shared/` und `CLAUDE.md` aus Tag `vor-redesign-2` wiederhergestellt (altes Seitenmenü, zehn Farbwelten, Lernen NEW, Quicksand). Neue Dateien des Redesigns (`app/fonts/`, `app/nav.js`, `app/recent.js`) entfernt. `sw.js` auf `wir-v147` (höher als zuvor, damit die Geräte aktualisieren).
- **Datenbank:** unverändert (keine Migration im Redesign). Alte Farbwelt-Einstellungen im Profil (`users.theme`) sind nie überschrieben worden.
- **Redesign wiederherstellen:** `git checkout vor-rueckgabe-redesign -- app shared CLAUDE.md` (Tag zeigt auf den letzten Stand v146, siehe Git-Tag).

## Aufräumen Etappe 1: Lernen NEW entfernt (30.11.2026, wir-v148)
- **Neu:** Kachel `#lnnTile`, Screen `#s-lernennew`, `app/lernen-new.js/.css` samt Einträgen in `index.html`/`sw.js` entfernt, dazu die nur dafür geladenen Schriften (Pixelify Sans, Press Start 2P, Silkscreen) aus dem Google-Fonts-Link. Bleibt: `pixel.js`, `katzen.js`, alter Lernbereich inkl. Ethik. Keine Verweise (data-go, JS, sw.js) mehr auf Lernen NEW.
- **Datenbank:** keine Änderung; Collections `lnew_faecher`/`lnew_items` bleiben mit Daten. **Sicherung:** Tag `vor-aufraeumen`; DB-Backup auf dem VPS nicht möglich (kein SSH aus der Cloud-Session), da keine DB-Änderung nicht nötig.
- **Rücksetz-Weg:** `git checkout vor-aufraeumen -- app/index.html app/sw.js app/lernen-new.js app/lernen-new.css shared/changelog.js`

## Aufräumen Etappe 2: Aufräumen ohne Optikänderung (30.11.2026, wir-v149)
- **Fertig-Fenster:** `snDoneSheet`/`solDoneSheet`/`sdDoneSheet` → ein `#doneSheet`, Aufruf `UI.done({ico,title,pts,text})` (`shared/ui.js`), gleiche Klassen (`sd-done …`), also gleiches Aussehen.
- **Doppelte IDs:** per Skript über alle statischen IDs in `app/index.html` geprüft: keine doppelten (die Lernen-NEW-IDs sind mit Etappe 1 weg).
- **Ungenutzte CSS-Regeln:** 129 Selektoren entfernt, deren Klassennamen nirgends im Repo vorkommen (Kasino-/Shop-/Gutschein-Altlasten, alte Karteikarten-Regeln, `home-cols`, `top-spacer` u. a.; `app/*.css` ohne Zuhause, `flow.css`/`fx.css` bewusst unberührt). Keine Optikänderung (Start, Spiele, Einkauf, Einstellungen, Lernen in der Vorschau verglichen).
- **Nicht gemacht (bewusst):** `zuhause-verlauf.js` und `zuhause-claude-verlauf.js` nicht zusammengelegt (zweite Datei ist aus dem Cockpit-Mod generiert, „nicht von Hand bearbeiten“, andere Quelle/Zweck). Button-Klassen (`mem-btn`, `pack-btn` …) nicht zusammengeführt (Aussehen unterscheidet sich je Farbwelt/Ort). Seiten-IDs nicht umbenannt (zu viele Verweise, kein Nutzen). Hartcodierte Farben/Inline-Styles nicht ersetzt, weil das Ergebnis nicht in allen Farbwelten identisch wäre.
- **Datenbank:** keine Änderung. **Sicherung:** Tag `vor-aufraeumen`.
- **Rücksetz-Weg:** `git checkout vor-aufraeumen -- app shared` (danach `wir-vNN` hochzählen).

## Aufräumen Etappe 3: Untere Leiste mit Ball-Animation (30.11.2026, wir-v150)
- **Neu:** Seitenmenü (`drawer.js/.css`, Pfeil `#navHandle`) entfernt. Untere Leiste (`nav.tabbar`) randbündig, obere Ecken rund, Fläche `--bg2` (Farben nur aus den Variablen der Farbwelt, in Rosé/Mondnacht/Zuckerwatte/Glut geprüft), Safe-Area unten, Tippflächen ≥ 44 px, Seiteninhalt mit Bottom-Padding (`--nav-h`). Ball (Akzentverlauf + Glühen) trägt das Icon des aktiven Reiters, Leistenform = SVG-Pfad mit Mulde, per Feder-Berechnung in `app/nav.js` (rAF, Ball nur `transform`). Sprung im Bogen, Strecken/Stauchen/Nachfedern, Mulde folgt verzögert; schnelles Antippen lenkt um. `prefers-reduced-motion` und der Leistungsmodus-Schalter (`localStorage wir-perf = 1`): kein Sprung, nur schneller Wechsel. Schwebende `+`-Knöpfe (`.a1-fab`) sitzen jetzt über der Leiste (+40 px), Ball verdeckt sie nicht.
- **Zuhause:** blendet die untere Leiste nicht mehr aus (`layout.css`), nur die obere Leiste.
- **Start:** einklappbares „Mehr“ (`<details id="homeMore">`) mit Einstellungen und Konsole im Kachel-Stil. Das Seitenmenü enthielt nur die fünf Reiter, die jetzt unten sitzen; sonst war darüber nichts erreichbar. Alle anderen Kacheln bleiben, wo sie waren.
- **Datenbank:** keine Änderung. **Sicherung:** Tag `vor-aufraeumen`.
- **Rücksetz-Weg:** `git checkout vor-aufraeumen -- app shared` und `app/nav.js` löschen (`drawer.js/.css` kommen zurück); `wir-vNN` danach hochzählen.

## Neues Fach Deutsch bei Ida: Erörterung & Kommentar (30.11.2026, wir-v151)
- **Neu:** Reiter „Deutsch“ in Idas Lernbereich (nach Ethik). Zuerst Erörterung oder Kommentar wählen, dann **Lernen** (Abschnitte: Grundlagen, Aufbau, Argumente/Vorbereitung, Zitieren, Formulieren/Stilmittel, Checkliste; „Gelesen“ abhakbar), **Quiz** (Mehrfachauswahl inkl. Zuordnung, „nur offene Fragen“ wiederholbar), **Schreiben** (Aufgaben mit Gliederung und abhakbarer Checkliste). Inhalte nach studyflix.de; Zitieren, Stilmittel, Quiz und Aufgaben sind Ergänzungen.
- **Dateien:** `app/deutsch.js`, `app/deutsch.css`, `app/lernen/deutsch-data.js` (Inhalte hier ändern/ergänzen), Eintrag in `app/lernen.js` (Reiter, Ida-Karte), `app/index.html` (CSS/Script), `app/sw.js` (Cache).
- **Datenbank:** keine Änderung. Fortschritt nur lokal im Browser (`lernen-de-v1-<uid>`).
- **Sicherung:** Tag `vor-deutsch`; kein DB-Backup nötig (kein Schema).
- **Rücksetz-Weg:** `git checkout vor-deutsch -- app` und `app/deutsch.js`, `app/deutsch.css`, `app/lernen/deutsch-data.js` löschen; `wir-vNN` danach hochzählen.

## Stimmung bei jeder Änderung, Online-Meldung `/b on`, kein Update-Push mehr (02.12.2026, wir-v152)
- **Update:** Der Push „Neue Version von Wir“ ist aus `push/index.js` entfernt (`doUpdate`, `update-push.json` weg). Ida bekommt nach einem Update auch das „Was ist neu?“-Fenster nicht mehr von selbst (`shared/changelog.js`); der Knopf in den Einstellungen bleibt.
- **Stimmung:** `chat_lib.moodSaved` schickt bei **jeder** neuen Stimmung einen Push an die andere Person (unter 50 % mit dem Text „geht es nicht so gut“, sonst „hat die Stimmung geändert“). Die Einmal-Sperre (`mood_flags`) wird nicht mehr benutzt (Collection bleibt).
- **Online-Meldung:** Konsole `/b on` / `/b off` / `/b status`. Gespeichert pro Person in neuer Collection `online_watch` (nur über `/api/console/watch`). Beginnt die andere Person eine neue Sitzung (`activity_lib.beat`), geht ein Push `online` („🟢 Name ist online“) an die Person mit `/b on`; je Sitzung nur einmal (Schlüssel `online:<user>:<Start>`). `/b 50` (Anzahl) geht wieder (Regex-Fehler behoben).
- **Startseite:** Antippen von Idas Stimmung öffnete schon das Fenster „Deine Stimmung“ (eigener Wert + Stimmungstier), aber dessen Styles waren bei „Lernen NEW entfernt“ mitgelöscht worden → in `app/a1.css` neu (Farben über Variablen).
- **Datenbank:** neue Migration `1796200000_wir_online_watch.js` (additiv). **Sicherung:** Tag `vor-stimmung-online`; DB-Backup auf dem VPS nicht möglich (kein SSH aus der Cloud-Session). Die Migration legt nur eine neue Collection an.
- **Rücksetz-Weg:** `git checkout vor-stimmung-online -- app shared push pocketbase/pb_hooks pocketbase/ANLEITUNG.md` (Collection `online_watch` kann bleiben); `wir-vNN` danach hochzählen.

## „Was ist neu?“ komplett entfernt (02.12.2026, wir-v153)
- **Weg:** `shared/changelog.js` (Fenster nach Updates + Knopf „Was ist neu?“ in den Einstellungen), Skript-Eintrag in `app/index.html` und `app/sw.js`. Der Update-Hinweis (`shared/update.js`, Versionsanzeige) bleibt. `/b on` gilt weiterhin nur für die Person, die es selbst eingibt.
- **Datenbank:** keine Änderung. **Rücksetz-Weg:** `git checkout vor-stimmung-online -- shared/changelog.js app/index.html app/sw.js` (danach `wir-vNN` hochzählen).

## Falsch „online“ bei 0-Sekunden-Sitzungen (02.12.2026, wir-v154)
- **Ursache (aus dem Code, Log war aus der Cloud-Session nicht lesbar):** Startete die App im Hintergrund (z. B. durch einen Push geweckt), sendete `shared/activity.js` trotzdem einen Herzschlag → bis zu 150 s „online“ mit ~0 s Sitzung. Außerdem legte ein „Schließen“-Herzschlag ohne offene Sitzung eine neue 0-Sekunden-Sitzung an.
- **Fix:** Client sendet im Hintergrund nur noch „Schließen“, nie „offen“. Server legt bei „Schließen“ ohne offene Sitzung keine Sitzung mehr an (`activity_lib.beat`).
- **Datenbank:** keine Änderung (alte 0-s-Einträge bleiben im Log). **Rücksetz-Weg:** `git checkout vor-stimmung-online -- shared/activity.js pocketbase/pb_hooks/activity_lib.js app/sw.js` (danach `wir-vNN` hochzählen).

## Online-Anzeige geprüft + „offline“-Meldung bei `/b on` (02.12.2026, wir-v155)
- **Online-Regel (geprüft):** online = letzte Sitzung nicht geschlossen **und** letzter Herzschlag ≤ 150 s (Client sendet alle 60 s, nur bei sichtbarer App; im Hintergrund nur „Schließen“). Wird die App hart beendet (ohne „Schließen“), gilt die Person höchstens 150 s länger als online.
- **Neu:** Wer `/b on` an hat, bekommt auch „⚪ Name ist offline“, wenn die andere Person die App schließt. Der Push geht erst nach 35 s raus; kommt die Person innerhalb von 30 s zurück (kurz App gewechselt), wird er wieder gelöscht (`activity_lib.notifyOffline/cancelOffline`, Schlüssel `offline:<user>:<Sitzungsstart>`). Hart beendete Apps (kein „Schließen“) lösen keine Offline-Meldung aus.
- **Datenbank:** keine Änderung. **Rücksetz-Weg:** `git checkout vor-stimmung-online -- pocketbase/pb_hooks/activity_lib.js app/sw.js` (danach `wir-vNN` hochzählen).

## Fernseher-Status aus binary_sensor.fernseher_status (02.12.2026, wir-v156)
- **Neu:** Ein/Aus des Fernsehers kommt aus `binary_sensor.fernseher_status` (`"on"` = an, `"off"` = aus; `home/config.jsonc` → `fernseher.status`), nicht mehr aus `media_player.fernseher`. Nach „Einschalten“ zeigt die App bis zu 60 s „Wird gestartet …“; „Hat nicht geklappt“ erst, wenn er nach 60 s nicht „an“ ist (`WAKE_MS` in `home/index.js`, Zeiten in `app/zuhause.js`). Fehlt der Sensor, gilt wie bisher ADB/`media_player`.
- **Datenbank:** keine Änderung. **Rücksetz-Weg:** `git checkout vor-fernseher-status -- app/zuhause.js app/zuhause-handy.js app/zuhause-tab.js app/sw.js home/` (danach `wir-home` neu starten – passiert per Auto-Deploy).

## Filmabend: Fernseher nur einschalten, wenn er aus ist (02.12.2026)
- **Neu:** Läuft der Fernseher schon (`binary_sensor.fernseher_status` = `on`), ändert die Szene „Filmabend“ nur das Licht – kein Einschalten, keine App, keine Lautstärke/Helligkeit. Ist er aus, geht er wie bisher mit an. Umgesetzt per Szenen-Option `nur_wenn_aus` (`home/config.jsonc`, `tvSzene` in `home/index.js`) und Bedingung im HA-Skript `wir_filmabend` (`ha/packages/wir.yaml` – das HA-Paket muss in HA neu eingespielt/neu geladen werden). „Gute Nacht“ bleibt unverändert.
- **Datenbank:** keine Änderung. **Rücksetz-Weg:** `git checkout vor-fernseher-status -- home/ ha/packages/wir.yaml pocketbase/ANLEITUNG.md` (kein reset/force).

## Adventskalender (03.12.2026, wir-v157)
**Neu:** Einstieg über die Kachel „Advent“ auf der Startseite (`s-advent`, `app/advent.js`, `app/advent.css`, Bilder/GIFs in `app/advent/`). 24 Türchen, Aussehen 1:1 aus dem Prototyp (hell). Türchen N ist ab N.12.2026 00:00 Europe/Berlin offen – geprüft nur serverseitig (`pb_hooks/advent_lib.js`, Serverzeit), die Handy-Uhr zählt nicht.
- **Ida** sieht/öffnet nur freigeschaltete Türchen. Erst ihr Antippen setzt `opened_at` (einmalig), Foto und Text kommen erst danach vom Server. Gesperrte Türchen liefern ihr nie Foto/Text (Route `/api/advent`) und die Collection ist für sie per API-Regel nicht lesbar.
- **Daniel** sieht alles (Vorschau gesperrter Türchen mit Hinweis, „von Ida geöffnet am …“), setzt nichts auf „geöffnet“, löst keinen Push aus. Live per Realtime (`advent_doors`, lesbar nur für Daniel). Texte 4–24 trägt er im Admin-Panel (Collection `advent_doors`, Feld `text`) ein; ohne Text zeigt die Karte nur das Foto.
- **Push:** öffnet Ida ein Türchen zum ersten Mal, bekommt Daniel „Ida hat Türchen N geöffnet“ (`push_queue`, `kind` advent, `key` `advent-open-N` = nie doppelt; `push/index.js` sendet jede einzeln und öffnet `s-advent`).
**Datenbank:** `pb_migrations/1796300000_wir_advent.js` – nur neu: Collection `advent_doors` (day, memory → photos, text, opened_at), Seed 24 Türchen + Texte 1–3, Fotos einmalig zufällig aus den vorhandenen `photos` (kein Foto doppelt; bei weniger als 24 erst alle, dann Wiederholung). Hook `wir_advent.pb.js` (GET `/api/advent`, POST `/api/advent/open`). Fehlende Fotos ergänzt der Server beim nächsten Aufruf.
**Sicherung:** vorher `vor-advent` (Git-Tag) und DB-Backup nach `/home/pingu/backups/vor-advent-2026-12-03/` (`sqlite3 … ".backup …"`).
**Rücksetz-Weg:** `git checkout vor-advent -- app/index.html app/sw.js push/index.js` und `app/advent*`, `pocketbase/pb_hooks/wir_advent.pb.js`, `advent_lib.js`, Migration löschen/auskommentieren; Collection `advent_doors` bleibt harmlos (oder im Admin-Panel löschen). Kein reset/force.
- **Türchen 4 (03.12.2026):** Text per Migration `1796310000_wir_advent_text4.js` gesetzt (nur wenn leer). Weitere Texte im Admin-Panel (`advent_doors` → `text`). Rücksetz-Weg: Text im Admin-Panel leeren.

## Liebe-Herz: keine Pause mehr, Herzen fliegen in den Knopf (03.12.2026, wir-v158)
- **Neu:** Die 0,5-s-Sperre nach einem Liebe-Tipp ist weg (jeder Tipp zählt und schickt sofort). Bei jedem Tipp fliegen ~9 Herzen von allen Seiten in den Knopf (`floatHearts` in `app/app.js`, `.fly-heart` in `app/style.css`); bei „weniger Bewegung“ nur 2.
- **Datenbank:** keine Änderung. **Rücksetz-Weg:** `git checkout c4146e6 -- app/app.js app/style.css` (Stand vor dieser Änderung), danach `const CACHE` in `app/sw.js` hochzählen. Kein reset/force.
- **Türchen 5 (05.12.2026):** Text per Migration `1796320000_wir_advent_text5.js` (nur wenn leer). Rücksetz-Weg: Text im Admin-Panel leeren.
- **Advent (05.12.2026, wir-v159):** Idas Tipp auf ein Türchen holt Foto/Text immer frisch vom Server (der Aufruf ist idempotent, kein zweiter Push) – später eingetragene Texte erscheinen sofort.
- **Advent (05.12.2026, wir-v162):** Daniel schaltet im Kalender oben rechts zwischen „✏️ Meine Ansicht“ (alles sichtbar, in der Karte lässt sich der Text live schreiben/ändern, Speichern nach ~0,7 s) und „👀 Ida-Ansicht“ (wie Ida, nur ansehen, nichts wird geöffnet) um. Neue Route `POST /api/advent/text` (nur Daniel, serverseitig geprüft; Ida bekommt 403). **Datenbank:** keine Änderung. **Rücksetz-Weg:** `git checkout 76db27f -- app/advent.js app/advent.css pocketbase/pb_hooks/advent_lib.js pocketbase/pb_hooks/wir_advent.pb.js` (danach `wir-vNN` hochzählen).

## Genshin-Tracker in „Spiele“ (04.12.2026, wir-v159)
- **Neu:** Karte „Genshin-Tracker“ in Spiele (`s-genshin`, `app/genshin.js`, `app/genshin-data.js`, `app/genshin.css`). Zwei Reiter **Ida / Daniel** (Zuordnung über den Namen; die andere Person sieht nur mit, ändern geht nur im eigenen Reiter). Drei Ansichten: **Figuren** (Liste aller Genshin-Figuren über „＋ Hinzufügen“ → Figur wählen → Stufe/Sternbild → hinzufügen; Antippen = Talente, Waffe, Artefakt-Set, Notiz, Priorität; „Eigene Figur“ falls eine in der Liste fehlt), **Täglich** (Täglich/Wöchentlich, setzt sich 4 Uhr Berlin bzw. Montag 4 Uhr zurück) und – nur bei Ida – **Skirk-Team** (Vorlage 1:1 aus der PDF „Skirk_Team_Build_Checkliste“: Farm-Reihenfolge, Kampfrunde, je Skirk/Vodyanitsa/Mona/Diona Build, Artefakt-Tabelle, Zielwerte, abhakbar mit Fortschrittsbalken).
- **Figurenliste erweitern:** neue Zeile in `app/genshin-data.js` (`raw`), danach `wir-vNN` hochzählen. Stand der Liste: Anfang Dez. 2026, Element/Sterne/Waffe der neuesten Figuren aus dem Gedächtnis – bei Fehlern dort korrigieren.
- **Datenbank:** `pb_migrations/1796400000_wir_genshin.js` – nur neu: Collection `genshin_data` (user, chars, checks, routine als JSON). Lesen: alle Angemeldeten; Anlegen/Ändern nur für die eigene Person (Regel `user = @request.auth.id`), Löschen: niemand.
- **Sicherung:** vorher Git-Tag `vor-genshin` und DB-Backup nach `/home/pingu/backups/vor-genshin-2026-12-04/` (`sqlite3 … ".backup …"`).
- **Rücksetz-Weg:** `git checkout vor-genshin -- app/index.html app/sw.js` (Karte/Seite verschwinden), danach `const CACHE` hochzählen. Dateien `app/genshin*`, Migration können liegen bleiben; die Tabelle `genshin_data` bleibt unschädlich (kein reset/force).

## Genshin: Idas Figuren eingetragen (04.12.2026, wir-v164)
- **Neu:** 35 Figuren mit Stufe und Sternbild aus Idas Spielstand (Screenshots) per Migration `1796410000_wir_genshin_ida_figuren.js` in `genshin_data` (Ida über den Namen gesucht, genau ein Treffer nötig, sonst passiert nichts). Vorhandene Figuren/Haken bleiben unberührt, es kommen nur fehlende dazu. Talente stehen auf 1, Waffen/Artefakte leer (in der App nachtragen). „Reisende“ = Reisender (Pyro), „Alyosha“ und „Mannekina“ neu in der Figurenliste (Sterne/Waffe geschätzt), „Sucrose“ heißt jetzt „Saccharose“.
- **Datenbank:** nur Daten in `genshin_data` (Idas Zeile), kein Schema. **Sicherung:** vorher Git-Tag `vor-genshin-ida` und DB-Backup nach `/home/pingu/backups/vor-genshin-ida-2026-12-04/`.
- **Rücksetz-Weg:** Figuren in der App einzeln entfernen, oder im Admin-Panel `genshin_data` → Idas Zeile → `chars` zurücksetzen. Code: `git checkout vor-genshin-ida -- app/genshin-data.js app/sw.js` (Migration läuft nur einmal und ändert danach nichts mehr).
## Sudoku zu zweit (07.12.2026, wir-v165)
- Im Sudoku oben **🙋 Allein / 💞 Zu zweit**. Zu zweit spielt ihr am selben Brett: jede Zahl, Notiz und Löschung erscheint sofort bei beiden (Realtime), die gestrichelte Markierung mit 💞 zeigt, wo die andere Person gerade ist; ihre letzte Eingabe blinkt kurz.
- Neue Collection `sudoku_coop` (Migration `1796500000_wir_sudoku_zuzweit.js`, nur additiv; dazu Feld `sudoku_scores.coop`). Lesen nur ihr beide, schreiben nur über `/api/games/sudoku/coop/new`, `/{id}/act`, `/{id}/end` (`wir_spiele.pb.js`, Logik in `spiele_lib.js`). Der Server prüft Vorgaben, zählt Fehler, erkennt das Lösen.
- Gelöst: beide bekommen denselben Eintrag in der Rangliste (Zeile „zu zweit 💞“) und Coins wie beim Solo-Sudoku (Mindestzeit gilt). Kein Tipp-Kauf zu zweit. Start schickt einen Push an die andere Person. Es gibt immer nur ein gemeinsames Rätsel; „Gemeinsames Rätsel beenden“ steht im ⋯-Menü. Das Solo-Rätsel läuft unabhängig weiter.
- **Rücksetz-Weg:** `git checkout vor-sudoku-zu-zweit -- app/games.js app/games.css app/index.html pocketbase/pb_hooks/spiele_lib.js pocketbase/pb_hooks/wir_spiele.pb.js pocketbase/pb_hooks/activity_lib.js`, `CACHE` in `app/sw.js` hochzählen, commit, push (kein reset/force), PocketBase neu starten. Collection `sudoku_coop` und Feld `coop` dürfen bleiben (stören nicht). Backup: `/home/pingu/backups/vor-sudoku-zuzweit-2026-12-07/`.

## Sudoku: neue Bedienung + Stufen (07.12.2026, wir-v166)
- **Bedienung:** erst Feld antippen, dann unten die Zahl. Ein ausgefülltes Feld antippen → alle gleichen Zahlen leuchten auf.
- **Notizen:** Knopf schaltet den Notizen-Modus an/aus (kleines ON/OFF am Symbol).
- „Noch lösbar“-Zeile entfernt. Brett fast bildschirmbreit.
- **Stufen** Experte (80), Meister (120), Extrem (180 Punkte), mit weniger Vorgaben.
  - Server: `SUDOKU` und `SUDOKU_MIN_SECONDS` in `spiele_lib.js`.
  - Migration `1796600000_wir_sudoku_stufen.js` erweitert das Muster von `sudoku_progress.difficulty`.
- **Zu zweit:** Brett und Zahlenleiste werden nicht mehr bei jedem Live-Update neu gebaut, die Kopfzeile bricht nicht mehr um. Dadurch springt bei der anderen Person nichts mehr.
- **Rücksetzen:**
  ```
  git checkout vor-sudoku-bedienung -- app/games.js app/games.css app/index.html app/sw.js pocketbase/pb_hooks/spiele_lib.js pocketbase/pb_hooks/activity_lib.js pocketbase/pb_hooks/wir_spiele.pb.js
  ```
  CACHE hochzählen, committen. Die Migration darf bleiben: Sie lockert nur das Muster.
- **Backup:** `/home/pingu/backups/vor-sudoku-bedienung-2026-12-07/`

## Genshin Hub – Etappe A+B (08.12.2026, wir-v192)
- **Neu:** zweite Kachel „Genshin Hub“ in Spiele → Gruppe Genshin (Screen `s-genshinhub`, `app/genshin-hub.js`, `app/genshin-hub.css`, Bildliste `app/genshin/icons.json`). Der alte „Genshin-Tracker“ ist **unverändert**. Hub-Teile: **Übersicht** (Account per UID über Enka.Network: Name, AR, WL, Schaukasten mit Werten/Waffe/Artefakten, Figurenbestand aus Tracker + Schaukasten) und **Teams** (Wunsch-Teams mit 1–4 Figuren, auch nicht besessene als „Wunsch“, Checkliste je Figur mit Fortschrittsbalken; „Figur besitzen“, „Level 90“, „Talente 10/10/10“ hakt die App selbst ab, wenn der Tracker/Schaukasten es zeigt; eigene Aufgaben frei). Ida/Daniel sehen gegenseitig alles, ändern darf nur jede Person das Eigene (Server prüft).
- **Server:** `pb_hooks/wir_genshin.pb.js` + `gi_lib.js`: `POST /api/wir/gi/sync` (UID → Enka, höchstens 1× pro Minute bzw. nach dem ttl von Enka), `GET /api/wir/gi/img/{name}` (Bild von enka.network/ui, einmal geholt, dann in `/home/pingu/pb/pb_data/gi_img/` gespeichert – nicht im Git), `POST /api/wir/gi/team`, `…/team/delete`, `…/task`, `…/task/set`, `…/task/delete`. Grenzen: 20 Teams je Person, 60 Aufgaben je Team. Optional `WIR_GI_ENKA` (Testadresse statt enka.network).
- **Datenbank:** `pb_migrations/1796700000_wir_genshin_hub.js` – nur neu: `gi_profile`, `gi_team`, `gi_task` (Lesen: Angemeldete, Schreiben nur über die Routen). Besitz kommt aus der bestehenden Tabelle `genshin_data` (nur gelesen).
- **Wichtig:** Enka zeigt nur Figuren im Schaukasten (im Spiel „Charakterdetails anzeigen“ an). Den ganzen Bestand pflegt man weiter im Genshin-Tracker.
- **Sicherung (Daniel, vor dem Deploy):** Tag `vor-genshin-hub` (ist gesetzt), DB-Backup nach `/home/pingu/backups/vor-genshin-hub-2026-12-08/` (`sqlite3 … ".backup …"` für `data.db` und `auxiliary.db`, `PRAGMA integrity_check`, dazu `storage/`, `pb_migrations/`, `pb_hooks/`).
- **Rücksetz-Weg:** `git checkout vor-genshin-hub -- app/index.html app/sw.js` (Kachel/Screen verschwinden), danach `const CACHE` hochzählen; neue Dateien und die drei Tabellen können liegen bleiben (kein reset/force). Bilder-Zwischenspeicher bei Bedarf löschen: `rm -r /home/pingu/pb/pb_data/gi_img`.
- **Neue Figur ohne Bild:** Eintrag in `app/genshin/icons.json` ergänzen (`"slug": {"a": Avatar-ID, "i": "UI_AvatarIcon_Name"}`, Quelle: EnkaNetwork/API-docs `store/characters.json`), `wir-vNN` hochzählen.

## Genshin Hub – Etappe C: Tierliste, Meta-Teams, Figuren-Detail (08.12.2026, wir-v168)
- **Neu im Hub:** Reiter **Tierliste** (Tiers SS–D, Filter Haupt-DPS/Sub-DPS/Support/Heiler, „Nur meine“), **Meta** (Teams mit „x/4 da“, Filter „Mind. 3 von 4 da“, Button **Team übernehmen** legt Team samt Checkliste an, fehlende Figuren stehen vorn, dazu Aufgaben „Beste Waffe“ und „Set“) und **Figuren-Detail** (Antippen einer Figur): beste Waffe, Alternativen nach Sternen, Artefakt-Sets, Hauptwerte, Substat-Reihenfolge, Talent-Reihenfolge, passende Teams – und, wenn die Figur im Schaukasten ist, **Vergleich** mit dem eigenen Build (Waffe, Sets, Hauptwerte, Krit/Aufladung, Talente).
- **Daten:** `app/genshin/meta.json` (Kopf: `patch`, `date`; Blöcke `chars`, `newchars`, `teams`, `weapons`, `sets`). Die App zeigt „Stand: Patch X, Datum“ und weist darauf hin, dass Tierlisten Meinungen sind. Keine Datenbank-Änderung, keine neuen Server-Routen (Übernehmen nutzt `/api/wir/gi/team`). Bilder von Waffen/Sets laufen über den vorhandenen Bild-Zwischenspeicher.
- **Grenzen (ehrlich):** Daten stammen aus Zusammenfassungen mehrerer Quellen, nicht Zeile für Zeile geprüft. Teams haben meist nur Rollen-Hinweise statt Rotation. Neue Figuren (`newchars`) haben noch keine Bilder (Buchstaben-Kreis), bis ihre Icon-Namen in `app/genshin/icons.json` stehen. Einige Sets sind nur 2er-Boni ohne Bild.
- **Pflege beim nächsten Patch:** 1) neue Daten in `app/genshin/meta.json` eintragen (`patch`, `date` ändern; neue Figur: Eintrag in `chars` – und in `app/genshin-data.js` `raw` –, Waffen/Sets in die Blöcke `weapons`/`sets` mit deutschem Namen `n` und Bild-Name `i`, z. B. `UI_EquipIcon_…`/`UI_RelicIcon_…`). 2) `node dev/gi-meta-check.js` ausführen (prüft Verweise auf Figuren, Waffen, Sets, Teams; „Platzhalter“-Hinweise bei Sets ohne Bild sind ok). 3) Bild-Namen neuer Figuren in `app/genshin/icons.json` (Quelle: EnkaNetwork/API-docs `store/characters.json`). 4) `wir-vNN` in `app/sw.js` hochzählen, committen, pushen.
- **Sicherung/Rücksetz-Weg:** keine Daten betroffen. Zurück: `git checkout vor-genshin-hub -- app/genshin-hub.js app/genshin-hub.css app/index.html app/sw.js` (oder die Dateien aus dem Stand davor) und `const CACHE` hochzählen; kein reset/force.
- **Härtung (nach Sicherheitsprüfung, wir-v169):** Bild-Abrufe zu Enka je Person 120/Minute (insgesamt 240), Fehlschläge 10 Min. gemerkt, nur echte PNG-Dateien, `nosniff`; UID-Abruf höchstens alle 15 Sek. je Person (auch nach Fehlern oder bei anderer UID); „erledigt“ nur bei echtem `true`.

## Genshin: fehlende Figuren, Bilder, Tierliste nach game8 (08.12.2026, wir-v170)
- **Neu:** 18 Figuren (Vesna, Mitya, Valeriy, Odette, Columbina, Zibai, Linnea, Nicole, Varka, Durin, Lohen, Jahoda, Prune, Illuga, Sethos, Kujou Sara, Reisender Kryo, Sandrone) stehen jetzt in `app/genshin-data.js` (Tracker-Auswahl) und – wo Enka ein Bild hat – in `app/genshin/icons.json` (`UI_AvatarIcon_<Name>`; **Sandrone hat noch kein Bild**, zeigt den Anfangsbuchstaben). Alyosha hat jetzt Waffe Schwert + Bild.
- **Tierliste:** Stufen in `app/genshin/meta.json` auf game8 „7.2 Tier List“ (Dez. 2026) umgestellt, neue Stufe **A+** (Hub: `TIERS`, CSS `.gh-t-Ap`). Rolle (Main/Sub/Support) wie in meta.json. Teams unverändert (passen zu game8 „Best Team Comps“). `node dev/gi-meta-check.js` prüft.
- **Datenbank:** keine Schema-Änderung. Daniels `genshin_data`-Zeile (63 Figuren aus Screenshots) einmalig per sqlite angelegt, IDs der Neuen zeigen auf die echten Einträge.
- **Rücksetz-Weg:** `git checkout vor-genshin-daten -- app/genshin app/genshin-data.js app/genshin-hub.js app/genshin-hub.css app/sw.js dev/gi-meta-check.js`.

## Genshin Hub: Datenbank, Builds, Tier List, Best Teams, Tools (08.12.2026, wir-v171)
- **Neu (nur Frontend, keine Schema-Änderung):** Hub-Leiste jetzt Übersicht · Builds · Tier List · Best Teams · Datenbank (Characters/Weapons/Artifacts) · Tools · Wunsch-Teams. Neue Dateien `app/genshin-db.js`, `app/genshin-db.css`, Daten `app/genshin/items.json` (2,6 MB, wird erst beim Öffnen der Datenbank geladen; der Service Worker legt sie beim ersten Abruf ab, nicht im Vorab-Paket). Der Hub (`genshin-hub.js`) stellt dafür `window.GH_X` bereit; die alte Tierliste/Meta-Ansicht/Detail-Sheet sind dort entfallen.
- **Figurenseite:** links Bild/Titel/Werte, rechts Build (Waffen-Rangliste mit Platz-Badges, Sets, Hauptwerte, Substats, Talent-Priorität, Ziele, Vergleich mit Schaukasten), Best Teams, Talente, Konstellationen, Material. Waffen (R1–R5, „Genutzt von“) und Artefakte (2er/4er, 5 Teile, „Genutzt von“) mit Detailseiten. Teams lassen sich als Wunsch-Team übernehmen. „Im Besitz“-Abzeichen aus Tracker + Schaukasten. Tools: Aufstiegs-Rechner (Figur: Aufstieg + Talente, Waffe: Aufstieg).
- **Daten austauschen:** `meta.json` (Tier/Teams/Builds) und `items.json` einfach ersetzen, die Anzeige liest alles aus den Dateien (Tier-Reihenfolge aus `meta.tiers` oder aus den Werten; unbekannte Tiers/Rollen werden trotzdem gezeigt). Danach `node dev/gi-meta-check.js` und `wir-vNN` hochzählen.
- **Bilder:** weiter über den Server-Zwischenspeicher (`/api/wir/gi/img/…`, Enka). Bei Fehlschlag bis zu 2 Wiederholungen; zu große Figurenbilder (>3 MB, z. B. Columbina) fallen auf das Symbol zurück.
- **Bekannte Lücken:** Reisende ohne Texte/Talente, Mannekina ohne Daten, Sandrone ohne Bild, einige Sets ohne Bild (Symbol), Figuren ohne Tier unter „ohne Wertung“. Besitz per Schaukasten fehlt für Figuren, deren Enka-ID noch nicht in `icons.json` steht.
- **Sicherung:** `/home/pingu/backups/vor-genshin-datenbank-2026-12-08/`. **Rücksetz-Weg:** `git checkout vor-genshin-datenbank -- app/genshin-hub.js app/index.html app/sw.js app/genshin/icons.json` und die neuen Dateien `app/genshin-db.js`, `app/genshin-db.css`, `app/genshin/items.json` löschen (kein reset/force).

## Genshin: neue meta.json eingespielt, game8-Tiers behalten (08.12.2026, wir-v172)
- `app/genshin/meta.json` ersetzt durch die Datei aus „Claude outputs“ (neu: Figur Tsaritsa nur mit Rollen-Tiers T0–T5 aus genshin-build, Felder `tierSource`, `teamsPro`, je Figur `tiers`). Diese neuen Felder zeigt die App noch nicht an; `tier` je Figur bleibt die game8-Wertung von wir-v170 (A+ usw.), Tsaritsa ohne Tier (nicht bei game8).
- Keine Datenbank-Änderung, kein neues Backup nötig (Vor-Stand: `vor-genshin-datenbank` / Backup vom selben Tag). **Rücksetz-Weg:** `git checkout vor-genshin-datenbank -- app/genshin/meta.json app/sw.js`.

## Genshin Hub: T0–T5-Tierliste und Pro-Teams (08.12.2026, wir-v173)
- **Tier List:** oben Umschalter „game8“ / „genshin-build (T0–T5)“. genshin-build zeigt je Rolle (On-Field, Sub-DPS, Support; Feld `chars[].tiers` in `meta.json`) Spalten T0 bis T5 (inkl. T0.5/T1.5); ohne Rollenfilter zählt je Figur die beste Rolle, darunter Rolle und Konstellation (z. B. „Sub · C0“). Die Figurenseite zeigt beide Wertungen.
- **Best Teams:** Umschalter „Kuratiert“ / „Pro-Teams“ (Feld `teamsPro`, 643 Teams): Suche, Filter Element (der Hauptfigur) und Reaktion, „Mind. 3 von 4 da“, Karten mit Rollen und Alternativen, „Als Wunsch-Team übernehmen“ (nicht bei Teams mit unbekannter Figur, z. B. „Danica“).
- Nur Frontend, keine Datenbank-Änderung. **Rücksetz-Weg:** `git checkout vor-genshin-tiers-pro -- app/genshin-db.js app/genshin-db.css app/sw.js`.

## Telefon-Status in den Einstellungen (08.12.2026, wir-v174)
- **Neu:** In Einstellungen die Karte **„📞 Telefonieren“** mit Schalter „Ich kann telefonieren“. Aus = „kann nicht telefonieren“ (Standard, solange nichts eingestellt ist). Der Status bleibt, bis man ihn umstellt. Bei jeder **Änderung** bekommt die andere Person einen Push („📞 Daniel kann telefonieren“ / „📵 … kann gerade nicht telefonieren“); gleicher Status nochmal = kein Push. Unter dem Schalter steht der Status der anderen Person (live).
- **Technik:** `app/call-status.js`, Route `POST /api/wir/call` in `pb_hooks/wir_call.pb.js` (Person kommt aus dem Login, nur `true`/`false` erlaubt, mindestens 3 Sek. Abstand), Push über `push_queue` (Art `online`, öffnet die Startseite – keine Änderung am Dienst `wir-push` nötig).
- **Datenbank:** `pb_migrations/1796800000_wir_call_status.js` – nur neu: Collection `call_status` (user, can, since). Lesen: Angemeldete; Schreiben nur über die Route.
- **Sicherung:** vorher Git-Tag `vor-telefonstatus` + DB-Backup nach `/home/pingu/backups/vor-telefonstatus-2026-12-08/` (wie im Workflow).
- **Rücksetz-Weg:** `git checkout vor-telefonstatus -- app/index.html app/sw.js` (Karte verschwindet), danach `const CACHE` hochzählen; Route/Tabelle bleiben unschädlich (kein reset/force).

## Home-Knöpfe „Schreiben“ 💬 und „Telefonieren“ 📞 (09.12.2026, wir-v175)
- **Neu:** Auf Start neben der Uhr zwei runde 3D-Knöpfe (ersetzen den Schalter in den Einstellungen). **Kurz tippen:** Rand blitzt grün, Knopf bleibt oben, die andere Person bekommt „kann kurz schreiben/telefonieren“. **Halten (½ Sek.):** Knopf bleibt unten mit grünem Rand, Push „kann ab jetzt schreiben/telefonieren“ (nur bei Änderung). **Unten + einmal tippen:** Knopf geht wieder hoch (kein Push). Zustand bleibt auch nach dem Neuladen.
- **Technik:** `app/call-status.js`, `app/call-btns.css`, Route `POST /api/wir/call` (`kind` call|chat, `mode` ping|on|off; alt `{can}` bleibt gültig), `pb_hooks/wir_call.pb.js`. Push über `push_queue` (Art `online`, kein Eingriff in `wir-push`). Tipp-Push höchstens alle 8 Sek.
- **Datenbank:** `pb_migrations/1796900000_wir_call_chat.js` – nur neu: Feld `chat` in `call_status` (`can` = Telefon).
- **Rücksetz-Weg:** `git checkout <vorheriger Stand> -- app/index.html app/sw.js` (Knöpfe verschwinden), danach `const CACHE` hochzählen; Route/Feld bleiben unschädlich (kein reset/force).

## Weiche Aktions-Knöpfe (09.12.2026)
- **Neu:** `app/neu-knoepfe.css` – Neumorphism-Look (erhaben, beim Antippen eingedrückt) nur für echte Aktions-Knöpfe (`.st-ask`, `.love-send`, `.mem-btn`, `.pack-btn`, `.ping-btn`, `.back-btn`, `.seg`, `.wz-need`, `.logout`); Karten, Listen, Kacheln und untere Leiste bleiben im Glas-Stil. Hell bzw. dunkle Variante je Farbwelt über `--nm-*`.
- **Neuer Knopf in den Look aufnehmen:** Klasse in der Selektor-Liste (zweimal: Normal und `:active`) ergänzen, `wir-vNN` hochzählen. **Rücksetz-Weg:** `git checkout <Stand davor> -- app/index.html app/sw.js` (Datei bleibt ungenutzt), `const CACHE` hochzählen. Keine Datenbank.


## Tab-Leiste nur auf Hauptseiten + Spiele-Balken mit Untermenü (wir-v180)
**Neu:** Die untere Leiste erscheint nur auf den 5 Hauptseiten; auf Unterseiten (`.sub`) ist sie weg, dort gilt der Zurück-Pfeil oben links (geht immer eine Seite zurück, `shared/ui.js` setzt `body.in-sub`). Spiele: pro Spiel ein breiter Balken mit Bild (`app/spiele/*.svg` = Twemoji, Lizenz CC-BY 4.0, © Twemoji-Autoren); Tipp auf einen Balken öffnet das Untermenü `s-gamemenu` (Spielen, Partner einladen, Statistik, Verlauf; `spiele-menu.js/.css`). „Spielen“/„Partner einladen“ lösen den alten Karten-Klick aus, die Spiele selbst blieben unverändert. Genshin-Balken gehen direkt in ihre Seite.
**Datenbank:** keine Änderung (Verlauf liest bestehende Sammlungen mit den vorhandenen Leseregeln).
**Sicherung:** nur Code, kein Backup nötig.
**Rücksetz-Weg:** `git checkout vor-spiele-balken -- app shared` (oder die Dateien aus dem Commit davor), danach `wir-vNN` hochzählen. Kein reset/force.

## Tab-Leiste: Ball gleitet statt zu springen (wir-v181)
**Neu:** `app/nav.js`: Ball und Mulde rollen mit einer überschwingungsfreien Feder zum gewählten Reiter (kein Hüpfen, Stauchen, Strecken). Gilt auch im Leistungsmodus; nur „Bewegung reduzieren“ (System) wechselt sofort. **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout aa6b525 -- app/nav.js`, danach `wir-vNN` hochzählen. Kein reset/force.

## Sudoku: richtige Zahlen gesperrt (wir-v182)
**Neu:** `app/games.js` (`sdLocked`): richtig eingetragene Zahlen lassen sich nicht mehr überschreiben oder löschen, nur über Rückgängig. Gilt nur, wenn „Fehler anzeigen“ an ist (sonst würde die Sperre Fehler verraten). **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout aa6b525 -- app/games.js`, danach `wir-vNN` hochzählen. Kein reset/force.

## Leistungsmodus entfernt, App insgesamt flüssiger (wir-v183)
**Neu:** Der Schalter „Leistungsmodus“ in den Einstellungen ist weg. Stattdessen gilt dauerhaft `app/schlank.css`: kein Weichzeichner hinter Karten (`backdrop-filter`), kein Blur auf dem Hintergrund, kein Schatten-Filter an der Tab-Leiste, kürzere Seitenwechsel (0,2 s), sofortiges Antippen (`touch-action:manipulation`). Die Zuhause-Ansicht behält ihre eigene automatische Sparlogik. **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout f800deb -- app/index.html app/sw.js` und `schlank.css` aus dem Link in index.html/sw.js entfernen, danach `wir-vNN` hochzählen. Kein reset/force.

## Winter-Update (wir-v184)
**Neu:** Weihnachtliche Deko mit freigestellten Bildern aus Daniels Sammlung (`app/winter/*.webp`; Motive ohne Sanrio/Hello Kitty): kleine Figur im Kopf der 4 Hauptseiten (Schneemann, Baum, Rentier, Pinguin), Schnee auf den Spiele-Balken, sehr blasse Schneeflocken im Hintergrund, Zuckerstange an „Zu zweit“. Ein/Aus: Einstellungen → „Winter-Deko“ (Standard an, pro Gerät). Dateien: `winter.css`, `winter.js`. **Hinweis:** Die Bilder sind fremde Zeichnungen und liegen im öffentlichen Repo; bei Bedarf Ordner `app/winter` entfernen. **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout 2291620 -- app/index.html app/sw.js`, danach `wir-vNN` hochzählen. Kein reset/force.

## Farbwelt des Partners als Punkt (wir-v185)
**Neu:** In den Einstellungen → Farbwelt zeigt ein kleiner Punkt in der Herzfarbe des Partners, welche Farbwelt er gewählt hat. Wählt ihr dieselbe, erscheinen zwei Punkte nebeneinander (Partner + du, jeweils in der Herzfarbe). Aktualisiert sich live. `shared/look.js` (`paintDots`), `shared/base.css` (`.sw-dots`). **Datenbank:** keine (liest `users.theme`, wie bisher geladen). **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout 2291620 -- shared/look.js shared/base.css`, danach `wir-vNN` hochzählen. Kein reset/force.

## Winter: Lichterkette + fallender Schnee; Zurück-Pfeil überall (wir-v186)
**Neu:** Winter-Deko jetzt kräftiger: Lichterkette oben (über der Kopfzeile) und fallender Schnee im Hintergrund (nur transform/opacity, 24 Flocken, bei „Bewegung reduzieren“ statisch). Abschalten: Einstellungen → Winter-Deko. **Fix:** Seiten ohne Tab-Leiste und ohne eigenen Zurück-Pfeil (Adventskalender) bekommen automatisch einen schwebenden Zurück-Pfeil (`shared/ui.js`, `#backFloat`); die Zeichen-Leinwand hat ihren eigenen (`data-own-back`). Alle anderen Unterseiten hatten schon einen Pfeil (geprüft). **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout 854f441 -- app shared`, danach `wir-vNN` hochzählen. Kein reset/force.

## Winter: Advent-Lichterkette im Hintergrund, Schnee auf Herz und Knöpfen (wir-v187)
**Neu:** Die Lichterkette ist jetzt dieselbe wie im Adventskalender (gleiche Kurven, gleiche Sterne `#av-st`), vier Stränge quer über den Hintergrund hinter den Karten (`app/winter.js`/`winter.css`). Schnee liegt auf dem Herz (beide Hälften) und den zwei runden Knöpfen auf Start. Abschalten: Einstellungen → Winter-Deko. **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout c700d0f -- app/winter.js app/winter.css app/sw.js`, danach `wir-vNN` hochzählen. Kein reset/force.

## Winter: Schnee auf Karten in der ganzen App (wir-v188)
**Neu:** `app/winter.js` setzt auf alle Karten, Blöcke und größeren Knöpfe (Selektorliste `SNOW`, auch in Lernen, Sudoku-Brett, Einstellungen, Spiele-Menüs) die Klasse `wd-sn`; `winter.css` zeichnet daraus per `::before` eine Schneehaube (zufällige Lage). Übersprungen werden kleine Elemente (< 130×46 px), Kopf-/Tab-Leiste und Elemente, die schon ein `::before` haben. Neue Inhalte werden automatisch erfasst (MutationObserver, Klick, Seitenwechsel; entprellt). Abschalten: Einstellungen → Winter-Deko. **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout 52a43c7 -- app/winter.js app/winter.css app/sw.js`, danach `wir-vNN` hochzählen. Kein reset/force.

## Winter: eigener Schnee, passt sich dem Objekt an (wir-v189)
**Neu:** Statt Bild-Hauben zeichnet `app/winter.js` (`snowSvg`) für jedes Objekt (Karten, Spiele-Balken, runde Knöpfe, Brett, Herz-Hälften) eine eigene Schneehaube als SVG: passt zu Breite und Rundung des Objekts, unten mit Wülsten und Tropfen (zufällig je Objekt), mit Schatten auf dem Objekt. `winter.css` zeigt sie als `::before`. Die Bilder `schnee2.webp` werden nicht mehr benutzt (Ordner `app/winter` bleibt für Figuren/Flocken). **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout 132e045 -- app/winter.js app/winter.css app/sw.js`, danach `wir-vNN` hochzählen. Kein reset/force.

## Winter: dezenterer Schnee, wechselnde Muster (wir-v190)
**Neu:** `app/winter.js`: nicht mehr jedes Objekt hat Schnee. Zufällig je Objekt: ca. 30 % ohne, sonst volle Haube, nur links, nur rechts, mittig oder nur eine Ecke; Haube etwas flacher. Entscheidung bleibt pro Objekt gleich (`wd-no` / `wd-sn`). **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout a5ec95b -- app/winter.js app/sw.js`, danach `wir-vNN` hochzählen. Kein reset/force.

## Winter: natürlicherer Schnee, Herz mit echter Kontur (wir-v191)
**Neu:** `app/winter.js`: Schneehauben aus weichen Halbkreis-Wülsten mit wenigen Tropfen, Farbverlauf (weiß → bläulich), heller Oberkante und Schatten auf dem Objekt, ohne harten Rand. Auf dem Herz liegt der Schnee direkt in dessen SVG (`.wd-hs`) und folgt der echten Herzkontur samt Mulde in der Mitte. **Datenbank:** keine. **Sicherung:** nicht nötig. **Rücksetz-Weg:** `git checkout c302e42 -- app/winter.js app/winter.css app/sw.js`, danach `wir-vNN` hochzählen. Kein reset/force.

## Kartenspiel »Fragen« (wir-v196)
Durchgemischte Karten für Ida & Daniel unter Spiele → „Kartenspiel“: 150 Gesprächskarten (Wer würde eher, Ich hab noch nie, Rate mal, Erzähl mal, Tiefgang, Wir zwei) plus 24 Trinkkarten (Chip 🍻, standardmäßig aus). Rein im Gerät (`app/fragen.js`, Styles am Ende von `app/games.css`), kein Server, keine Migration.
Rücksetzen: `Fragen zurück auf den alten Stand: `git checkout vor-kartenfragen2 -- app/fragen.js`; Spiel ganz entfernen: `git checkout vor-kartenfragen -- app/index.html app/sw.js app/games.css && git rm -f app/fragen.js``, dann `sw.js`-Cache hochzählen, commit, push.

## Nachzeichnen (Spiele → Nachzeichnen, wir-v195)
Kamera-Livebild mit durchscheinender Vorlage (Deckkraft, Umriss, Grau, Spiegeln, Sperren). Rein im Browser, kein Schema, kein Server-Teil. Dateien: `app/trace.js`, `app/trace.css`, `app/spiele/trace.svg`, Karte in `index.html`/`spiele-menu.js`.
Zurücksetzen: `git checkout vor-nachzeichnen -- app/index.html app/spiele-menu.js app/sw.js` und die drei neuen Dateien löschen; sw-Version danach erhöhen.

Nachzeichnen v196: Vollbild, Menü als hochwischbares Panel. Zurücksetzen wie oben (Tag vor-nachzeichnen).

Nachzeichnen v199: Zoom-Knöpfe im Menü (0,5× / 1× / 2× / 3× / 5×). Echter Kamera-Zoom, wenn das Gerät ihn kann (0,5× nur bei Weitwinkel), sonst digital ab 1×. Kein Schema/Server. Zurücksetzen: `git checkout vor-trace-zoom -- app/index.html app/trace.js app/sw.js`; sw-Version danach erhöhen.

## Pillen-Erinnerung für Ida (Kachel „Pille“, wir-v197)
- Ab 20 Uhr (Berlin) jede Stunde Push „💊 Pille?“ an Ida, bis sie „Ja“ bestätigt; Popup (deckend, Ja/Nein) beim App-Öffnen, „Nein“ = 1 h Pause. Kalender mit Häkchen sehen beide. Collection `pille_log`, API `/api/pille`, Cron `wir_pille`.
- Rücksetzen: `git checkout vor-pille -- app pocketbase/pb_hooks push` (kein reset/force); `pille_log` bleibt als ungenutzte Tabelle.

## Ibu senden (11.12.2026, wir-v198)
**Neu:** In „Wir zwei“ (neben „Ich brauche dich“) der Knopf „Ibu senden 💊“ (`app/ibu.js`, `app/ibu.css`, kein neuer Reiter). Die andere Person bekommt einen Push („💊 <Name> hat dir eine Ibu geschickt“, Art `ibu` in `push_queue`, Dienst `wir-push`). Beim Öffnen/Sichtbarwerden der App und per Realtime läuft eine kleine Katze durch die App (Overlay mit `pointer-events:none`, nur die Tablette nimmt Berührungen an): Finger auf die Tablette = Kuss + Herzen, dann läuft sie raus. Ohne Berührung läuft sie nach 45 s von allein raus und kommt beim nächsten Öffnen wieder (solange die Ibu nicht älter als 24 h ist und kein Kuss erfolgte). `prefers-reduced-motion`: nur Ein-/Ausblenden. Bilder: `app/assets/ibu/{kopf,koerper,schwanz}.webp` (im Service-Worker-Precache).
**Datenbank:** Migration `1797100000_wir_ibu.js` (nur additiv): Collection `ibus` (from, to, shown_at, kissed_at, created). Lesen nur Absender/Empfänger, Anlegen nur als man selbst, Ändern nur der Empfänger, Löschen durch Nutzer nicht möglich. Hook `pb_hooks/wir_ibu.pb.js`: from/to serverseitig erzwungen, höchstens 1 Ibu pro 10 Minuten und Absender (429), `shown_at`/`kissed_at` nur einmal und mit Serverzeit. `push/index.js`: Art `ibu` öffnet „Start“.
**Sicherung:** Tag `vor-ibu`, DB-Backup `/home/pingu/backups/vor-ibu-2026-12-11/`. **Rücksetz-Weg:** `git checkout vor-ibu -- app/index.html app/sw.js push/index.js pocketbase/ANLEITUNG.md`, dann `app/ibu.js`, `app/ibu.css`, `app/assets/ibu/`, `pocketbase/pb_hooks/wir_ibu.pb.js` löschen, committen. Die Collection `ibus` bleibt unschädlich bestehen (Migration nicht löschen, sonst läuft sie nicht rückwärts).

## Schach lernen (13.12.2026, wir-v200)

**Neu:** Spiele → „Schach lernen“ (🎓). Lernpfad je Person (Ida: „Schach von Null“, 8 Lektionen; Daniel: „Taktik-Training“, 5 Lektionen; Pfad wechselbar), **Tagesrätsel** mit Streak, **Extra-Rätsel** mit 4 Stufen (steigt/sinkt automatisch nach den letzten Ergebnissen), Links zu „Gegeneinander“ und „Gegen KI“. Außerdem ist die Kachel **Schach (Duell)** wieder sichtbar (`'chess'` aus `HIDDEN_GAMES` in `app/games.js` entfernt).

**Inhalte:** `app/lib/schach-lektionen.json` und `app/lib/schach-raetsel.json` (320+ Rätsel: Matt in 1, Matt in 2, Gratis-Figur, Gabel). Erzeugt und geprüft per `node dev/schach-lektionen.js` und `node dev/schach-raetsel.js [art]` (jede Lösung mit chess.js nachgerechnet). Code: `app/schach-lernen.js`, `app/schach-lernen.css`, Screen `#s-chesslearn` in `app/index.html`.

**Datenbank:** keine Änderung. Fortschritt (erledigte Lektionen, Streak, Stufe) liegt nur im Browser (`localStorage`, Schlüssel `wir-schach-lernen-<nutzer>`), also pro Gerät.

**Sicherung:** nicht nötig (kein Schema, keine Daten). Git-Tag `vor-schach-lernen` (lokal gesetzt, Push vom Cloud-Sitzungs-Proxy scheiterte).

**Rücksetz-Weg:** `git checkout vor-schach-lernen -- app/index.html app/games.js app/sw.js` und die neuen Dateien (`app/schach-lernen.*`, `app/lib/schach-*.json`) löschen; danach `CACHE` in `app/sw.js` hochzählen.


# Einkaufsliste: Bilder, Menge, Preise 14.12.2026 (Wir `wir-v201`)
| Was | Wie |
|---|---|
| **Bilder** | Jeder Artikel (Katalog, Suche, Liste) zeigt ein passendes Bild von der deutschen Wikipedia (Suche nach dem Namen), solange keins da ist oder keins gefunden wird das Emoji. Im Gerät gemerkt (`wir-gr-img1`). |
| **Zeile antippen** | Öffnet „Bearbeiten“: Name, Menge, Packung (z. B. 1000 g), Preis je Stück, Bild wechseln (🔄). Der Kreis links = gekauft. |
| **Summe** | Unter der Liste: „Geschätzt 9,60 €“ (Menge × Preis aller offenen Artikel), dazu „n ohne Preis“. |
| **Schnell tippen** | In der Suche z. B. `4x Skyr 1000g 2,40€` → neuer/vorhandener Artikel mit Menge 4, Packung 1000 g, Preis 2,40 €. Bereits auf der Liste + nochmal antippen = Menge +1. |

**Datenbank (nur additiv):** `pb_migrations/1797200000_wir_einkauf_preise.js` – `grocery_entries.qty`, `.price`, `.img` (nur `https://upload.wikimedia.org/…`), `grocery_custom.img`. `spec` bleibt die Packungsgröße.
**Sicherung:** vor dem Deploy Backup nach `/home/pingu/backups/vor-einkauf-preise-<Datum>/` (Workflow oben).
**Zurück:** `git checkout vor-einkauf-preise -- app/grocery.js app/index.html app/style.css app/sw.js` (die neuen Felder bleiben ungenutzt in der DB, schaden nicht).

**Nachtrag `wir-v202`:** Wikipedia liefert Vorschaubilder von `thumb.wikimedia.org` (mit `?utm_…`). Die App erlaubt jetzt beide Hosts, schneidet den Query-String ab und merkt sich Bilder neu (`wir-gr-img2`). Migration `1797300000_wir_einkauf_img_host.js` passt das Muster der `img`-Felder an (beide Hosts, bis 500 Zeichen). Zurück: `git checkout vor-einkauf-preise -- app/grocery.js app/sw.js`.

# Tetris + Snake neu gestaltet 14.12.2026 (Wir `wir-v203`)

| Wo | Was |
|---|---|
| **Spiele → Denkspiele → 🧱 Tetris** | Neu, nur im Gerät (kein Server, keine Coins, Rekord lokal). Tippen = drehen, ziehen = bewegen/schneller, nach unten schnippen = fallen lassen; Knöpfe und Tastatur (Pfeile, Leertaste, P). Geisterstein, nächster Stein, Level alle 10 Reihen. |
| **Snake** | Neu gezeichnet (runde Schlange mit Glanz, Zunge, leuchtendes Herz), Wischen jetzt auf dem ganzen Bildschirm (Schwelle kleiner), größere Pfeiltasten, etwas gemächlichere Startgeschwindigkeit. Server/Wertung unverändert. |

**Datenbank:** keine Änderung, keine Sicherung nötig.
**Zurück:** `git checkout vor-tetris -- app && git rm -q app/tetris.js app/spiele/tetris.svg && git commit -m "Zurück vor Tetris" && git push`.

## Tägliche Frage + Fragen-Arten (14.12.2026, wir-v204) – in wir-v207 wieder entfernt (Dateien fthemen.*, Collection daily_answers bleibt ungenutzt)
**Neu im Spiele-Tab (ganz oben):** Filter „Du bist dran / Beantwortet / Abgeschlossen“, Reihe „Kategorien“ (Gespräch, Wer würde eher?, Das oder das, Was magst du lieber?, Ja oder Nein), „Tägliche Aktivität“ mit Serie und Countdown. Darunter unverändert die Spiele. 96 Fragen in 24 Unterthemen (8 Themen). Tippen öffnet die Unterthemen, Antworten Schritt für Schritt, danach Vergleich beider Antworten.
- Dateien: `app/fthemen.js`, `app/fthemen.css` (nur Spiele-Tab, nichts Bestehendes geändert), `sw.js` wir-v204.
- Datenbank: neue Collection `daily_answers` (`pb_migrations/1797400000_wir_fragen.js`, additiv). Nur eigene Antworten anlegbar/änderbar. Fehlt sie noch, zeigt die Karte „BALD DA“.
- Fragenliste: Position = Frage-ID, nur hinten anhängen, nie umsortieren.
- **Rücksetz-Weg:** `git checkout vor-fragen -- app/index.html app/sw.js`, `git rm app/fthemen.js app/fthemen.css`, committen. Die Collection kann bleiben (stört nicht).

## Design-System Hell/Dunkel (14.12.2026, wir-v205)
**Neu:** nur noch zwei Farbwelten (Hell, Dunkel), flache getönte Karten, Pill-Navigation, Inter, Spiele als Reihen. Alte Farbwelten werden umgemappt (gluehwein/mondnacht/glut/rosenacht/aurora → Dunkel, übrige → Hell). Winter-Deko bleibt als Schalter in den Einstellungen, ist jetzt standardmäßig **aus**.
- Dateien: `app/ds.css` (zuletzt geladen), `shared/base.css` (Hell/Dunkel-Variablen), `shared/look.js`, `app/index.html`, `app/games.css` (Brettfarben), `app/winter.js`, `sw.js` wir-v205. Datenbank: keine Änderung (`users.theme` ist Text).
- **Rücksetz-Weg:** `git checkout vor-design -- app shared` und committen (alte Farbwelten kommen zurück, `users.theme` bleibt gültig).

# Asset-Bibliothek 14.12.2026 (Wir `wir-v208`)

| Wo | Was |
|---|---|
| `app/assets/phosphor/` | 46 Phosphor-Icons (MIT) je Regular + Duotone als SVG, Lizenz `LICENSE.txt` |
| `app/assets/phosphor-sprite.svg` | alle als Sprite: `<svg class="ph"><use href="/assets/phosphor-sprite.svg#ph-heart-duo"/></svg>` |
| `app/assets.css` | `.ph` (Icon, nimmt Textfarbe) und `.banner-wave` (Banner mit Welle, Farbwelt-Variablen) |

Noch nirgends eingebaut, nur bereitgestellt. **Datenbank:** keine Änderung.
**Zurück:** `git checkout vor-assets-phosphor -- app pocketbase/ANLEITUNG.md && git rm -rq --cached app/assets app/assets.css 2>/dev/null; git commit -am "Zurück vor Assets" && git push` (neue Dateien ggf. von Hand löschen).

# Poker-Kartenbilder 14.12.2026 (Wir `wir-v209`)

| Wo | Was |
|---|---|
| `app/assets/karten/` | Kenney „Playing Cards Pack“ (CC0, `LICENSE.txt`): 52 Karten + Rückseite als PNG (Pixel-Stil, 64 px) |
| `app/poker.js` | `card()` zeigt Bilder statt Text-Karten (`.pcard.kn`), nur Poker; Blackjack unverändert |
| `app/casino.css` | `.pcard.kn` (pixelated, Schatten per `drop-shadow`) |

**Datenbank:** keine Änderung. **Zurück:** `git checkout vor-poker-karten -- app/poker.js app/casino.css app/sw.js` (Bilder dürfen liegen bleiben), committen, pushen.

**Nachtrag `wir-v210`:** Blackjack (`app/casino.js`, `cardEl()`) nutzt dieselben Kartenbilder wie Poker. **Zurück:** `git checkout vor-blackjack-karten -- app/casino.js app/sw.js`, committen, pushen.

# 3D-Deko „Zum Drehen“ 14.12.2026 (Wir `wir-v211`)

| Wo | Was |
|---|---|
| **Wir zwei → Zum Drehen** | Karte mit drehbarem 3D-Modell (Herz, Katze, Geschenk, Torte), Umschalter darunter |
| `app/deko3d.js` | lädt `model-viewer` erst, wenn die Karte sichtbar wird (nicht im SW-Shell, ≈1 MB) |
| `app/lib/model-viewer.min.js` | Google model-viewer 4.0.0 (Apache-2.0) |
| `app/assets/3d/*.glb` | Modelle von poly.pizza, alle CC0 (`CREDITS.txt`) |

**Datenbank:** keine Änderung. **Zurück:** `git checkout vor-3d-deko -- app/index.html app/assets.css app/sw.js`, `git rm -q app/deko3d.js`, committen, pushen (Dateien in `app/assets/3d` und `app/lib` dürfen liegen bleiben).

# Anime-Stimmungskatzen 14.12.2026 (Wir `wir-v212`)

| Wo | Was |
|---|---|
| **Start → Stimmungs-Kasten** und **Deine Stimmung** | Steht die Katze auf „Automatisch“, erscheint jetzt eine Anime-Katze passend zur Prozentzahl (nächste von 29 Stufen: 0, 5 … 85, dann 90–100 einzeln). Die 12 Pixel-Katzen bleiben als feste Wahl |
| `app/assets/stimmung/p<Stufe>.webp` | 29 Bilder (aus der Vorlage zugeschnitten, Hintergrund transparent) |
| `app/katzen.js`, `app/a1.css` | `catSrc()`/`stufe()`, weiches Skalieren und breitere Darstellung für die webp-Katzen |

**Datenbank:** keine Änderung. **Zurück:** `git checkout vor-katzen-stimmung -- app/katzen.js app/a1.css app/sw.js`, committen, pushen (Bilder dürfen liegen bleiben).

# Farbwelten Katzennacht + Katzentag 14.12.2026 (Wir `wir-v213`)

| Wo | Was |
|---|---|
| **Einstellungen → Farbwelt** | Zwei neue Welten neben Hell/Dunkel: **Katzennacht** (dunkles Rosa/Violett) und **Katzentag** (hell, Rosa/Lavendel). Palette und Radien aus dem ChatGPT-Design-Blatt. |
| `shared/base.css` | Variablen `html[data-theme="katzennacht"]` / `"katzentag"` + Vorschau-Kreise |
| `app/katzennacht.css` + `app/katzennacht.js` (neu; JS setzt die Anruf-Knöpfe in die Herz-Karte) | Start-Optik: schlafende Katze, Katze am Herz, Glas-Karten, Verlaufs-Button; Bilder über `--kn-img-*` austauschbar |
| `app/img/katze/*.png` | Freigestellte Ausschnitte aus dem Blatt (Katzen, Pfoten, Wolken, Mond …) |
| `shared/look.js`, `app/index.html`, `app/ds.css`, `app/games.css` | neue Namen in der Farbwelt-Liste; Dunkel-/Hell-Regeln gelten auch für die neuen Welten |

Katzentag nutzt eigene helle Katzen (`katze-schlaf-hell.png`, `katze-herz-hell.png`, `pfote-hell.png`, Variablen `--kn-img-*`; `wir-v214`).
**Datenbank:** keine Änderung (`users.theme` ist Text). **Zurück:** `git checkout vor-katzennacht -- shared/base.css shared/look.js app/index.html app/ds.css app/games.css app/sw.js`, `git rm -q app/katzennacht.css`, committen, pushen (Bilder dürfen liegen bleiben). Wer die neue Farbwelt gewählt hat, fällt automatisch auf Hell zurück.

# Katze statt Herzglas, Advent-Kachel weg 14.12.2026 (Wir `wir-v217`)

| Wo | Was |
|---|---|
| **Start (Katzennacht/Katzentag)** | Das Herzglas ist durch das Katze-mit-Herz-Bild ersetzt. Antippen/Halten/Partner-Leuchten laufen unverändert über `#loveHeart`; das Glas-SVG ist nur ausgeblendet (`app/katzennacht.css`). |
| **Start → Kacheln** | Kachel „Advent“ entfernt (`app/index.html`). Der Adventskalender-Screen und die Server-Routen bleiben, nur der Einstieg fehlt. |

**Datenbank:** keine Änderung. **Zurück:** `git checkout vor-katzennacht -- app/index.html` bringt die Advent-Kachel zurück (setzt aber auch den Rest von index.html zurück); besser: Zeile `data-go="s-advent"` aus `git show b48ed37:app/index.html` wieder einfügen. Herzglas wieder: letzten Block „Herzglas ersetzt“ in `app/katzennacht.css` löschen.

## Redesign Startseite, Farbwelten Hell/Dunkel/System (14.12.2026, wir-v198)
- **Was:** neue Startseite nach Referenzbildern (Uhr, „Tage zusammen“, „Date planen“, Stimmungskarte mit Dialog, Herz mit Katze, Schlaf/Aktivität, „Liebe senden“), neue Farbwelten `hell`, `dunkel` und `system` (folgt dem Gerät; gespeichert in `users.theme` bzw. `localStorage wir-theme`), schwebende Glas-Navigation.
- **Dateien:** `app/redesign.css` (Tokens + Layout, zuletzt geladen), `app/redesign.js` (Schlaf/Aktivität, nur manuell, nur auf dem Gerät), `app/katzen.js` (Stimmungsdialog, 11 Stufen), `app/assets/` (Hintergründe, Herz-Katze, Stimmungsbilder), `shared/look.js` (Theme „system“), `app/care.js`, `app/a1.js`, `app/index.html`, `app/sw.js`.
- **Datenbank:** nur additiv – Migration `1797500000_wir_mood_note.js` (moods.note, Text, max. 140, optional).
- **Rücksetz-Weg:** `git checkout vor-redesign-start -- app shared pocketbase/pb_migrations` (kein reset/force). Das Feld `moods.note` darf bleiben.

## Start „WIR-Design-Final“ (14.12.2026, wir-v219)
- **Was:** Start nach TARGET-dark.webp (Hell/Dunkel gleiche Maße): Uhr/Datum, schlafende Katze, „Tage zusammen“, „Date planen“, Stimmungskarte (nur Katze + Prozent, ganze Karte antippbar → Dialog), Liebesherz mit Füllung (Füllstand = min(100 %, Herzen heute / Tagesziel), Standardziel 100, änderbar per `localStorage 'wir-love-goal'` bzw. `window.WIR_LOVE_GOAL`), „Liebe senden“. Neue Katzen: `app/assets/cats/*.png`, `app/assets/moods/mood-000…100.svg`. Alte KI-Bilder (`heart-cat-*.webp`, `moods/*.webp`, `stimmung/`), `redesign.js`, `katzennacht.js` entfernt.
- **Liebe zählen:** unverändert aus `pings` (type love/heart seit 00:00 Berlin). Jeder Klick bekommt eine eigene Record-ID → Wiederholen nach Netzfehler zählt nie doppelt („Nochmal“-Knopf).
- **Dateien:** `app/start.css` (zuletzt geladen), `app/index.html` (Start-Abschnitt), `app/app.js` (Liebe-Block), `app/katzen.js` (Stimmung), `app/sw.js`.
- **Datenbank:** keine Änderung. Schlaf/Aktivität stehen nicht mehr in der Oberfläche der Startseite; keine Daten gelöscht.
- **Rücksetz-Weg:** `git checkout vor-start-final -- app` (kein reset/force).

## Zurückgesetzt auf Stand vor-einkauf-preise (wir-v220)
App und Design wurden auf `vor-einkauf-preise` zurückgesetzt (Datenbank unberührt). Den Stand davor wiederholen: `git checkout vor-zurueck-einkauf -- app shared`, dann `CACHE` in `app/sw.js` hochzählen.


## wir-v221 – Spiele, Winter und Partnerkatzen

Frontend: Snake-Pixelwiese, klassische Schach-SVGs, Sudoku-Papierdesign, dezente Lichterketten und Schneeauflagen, automatische schwarze/weiße Partnerkatzen nach 0–100 %. Keine Schema- oder Hook-Änderungen. Cache wir-v221. Rücknahme: betroffene Dateien aus 89053d0 wiederherstellen, Cache erneut erhöhen und als neuen Commit pushen. Browser- und Live-Prüfung noch ausstehend.


## Tablet, Desktop und matte Farbwelten

Breitbildnavigation ab 768px, optionale Hell Matt/Dunkel Matt Farbwelten pro Nutzer. Keine Schemaänderung. Rücknahme: betroffene Dateien aus dem vorherigen main-Stand wiederherstellen und Cache erneut erhöhen. Browserprüfung ausstehend.


## Ibu-Katzenanimation (wir-v223)
Persönliche SVG-Stimmungskatze und weichere Bewegungen in ibu.js/ibu.css. Keine Änderung an Liebe senden oder Datenbank. Rücknahme: beide Dateien aus vorherigem main wiederherstellen und Cache erhöhen. Browserprüfung offen.


## Wir zwei – Paarübersicht (wir-v224)
Kompakter Profilkopf, Tages- und Liebeszähler, Schnellaktionen, bestehende Stimmungskatzen. Briefe, Fürsorge, Anruf, Zeichnen und Verlauf bleiben erhalten. Keine Datenbankänderung. Rücknahme: index.html, a1.css und katzen.js aus vorherigem main wiederherstellen, Cache erhöhen. Browserprüfung offen.

## Kleine Geheimnisse (wir-v225)

Musiksalon, Wintergarten und Sternwarte bilden zwei Kapitel mit einem gemeinsamen Spielstand. Die App rendert die Geometrie lokal. Fundstücke und zugängliche Räume folgen aus dem Fortschritt. Der Pfeil verlässt das Spiel. Ein Neustart ist erst nach dem Schluss und Bestätigung möglich und gilt für beide.

Die additive Migration 1797600000 legt kg_story mit einem Datensatz an. Angemeldete users lesen den Stand. Nur der Hook POST /api/wir/geheimnisse schreibt Schritt, Revision und letzte Nutzer-ID in einer Transaktion. Keine Coins, keine Änderung bestehender Collections. Realtime mit periodischem Abruf als Rückfall.

Sicherung über das übliche PocketBase-Backup einschließlich kg_story. Der Code vor der Änderung liegt unter vor-kleine-geheimnisse. Zum Rücksetzen die Einbindungen in app/index.html, spiele-menu.js und sw.js anhand dieses Tags zurücknehmen, Cache-Version weiter erhöhen und als neuen Commit ausrollen. Die additive Collection kann unverändert bleiben. Der Deploy kopiert Hooks nur additiv. Bei vollständiger Stilllegung die Route durch einen Hook ohne Routenregistrierung in derselben Datei ersetzen und PocketBase über den regulären Deploy neu starten.

## Kleine Geheimnisse – Blickwinkel und Schriftstücke (wir-v226)

Vertikale Wischbewegungen ändern die Neigung, zwei Finger zoomen. Das Notenheft lässt sich umblättern. Tagebuch, Sternenkarte, Band und Schlussbrief öffnen eigene Leseansichten. Die Datenbank und gemeinsame Spielstände bleiben unverändert. Sicherung ist e81fb29. Zum Rücksetzen app/geheimnisse.js, app/geheimwelt.js und app/geheimnisse.css aus diesem Commit wiederherstellen und mit höherer Cache-Version neu committen.

## Ibu mit Luftkuss (15.12.2026, wir-v227)
Die Partnerkatze bringt die Ibu als Sprite-Animation. Daniel sendet die schwarze Katze und Ida die weiße. Nach Berührung folgt ein Luftkuss mit Herzen. Ohne Berührung bleibt die Ibu nach 45 Sekunden offen. Keine Änderung an Datenbank, Hooks oder Push.

Sicherung und Rücksetz-Weg über Tag `vor-ibu-sprites`. Mit `git checkout vor-ibu-sprites -- app/ibu.js app/ibu.css app/sw.js` zurückholen, Cache-Version auf die nächste freie Nummer erhöhen, testen, committen und auf main pushen. Die beiden unbenutzten WebP-Dateien können liegen bleiben.

## Spielesammlung (15.12.2026, wir-v228)
15 Kacheln mit SVG-Illustrationen, Suche, Zufall, Moduswahl und Favoriten im lokalen Speicher je Benutzer. Herzstadt, Herzspur, Tic Tac Toe und Poker sind wieder sichtbar. Spielstände, Regeln und Datenbank bleiben unverändert. Sicherung per Tag vor-spiele-kacheln. Rücksetzen mit `git checkout vor-spiele-kacheln -- app/fragen.js app/games.js app/index.html app/puzzle.js app/spiele-menu.css app/spiele-menu.js`, Cache hochzählen, testen und als neuen Commit pushen.

## Erinnerungsbuch (15.12.2026, wir-v229)
Erinnerungen öffnet ein gebundenes Fotoalbum. Im Lesemodus Fotos ansehen und blättern. Der Stift schaltet gemeinsame Notizen, Upload und das Raster mit Ordnern und Sortierung frei. Beim Verlassen endet die Bearbeitung. Automatisches Speichern je Bild, bei gleichzeitigem Bearbeiten zählt der zuletzt gespeicherte Text.

Migration 1797700000_wir_album.js ergänzt ausschließlich photos.album_note (optional, 500 Zeichen). Bildunterschrift, Dateien, Autor und Berechtigungen bleiben unverändert. Sicherung des vorherigen Codes per Tag vor-album-buch. Zum Rücksetzen `git checkout vor-album-buch -- app/app.js app/index.html app/sw.js`, Cache auf die nächste freie Version setzen, testen und neu committen. Das zusätzliche Feld einschließlich Notizen bleibt erhalten.

### Albumcover (wir-v230)
Das Herzkatzenmotiv aus der Vorschau bleibt auf dem Einband. Innen zeigt das Album die vorhandenen Erinnerungen ohne vorgegebene Texte. Keine weitere Datenbankänderung. Rückweg zum vorherigen Cover mit `git checkout cc456cf -- app/album.js` und höherer Cache-Version.

## Mein Tag auf Port 8443
Die eigenständige PWA in mein-tag nutzt den Wir-Login mit eigener Sitzung. Private Aufgaben, Buchungen (Cent) und Training (Gramm) liegen in tag_tasks, tag_money und tag_training. tag_access ist schreibgeschützt. Die Migration trägt die einmalig ermittelte Daniel-ID in die Regeln ein. Ohne eindeutigen Treffer bleibt alles gesperrt. Gemeinsame Aufgaben ändern den Erledigt-Status in home_todos. Keine private Antwort im Offline-Cache.

Sicherung über den vorhandenen PocketBase-Backupweg, vor dem Rollout zusätzlich die Datenbank sichern. Rückweg über den Tag vor-mein-tag-privat für deploy/autodeploy.sh als neuen Commit und das gesicherte Demo-Verzeichnis auf Port 8443. Die neuen Tabellen bleiben erhalten. Keine Änderung der Wir-App oder ihrer Cache-Version.

## Mein Tag – Finanzen
Eigener Reiter mit Monats- und Kontofilter, Suchfeld und getrennten manuellen Einträgen. Die additive Collection tag_statements übernimmt die Leseregeln von tag_access. Alle Schreibrechte sind für App-Konten gesperrt. Je Monat und Konto gibt es höchstens einen Auszug. Nur administrativer Import geprüfter Daten, keine PDFs oder Nutzerdaten in Git. Umbuchungen zählen nicht zum externen Geldfluss. Vor Import SQLite-Sicherung außerhalb des Webroots anlegen. Rückweg über den Tag vor-mein-tag-finanzen für mein-tag mit neuem Commit. Die Collection bleibt erhalten.

## Mein Tag – Finanznavigation und CSV-Historie
Eigener Einstieg /finanzen/ und feste Navigation auf Port 8443. Der Deploy kopiert dieselbe Startdatei für beide Routen. Fehlende Monate werden einmalig aus den privaten CSV-Exporten ergänzt. Bestehende Kontoauszüge bleiben vorrangig. Keine Schemaänderung. SQLite-Sicherung vor dem Import außerhalb des Webroots. Rückweg über vor-mein-tag-csv für mein-tag und deploy/mein-tag.sh per neuem Commit. Bei Datenkorrekturen nur ergänzte Monatsdatensätze mit Quelle csv gegen die Sicherung abgleichen.

## Mein Tag – Registrierung der Bankanwendung (wir-v231)
Die zwei öffentlichen Informationsseiten /datenschutz/ und /nutzungsbedingungen/ gehören zur privaten Finanzanwendung. Sie sind bewusst nicht in der Offline-Shell. Die Rückkehrseite auf Port 8443 unter /api/banking/callback/ bleibt im Tailnet und bereinigt die Browseradresse. Noch kein Codeaustausch. Vor echten Bankfreigaben einen serverseitigen Handler mit Zustandsprüfung und ohne Protokollierung der Parameter einsetzen. Keine Datenbankänderung, Sicherung über Git. Rückweg durch Revert des Einrichtungscommits und neue Cache-Version. Die statisch kopierte Rückkehrseite beim Rückbau separat deaktivieren.

### wir-v232 – Mobile Infoseiten
Lange Überschriften auf kleinen Displays umbrechen. Keine Datenänderung. Rückweg über Git-Revert mit Cache-Erhöhung.

### wir-v233 – Sudoku-Design zurück
Das Sudoku-Brettspiel-Design aus Commit 9558f5a (nur CSS in app/games.css) wurde entfernt, Sudoku sieht wieder aus wie vor der ChatGPT-Änderung. Schach-Design bleibt. Keine Datenänderung. Rückweg: `git checkout vor-sudoku-design -- app/games.css app/sw.js` (Cache dann erhöhen).

## Mein Tag – C24-Lesezugriff (wir-v234)
Der separate Node-Dienst banking/server.js auf Loopback 18124 prüft tag_access und die Herkunft der Anfrage. Der Rücksprung prüft Browser-Cookie und zufälligen Status. Nur AIS, keine Zahlungen. Kontoabgleich über die Kontonummer aus dem Export. Gebuchte EUR-Umsätze der letzten 30 Tage werden etwa alle sechs Stunden neu geladen, ältere lokale Einträge bleiben erhalten. Die Oberfläche zieht je Konto, Buchungstag und Centbetrag bereits importierte Vorkommen ab. Die Bankdaten bleiben getrennt von den Auszügen. Keine DB-Migration. Vor Änderungen privaten Dienstordner geschützt sichern. Rückweg über vor-mein-tag-bank für mein-tag und Infoseiten, Cache weiter erhöhen. Freigabe widerrufen, nur den Bank-Cronjob entfernen und Dienst beenden. Den Callback erst nach Widerruf zurückbauen.

## Mein Tag – responsive Finanzansicht und Gehaltsmonate
Nur mein-tag betroffen. Helle und dunkle Darstellung, Kontokarten, Ausgaben nach Fünftagesabschnitten und Zahlungsarten. Gehaltsgrenzen für Konten und manuelle Buchungen werden aus dem häufigsten wiederkehrenden externen Absender auf dem Hauptkonto ab Tag 24 abgeleitet (mindestens drei Monate, ohne Zinsen). Bei mehreren Treffern gilt der größte Betrag. Frühere Daten und zukünftige Grenzen ohne Treffer verwenden den Monatsletzten. Tagesgenaue Zuordnung, keine Uhrzeiten. Zusätzliche Bankbuchungen nach Abgleich je Konto, Tag und Centbetrag. Keine Schemaänderung. Sicherung durch Git-Tag vor-mein-tag-violett, Rückweg über Checkout von mein-tag aus diesem Tag und neuen Commit. Die eigene Cache-Version folgt dem Commit.

## Mein Tag – Ausgabenstatistik und Sparziel
Additive Migration für tag_goal und tag_categories mit der fest gebundenen Leseregel aus tag_access als Zugriffsregel. Freie manuelle Zuordnungen überschreiben die Anzeige der Quelle, getrennt von den Bankdaten. Bei gleichem Konto, Datum, Betrag und Titel entscheidet die Reihenfolge. Der einmalige private Abgleich ergänzt nur eindeutige CSV-Kategorien zu bestehenden Ausgaben. Keine Beträge oder Salden ändern. Bruttoausgaben ohne interne Umbuchungen, Gutschriften als Einnahmen. Sparraten rechnen in Cent aufgerundet bis zum Zieltermin. SQLite-Sicherung vor-mein-tag-statistik außerhalb des Webroots. Rückweg über Git-Tag vor-mein-tag-statistik für mein-tag und neuen Commit. Daten bleiben erhalten. Bei Bedarf ausschließlich ergänzte Kategorieattribute aus der Sicherung vergleichen. Eigene Cache-Version über den Deploy-Commit.

## Mein Tag – Später bezahlen
Neue private Collection tag_deferred für Klarna und PayPal mit derselben Kontobindung wie tag_access. Planung ohne Zahlungsauslösung. Offene Vormerkungen reduzieren den geplanten Überschuss. Nur Vormerkungen zum gewählten Sparkonto bis zum Zieldatum mindern den Sparfortschritt. Nach der Abbuchung manuell als bezahlt markieren, sonst bleibt die Reservierung sichtbar. Kein automatischer Abgleich mit den Anbietern. Bestehende Daten bleiben unverändert. Sicherung per SQLite-Backup vor der Migration, Rückweg über Tag vor-mein-tag-faelligkeiten für mein-tag und neuen Commit. Collection bleibt erhalten.

## Mein Tag – gemeinsamer Zugang und Zwei-Faktor-Schutz
Migration tag_gate bindet die zwei vorhandenen IDs und verlangt zusätzlich ein internes Dienstgeheimnis für alle tag-Daten. Bankauszüge bleiben für beide schreibgeschützt. Gemeinsame Wir-Aufgaben nutzen die bisherigen Regeln. Der Gateway prüft Passwort, persönlichen Einmalcode zur Ersteinrichtung und TOTP. Fünf Versuche je Konto und Stufe in 15 Minuten, zusätzlich globales Limit. Sitzungscookies sind HttpOnly, Secure und laufen nach sieben Tagen ab. Keine Inaktivitätssperre. Sicherung vor-tag-zwei-faktoren außerhalb des Webroots. Rückweg zuerst Funnel 8443 abschalten, unter privatem Serve den früheren Stand aus vor-tag-zwei-faktoren samt Bankdienst bereitstellen. Alte Regeln für die tag-Collections nur unter abgeschaltetem öffentlichen Zugang aus Sicherung übernehmen. Keine Finanzdaten zurücksetzen. Der Web-Cache nutzt die eigene Deploy-Version.

## Mein Tag – QR-Code für die Ersteinrichtung
Der Browser erzeugt aus dem bereits gelieferten TOTP-Schlüssel direkt eine otpauth-Grafik (QR 6-M). Kein externer Dienst, kein separater Bildabruf, keine neue Speicherung. Nur bei der Ersteinrichtung. Bestehende Konten und Datenbank unverändert. Sicherung per Git, Rückweg über Revert dieses Commits. Die Cache-Version von Mein Tag folgt dem Deploy-Commit.

## Mein Tag – monatliche Rechnungen und Vorzeichen
Neue Collections tag_bills und tag_billpaid mit denselben Zwei-Faktor-Regeln wie tag_access. Gateway-Freigabeliste in banking/access.js separat aktualisieren. Wiederkehrende Abbuchungen mit mindestens drei unterschiedlichen Monaten im letzten Halbjahr und festem Betrag werden zur Prüfung vorgeschlagen. Offene Rechnungen und spätere Käufe vom Überschuss abziehen, negative Ausgaben nur einmal berücksichtigen. Keine Bankzahlung. SQLite-Sicherung vor-tag-rechnungen. Rückweg per Git-Tag vor-tag-rechnungen für mein-tag und banking/access.js, neuer Commit und erneuter Gateway-Rollout. Tabellen bleiben bestehen.

## Mein Tag – Gym, Geräte und offene Käufe (wir-v236)
Neue Collection tag_gym mit denselben geschützten Regeln wie tag_access. Je Person und Tag ein Eintrag mit zwei Haken und Messwerten in Zehnteln. Vorhandene Trainingseinträge bleiben lesbar. Alle offenen Käufe sind sichtbar, nur der fällige Teil reduziert das Monatsbudget. Sitzungsspeicherung und Geräteverwaltung siehe docs/DEPLOYMENT.md. Datenschutzseite angepasst. SQLite-Sicherung vor-mein-tag-gym außerhalb des Webroots. Rückweg über Tag vor-mein-tag-gym für mein-tag, deploy/mein-tag.sh, banking/access.js und Infoseite. Gateway separat zurücksetzen, Wir-Cache erhöhen und neu committen. Historie nicht löschen.

## Mein Tag · Startseite mit Budget und Tageshaken

Das Hauptkonto abzüglich offener bestätigter Rechnungen und später fälliger Käufe vor dem erwarteten Gehalt ergibt den Planwert. Überfällige zählen mit. Guthaben anderer Pockets deckt nur deren eigene Posten. Am Monatsende zählen heutige Fälligkeiten bis zum erkannten Gehaltseingang. Die Übersicht zeigt Datenstand und Berechnung. Training und Ernährung speichern für das angemeldete Profil im bestehenden Gym-Kalender.

Keine Schemaänderung oder Migration. Sicherung per Git-Tag vor-mein-tag-start. Zum Rücksetzen git checkout vor-mein-tag-start -- mein-tag/index.html mein-tag/style.css mein-tag/tag.js ausführen und als neuen Commit ausrollen. Bereits gespeicherte Haken bleiben erhalten.

## Mein Tag · Apricot und Wischgesten

Die eigene PWA nutzt ein violettes Standarddesign mit apricotfarbenen Karten und einen optionalen Hellmodus. Eine gespeicherte Auswahl bleibt wirksam. Auf freien Flächen wechselt horizontales Wischen zwischen den drei Bereichen. Datenbank, Zugriff und Berechnungen bleiben unverändert. Sicherung per Tag vor-mein-tag-apricot. Für die Rückkehr git checkout vor-mein-tag-apricot -- mein-tag/index.html mein-tag/tag.js mein-tag/style.css mein-tag/manifest.webmanifest ausführen und als neuen Commit veröffentlichen.

## Learning · wir-v237
Eigene Startkachel und Unterseite für die FOS 12 in Bayern 2026/27. Die 50 eigenen Kurzlektionen umfassen Deutsch, Englisch, Analysis und alternativ Geometrie oder Stochastik. Pro Richtung sind 44 Themen sichtbar. Das Profilfach ist offen. Die Auswahl ist keine vollständige Prüfungsvorgabe. Externe Links führen zu LehrplanPLUS, StudySmarter und Studyflix. Antwortentwürfe bleiben nur in der aktuellen Ansicht.
Keine Datenbankänderung. Lernstand und Matheauswahl liegen unter learning:<Nutzer-ID> im lokalen Browser. Kein Serverbackup dieser Daten. Sicherung des Codes über Tag vor-learning.
Rücksetzen durch Wiederherstellen von app/index.html und app/sw.js aus vor-learning, Entfernen der drei neuen app/learning-Dateien und Erhöhen des Cachezählers über die zuletzt ausgelieferte Version. Als neuen Commit veröffentlichen. Bei Folgeänderungen nur den Learning-Diff zurücknehmen.

## Learning-Kachel ausgeblendet · wir-v238

Die Kachel „Learning“ auf dem Start ist unsichtbar (`hidden` in app/index.html). Der Bereich s-learning bleibt im Code. Wieder einblenden: Attribut `hidden` an der Kachel entfernen, Cache hochzählen. Rücksetzen: `git checkout vor-learning-ausblenden -- app/index.html app/sw.js` und Cache über die zuletzt ausgelieferte Version erhöhen.

## Mein Tag · Finanzseiten und Händlerregeln

Unter /finanzen/ führen die Fragmente #buchungen, #rechnungen und #statistiken zu eigenständigen Ansichten. Die Startseitenlinks führen direkt zur passenden Rechnung oder zum Sparziel. Die Figur öffnet die Sortierung über alle Monate. Bei bisher unbeschrifteten Ausgaben klassifiziert die Anzeige Apple als Abos, Norma, Edeka, Lidl, Lidel, Aldi und Rewe als Lebensmittel sowie Rossmann und dm als Wohnen & Haushalt. Apple Pay allein ist kein Abo. Bestehende Kategorien und manuelle Änderungen haben Vorrang. Keine Datenmigration oder Änderung der Bankdaten. Sicherung per Tag vor-mein-tag-finanzseiten. Rücksetzen mit git checkout vor-mein-tag-finanzseiten -- mein-tag/index.html mein-tag/style.css mein-tag/tag.js und einem neuen Commit.

## Mein Tag · Start mit Assistent und Stichtag

Vereinfachter Start mit animierter SVG-Figur und vier Aktionen. Details einschließlich Sparziel und aller Termine öffnen über das Budget. Fälligkeiten von Monatsserien und späteren Käufen bis einschließlich 14.11.2026 gelten bei der Anzeige und Berechnung automatisch als bezahlt. Ab dem 15.11. gelten die regulären Markierungen und Abgleiche. Keine Migration und keine Änderung historischer Bankumsätze. Sicherung per Tag vor-mein-tag-nacht. Rücksetzen mit git checkout vor-mein-tag-nacht -- mein-tag/index.html mein-tag/style.css mein-tag/tag.js mein-tag/manifest.webmanifest und neuem Commit. Dadurch entfällt auch die Stichtagsregel.

## Mein Tag · Fixkosten und Quartale

Die additive Migration 1798500000 ergänzt tag_bills um quarterly. Ohne gesetzten Wert bleibt der Monatstakt aktiv. Der Dreimonatstakt zählt vom Startmonat. Der Abgleich setzt einen eindeutigen externen Ausgang auf derselben Tasche mit passendem Empfänger, Betrag und höchstens fünf Tagen Abstand voraus. Der Termin bestimmt den Gehaltsmonat. Manuelle Bestätigungen bleiben in tag_billpaid. Der Monatsrest zieht offene Serien und Vormerkungen vom gebuchten Monatssaldo ab. Der private Bankdienst übernimmt für unterstützte PayPal-Umsätze nur eine erkannte Händlerkennung, keinen Verwendungszweck.

Sicherung per Git-Tag vor-mein-tag-fixkosten und privater geprüfter SQLite-Sicherung vor der Erweiterung. Rückweg per git checkout vor-mein-tag-fixkosten -- mein-tag/index.html mein-tag/style.css mein-tag/tag.js banking/server.js und neuem Commit. Den privaten Bankdienst getrennt auf den gesicherten Stand bringen. Das optionale Feld erhalten. Vor Rückkehr zur alten Oberfläche Quartalsserien berücksichtigen, da sie dort als monatlich erscheinen würden. Private Serien bei Bedarf gezielt anhand der Sicherung wiederherstellen, keine komplette Datenbank überschreiben.

## Mein Tag · Automatische Updates und Finanzübersicht

Die separate PWA prüft ihren Service Worker beim Öffnen, bei Rückkehr, nach Wiederverbindung und alle 60 Sekunden im Vordergrund. Nach dem Wechsel des aktiven Workers wartet die Seite bei Dialogen, laufenden Speichervorgängen und offenen Eingaben. Die Anwendung lädt die aktuelle URL neu, sobald die Eingaben abgeschlossen sind. Das Diagramm ab 760 px verwendet die sechs Gehaltsmonate aus der vorhandenen Statistik. Keine Datenbankänderung. Sicherung durch den vorherigen Commit 03c24aa. Rücksetzen mit git checkout 03c24aa -- mein-tag/index.html mein-tag/style.css mein-tag/tag.js und als neuen Commit veröffentlichen.

## Mein Tag · Budgets je Kategorie

Unter Finanzen › Statistiken › Ausgaben gibt es „Budgets“: Monatslimit je Kategorie, Fortschrittsbalken gegen die Ausgaben des gewählten Gehaltsmonats (gelb ab 80 %, rot darüber), Gesamtzeile und Hinweis auf den Schnitt der drei Vormonate. Die additive Migration 1798600000 legt `tag_budgets` (category, cents; eindeutig je Kategorie) mit denselben Zugriffsregeln wie `tag_goal` an. Keine Änderung bestehender Daten. Rücksetzen: `git checkout <Commit-vor-Budgets> -- mein-tag/index.html mein-tag/style.css mein-tag/tag.js` und neu committen; die Collection bleibt ungenutzt bestehen.

## Weihnachtsgeschenk (24.12.2026)
**Neu:** Push „Frohe Weihnachten“ an Ida ab 16:00 (Daniel bekommt ihn als Probe sofort). Beim Öffnen der App erscheint ein Geschenk mit Türchen 24 (Ida ab 16:00, Daniel sofort; einmal pro Gerät). Türchen 24 ist für Ida erst ab 16:00 frei. `wir-v241`.
**Datenbank:** keine Schema-Änderung (nur zwei Einträge in `push_queue`), daher keine Sicherung nötig.
**Rücksetzen:** `git checkout e09c2ec -- app/advent.js app/advent.css app/sw.js pocketbase/pb_hooks/advent_lib.js pocketbase/pb_hooks/wir_advent.pb.js` (danach Cache-Version hochzählen), committen, pushen.

## Genshin Hub: Mein Plan · wir-v242
**Neu:** Spiele → Genshin Hub → Ida → „Mein Plan“: Teams A–E, Figuren, Artefakte und Farmtage zum Abhaken (Inhalt `app/genshin/plan.json`, Anzeige `app/genshin-plan.js`). Gleicher Punkt zählt auf allen Seiten. Abhaken kann nur Ida, Daniel sieht mit.
**Datenbank:** keine Schema-Änderung; Haken liegen in `genshin_data.checks` als `plan:<id>`. Daher keine Sicherung nötig.
**Rücksetzen:** `git checkout vor-genshin-plan -- app/genshin-hub.js app/genshin-hub.css app/index.html app/sw.js`, `app/genshin-plan.js` und `app/genshin/plan.json` löschen, Cache-Version hochzählen, committen, pushen.
