# DESIGN_SYSTEM – Wir (Stand `wir-v220`, 15.12.2026)

> **Achtung, Stand:** Am 14.12.2026 wurde `app/` + `shared/` per Commit `8522100` (wir-v220) auf den Stand `vor-einkauf-preise` (≈ wir-v200) **zurückgesetzt**. Das neuere „Design-System Hell/Dunkel“ (`ds.css`), die Katzenwelten, Asset-Bibliothek (Phosphor, Kartenbilder, Stimmungskatzen, 3D-Deko) und die Startseiten-Redesigns v218/v219 sind **nicht mehr im Code**. Sie sind über Git wiederherstellbar: v219 = Tag `vor-zurueck-einkauf`, v217 = Commit `ec7fdfd`, Katzenwelten-Vorstufe = Tag `vor-katzennacht`. **Dieses Dokument beschreibt nur, was auf `main` jetzt wirklich liegt.** Wird einer der Stände zurückgeholt, muss diese Datei neu geprüft werden (siehe `docs/HANDOVER.md`).

Quellen: `shared/base.css`, `shared/look.js`, `app/a1.css`, `app/layout.css`, `app/schlank.css`, `app/tablet.css`, `app/winter.js`, `app/index.html`, `app/sw.js`. **Maßgeblich ist, was am Ende der Kaskade gewinnt.** Ladereihenfolge (`app/index.html`): `shared/base.css → activity.css → fx.css → style.css → games.css → schach-lernen.css → coins.css → casino.css → frames.css → layout.css → a1.css → lernen.css → kuss.css → call-btns.css → neu-knoepfe.css → kunst.css → deutsch.css → geburtstag.css → flow.css → draw.css → drawpro.css → party.css → puzzle.css → genshin*.css → swipe.css → match.css → tablet.css → blume.css → ibu.css → advent.css → pille.css → spiele-menu.css → trace.css → schlank.css → winter.css`. Neue, überschreibende Regeln gehören **in eine neue Datei am Ende dieser Liste** (oder ans Ende von `schlank.css`/`winter.css`, falls es nur um Performance bzw. Deko geht) – nicht in `base.css`.

## 1. Farbwelten (`html[data-theme="…"]`)
Zehn Welten, in `shared/look.js` (`THEMES`, mit `theme-color`-Hex) und in `shared/base.css` (Variablenblöcke) definiert; Auswahl-Knöpfe `.swatch[data-theme]` in den Einstellungen (`app/index.html`). Gespeichert pro Person in `users.theme` (Text) + `localStorage wir-theme`. **Unbekannte Werte fallen auf `rose`** (Standard, `:root`). Kein `prefers-color-scheme`, keine Automatik.

| Welt | Typ | `--bg1` | `--accent` / `--accent2` | `--ink` |
|---|---|---|---|---|
| `rose` (Standard) | hell | #fff4f8 | #e0457b / #f88fb5 | #b8165a |
| `pastell` | hell | #fff1f6 | #ff86b9 / #c3a1ff | #4b2a3b |
| `zuckerwatte` | hell | #F4E7F8 | #E3AADD / #C8A8E9 | #5d3470 |
| `pfirsich` | hell | #fffaf6 | #f26d5b / #f7a072 | #8c3b28 |
| `lavendel` | hell | #f8f2ff | #b46bff / #ff7ab8 | #5a2a8a |
| `gluehwein` | dunkel | #2e0815 | #e87d87 / #eca59d | #fde9e6 |
| `mondnacht` | dunkel | #170425 | #7B337E / #6667AB | #F5D5E0 |
| `glut` | dunkel | #070a16 | #ff8f3a / #ffb35c | #f3f1ee |
| `rosenacht` | dunkel | #0f0711 | #ff6fb5 / #b45cff | #fbeef5 |
| `aurora` | dunkel | #06070b | #7b5cff / #2fd4c4 | #f2f3f7 |

**Variablen-Familie je Welt (immer diese benutzen):** `--bg1/2/3` (Hintergrundverlauf 165°), `--ink`, `--ink-soft`, `--ink-faint`, `--accent`, `--accent2`, `--accent3`, `--accent4`, `--accent-ink` (Text auf Akzent), `--glass`, `--glass-strong`, `--glass-border`, `--shadow` (RGB-Tripel → `rgba(var(--shadow),.14)`), `--input-bg`, `--input-ink`, `--placeholder`, `--liquid1/2`, `--glow`, `--glow2`, `--paper*` (Briefpapier), `--chip`, `--swatch`; gemeinsame Ableitungen in `:root` (`--card`, `--card-line`, `--ok`, `--warn`, `--cloud1..4`, `--switch-on`, `--clock-to`, `--orb-off`, `--sc-*`). `a1.css` ergänzt `--r-card:28px`, `--r-tile:22px`, `--a1-grad:linear-gradient(135deg,var(--accent2),var(--accent))`.
**Hell/Dunkel erkennen:** jede Welt setzt `color-scheme:light|dark`. Die dunklen Welten haben `--card`/`--card-line`-Overrides (z. B. `glut`, `rosenacht`).
**Farbverläufe:** Hintergrund `linear-gradient(165deg,--bg1,--bg2,--bg3)`; über `body::before` (`a1.css`) vier weiche Farbwolken (`--cloud1..4`, `blur(8px)`), bei `pastell` Verlauf von unten. Akzentverläufe: `--a1-grad`, Schalter `--switch-on`, Tab-Ball `linear-gradient(135deg,--accent2,--accent)`.
**Herzfarben pro Person** (`users.heart_color`, je Farbe nur eine Person; `shared/look.js` `HEART_COLORS`, `window.WIR_HEARTS` = `{me,partner}`) – unabhängig von der Farbwelt; Partner-Farbe leuchtet am Herz.
**Zuhause** (Smart-Home-Bereich) ist ein eigenes Shadow-DOM (`zuhause*.css`, `zuhause-pastell.css` für helle Welt); ändert man dort Farben, die Dateien `zuhause-tab.css`/`zuhause-handy.css` beachten.

**Regel:** Neue Komponenten nur mit Variablen färben (alle **zehn** Welten, hell und dunkel, müssen passen). Feste Hex-Werte nur für Spielfeld-/Illustrationsfarben (Bretter in `games.css`, Spiel-Icons) – Kontrast ≥ 4.5:1 prüfen.

## 2. Typografie
- Standardschrift **Quicksand** (`body` in `base.css`, 300–700). Zusätzlich per Google Fonts geladen (`index.html`): Caveat 500/700 und Dancing Script 600 (Handschrift: Briefe, Öffne-wenn), Patrick Hand und Inter (Inter wird geladen, im CSS aber nirgends benutzt). Inputs 16 px (verhindert iOS-Zoom), Buttons erben die Schrift. Kein Self-Hosting → ohne Netz Systemschrift. Es gibt **keine feste Typo-Skala** (keine `--t-*`-Tokens); Größen stehen pro Komponente (Titel `.topbar h1`, Karten, `.chip-btn` 13 px/700, `.mem-btn` 15 px).
- Gewichte: Überschriften/Zahlen 700–800, Fließtext 500–600.

## 3. Abstände, Radien, Schatten
- **Keine Spacing-Tokens.** Üblich: Seitenrand 16 px (+ `env(safe-area-inset-*)`), Lücken 8/12/14/18 px, Kartenpadding ~18–22 px.
- Radien: Karten `var(--r-card)` = 28 px (a1.css; `base.css` selbst 26 px), Kacheln `--r-tile` 22 px, Eingaben 16 px, Knöpfe 22–26 px (Pille), Listenzeilen 20 px, runde Knöpfe 50 %.
- Schatten: `0 10px 30px rgba(var(--shadow),.10)` + `inset 0 1px 0 rgba(255,255,255,.45)`; Tab-Ball `0 6px 18px … .45`.

## 4. Karten und Glaseffekte
- `.glass` (`a1.css`): `background:var(--glass)`, `1px solid var(--glass-border)`, Schatten wie oben, **auf dem Papier** `backdrop-filter: blur(22px) saturate(160%)`.
- **Aber:** `app/schlank.css` setzt global `backdrop-filter:none!important` (Performance auf iPhones, seit „Leistungsmodus entfernt“ v183). **Tatsächlich gibt es also keinen Blur**; Glas wirkt nur durch halbtransparente Fläche + Rand + Wolken-Hintergrund. Blur neu einzuführen erfordert, `schlank.css` zu ändern – iPhone-Abstürze beachten (Chronik „iPhone-Abstürze“).
- Karten: `.card.glass`, `.g-card` (Spiele), `.st-*` (Start), `.set-card` (Einstellungen), Sheets `.sheet` (Bottom-Sheets, `UI.sheet`).
- Tablet/PC (`layout.css`, `tablet.css`): `.page > *` max. 640/760 px, Spiele zentriert 560 px, Spielegrid 3/4 Spalten, Chat ab 1100 px als Seitenpanel (`body.chat-docked`).

## 5. Navigation
- **Untere Leiste** `nav.tabbar#tabbar` mit **genau 5 Reitern** (Start · Erinnerungen · Zuhause · Spiele · Wir zwei; `data-go="s-home|s-memories|s-zuhause|s-games|s-wir"`, Zustand `.on`). **Keine neuen Reiter.**
- Aussehen: Leiste mit SVG-Muldenpfad (`.tab-shape path`, Füllung `--bg2`) und gleitendem **Tab-Ball** (54 px, Akzentverlauf, trägt das Icon des aktiven Reiters, `.tb-ic`). `app/nav.js` rechnet Ball und Mulde per Feder (`requestAnimationFrame`; nur `transform` und Pfad `d`); bei `prefers-reduced-motion` springt sie ohne Animation. Höhe 68 px + Safe Area (`--nav-h`).
- **Nur auf Hauptseiten sichtbar** (`body.in-app`); auf Unterseiten (`.sub`, `body.in-sub`) ist sie weg und oben links gilt `.back-btn` (44×44, rund). `UI.show` ergänzt sonst einen schwebenden `#backFloat`.
- Kopfleiste `.topbar` (Höhe `--top-h` = 64 px + Safe Area): Avatar links, Titel mittig, Chat/Coins rechts.
- Tablet/PC: Navigation laut Kopfkommentar in `layout.css` als Seitenleiste (ab 768 px; ab 1100 px breit mit Beschriftung) – Details dort prüfen.
- Spiele: Karten `.g-card` in Gruppen (`.g-group`: Zu zweit · Denkspiele · Casino · Genshin), Tipp öffnet bei den meisten Spielen das Untermenü `s-gamemenu` (`spiele-menu.js`).

## 6. Buttons und Eingaben
- Primär `.mem-btn` (Höhe 52, Radius 26, Akzentverlauf), `.love-send`, `.st-ask`; sekundär `.pack-btn` (min. 44 px, `--glass-strong`), `.chip-btn` (13 px/700), Segmente `.seg`/`.seg.on` (Höhe 42, Radius 20), runde Knöpfe `.back-btn`/`.folder-btn` (44 px), `.hc-btn` (Herzfarbe, 42 px), Schalter `.switch` (52×30). Press: `transform:scale(.95–.97)`; Fokus: `outline:3px solid var(--accent2)`.
- Eingaben: `--input-bg`/`--input-ink`, Radius 16, min. 50 px hoch, 16 px Schrift.
- Touch-Ziele ≥ 44 px, kein Hover-Zwang (Hover-Regeln nur in `@media (hover:hover)`).

## 7. Animationen
- Keyframes z. B. `floatUp`, `shake`, `beat`, `pop`, `fresh`, `burst`, `fxWobble`, `fxPulse`, `fxGlow`, `syncGlow` (`base.css`, `fx.css`), dazu viele bereichsspezifische (insgesamt > 100 im Projekt). Herz-Effekte per Canvas in `shared/fx.js` (max. 70 Herzen, `pointer-events:none`, nur solange sichtbar).
- Seitenwechsel: Opazität/Transform .45 s (`.screen`); `schlank.css` kürzt Übergänge und schaltet Antippen sofort.
- Nur `transform`/`opacity` animieren; kein Layout; Schleifen pausieren, wenn Seite nicht `.active` ist.
- `prefers-reduced-motion: reduce`: global in `base.css` auf ~0 ms (`animation-duration:.001ms!important`, Hintergrund-Herzen aus); `nav.js` springt direkt. Neue Animationen müssen damit zurechtkommen (`UI.reduced()` im JS).
- **Winter-Deko** (`winter.js/.css`: Schnee, Lichterkette, kleine Bilder aus `app/winter/`, Advent-Lichterkette): **Standard an** (`localStorage 'wir-winter' !== '0'`), Schalter in Einstellungen.

## 8. Hell/Dunkel
Es gibt 5 helle (rose, pastell, zuckerwatte, pfirsich, lavendel) und 5 dunkle Welten (gluehwein, mondnacht, glut, rosenacht, aurora); kein Umschalter „Hell/Dunkel“ und keine Systemfolge. Neue Komponenten **in allen zehn** prüfen, mindestens in `rose`, `pastell`, `glut`, `aurora` als Stichprobe (hell/zart, dunkel/kontrastreich).

## 9. Responsive und Safe Areas
- Mobile first (iPhone-PWA), Seiten-Padding `max(16px, env(safe-area-inset-left/right))`, oben `--top-h`, unten `--nav-h` (auf Unterseiten nur Safe Area). Schmale Handys ≤ 360 px (`.topbar` enger) und Bildschirmtastatur (`--kb` aus `visualViewport`, Sheets bleiben darüber) sind in `base.css` abgedeckt. `html{touch-action:manipulation}` gegen Doppeltipp-Zoom.
- Breakpoints: 768 px (Tablet), 1024–1180 px und ≥ 1181 px (`tablet.css`), 1100 px (`layout.css`: Mehrspalten, Chat-Panel). Test: 375×812, 768×1024, ≥ 1280.

## 10. Vorhandene Bild-Assets (aktueller Stand)
| Pfad | Inhalt | Lizenz/Quelle |
|---|---|---|
| `app/assets/ibu/` | Kopf/Körper/Schwanz (Ibu senden) | – |
| `app/spiele/*.svg` | Spiele-Icons (16 Stück: bj, chess, chessai, genshin, hub, mono, party, pokerai, pokerduo, puzzle, snake, solitaire, sudoku, trace, trail, ttt) | Twemoji, CC-BY 4.0 |
| `app/img/clay/` | 12 Clay-Figuren (+ `_thumb`) | eigene Fotos |
| `app/img/geburtstag-kamera.png` | Geburtstags-Kamera | – |
| `app/winter/*.webp` | Winter-Deko (17 Bilder) | – |
| `app/advent/` | Adventskalender-Bilder/GIFs | – |
| `app/lernen/kunst/*.jpg` | Kunstwerke (Idas Lernbereich) | – |
| `app/icons/` | PWA-Icons 192/512, apple-touch-icon | – |
| `app/lib/…`, `app/genshin/*.json`, `app/lernen/files/`, `app/lernen/vendor/` | Bibliotheken/Daten (chess.js, Stockfish-WASM, pdf.js, Genshin-Daten) | je mit Lizenz-Datei |
Sonst: Emoji als Icons in Karten (`gc-emoji`), Inline-SVG-Linienicons in der Leiste (`.ico-line`), Pixel-Katzen/Stimmung in `app/katzen.js` + `app/pixel.js` (Code-gezeichnet). **Nicht vorhanden (zurückgesetzt):** Phosphor-Sprite, Kartenbilder, Anime-Stimmungskatzen, 3D-Modelle, `img/katze/`, `assets.css`.
Format-Konventionen: Deko als **WebP** (transparent), Illustrationen **PNG**, Icons **SVG**, Fotos JPG; Dateinamen klein mit Bindestrichen.

## 11. Regeln für neue Grafiken und Komponenten
1. **Variablen statt Hex**; in hellen **und** dunklen Welten prüfen. Bilder entweder neutral genug für beide oder je Welt umschalten (`html[data-theme="…"]{--img-…:url(…)}`).
2. Transparente Hintergründe, keine eingebrannten Schlagschatten/Rahmen, sauber freigestellt (kein Halo).
3. Größe: Raster-Assets höchstens ~2× Anzeigegröße, WebP bevorzugt, einzelne Datei möglichst < 150 KB. Alles, was sofort gebraucht wird, in `SHELL` (`app/sw.js`) eintragen; große/seltene Dateien nicht (beim ersten Öffnen nachladen).
4. Lizenz klären, `LICENSE.txt`/Quelle neben die Assets (CC0/MIT/eigene oder KI-generierte Inhalte, Herkunft benennen). Herkunft der früheren Katzenbilder (ChatGPT-Blatt) war nirgends dokumentiert – das nicht wiederholen.
5. Komponenten mit Bereichspräfix (`.ms-…`), keine globalen Selektoren (`button`, `div`) überschreiben, `!important` nur im Muster von `schlank.css`. Touch-Ziel ≥ 44 px, Safe Areas, `prefers-reduced-motion`.
6. **Content-Security-Policy:** `pocketbase/pb_hooks/wir_header.pb.js` setzt eine CSP im Report-Only-Modus (`script-src 'self' 'wasm-unsafe-eval'`, `img-src 'self' data: blob:`, `connect-src 'self'`, Fonts nur Google Fonts). Daher: **keine neuen Inline-`<script>`-Blöcke**, keine externen Skripte/Bilder/Verbindungen außer Google Fonts; Assets lokal ablegen. Verstöße werden (noch) nicht blockiert, aber der Plan ist, auf „enforce“ umzustellen.
7. Keine neue Schriftfamilie ohne Rückfrage (der Google-Fonts-Link in `index.html` ist die einzige Quelle).
8. Bestehende IDs/Klassen, auf die JS zugreift (`#loveHeart`, `.tab-btn`, `.g-card`, `.swatch`, `.st-*`, `.glass-heart`), nicht umbenennen; Optik über CSS ändern.
9. Bei App-Änderungen `CACHE` in `app/sw.js` erhöhen (siehe `AGENTS.md`).

### Kleine Geheimnisse

Die Spielbühne nutzt in allen Farbwelten eine eigene dunkle Illustrationspalette mit Messing, warmem Holz und Türkisschattierungen. Bedienelemente verwenden die lokalen Variablen in geheimnisse.css. Die PWA füllt den verfügbaren Bildschirm unter Beachtung der Safe Areas. Der Ausstieg bleibt oben links erreichbar. Bei reduzierter Bewegung entfallen Kamerafahrten und Einblendungen.

Ab wir-v226 erscheinen Notenheft und Tagebuch als aufgeschlagene Bücher über dem abgedunkelten Raum. Lesezeichen, Sternenkarte und Brief haben eigene Ansichten. Die Blätteranimation entfällt bei reduzierter Bewegung.

### Ibu-Katzen (wir-v227)
Die Fellfarbe folgt der sendenden Person wie bei den Stimmungskatzen. Daniel ist schwarz, Ida weiß. Die transparenten WebP-Bögen in `app/assets/ibu/` enthalten je 12 × 10 Posen à 256 px bei 30 fps. Bilder 0–23 zeigen den Lauf, 24–44 das Anbieten, 45–95 die Übergabe mit Luftkuss, 96–119 den Abgang. Bei reduzierter Bewegung ersetzt eine Blende den Lauf. Nur die Tablette reagiert auf Berührung (72 × 72 px).

### Spiele (wir-v228)
Flache SVG-Illustrationen, zwei bis vier Spalten, kompakte Filter und eine Fortsetzen-Karte aus echten Spielständen. Verwandte Modi teilen sich eine Kachel. Kein zusätzlicher Tab.

### Fotoalbum (wir-v229)
Erinnerungen startet schreibgeschützt mit einem Einband. Im Buch zeigt das Handy eine Seite, ab 720 px erscheinen zwei. Wischen, Seitenecken und Pfeile blättern. Bei reduzierter Bewegung erfolgt der Wechsel direkt. Der kleine Stift oben rechts hat ein 44-px-Tippziel. Notizen stehen ohne Eingaberahmen auf Papierlinien. Nur während der Bearbeitung sind Raster, Verwaltung und Upload sichtbar.

## Mein Tag auf Port 8443
Eigenständige dunkle Oberfläche mit mintfarbenen Aktionen und Tagesübersicht. Kontoinhalte erst nach serverseitiger Freigabe anzeigen. Auf dem Handy stehen Aufgaben, Finanzen und Training untereinander.

Der Finanzreiter trennt den Stand zum Auszugsdatum von manuellen Buchungen. Die Kontokarten filtern die Buchungsliste. Fehlende Auszüge bleiben als Datenlücke sichtbar.

Mein Tag nutzt unten zwei feste Navigationsziele mit aktiver Markierung und Abstand zum Homeindikator. Finanzen ist über /finanzen/ direkt erreichbar. Die Monatswahl hat zusätzlich Vor- und Zurück-Tasten.

Die Bankverbindung steht im Finanzreiter über den importierten Auszügen. Der letzte Abruf und die Freigabedauer bleiben sichtbar. Neue Umsätze erscheinen separat aufklappbar.

## Mein Tag – Gehaltsmonat
Die separate PWA folgt dem Systemfarbschema, bis der Schalter im Kopfbereich Hell oder Dunkel lokal speichert. Auf dem Handy sind die Konten horizontal wischbar. Ab 760 px stehen Auswertung und Buchungen nebeneinander, ab 1000 px sitzt die Navigation oben. Die violette Karte zeigt den berechneten Kontostand, die Diagramme zeigen Ausgaben ohne interne Umbuchungen. Zeitraumgrenzen folgen dem tatsächlichen Gehaltstag einschließlich bis zur nächsten Gehaltsbuchung ausschließlich. Ohne belegten Eingang gilt vorläufig der letzte Kalendertag.

## Statistik und Sparziel in Mein Tag
Das Sparziel zeigt den letzten bekannten Gesamtstand des gewählten Kontos unabhängig vom Monatsfilter. Die Ausgabenliste und die sechs Vergleichsmonate folgen der Kontoauswahl. Der Sortierdialog unterstützt Ziehen am Touchgriff, Maus und Auswahl per Tastatur oder Antippen. Kategorien und Empfänger filtern die Buchungen. Nicht eindeutige Treffer bleiben offen.

Im Finanzreiter stehen manuelle Klarna- und PayPal-Vormerkungen unter den Konten. Der Monat der Fälligkeit bestimmt die Reservierung. Überfällige offene Käufe erscheinen zusätzlich im aktuellen Plan. Der tatsächliche Bankstand und die Ausgabenstatistik bleiben unverändert.

Beim ersten Zugriff auf Mein Tag wird die Einrichtung der Authenticator-App nach dem Wir-Login angeboten. Beide Personen sehen dieselben Inhalte. Die erneute Bankfreigabe bleibt beim Kontoinhaber.

Die Authenticator-Ersteinrichtung zeigt nach gültigem Einrichtungscode einen lokal gezeichneten QR-Code mit weißer Ruhezone, auch im Dunkelmodus. Für die Einrichtung auf demselben Gerät ist der manuelle Schlüssel aufklappbar.

Im Finanzreiter stehen monatliche Rechnungen neben der separaten Planung für spätere Käufe. Der Saldo addiert vorzeichenbehaftete Beträge. Die Vorschläge werden erst durch Speichern zur Serie. Genau ein passender Umsatz in einem Fenster von fünf Tagen vor oder nach dem Termin ersetzt die Vormerkung. Die tatsächliche Buchung bestimmt dann den Gehaltsmonat.

Gym ist ein eigener Reiter von Mein Tag. Zwei Monatskalender für Training und Ernährung zeigen Montag bis Sonntag und markieren heute. Die Messkurve berücksichtigt echte Zeitabstände. Das Profil ist wählbar. Im Finanzreiter ist die offene Gesamtsumme unabhängig von Monatsausschnitt und Kontofilter, die Reservierung bleibt monatsbezogen. Das Zahnrad zeigt die Sitzungen des eigenen Kontos.

## Mein Tag · Tagesübersicht

Die separate PWA zeigt auf kleinen Bildschirmen zuerst Budget, Tageshaken und Fälligkeiten. Ab 760 px stehen die Haken neben der Budgetkarte. Die Zustände sind über Häkchen und aria-pressed auch ohne Farbe erkennbar. Hell- und Dunkelmodus verwenden gemeinsame Karten, Navigation und Fokusfarben.

## Mein Tag · Apricot

Die separate PWA startet ohne gespeicherte Wahl in mattem Violett. Apricot kennzeichnet das Budget, ausgewählte Konten und aktive Schaltflächen. Die Budgetkarte hat die Form eines Belegs. Der Profilknopf öffnet die Einstellungen. Im Hellmodus bleiben die Akzente auf hellen Flächen erhalten. Kurze Übergänge respektieren reduzierte Bewegung.

## Learning (wir-v237)
Eigene Startkachel neben dem bestehenden Lernen, Unterseite im Start-Tab. Die lokale Navigation verbindet Übersicht, Tagesplan, Karten und Fokuszeit. Die violette Zielkarte mit der vorhandenen Herzkatze und die pastellfarbenen Fachsymbole sind auf #lyApp begrenzt. Flächen und Text nutzen die Weltfarben, das Tagesziel zählt fünf verschiedene Karten. Lernstand je Konto auf dem Gerät. Eine gewusste Karte kommt nach 1, 3 und anschließend 7 Tagen wieder.

## Mein Tag · Finanzen

Die Übersicht bündelt Saldo, Konten, Bankzugang und drei gleichwertige Links. Buchungen, Rechnungen und Statistiken teilen sich Gehaltsmonat und Kontofilter. Die blaue SVG-Figur öffnet alle offenen Zuordnungen oder bei leerer Liste die Statistik. Schweben, Blinken und Winken sind bei reduzierter Bewegung deaktiviert.

## Mein Tag · Nacht

Der Start zeigt die Begrüßung, das Budget, die frei schwebende SVG-Figur, den nächsten Termin und zwei Tageshaken. Aubergine, violette Wellen und Apricot verbinden die Ansichten. Ein Tipp auf die Figur öffnet vier Aktionen, ein Tipp auf den Betrag die Details. Winken, Schweben, Blickwechsel, Rückmeldung und Wellen respektieren reduzierte Bewegung. Über das Zahnrad bleiben Aufgaben, Farbschema und Geräte erreichbar.

## Mein Tag · Finanzen und Gym im Nachtmodus

Kontostand, offene Fixkosten und Trainingsmonat stehen frei vor den Wellen der Startseite. In den Unterseiten trennt eine Umschaltleiste Fixkosten von späteren Zahlungen, Ausgaben von Vergleich und Sparziel sowie Training von Ernährung und Verlauf. Abgehakte Fixkosten stehen gesammelt unter Bezahlt. Der Kreis schaltet manuelle Bestätigungen, der Name öffnet die Serie.

## Mein Tag · Finanzen auf breiten Bildschirmen

Ab 760 px steht neben dem Kontostand ein Monatsvergleich für sechs Gehaltsmonate. Tippen, Maus und Tastaturfokus zeigen die Werte, Details öffnet den Statistikvergleich. Die Pockets starten aufgeklappt. Auf kleineren Geräten bleibt das Diagramm im Statistikbereich.
