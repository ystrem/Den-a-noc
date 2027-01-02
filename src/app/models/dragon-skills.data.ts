export type DragonSkillBranchId = 'plasma' | 'armor' | 'flight';

export interface DragonSkillLevels {
  plasma: number; // 0..3
  armor: number; // 0..3
  flight: number; // 0..3
}

export interface DragonSkillTierDef {
  tier: 1 | 2 | 3;
  title: string;
  effect: string;
  cost: number;
}

export interface DragonSkillBranchDef {
  id: DragonSkillBranchId;
  name: string;
  icon: string;
  accentHex: string;
  bgClass: string;
  description: string;
  tiers: DragonSkillTierDef[];
}

export interface DragonSkillBonuses {
  plasmaDmgMul: number;
  heatMul: number;
  flameRangeMul: number;
  damageTakenMul: number;
  bonusMaxHp: number;
  hpRegenPerSec: number;
  flightSpeedMul: number;
  turnMul: number;
}

export const DRAGON_SKILL_BRANCHES: DragonSkillBranchDef[] = [
  {
    id: 'plasma',
    name: 'Plazmový dech',
    icon: 'local_fire_department',
    accentHex: '#ff7d3b',
    bgClass: 'bg-[#261611]',
    description: 'Zvyšuje sílu plamenů i plazmových výbojů a snižuje zahřívání.',
    tiers: [
      { tier: 1, title: 'Žhavé jádro', effect: '+25 % poškození plamenem, −15 % zahřívání', cost: 1 },
      { tier: 2, title: 'Modrá výheň', effect: '+55 % poškození plamenem, −28 % zahřívání, +15 % dosah', cost: 1 },
      { tier: 3, title: 'Dračí supernova', effect: '+90 % poškození plamenem, −42 % zahřívání, +30 % dosah', cost: 1 },
    ],
  },
  {
    id: 'armor',
    name: 'Pancíř',
    icon: 'shield',
    accentHex: '#6dd6ff',
    bgClass: 'bg-[#121e26]',
    description: 'Zesiluje dračí šupiny, navyšuje životy a postupně hojí zranění.',
    tiers: [
      { tier: 1, title: 'Tvrzené šupiny', effect: '−18 % příchozí poškození, +30 max HP', cost: 1 },
      { tier: 2, title: 'Železný hřeben', effect: '−34 % příchozí poškození, +65 max HP, regenerace 1,2 HP/s', cost: 1 },
      { tier: 3, title: 'Adamantová kůže', effect: '−48 % příchozí poškození, +110 max HP, regenerace 2,8 HP/s', cost: 1 },
    ],
  },
  {
    id: 'flight',
    name: 'Rychlost letu',
    icon: 'flight',
    accentHex: '#5ee0b0',
    bgClass: 'bg-[#11211c]',
    description: 'Zrychluje let i běh po zemi a výrazně zlepšuje obratnost ve vzduchu.',
    tiers: [
      { tier: 1, title: 'Pružná křídla', effect: '+18 % rychlost letu i chůze, +15 % obratnost', cost: 1 },
      { tier: 2, title: 'Průrazný vítr', effect: '+36 % rychlost letu i chůze, +30 % obratnost', cost: 1 },
      { tier: 3, title: 'Stín bouře', effect: '+58 % rychlost letu i chůze, +50 % obratnost', cost: 1 },
    ],
  },
];

export function createDefaultDragonSkillLevels(): DragonSkillLevels {
  return { plasma: 0, armor: 0, flight: 0 };
}

export function computeDragonSkillBonuses(levels: DragonSkillLevels): DragonSkillBonuses {
  const plasma = Math.max(0, Math.min(3, Math.floor(levels.plasma)));
  const armor = Math.max(0, Math.min(3, Math.floor(levels.armor)));
  const flight = Math.max(0, Math.min(3, Math.floor(levels.flight)));

  return {
    plasmaDmgMul: [1.0, 1.25, 1.55, 1.9][plasma],
    heatMul: [1.0, 0.85, 0.72, 0.58][plasma],
    flameRangeMul: [1.0, 1.0, 1.15, 1.3][plasma],
    damageTakenMul: [1.0, 0.82, 0.66, 0.52][armor],
    bonusMaxHp: [0, 30, 65, 110][armor],
    hpRegenPerSec: [0, 0, 1.2, 2.8][armor],
    flightSpeedMul: [1.0, 1.18, 1.36, 1.58][flight],
    turnMul: [1.0, 1.15, 1.3, 1.5][flight],
  };
}
