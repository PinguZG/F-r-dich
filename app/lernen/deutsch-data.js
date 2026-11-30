// Deutsch (Lernen → Ida): Erörterung und Kommentar. Inhalte nach studyflix.de (Erörterung schreiben / Kommentar schreiben),
// Abschnitte mit „Ergänzung“ stammen nicht von dort (Zitieren, Stilmittel, Quiz, Schreibaufgaben).
// Aufbau: arten[] -> pfade[] (Lernabschnitte mit sektionen/punkte), quiz[] (f, o[], r = Index richtig, e = Erklärung), aufgaben[] (Schreibaufgaben mit Gliederung + Checkliste).
window.WIR_DEUTSCH = {
  fach: 'Deutsch',
  anlass: 'Erörterung & Kommentar',
  stand: 'Wähle oben Erörterung oder Kommentar. Danach: Lernen (Abschnitte lesen), Quiz oder Schreiben.',
  hinweis: 'Quelle: Studyflix. Als „Ergänzung“ markierte Teile sind zusätzlich erklärt.',
  arten: [
    {
      id: 'eroerterung', name: 'Erörterung', untertitel: 'Sachlich argumentieren, Fazit am Schluss',
      pfade: [
        { id: 'e-grund', name: 'Grundlagen & Arten', untertitel: 'Was ist eine Erörterung?', sektionen: [
          { h: 'Was ist eine Erörterung?', punkte: [
            'Klassische Aufsatzform: Du setzt dich argumentativ mit einer Frage oder einem Problem auseinander und nimmst Stellung.',
            'Du betrachtest das Thema von verschiedenen Seiten und willst den Leser mit starken Argumenten überzeugen.',
            'Jedes Argument besteht aus Behauptung, Begründung und Beispiel.',
            'Im Schluss fasst du die Argumente zusammen und beziehst deutlich Stellung.' ] },
          { h: 'Frei oder textgebunden', punkte: [
            'Freie Erörterung: Die Fragestellung ist vorgegeben, die Argumente sammelst du selbst. Kein Text als Grundlage.',
            'Textgebundene Erörterung: Ein Text (z. B. Zeitungsartikel) ist die Grundlage. Du arbeitest die Argumentation des Textes heraus, bewertest sie und nimmst Stellung.',
            'Beispiel textgebunden: „Erörtere auf Grundlage des Zeitungsartikels, ob ein Handyverbot an Schulen sinnvoll ist.“' ] },
          { h: 'Linear oder dialektisch (bei der freien Erörterung)', punkte: [
            'Linear = einseitig: Du entscheidest dich für eine Seite und bringst nur Argumente dafür. Die Gegenseite lässt du weg.',
            'Dialektisch = beide Seiten: Du bringst Pro- und Contra-Argumente und entscheidest dich am Ende klar für eine Seite.',
            'Beispielthema dialektisch: „Erörtere die Chancen und Risiken von Social Media.“' ] }
        ] },
        { id: 'e-aufbau', name: 'Aufbau', untertitel: 'Einleitung · Hauptteil · Schluss', sektionen: [
          { h: 'Gliederung auf einen Blick', punkte: [
            '1. Einleitung: Hinführung zur Fragestellung',
            '2. Hauptteil: 2.1 erstes Argument (Begründung + Beispiel), 2.2 zweites Argument, 2.3 drittes Argument … bis zum letzten Argument',
            '3. Schluss: Fazit und Schlussgedanke' ] },
          { h: 'Einleitung', punkte: [
            'Zwei Ziele: zum Hauptteil hinführen und das Interesse wecken.',
            'Einstieg z. B. mit provokanter Frage, Zitat, Nachrichtenmeldung oder Sprichwort.',
            'Danach: Thema kurz nennen und den Aufbau der Erörterung ankündigen.' ] },
          { h: 'Hauptteil', punkte: [
            'Zu Beginn sagst du, welche Position du vertrittst: deine These (Behauptung).',
            'Jedes Argument: Behauptung + Begründung + mindestens ein Beispiel oder Beleg (z. B. wissenschaftliche Fakten).',
            'Linear: Argumente aufsteigend ordnen. Schwächstes Argument zuerst, stärkstes zuletzt.',
            'Dialektisch: Pro und Contra getrennt. Die Seite, die du selbst vertrittst, steht an zweiter Stelle.',
            'Bei Pro und Contra wählst du gleich viele Argumente aus.' ] },
          { h: 'Schluss', punkte: [
            'Argumente knapp zusammenfassen (Fazit) und daraus deinen Schluss ziehen. Deine Meinung muss deutlich werden.',
            'Keine neuen Argumente im Schluss!',
            'Gut: an die Einleitung anknüpfen (z. B. die Anfangsfrage beantworten), Ausblick oder persönlicher Wunsch für die Zukunft.' ] }
        ] },
        { id: 'e-arg', name: 'Argumente bauen', untertitel: 'Behauptung · Begründung · Beispiel', sektionen: [
          { h: 'Der Argument-Dreischritt', punkte: [
            'Behauptung: Das ist meine Aussage. („Ein Handyverbot ist sinnvoll.“)',
            'Begründung: Warum ist das so? („… weil Handys im Unterricht ablenken.“)',
            'Beispiel/Beleg: Woran sieht man das? („Eine Studie zeigt, dass Schüler ohne Handy bessere Noten erzielen.“)' ] },
          { h: 'Gute Argumente', punkte: [
            'Qualität vor Menge: oft reichen drei gut ausgearbeitete Argumente.',
            'Gut begründen: Schreibe so, als würdest du es jemandem erklären, der sich mit dem Thema nicht auskennt, ohne wichtige Schritte auszulassen.',
            'Nachvollziehbare Beispiele: wissenschaftliche Fakten oder Beispiele aus eigener Erfahrung. Vorher informieren, wenn möglich.',
            'Sachstil: keine Umgangssprache („Wo sind wir denn da gelandet?“ wirkt nicht überzeugend).' ] }
        ] },
        { id: 'e-vorgehen', name: 'Vorgehen', untertitel: 'Stoffsammlung bis Gliederung', sektionen: [
          { h: 'Schritt für Schritt', punkte: [
            '1. Stoffsammlung: Argumente zum Thema sammeln.',
            '2. Aussortieren: schwache Argumente streichen, die übrigen nach Stärke ordnen (z. B. durchnummerieren).',
            '3. Zu jedem Argument mindestens eine Begründung und ein Beispiel überlegen.',
            '4. Gliederung anlegen (Einleitung, Hauptteil mit Argumenten, Schluss).',
            '5. Ausformulieren, dann Korrektur lesen.' ] },
          { h: 'Zusätzlich bei der textgebundenen Erörterung', punkte: [
            'Text lesen, Schlüsselbegriffe markieren, Inhalt zusammenfassen.',
            'Danach eigene Argumente ergänzen, die nicht im Text stehen.' ] }
        ] },
        { id: 'e-zitat', name: 'Zitieren & Belegen', untertitel: 'Ergänzung', sektionen: [
          { h: 'Wörtliches Zitat (Ergänzung)', punkte: [
            'Genau abschreiben, in Anführungszeichen, mit Zeilenangabe: „…“ (Z. 12).',
            'Auslassung: […]. Eigene Ergänzung: [Ergänzung]. Das Zitat muss grammatisch in deinen Satz passen.',
            'Zitate kurz halten und in einen eigenen Satz einbetten, nicht einfach hinstellen.' ] },
          { h: 'Sinngemäß wiedergeben (Ergänzung)', punkte: [
            'Mit eigenen Worten, ohne Anführungszeichen, im Konjunktiv I oder mit Signalwort („laut Autor“, „der Verfasser betont“).',
            'Beleg mit „vgl.“ und Zeile: (vgl. Z. 5 ff.).' ] },
          { h: 'Zitat als Beleg im Argument (Ergänzung)', punkte: [
            'Zitat gehört zur Begründung oder zum Beispiel: erst Behauptung, dann Beleg, dann kurz erklären, was er zeigt.',
            'Bei textgebundener Erörterung: Argumente des Textes immer mit Zeile belegen.' ] }
        ] },
        { id: 'e-form', name: 'Formulieren', untertitel: 'Überleitungen & Sachstil', sektionen: [
          { h: 'Einleitung', punkte: [
            'Zunächst möchte ich die Vorteile/Chancen und anschließend die Nachteile/Risiken von … behandeln.',
            'Welche Argumente dafür und welche dagegen sprechen, möchte ich im Folgenden erörtern.',
            'Im nachfolgenden Text werde ich mich mit diesem Thema argumentativ auseinandersetzen.' ] },
          { h: 'Hauptteil', punkte: [
            'Zahlreiche Argumente sprechen für/gegen …',
            'Einerseits … andererseits … · Dafür/Dagegen spricht, dass … · Dabei muss auch bedacht werden …',
            'Das Hauptargument für/gegen … ist …',
            'Verknüpfungswörter: demnach, also, daher, außerdem, darüber hinaus, ferner.',
            'Beispiele einleiten: Ein Beispiel hierfür ist … · Das lässt sich gut mit folgendem Beispiel belegen …' ] },
          { h: 'Schluss', punkte: [
            'Aus diesen Gründen bin ich der Meinung, dass …',
            'Daher vertrete ich den Standpunkt … · Am meisten überzeugen mich die Argumente …',
            'Eine mögliche Lösung wäre … · Als Kompromiss schlage ich vor …' ] },
          { h: 'Sachstil', punkte: [
            'Statt „Ich finde ein Handyverbot richtig blöd“: „Ich bin der Meinung, dass ein Handyverbot an Schulen nicht sinnvoll ist, weil …“' ] }
        ] },
        { id: 'e-check', name: 'Checkliste & Fehler', untertitel: 'Vor der Abgabe', sektionen: [
          { h: 'Vor der Abgabe prüfen', punkte: [
            'Rechtschreibung und Zeichensetzung kontrolliert?',
            'Wortwiederholungen und Füllwörter („sozusagen“, „gewissermaßen“, „wohl“, „eben“) gestrichen?',
            'Hat jedes Argument Behauptung, Begründung und Beispiel?',
            'Umgangssprache raus, Sachstil überall?' ] },
          { h: 'Typische Fehler', punkte: [
            'Neue Argumente im Schluss.',
            'Nur Behauptungen ohne Begründung oder Beispiel.',
            'Zu viele schwache Argumente statt wenigen guten.',
            'Bei dialektisch: ungleich viele Pro- und Contra-Argumente oder keine klare Stellungnahme am Ende.' ] }
        ] }
      ],
      quiz: [
        { f: 'Wie ist ein Argument in der Erörterung aufgebaut?', o: ['Frage – Antwort – Fazit', 'Behauptung – Begründung – Beispiel', 'These – Einleitung – Schluss'], r: 1, e: 'Behauptung, Begründung, Beispiel. Ohne Beispiel bleibt es zu dünn.' },
        { f: 'Was gehört NICHT in den Schluss?', o: ['Zusammenfassung der Argumente', 'Eigene Meinung', 'Ein neues Argument'], r: 2, e: 'Im Schluss gibt es keine neuen Argumente.' },
        { f: 'Bei der linearen Erörterung ordnest du die Argumente …', o: ['aufsteigend (schwächstes zuerst, stärkstes zuletzt)', 'absteigend (stärkstes zuerst)', 'zufällig'], r: 0, e: 'Linear = aufsteigend. Das stärkste Argument bleibt am Ende hängen.' },
        { f: 'Was bedeutet „dialektische“ Erörterung?', o: ['Nur Pro-Argumente', 'Pro und Contra, am Ende klare Stellung', 'Nur Argumente aus einem Text'], r: 1, e: 'Beide Seiten betrachten, dann entscheiden.' },
        { f: 'Bei der dialektischen Erörterung steht die eigene Seite …', o: ['an erster Stelle', 'an zweiter Stelle', 'nur im Schluss'], r: 1, e: 'Die eigene Seite kommt als zweite, so endet der Hauptteil mit deinem Standpunkt.' },
        { f: 'Was ist eine textgebundene Erörterung?', o: ['Du schreibst frei zu einer Frage', 'Du arbeitest die Argumentation eines vorgegebenen Textes heraus und nimmst Stellung', 'Du schreibst einen Brief'], r: 1, e: 'Text als Grundlage: herausarbeiten, bewerten, Stellung nehmen.' },
        { f: 'Welcher Satz passt in den Sachstil?', o: ['Handyverbot ist voll blöd.', 'Ich bin der Meinung, dass ein Handyverbot nicht sinnvoll ist, weil …', 'Wo sind wir denn da gelandet?'], r: 1, e: 'Sachlich und begründet, keine Umgangssprache.' },
        { f: 'Wo steht die Zusammenfassung der Argumente (Fazit)?', o: ['Einleitung', 'Hauptteil', 'Schluss'], r: 2, e: 'Fazit = Schluss.', k: 'Zuordnung' },
        { f: 'Eine provokante Frage oder ein Sprichwort als Einstieg gehört in …', o: ['Einleitung', 'Hauptteil', 'Schluss'], r: 0, e: 'Der Einstieg weckt Interesse und führt zum Thema.', k: 'Zuordnung' },
        { f: 'Die These (deine Position) formulierst du zu Beginn …', o: ['der Einleitung', 'des Hauptteils', 'des Schlusses'], r: 1, e: 'Zu Beginn des Hauptteils machst du deine Position deutlich.', k: 'Zuordnung' },
        { f: 'Wie zitierst du wörtlich?', o: ['Ohne Anführungszeichen, ohne Zeile', 'In Anführungszeichen, mit Zeilenangabe (Z. 12)', 'Nur mit „vgl.“'], r: 1, e: 'Wörtlich = Anführungszeichen + Zeile.' },
        { f: 'Was kennzeichnet […] in einem Zitat?', o: ['Eine Auslassung', 'Ein neues Argument', 'Eine Zeilenangabe'], r: 0, e: 'Eckige Klammern mit Pünktchen zeigen, dass du etwas ausgelassen hast.' },
        { f: 'Welche Frage hilft bei der Auswahl der Argumente am meisten?', o: ['Wie viele habe ich?', 'Sind sie nachvollziehbar und gut begründbar?', 'Wie lang sind sie?'], r: 1, e: 'Qualität schlägt Menge.' },
        { f: 'Welcher Anfang passt in den Hauptteil?', o: ['Zahlreiche Argumente sprechen dafür, dass …', 'Aus diesen Gründen bin ich der Meinung …', 'Heute möchte ich über … sprechen'], r: 0, e: '„Aus diesen Gründen …“ ist Schluss, nicht Hauptteil.', k: 'Zuordnung' }
      ],
      aufgaben: [
        { id: 'e-handy', thema: 'Erörtere, ob ein Handyverbot an Schulen sinnvoll ist. (dialektisch)', hinweis: 'Pro und Contra, gleich viele Argumente. Deine Seite steht an zweiter Stelle.', gliederung: [
          'Einleitung: Einstieg (Frage/Zitat/Nachricht) + Thema + Aufbau nennen',
          'Hauptteil A: Contra-Argumente (je Behauptung, Begründung, Beispiel)',
          'Hauptteil B: Pro-Argumente, stärkstes zuletzt',
          'Schluss: Argumente knapp zusammenfassen, klare Stellung, kein neues Argument, an Einleitung anknüpfen' ] },
        { id: 'e-social', thema: 'Erörtere die Chancen und Risiken von Social Media. (dialektisch)', hinweis: 'Entscheide am Ende klar, welche Seite überwiegt.', gliederung: [
          'Einleitung: Hinführung, Fragestellung',
          'Hauptteil: Chancen (3 Argumente) · Risiken (3 Argumente), eigene Seite zuletzt',
          'Schluss: Fazit + Stellungnahme + Ausblick' ] },
        { id: 'e-uniform', thema: 'Erörtere, warum Schuluniformen eingeführt werden sollten. (linear)', hinweis: 'Nur Argumente für Uniformen. Aufsteigend: schwächstes zuerst.', gliederung: [
          'Einleitung: Einstieg + Frage',
          'Hauptteil: These, dann 3 Argumente aufsteigend, jedes mit Begründung + Beispiel',
          'Schluss: Fazit, Stellung, evtl. Wunsch/Ausblick' ] }
      ],
      checkliste: [
        'Einleitung weckt Interesse und nennt das Thema',
        'These steht zu Beginn des Hauptteils',
        'Jedes Argument hat Behauptung, Begründung, Beispiel',
        'Argumente richtig geordnet (linear aufsteigend / dialektisch Pro vor Contra)',
        'Schluss fasst zusammen, nimmt klar Stellung, enthält kein neues Argument',
        'Sachstil, keine Umgangssprache, keine Füllwörter',
        'Zitate mit Anführungszeichen und Zeile (falls textgebunden)',
        'Rechtschreibung und Zeichensetzung geprüft' ]
    },
    {
      id: 'kommentar', name: 'Kommentar', untertitel: 'Meinung klar, Sprache wirkungsvoll',
      pfade: [
        { id: 'k-grund', name: 'Grundlagen & Merkmale', untertitel: 'Was ist ein Kommentar?', sektionen: [
          { h: 'Was ist ein Kommentar?', punkte: [
            'Textsorte aus Zeitungen und Zeitschriften: Der Autor bezieht sich auf ein aktuelles Thema oder eine Nachricht und äußert seine persönliche Meinung.',
            'Er will den Leser davon überzeugen: kritisch auseinandersetzen, Meinung mit sachlichen Argumenten wiedergeben.',
            'Immer „der Kommentar“, nicht „das Kommentar“.',
            'Ein Kommentar hat immer eine offene Fragestellung, z. B. „Sollte der Unterricht morgens erst um 9 Uhr beginnen?“' ] },
          { h: 'Merkmale', punkte: [
            'Auffällige, einprägsame Überschrift: weckt Interesse (darf provokant sein).',
            'Kurze Sätze: Sachverhalte werden vereinfacht dargestellt.',
            'Humor: Ironie und/oder Sarkasmus.',
            'Emotionale Sprache: kann aggressiv, frech oder lustig sein.',
            'Verallgemeinerung: Der Autor gibt vor, die Meinung der Mehrheit zu vertreten.' ] },
          { h: 'Merke: Ironie und Sarkasmus', punkte: [
            'Ironie: Du sagst das Gegenteil von dem, was du meinst.',
            'Sarkasmus: Du greifst dein Gegenüber persönlich an und verspottest es, manchmal mit Ironie.' ] }
        ] },
        { id: 'k-aufbau', name: 'Aufbau', untertitel: 'Überschrift · Einleitung · Hauptteil · Schluss', sektionen: [
          { h: 'Gesamtaufbau', punkte: [
            'Einleitung, Hauptteil und Schluss, oft mit provokanter Überschrift.',
            'Argumente für die eigene Seite, aber auch Gegenargumente berücksichtigen.',
            'Unter dem Text steht der Name des Kommentators (also deiner).',
            'Tipp: Am Seitenanfang drei Zeilen freilassen, dort kommt später der Titel hin.' ] },
          { h: 'Einleitung', punkte: [
            'Mit einem Satz beginnen, der das Interesse weckt.',
            'Dann die These (Behauptung) formulieren und kurz den Sachverhalt erklären, auf den sich der Kommentar bezieht.',
            'Deine Meinung wird schon zu Beginn deutlich.',
            'Beispiel: „Jeden Morgen spielen sich in ganz Deutschland die gleichen Dramen ab: Jugendliche verschlafen ihren Wecker, Kinder schlafen in der ersten Stunde im Sitzen wieder ein. Dabei müsste das nicht sein: Verschiedene Studien haben nun gezeigt, dass ein späterer Unterrichtsbeginn zu ausreichend Schlaf und im Umkehrschluss zu besseren Leistungen der Schüler führt.“' ] },
          { h: 'Hauptteil', punkte: [
            'Argumente schildern und Gegenargumente widerlegen.',
            'Keine feste Reihenfolge: so ordnen, wie es am sinnvollsten ist.',
            'Abschnitte mit Verknüpfungswörtern und Überleitungssätzen verbinden.',
            'Roten Faden halten: Position und Leitgedanken nicht aus den Augen verlieren.',
            'Wertende Verben und Adjektive sind erlaubt (verbessern/gut, verschlimmern/schlecht), auch rhetorische Mittel.' ] },
          { h: 'Schluss', punkte: [
            'Argumentation kurz zusammenfassen, auf die Einleitung Bezug nehmen.',
            'Forderungen formulieren oder überlegen, wie sich das Thema entwickelt, damit der Leser nachdenkt. Meinung nochmal deutlich machen.',
            'Beispiel: „Die Erfahrung aus anderen Ländern und die Ergebnisse der Studien zeigen, dass der traditionelle Schulbeginn in aller Herrgottsfrühe nicht mehr zeitgemäß ist. Es ist also an der Zeit, dass die Politik den Langschläfern recht gibt und der verschlafenen ersten Stunde ein Ende bereitet. Dann gehören chronischer Schlafmangel und schlechte Noten in ein paar Jahren hoffentlich der Vergangenheit an.“' ] },
          { h: 'Titel zum Schluss', punkte: [
            'Erst nach dem Schreiben einen passenden Titel überlegen, der die Gedanken treffend zusammenfasst.',
            'Beispiel: „Länger schlafen – bessere Noten schreiben!“' ] }
        ] },
        { id: 'k-vorbereitung', name: 'Vorbereitung', untertitel: 'Vor dem Schreiben', sektionen: [
          { h: 'Schritte', punkte: [
            'Fragestellung genau ansehen und überlegen, welche Meinung du dazu hast.',
            'Hintergrundinformationen sammeln. Meist gibt es Materialien: sorgfältig durcharbeiten, wichtige Stellen markieren, Notizen machen.',
            'Position festlegen, die du vertrittst.',
            'Argumente und mindestens ein Gegenargument sammeln, das du entkräften kannst.' ] }
        ] },
        { id: 'k-stil', name: 'Sprache & Stilmittel', untertitel: 'Wirkung erzeugen', sektionen: [
          { h: 'Sprache im Kommentar', punkte: [
            'Kurze Sätze, wertende Wörter, einprägsame Überschrift.',
            'Nicht in der Ich-Form schreiben: statt „ich finde“ lieber „man“ oder ohne Personalpronomen. So wirkt die Meinung nicht wie private Plauderei.' ] },
          { h: 'Wichtige Stilmittel (Ergänzung)', punkte: [
            'Rhetorische Frage: Frage ohne erwartete Antwort („Wer will schon um 7 Uhr lernen?“)',
            'Metapher: Bild ohne „wie“ („Die Schule ist ein Schlaflabor.“)',
            'Vergleich: mit „wie“ („müde wie ein Murmeltier“)',
            'Anapher: gleicher Satzanfang mehrfach („Wir wollen … Wir fordern … Wir brauchen …“)',
            'Übertreibung (Hyperbel): „Seit Ewigkeiten schon …“',
            'Ironie: das Gegenteil sagen, um zu kritisieren („Toll, noch mehr Hausaufgaben.“)',
            'Klimax: Steigerung („müde, erschöpft, völlig am Ende“)' ] }
        ] },
        { id: 'k-vergleich', name: 'Unterschied zu anderen Textsorten', untertitel: 'Erörterung, Nachricht, Glosse …', sektionen: [
          { h: 'Abgrenzung', punkte: [
            'Erörterung: auch Argumente zur Fragestellung, aber Meinung erst im Schluss, sachlicherer Stil, kein Humor, keine rhetorischen Mittel.',
            'Nachricht: gibt einen Sachverhalt objektiv wieder, ohne Wertung. Sie informiert nur.',
            'Stellungnahme: übergeordnete Form des Kommentars. Du kommentierst ein Thema, das dich persönlich betrifft, z. B. im Leserbrief.',
            'Glosse: kommentiert aktuelles Geschehen sehr polemisch, greift die Gegenposition persönlich an und verspottet sie.',
            'Kolumne: erscheint regelmäßig, immer vom selben Autor, nicht unbedingt zu aktuellen Themen.',
            'Kritik und Rezension: Unterarten des Kommentars, die eine künstlerische Leistung beurteilen (Film, Buch, Theaterstück).' ] }
        ] },
        { id: 'k-zitat', name: 'Zitieren & Belegen', untertitel: 'Ergänzung', sektionen: [
          { h: 'Zitate im Kommentar', punkte: [
            'Zitate nutzt du, wenn du dich auf bestimmte Textstellen beziehst.',
            'Wörtlich: in Anführungszeichen, kurz halten, mit Zeile (Z. 7), falls ein Material vorliegt.',
            'Sinngemäß: mit eigenen Worten und Signalwort („laut dem Artikel“), Beleg mit „vgl.“ (Ergänzung).',
            'Zitate, Studien und Zahlen als Beleg im Argument nutzen, dann kurz sagen, was sie zeigen.',
            'Sie müssen in deinen Satz passen und sollen nie dein eigenes Argument ersetzen.' ] }
        ] },
        { id: 'k-tipps', name: 'Tipps & Checkliste', untertitel: 'Gut schreiben', sektionen: [
          { h: 'Tipps und Tricks', punkte: [
            'Sei kreativ: Humor, Ironie und sprachliche Mittel machen den Text lebendig.',
            'Überzeuge den Leser: Er muss deiner Argumentation folgen können. Keine Ich-Form.',
            'Zitate verwenden, wenn du dich auf Textstellen beziehst.',
            'Zeitung lesen: So bist du über Themen informiert und siehst, wie Journalisten Kommentare schreiben.',
            'Wenige, gut erklärte Argumente (etwa drei) und mindestens ein Gegenargument entkräften.' ] }
        ] }
      ],
      quiz: [
        { f: 'Was ist das Ziel eines Kommentars?', o: ['Neutral informieren', 'Die eigene Meinung zeigen und den Leser überzeugen', 'Eine Geschichte erzählen'], r: 1, e: 'Der Kommentar ist meinungsbetont und will überzeugen.' },
        { f: 'Welche Sprache passt zu einem Kommentar?', o: ['Nur trocken und sachlich', 'Kurze Sätze, wertend, emotional, auch Ironie', 'Lange verschachtelte Sätze ohne Wertung'], r: 1, e: 'Kurze Sätze, wertende Wörter, Humor und Emotion.' },
        { f: 'Was passt zur Überschrift eines Kommentars?', o: ['Auffällig und einprägsam, darf provokant sein', 'Nur „Kommentar“', 'Gar keine Überschrift'], r: 0, e: 'Die Überschrift weckt das Interesse des Lesers.' },
        { f: 'Wann überlegst du dir den Titel am besten?', o: ['Vor dem Lesen des Materials', 'Nach dem Schreiben', 'Gar nicht'], r: 1, e: 'Erst fertig schreiben, dann passt der Titel besser.' },
        { f: 'Wo wird die eigene Meinung im Kommentar deutlich?', o: ['Erst im Schluss', 'Schon in der Einleitung', 'Nie'], r: 1, e: 'Beim Kommentar: schon zu Beginn. Bei der Erörterung erst im Schluss.' },
        { f: 'Im Kommentar solltest du …', o: ['nur Pro-Argumente nennen', 'auch Gegenargumente berücksichtigen und widerlegen', 'keine Argumente nennen'], r: 1, e: 'Gegenargumente entkräften macht dich überzeugender.' },
        { f: 'Ironie bedeutet …', o: ['Du sagst das Gegenteil von dem, was du meinst', 'Du beleidigst jemanden persönlich', 'Du erzählst einen Witz'], r: 0, e: 'Ironie = Gegenteil sagen. Sarkasmus ist persönlicher und spöttischer.' },
        { f: 'Welcher Text wird polemisch und verspottet die Gegenposition?', o: ['Nachricht', 'Glosse', 'Kolumne'], r: 1, e: 'Die Glosse ist polemisch.' },
        { f: 'Welcher Text erscheint regelmäßig und stammt immer vom selben Autor?', o: ['Kolumne', 'Nachricht', 'Rezension'], r: 0, e: 'Kolumne = regelmäßig, immer derselbe Autor.' },
        { f: 'Eine Rezension oder Kritik beurteilt …', o: ['eine künstlerische Leistung (Film, Buch, Theater)', 'das Wetter', 'eine Rechnung'], r: 0, e: 'Unterart des Kommentars zu Kunst und Kultur.' },
        { f: 'Darf man in einem Kommentar „ich finde“ schreiben?', o: ['Ja, immer', 'Besser nicht, lieber „man“ oder ohne Personalpronomen', 'Nur in der Einleitung'], r: 1, e: 'Ich-Form wirkt wie private Plauderei.' },
        { f: 'Richtig heißt es …', o: ['das Kommentar', 'der Kommentar', 'die Kommentar'], r: 1, e: 'Immer: der Kommentar.' },
        { f: '„Wer will schon um 7 Uhr lernen?“ ist …', o: ['eine rhetorische Frage', 'eine Metapher', 'eine Anapher'], r: 0, e: 'Frage ohne erwartete Antwort.', k: 'Zuordnung' },
        { f: '„Wir wollen Schlaf. Wir wollen Pausen. Wir wollen Zeit.“ ist …', o: ['Vergleich', 'Anapher', 'Ironie'], r: 1, e: 'Gleicher Satzanfang mehrfach = Anapher.', k: 'Zuordnung' },
        { f: 'Was passt in den Schluss eines Kommentars?', o: ['Forderung oder Ausblick, Bezug zur Einleitung', 'Ein ganz neues Thema', 'Nur eine Quelle'], r: 0, e: 'Zusammenfassen, auf die Einleitung zurückkommen, Forderung oder Ausblick.' },
        { f: 'Die Erörterung unterscheidet sich vom Kommentar vor allem durch …', o: ['sachlicheren Stil und Meinung erst im Schluss', 'mehr Humor', 'eine kürzere Länge'], r: 0, e: 'Erörterung: sachlich, Fazit am Ende. Kommentar: Meinung vorn, wertend, rhetorisch.' }
      ],
      aufgaben: [
        { id: 'k-schule', thema: 'Sollte der Unterricht morgens erst um 9 Uhr beginnen? Schreibe einen Kommentar.', hinweis: 'Meinung gleich zu Beginn, drei Argumente, ein Gegenargument widerlegen.', gliederung: [
          'Überschrift offen lassen (erst am Ende)',
          'Einleitung: interessanter Einstieg + These + Anlass',
          'Hauptteil: 3 Argumente, 1 Gegenargument widerlegen, mit Überleitungen und rotem Faden',
          'Schluss: Zusammenfassung, Bezug zur Einleitung, Forderung/Ausblick',
          'Zum Schluss: Überschrift, die den Kern trifft' ] },
        { id: 'k-handy', thema: 'Soll das Handy in der Schule ganz verboten werden? Schreibe einen Kommentar.', hinweis: 'Wertende Wörter und mindestens ein Stilmittel einbauen.', gliederung: [
          'Einleitung: Aufhänger + Meinung',
          'Hauptteil: Argumente + Gegenposition entkräften',
          'Schluss: Forderung',
          'Titel + Stilmittel prüfen' ] }
      ],
      checkliste: [
        'Überschrift auffällig und passend (erst am Schluss formuliert)',
        'Einleitung: Aufhänger, These, Anlass; Meinung wird sofort klar',
        'Hauptteil: Argumente begründet, Gegenargument widerlegt, roter Faden',
        'Überleitungen und Verknüpfungswörter eingesetzt',
        'Mindestens ein Stilmittel und wertende Wörter',
        'Keine Ich-Form',
        'Schluss: Zusammenfassung, Bezug zur Einleitung, Forderung oder Ausblick',
        'Rechtschreibung und Zeichensetzung geprüft' ]
    }
  ]
};
