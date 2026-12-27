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

const STORAGE_KEY = 'ctyri-hlasy-state-v1';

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
  readonly playerMounted = signal<Record<'H2' | 'H4', boolean>>({ H2: false, H4: false });
  readonly riderDistToDragon = signal<Record<'H2' | 'H4', number>>({ H2: 7, H4: 11 });
  readonly dragonGrounded = signal<Record<'H1' | 'H3', boolean>>({ H1: true, H3: false });
  readonly playerControls = signal<Record<'H1' | 'H2' | 'H3' | 'H4', string>>({
    H1: 'WASD · Mezerník · R · C/V',
    H2: 'Šipky · Enter · RShift',
    H3: 'IJKL · U · O · N/M',
    H4: 'Numpad 8456 · Num0',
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
    this.heatLevel.set(0);
    this.soldierLoyalty.set(72);
    this.soldierOrder.set('Obrana');
    this.carriedObject.set('none');
    this.emitAction('reset');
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
    } catch {
      /* ignore invalid cache */
    }
  }
}
