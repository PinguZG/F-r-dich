# PROJECT_CONTEXT – Wir (private Paar-App)

Stand: 15.12.2026, App-Version **`wir-v220`** (`app/sw.js`), `main` @ `8522100` (+ diese Doku). **v220 ist ein Rollback** von `app/` und `shared/` auf `vor-einkauf-preise` (≈ v200), siehe §3. Quellen: Repo-Code, `pocketbase/ANLEITUNG.md` (Änderungschronik), `CLAUDE.md`, Projektverlauf. Markierungen: **[verifiziert]** = im Code gesehen · **[ANLEITUNG]** = nur laut Chronik, nicht einzeln im Code geprüft · **[unbekannt]** = fehlt · **[geplant]** = nicht gebaut.

## 1. Zweck und Konzept
Private iPhone-PWA für **zwei Personen: Daniel und seine Partnerin Ida**. Gedacht als gemeinsamer Ort für Fotos, Dates, Briefe, Liebes-Signale, Chat, gemeinsame Spiele (nur Spielgeld) und die Steuerung der gemeinsamen Wohnung (Smart Home). Kein öffentliches Produkt, keine Registrierung durch Fremde, keine echten Zahlungen. Ton: persönlich, verspielt, deutschsprachig. Die App wird von Daniel mit KI-Agenten gebaut; Änderungen kommen inkrementell (`wir-v1` … `wir-v217`, über 320 Commits, 73 Rücksetz-Tags).

## 2. Funktionen (Bestand) 
Screens = `<section id="s-…">` in `app/index.html` (42 Stück). Hauptseiten haben die untere Leiste, Unterseiten (`.sub`) nur einen Zurück-Pfeil.

**Hauptseiten (untere Leiste: Start · Erinnerungen · Zuhause · Spiele · Wir zwei)** [verifiziert]
- **Start** (`s-home`): Gruß, Stimmung (Pixel-Katzen, `katzen.js`/`pixel.js`), **Liebe-Herz** (Glas-Herz `.glass-heart`) (`#loveHeart`, Ping an Partner, Herz-Effekte), Countdowns (Tage zusammen / Wiedersehen), Anruf-/Schreib-Knöpfe, Kacheln: Lernen, Chat, Dates, Einkauf, Pille, Advent, Zeichnen; „Mehr“: Öffne wenn, Support, Shop, Einstellungen, Konsole. Geburtstags-Diashow/Kamera-Pop-up [ANLEITUNG].
- **Erinnerungen** (`s-memories`): Fotos hochladen, Ordner, Reihenfolge per Drag, Foto-Swipen/„Gefällt mir“ (`/api/wir/photo-like`).
- **Zuhause** (`s-zuhause`): Smart-Home-Kacheln, Szenen, Raumklima, Verlauf, Abfahrten/Pakete/System-Extras, Claude-Cockpit (Fernbedienung/Verlauf/Luma) – siehe §6.
- **Spiele** (`s-games`): Gruppen „Zu zweit“, „Denkspiele“, „Casino“, „Genshin“; Tipp auf Karte öffnet Untermenü `s-gamemenu` (Spielen, Einladen, Verlauf, Statistik); Coins/Shop oben rechts.
- **Wir zwei** (`s-wir`): Partnername/Online-Punkt, Stimmung, „Öffne wenn …“, „For you my love“ (Blumen-Überraschung), Ping-Verlauf, Ibu senden.

**Unterseiten/Bereiche** [verifiziert, Screen existiert]
- Dates (`s-plans`, `s-date`, `s-dates`), Clay Date (`s-clay`, `s-clay-done`), eigene **Reiter** mit Zeit-Sperre (`s-tab`, `s-newtab`), Chat (`s-chat`, inkl. Reaktionen/Tippen-Anzeige), Einkaufsliste (`s-grocery`, mit HA-Abgleich), Pille (`s-pille`), Adventskalender (`s-advent`; Einstieg von Start entfernt, Screen+Routen bleiben), Zusammen zeichnen/Zeichnen (`s-draw`, `s-canvas`, „Draw Pro“), Einstellungen (`s-settings`), Konsole (`s-console`, Befehle wie `/b`, `/zuhause`, `/spiele`).
- **Lernen** (`s-lernen`): Daniels AP2-Lernmappen (nur Daniel sichtbar + API-Regeln); Idas Bereiche Englisch (Vokabeln/Karteikarten), Ethik, Politik, Kunst, Deutsch (`englisch.js`, `ethik.js`, `politik.js`, `kunst.js`, `deutsch.js`). [ANLEITUNG + Code-Kommentare]
- **Spiele**: Schach, Schach gegen KI (Stockfish-WASM in `app/lib/stockfish/`), Schach lernen, Tic Tac Toe (KI/zu zweit), Herzstadt (Brettspiel „mono“), Herzspur (Lichtrennen live), Poker (Duo + gegen KI, Spielgeld), Blackjack, Sudoku (allein/zu zweit, Punkte), Solitär, Snake, Nachzeichnen (nur lokal), Puzzle, Zusammen spielen (Party), Kartenspiel „Fragen“, Genshin-Tracker + Genshin Hub (Figuren/Teams/Tierliste aus `app/genshin/*.json`).
- **Heart Coins & Shop**: Spielgeld-Wallet (`coin_wallets`, `coin_ledger`), Tagesbonus 20, Shop (Rahmen, Kartendecks, Sudoku-Bretter, Gutscheine) – serverseitig.
- Push-Benachrichtigungen, „Update-Hinweis“, Online-/Aktivitätsanzeige, Telefon-Status (`call_status`), Farbwelt je Person, Herzfarbe je Person.

## 3. Aktueller Entwicklungsstand
- **Ablauf 14.12.2026:** v201–v217 brachten Einkauf mit Bildern/Preisen, Tetris/Snake neu, Design-System Hell/Dunkel (`ds.css`), Asset-Bibliothek, Kartenbilder, 3D-Deko, Anime-Stimmungskatzen, Farbwelten Katzennacht/Katzentag; v218/v219 (andere Session, Branch `redesign-referenz-start`) ein Start-Redesign (Hell/Dunkel/System, „WIR-Design-Final“, Migration `1797500000_wir_mood_note.js`). Dann **v220: `app/` und `shared/` zurück auf `vor-einkauf-preise`** – diese Neuerungen sind **nicht mehr im Code**, nur in Git (Tags `vor-zurueck-einkauf` = v219, `vor-katzennacht`, Commit `ec7fdfd` = v217). Datenbank blieb unberührt (Felder `grocery_entries.qty/price/img`, `moods.note`, Collection `daily_answers` bestehen weiter, werden vom App-Stand v220 nicht genutzt).
- Produktiv, von beiden genutzt. Die Tab-Leiste und die Hauptoptik wurden schon mehrfach umgebaut und zurückgerollt (Redesign 2 am 30.11.2026, `docs/redesign-status.md`; Design-Stand v205–v219 am 14.12.2026).

## 4. Verzeichnisstruktur
```
app/            App-Frontend (von PocketBase als publicDir ausgeliefert)
  index.html    alle Screens + Script/Link-Reihenfolge
  app.js sw.js  Kern / Service Worker
  *.js *.css    je Bereich eine Datei (games, snake, trace, poker, chat, grocery, zuhause*, lernen, …)
  assets/       nur ibu/ (Ibu senden)
  img/ spiele/ winter/ advent/ icons/   Bilder, Spiele-Icons (Twemoji-SVG), Deko, Advent, PWA-Icons
  lernen/       Lerninhalte (Daten-JS, PDFs, Kunstbilder, pdf.js)
  lib/          chess.js, stockfish (WASM), mono.js, Kataloge
  genshin/      icons.json, items.json, meta.json
shared/         base.css (Farbwelten), ui.js, look.js, push.js, update.js, activity.*, fx.*, PocketBase-SDK
pocketbase/     pb_hooks/ (wir_*.pb.js Routen/Hooks, *_lib.js Logik), pb_migrations/ (additiv), ANLEITUNG.md,
                collections*.json (Altbestand, historisch), 
push/           Dienst wir-push (Node)      home/  Dienst wir-home (Node, config.jsonc, extras.js)
ha/packages/    Home-Assistant-Paket        deploy/ Auto-Deploy (Skript, systemd, sudoers)
dev/            lokale Vorschau (lokal.js), Prüfskripte      scripts/ wait-deploy.sh
docs/           Doku (diese Dateien) + Entwürfe (zuhause/, vorschau/ untracked)
index.html      ALTE Seite (nicht die App)       .claude/ Agenten (finder, deploy-check), launch.json
```

## 5. Frontend-Architektur [verifiziert]
- **Single Page**: ein HTML, viele `.screen`-Sektionen; `UI.show(id)` (`shared/ui.js`) schaltet um, pflegt Verlauf für Zurück-Pfeile, setzt `body.in-app`/`in-sub`, feuert `wir:show`. Push-Links nutzen `#go=<id>`.
- **Module = IIFEs**, die auf `window.WIR_PB` (PocketBase-Client, in `app.js` erzeugt) und `window.UI` zugreifen. Reihenfolge der `<script>`-Tags in `index.html` ist die Abhängigkeitsreihenfolge.
- **State**: Server ist Quelle der Wahrheit (PocketBase); lokal nur `localStorage` für Präferenzen/Rekorde (`wir-theme`, `wir-winter`, `wir-snake-<userId>` …).
- **Styling**: viele CSS-Dateien in fester Ladereihenfolge; Variablen (10 Farbwelten) in `shared/base.css`, Karten-/Glas-Optik `a1.css`, `schlank.css` (kein Blur) und `winter.css` zuletzt. Siehe `docs/DESIGN_SYSTEM.md`.
- Tablet/PC als Zusatz (`app/tablet.css`, `@media (min-width:768px)`).

## 6. Backend-Architektur
- **PocketBase 0.40.5**: Auth (Collection `users`), Collections mit API-Regeln, Datei-Storage, Realtime (SSE), Hooks.
- **Hooks** `pocketbase/pb_hooks/`: `wir_*.pb.js` registrieren Routen (`routerAdd`) und Record-Hooks (`onRecord…`); `*_lib.js` enthält Logik (per `require`). Beispiele: `snake_lib.js` (Rundenplausibilität + Coins), `coins_lib.js`, `shop_lib.js`, `chat_lib.js`, `poker_lib.js`, `party_lib.js`, `gi_lib.js`.
- **`wir-push`** (`push/index.js`): meldet sich als Dienst-Superuser bei PocketBase an, pollt/queued (`push_queue`, `push_subs`, `push_log`) und sendet Web-Push an die **andere** Person. Bündelt Fotos/Einträge, drosselt Liebe-Pushes.
- **`wir-home`** (`home/index.js`): dauerhafte WebSocket zu Home Assistant; schreibt Gerätezustände in `home_state` (Realtime an beide Handys); nimmt Befehle nur von PocketBase (`POST 127.0.0.1:8095/cmd`) und prüft gegen `home/config.jsonc`. Ohne HA-Zugangsdaten läuft ein Simulator (`home/sim.js`). Zusatz: Einkauf↔HA-Todo-Liste (`home/einkauf.js`), Abfahrten/Pakete (`home/extras.js`).
- **Statische Auslieferung**: `app/` als publicDir; `/shared/*` per Hook `wir_shared.pb.js` aus dem Repo-Ordner `shared/`.
- Cron-Job für Backup (`1794700000_wir_backup_cron.js`) [verifiziert: Migration existiert; Inhalt nicht im Detail geprüft].

## 7. Datenbank (Collections, aus Migrationen; alle additiv)
Nicht jedes Feld hier; maßgeblich sind `pocketbase/pb_migrations/*.js` (Reihenfolge = Zahl im Dateinamen) und das Admin-UI. Die frühen Collections (`users`, `photos`, `dates`, `tabs`, …) stammen aus `collections*.json` (per Hand importiert) – **[unbekannt]**, ob das Live-Schema dort exakt dem JSON entspricht.
- **Basis**: `users` (u. a. `name`, `avatar`, `theme`, `heart_color`, `frame`), `photos`, `photo_folders`, `photo_likes`, `clay_photos`, `dates`, `date_events`, `date_kinds`, `tabs`, `tab_entries`, `tab_locks`(View), `pings`, `moods`, `mood_flags`, `support_requests`, `chat_messages`, `app_flags`, `online_watch`, `activity`, `call_status`.
- **Push**: `push_subs`, `push_queue`, `push_log`.
- **Spiele**: `chess_games`, `chessai_games`, `ttt_games`, `mono_games`, `trail_matches`, `poker_tables`, `casino_rounds`, `puzzles`, `party_games`, `party_steps`, `snake_games`, `solitaire_games`, `sudoku_progress`, `sudoku_scores`, `sudoku_coop`, `drawings`, `drawing_strokes`, `daily_answers` (ungenutzt).
- **Wirtschaft**: `coin_wallets`, `coin_ledger`, `shop_items`, `shop_purchases`, `vouchers`.
- **Zuhause/Einkauf**: `home_state`, `home_settings`, `home_prefs`, `home_todos`, `home_logos`, `grocery_lists`, `grocery_entries`, `grocery_custom`, `shared_settings`.
- **Sonstiges**: `advent_doors`, `pille_log`, `ibus`, `genshin_data`, `gi_profile`, `gi_team`, `gi_task`, Lernen: `lern_*` (Karten, Todos, Gens, Proben, Stoff, Dateien, Vokabeln, Notizen), Cockpit-Collections.
- **Regel-Muster**: lesen/ändern nur Beteiligte (`white = @request.auth.id || black = …`); sensible Schreibvorgänge nur über Hook-Routen (`createRule: null`).

## 8. API-Endpunkte (Hook-Routen, alle `requireAuth('users')` außer wo anders vermerkt) [verifiziert aus `routerAdd`]
- Aktivität/Konsole: `POST /api/act/beat`, `GET /api/act/presence`, `GET /api/console/{online,log,push}`, `POST /api/console/watch`
- Partner/Extras: `GET /api/wir/partner`, `/api/open-when/{categories,random}`, `POST /api/wir/call`, `POST /api/wir/photo-like`
- Chat/Support/Stimmung: `POST /api/support`, `/api/mood/ask`, `/api/support/{id}/{answer,close}`, `/api/chat/{read,typing}`, `/api/chat/{id}/react`
- Sync: `POST /api/sync/hold`, `/api/shake`
- Coins/Shop: `GET /api/coins/me`, `POST /api/coins/daily`, `/api/shop/{gift,tip,frame,frame/set,cosmetic,bomb}`, `GET /api/shop/catalog`, `POST /api/vouchers/{id}/{redeem,fulfill}`
- Spiele: `/api/games/{chess,ttt,mono}/…` (new/move/act/resign/draw), `/api/games/ttt/ai`, `/api/games/nudge`, `/api/games/sudoku/{finish,coop/…}`, `/api/games/snake/{new,{id}/finish}`, `/api/games/solitaire/…`, `/api/games/chessai/result`, `/api/casino/bj…`, `/api/poker…`, `/api/trail…` (Herzspur), `/api/party…`, `/api/puzzle…`, `/api/draw…`
- Weitere: `/api/advent…`, `/api/pille…`, `/api/wir/gi/…` (Genshin), `/api/cockpit/{status,cowork,verlauf}`
- Zuhause: `POST /api/home/cmd`, `GET /api/home/{rechte,abfahrten,orte,pakete,system}`
- Statisch: `GET /shared/{path...}`
- Zusätzlich greift die App **direkt auf Collections** per PocketBase-SDK zu (CRUD gemäß Regeln) und abonniert per Realtime.
- Hooks ohne eigene Route (Record-Hooks, z. B. in `wir_einkauf`, `wir_ibu`, `wir_liebe`, `wir_chat`) lösen Push/Validierung aus.

## 9. Authentifizierung und Benutzer
- E-Mail+Passwort-Login über `pb.collection('users').authWithPassword`, Sitzung im `authStore` (localStorage), `authRefresh` beim Start. Abmelden in den Einstellungen.
- **Genau zwei Nutzer**; Hooks nutzen `partnerOf()` (`wir_lib.js`) und werfen Fehler, wenn nicht genau zwei existieren.
- Nutzer-Erkennung für Spezialbereiche im Frontend: `Lernen` per Name/E-Mail „daniel“ (`app/lernen.js`), zusätzlich API-Regeln. [verifiziert]
- Konten/Passwörter stehen **nicht** im Repo. Lokal: Test-Zugänge in `lokal/zugang.env` (nie ausgeben).
- Security-Header: `pocketbase/pb_hooks/wir_header.pb.js` (neu, im Repo) setzt HSTS, Referrer-Policy, Permissions-Policy und eine **CSP im Report-Only-Modus** (Inline-Skripte in `index.html` verhindern vorerst „enforce"). Ob die Datei auf dem Server wirklich unter `/home/pingu/pb/pb_hooks/` liegt: der Auto-Deploy kopiert sie dorthin. Das Admin-UI `/_/` war am 13.11.2026 über den Funnel erreichbar; aktueller Stand **[unbekannt]**.

## 10. Synchronisierung zwischen den Partnern
- **Realtime**: `pb.collection(x).subscribe('*', …)` für Fotos, Reiter, Dates, Pings, Chat, Stimmung, Spiele, Einkauf, Wallets, Zeichnungen usw. (`app.js` `subscribe()`, je Bereichsdatei). Eigene Kanäle: `chat-typing`, `draw/<id>`, `trail/<id>`.
- **Asynchrone Zug-Spiele** (Schach, Tic Tac Toe, Herzstadt): Zug per Route, Gegner sieht es per Realtime + Push („Am-Zug“-Hinweis, „Erinnern“-Knopf `/api/games/nudge`).
- **Live-Halten/Schütteln** (`/api/sync/hold`, `/api/shake`): beide gleichzeitig → Effekt/Push.
- **Online/Aktivität**: `shared/activity.js` sendet Herzschläge, Server führt Sitzungen (`activity_lib.js`); im Hintergrund nur „Schließen“.
- **Push** an die jeweils andere Person über `wir-push`.

## 11. PWA, Service Worker, Cache [verifiziert `app/sw.js`]
- `manifest.json`: Name „Unsere App“, `short_name` „Wir“, `display: standalone`, Icons 192/512.
- Cache `wir-vNN`; `install` lädt `SHELL` (lange Liste) mit `cache:'reload'`, `skipWaiting`; `activate` löscht alte Caches, `clients.claim`.
- `fetch` (GET, nicht `/api/`, nicht `/_/`): **network-first** (Navigation normal, sonst `cache:'no-cache'`), Antwort wird gecacht, bei Offline Fallback aus Cache.
- `push`/`notificationclick`: Benachrichtigung anzeigen, Klick fokussiert App und sendet `{go}` an die Seite (`#go=` beim Kaltstart).
- Update-Hinweis: `shared/update.js` registriert den SW und zeigt „✨ Neue Version“, sobald `CACHE` wechselt; Knopf „App neu laden“ in den Einstellungen. Zusätzlich Push bei App-Update [ANLEITUNG].
- Wichtig: Dateien, die nicht in `SHELL` stehen, werden erst nach erstem Abruf gecacht (z. B. Lernmaterial).

## 12. Bekannte Fehler / offene Aufgaben
(Quelle: `pocketbase/ANLEITUNG.md`, `docs/*status.md`; keine Gewähr auf Aktualität)
- Apple Pencil/iPad bei Draw Pro nicht getestet; Draw-Pro-Leinwand fest 1200×1600; Puzzle ohne Live-Halten/„Parallel“ [ANLEITUNG].
- Genshin: Lücken bei Reisenden/Mannekina/Sandrone, einigen Set-Bildern [ANLEITUNG].
- `daily_answers`/`fthemen.*`: Tägliche Frage wurde in v207 wieder entfernt; Collection bleibt ungenutzt.
- Backups: In Cloud-Sessions kein SSH → DB-Backups vor Änderungen müssen von Daniel/lokal ausgelöst werden (`docs/aufraeumen-status.md`).
- CSP läuft nur als Report-Only; Umstellung auf „enforce“ setzt voraus, die 2 Inline-`<script>`-Blöcke aus `app/index.html` auszulagern (nicht erledigt).
- Nach dem Rollback v220 sind einige ANLEITUNG-Abschnitte (v201–v219) **beschreibend für Git-Stände, nicht für den Live-Code** (Tetris, Kartenbilder, 3D-Deko, Katzenwelten, Einkauf-Preise-UI, Design-System).
- Keine automatisierten Tests, kein CI **[verifiziert]**.
- Ob Live-Datenbank und Repo-Migrationen vollständig übereinstimmen: **[unbekannt]**.

## 13. Entscheidungen aus der Zusammenarbeit (nicht aus dem Code ableitbar)
(Quelle: `CLAUDE.md`, ANLEITUNG-Chronik; Ergänzungen von Daniel willkommen)
- **Server-Umzug 04.11.2026** vom Raspberry Pi auf einen VPS; `wir-pi` bleibt Rückfallebene (Dienste aus). Pfade/Nutzer blieben gleich.
- **Spielgeld only**: Coins/Casino/Poker/Shop sind rein spielerisch.
- **Redesign-Geschichte**: A1 (Okt, bis heute die Grundoptik), Redesign 2 (Nov, am 30.11. zurückgerollt auf v146), Aufräumen (v148–150), Design-System Hell/Dunkel (v205) und Katzenwelten (v213+) – beides am 14.12.2026 mit v220 **wieder zurückgenommen**. Es gelten die zehn klassischen Farbwelten (Rosé als Standard). Warum zurückgerollt wurde, ist im Repo nicht vermerkt: **[unbekannt, Daniel fragen]**.
- **Untere Leiste**: 5 Hauptreiter, keine neuen hinzufügen. Zwischenzeitlich gab es ein Seitenmenü (v105), das wieder entfernt wurde.
- **Rücksetzen ohne Gewalt**: immer Tag `vor-<thema>` + `git checkout <tag> -- <dateien>` + neuer Commit; nie force.
- **Lernen**: AP2-Mappen bewusst nur für Daniel (Prüfung 25.11.2026 – inzwischen vorbei); Englisch/Ethik/Politik/Kunst/Deutsch sind Idas Lernbereiche.
- **Datenschutz**: Zugangsdaten nie im Repo/Chat; Browser spricht nie direkt mit Home Assistant.
- **Zusammenarbeit mit mehreren KIs** (ab 15.12.2026): ChatGPT/Codex übernimmt Design, UI/UX, Animationen, Game-Assets, Charaktere, Minispiele; Claude Code Backend, Deploy, Infrastruktur und Integration. Regeln: `AGENTS.md`, `docs/HANDOVER.md`. Genaue Aufgabenteilung im Detail: **[unbekannt, mit Daniel klären]**.
- Die zurückgenommenen Katzenwelten basierten auf einem **ChatGPT-Design-Blatt** (Palette, Radien); Bilder und Blatt sind nur noch in Git-Historie (`ec7fdfd`).
