export type InventoryCategory = 'combat' | 'relic';

export type InventoryItemId =
  | 'emp_grenade'
  | 'demolition_charge'
  | 'smoke_bomb'
  | 'plasma_flask'
  | 'harpoon_hook'
  | 'shock_dagger'
  | 'relic_flame_seal'
  | 'relic_east_wind'
  | 'relic_ice_shield'
  | 'relic_shadow_compass'
  | 'relic_ash_medallion'
  | 'relic_amber_eye'
  | 'relic_rock_heart'
  | 'relic_sanctuary_talisman'
  | 'talisman_phoenix_heart'
  | 'talisman_storm_aegis'
  | 'talisman_eclipse_eye'
  | 'talisman_dragon_sovereign'
  | 'talisman_soul_warden';

export interface InventoryItemDef {
  id: InventoryItemId;
  name: string;
  shortName: string;
  category: InventoryCategory;
  icon: string;
  maxStack: number;
  cooldownSec: number;
  shortEffect: string;
  accentHex: string;
  caveId?: string;
  isForged?: boolean;
}

export interface RelicForgeRecipe {
  id: string;
  resultId: InventoryItemId;
  ingredients: [InventoryItemId, InventoryItemId];
  craftLabel: string;
}

export interface InventorySlot {
  itemId: InventoryItemId | null;
  count: number;
  cooldownLeft: number;
}

export interface RiderPassives {
  damageMul: number;
  rollCooldownMul: number;
  harpoonDmgMul: number;
  roarBonusSec: number;
  weatherShield: boolean;
  dragonCoolMul: number;
  hpRegenPerSec: number;
  hasCompass: boolean;
  talismanCount: number;
}

export const INVENTORY_SLOT_COUNT = 8;

export const INVENTORY_ITEMS: Record<InventoryItemId, InventoryItemDef> = {
  // A. Bojové předměty a granáty proti věžím (skládací)
  emp_grenade: {
    id: 'emp_grenade',
    name: 'Runový EMP granát',
    shortName: 'EMP',
    category: 'combat',
    icon: 'bolt',
    maxStack: 5,
    cooldownSec: 5,
    shortEffect: 'Hod po oblouku; na 8 s ochromí harpunovou věž nebo Citadelu v dosahu 20 m.',
    accentHex: '#5ca4be',
  },
  demolition_charge: {
    id: 'demolition_charge',
    name: 'Třaskavý náložník',
    shortName: 'Nálož',
    category: 'combat',
    icon: 'local_fire_department',
    maxStack: 3,
    cooldownSec: 7,
    shortEffect: 'Výbuch prorazí pancíř věže (260 HP Citadela / 100 % oslabení strážnice).',
    accentHex: '#e87a2c',
  },
  smoke_bomb: {
    id: 'smoke_bomb',
    name: 'Kouřová popelová bomba',
    shortName: 'Kouř',
    category: 'combat',
    icon: 'cloud',
    maxStack: 5,
    cooldownSec: 8,
    shortEffect: 'Oblak popela (8 s) skryje jezdce i blízkého draka před věžemi a vojáky.',
    accentHex: '#a8a49c',
  },
  plasma_flask: {
    id: 'plasma_flask',
    name: 'Zápalný flakón',
    shortName: 'Flakón',
    category: 'combat',
    icon: 'science',
    maxStack: 4,
    cooldownSec: 6,
    shortEffect: 'Vylije plazmovou skvrnu, která pálí a zpomaluje nepřátelské vojáky kolem věže.',
    accentHex: '#f3a65e',
  },
  harpoon_hook: {
    id: 'harpoon_hook',
    name: 'Harpunový hák',
    shortName: 'Hák',
    category: 'combat',
    icon: 'anchor',
    maxStack: 3,
    cooldownSec: 6,
    shortEffect: 'Strhne míření nejbližší věže (4,5 s otřes) a udělí 75 HP poškození.',
    accentHex: '#d9983a',
  },
  shock_dagger: {
    id: 'shock_dagger',
    name: 'Výbojová dýka',
    shortName: 'Dýka',
    category: 'combat',
    icon: 'flash_on',
    maxStack: 4,
    cooldownSec: 4,
    shortEffect: 'Okamžitý výboj kolem jezdce; odrazí a poškodí okolní vojáky.',
    accentHex: '#7fd0e6',
  },

  // B. Prastaré relikvie a talismany z dračích jeskyní (×1)
  relic_flame_seal: {
    id: 'relic_flame_seal',
    name: 'Plamenná pečeť prastarých',
    shortName: 'Pečeť',
    category: 'relic',
    icon: 'whatshot',
    maxStack: 1,
    cooldownSec: 20,
    shortEffect: 'Pasivně +20 % poškození. Aktivně: plamenný pulz kolem jezdce.',
    accentHex: '#e87a2c',
    caveId: 'cave-0',
  },
  relic_east_wind: {
    id: 'relic_east_wind',
    name: 'Runa východního větru',
    shortName: 'Vítr',
    category: 'relic',
    icon: 'air',
    maxStack: 1,
    cooldownSec: 18,
    shortEffect: 'Pasivně −25 % cooldown kotoulu. Aktivně: dlouhý nezranitelný úskok.',
    accentHex: '#7fd0e6',
    caveId: 'cave-1',
  },
  relic_ice_shield: {
    id: 'relic_ice_shield',
    name: 'Krystal ledového štítu',
    shortName: 'Štít',
    category: 'relic',
    icon: 'ac_unit',
    maxStack: 1,
    cooldownSec: 25,
    shortEffect: 'Pasivně −25 % poškození z harpun. Aktivně: okamžitý štít (6 s).',
    accentHex: '#6dd6ff',
    caveId: 'cave-2',
  },
  relic_shadow_compass: {
    id: 'relic_shadow_compass',
    name: 'Obsidiánový kompas stínů',
    shortName: 'Kompas',
    category: 'relic',
    icon: 'explore',
    maxStack: 1,
    cooldownSec: 15,
    shortEffect: 'Označí nejbližší neprozkoumanou jeskyni a spustí sken okolí.',
    accentHex: '#9cb5cc',
    caveId: 'cave-3',
  },
  relic_ash_medallion: {
    id: 'relic_ash_medallion',
    name: 'Popelový medailon pustin',
    shortName: 'Medailon',
    category: 'relic',
    icon: 'wb_twilight',
    maxStack: 1,
    cooldownSec: 30,
    shortEffect: 'Pasivně pomalá regenerace HP. Aktivně: +25 HP okamžitě a aura krytí.',
    accentHex: '#e6b86a',
    caveId: 'cave-4',
  },
  relic_amber_eye: {
    id: 'relic_amber_eye',
    name: 'Jantarové oko soutěsky',
    shortName: 'Oko',
    category: 'relic',
    icon: 'visibility',
    maxStack: 1,
    cooldownSec: 20,
    shortEffect: 'Pasivně +2,5 s zastavení věží řevem. Aktivně: záblesk oslepující vojáky.',
    accentHex: '#f3a65e',
    caveId: 'cave-5',
  },
  relic_rock_heart: {
    id: 'relic_rock_heart',
    name: 'Srdce jihozápadní skály',
    shortName: 'Srdce',
    category: 'relic',
    icon: 'favorite',
    maxStack: 1,
    cooldownSec: 35,
    shortEffect: 'Pasivně chladí draka v sedle. Aktivně: +35 HP jezdci i drakovi.',
    accentHex: '#5ee0b0',
    caveId: 'cave-6',
  },
  relic_sanctuary_talisman: {
    id: 'relic_sanctuary_talisman',
    name: 'Runový talisman úkrytu',
    shortName: 'Talisman',
    category: 'relic',
    icon: 'diamond',
    maxStack: 1,
    cooldownSec: 20,
    shortEffect: 'Pasivně +10 % poškození. Aktivně: signál týmu ke shromáždění.',
    accentHex: '#5ee0b0',
  },

  // C. Kované silnější talismany z kovářovy kovadliny (sloučením relikvií z jeskyní)
  talisman_phoenix_heart: {
    id: 'talisman_phoenix_heart',
    name: 'Talisman fénixova srdce',
    shortName: 'Fénix',
    category: 'relic',
    icon: 'local_fire_department',
    maxStack: 1,
    cooldownSec: 18,
    shortEffect: 'Kovaný: +45 % poškození, silná regenerace HP. Aktivně: ohnivý výbuch + +45 HP.',
    accentHex: '#ff9640',
    isForged: true,
  },
  talisman_storm_aegis: {
    id: 'talisman_storm_aegis',
    name: 'Aegis bouřného větru',
    shortName: 'Aegis',
    category: 'relic',
    icon: 'shield',
    maxStack: 1,
    cooldownSec: 18,
    shortEffect: 'Kovaný: −45 % cooldown kotoulu, −45 % poškození věží. Aktivně: dlouhý štít (8 s) a úskok.',
    accentHex: '#6dd6ff',
    isForged: true,
  },
  talisman_eclipse_eye: {
    id: 'talisman_eclipse_eye',
    name: 'Oko zatmění',
    shortName: 'Zatmění',
    category: 'relic',
    icon: 'flare',
    maxStack: 1,
    cooldownSec: 16,
    shortEffect: 'Kovaný: +4,5 s řev, +20 % útok. Aktivně: oslepí a zraní všechny blízké příšery i věže.',
    accentHex: '#f5cb5c',
    isForged: true,
  },
  talisman_dragon_sovereign: {
    id: 'talisman_dragon_sovereign',
    name: 'Pečeť dračího vládce',
    shortName: 'Vládce',
    category: 'relic',
    icon: 'workspace_premium',
    maxStack: 1,
    cooldownSec: 22,
    shortEffect: 'Kovaný: +35 % útok, −35 % přehřívání draka. Aktivně: +60 HP jezdci i drakovi + vlna ohně.',
    accentHex: '#5ee0b0',
    isForged: true,
  },
  talisman_soul_warden: {
    id: 'talisman_soul_warden',
    name: 'Talisman strážce duší',
    shortName: 'Strážce',
    category: 'relic',
    icon: 'auto_awesome',
    maxStack: 1,
    cooldownSec: 15,
    shortEffect: 'Kovaný: +55 % útok, +3,2 HP/s regenerace. Aktivně: svatý pulz zraní příšery a léčí tým.',
    accentHex: '#e6b86a',
    isForged: true,
  },
};

export const RELIC_FORGE_RECIPES: RelicForgeRecipe[] = [
  {
    id: 'forge_phoenix',
    resultId: 'talisman_phoenix_heart',
    ingredients: ['relic_flame_seal', 'relic_ash_medallion'],
    craftLabel: 'Sloučit oheň a popel',
  },
  {
    id: 'forge_storm_aegis',
    resultId: 'talisman_storm_aegis',
    ingredients: ['relic_east_wind', 'relic_ice_shield'],
    craftLabel: 'Sloučit vítr a led',
  },
  {
    id: 'forge_eclipse_eye',
    resultId: 'talisman_eclipse_eye',
    ingredients: ['relic_shadow_compass', 'relic_amber_eye'],
    craftLabel: 'Sloučit stín a jantar',
  },
  {
    id: 'forge_dragon_sovereign',
    resultId: 'talisman_dragon_sovereign',
    ingredients: ['relic_flame_seal', 'relic_rock_heart'],
    craftLabel: 'Sloučit pečeť a srdce skály',
  },
  {
    id: 'forge_soul_warden',
    resultId: 'talisman_soul_warden',
    ingredients: ['relic_rock_heart', 'relic_sanctuary_talisman'],
    craftLabel: 'Sloučit srdce a runový talisman',
  },
];

export const CAVE_ID_TO_RELIC_ITEM: Record<string, InventoryItemId> = {
  'cave-0': 'relic_flame_seal',
  'cave-1': 'relic_east_wind',
  'cave-2': 'relic_ice_shield',
  'cave-3': 'relic_shadow_compass',
  'cave-4': 'relic_ash_medallion',
  'cave-5': 'relic_amber_eye',
  'cave-6': 'relic_rock_heart',
};

export function getRelicItemForCave(caveId: string): InventoryItemId {
  return CAVE_ID_TO_RELIC_ITEM[caveId] ?? 'relic_sanctuary_talisman';
}

export const COMBAT_LOOT_POOL: InventoryItemId[] = [
  'emp_grenade',
  'demolition_charge',
  'smoke_bomb',
  'plasma_flask',
  'harpoon_hook',
  'shock_dagger',
];

export function createEmptySlot(): InventorySlot {
  return { itemId: null, count: 0, cooldownLeft: 0 };
}

export function createStarterInventory(): InventorySlot[] {
  return Array.from({ length: INVENTORY_SLOT_COUNT }, () => createEmptySlot());
}

export function isValidInventoryItemId(value: unknown): value is InventoryItemId {
  return typeof value === 'string' && value in INVENTORY_ITEMS;
}

export function computeRiderPassives(slots: InventorySlot[]): RiderPassives {
  let damageMul = 1.0;
  let rollCooldownMul = 1.0;
  let harpoonDmgMul = 1.0;
  let roarBonusSec = 0;
  let weatherShield = false;
  let dragonCoolMul = 1.0;
  let hpRegenPerSec = 0;
  let hasCompass = false;
  let talismanCount = 0;

  for (const s of slots) {
    if (!s.itemId || s.count <= 0) continue;
    switch (s.itemId) {
      case 'relic_flame_seal':
        damageMul += 0.2;
        break;
      case 'relic_east_wind':
        rollCooldownMul *= 0.75;
        break;
      case 'relic_ice_shield':
        harpoonDmgMul *= 0.75;
        break;
      case 'relic_shadow_compass':
        hasCompass = true;
        break;
      case 'relic_ash_medallion':
        weatherShield = true;
        hpRegenPerSec += 1.6;
        break;
      case 'relic_amber_eye':
        roarBonusSec += 2.5;
        break;
      case 'relic_rock_heart':
        dragonCoolMul *= 0.8;
        break;
      case 'relic_sanctuary_talisman':
        talismanCount += 1;
        damageMul += 0.1;
        break;
      case 'talisman_phoenix_heart':
        talismanCount += 1;
        damageMul += 0.45;
        hpRegenPerSec += 3.0;
        weatherShield = true;
        break;
      case 'talisman_storm_aegis':
        talismanCount += 1;
        rollCooldownMul *= 0.55;
        harpoonDmgMul *= 0.55;
        break;
      case 'talisman_eclipse_eye':
        talismanCount += 1;
        damageMul += 0.2;
        roarBonusSec += 4.5;
        hasCompass = true;
        break;
      case 'talisman_dragon_sovereign':
        talismanCount += 1;
        damageMul += 0.35;
        dragonCoolMul *= 0.65;
        break;
      case 'talisman_soul_warden':
        talismanCount += 1;
        damageMul += 0.55;
        hpRegenPerSec += 3.2;
        break;
    }
  }
  return {
    damageMul,
    rollCooldownMul,
    harpoonDmgMul,
    roarBonusSec,
    weatherShield,
    dragonCoolMul,
    hpRegenPerSec,
    hasCompass,
    talismanCount,
  };
}
