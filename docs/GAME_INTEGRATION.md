# GAME_INTEGRATION – Minispiele in „Wir“ einbauen

Stand `wir-v220`. (Hinweis: Tetris, Kartenbilder und 3D-Deko aus v203–v217 sind mit dem Rollback v220 **entfernt**; sie liegen nur noch in Git, z. B. Commit `ec7fdfd`.) Verifiziert an `app/snake.js`, `app/trace.js`, `app/spiele-menu.js`, `app/index.html` (`#s-games`, `#s-tetris`), `pocketbase/pb_hooks/snake_lib.js`, `wir_snake.pb.js`, `shop_lib.js`, `pb_migrations/1794000000_wir_snake.js`. **Es gibt keine Spiel-Engine/kein Framework**: jedes Spiel ist eine eigene IIFE-Datei mit eigenem Canvas oder DOM. Es gibt **keine** Sound-Infrastruktur und **kein** Sprite-/Atlas-System im Repo (**[nicht vorhanden]**).

## 1. Spielearchitektur im Bestand
| Typ | Beispiele | Wo läuft die Logik | Speicherung |
|---|---|---|---|
| **Solo, nur lokal** | Nachzeichnen (`trace.js`: Kamera + Vorlage, nichts wird hochgeladen) | komplett im Browser | nichts oder `localStorage`, keine DB |
| **Solo mit Server-Wertung** | Snake, Solitär, Schach gegen KI, Blackjack, Sudoku | Spiel im Browser, Server gibt Runde aus (`…/new`) und prüft Ergebnis (`…/{id}/finish`), vergibt Coins | Collection je Spiel (`snake_games`, `solitaire_games`, `chessai_games`, `casino_rounds`, `sudoku_scores`) |
| **Zu zweit asynchron** | Schach, Tic Tac Toe, Herzstadt (mono) | **Server** validiert jeden Zug (`wir_spiele.pb.js`), Client rendert | `chess_games`, `ttt_games`, `mono_games`; Gegner via Realtime + Push |
| **Zu zweit live** | Herzspur, Poker, Sudoku-Coop, Zeichnen, Puzzle, Party | Server-Zustand + Realtime-Kanäle (`trail/<id>`, `draw/<id>`) | `trail_matches`, `poker_tables`, `sudoku_coop`, `drawings`, `puzzles`, `party_games` |

Grundsatz: **Der Client ist nie Autorität** für Punkte, Coins oder Sieger. Alles, was Coins/Ranglisten berührt, wird im Hook geprüft (Plausibilität, Zeit, Besitz der Runde, einmalige Gutschrift per Ledger-Schlüssel `game:<spiel>:<id>`).

## 2. Registrierung eines neuen Spiels – Checkliste (alle Schritte nötig)
Beispiel `meinspiel`, Screen `s-meinspiel`, Präfix `ms`.
1. **Screen** in `app/index.html` (Bereich der Spiele-Sektionen, vor `s-settings`):
   ```html
   <section class="screen page sub" id="s-meinspiel" data-tab="s-games" data-title="Mein Spiel" data-area="games">
     <div class="sub-head g-head"><button class="back-btn" data-go="s-games" aria-label="Zurück">←</button><h2>Mein Spiel</h2></div>
     …Spielfläche (Canvas/DOM)…
   </section>
   ```
   `data-tab="s-games"` hält den Reiter „Spiele“ markiert, `data-area="games"` gruppiert (Konsole/Aktivität), `.sub` blendet die Tab-Leiste aus.
2. **Karte** in `#s-games` (in die passende `<h3 class="g-group">`-Gruppe: „Zu zweit“, „Denkspiele“, „Casino“, „Genshin“):
   `<button class="g-card glass" data-go="s-meinspiel" data-game="meinspiel" type="button"><span class="gc-ico gc-emoji">🎮</span><b>Mein Spiel</b><small id="gcMeinspielStatus"></small></button>`
3. **Spiele-Menü** `app/spiele-menu.js`, Objekt `G`: `meinspiel: { name, c: '#hex', art: 'meinspiel', tip, partner:1?, col:'<collection>', who:'user="@"', row: r => [...], stats: rs => [...] }`. `direct:1` = Karte öffnet das Spiel sofort ohne Untermenü (so bei Nachzeichnen und Genshin; Muster `trace: { …, direct: 1 }`). `@` wird durch die eigene User-ID ersetzt; `col` nur setzen, wenn die Collection für den Nutzer **listbar** ist.
4. **Icon** `app/spiele/meinspiel.svg` (Twemoji-Stil, wird als `--art` in der Spielreihe gezeigt) + in `SHELL` eintragen.
5. **Script** `app/meinspiel.js` (+ optional `meinspiel.css`) in `app/index.html` einbinden (Scripts am Dateiende, z. B. nach `trace.js`/`fragen.js`; CSS-Link vor `schlank.css`, damit `schlank.css`/`winter.css` zuletzt bleiben) und in `SHELL` von `app/sw.js` aufnehmen. **`CACHE` erhöhen.**
6. **Server (nur wenn Wertung/Coins/zu zweit):** Migration `pb_migrations/<neue Zahl>_wir_meinspiel.js` (additiv, idempotent, Regeln: `createRule/updateRule/deleteRule: null`, `listRule` auf Beteiligte/`authed`), Hook `pb_hooks/wir_meinspiel.pb.js` (Routen) + `pb_hooks/meinspiel_lib.js` (Logik) nach Vorbild Snake.
7. **Doku**: Abschnitt in `pocketbase/ANLEITUNG.md` (Rücksetz-Weg), ggf. diese Datei.

## 3. Navigation, Lebenszyklus
- Öffnen: `data-go`/`UI.show('s-meinspiel')`. Zurück: `.back-btn` (Verlauf).
- Pflicht-Verhalten jedes Spiels (Vorbild `snake.js`):
  - `isActive = () => $('s-meinspiel').classList.contains('active')`; Eingaben/Loop nur wenn aktiv; Tastatur ignorieren, wenn ein Eingabefeld oder Sheet offen ist.
  - `document.addEventListener('wir:show', e => …)` – beim Verlassen **pausieren**, beim Betreten neu messen (`resize`).
  - `visibilitychange` (hidden) → pausieren; `pagehide` → Stand speichern.
  - Laufender Stand bleibt im Gerät (`localStorage`, Schlüssel mit User-ID: `wir-snake-<id>`), beim Beenden löschen.
- Spielmenü pro Spiel: `g-menu-btn` (⋯) mit Optionen wie Steuerung ein/aus.

## 4. Einzelspieler
- Spielschleife: `requestAnimationFrame` mit festem Zeitschritt (Snake: Akkumulator `acc`, `last`), Pause stoppt rAF. Zufall: `Math.random()`. Brettgröße aus Container messen (`resize()`), Canvas-Auflösung an `devicePixelRatio` anpassen.
- Mit Wertung: beim Start `POST /api/games/<spiel>/new` → `{id}`; beim Ende `POST /api/games/<spiel>/{id}/finish` mit **Rohdaten** (z. B. Herzen, Sekunden), nicht mit Punkten. Der Server rechnet Punkte selbst, prüft Plausibilität (Rate pro Sekunde, vergangene Zeit seit `created`), setzt `status` (`active|done|given`), vergibt Coins **einmal** und meldet Rekorde an die andere Person (Push).
- Lokal-only: wie Nachzeichnen; kein Server, keine Coins, keine Wertung im Spiele-Untermenü.

## 5. Mehrspieler und Synchronisierung
- **Asynchron (Züge)**: Partie-Datensatz mit beiden Spielern (`p1`/`p2` oder `white`/`black`), `turn`, `status`, Zustand (FEN/JSON). Zug = `POST /api/games/<spiel>/{id}/move`; Server prüft „am Zug“ + Regelgültigkeit, speichert, queued Push „Du bist dran“. Client abonniert `pb.collection('<x>_games').subscribe('*', …)` und rendert neu. „Erinnern“: `POST /api/games/nudge`.
- **Live**: zusätzlich Realtime-Kanal (`pb.realtime.subscribe('trail/'+id, cb)`) für flüchtige Daten; dauerhafte Daten in der Collection. Beim Verlassen abmelden (`unsub`).
- Einladen: Route `…/new`/`…/invite`, Gegner = `partnerOf()` (es gibt nur einen Partner; kein Matchmaking, keine Lobby).
- Spielstand-Rechte: Collection-Regeln wie `white = @request.auth.id || black = @request.auth.id`; nie vom Client frei beschreibbar.

## 6. Punkte, Coins, Fortschritt
- **Spielgeld „Heart Coins“**: `shop_lib.earnGame(app, uid, '<spiel>', coins, refId, label)` – höchstens **15 Gutschriften pro Person und Tag** (`GAME_EARN.perDay`), idempotent über Schlüssel `game:<spiel>:<ref>`. Snake-Staffel als Beispiel: ab 100/250/500/1000 Punkten 3/6/10/15 Coins. Tagesbonus 20 Coins (`coins_lib`).
- Bestenlisten: Collection mit `score`, `user`, `created`; Anzeige im Spiele-Untermenü über `stats`/`row` in `spiele-menu.js` (liest per `listRule`).
- Nie echte Währung, keine Auszahlung (Spielgeld-Prinzip). Shop-Gutscheine sind der einzige „Gegenwert“ und laufen über den bestehenden Shop-Code.
- Lokaler Fortschritt (Rekorde, Einstellungen): `localStorage`, Schlüssel `wir-<spiel>-…`, immer in `try/catch` (iOS Private Mode).

## 7. Assets organisieren (Konvention für neue Spiele)
Es gibt noch keine Spiele-Asset-Struktur; empfohlen und konsistent mit dem Bestand:
```
app/spiele/<spiel>.svg            Menü-Icon (Pflicht)
app/assets/<spiel>/               Sprites, Hintergründe, Sounds, Animationen des Spiels
  sprites/*.webp|png              Einzelbilder (transparent), Sprite-Sheet nur wenn nötig (+ .json mit Frames)
  bg/*.webp                       Hintergründe (Hell/Dunkel-tauglich oder je Welt)
  audio/*.mp3|ogg                 (Hinweis: bisher kein Sound im Projekt – iOS erlaubt Audio nur nach Nutzer-Geste)
  LICENSE.txt                     Quelle/Lizenz (Pflicht bei Fremdmaterial)
app/<spiel>.js  app/<spiel>.css   Logik + Stil
```
Vorbild bestehender Assets (aktueller Stand): `app/assets/ibu/`, `app/winter/`, `app/advent/`, `app/spiele/*.svg` (die früheren `app/assets/karten/` für Poker/Blackjack wurden mit v220 entfernt). Die meisten Spiele zeichnen ohne Bilddateien (Canvas/DOM/Emoji). Wichtige Assets in `SHELL` (`sw.js`), große/seltene nicht (nachladen beim ersten Öffnen; ein Spiel darf ohne Netz scheitern, ohne die App zu stören). Charaktere/Figuren als transparente WebP/PNG; Animationen bevorzugt per CSS-`transform`/Canvas, nicht als große GIFs.

## 8. Mobile Touch-Steuerung
- Muster aus Snake: Gesten auf dem **ganzen Spielbereich** (`pointerdown/up` + Schwelle für Wischen; Tippen = Aktion), zusätzlich große Bildschirmtasten (`pointerdown` + `preventDefault`) und Tastatur (Pfeile/WASD/Leertaste = Pause) für PC/iPad.
- Scrollen des Seitenhintergrunds während des Spiels unterbinden: `touchmove` mit `{ passive: false }` + `preventDefault()` nur solange eine Runde läuft; Spielfläche mit `touch-action:none`.
- Ziele ≥ 44 px; Steuerung im ⋯-Menü abschaltbar; Daumenreichweite unten, Safe Area unten beachten; Bildschirmtastatur-Höhe `--kb`.
- Kein Hover-Zwang, keine Rechtsklicks, keine Doppeltipp-Zoom-Fallen (`touch-action:manipulation`).

## 9. Performance und PWA
- Ziel: flüssig auf älteren iPhones (WebKit). Canvas statt vieler DOM-Knoten bei > ~200 beweglichen Elementen; Objekte wiederverwenden; kein `backdrop-filter` über dem Spielfeld; Schleife pausieren, wenn Seite/Tab nicht aktiv.
- Keine neuen Bibliotheken/Engines (Phaser, Three.js …) ohne Rückfrage; falls zwingend, eingecheckt unter `app/lib/` mit Lizenz, **nicht** in `SHELL` bei > 100 KB, Laden erst beim Öffnen des Spiels (dynamisch per `<script>` aus der eigenen Datei, nicht aus dem Netz). **CSP beachten** (`wir_header.pb.js`, Report-Only): keine Inline-Skripte, keine externen Hosts außer Google Fonts, `wasm-unsafe-eval` ist erlaubt (Stockfish).
- Service Worker ist network-first (siehe `PROJECT_CONTEXT.md` §11): Spielcode kommt bei Netz immer frisch; offline aus Cache. Neue Dateien **müssen** in `SHELL`, sonst fehlen sie offline.
- Speicher: `localStorage` ~5 MB gesamt; große Daten gehören nicht dorthin.
- `prefers-reduced-motion` respektieren; Farben nur über Variablen, damit alle zehn Farbwelten funktionieren (Spielfeld-Farben dürfen fest sein, aber Kontrast prüfen).

## 10. Empfehlungen für künftige Spiele
- Eher **Solo/arcade mit Server-Wertung** (Muster Snake) oder **zu zweit asynchron** (Muster Tic Tac Toe) wählen; echtes Echtzeit zu zweit nur mit Server-Zustand (Muster Herzspur) und erst nach Absprache.
- Spielgrafik/Charaktere/Animationen (Aufgabe von ChatGPT/Codex) dürfen frei gestaltet werden, **müssen aber** die Checkliste §2 einhalten, in allen Farbwelten lesbar sein und ohne Serveränderung lauffähig bleiben, bis eine Wertung gebraucht wird. Serverteile (Migration, Hooks, Coins) **vorher mit Daniel/Claude Code abstimmen**, weil sie live gehen und DB-Schema/Backup betreffen (`AGENTS.md` §5, `DEPLOYMENT.md`).
- Bei neuen Spielen **nicht** `app/games.js` (1415 Zeilen, Schach/TTT/Sudoku) erweitern, sondern eigene Datei anlegen (Muster `snake.js`).
- Keine neuen Reiter in der unteren Leiste; Spiele nur in „Spiele“.
- Vor dem Push: lokale Vorschau (`node dev/lokal.js`), Handy-Größe, mehrere Welten (hell/dunkel), Pause/Verlassen/Zurückkehren, Server-Fehlerfall (Route nicht erreichbar → Spiel darf nicht abstürzen, Meldung `UI.errText(err)`).

## Kleine Geheimnisse ab wir-v225

Gemeinsames Rätselspiel ohne Punkte. In Kapitel I erschließen ein Lesezeichen und eine Melodie den Zugang zum Garten. Kapitel II verbindet Blüten, Brunnen, Fernrohr und Sternenuhr. Beide Personen dürfen jeden Schritt übernehmen. Jeder Client hat eine eigene Kamera und Ansicht. Ein bestätigter Zug synchronisiert den Schritt und damit Inventar und Raum. Die Revisionsnummer steigt auch beim gemeinsamen Neustart nach dem Ende.

Die Vollbildansicht von s-geheimnisse verwendet eine orthografische Projektion in geheimwelt.js. Eine unsichtbare Farbkarte aus denselben Flächen entscheidet, welcher Gegenstand berührt wurde. Keine sichtbaren Zielmarkierungen. Horizontal wischen dreht, vertikal wischen neigt die Kamera zwischen 16 und 70 Grad. Zwei Finger zoomen. Mit ↑ und ↓ sind die gleichen Neigungen erreichbar. Das Haus setzt den Blick zurück. Optionale Tipps stehen im Inventar. Der Pfeil führt zur vorherigen Seite.

### Katalog ab wir-v228
Die ursprünglichen Schaltflächen bleiben in gmSources für Status und Navigation. Neue Kacheln in app/spiele-menu.js in catalog, targets und art eintragen. Das Untermenü öffnet über launch das bestehende Spiel.
