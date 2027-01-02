export type GamepadPlatform = 'xbox' | 'ps';
export type ControlRole = 'dragon' | 'rider';
export type PawnGender = 'male' | 'female';
export type CharacterSlot = 'H1' | 'H2' | 'H3' | 'H4';
export type ActiveView = 'arena' | 'editor' | 'controls' | 'world';
export type CommsChannel = 'H1+H2' | 'H3+H4' | 'Veřejný kód' | 'Tajný H1+H3';

export interface DragonAppearance {
  slot: 'H1' | 'H3';
  name: string;
  gender: PawnGender;
  scalePresetId: string;
  scaleColor: string;
  armorColor: string;
  plasmaColor: string;
  hornVariant: 0 | 1 | 2;
  wingArmorVariant: 0 | 1 | 2;
}

export interface RiderAppearance {
  slot: 'H2' | 'H4';
  name: string;
  gender: PawnGender;
  armorPresetId: string;
  armorColor: string;
  clothColor: string;
  runeColor: string;
  showHelmet: boolean;
  showCloak: boolean;
  showPauldrons: boolean;
}

export interface ScalePreset {
  id: string;
  label: string;
  scaleColor: string;
  armorColor: string;
  plasmaColor: string;
}

export interface ArmorPreset {
  id: string;
  label: string;
  armorColor: string;
  clothColor: string;
  runeColor: string;
}

export interface RadialMessageOption {
  id: string;
  angle: number;
  label: string;
  shortLabel: string;
  channel: CommsChannel;
  pingType: 'attack' | 'danger' | 'meet' | 'core' | 'egg' | 'trap' | 'peace' | 'refuse';
  ancientCodeText: string;
  voiceTone: 'low' | 'mid' | 'high' | 'resonant';
  color: string;
}

export interface AncientCodeSpell {
  id: string;
  angle: number;
  word: string;
  label: string;
  effect: string;
  color: string;
}

export interface ChatEntry {
  id: string;
  sender: string;
  channel: CommsChannel;
  text: string;
  ancientCode: boolean;
  timestamp: string;
}

export interface WorldPing {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  color: string;
  ttl: number;
}

export interface ControllerBinding {
  xbox: string;
  ps: string;
  keyboard: string;
  action: string;
  detail: string;
  group: 'Boj' | 'Pohyb' | 'Komunikace' | 'Rozkazy';
}

export interface CharacterProfile {
  slot: CharacterSlot;
  defaultMale: string;
  defaultFemale: string;
  faction: string;
  role: ControlRole;
  rivalSlot: CharacterSlot;
  rivalReason: string;
  personality: string;
  units?: string[];
}

export interface BiomeEntry {
  index: number;
  name: string;
  subtitle: string;
  landmark: string;
  atmosphere: string;
  skyHex: string;
  fogHex: string;
  groundTint: string;
  keyLightHex: string;
}

export interface EndingEntry {
  index: number;
  title: string;
  actors: string;
  condition: string;
}

export interface RoadStep {
  id: string;
  phase: 'Fáze 1' | 'Fáze 2' | 'Fáze 3' | 'Fáze 4';
  title: string;
  detail: string;
  done: boolean;
}

export const DRAGON_SCALE_PRESETS: ScalePreset[] = [
  { id: 'obsidian', label: 'Černá ocel', scaleColor: '#242830', armorColor: '#4e4841', plasmaColor: '#e87a2c' },
  { id: 'imperial', label: 'Rudé zlato Impéria', scaleColor: '#452023', armorColor: '#a38246', plasmaColor: '#dc4538' },
  { id: 'ashbone', label: 'Popel a kost', scaleColor: '#4a4742', armorColor: '#b9b2a4', plasmaColor: '#58b3c9' },
  { id: 'emberiron', label: 'Žhavá kovárna', scaleColor: '#1f1d1d', armorColor: '#7a3420', plasmaColor: '#f2a43a' },
];

export const RIDER_ARMOR_PRESETS: ArmorPreset[] = [
  { id: 'rebel', label: 'Plášť Odpadlíků', armorColor: '#3d424b', clothColor: '#5a493b', runeColor: '#5ca4be' },
  { id: 'iron-throne', label: 'Železná Garda', armorColor: '#24262d', clothColor: '#7d2824', runeColor: '#d9983a' },
  { id: 'glass-order', label: 'Starý řád', armorColor: '#666b73', clothColor: '#2c3d46', runeColor: '#7fd0e6' },
  { id: 'forge-warden', label: 'Kovář hlubin', armorColor: '#4a3d33', clothColor: '#29221f', runeColor: '#e87a2c' },
];

export const CHARACTER_PROFILES: CharacterProfile[] = [
  {
    slot: 'H1',
    defaultMale: 'Vaelor',
    defaultFemale: 'Vaelora',
    faction: 'Svobodní / Odpadlíci',
    role: 'dragon',
    rivalSlot: 'H4',
    rivalReason: 'H4 ho/ji kdysi uvěznil pod citadelou a vyřízl kus duševního jádra.',
    personality: 'Starý, hrdý biomechanický drak z černé oceli a živých kostí s poškozeným plazmovým reaktorem.',
  },
  {
    slot: 'H2',
    defaultMale: 'Miron',
    defaultFemale: 'Mira',
    faction: 'Legie Odpadlíků',
    role: 'rider',
    rivalSlot: 'H3',
    rivalReason: 'H3 kdysi vypálil rodné město H2 a zabil mu/jí blízké.',
    personality: 'Odvážný bývalý důstojník se svítícím znakem Starověkého kódu v dlani.',
    units: ['Zběhové / milice (rychlí, náchylní ke zradě)', 'Trpasličí ženisté (sabotáž, štíty)', 'Starý řád rytířů (ctí Starověký kód)'],
  },
  {
    slot: 'H3',
    defaultMale: 'Malakor',
    defaultFemale: 'Malakora',
    faction: 'Železný trůn Impéria',
    role: 'dragon',
    rivalSlot: 'H2',
    rivalReason: 'Vnímá H2 jako nebezpečného rebela, který zná slabinu pancíře i část pravého jména.',
    personality: 'Chladný, disciplinovaný kyber-drak Impéria v rudozlatém brnění, uvnitř tížený vinou.',
  },
  {
    slot: 'H4',
    defaultMale: 'Vance',
    defaultFemale: 'Valeria',
    faction: 'Železná Garda',
    role: 'rider',
    rivalSlot: 'H1',
    rivalReason: 'Jednou H1 zlomil a bojí se, že jeho/její pomsta zničí celou říši.',
    personality: 'Charismatický pragmatik v masivní gotické zbroji; věří, že jen železná ruka zachrání lidstvo.',
    units: ['Kyber-pěchota (silná, citlivá na morálku)', 'Inkviziční lovci (pasti a harpuny)', 'Paladinové železa (absolutní řád)'],
  },
];

export const DRAGON_CONTROLS: ControllerBinding[] = [
  { xbox: 'LS', ps: 'L3', keyboard: 'W A S D', action: 'Pohyb a řízení letu', detail: 'Po zemi chůze a běh, ve vzduchu plynulý směr letu.', group: 'Pohyb' },
  { xbox: 'RS', ps: 'R3', keyboard: 'Tažení myší', action: 'Kamera a míření', detail: 'Otáčí pohled kolem draka a směruje plazmový dech.', group: 'Pohyb' },
  { xbox: 'A', ps: '✕', keyboard: 'Mezerník / LTM', action: 'Plamen / plazmový dech', detail: 'Krátký stisk = plazmový výboj. Podržení = souvislý proud ohně s poškozením.', group: 'Boj' },
  { xbox: 'X', ps: '□', keyboard: 'F', action: 'Útok drápy', detail: 'Trhá pancíř harpunové věže i vojáků na blízko.', group: 'Boj' },
  { xbox: 'B', ps: '○', keyboard: 'R / Shift', action: 'Křídla nebo drtivý řev', detail: 'Stisk = vzlet nebo přistání. Podržení na zemi = řev, který snižuje morálku vojáků.', group: 'Pohyb' },
  { xbox: 'Y', ps: '△', keyboard: 'E', action: 'Uchopit / interakce', detail: 'Sebere nebo položí ztracené dračí vejce či jádro Eldunarí.', group: 'Boj' },
  { xbox: 'RT', ps: 'R2', keyboard: 'C / PageUp', action: 'Stoupat výš (do 45 m)', detail: 'Podržením v letu drak stoupá výš nad hory a mraky (ze země automaticky vzlétne).', group: 'Pohyb' },
  { xbox: 'LT', ps: 'L2', keyboard: 'V / PageDown', action: 'Klesat níž', detail: 'Podržením drak klesá blíže k zemi nebo věži.', group: 'Pohyb' },
  { xbox: 'LB', ps: 'L1', keyboard: 'Tab', action: 'Kruhové telepatické menu', detail: 'Rychlé zprávy a signály pro hraní plně bez mikrofonu.', group: 'Komunikace' },
  { xbox: 'RB', ps: 'R1', keyboard: 'Q', action: '3D ping a sken jader', detail: 'Označí cíl světelným majákem a zvýrazní vejce i jádro Eldunarí.', group: 'Komunikace' },
  { xbox: 'D-Pad', ps: 'D-Pad', keyboard: '1 2 3 4', action: 'Postoje a emoce draka', detail: '1 Poslechnout · 2 Odmítnout · 3 Hrozba · 4 Výzva / námluvy.', group: 'Rozkazy' },
];

export const RIDER_CONTROLS: ControllerBinding[] = [
  { xbox: 'LS', ps: 'L3', keyboard: 'W A S D', action: 'Pohyb po zemi', detail: 'Běh po pláni kolem věže, krytí a přiblížení k drakovi.', group: 'Pohyb' },
  { xbox: 'RS', ps: 'R3', keyboard: 'Tažení myší', action: 'Kamera a míření', detail: 'Otáčí kameru a vybírá výseč v kruhovém menu.', group: 'Pohyb' },
  { xbox: 'A', ps: '✕', keyboard: 'Mezerník / E', action: 'Skok a nasednutí na draka', detail: 'Blízko draka nasedne/sesedne ze sedla; jinde skočí.', group: 'Pohyb' },
  { xbox: 'X', ps: '□', keyboard: 'X / Enter', action: 'Útok runovou halapartnou', detail: 'Široký sek na blízko s odhozením i naváděný runový výboj (lze podržet pro combo).', group: 'Boj' },
  { xbox: 'B', ps: '○', keyboard: 'B / Z', action: 'Kotoul nebo dračí řev', detail: 'Krátký stisk = úhybný kotoul. Podržení nebo v sedle = dračí řev umlčující harpunové věže.', group: 'Boj' },
  { xbox: 'Y', ps: '△', keyboard: 'G', action: 'Menu Starověkého kódu', detail: 'Rychlé kouzlo, léčení morálky nebo prohlášení bez možnosti lži.', group: 'Komunikace' },
  { xbox: 'RT', ps: 'R2', keyboard: 'Tlačítko Dovednosti', action: 'Strom dovedností draka', detail: 'Otevře vylepšení plazmového dechu, pancíře a rychlosti letu.', group: 'Komunikace' },
  { xbox: 'LB', ps: 'L1', keyboard: 'Tab', action: 'Rychlé zprávy bez mikrofonu', detail: 'Otevře kruhové menu signálů (Potřebuju tě tady, Past, Mír).', group: 'Komunikace' },
  { xbox: 'RB', ps: 'R1', keyboard: 'Q', action: '3D ping pro draka a oddíly', detail: 'Postaví světelný bod v krajině s typem zprávy.', group: 'Komunikace' },
  { xbox: 'D-Pad', ps: 'D-Pad', keyboard: '1 2 3 4', action: 'Rozkazy vojákům', detail: '1 Útok · 2 Obrana · 3 Přeskupit · 4 Tábor / ústup (mění loajalitu).', group: 'Rozkazy' },
];

export const RADIAL_MESSAGES: RadialMessageOption[] = [
  { id: 'attack', angle: 0, label: 'Útok na věž!', shortLabel: 'Útok', channel: 'H1+H2', pingType: 'attack', ancientCodeText: 'Oheň a ocel, na toto místo!', voiceTone: 'low', color: '#dc4a3a' },
  { id: 'here', angle: 45, label: 'Potřebuju tě tady', shortLabel: 'Sem', channel: 'H1+H2', pingType: 'meet', ancientCodeText: 'Zvu tě pod svá křídla.', voiceTone: 'mid', color: '#e87a2c' },
  { id: 'trap', angle: 90, label: 'Past / Harpuny!', shortLabel: 'Past!', channel: 'H1+H2', pingType: 'trap', ancientCodeText: 'Železná léčka je připravena.', voiceTone: 'high', color: '#d9983a' },
  { id: 'core', angle: 135, label: 'Dračí jádro zde', shortLabel: 'Jádro', channel: 'Tajný H1+H3', pingType: 'core', ancientCodeText: 'Eldunarí volá skrze popel.', voiceTone: 'resonant', color: '#5ca4be' },
  { id: 'peace', angle: 180, label: 'Návrh míru', shortLabel: 'Mír', channel: 'Veřejný kód', pingType: 'peace', ancientCodeText: 'Přísahám bez lži: zastavme palbu.', voiceTone: 'mid', color: '#6ba882' },
  { id: 'refuse', angle: 225, label: 'Nech mě jít', shortLabel: 'Odmítám', channel: 'H1+H2', pingType: 'refuse', ancientCodeText: 'Nejsem tvůj otrok, jezdče.', voiceTone: 'low', color: '#9c7c66' },
  { id: 'danger', angle: 270, label: 'Pozor, hrozba!', shortLabel: 'Pozor', channel: 'H3+H4', pingType: 'danger', ancientCodeText: 'Stín klesá z horní oblohy.', voiceTone: 'high', color: '#c95c3c' },
  { id: 'secret', angle: 315, label: 'Setkání draků', shortLabel: 'Tajně', channel: 'Tajný H1+H3', pingType: 'egg', ancientCodeText: 'Dva hlasy nad popelem. Bez jezdců.', voiceTone: 'resonant', color: '#8f98c9' },
];

export const ANCIENT_CODE_SPELLS: AncientCodeSpell[] = [
  { id: 'shield', angle: 0, word: 'Wardr', label: 'Aegis štít', effect: 'Sníží poškození z harpun na 5 sekund.', color: '#5ca4be' },
  { id: 'truth', angle: 90, word: 'Sanr', label: 'Odhalení lži', effect: 'Prohlášení ve Starověkém kódu bez možnosti lži.', color: '#d9983a' },
  { id: 'rally', angle: 180, word: 'Fríða', label: 'Obnova morálky', effect: 'Zvedne loajalitu vojáků o 18 %.', color: '#6ba882' },
  { id: 'lance', angle: 270, word: 'Brisingr', label: 'Runový výboj', effect: 'Okamžitý výstřel energie proti věži.', color: '#e87a2c' },
];

export const WORLD_BIOMES: BiomeEntry[] = [
  { index: 1, name: 'Popelavé pláně a Hřbitov titánů', subtitle: 'Aktivní testovací zóna', landmark: 'Vraky obřích padlých mechů', atmosphere: 'Nízké slunce prorážející šedý popel', skyHex: '#252328', fogHex: '#242126', groundTint: '#36322f', keyLightHex: '#ffbe82' },
  { index: 2, name: 'Železné hory a Hlubinné kovárny', subtitle: 'Podzemní sály', landmark: 'Trpasličí síně pro let draka', atmosphere: 'Jantarová láva a černá ocel', skyHex: '#241815', fogHex: '#281914', groundTint: '#2b2421', keyLightHex: '#ff8a45' },
  { index: 3, name: 'Skleněný hvozd a Bílé věže', subtitle: 'Útočiště elfů', landmark: 'Archivy Starověkého kódu', atmosphere: 'Křehký průsvitný biomechanický les', skyHex: '#1b262c', fogHex: '#223139', groundTint: '#2b3438', keyLightHex: '#bde6f2' },
  { index: 4, name: 'Hřmící oceán a Dračí ostrovy', subtitle: 'Sopečné hnízdiště', landmark: 'Ztracená dračí vejce a útesy', atmosphere: 'Bouřkové mraky nad bazaltem', skyHex: '#192028', fogHex: '#1f2832', groundTint: '#252930', keyLightHex: '#ffd1a3' },
  { index: 5, name: 'Krvavé kaňony a Kostěné pevnosti', subtitle: 'Území žoldáků', landmark: 'Pevnosti divokých kmenů', atmosphere: 'Rudý prach a těžké železné mosty', skyHex: '#2b1b19', fogHex: '#33201c', groundTint: '#402c26', keyLightHex: '#ff9d6b' },
  { index: 6, name: 'Zatopené katedrály severu', subtitle: 'Mrazivé trosky', landmark: 'Uvězněná jádra Eldunarí', atmosphere: 'Zledovatělé vitráže a hustá mlha', skyHex: '#18212b', fogHex: '#212d3a', groundTint: '#2b3540', keyLightHex: '#cce4f5' },
  { index: 7, name: 'Citadela Černého Srdce', subtitle: 'Finále Aktu III', landmark: 'Umírající První jádro', atmosphere: 'Monumentální věž nad mraky', skyHex: '#1a151b', fogHex: '#1f1821', groundTint: '#242026', keyLightHex: '#ff9666' },
  { index: 8, name: 'Horní obloha', subtitle: 'Vertikální bojiště', landmark: 'Vzdušné bitvy nad mraky', atmosphere: 'Čisté světlo a volný střemhlavý pád', skyHex: '#363b47', fogHex: '#4b505c', groundTint: '#3b3c40', keyLightHex: '#ffe3bd' },
];

export const STORY_ENDINGS: EndingEntry[] = [
  { index: 1, title: 'Vítězství Impéria', actors: 'H3 + H4', condition: 'Železný trůn ovládne První jádro a zlomí odpor.' },
  { index: 2, title: 'Oheň svobody', actors: 'H1 + H2', condition: 'Citadela padne a Legie Odpadlíků osvobodí kraje.' },
  { index: 3, title: 'Vzpoura křídel / Nový rod', actors: 'H1 + H3', condition: 'Draci zradí jezdce; pár samec + samička založí novou linii.' },
  { index: 4, title: 'Spojená přísaha', actors: 'Všichni 4', condition: 'Všichni se vzdají pomsty a společně zachrání jádro.' },
  { index: 5, title: 'Pád Citadely', actors: 'Chaos', condition: 'Totální zkáza věže a útěk armád po rozpadu loajality.' },
];

export const INITIAL_ROADMAP: RoadStep[] = [
  { id: 'r1', phase: 'Fáze 1', title: 'Testovací 3D zóna (hora, les, věž, obloha)', detail: 'Hratelná v prohlížeči včetně padlého mecha, vejce a jádra Eldunarí.', done: true },
  { id: 'r2', phase: 'Fáze 1', title: 'Gamepad (Xbox / PlayStation) + klávesnice', detail: 'A = plamen/skok, X = drápy/zbraň, B = křídla/řev/štít, Y = úchop/kód.', done: true },
  { id: 'r3', phase: 'Fáze 1', title: 'Plný editor pohlaví a vzhledu draka i jezdce', detail: 'Okamžitá změna 3D siluety, rohů, plátů, helmy, pláště a barvy plazmy.', done: true },
  { id: 'r4', phase: 'Fáze 1', title: 'Kruhové telepatické menu a 3D pingy bez mikrofonu', detail: 'Rychlé zprávy, kanály i tajný dračí kanál H1+H3.', done: true },
  { id: 'r5', phase: 'Fáze 2', title: 'Online multiplayer pro 4 hráče současně', detail: 'Sdílený svět, křížová rivalita H1↔H4 a H2↔H3 v reálném čase.', done: false },
  { id: 'r6', phase: 'Fáze 2', title: 'Rozšíření bojového AI vojáků a táborů', detail: 'Stavba harpunových věží, vzpoury a přebíhání oddílů.', done: false },
  { id: 'r7', phase: 'Fáze 3', title: 'Propojení všech 8 biomů a dynamického počasí', detail: 'Plynulé přelety mezi Popelavými pláněmi, Kovárnami i Horní oblohou.', done: false },
  { id: 'r8', phase: 'Fáze 4', title: 'Příběh, hudba (varhany + bicí) a 5 konců', detail: 'Kompletní kampaň přes Akt I–III včetně všech větvení.', done: false },
];
