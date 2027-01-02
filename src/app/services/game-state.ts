import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
  ActiveView,
  ChatEntry,
  CommsChannel,
  ControlRole,
  DragonAppearance,
  GamepadPlatform,
  INITIAL_ROADMAP,
  RADIAL_MESSAGES,
  RiderAppearance,
  RoadStep,
  WORLD_BIOMES,
  WorldPing,
} from '../models/game.data';
import { EXTRA_CAVE_COORDS } from '../three/scene-builders';
import {
  INVENTORY_ITEMS,
  INVENTORY_SLOT_COUNT,
  InventoryItemId,
  InventorySlot,
  RELIC_FORGE_RECIPES,
  computeRiderPassives,
  createEmptySlot,
  createStarterInventory,
  isValidInventoryItemId,
} from '../models/inventory.data';
import {
  DRAGON_SKILL_BRANCHES,
  DragonSkillBranchId,
  DragonSkillLevels,
  computeDragonSkillBonuses,
  createDefaultDragonSkillLevels,
} from '../models/dragon-skills.data';

const STORAGE_KEY = 'ctyri-hlasy-state-v1';

export type CaveStatus = 'free' | 'claimed' | 'sanctuary';

export type WeatherType = 'clear' | 'storm' | 'ashwind' | 'fog';

export interface WeatherPreset {
  id: WeatherType;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
  fogDensity: number;
  fogTint: string;
  skyTint: string;
  baseWindKmh: number;
  visibilityPct: number;
  speedFactor: number;
  turnFactor: number;
  driftStrength: number;
  lightFactor: number;
  accentHex: string;
}

export const WEATHER_PRESETS: Record<WeatherType, WeatherPreset> = {
  clear: {
    id: 'clear',
    label: 'Jasné nebe',
    shortLabel: 'Jasno',
    icon: 'wb_sunny',
    description: 'Plná viditelnost a přesné manévry draka.',
    fogDensity: 0.0029,
    fogTint: '',
    skyTint: '',
    baseWindKmh: 12,
    visibilityPct: 100,
    speedFactor: 1.0,
    turnFactor: 1.0,
    driftStrength: 0.0,
    lightFactor: 1.0,
    accentHex: '#e6b86a',
  },
  ashwind: {
    id: 'ashwind',
    label: 'Popelový vítr',
    shortLabel: 'Popelový vítr',
    icon: 'air',
    description: 'Husté poryvy popela snáší draka ze směru letu.',
    fogDensity: 0.0074,
    fogTint: '#4f3a2e',
    skyTint: '#3e2c23',
    baseWindKmh: 58,
    visibilityPct: 54,
    speedFactor: 0.88,
    turnFactor: 0.68,
    driftStrength: 10.5,
    lightFactor: 0.82,
    accentHex: '#e8914f',
  },
  fog: {
    id: 'fog',
    label: 'Hustá mlha',
    shortLabel: 'Mlha',
    icon: 'foggy',
    description: 'Nízká viditelnost v údolí, klidnější vzduch a opatrný let.',
    fogDensity: 0.0152,
    fogTint: '#596370',
    skyTint: '#4a5360',
    baseWindKmh: 18,
    visibilityPct: 26,
    speedFactor: 0.84,
    turnFactor: 0.84,
    driftStrength: 1.8,
    lightFactor: 0.72,
    accentHex: '#9cb5cc',
  },
  storm: {
    id: 'storm',
    label: 'Bouře s blesky',
    shortLabel: 'Bouře',
    icon: 'thunderstorm',
    description: 'Prudký déšť, blesky a silný boční vítr ztěžují manévrování.',
    fogDensity: 0.0102,
    fogTint: '#1f293a',
    skyTint: '#171f2e',
    baseWindKmh: 76,
    visibilityPct: 38,
    speedFactor: 0.78,
    turnFactor: 0.56,
    driftStrength: 14.5,
    lightFactor: 0.55,
    accentHex: '#6dd6ff',
  },
};

export interface DragonCaveMeta {
  id: string;
  defaultName: string;
  name: string;
  x: number;
  z: number;
  isPrimary: boolean;
  region: string;
  status: CaveStatus;
  favorite: boolean;
  notes: string;
  isCustom?: boolean;
  explored: boolean;
  exploredBy: ('H1' | 'H2' | 'H3' | 'H4')[];
  relicFound: boolean;
  relicName: string;
  suppliesCount: number;
}

const REGION_LABELS: string[] = [
  'Západní okraj údolí',
  'Východní vrchy',
  'Severní štíty',
  'Západní pláně',
  'Jižní pustiny',
  'Severovýchodní soutěska',
  'Jihozápadní skály',
];

const RELIC_NAMES: string[] = [
  'Plamenná pečeť prastarých',
  'Runa východního větru',
  'Krystal ledového štítu',
  'Obsidiánový kompas stínů',
  'Popelový medailon pustin',
  'Jantarové oko soutěsky',
  'Srdce jihozápadní skály',
];

function buildDefaultCaves(): DragonCaveMeta[] {
  const primary: DragonCaveMeta = {
    id: 'cave-0',
    defaultName: 'Velká jeskyně nad údolím',
    name: 'Velká jeskyně nad údolím',
    x: -86,
    z: 48,
    isPrimary: true,
    region: REGION_LABELS[0],
    status: 'sanctuary',
    favorite: true,
    notes: 'Hlavní hnízdo s přístupem pro draky i jezdce.',
    explored: true,
    exploredBy: ['H1', 'H2'],
    relicFound: false,
    relicName: RELIC_NAMES[0],
    suppliesCount: 8,
  };
  const extras: DragonCaveMeta[] = EXTRA_CAVE_COORDS.map((c, idx) => ({
    id: `cave-${idx + 1}`,
    defaultName: c.name,
    name: c.name,
    x: c.x,
    z: c.z,
    isPrimary: false,
    region: REGION_LABELS[idx + 1] ?? 'Vzdálený kraj',
    status: 'free',
    favorite: false,
    notes: '',
    explored: false,
    exploredBy: [],
    relicFound: false,
    relicName: RELIC_NAMES[idx + 1] ?? 'Zapomenutý krystal jeskyně',
    suppliesCount: 6,
  }));
  return [primary, ...extras];
}

export interface GalbatorixQuest {
  index: number;
  title: string;
  desc: string;
  x: number;
  z: number;
}

export const GALBATORIX_QUESTS: GalbatorixQuest[] = [
  { index: 1, title: 'Východní údolí popela', desc: 'Leť daleko na východ přes údolí popela.', x: 340, z: 120 },
  { index: 2, title: 'Severní horské štíty', desc: 'Vyleť na sever k vysokým hřebenům.', x: 80, z: -420 },
  { index: 3, title: 'Západní pláně stínů', desc: 'Přelet až na daleký západ.', x: -490, z: -110 },
  { index: 4, title: 'Jižní pustiny za táborem', desc: 'Leť daleko na jih za válečný tábor.', x: 190, z: 560 },
  { index: 5, title: 'Severovýchodní soutěska', desc: 'Dosáhni vzdálené severovýchodní soutěsky.', x: 640, z: -520 },
  { index: 6, title: 'Jihozápadní skály', desc: 'Objev opuštěné skály na jihozápadě.', x: -680, z: 490 },
  { index: 7, title: 'Velký východní obzor', desc: 'Vyraz daleko za východní hranici.', x: 920, z: -40 },
  { index: 8, title: 'Hluboký sever', desc: 'Vystoupej až do dalekých severních hor.', x: -260, z: -880 },
  { index: 9, title: 'Daleký jih světa', desc: 'Dosáhni opuštěné jižní končiny.', x: -90, z: 960 },
  { index: 10, title: 'Návrat ke králi', desc: 'Vrať se přes celý svět před Hrad Galbatorixe.', x: -118, z: -128 },
];

@Injectable({ providedIn: 'root' })
export class GameState {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly activeView = signal<ActiveView>('arena');
  readonly inMainMenu = signal<boolean>(true);
  readonly playerCount = signal<1 | 2 | 3 | 4>(2);
  readonly activeRole = signal<ControlRole>('dragon');
  readonly activeDragonSlot = signal<'H1' | 'H3'>('H1');
  readonly activeRiderSlot = signal<'H2' | 'H4'>('H2');
  readonly gamepadPlatform = signal<GamepadPlatform>('xbox');
  readonly soundMuted = signal(false);
  readonly biomeIndex = signal(0);

  // Connected real controllers
  readonly connectedGamepadName = signal<string | null>(null);
  readonly connectedGamepadCount = signal<number>(0);
  readonly playerAltitudes = signal<Record<'H1' | 'H2' | 'H3' | 'H4', number>>({ H1: 0, H2: 0, H3: 0, H4: 0 });
  readonly playerFlying = signal<Record<'H1' | 'H3', boolean>>({ H1: false, H3: false });
  readonly playerHeat = signal<Record<'H1' | 'H3', number>>({ H1: 0, H3: 0 });
  readonly playerBreathing = signal<Record<'H1' | 'H3', boolean>>({ H1: false, H3: false });
  readonly playerMounted = signal<Record<'H2' | 'H4', boolean>>({ H2: false, H4: false });
  readonly riderDistToDragon = signal<Record<'H2' | 'H4', number>>({ H2: 7, H4: 11 });
  readonly dragonGrounded = signal<Record<'H1' | 'H3', boolean>>({ H1: true, H3: false });
  readonly playerControls = signal<Record<'H1' | 'H2' | 'H3' | 'H4', string>>({
    H1: 'WASD · Mezerník · R · C/V',
    H2: 'Šipky · Enter · B/Z · RShift',
    H3: 'IJKL · U · O · N/M',
    H4: 'Numpad 8456 · Num0 · Num.',
  });

  // Dragon & Rider full customization (independent gender for H1, H2, H3, H4)
  readonly dragons = signal<Record<'H1' | 'H3', DragonAppearance>>({
    H1: {
      slot: 'H1',
      name: 'Vaelor',
      gender: 'male',
      scalePresetId: 'obsidian',
      scaleColor: '#242830',
      armorColor: '#4e4841',
      plasmaColor: '#e87a2c',
      hornVariant: 0,
      wingArmorVariant: 0,
    },
    H3: {
      slot: 'H3',
      name: 'Malakora',
      gender: 'female',
      scalePresetId: 'imperial',
      scaleColor: '#452023',
      armorColor: '#a38246',
      plasmaColor: '#dc4538',
      hornVariant: 1,
      wingArmorVariant: 1,
    },
  });

  readonly riders = signal<Record<'H2' | 'H4', RiderAppearance>>({
    H2: {
      slot: 'H2',
      name: 'Mira',
      gender: 'female',
      armorPresetId: 'rebel',
      armorColor: '#3d424b',
      clothColor: '#5a493b',
      runeColor: '#5ca4be',
      showHelmet: false,
      showCloak: true,
      showPauldrons: true,
    },
    H4: {
      slot: 'H4',
      name: 'Vance',
      gender: 'male',
      armorPresetId: 'iron-throne',
      armorColor: '#24262d',
      clothColor: '#7d2824',
      runeColor: '#d9983a',
      showHelmet: true,
      showCloak: true,
      showPauldrons: true,
    },
  });

  readonly currentDragon = computed(() => this.dragons()[this.activeDragonSlot()]);
  readonly currentRider = computed(() => this.riders()[this.activeRiderSlot()]);
  readonly currentBiome = computed(() => WORLD_BIOMES[this.biomeIndex()] ?? WORLD_BIOMES[0]);

  readonly isSecretDragonPair = computed(() => {
    const h1 = this.dragons().H1;
    const h3 = this.dragons().H3;
    return h1.gender !== h3.gender;
  });

  // Live gameplay state
  readonly isFlying = signal(false);
  readonly isMounted = signal(false);
  readonly isBreathingFlame = signal(false);
  readonly heatLevel = signal(0);
  readonly dragonHp = signal(100);
  readonly riderHp = signal(100);
  readonly playerHp = signal<Record<'H1' | 'H2' | 'H3' | 'H4', number>>({ H1: 100, H2: 100, H3: 100, H4: 100 });
  readonly playerAlive = signal<Record<'H1' | 'H2' | 'H3' | 'H4', boolean>>({ H1: true, H2: true, H3: true, H4: true });
  readonly playerInCamp = signal<Record<'H1' | 'H2' | 'H3' | 'H4', boolean>>({ H1: false, H2: false, H3: false, H4: false });
  readonly playerResting = signal<Record<'H1' | 'H2' | 'H3' | 'H4', boolean>>({ H1: false, H2: false, H3: false, H4: false });
  readonly riderHiddenInRock = signal<Record<'H2' | 'H4', boolean>>({ H2: false, H4: false });
  readonly killCount = signal(0);
  readonly caveBreedProgress = signal(0);
  readonly caveEggsCount = signal(0);
  readonly caveHatchlingsCount = signal(0);
  readonly dragonsTogetherInCave = signal(false);
  readonly towerHp = signal(1400);
  readonly towerMaxHp = 1400;
  readonly watchtowersAlive = signal(3);
  readonly towersStunnedTimer = signal(0);
  readonly riderRolling = signal<Record<'H2' | 'H4', boolean>>({ H2: false, H4: false });
  readonly riderRollCooldown = signal<Record<'H2' | 'H4', number>>({ H2: 0, H4: 0 });
  readonly riderRoarCooldown = signal<Record<'H2' | 'H4', number>>({ H2: 0, H4: 0 });
  // Per-rider 8-slot quick inventory (stackable combat gear + cave relics/talismans)
  readonly riderInventories = signal<Record<'H2' | 'H4', InventorySlot[]>>({
    H2: createStarterInventory(),
    H4: createStarterInventory(),
  });
  readonly riderSelectedSlot = signal<Record<'H2' | 'H4', number>>({ H2: 0, H4: 0 });
  readonly riderDropConfirm = signal<{ slot: 'H2' | 'H4'; index: number } | null>(null);
  readonly riderPassives = computed(() => ({
    H2: computeRiderPassives(this.riderInventories().H2),
    H4: computeRiderPassives(this.riderInventories().H4),
  }));
  // Relic Forging Blacksmith overlay
  readonly forgeOpen = signal<boolean>(false);
  // Dragon Skill Tree overlay & per-dragon progression
  readonly dragonSkillsOpen = signal<boolean>(false);
  readonly dragonSkills = signal<Record<'H1' | 'H3', DragonSkillLevels>>({
    H1: createDefaultDragonSkillLevels(),
    H3: createDefaultDragonSkillLevels(),
  });
  readonly dragonSkillPoints = signal<Record<'H1' | 'H3', number>>({ H1: 3, H3: 3 });
  readonly dragonSkillBonuses = computed(() => ({
    H1: computeDragonSkillBonuses(this.dragonSkills().H1),
    H3: computeDragonSkillBonuses(this.dragonSkills().H3),
  }));
  readonly totalDragonSkillPoints = computed(() => this.dragonSkillPoints().H1 + this.dragonSkillPoints().H3);
  // Great enterable Evil Tower with 4 progressively unlockable floors, locked seals & epic rewards
  readonly greatTowerTotal = 36;
  readonly greatTowerBossMaxHp = 680;
  readonly greatTowerAlive = signal<number>(36);
  readonly greatTowerBossHp = signal<number>(680);
  readonly greatTowerCleared = signal<boolean>(false);
  readonly towerFloorsUnlocked = signal<number>(1);
  readonly towerRewardsClaimed = signal<boolean[]>([false, false, false, false]);
  readonly towerRoomIndex = signal<number>(-1);
  readonly towerRoomName = signal<string>('');
  readonly towerRoomAlive = signal<number>(0);
  readonly towerRoomTotal = signal<number>(0);
  readonly towerRoomsCleared = signal<boolean[]>([false, false, false, false]);
  readonly nearTowerDoor = signal<{ label: string; targetRoom: number | 'exit'; locked?: boolean; remaining?: number } | null>(null);
  readonly towerFloorBySlot = signal<Record<'H1' | 'H2' | 'H3' | 'H4', number>>({
    H1: -1,
    H2: -1,
    H3: -1,
    H4: -1,
  });
  readonly nearTowerDoorBySlot = signal<
    Record<'H1' | 'H2' | 'H3' | 'H4', { label: string; targetRoom: number | 'exit'; locked?: boolean; remaining?: number } | null>
  >({
    H1: null,
    H2: null,
    H3: null,
    H4: null,
  });
  readonly playerInGreatTower = signal<Record<'H1' | 'H2' | 'H3' | 'H4', boolean>>({
    H1: false,
    H2: false,
    H3: false,
    H4: false,
  });
  // Galbatorix oath & 10-quest dragon-only campaign
  readonly galbatorixServing = signal(false);
  readonly galbatorixDeclined = signal(false);
  readonly galbatorixQuestIndex = signal(0);
  readonly galbatorixAllDone = signal(false);
  readonly dragonNearGalbatorix = signal<Record<'H1' | 'H3', boolean>>({ H1: false, H3: false });
  readonly galbatorixQuestDist = signal<Record<'H1' | 'H3', number>>({ H1: 0, H3: 0 });
  readonly galbatorixQuestDir = signal<Record<'H1' | 'H3', string>>({ H1: '', H3: '' });
  readonly dragonRiderSight = signal<Record<'H1' | 'H3', string>>({ H1: '', H3: '' });
  // Shruikan — Galbatorix's colossal black dragon guarding the castle
  readonly shruikanMaxHp = 900;
  readonly shruikanHp = signal(900);
  readonly shruikanAlive = signal(true);
  readonly shruikanNearby = signal(false);
  readonly shruikanHostile = signal(false);
  // Dynamic weather affecting visibility & dragon maneuverability
  readonly weather = signal<WeatherType>('clear');
  readonly autoWeather = signal<boolean>(true);
  readonly windDirection = signal<number>(0.65);
  readonly windSpeedKmh = signal<number>(12);
  readonly weatherPanelOpen = signal<boolean>(false);
  readonly currentWeather = computed<WeatherPreset>(() => WEATHER_PRESETS[this.weather()]);
  readonly playerSheltered = signal<Record<'H1' | 'H2' | 'H3' | 'H4', boolean>>({
    H1: false,
    H2: false,
    H3: false,
    H4: false,
  });
  // Interactive world map & dragon cave management (accessible to dragons & riders)
  readonly caveMapOpen = signal(false);
  readonly caveRecords = signal<DragonCaveMeta[]>(buildDefaultCaves());
  readonly caveOccupants = signal<Record<string, ('H1' | 'H2' | 'H3' | 'H4')[]>>({});
  readonly riderNearRelicCave = signal<Record<'H2' | 'H4', string | null>>({ H2: null, H4: null });
  readonly cavesExploredCount = computed(() => this.caveRecords().filter((c) => c.explored).length);
  readonly relicsCollectedCount = computed(() => this.caveRecords().filter((c) => c.relicFound).length);
  readonly playerPositions = signal<Record<'H1' | 'H2' | 'H3' | 'H4', { x: number; z: number }>>({
    H1: { x: -10, z: 14 },
    H2: { x: -16, z: 12 },
    H3: { x: 18, z: -18 },
    H4: { x: 22, z: -22 },
  });
  readonly activeGalbatorixQuest = computed<GalbatorixQuest | null>(() => {
    if (!this.galbatorixServing() || this.galbatorixAllDone()) return null;
    return GALBATORIX_QUESTS[this.galbatorixQuestIndex()] ?? null;
  });
  readonly soldierLoyalty = signal(72);
  readonly soldierOrder = signal<'Útok' | 'Obrana' | 'Přeskupit' | 'Tábor'>('Obrana');
  readonly carriedObject = signal<'none' | 'egg' | 'core'>('none');
  readonly scanPulseActive = signal(false);
  readonly altitude = signal(0);
  readonly lastDamageBanner = signal<string | null>(null);
  readonly activeSubtitle = signal<{ sender: string; text: string; ancientCode: boolean } | null>(null);

  // Flame tuning (adjustable live!)
  readonly flameRange = signal(17);
  readonly flameCone = signal(2.8);
  readonly flameDps = signal(95);
  readonly flameHeatRate = signal(26);

  // Mic-free comms & UI state
  readonly dockCollapsed = signal(false);
  readonly radialOpen = signal(false);
  readonly ancientWheelOpen = signal(false);
  readonly radialHoveredId = signal<string>('attack');
  readonly radialAncientMode = signal(false);
  readonly secretChannelUnlocked = signal(true);
  readonly activeChannel = signal<CommsChannel>('H1+H2');
  readonly voiceMutedChannels = signal<Record<CommsChannel, boolean>>({
    'H1+H2': true,
    'H3+H4': true,
    'Veřejný kód': true,
    'Tajný H1+H3': true,
  });

  readonly chatLog = signal<ChatEntry[]>([
    {
      id: 'init-1',
      sender: 'Vaelor (H1)',
      channel: 'H1+H2',
      text: 'Harpunová věž je před námi. Podrž A (nebo Mezerník) pro proud plamene.',
      ancientCode: false,
      timestamp: '00:01',
    },
    {
      id: 'init-2',
      sender: 'Mira (H2)',
      channel: 'Veřejný kód',
      text: 'Celá komunikace běží bez mikrofonu — otevři kruhové menu přes LB / Tab.',
      ancientCode: true,
      timestamp: '00:04',
    },
  ]);

  readonly pings = signal<WorldPing[]>([]);
  readonly roadmap = signal<RoadStep[]>(INITIAL_ROADMAP);

  // One-shot action triggers consumed by the 3D loop
  readonly pendingAction = signal<{ type: string; payload?: unknown; seq: number } | null>(null);
  private actionSeq = 0;

  constructor() {
    if (this.isBrowser) {
      this.loadPersisted();
    }
  }

  emitAction(type: string, payload?: unknown): void {
    this.actionSeq += 1;
    this.pendingAction.set({ type, payload, seq: this.actionSeq });
  }

  updateDragon(slot: 'H1' | 'H3', patch: Partial<DragonAppearance>): void {
    this.dragons.update((curr) => ({
      ...curr,
      [slot]: { ...curr[slot], ...patch },
    }));
    this.persist();
  }

  updateRider(slot: 'H2' | 'H4', patch: Partial<RiderAppearance>): void {
    this.riders.update((curr) => ({
      ...curr,
      [slot]: { ...curr[slot], ...patch },
    }));
    this.persist();
  }

  updateCave(id: string, patch: Partial<Pick<DragonCaveMeta, 'name' | 'status' | 'favorite' | 'notes'>>): void {
    this.caveRecords.update((list) =>
      list.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
    this.persist();
  }

  resetCaveRecords(): void {
    this.caveRecords.set(buildDefaultCaves());
    this.persist();
  }

  setWeather(next: WeatherType, manual = false): void {
    this.weather.set(next);
    if (manual) {
      this.autoWeather.set(false);
    }
    this.windSpeedKmh.set(WEATHER_PRESETS[next].baseWindKmh);
  }

  toggleAutoWeather(): void {
    this.autoWeather.update((v) => !v);
  }

  markCaveExplored(id: string, slot: 'H1' | 'H2' | 'H3' | 'H4'): boolean {
    let newlyExplored = false;
    this.caveRecords.update((list) =>
      list.map((c) => {
        if (c.id !== id) return c;
        const alreadyHasSlot = c.exploredBy.includes(slot);
        if (c.explored && alreadyHasSlot) return c;
        if (!c.explored) newlyExplored = true;
        return {
          ...c,
          explored: true,
          exploredBy: alreadyHasSlot ? c.exploredBy : [...c.exploredBy, slot],
        };
      })
    );
    if (newlyExplored) this.persist();
    return newlyExplored;
  }

  collectCaveRelic(id: string, slot: 'H1' | 'H2' | 'H3' | 'H4'): DragonCaveMeta | null {
    let found: DragonCaveMeta | null = null;
    this.caveRecords.update((list) =>
      list.map((c) => {
        if (c.id !== id || c.relicFound) return c;
        const next: DragonCaveMeta = {
          ...c,
          explored: true,
          exploredBy: c.exploredBy.includes(slot) ? c.exploredBy : [...c.exploredBy, slot],
          relicFound: true,
          status: c.status === 'free' ? 'claimed' : c.status,
        };
        found = next;
        return next;
      })
    );
    if (found) {
      this.soldierLoyalty.update((v) => Math.min(100, v + 8));
      this.persist();
    }
    return found;
  }

  consumeCaveSupply(id: string): boolean {
    let used = false;
    this.caveRecords.update((list) =>
      list.map((c) => {
        if (c.id !== id || c.suppliesCount <= 0) return c;
        used = true;
        return { ...c, suppliesCount: c.suppliesCount - 1 };
      })
    );
    if (used) this.persist();
    return used;
  }

  addCustomCave(name: string, x: number, z: number, notes = ''): DragonCaveMeta {
    const cleanX = Math.max(-960, Math.min(960, Math.round(x)));
    const cleanZ = Math.max(-960, Math.min(960, Math.round(z)));
    const region = this.inferRegion(cleanX, cleanZ);
    const id = `cave-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanName = name.trim() || `Nová jeskyně (${region})`;
    const record: DragonCaveMeta = {
      id,
      defaultName: cleanName,
      name: cleanName,
      x: cleanX,
      z: cleanZ,
      isPrimary: false,
      region,
      status: 'free',
      favorite: false,
      notes: notes.trim(),
      isCustom: true,
      explored: false,
      exploredBy: [],
      relicFound: false,
      relicName: 'Neznámá relikvie úkrytu',
      suppliesCount: 3,
    };
    this.caveRecords.update((list) => [...list, record]);
    this.persist();
    return record;
  }

  removeCustomCave(id: string): void {
    this.caveRecords.update((list) => list.filter((c) => !(c.id === id && c.isCustom)));
    this.persist();
  }

  private inferRegion(x: number, z: number): string {
    if (Math.hypot(x, z) < 160) return 'Středové údolí';
    const ns = z < -120 ? 'Severní' : z > 120 ? 'Jižní' : '';
    const ew = x > 120 ? 'východní' : x < -120 ? 'západní' : '';
    if (ns && ew) return `${ns}${ew} kraj`;
    if (ns) return `${ns} kraj`;
    return `${ew ? ew.charAt(0).toUpperCase() + ew.slice(1) : 'Daleký'} kraj`;
  }

  toggleVoiceMute(channel: CommsChannel): void {
    this.voiceMutedChannels.update((curr) => ({
      ...curr,
      [channel]: !curr[channel],
    }));
  }

  pushMessage(sender: string, channel: CommsChannel, text: string, ancientCode = false): void {
    const now = new Date();
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const entry: ChatEntry = {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender,
      channel,
      text,
      ancientCode,
      timestamp: `${mm}:${ss}`,
    };
    this.chatLog.update((list) => [...list.slice(-19), entry]);
    this.activeSubtitle.set({ sender, text, ancientCode });
  }

  sendQuickRadial(optionId: string, useAncientCode = false): void {
    const opt = RADIAL_MESSAGES.find((m) => m.id === optionId);
    if (!opt) return;
    const sender = this.activeRole() === 'dragon'
      ? `${this.currentDragon().name} (${this.activeDragonSlot()})`
      : `${this.currentRider().name} (${this.activeRiderSlot()})`;
    const channel: CommsChannel = opt.channel === 'Tajný H1+H3' && !this.secretChannelUnlocked()
      ? 'H1+H2'
      : opt.channel;
    const text = useAncientCode ? opt.ancientCodeText : opt.label;
    this.pushMessage(sender, channel, text, useAncientCode || channel === 'Veřejný kód');
    this.emitAction('ping', { label: opt.shortLabel, color: opt.color, tone: opt.voiceTone });
  }

  addPing(ping: Omit<WorldPing, 'id' | 'ttl'>): void {
    const id = `p-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    this.pings.update((list) => [...list.slice(-3), { ...ping, id, ttl: 12 }]);
  }

  toggleRoadmapStep(id: string): void {
    this.roadmap.update((steps) =>
      steps.map((s) => (s.id === id ? { ...s, done: !s.done } : s))
    );
    this.persist();
  }

  setPlayerCount(count: 1 | 2 | 3 | 4): void {
    this.playerCount.set(count);
    this.persist();
  }

  startGame(): void {
    this.inMainMenu.set(false);
    this.activeView.set('arena');
  }

  openMainMenu(): void {
    this.radialOpen.set(false);
    this.ancientWheelOpen.set(false);
    this.inMainMenu.set(true);
    this.activeView.set('arena');
  }

  resetArena(): void {
    this.towerHp.set(this.towerMaxHp);
    this.watchtowersAlive.set(3);
    this.towersStunnedTimer.set(0);
    this.riderRolling.set({ H2: false, H4: false });
    this.riderRollCooldown.set({ H2: 0, H4: 0 });
    this.riderRoarCooldown.set({ H2: 0, H4: 0 });
    this.riderDropConfirm.set(null);
    this.resetCombatGearKeepRelics();
    this.greatTowerAlive.set(this.greatTowerTotal);
    this.greatTowerBossHp.set(this.greatTowerBossMaxHp);
    this.greatTowerCleared.set(false);
    this.towerFloorsUnlocked.set(1);
    this.towerRewardsClaimed.set([false, false, false, false]);
    this.towerRoomIndex.set(-1);
    this.towerRoomName.set('');
    this.towerRoomAlive.set(0);
    this.towerRoomTotal.set(0);
    this.towerRoomsCleared.set([false, false, false, false]);
    this.nearTowerDoor.set(null);
    this.towerFloorBySlot.set({ H1: -1, H2: -1, H3: -1, H4: -1 });
    this.nearTowerDoorBySlot.set({ H1: null, H2: null, H3: null, H4: null });
    this.playerInGreatTower.set({ H1: false, H2: false, H3: false, H4: false });
    this.dragonHp.set(100);
    this.riderHp.set(100);
    this.playerHp.set({ H1: 100, H2: 100, H3: 100, H4: 100 });
    this.playerAlive.set({ H1: true, H2: true, H3: true, H4: true });
    this.playerInCamp.set({ H1: false, H2: false, H3: false, H4: false });
    this.playerResting.set({ H1: false, H2: false, H3: false, H4: false });
    this.riderHiddenInRock.set({ H2: false, H4: false });
    this.killCount.set(0);
    this.caveBreedProgress.set(0);
    this.caveEggsCount.set(0);
    this.caveHatchlingsCount.set(0);
    this.dragonsTogetherInCave.set(false);
    this.galbatorixServing.set(false);
    this.galbatorixDeclined.set(false);
    this.galbatorixQuestIndex.set(0);
    this.galbatorixAllDone.set(false);
    this.dragonNearGalbatorix.set({ H1: false, H3: false });
    this.galbatorixQuestDist.set({ H1: 0, H3: 0 });
    this.galbatorixQuestDir.set({ H1: '', H3: '' });
    this.dragonRiderSight.set({ H1: '', H3: '' });
    this.shruikanHp.set(this.shruikanMaxHp);
    this.shruikanAlive.set(true);
    this.shruikanNearby.set(false);
    this.shruikanHostile.set(false);
    this.playerHeat.set({ H1: 0, H3: 0 });
    this.playerBreathing.set({ H1: false, H3: false });
    this.heatLevel.set(0);
    this.soldierLoyalty.set(72);
    this.soldierOrder.set('Obrana');
    this.carriedObject.set('none');
    this.emitAction('reset');
  }

  // --- 8-Slot Rider Inventory Management ---

  selectInventorySlot(slot: 'H2' | 'H4', index: number): void {
    const safe = ((index % INVENTORY_SLOT_COUNT) + INVENTORY_SLOT_COUNT) % INVENTORY_SLOT_COUNT;
    this.riderSelectedSlot.update((curr) => ({ ...curr, [slot]: safe }));
    this.riderDropConfirm.set(null);
  }

  cycleInventorySlot(slot: 'H2' | 'H4', delta: number): void {
    const curr = this.riderSelectedSlot()[slot];
    this.selectInventorySlot(slot, curr + delta);
  }

  addItemToRider(
    slot: 'H2' | 'H4',
    itemId: InventoryItemId,
    amount = 1
  ): { added: number; slotIndex: number; full: boolean } {
    const def = INVENTORY_ITEMS[itemId];
    let added = 0;
    let slotIndex = -1;
    let full = false;

    this.riderInventories.update((all) => {
      const nextList = all[slot].map((s) => ({ ...s }));
      let remaining = amount;

      // First stack onto matching existing slots
      for (let i = 0; i < nextList.length && remaining > 0; i++) {
        const s = nextList[i];
        if (s.itemId === itemId && s.count < def.maxStack) {
          const take = Math.min(remaining, def.maxStack - s.count);
          s.count += take;
          remaining -= take;
          added += take;
          if (slotIndex === -1) slotIndex = i;
        }
      }

      // Then fill empty slots
      for (let i = 0; i < nextList.length && remaining > 0; i++) {
        const s = nextList[i];
        if (!s.itemId || s.count <= 0) {
          const take = Math.min(remaining, def.maxStack);
          s.itemId = itemId;
          s.count = take;
          s.cooldownLeft = 0;
          remaining -= take;
          added += take;
          if (slotIndex === -1) slotIndex = i;
        }
      }

      if (remaining > 0 && added === 0) full = true;
      return { ...all, [slot]: nextList };
    });

    if (added > 0) this.persist();
    return { added, slotIndex, full };
  }

  consumeRiderSlot(slot: 'H2' | 'H4', index: number): InventoryItemId | null {
    const inv = this.riderInventories()[slot];
    const target = inv[index];
    if (!target || !target.itemId || target.count <= 0 || target.cooldownLeft > 0) return null;
    const itemId = target.itemId;
    const def = INVENTORY_ITEMS[itemId];

    this.riderInventories.update((all) => {
      const nextList = all[slot].map((s) => ({ ...s }));
      const s = nextList[index];
      if (!s || !s.itemId) return all;
      s.cooldownLeft = def.cooldownSec;
      if (def.category === 'combat') {
        s.count -= 1;
        if (s.count <= 0) {
          nextList[index] = createEmptySlot();
        }
      }
      return { ...all, [slot]: nextList };
    });
    this.riderDropConfirm.set(null);
    this.persist();
    return itemId;
  }

  dropRiderSlot(slot: 'H2' | 'H4', index: number, force = false): 'dropped' | 'confirm' | 'empty' {
    const target = this.riderInventories()[slot][index];
    if (!target || !target.itemId || target.count <= 0) return 'empty';
    const def = INVENTORY_ITEMS[target.itemId];
    if (def.category === 'relic' && !force) {
      const curConfirm = this.riderDropConfirm();
      if (!curConfirm || curConfirm.slot !== slot || curConfirm.index !== index) {
        this.riderDropConfirm.set({ slot, index });
        return 'confirm';
      }
    }
    this.riderInventories.update((all) => {
      const nextList = all[slot].map((s) => ({ ...s }));
      nextList[index] = createEmptySlot();
      return { ...all, [slot]: nextList };
    });
    this.riderDropConfirm.set(null);
    this.persist();
    return 'dropped';
  }

  forgeRelicRecipe(
    slot: 'H2' | 'H4',
    recipeId: string
  ): { ok: boolean; reason?: string; resultId?: InventoryItemId; slotIndex?: number } {
    const recipe = RELIC_FORGE_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { ok: false, reason: 'Neznámý recept.' };
    const [ingA, ingB] = recipe.ingredients;
    const list = this.riderInventories()[slot];
    if (list.some((s) => s.itemId === recipe.resultId && s.count > 0)) {
      return { ok: false, reason: 'Tento kovaný talisman už máš.' };
    }
    const idxA = list.findIndex((s) => s.itemId === ingA && s.count > 0);
    const idxB = list.findIndex((s, i) => s.itemId === ingB && s.count > 0 && i !== idxA);
    if (idxA < 0 || idxB < 0) {
      return { ok: false, reason: 'Chybí potřebná relikvie z dračí jeskyně.' };
    }
    const placedIdx = idxA;
    this.riderInventories.update((all) => {
      const nextList = all[slot].map((s) => ({ ...s }));
      nextList[idxA] = { itemId: recipe.resultId, count: 1, cooldownLeft: 0 };
      nextList[idxB] = createEmptySlot();
      return { ...all, [slot]: nextList };
    });
    this.riderSelectedSlot.update((curr) => ({ ...curr, [slot]: placedIdx }));
    this.riderDropConfirm.set(null);
    this.persist();
    return { ok: true, resultId: recipe.resultId, slotIndex: placedIdx };
  }

  tickInventoryCooldowns(dt: number): void {
    const all = this.riderInventories();
    let changed = false;
    const updateOne = (list: InventorySlot[]): InventorySlot[] =>
      list.map((s) => {
        if (s.cooldownLeft <= 0) return s;
        changed = true;
        return { ...s, cooldownLeft: Math.max(0, s.cooldownLeft - dt) };
      });
    const nextH2 = updateOne(all.H2);
    const nextH4 = updateOne(all.H4);
    if (changed) {
      this.riderInventories.set({ H2: nextH2, H4: nextH4 });
    }
  }

  private resetCombatGearKeepRelics(): void {
    const rebuild = (list: InventorySlot[]): InventorySlot[] => {
      const keptRelics = list
        .filter((s) => s.itemId && INVENTORY_ITEMS[s.itemId].category === 'relic' && s.count > 0)
        .map((s) => ({ itemId: s.itemId, count: 1, cooldownLeft: 0 }));
      const next = createStarterInventory();
      for (const rel of keptRelics) {
        if (next.some((s) => s.itemId === rel.itemId)) continue;
        const emptyIdx = next.findIndex((s) => !s.itemId);
        if (emptyIdx >= 0) next[emptyIdx] = rel;
      }
      return next;
    };
    const curr = this.riderInventories();
    this.riderInventories.set({ H2: rebuild(curr.H2), H4: rebuild(curr.H4) });
    this.persist();
  }

  upgradeDragonSkill(slot: 'H1' | 'H3', branchId: DragonSkillBranchId): { ok: boolean; message: string } {
    const levels = this.dragonSkills()[slot];
    const currentLevel = levels[branchId];
    const branch = DRAGON_SKILL_BRANCHES.find((b) => b.id === branchId);
    if (!branch) return { ok: false, message: 'Neznámá větev dovedností.' };
    if (currentLevel >= 3) return { ok: false, message: `${branch.name} je už na maximálním stupni.` };
    const nextTier = branch.tiers[currentLevel];
    const available = this.dragonSkillPoints()[slot];
    if (available < nextTier.cost) {
      return { ok: false, message: 'Nedostatek bodů dovedností.' };
    }
    this.dragonSkillPoints.update((pts) => ({ ...pts, [slot]: pts[slot] - nextTier.cost }));
    this.dragonSkills.update((all) => ({
      ...all,
      [slot]: { ...all[slot], [branchId]: currentLevel + 1 },
    }));
    this.persist();
    return { ok: true, message: `${slot} odemkl ${branch.name} ${nextTier.tier}: ${nextTier.title}!` };
  }

  grantDragonSkillPoints(amount: number, target: 'H1' | 'H3' | 'both' = 'both'): void {
    const delta = Math.max(0, Math.floor(amount));
    if (delta <= 0) return;
    this.dragonSkillPoints.update((pts) => ({
      H1: target === 'H3' ? pts.H1 : pts.H1 + delta,
      H3: target === 'H1' ? pts.H3 : pts.H3 + delta,
    }));
    this.persist();
  }

  resetDragonSkills(slot: 'H1' | 'H3'): void {
    const levels = this.dragonSkills()[slot];
    const spent = levels.plasma + levels.armor + levels.flight;
    if (spent <= 0) return;
    this.dragonSkills.update((all) => ({
      ...all,
      [slot]: createDefaultDragonSkillLevels(),
    }));
    this.dragonSkillPoints.update((pts) => ({
      ...pts,
      [slot]: pts[slot] + spent,
    }));
    this.persist();
  }

  private persist(): void {
    if (!this.isBrowser) return;
    try {
      const payload = {
        dragons: this.dragons(),
        riders: this.riders(),
        gamepadPlatform: this.gamepadPlatform(),
        playerCount: this.playerCount(),
        roadmapDone: this.roadmap().filter((r) => r.done).map((r) => r.id),
        caves: this.caveRecords().map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          favorite: c.favorite,
          notes: c.notes,
          x: c.x,
          z: c.z,
          region: c.region,
          isCustom: c.isCustom === true,
          explored: c.explored,
          exploredBy: c.exploredBy,
          relicFound: c.relicFound,
          relicName: c.relicName,
          suppliesCount: c.suppliesCount,
        })),
        inventories: {
          H2: this.riderInventories().H2.map((s) => ({ itemId: s.itemId, count: s.count })),
          H4: this.riderInventories().H4.map((s) => ({ itemId: s.itemId, count: s.count })),
        },
        dragonSkills: this.dragonSkills(),
        dragonSkillPoints: this.dragonSkillPoints(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore storage errors */
    }
  }

  private loadPersisted(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        dragons?: Record<'H1' | 'H3', DragonAppearance>;
        riders?: Record<'H2' | 'H4', RiderAppearance>;
        gamepadPlatform?: GamepadPlatform;
        playerCount?: number;
        roadmapDone?: string[];
        caves?: {
          id: string;
          name?: string;
          status?: CaveStatus;
          favorite?: boolean;
          notes?: string;
          x?: number;
          z?: number;
          region?: string;
          isCustom?: boolean;
          explored?: boolean;
          exploredBy?: ('H1' | 'H2' | 'H3' | 'H4')[];
          relicFound?: boolean;
          relicName?: string;
          suppliesCount?: number;
        }[];
        inventories?: {
          H2?: { itemId?: unknown; count?: unknown }[];
          H4?: { itemId?: unknown; count?: unknown }[];
        };
        dragonSkills?: Record<'H1' | 'H3', Partial<DragonSkillLevels>>;
        dragonSkillPoints?: Partial<Record<'H1' | 'H3', unknown>>;
      };
      if (parsed.dragons?.H1 && parsed.dragons?.H3) {
        this.dragons.set(parsed.dragons);
      }
      if (parsed.riders?.H2 && parsed.riders?.H4) {
        this.riders.set(parsed.riders);
      }
      if (parsed.gamepadPlatform === 'xbox' || parsed.gamepadPlatform === 'ps') {
        this.gamepadPlatform.set(parsed.gamepadPlatform);
      }
      if (parsed.playerCount === 1 || parsed.playerCount === 2 || parsed.playerCount === 3 || parsed.playerCount === 4) {
        this.playerCount.set(parsed.playerCount);
      }
      if (Array.isArray(parsed.roadmapDone)) {
        const doneSet = new Set(parsed.roadmapDone);
        this.roadmap.update((steps) => steps.map((s) => ({ ...s, done: doneSet.has(s.id) })));
      }
      if (Array.isArray(parsed.caves)) {
        const byId = new Map(parsed.caves.map((c) => [c.id, c]));
        this.caveRecords.update((defaults) => {
          const merged = defaults.map((def) => {
            const saved = byId.get(def.id);
            if (!saved) return def;
            const validStatus: CaveStatus =
              saved.status === 'claimed' || saved.status === 'sanctuary' || saved.status === 'free'
                ? saved.status
                : def.status;
            const validBy = Array.isArray(saved.exploredBy)
              ? saved.exploredBy.filter((s): s is 'H1' | 'H2' | 'H3' | 'H4' =>
                  s === 'H1' || s === 'H2' || s === 'H3' || s === 'H4'
                )
              : def.exploredBy;
            return {
              ...def,
              name: typeof saved.name === 'string' && saved.name.trim() ? saved.name.trim() : def.name,
              status: validStatus,
              favorite: typeof saved.favorite === 'boolean' ? saved.favorite : def.favorite,
              notes: typeof saved.notes === 'string' ? saved.notes : def.notes,
              explored: typeof saved.explored === 'boolean' ? saved.explored : def.explored,
              exploredBy: validBy,
              relicFound: typeof saved.relicFound === 'boolean' ? saved.relicFound : def.relicFound,
              relicName: typeof saved.relicName === 'string' && saved.relicName.trim() ? saved.relicName : def.relicName,
              suppliesCount: typeof saved.suppliesCount === 'number' ? Math.max(0, Math.min(9, saved.suppliesCount)) : def.suppliesCount,
            };
          });
          const extras: DragonCaveMeta[] = parsed.caves!
            .filter((c) => c.isCustom && typeof c.x === 'number' && typeof c.z === 'number')
            .map((c) => ({
              id: c.id,
              defaultName: c.name?.trim() || 'Vlastní jeskyně',
              name: c.name?.trim() || 'Vlastní jeskyně',
              x: c.x!,
              z: c.z!,
              isPrimary: false,
              region: c.region || this.inferRegion(c.x!, c.z!),
              status: c.status === 'claimed' || c.status === 'sanctuary' ? c.status : 'free',
              favorite: Boolean(c.favorite),
              notes: typeof c.notes === 'string' ? c.notes : '',
              isCustom: true,
              explored: Boolean(c.explored),
              exploredBy: Array.isArray(c.exploredBy)
                ? c.exploredBy.filter((s): s is 'H1' | 'H2' | 'H3' | 'H4' =>
                    s === 'H1' || s === 'H2' || s === 'H3' || s === 'H4'
                  )
                : [],
              relicFound: Boolean(c.relicFound),
              relicName: typeof c.relicName === 'string' && c.relicName.trim() ? c.relicName : 'Neznámá relikvie úkrytu',
              suppliesCount: typeof c.suppliesCount === 'number' ? Math.max(0, Math.min(9, c.suppliesCount)) : 3,
            }));
          return [...merged, ...extras];
        });
      }
      if (parsed.inventories?.H2 && parsed.inventories?.H4) {
        const sanitize = (rawList: { itemId?: unknown; count?: unknown }[]): InventorySlot[] => {
          const out: InventorySlot[] = [];
          for (let i = 0; i < INVENTORY_SLOT_COUNT; i++) {
            const r = rawList[i];
            if (r && isValidInventoryItemId(r.itemId) && typeof r.count === 'number' && r.count > 0) {
              const def = INVENTORY_ITEMS[r.itemId];
              out.push({
                itemId: r.itemId,
                count: Math.min(def.maxStack, Math.max(1, Math.floor(r.count))),
                cooldownLeft: 0,
              });
            } else {
              out.push(createEmptySlot());
            }
          }
          return out;
        };
        this.riderInventories.set({
          H2: sanitize(parsed.inventories.H2),
          H4: sanitize(parsed.inventories.H4),
        });
      }
      if (parsed.dragonSkills) {
        const sanitizeLevels = (raw?: Partial<DragonSkillLevels>): DragonSkillLevels => ({
          plasma: typeof raw?.plasma === 'number' ? Math.max(0, Math.min(3, Math.floor(raw.plasma))) : 0,
          armor: typeof raw?.armor === 'number' ? Math.max(0, Math.min(3, Math.floor(raw.armor))) : 0,
          flight: typeof raw?.flight === 'number' ? Math.max(0, Math.min(3, Math.floor(raw.flight))) : 0,
        });
        this.dragonSkills.set({
          H1: sanitizeLevels(parsed.dragonSkills.H1),
          H3: sanitizeLevels(parsed.dragonSkills.H3),
        });
      }
      if (parsed.dragonSkillPoints) {
        const sanitizePts = (raw: unknown, fallback: number): number =>
          typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(99, Math.floor(raw))) : fallback;
        this.dragonSkillPoints.set({
          H1: sanitizePts(parsed.dragonSkillPoints.H1, 3),
          H3: sanitizePts(parsed.dragonSkillPoints.H3, 3),
        });
      }
    } catch {
      /* ignore invalid cache */
    }
  }
}
