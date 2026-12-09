// Genshin-Tracker: feste Daten (Figurenliste + Skirk-Team-Vorlage aus der PDF). Figuren-Stand der Liste: 8. Dez. 2026 (Patch 7.2).
// Fehlt eine neue Figur? Hier eine Zeile ergänzen: [id, Name, Element, Sterne, Waffe]. In der App geht auch „Eigene Figur“.
// Element: pyro hydro anemo elektro dendro kryo geo · Waffe: S Schwert, G Großschwert, L Stangenwaffe, B Bogen, K Katalysator
window.GENSHIN = (() => {
  const raw = [
    ['reisender-anemo', 'Reisender (Anemo)', 'anemo', 5, 'S'], ['reisender-geo', 'Reisender (Geo)', 'geo', 5, 'S'],
    ['reisender-elektro', 'Reisender (Elektro)', 'elektro', 5, 'S'], ['reisender-dendro', 'Reisender (Dendro)', 'dendro', 5, 'S'],
    ['reisender-hydro', 'Reisender (Hydro)', 'hydro', 5, 'S'], ['reisender-pyro', 'Reisender (Pyro)', 'pyro', 5, 'S'],
    ['amber', 'Amber', 'pyro', 4, 'B'], ['kaeya', 'Kaeya', 'kryo', 4, 'S'], ['lisa', 'Lisa', 'elektro', 4, 'K'], ['barbara', 'Barbara', 'hydro', 4, 'K'],
    ['razor', 'Razor', 'elektro', 4, 'G'], ['xiangling', 'Xiangling', 'pyro', 4, 'L'], ['beidou', 'Beidou', 'elektro', 4, 'G'], ['xingqiu', 'Xingqiu', 'hydro', 4, 'S'],
    ['ningguang', 'Ningguang', 'geo', 4, 'K'], ['fischl', 'Fischl', 'elektro', 4, 'B'], ['bennett', 'Bennett', 'pyro', 4, 'S'], ['noelle', 'Noelle', 'geo', 4, 'G'],
    ['chongyun', 'Chongyun', 'kryo', 4, 'G'], ['sucrose', 'Saccharose', 'anemo', 4, 'K'], ['jean', 'Jean', 'anemo', 5, 'S'], ['diluc', 'Diluc', 'pyro', 5, 'G'],
    ['qiqi', 'Qiqi', 'hydro', 5, 'S'], ['mona', 'Mona', 'hydro', 5, 'K'], ['keqing', 'Keqing', 'elektro', 5, 'S'], ['venti', 'Venti', 'anemo', 5, 'B'],
    ['klee', 'Klee', 'pyro', 5, 'K'], ['diona', 'Diona', 'kryo', 4, 'B'], ['tartaglia', 'Tartaglia', 'hydro', 5, 'B'], ['xinyan', 'Xinyan', 'pyro', 4, 'G'],
    ['zhongli', 'Zhongli', 'geo', 5, 'L'], ['albedo', 'Albedo', 'geo', 5, 'S'], ['ganyu', 'Ganyu', 'kryo', 5, 'B'], ['xiao', 'Xiao', 'anemo', 5, 'L'],
    ['hutao', 'Hu Tao', 'pyro', 5, 'L'], ['rosaria', 'Rosaria', 'kryo', 4, 'L'], ['yanfei', 'Yanfei', 'pyro', 4, 'K'], ['eula', 'Eula', 'kryo', 5, 'G'],
    ['kazuha', 'Kaedehara Kazuha', 'anemo', 5, 'S'], ['ayaka', 'Kamisato Ayaka', 'kryo', 5, 'S'], ['sayu', 'Sayu', 'anemo', 4, 'G'], ['yoimiya', 'Yoimiya', 'pyro', 5, 'B'],
    ['aloy', 'Aloy', 'kryo', 5, 'B'], ['kokomi', 'Sangonomiya Kokomi', 'hydro', 5, 'K'], ['raiden', 'Raiden Shogun', 'elektro', 5, 'L'], ['thoma', 'Thoma', 'pyro', 4, 'L'],
    ['gorou', 'Gorou', 'geo', 4, 'B'], ['itto', 'Arataki Itto', 'geo', 5, 'G'], ['yunjin', 'Yun Jin', 'geo', 4, 'L'], ['shenhe', 'Shenhe', 'kryo', 5, 'L'],
    ['miko', 'Yae Miko', 'elektro', 5, 'K'], ['ayato', 'Kamisato Ayato', 'hydro', 5, 'S'], ['shinobu', 'Kuki Shinobu', 'elektro', 4, 'S'], ['heizou', 'Shikanoin Heizou', 'anemo', 4, 'K'],
    ['yelan', 'Yelan', 'hydro', 5, 'B'], ['kirara', 'Kirara', 'dendro', 4, 'S'], ['tighnari', 'Tighnari', 'dendro', 5, 'B'], ['collei', 'Collei', 'dendro', 4, 'B'],
    ['dori', 'Dori', 'elektro', 4, 'G'], ['candace', 'Candace', 'hydro', 4, 'L'], ['cyno', 'Cyno', 'elektro', 5, 'L'], ['nilou', 'Nilou', 'hydro', 5, 'S'],
    ['nahida', 'Nahida', 'dendro', 5, 'K'], ['layla', 'Layla', 'kryo', 4, 'S'], ['wanderer', 'Wanderer', 'anemo', 5, 'K'], ['faruzan', 'Faruzan', 'anemo', 4, 'B'],
    ['yaoyao', 'Yaoyao', 'dendro', 4, 'L'], ['alhaitham', 'Alhaitham', 'dendro', 5, 'S'], ['dehya', 'Dehya', 'pyro', 5, 'G'], ['mika', 'Mika', 'kryo', 4, 'L'],
    ['kaveh', 'Kaveh', 'dendro', 4, 'G'], ['baizhu', 'Baizhu', 'dendro', 5, 'K'], ['lynette', 'Lynette', 'anemo', 4, 'S'], ['lyney', 'Lyney', 'pyro', 5, 'B'],
    ['freminet', 'Freminet', 'kryo', 4, 'G'], ['neuvillette', 'Neuvillette', 'hydro', 5, 'K'], ['wriothesley', 'Wriothesley', 'kryo', 5, 'K'], ['charlotte', 'Charlotte', 'kryo', 4, 'K'],
    ['furina', 'Furina', 'hydro', 5, 'S'], ['navia', 'Navia', 'geo', 5, 'G'], ['chevreuse', 'Chevreuse', 'pyro', 4, 'L'], ['xianyun', 'Xianyun', 'anemo', 5, 'K'],
    ['gaming', 'Gaming', 'pyro', 4, 'G'], ['chiori', 'Chiori', 'geo', 5, 'S'], ['arlecchino', 'Arlecchino', 'pyro', 5, 'L'], ['clorinde', 'Clorinde', 'elektro', 5, 'S'],
    ['sigewinne', 'Sigewinne', 'hydro', 5, 'B'], ['emilie', 'Emilie', 'dendro', 5, 'L'], ['kachina', 'Kachina', 'geo', 4, 'L'], ['kinich', 'Kinich', 'dendro', 5, 'G'],
    ['mualani', 'Mualani', 'hydro', 5, 'K'], ['xilonen', 'Xilonen', 'geo', 5, 'S'], ['chasca', 'Chasca', 'anemo', 5, 'B'], ['ororon', 'Ororon', 'elektro', 4, 'B'],
    ['mavuika', 'Mavuika', 'pyro', 5, 'G'], ['citlali', 'Citlali', 'kryo', 5, 'K'], ['lanyan', 'Lan Yan', 'anemo', 4, 'K'], ['mizuki', 'Yumemizuki Mizuki', 'anemo', 5, 'K'],
    ['iansan', 'Iansan', 'elektro', 4, 'L'], ['varesa', 'Varesa', 'elektro', 5, 'K'], ['escoffier', 'Escoffier', 'kryo', 5, 'L'], ['ifa', 'Ifa', 'anemo', 4, 'K'],
    ['skirk', 'Skirk', 'kryo', 5, 'S'], ['dahlia', 'Dahlia', 'hydro', 4, 'S'], ['ineffa', 'Ineffa', 'elektro', 5, 'L'], ['lauma', 'Lauma', 'dendro', 5, 'K'],
    ['flins', 'Flins', 'elektro', 5, 'L'], ['aino', 'Aino', 'hydro', 4, 'K'], ['nefer', 'Nefer', 'dendro', 5, 'K'], ['vodyanitsa', 'Vodyanitsa', 'hydro', 5, 'K'],
    ['alyosha', 'Alyosha', 'elektro', 4, 'S'], ['mannekina', 'Mannekina', 'pyro', 4, ''],
    ['columbina', 'Columbina', 'hydro', 5, 'K'], ['zibai', 'Zibai', 'geo', 5, 'S'], ['linnea', 'Linnea', 'geo', 5, 'B'], ['nicole', 'Nicole', 'pyro', 5, 'K'], ['varka', 'Varka', 'anemo', 5, 'G'], ['durin', 'Durin', 'pyro', 5, 'S'], ['lohen', 'Lohen', 'kryo', 4, 'L'], ['jahoda', 'Jahoda', 'anemo', 4, 'B'], ['prune', 'Prune', 'anemo', 4, 'K'], ['illuga', 'Illuga', 'geo', 4, 'L'], ['valeriy', 'Valeriy', 'elektro', 4, 'S'], ['mitya', 'Mitya', 'elektro', 5, 'K'], ['odette', 'Odette', 'kryo', 5, 'S'], ['vesna', 'Vesna', 'anemo', 5, 'S'], ['sandrone', 'Sandrone', 'kryo', 5, 'G'], ['sethos', 'Sethos', 'elektro', 4, 'B'], ['sara', 'Kujou Sara', 'elektro', 4, 'B'], ['reisender-cryo', 'Reisender (Kryo)', 'kryo', 5, 'S'],
  ];
  const ELEMENTS = { pyro: 'Pyro', hydro: 'Hydro', anemo: 'Anemo', elektro: 'Elektro', dendro: 'Dendro', kryo: 'Kryo', geo: 'Geo' };
  const WEAPONS = { S: 'Schwert', G: 'Großschwert', L: 'Stangenwaffe', B: 'Bogen', K: 'Katalysator' };
  const chars = raw.map(([id, name, el, r, w]) => ({ id, name, el, r, w }));

  // Tägliche/wöchentliche Liste (setzt sich selbst zurück: täglich 04:00 Uhr Berlin, wöchentlich Montag 04:00 Uhr)
  const routine = {
    daily: [['dq', 'Tägliche Aufträge (4×)'], ['resin', 'Ressin ausgeben (Domäne / Boss)'], ['tee', 'Tee- und Gesandte-Belohnung abholen'], ['kauf', 'Täglichen Shop-/Kaufangebote prüfen']],
    weekly: [['wboss', 'Wochenbosse (3× ermäßigt)'], ['abgrund', 'Spiralabgrund (36 Sterne)'], ['theater', 'Imaginarium-Theater'], ['gilde', 'Wöchentlicher Auftrag / Ereignis'], ['shop', 'Paimon-Bazaar & Event-Shop prüfen']],
  };

  // ---------- Skirk-Team (Vorlage aus „Skirk_Team_Build_Checkliste.pdf“) ----------
  const T = (id, title, desc) => ({ id, title, desc });
  const art = (id, name, main, sub) => ({ id, name, main, sub });
  const skirk = {
    id: 'skirk',
    title: 'Dein Skirk-Team',
    sub: 'Waffen, Artefakte und Talente für dein Gefroren-Team',
    farm: [
      T('farm1', 'Skirks Waffe und Elementarfähigkeit zuerst ausbauen', 'Schmiede das Schwert in Fontaine. Als erstes Ziel reichen Figurenstufe 80 und Talentstufe 8 bei der Elementarfähigkeit.'),
      T('farm2', 'Vodyanitsas vierten Aufstieg freischalten', 'Gib ihr den Bernstein-Prototyp und LP-Prozent auf Sanduhr, Kelch und Krone. Damit verbessert sie Skirks Schaden und hält sie beim Angreifen am Leben.'),
      T('farm3', 'Monas Omen und Dionas Schild einsatzbereit machen', 'Gib Mona eine Aufladerate-Sanduhr und level ihre Spezialfähigkeit. Diona bekommt den Favonius-Jagdbogen und LP-Artefakte.'),
      T('farm4', 'Zuerst passende Hauptwerte, dann bessere Substats sammeln', 'Vier Teile aktivieren das gewünschte Set. Das fünfte Teil darf aus jedem Set kommen. Passende 5-Sterne-Teile erst auf +16, dauerhaft gute auf +20 bringen.'),
    ],
    rotation: [
      ['Vodyanitsa', 'Elementarfähigkeit einsetzen. Ihr Horn wendet Hydro an.'],
      ['Diona', 'Elementarfähigkeit gedrückt halten. Schild und Gefroren entstehen, wenn die Pfoten den mit Hydro belegten Gegner treffen.'],
      ['Mona', 'Elementarfähigkeit, dann Spezialfähigkeit einsetzen. Direkt zu Skirk wechseln, damit sie den ANG-Bonus des Buches erhält.'],
      ['Skirk', 'Elementarfähigkeit kurz antippen. Fünf Standardangriffe, dann die Spezialfähigkeit im verstärkten Zustand. Weiter angreifen und später mit einem heftigen Schlag neue Risse einsammeln.'],
    ],
    legend: 'KT = kritische Trefferate · KSCH = kritischer Schaden · ANG = Angriff · LP = Lebenspunkte · R = Verfeinerungsrang. Die Talentziele nennen selbst gelevelte Stufen vor Team- und Sternbildboni. 70/80 bedeutet Stufe 70 nach dem Aufstieg.',
    people: [
      {
        id: 'skirk', name: 'Skirk', el: 'kryo', role: 'Schaden auf dem Feld',
        intro: 'Ihre Elementarfähigkeit verwandelt ihre Standardangriffe in Kryo-Angriffe. Darum bringt dir dieses Talent beim Leveln am meisten.',
        build: [
          T('s_lv', 'Figur auf Stufe 80 bringen', 'Später bei 80 den letzten Aufstieg freischalten (80/90). Die letzten zehn Figurenstufen kommen nach Waffe und Haupttalenten.'),
          T('s_wp', 'Finale in der Tiefe schmieden und auf 90 bringen', 'Beginne mit Verfeinerung 1. Den Bauplan verkauft Estelle in Fontaine. Vodyanitsas Heilung löst den Eid des Lebens aus und aktiviert so den zusätzlichen ANG der Waffe.'),
          T('s_tl', 'Elementarfähigkeit 8, Spezialfähigkeit 6, Standardangriff 1', 'Später zuerst die Elementarfähigkeit auf 9, danach die Spezialfähigkeit auf 8. Skirks Teamtalent erhöht die angezeigte Elementarfähigkeit um eine weitere Stufe.'),
        ],
        setTitle: '4× Finale der tiefen Korridore',
        setDesc: 'Bis vier passende Teile da sind, funktionieren 2× Kryo-Schaden + 2× ANG oder vier Teile Verbeugung des Gladiators für ihre Standardangriffe.',
        arts: [art('s_a1', 'Blume', 'LP (fest)', 'KT, KSCH, ANG %'), art('s_a2', 'Feder', 'ANG (fest)', 'KT, KSCH, ANG %'), art('s_a3', 'Sanduhr', 'ANG %', 'KT und KSCH'),
          art('s_a4', 'Kelch', 'Kryo-SCH-Bonus', 'KT, KSCH, dann ANG %'), art('s_a5', 'Krone', 'KT oder KSCH', 'Der andere Krit-Wert, dann ANG %')],
        goal: T('s_goal', 'Als Einstieg etwa 60 % KT und 120 % KSCH erreichen', 'Später sind etwa 70 % KT und 150–170 % KSCH gute Richtwerte vor Resonanz. Gegen Gegner mit Kryo oder Gefroren kommen 15 % KT hinzu. Aufladerate und Elementarkunde kannst du beim Sortieren überspringen.'),
        facts: [['Artefakte', 'Verfallenes gemauertes Dock, Atocpan (Natlan)'], ['Talentbücher', 'Wettstreit'], ['Aufstieg', 'Wolkenfels-Spaltblatt und Fesselnder Blick']],
      },
      {
        id: 'vody', name: 'Vodyanitsa', el: 'hydro', role: 'Heilung und Kryo-Unterstützung',
        intro: 'Ihre Elementarfähigkeit senkt den Hydro- und Kryo-Widerstand der Gegner. Ihre maximalen LP bestimmen die Heilung und die Stärke ihres passiven Schadensbonus.',
        build: [
          T('v_lv', 'Bei 60 aufsteigen und dann Figurenstufe 80 erreichen', 'Der Aufstieg auf 60/70 schaltet den LP-abhängigen Schadensbonus frei. Stufe 90 ist später besonders wertvoll, weil sie die Basis-LP erhöht.'),
          T('v_wp', 'Bernstein-Prototyp ausrüsten und auf 80, später 90 bringen', 'Der Katalysator ist schmiedbar. Verfeinerung 1 reicht für den LP-Wert. In dieser Aufstellung nutzt Mona das Drachenbezwinger-Buch direkt vor Skirk.'),
          T('v_tl', 'Elementarfähigkeit zuerst auf 8, später auf 9 bringen', 'Standardangriff und Spezialfähigkeit können auf 1 bleiben. Mit Skirks Teambonus wird aus Elementarfähigkeit 9 im Kampf Stufe 10.'),
        ],
        setTitle: '4× Zähigkeit der Millelithen',
        setDesc: 'Die wiederholten Treffer der Elementarfähigkeit erneuern den ANG-Bonus von 20 % für Skirk. Als Übergang gehen je 2 Teile Zähigkeit und Licht der Vourukasha-Oase.',
        arts: [art('v_a1', 'Blume', 'LP (fest)', 'Möglichst viele Steigerungen auf LP %'), art('v_a2', 'Feder', 'ANG (fest)', 'LP %, danach feste LP'), art('v_a3', 'Sanduhr', 'LP %', 'Feste LP, optional Aufladerate'),
          art('v_a4', 'Kelch', 'LP %', 'Feste LP, optional Aufladerate'), art('v_a5', 'Krone', 'LP %', 'Feste LP, optional Aufladerate')],
        goal: T('v_goal', 'Im Team mit Mona zuerst mehr als 40.000 LP erreichen', 'Oberhalb von 40.000 LP wächst der passive Bonus bis zum Höchstwert bei 65.000 LP. 50.000 sind ein gutes Zwischenziel. Die Hydro-Resonanz zählt mit. Setze ihre Spezialfähigkeit ein, wenn sie bereit ist.'),
        facts: [['Artefakte', 'Gratwache, Bishui-Ebene (Liyue)'], ['Talentbücher', 'Beharrlichkeit'], ['Aufstieg', 'Frostspringkraut und Unvergänglicher Blütenzweig in Flammen']],
      },
      {
        id: 'mona', name: 'Mona', el: 'hydro', role: 'Omen und ANG-Bonus für Skirk',
        intro: 'Monas Spezialfähigkeit markiert Gegner mit einem Omen und erhöht den Schaden gegen sie. Baue zuerst so viel Aufladerate, dass das Omen in jeder Runde bereit ist.',
        build: [
          T('m_lv', 'Figurenstufe 70 erreichen und auf 70/80 aufsteigen', 'Damit kannst du ihr wichtigstes Talent auf 8 bringen. Für Spezialfähigkeit 9 brauchst du später den letzten Aufstieg auf 80/90.'),
          T('m_wp', 'Von den Heldentaten der Drachenbezwinger auf R5 verfeinern', 'Der 3-Sterne-Katalysator gibt Skirk beim direkten Wechsel 48 % ANG für 10 s (20 s Abklingzeit). Für diesen Effekt reicht eine niedrige Waffenstufe.'),
          T('m_tl', 'Spezialfähigkeit zuerst auf 7, dann auf 8 bringen', 'Ab Stufe 7 erreicht das Omen seine volle Grunddauer. Auf Stufe 8 gewährt es 56 % Schadensbonus, auf 9 sind es 58 %. Standardangriff und Elementarfähigkeit können anfangs auf 1 bleiben.'),
        ],
        setTitle: '4× Altes Hofritual',
        setDesc: 'Monas Spezialfähigkeit verteilt damit 12 s lang 20 % ANG. Übergangsweise helfen 2 Teile Wappen des getrennten Schicksals (+20 % Aufladerate).',
        arts: [art('m_a1', 'Blume', 'LP (fest)', 'Aufladerate, dann KT / KSCH'), art('m_a2', 'Feder', 'ANG (fest)', 'Aufladerate, dann KT / KSCH'), art('m_a3', 'Sanduhr', 'Aufladerate', 'KT, KSCH oder ANG %'),
          art('m_a4', 'Kelch', 'Hydro-SCH-Bonus', 'Aufladerate, dann KT / KSCH'), art('m_a5', 'Krone', 'KT oder KSCH', 'Aufladerate, dann anderer Krit-Wert')],
        goal: T('m_goal', 'Mit ca. 220–250 % Aufladerate zwei Kampfrunden testen', 'Ist Monas Omen beim nächsten Wechsel zu ihr bereit? Falls Energie fehlt, lass Mona Dionas Favonius-Teilchen fangen und erhöhe die Aufladerate weiter. Ein Kelch oder eine Krone mit viel Aufladerate darf vorläufig jeden Hauptwert haben.'),
        facts: [['Artefakte', 'Klares Wasser und felsige Höhle (Liyue)'], ['Talentbücher', 'Widerstand'], ['Aufstieg', 'Philanemo-Pilz und Reinigendes Herz']],
      },
      {
        id: 'diona', name: 'Diona', el: 'kryo', role: 'Schild und Energie für Mona',
        intro: 'Halte Dionas Elementarfähigkeit gedrückt. Die fünf Pfoten geben dir einen stärkeren Schild und mehrere Chancen, den Favonius-Effekt für Mona auszulösen.',
        build: [
          T('d_lv', 'Figurenstufe 70 erreichen und auf 70/80 aufsteigen', 'Stufe 80 ist sinnvoll, wenn ihr Schild oft bricht. Die maximalen LP stärken sowohl den Schild als auch die Heilung.'),
          T('d_wp', 'Favonius-Jagdbogen auf Stufe 80 bringen', 'Kritische Treffer können neutrale Energieteilchen erzeugen, die Mona auffängt. Falls der Bogen belegt ist, nimm den Opferbogen für eine mögliche zweite Schildanwendung.'),
          T('d_tl', 'Elementarfähigkeit 8, Spezialfähigkeit 6, Standardangriff 1', 'Die Elementarfähigkeit stärkt den Schild. Die Spezialfähigkeit dient als zusätzliche Heilung, wenn Vodyanitsa allein gerade nicht ausreicht.'),
        ],
        setTitle: '4× Schriftrolle des Recken der aschenen Stadt',
        setDesc: 'Löse mit Diona nach Vodyanitsa Gefroren aus. Das gibt 15 s lang 12 % Kryo- und Hydro-Schadensbonus. Für einen stärkeren Schild gehen auch 2× Zähigkeit + 2× Licht der Vourukasha-Oase.',
        arts: [art('d_a1', 'Blume', 'LP (fest)', 'LP %, KT für Favonius, Aufladerate'), art('d_a2', 'Feder', 'ANG (fest)', 'LP %, KT für Favonius, Aufladerate'), art('d_a3', 'Sanduhr', 'LP %', 'KT, feste LP, Aufladerate'),
          art('d_a4', 'Kelch', 'LP %', 'KT, feste LP, Aufladerate'), art('d_a5', 'Krone', 'LP % oder KT für Favonius', 'Bei LP-Krone KT, bei KT-Krone LP %')],
        goal: T('d_goal', 'Etwa 25.000–30.000 LP im Team als Schildziel anpeilen', 'Mit Favonius sind etwa 40–50 % KT ein praktischer Zielbereich. Mit Opferbogen stehen LP % und feste LP an erster Stelle. Aufladerate wird wichtiger, wenn du Dionas Heilfeld oft einsetzen möchtest.'),
        facts: [['Artefakte', 'Heiligtum der Regenbogengeister (Natlan)'], ['Talentbücher', 'Freiheit'], ['Aufstieg', 'Wasserlilie und Fluxeiskern']],
      },
    ],
  };

  return { chars, ELEMENTS, WEAPONS, routine, teams: [skirk] };
})();
