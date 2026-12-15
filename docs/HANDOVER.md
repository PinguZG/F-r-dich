# HANDOVER – Stand für den nächsten KI-Agenten

Erstellt 15.12.2026 für den Start der Zusammenarbeit **Claude Code ↔ ChatGPT/Codex**. Erst `AGENTS.md` lesen, dann diese Datei.

## 1. Aktueller Projektstand
- App-Version **`wir-v220`** (`app/sw.js`), `main` @ `8522100` (Stand 14.12.2026 abends) plus diese Doku. Live per Auto-Deploy; beide Nutzer (Daniel, Ida) verwenden die App täglich.
- **v220 ist ein Rollback:** `app/` und `shared/` wurden auf den Stand `vor-einkauf-preise` (≈ v200) zurückgesetzt, Datenbank/Hooks unberührt. Aktives Design daher: **zehn klassische Farbwelten** (Standard `rose`), Quicksand, Glas-Karten (`a1.css`, ohne Blur wegen `schlank.css`), Tab-Leiste mit Ball (`nav.js`). Details: `docs/DESIGN_SYSTEM.md`.
- Dokumentationsstand: `AGENTS.md`, `CLAUDE.md`, `docs/PROJECT_CONTEXT.md`, `DESIGN_SYSTEM.md`, `GAME_INTEGRATION.md`, `DEPLOYMENT.md`, `HANDOVER.md` neu/aktualisiert am 15.12.2026 (nur Doku, App/Server unverändert, `sw.js` nicht erhöht). **Die Doku wurde mitten in der Rollback-Phase erstellt und beschreibt v220.** Wird `vor-zurueck-einkauf` (v219) oder `ec7fdfd` (v217) wiederhergestellt, müssen `DESIGN_SYSTEM.md`, `GAME_INTEGRATION.md`, `PROJECT_CONTEXT.md` (§2–§4) und dieses Dokument neu geprüft werden.

## 2. Zuletzt abgeschlossene Änderungen (14.12.2026, laut `git log` / `ANLEITUNG.md`)
| Version | Inhalt | Im Code auf `main` (v220)? |
|---|---|---|
| **v220** | Rollback `app/` + `shared/` auf `vor-einkauf-preise` | ja (aktueller Stand) |
| v219 | Start „WIR-Design-Final“: Katzen, Liebesherz mit Füllstand, Stimmungskarte, idempotentes „Liebe senden“ | nein (Tag `vor-zurueck-einkauf`) |
| v218/„v198“ | Start-Redesign Hell/Dunkel/System, Migration `1797500000_wir_mood_note.js` (`moods.note`) | App-Teil nein; **Migration bleibt** |
| v217–v213 | Katze statt Herzglas; Farbwelten Katzennacht/Katzentag | nein (`ec7fdfd`, `vor-katzennacht`) |
| v212–v208 | Anime-Stimmungskatzen, 3D-Deko, Poker/Blackjack-Kartenbilder, Asset-Bibliothek | nein |
| v205–v207 | Design-System Hell/Dunkel (`ds.css`); Fragen-Arten (v204) in v207 wieder entfernt | nein |
| v203 | Tetris + Snake neu gestaltet | nein (Tetris-Dateien entfernt, Snake auf alten Stand) |
| v201/202 | Einkaufsliste mit Bildern, Menge, Preisen (Felder `qty`, `price`, `img` in der DB) | nein (nur DB-Felder bleiben) |
| v200 und älter | Schach lernen, Genshin-Hub, Winter-Update, Pille, Ibu u. v. m. | ja |
Vollständige Chronik mit Rücksetz-Wegen: `pocketbase/ANLEITUNG.md` (Ende der Datei = neueste; Abschnitte v201–v219 beschreiben jetzt nur Git-Stände). Hinweis: Versionsnummern in der Chronik sind teils uneinheitlich (z. B. Commit „Asset-Bibliothek“ nennt „v204“, Chronik „v208“; Branch-Commit „v198/v203“ vs. Chronik v218).

## 3. Offene Arbeiten
Es gibt **keinen Ticket-Tracker**. Offene Punkte aus Chronik/Gesprächen (unvollständig):
- **Design-Neuaufbau**: ChatGPT/Codex soll Design, UI/UX, Animationen, Spiele-Assets, Charaktere und Minispiele übernehmen. Warum der Design-Stand v201–v219 zurückgenommen wurde und was stattdessen gewünscht ist: **[unbekannt – mit Daniel klären]**. Konkretes Backlog/Reihenfolge: **[unbekannt]**.
- Original-Design-Blätter/Referenzbilder und weitere Entwürfe liegen **nicht im Repo** (untracked auf Daniels PC: `docs/vorschau/`, `notify/`, `Claude outputs/`). Zugehörigkeit/Nutzung: **[unbekannt]**.
- Auf dem Server nicht ausgerollte/ungeprüfte Punkte aus der Chronik: Wirkung des CSP-Hooks `wir_header.pb.js` (Report-Only, Inline-Skripte in `app/index.html` noch vorhanden).
- Tote Altlasten, nur auf ausdrücklichen Wunsch bereinigen: Collection `daily_answers` (ungenutzt), DB-Felder aus v201/202/218, Dateien `docs/*.html`-Entwürfe, `collections*.json` (historisch).
- `shared/changelog.js` („Was ist neu?“) wird in der Chronik erwähnt, **existiert nicht** im Repo; Update-Hinweis läuft über `shared/update.js`.
- Bekannte Lücken Genshin-Daten, Apple-Pencil-Test, Puzzle-Live-Funktionen: siehe `PROJECT_CONTEXT.md` §12.

## 4. Bekannte Probleme / Fallen
- **Kein Test, kein CI**: Fehler fallen erst live auf, weil jeder Push auf `main` in ~2 Min. ausgerollt wird. Deshalb lokal prüfen.
- **Mehrere Sessions schreiben auf `main`**: Während der Doku-Erstellung kamen 4 fremde Commits (v218–v220, darunter der Rollback) dazu. Immer `git fetch` + `git log HEAD..origin/main` vor dem Push; die Doku ist sonst schnell veraltet. Es existieren viele Remote-Branches `claude/*` und `redesign-referenz-start`; maßgeblich ist nur `main`. Nicht aufräumen/löschen ohne Auftrag.
- **Cache/Updates**: Ohne `wir-vNN`-Erhöhung sehen die iPhones keine neue Version; neue Dateien müssen in `SHELL` (`app/sw.js`). Service Worker ist network-first, `no-cache`.
- **CSS-Kaskade**: viele historisch gewachsene Dateien (`style.css`, `a1.css`, `layout.css`, `tablet.css`, `schlank.css`, …). `schlank.css` schaltet **global** `backdrop-filter` ab (`!important`) – Blur-Effekte in neuen Komponenten wirken deshalb nicht.
- **iPhone-WebKit**: früher Abstürze durch zu viel `backdrop-filter`/große Layer (Zuhause/Aurora). Zurückhaltend mit Blur, Schatten, großen Canvas.
- **CSP (Report-Only)**: keine neuen Inline-Skripte, keine externen Hosts (außer Google Fonts) einführen.
- **Hook-Dateien löschen** im Repo löscht sie **nicht** auf dem Server.
- **Zwei-Nutzer-Annahme** im Server (`partnerOf`): kein weiteres Konto anlegen.
- **DB ist neuer als der App-Stand**: Felder/Collections aus dem zurückgenommenen Design (`moods.note`, `qty/price/img`) bleiben; sie dürfen nicht gelöscht werden.
- DB-Backups können Agenten ohne SSH nicht selbst anlegen (`docs/aufraeumen-status.md`): bei Schema-Änderungen Daniel bitten.

## 5. Parallelbetrieb ChatGPT/Codex + Claude Code – Spielregeln
Vorgeschlagene Aufgabenteilung (Entwurf, mit Daniel bestätigen):
| Bereich | Hauptverantwortung |
|---|---|
| Visuelles Design, UI/UX, Animationen, Sprites/Charaktere/Hintergründe, Minispiele im Frontend | ChatGPT/Codex |
| Datenbank (Migrationen), Hooks/API, Push, Smart-Home, Deploy, Rollbacks, Sicherheit, `pocketbase/ANLEITUNG.md`-Pflege | Claude Code |
| Spiele mit Server-Wertung/Coins/Mehrspieler | gemeinsam: Frontend Codex, Server Claude – Schnittstelle (Route, Felder, Coins-Staffel) vorher schriftlich festlegen |
Regeln:
1. **Ein Schreiber pro Datei.** Gemeinsame Engstellen: `app/index.html`, `app/sw.js`, `pocketbase/ANLEITUNG.md`, `app/spiele-menu.js`, `shared/base.css`. Diese immer kurz halten, vor dem Bearbeiten `git pull --ff-only`, direkt danach committen/pushen.
2. **Kleine, häufige Commits**, nur eigene Dateien (`git add <Dateien>`), Nachricht `<Was> (wir-vNN)`.
3. **Versionsnummer**: wer zuerst pusht, nimmt `vNN`; der andere zieht und nimmt `vNN+1`. Bei Merge-Konflikt in `sw.js`: höhere Nummer + 1.
4. **Kein Force, kein Reset** gemeinsamer Stände; Fehler per neuem Revert-Commit korrigieren.
5. **Nichts ohne Rückfrage** an: Migrationen bestehender Tabellen, VAPID/Push, `home/config.jsonc`, `deploy/`, Auth/Rechte, Secrets.
6. **Doku zuletzt**: Jede lieferbare Änderung bekommt Chronik-Eintrag (`ANLEITUNG.md`) und – falls Design/Spiele betroffen – Aktualisierung von `DESIGN_SYSTEM.md`/`GAME_INTEGRATION.md`. Dieses Dokument (§1–§3) bei jedem Hand-Over aktualisieren.
7. Übergaben: Kurznotiz in §1–§3 hier (was fertig, was offen, was getestet/nicht getestet).

## 6. Was ein neuer Agent unbedingt wissen muss
1. Repo ist **öffentlich**; **keine Secrets/Zugangsdaten** je committen oder ausgeben. Nie nach Passwörtern fragen.
2. **Push auf `main` = Live-Deploy.** Vorher `node --check`, lokale Vorschau, Cache-Version erhöhen.
3. **App liegt in `app/`**, nicht im Root-`index.html`.
4. Zwei echte Menschen nutzen die App; Daten (Fotos, Chat, Briefe) sind privat und unersetzlich → **Schema nur additiv, nichts löschen/umbenennen**.
5. **Spielgeld only**; Coins/Punkte nur serverseitig.
6. **Keine neuen Reiter** unten; Neues in bestehende Bereiche. Farben nur über Variablen; mehrere Farbwelten (hell und dunkel) testen; Mobile first mit Safe Areas.
7. Sprache: Deutsch (UI, Kommentare, Commits, Antworten kurz).
8. **Stand der Wahrheit**: Code > `ANLEITUNG.md` (Chronik, kann veraltet sein) > Kommentare. Bei Abweichung Code prüfen und Doku korrigieren.
9. **Rücksetzen** immer über `git checkout vor-<thema> -- <Dateien>` + neuer Commit (78 Tags vorhanden: `git tag`).
10. Umbauten wurden mehrfach zurückgerollt (Redesign 2, Seitenmenü, Tägliche Frage, Design v201–v219) – bei größeren Umbauten **erst Tag setzen und mit Daniel abstimmen**, kleine Etappen liefern, jede einzeln live prüfbar.
11. Fehlende Informationen (mit Daniel klären): siehe `[unbekannt]`-Markierungen in allen Dokumenten; Liste in der Abschlusszusammenfassung des Dokumentations-Auftrags.
