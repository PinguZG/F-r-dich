# DEPLOYMENT – Entwicklung, Deploy, Rollback

Stand `wir-v220`. Quellen: `CLAUDE.md`, `deploy/`, `scripts/wait-deploy.sh`, `dev/lokal.js`, `.claude/launch.json`, `pocketbase/ANLEITUNG.md`. **Keine Zugangsdaten in dieser Datei** – nur Namen.

## 1. Lokale Entwicklungsumgebung
- Voraussetzungen: Node.js (auf dem PC v24), Git, eine **lokale `pocketbase`-Binärdatei Version 0.40.5** unter `lokal/pocketbase.exe` (Windows; Download offiziell von github.com/pocketbase/pocketbase/releases, `windows_amd64.zip`, SHA-256 gegen `checksums.txt` prüfen). `lokal/` ist per `.gitignore` ausgeschlossen und liegt nur auf Daniels PC (**auf einem anderen Rechner/Agenten-Umfeld fehlt sie** – dann zuerst herunterladen oder Daniel fragen).
- `node dev/lokal.js` startet:
  - PocketBase auf **http://127.0.0.1:8090** (Port änderbar mit `WIR_LOKAL_PORT`) mit **leerer Test-DB** (`lokal/pb_data/`), Hooks/Migrationen **direkt aus dem Repo**, `app/` als Webseite, `/shared` via `WIR_SHARED_DIR`.
  - `wir-home` im **Testmodus** (simuliertes Home Assistant).
  - Test-Zugänge: beim ersten Start zufällig in `lokal/zugang.env` erzeugt (Superuser, Daniel, Ida; **Testwerte, nie ausgeben, nie committen**). Ältere Schema-Teile baut `dev/lokal-basis/1700000000_lokal_basis.js` nach (nur lokal).
- In Claude Code: Vorschau **`wir-lokal`** (`.claude/launch.json` → `node dev/lokal.js`, Port 8090). Andere Agenten: Terminal `node dev/lokal.js`.
- Der Service Worker wird in der lokalen Vorschau im Browser-Bereich nicht registriert → immer aktueller Stand, kein Cache-Test. Cache-/Update-Verhalten nur live prüfbar.
- Nicht lokal testbar: Push aufs iPhone, echtes Home Assistant, Abfahrten/Pakete, Anrufe über Tailscale-Domain.
- Hooks-Änderungen: PocketBase lädt sie neu (`hooksWatch`); Änderungen an `app/` sieht man nach Neuladen.

## 2. Befehle
| Zweck | Befehl |
|---|---|
| Lokale App | `node dev/lokal.js` |
| JS-Syntax prüfen | `node --check <datei>` (jede geänderte Frontend-/Hook-/Node-Datei) |
| Push-Dienst lokal (nur falls nötig) | `cd push && npm ci && node index.js` (braucht die Env-Variablen unten) |
| Home-Dienst lokal | `cd home && npm ci && node index.js` (ohne `HA_URL`/`HA_TOKEN` → Simulator) |
| Deploy prüfen (nach Push) | `bash scripts/wait-deploy.sh wir-vNN` (wartet ~150 s + ggf. 90 s, vergleicht ausgelieferte `sw.js`-Version; Exit 0 = live) |
| Genshin-Meta prüfen | `node dev/gi-meta-check.js` |
| Schach-Daten erzeugen | `node dev/schach-lektionen.js`, `node dev/schach-raetsel.js` |

**Tests:** Es gibt **keine automatisierten Tests** und kein CI (`.github/` fehlt). Manuelle Prüfung: Syntax-Check, lokale Vorschau in Handy-Größe (375×812) in mehreren Farbwelten (hell und dunkel), Browser-Konsole ohne Fehler, neue Routen mit Test-Account aufrufen.

## 3. Umgebungsvariablen (nur Namen und Zweck)
Gespeichert **nur** in `/etc/wir-push.env` und `/etc/wir-home.env` auf dem Server (root, Rechte 600) bzw. lokal in `lokal/zugang.env`. Nie im Repo.
| Variable | Dienst | Zweck |
|---|---|---|
| `PB_URL` | wir-push, wir-home | Adresse der PocketBase (Server: lokal `127.0.0.1:8090`) |
| `PB_EMAIL`, `PB_PASSWORD` | wir-push, wir-home | Dienst-Superuser-Zugang zu PocketBase (Werte geheim) |
| `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | wir-push | Web-Push-Schlüssel; **nie neu erzeugen** (Public-Key steht in `app/app.js`) |
| `POLL_MS`, `QUIET_MS`, `LOVE_GAP_MS`, `LOVE_QUIET_MS`, `TZ` | wir-push | Takt/Bündelung der Pushes (optional, Defaults im Code) |
| `HA_URL`, `HA_TOKEN` | wir-home | Home-Assistant-Adresse und Token (Werte geheim; fehlen → Testmodus) |
| `HOME_CONFIG`, `HOME_PORT` | wir-home | Pfad der Freigabeliste (`home/config.jsonc`), Port (Hooks sprechen `127.0.0.1:8095`) |
| `SIM_FAIL_RATE` | wir-home | nur Simulator-Tests |
| `WIR_HOME_URL` | PocketBase-Hooks | Adresse von wir-home |
| `WIR_SHARED_DIR` | PocketBase-Hooks | Ordner `shared/` (Standard: Repo auf dem Server) |
| `WIR_GI_ENKA…` | PocketBase-Hooks (Genshin) | Genshin-Anbindung (genaue Namen: `wir_genshin.pb.js`) |
| `WIR_LOKAL_PORT` | dev/lokal.js | lokaler Port |
| `WIR_URL` | scripts/wait-deploy.sh | Live-URL (Standard `https://wir.geep-flops.ts.net`) |
Weitere Schlüsseldateien (`pocketbase/cockpit.key`, `cowork.key`) liegen nur auf dem Server/lokal, sind in `.gitignore`.

## 4. Git-Workflow
1. `git pull --ff-only` (vor jeder Arbeit). Arbeitszweig = `main` (ein Entwickler-Flow, keine PR-Pflicht; Branches sind erlaubt, z. B. `zuhause-neues-design`, aber **nur `main` wird ausgerollt**).
2. Vor größeren Änderungen: `git tag vor-<thema>` + `git push origin vor-<thema>`.
3. Änderungen machen, prüfen (§2), `app/sw.js` `CACHE` erhöhen (bei App-Änderungen), `pocketbase/ANLEITUNG.md` ergänzen.
4. `git add <konkrete Dateien>` (nie `git add -A` blind: untracked `Claude outputs/`, `notify/`, `docs/vorschau/` nicht mitnehmen), Commit auf Deutsch: `<Was> (wir-vNN)`.
5. `git push origin main`. **Das ist das Deployment.**
6. Genau einmal prüfen (§5). Kein Polling.
- **Verboten:** `--force`, `reset --hard` auf geteilte Stände, Rebase veröffentlichter Commits, Commit von Secrets/`lokal/`.
- Parallelbetrieb mehrerer Agenten: siehe `AGENTS.md` §7 und `docs/HANDOVER.md` §5.
- Fremde/geteilte Remotes: `origin` = `https://github.com/PinguZG/F-r-dich.git` (öffentlich!).

## 5. Hosting und Deployment (live)
- **Live-URL:** https://wir.geep-flops.ts.net (Tailscale Funnel 443 → 127.0.0.1:8090). VPS Debian 13 x86_64, SSH nur über Tailscale als Nutzer `pingu` (`ssh pingu@wir`). **Agenten haben normalerweise keinen SSH-Zugang** (Cloud-Sessions: nein) – Serverschritte sind dann Daniels Aufgabe; `sudo` gibt es nur über Daniel.
- **Fallback:** `wir-pi` (Raspberry Pi), Dienste/Funnel aus, nichts gelöscht.
- **Pfade auf dem Server:** PocketBase `/home/pingu/pb` (`pb_data`, `pb_hooks`, `pb_migrations`), Repo `/home/pingu/F-r-dich`, Backups `/home/pingu/backups/`.
- **Dienste (systemd):** `pocketbase`, `wir-push`, `wir-home`, `wir-deploy.timer` (+`wir-deploy.service`, alle 2 Min.). Logs: `journalctl -u <dienst> -n 50 --no-pager`.
- **PocketBase** liefert `app/` direkt aus dem Repo-Checkout (`--publicDir=/home/pingu/F-r-dich/app`) → `git pull` macht Frontend-Änderungen sofort live (Service Worker meldet Update per `wir-vNN`). `/shared/*` kommt per Hook aus `/home/pingu/F-r-dich/shared`.
- **Auto-Deploy (`deploy/autodeploy.sh`)**: `git fetch` → nur wenn `origin/main` ein Fast-Forward ist und keine lokalen Änderungen vorliegen → `git pull --ff-only`; kopiert geänderte `pocketbase/pb_hooks/` und `pb_migrations/` nach `/home/pingu/pb/` (löscht dort nie etwas) und startet PocketBase neu (prüft `/api/health`, 30 s); bei Änderungen in `push/` bzw. `home/` ggf. `npm ci --omit=dev` und Neustart von `wir-push`/`wir-home`. Migrationen laufen beim PocketBase-Start. systemd-Dateien ändern sich **nicht** automatisch.
- **Deploy-Kontrolle:** `bash scripts/wait-deploy.sh wir-vNN` oder Agent `deploy-check` (Claude Code), dann bei Bedarf `journalctl -u wir-deploy -n 50` (Server).
- **Backup-Workflow vor DB-relevanten Änderungen** (Server): Verzeichnis `/home/pingu/backups/vor-<thema>-<YYYY-MM-DD>/`; `data.db` und `auxiliary.db` mit `sqlite3 <db> ".backup <ziel>"` sichern, `PRAGMA integrity_check` = `ok`, dazu `storage/`, `pb_migrations/`, `pb_hooks/` kopieren. Zusätzlich existiert ein PocketBase-Backup-Cron (Migration `1794700000_wir_backup_cron.js`; Zeitplan/Aufbewahrung: **[unbekannt]**).

## 6. Vorgehen bei Fehlern und Rollbacks
**Zuerst diagnostizieren, dann zurücksetzen.**
1. Symptom einordnen: Frontend (Browser-Konsole), Server-Route (`journalctl -u pocketbase`), Push (`journalctl -u wir-push`), Zuhause (`journalctl -u wir-home`), Deploy hängt (`journalctl -u wir-deploy`: Meldungen „ABBRUCH …“ = Auto-Deploy pausiert wegen lokaler Änderungen oder nicht-Fast-Forward → **von Hand lösen, nie force**).
2. **Code zurück** (Standardweg, seit jedem Eintrag in `ANLEITUNG.md` als „Rücksetz-Weg“ dokumentiert):
   ```
   git checkout vor-<thema> -- <betroffene Dateien>
   # app/sw.js: CACHE wieder HÖHER setzen als der aktuelle Live-Stand (nie zurückzählen!)
   git commit -m "Zurück vor <thema> (wir-vNN)" && git push origin main
   ```
   `CACHE` immer **hochzählen**, nie auf einen alten Wert zurücksetzen: Der Update-Hinweis auf den iPhones wird nur durch eine geänderte Version ausgelöst, und ein alter Wert würde die Chronik (`wir-vNN` in `ANLEITUNG.md`) verwirren. Beim `git checkout vor-<thema> -- app/sw.js` also die Zahl danach wieder manuell erhöhen.
   Neu hinzugefügte Dateien mit `git rm` entfernen (oder liegen lassen, wenn harmlos).
3. **Datenbank:** Schema-Änderungen sind additiv → in der Regel keine DB-Rücknahme nötig (zusätzliche Felder/Collections stören nicht). Nur bei Datenkorruption: Backup aus `/home/pingu/backups/vor-<thema>-…/` zurückspielen (PocketBase stoppen, Dateien ersetzen, starten) – **das macht Daniel/mit sudo**, Anleitung je Update in `pocketbase/ANLEITUNG.md` (z. B. „Zurück zur alten Version“, Abschnitt Redesign 22.10.2026).
4. **Hooks defekt (PocketBase startet nicht):** letzten funktionierenden Hook-Stand per `git checkout <commit> -- pocketbase/pb_hooks` zurückholen, committen, pushen; Auto-Deploy kopiert und startet neu. Hook-Dateien, die im Repo gelöscht werden, bleiben auf dem Server liegen (Auto-Deploy löscht nicht) – ggf. von Hand entfernen.
5. **Server-Umzug zurück auf den Pi:** Schrittfolge in `ANLEITUNG.md`, Abschnitt „Umzug auf den VPS → Zurück auf den Pi“.
6. **Push-Probleme nach Key-Wechsel:** VAPID-Public-Key in `app/app.js` muss zu `VAPID_PUBLIC_KEY` im Server passen; sonst alle Geräte neu abonnieren. Deshalb Keys nie ändern.
7. Nach jedem Rollback: einmal `wait-deploy.sh`, Live-Seite öffnen, Chronik-Eintrag in `ANLEITUNG.md` ergänzen.

## Mein Tag
Port 8443 verwendet mein-tag/ aus main. Der Wir-Timer ruft deploy/mein-tag.sh auf, auch ohne neue Commits zur Wiederholung nach Fehlern. Die letzte Änderung an mein-tag oder dem gemeinsamen PocketBase-SDK bestimmt die Cache-Version. Das frühere Dashboard-Repo nicht mehr deployen. Lokal die Dateien mit dem SDK aus shared unter derselben Webadresse bereitstellen und eine separate Test-PocketBase auf Port 18092 starten.

## Bankdienst
Separat vom Web-Deploy betreiben. banking/api.js und banking/server.js laufen als Kopie in ~/.mein-tag-bank mit Node 20. Verzeichnis 700, Dateien mit privaten Daten 600. Nur dort liegen private.pem, appid, accounts.json (Kontonummer zu Anzeigename), session und snapshot. Keine URL-Protokollierung. Benutzer-Cron prüft minütlich mit flock die laufende Instanz. Tailscale Serve auf Port 8443 routet nur /api/banking/ nach 127.0.0.1:18124. Keine öffentliche Freigabe. Bei Codewechsel beide JS-Dateien manuell ersetzen und die Instanz neu starten. Ohne Login muss POST status 403 liefern.

## Zugang zu Mein Tag
Funnel auf 8443 darf ausschließlich auf den lokalen Gateway banking/access.js (18125) zeigen. Keine separaten öffentlichen Unterpfade für Bank oder PocketBase. Der Gateway liest aus dem privaten Dienstverzeichnis gate.json (gesperrter tag_gate-Datensatz) und factors.json (Einmalcode-Hashes bzw. TOTP und letzter verbrauchter Zeitschritt pro ID). Dateien nur für Dienstnutzer. Bei Verlust eines Faktors Identität persönlich prüfen, neuen zufälligen Code offline übergeben, nur dessen SHA-256-Hash als invite für die betroffene ID anstelle des alten Faktors setzen und Gateway neu starten. Sitzungen überstehen Neustarts. Bei einem Faktor-Reset den Zugangsdienst stoppen und die Sitzungen der betroffenen ID aus devices.json entfernen, bevor der Dienst wieder startet. Die Bankanbindung nutzt weiterhin 18124 nur intern. Beide Dienste starten über Benutzer-Cron mit getrennten flock-Sperren. JS-Dienständerungen separat ausrollen. Die gleichnamige Weboberfläche aktualisiert der Wir-Timer.

Für Mein Tag liegt devices.json nur unter ~/.mein-tag-bank mit Modus 600. Die Datei enthält geschützte Anmeldedaten. Keine Wiederherstellung veralteter Sitzungen aus einem Backup. Bei Bedarf zum vollständigen Abmelden aller Geräte im gestoppten Zustand durch ein leeres JSON-Array ersetzen. Der Login-Dienst erneuert die interne Wir-Sitzung, die Cookies gelten für 90 Tage ab Nutzung. Abgemeldete Einträge bleiben 30 Tage ohne Token. Die Freigabeliste enthält /gym/ und tag_gym. Den Gateway zusammen mit dem Web-Deploy aktualisieren.
