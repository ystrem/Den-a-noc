import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GALBATORIX_QUESTS, GameState } from '../services/game-state';
import { AudioSynth } from '../services/audio-synth';
import { CaveMap } from './cave-map';
import {
  CAVE_ELEVATION,
  DragonRig,
  EXTRA_CAVE_COORDS,
  RiderRig,
  applyDragonAppearance,
  applyRiderAppearance,
  buildBrokenColonnade,
  buildCitadelTower,
  buildDragonRig,
  buildFallenMech,
  buildForgeBridge,
  buildGalbatorixCastle,
  buildGalbatorixFigure,
  buildGreatCaveMountain,
  buildMiniDragonMesh,
  buildObeliskPortal,
  buildRiderRig,
  buildRiderShelterRock,
  buildRuinAqueduct,
  buildRuinedKeep,
  buildShruikanRig,
  buildSoldierMesh,
  buildStoneArch,
  buildStoneCircle,
  buildSunkenCathedral,
  buildWarCamp,
  buildWatchtower,
  buildWildWatchBeacon,
  createAshGroundTextures,
  createContactShadowTexture,
  createLavaTexture,
  createSkyDomeTexture,
  groundHeightAt,
} from '../three/scene-builders';

type SlotId = 'H1' | 'H2' | 'H3' | 'H4';

type DamageSource = 'H1' | 'H2' | 'H3' | 'H4' | 'tower' | 'watchtower' | 'soldier' | 'shruikan';

interface Projectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  ttl: number;
  friendly: boolean;
  owner: DamageSource;
  damage: number;
}

interface EmberParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
}

interface ActiveBeacon {
  group: THREE.Group;
  ttl: number;
  maxTtl: number;
}

interface SoldierActor {
  group: THREE.Group;
  banner: THREE.Mesh;
  baseAngle: number;
  fleeTimer: number;
  pos: THREE.Vector3;
  alive: boolean;
  hp: number;
  maxHp: number;
  isElite: boolean;
  isCampGuard: boolean;
  fireCooldown: number;
  patrolX: number;
  patrolZ: number;
  patrolRadius: number;
  homeX: number;
  homeZ: number;
}

interface WatchtowerActor {
  group: THREE.Group;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  fireCooldown: number;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  turretHead: THREE.Group;
}

interface HatchlingActor {
  mesh: THREE.Group;
  phase: number;
  speed: number;
  radius: number;
  heightOffset: number;
}

interface CaveEggActor {
  mesh: THREE.Mesh;
  hatchTimer: number;
  hatched: boolean;
  scaleColor: string;
  plasmaColor: string;
}

interface DragonActor {
  slot: 'H1' | 'H3';
  rig: DragonRig;
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  yaw: number;
  spawnYaw: number;
  alt: number;
  targetAlt: number;
  isFlying: boolean;
  isBreathing: boolean;
  heat: number;
  clawTimer: number;
  roarTimer: number;
  flameOuter: THREE.Mesh;
  flameInner: THREE.Mesh;
  flameShockRing: THREE.Mesh;
  shockTimer: number;
  breathShake: number;
  camYaw: number;
  camPitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
}

interface RiderActor {
  slot: 'H2' | 'H4';
  rig: RiderRig;
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  yaw: number;
  spawnYaw: number;
  isMounted: boolean;
  mountSlot: 'H1' | 'H3';
  shieldTimer: number;
  strikeTimer: number;
  strikeCooldown: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  camYaw: number;
  camPitch: number;
}

interface PaneRect {
  slot: SlotId;
  x: number;
  y: number;
  w: number;
  h: number;
  cssLeft: number;
  cssTop: number;
  cssW: number;
  cssH: number;
}

interface DragonAiState {
  waypointIdx: number;
  restTimer: number;
  flameTimer: number;
  fireCooldown: number;
  roarCooldown: number;
}

interface RiderAiState {
  mountCooldown: number;
  rideTimer: number;
  strikeCooldown: number;
  shieldCooldown: number;
  wanderAngle: number;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

@Component({
  selector: 'app-arena-3d',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, CaveMap],
  host: {
    '(window:keydown)': 'onKeyDown($event)',
    '(window:keyup)': 'onKeyUp($event)',
    '(window:resize)': 'onResize()',
  },
  template: `
    <div class="relative w-full h-[calc(100vh-57px)] min-h-[560px] overflow-hidden bg-[#121115] select-none">
      <!-- Single shared WebGL mount rendered with split-screen scissor viewports -->
      <div
        #mountRef
        class="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
        (pointerdown)="onPointerDown($event)"
        (pointermove)="onPointerMove($event)"
        (pointerup)="onPointerUp()"
        (pointerleave)="onPointerUp()"
        (contextmenu)="$event.preventDefault()"
      ></div>

      <!-- Minimal WebGL fallback -->
      @if (webglError()) {
        <div class="absolute inset-0 flex items-center justify-center bg-[#141318] p-6 text-center z-20">
          <div class="max-w-md border border-[#e8e5df]/15 bg-[#1b1e25] p-6 rounded-xl">
            <p class="font-display text-lg text-[#ece9e3]">3D svět nelze spustit</p>
            <p class="text-sm text-[#a8a49c] mt-2">{{ webglError() }}</p>
          </div>
        </div>
      }

      <!-- Split-screen crisp divider lines & per-player corner HUD badges -->
      @if (!state.inMainMenu()) {
        <div class="absolute inset-0 pointer-events-none z-10">
          @if (state.playerCount() === 2) {
            <div class="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#0a0b0e]"></div>
            <div class="absolute top-0 bottom-0 left-1/2 w-px bg-[#e8e5df]/20"></div>
          }
          @if (state.playerCount() === 3) {
            <div class="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#0a0b0e]"></div>
            <div class="absolute left-0 right-0 top-1/2 h-px bg-[#e8e5df]/20"></div>
            <div class="absolute top-0 h-1/2 left-1/2 w-[2px] -translate-x-1/2 bg-[#0a0b0e]"></div>
            <div class="absolute top-0 h-1/2 left-1/2 w-px bg-[#e8e5df]/20"></div>
          }
          @if (state.playerCount() === 4) {
            <div class="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#0a0b0e]"></div>
            <div class="absolute left-0 right-0 top-1/2 h-px bg-[#e8e5df]/20"></div>
            <div class="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#0a0b0e]"></div>
            <div class="absolute top-0 bottom-0 left-1/2 w-px bg-[#e8e5df]/20"></div>
          }

          <!-- Per-player corner HUD cards & individual bottom action bars -->
          @for (pane of uiPanes(); track pane.slot) {
            @if ((pane.slot === 'H1' || pane.slot === 'H3') && state.playerBreathing()[pane.slot]) {
              <div
                class="absolute pointer-events-none transition-opacity duration-150"
                [style.left.%]="pane.cssLeft"
                [style.top.%]="pane.cssTop"
                [style.width.%]="pane.cssW"
                [style.height.%]="pane.cssH"
                [style.boxShadow]="'inset 0 0 64px ' + state.dragons()[pane.slot].plasmaColor + '55'"
              ></div>
            }
            <div
              class="absolute p-2.5"
              [style.left.%]="pane.cssLeft"
              [style.top.%]="pane.cssTop"
            >
              <div
                class="bg-[#0d0f13]/88 border rounded-lg px-2.5 py-1.5 text-[11px] min-w-[165px] transition-colors duration-150"
                [style.borderColor]="(pane.slot === 'H1' || pane.slot === 'H3') && state.playerBreathing()[pane.slot] ? state.dragons()[pane.slot].plasmaColor : 'rgba(232,229,223,0.14)'"
              >
                <div class="flex items-baseline justify-between gap-2">
                  <span class="font-display font-semibold text-[#ece9e3] whitespace-nowrap">{{ getSlotName(pane.slot) }}</span>
                  <span class="font-mono-tech text-[10px]" [style.color]="getSlotAccent(pane.slot)">{{ pane.slot }}</span>
                </div>
                <div class="flex items-center justify-between gap-2 text-[10px] text-[#a8a49c] mt-0.5 tabular-nums">
                  <span>{{ getSlotGenderLabel(pane.slot) }}</span>
                  @if (!state.playerAlive()[pane.slot]) {
                    <span class="font-mono-tech font-semibold text-[#dc4538]">PADL</span>
                  } @else if ((pane.slot === 'H2' || pane.slot === 'H4') && state.riderHiddenInRock()[pane.slot]) {
                    <span class="font-mono-tech font-semibold text-[#5ee0b0]">Skryt ve skále · +HP</span>
                  } @else if (state.playerResting()[pane.slot]) {
                    <span class="font-mono-tech font-semibold text-[#6cc495]">Odpočívá</span>
                  } @else if (state.playerInCamp()[pane.slot]) {
                    <span class="font-mono-tech text-[#e6b86a]">V táboře</span>
                  } @else if (pane.slot === 'H1' || pane.slot === 'H3') {
                    <span>{{ state.playerAltitudes()[pane.slot].toFixed(0) }} m</span>
                  } @else {
                    <span>{{ getRiderDistText(pane.slot) }}</span>
                  }
                </div>
                <div class="mt-1 flex items-center gap-1.5">
                  <div class="h-1 flex-1 rounded-full bg-[#242832] overflow-hidden">
                    <div
                      class="h-full transition-all duration-150"
                      [style.width.%]="state.playerHp()[pane.slot]"
                      [style.background]="state.playerAlive()[pane.slot] ? getSlotAccent(pane.slot) : '#6b2522'"
                    ></div>
                  </div>
                  <span class="font-mono-tech text-[9px] text-[#cfc9be] tabular-nums w-6 text-right">{{ MathRound(state.playerHp()[pane.slot]) }}</span>
                </div>
                <div class="text-[9px] text-[#7c7870] mt-0.5 font-mono-tech whitespace-nowrap">
                  {{ state.playerControls()[pane.slot] }}
                </div>
                @if (pane.slot === 'H1' || pane.slot === 'H3') {
                  <div class="mt-1 flex items-center gap-1.5">
                    <mat-icon
                      class="!text-[11px] !w-[11px] !h-[11px] shrink-0"
                      [style.color]="state.playerHeat()[pane.slot] >= 80 ? '#ff4a3a' : state.dragons()[pane.slot].plasmaColor"
                    >local_fire_department</mat-icon>
                    <div class="h-1 flex-1 rounded-full bg-[#242832] overflow-hidden">
                      <div
                        class="h-full transition-all duration-100"
                        [style.width.%]="state.playerHeat()[pane.slot]"
                        [style.background]="state.playerHeat()[pane.slot] >= 80 ? '#ff4a3a' : state.dragons()[pane.slot].plasmaColor"
                      ></div>
                    </div>
                    <span class="font-mono-tech text-[9px] text-[#a8a49c] tabular-nums w-6 text-right">{{ MathRound(state.playerHeat()[pane.slot]) }}%</span>
                  </div>
                  @if (state.dragonRiderSight()[pane.slot]) {
                    <div class="mt-1 pt-1 border-t border-[#e8e5df]/10 flex items-center gap-1 text-[9px] font-mono-tech text-[#8ad1e8] whitespace-nowrap">
                      <mat-icon class="!text-[11px] !w-[11px] !h-[11px]">visibility</mat-icon>
                      <span>{{ state.dragonRiderSight()[pane.slot] }}</span>
                    </div>
                  }
                }
              </div>

              <!-- Dragon-ONLY Galbatorix oath & 10-quest tracker (riders never see this!) -->
              @if (pane.slot === 'H1' || pane.slot === 'H3') {
                @let q = state.activeGalbatorixQuest();
                @if (q) {
                  <div class="mt-1.5 bg-[#160b0e]/92 border border-[#ff3d47]/45 rounded-lg px-2.5 py-1.5 text-[10px] max-w-[230px]">
                    <div class="flex items-center justify-between gap-2 text-[#ff7076] font-mono-tech font-semibold">
                      <span class="flex items-center gap-1">
                        <mat-icon class="!text-[12px] !w-[12px] !h-[12px]">auto_awesome</mat-icon>
                        Úkol {{ q.index }}/10
                      </span>
                      <span class="tabular-nums text-[#f0b65e] whitespace-nowrap">{{ state.galbatorixQuestDir()[pane.slot] }} {{ state.galbatorixQuestDist()[pane.slot] }} m</span>
                    </div>
                    <div class="font-display text-[11px] font-semibold text-[#f3eee5] mt-0.5">{{ q.title }}</div>
                    <div class="text-[9px] text-[#c2b8ae] leading-snug mt-0.5">{{ q.desc }}</div>
                  </div>
                } @else if (state.galbatorixAllDone()) {
                  <div class="mt-1.5 bg-[#1c160b]/92 border border-[#e5b34f]/55 rounded-lg px-2.5 py-1 text-[10px] text-[#f0c766] font-mono-tech flex items-center gap-1">
                    <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">military_tech</mat-icon>
                    Galbatorix · 10/10 splněno
                  </div>
                } @else if (state.dragonNearGalbatorix()[pane.slot] && !state.galbatorixServing()) {
                  <div class="pointer-events-auto mt-1.5 bg-[#140a0d]/95 border border-[#ff3d47]/65 rounded-xl px-3 py-2 text-[11px] max-w-[250px] shadow-xl">
                    <div class="flex items-center gap-1.5 text-[#ff7076] font-display font-semibold">
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">fort</mat-icon>
                      Král Galbatorix
                    </div>
                    <p class="text-[10px] text-[#e0d8cf] mt-1 leading-snug">
                      @if (state.galbatorixDeclined()) {
                        Odmítl jsi přísahu. Chceš mu přece jen sloužit a přijmout 10 úkolů?
                      } @else {
                        Vidíš mě jen ty, draku. Přijmeš mou službu a splníš 10 úkolů po celém světě?
                      }
                    </p>
                    <div class="flex items-center gap-1.5 mt-2">
                      <button
                        type="button"
                        class="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#b3262e] hover:bg-[#cf2f38] text-[#fff6f2] text-[10px] font-semibold cursor-pointer"
                        (click)="acceptGalbatorixService()"
                      >
                        <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">check</mat-icon>
                        Přijmout
                      </button>
                      @if (!state.galbatorixDeclined()) {
                        <button
                          type="button"
                          class="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#e8e5df]/20 bg-[#1b1f27] hover:bg-[#252a34] text-[#cfc9be] text-[10px] cursor-pointer"
                          (click)="declineGalbatorixService()"
                        >
                          <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">close</mat-icon>
                          Odmítnout
                        </button>
                      }
                    </div>
                  </div>
                }
              }
            </div>

            <!-- Per-player bottom action bar strictly inside this player's split-screen pane -->
            @if (!state.dockCollapsed()) {
              <div
                class="absolute flex items-end justify-center pb-2.5 px-2 pointer-events-none"
                [style.left.%]="pane.cssLeft"
                [style.top.%]="pane.cssTop"
                [style.width.%]="pane.cssW"
                [style.height.%]="pane.cssH"
              >
                <div
                  class="pointer-events-auto bg-[#111319]/94 border rounded-xl px-2 py-1.5 flex flex-wrap items-center justify-center gap-1 max-w-full shadow-xl"
                  [style.borderColor]="getSlotAccent(pane.slot) + '55'"
                >
                  <span
                    class="font-mono-tech text-[10px] font-semibold px-1.5 py-0.5 whitespace-nowrap shrink-0"
                    [style.color]="getSlotAccent(pane.slot)"
                  >{{ pane.slot }}</span>

                  @if (pane.slot === 'H1' || pane.slot === 'H3') {
                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg text-[#0c0d10] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
                      [style.backgroundColor]="state.playerBreathing()[pane.slot] ? state.dragons()[pane.slot].plasmaColor : getSlotAccent(pane.slot)"
                      [style.boxShadow]="state.playerBreathing()[pane.slot] ? '0 0 14px ' + state.dragons()[pane.slot].plasmaColor : 'none'"
                      (pointerdown)="startFlame(pane.slot)"
                      (pointerup)="stopFlame(pane.slot)"
                      (pointerleave)="stopFlame(pane.slot)"
                      (click)="tapFlameBurst(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">local_fire_department</mat-icon>
                      Plamen
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#d96b27]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      (click)="triggerClaw(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">hardware</mat-icon>
                      Drápy
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#d96b27]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      (click)="toggleFlight(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">flight</mat-icon>
                      {{ state.playerFlying()[pane.slot] ? 'Přistát' : 'Vzlétnout' }}
                    </button>

                    @if (state.playerFlying()[pane.slot]) {
                      <button
                        type="button"
                        class="flex items-center gap-0.5 px-1.5 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#d96b27]/60 cursor-pointer whitespace-nowrap shrink-0"
                        (pointerdown)="setClimb(pane.slot, 1)"
                        (pointerup)="setClimb(pane.slot, 0)"
                        (pointerleave)="setClimb(pane.slot, 0)"
                      >
                        <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">arrow_upward</mat-icon>
                        Výš
                      </button>
                      <button
                        type="button"
                        class="flex items-center gap-0.5 px-1.5 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#d96b27]/60 cursor-pointer whitespace-nowrap shrink-0"
                        (pointerdown)="setClimb(pane.slot, -1)"
                        (pointerup)="setClimb(pane.slot, 0)"
                        (pointerleave)="setClimb(pane.slot, 0)"
                      >
                        <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">arrow_downward</mat-icon>
                        Níž
                      </button>
                    }

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#d96b27]/60 cursor-pointer whitespace-nowrap shrink-0"
                      (click)="triggerRoar(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">graphic_eq</mat-icon>
                      Řev
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      [class]="
                        state.dragonsTogetherInCave() && state.isSecretDragonPair()
                          ? 'bg-[#d96b27] border-[#f3a65e] text-[#0c0d10] font-semibold hover:brightness-110'
                          : 'border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#d96b27]/60'
                      "
                      (click)="triggerBreedBoost(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">favorite</mat-icon>
                      {{ state.caveBreedProgress() > 0 ? 'Vejce ' + MathRound(state.caveBreedProgress()) + '%' : 'Rozmnožit' }}
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      [class]="
                        state.playerResting()[pane.slot]
                          ? 'bg-[#3c8d64] border-[#6cc495] text-[#f5f2ec] font-semibold hover:brightness-110'
                          : state.playerInCamp()[pane.slot]
                            ? 'bg-[#2a2419] border-[#e6b86a]/60 text-[#f3cf8c] hover:bg-[#362e20]'
                            : 'border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#6cc495]/50'
                      "
                      (click)="toggleRest(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">nights_stay</mat-icon>
                      {{ state.playerResting()[pane.slot] ? 'Vstát' : 'Odpočívat' }}
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#d96b27]/60 cursor-pointer whitespace-nowrap shrink-0"
                      (click)="state.radialOpen.set(true)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">forum</mat-icon>
                      Zprávy
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      [class]="
                        state.playerMounted()[pane.slot]
                          ? 'bg-[#c2423d] border-[#c2423d] text-[#f5f2ec] hover:brightness-110'
                          : canMount(pane.slot)
                            ? 'bg-[#5ca4be] border-[#5ca4be] text-[#0c0d10] hover:brightness-110'
                            : 'bg-[#1b1f27]/80 border-[#e8e5df]/12 text-[#858179] hover:border-[#e8e5df]/25'
                      "
                      (click)="tryToggleMount(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">{{ state.playerMounted()[pane.slot] ? 'logout' : 'north_east' }}</mat-icon>
                      {{ getMountButtonLabel(pane.slot) }}
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#5ca4be]/60 cursor-pointer whitespace-nowrap shrink-0"
                      (click)="triggerRiderStrike(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">bolt</mat-icon>
                      Útok
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#5ca4be]/60 cursor-pointer whitespace-nowrap shrink-0"
                      (click)="triggerRiderShield(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">shield</mat-icon>
                      Štít
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#5ca4be]/60 cursor-pointer whitespace-nowrap shrink-0"
                      (click)="state.ancientWheelOpen.set(true)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">auto_awesome</mat-icon>
                      Kód
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#5ca4be]/60 cursor-pointer whitespace-nowrap shrink-0"
                      (click)="cycleRiderOrder()"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">campaign</mat-icon>
                      {{ state.soldierOrder() }}
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      [class]="
                        state.playerResting()[pane.slot]
                          ? 'bg-[#3c8d64] border-[#6cc495] text-[#f5f2ec] font-semibold hover:brightness-110'
                          : state.playerInCamp()[pane.slot]
                            ? 'bg-[#2a2419] border-[#e6b86a]/60 text-[#f3cf8c] hover:bg-[#362e20]'
                            : 'border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#6cc495]/50'
                      "
                      (click)="toggleRest(pane.slot)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">nights_stay</mat-icon>
                      {{ state.playerResting()[pane.slot] ? 'Vstát' : 'Odpočívat' }}
                    </button>

                    <button
                      type="button"
                      class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#5ca4be]/60 cursor-pointer whitespace-nowrap shrink-0"
                      (click)="state.radialOpen.set(true)"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">forum</mat-icon>
                      Zprávy
                    </button>
                  }
                </div>
              </div>
            }
          }
        </div>
      }

      <!-- Subtle telepathy subtitle -->
      @if (!state.inMainMenu() && state.activeSubtitle(); as sub) {
        <div class="hidden md:flex absolute top-12 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div class="bg-[#0e1014]/90 border border-[#e8e5df]/14 rounded-lg px-4 py-1.5 text-center max-w-md">
            <span class="text-[10px] font-medium" [style.color]="sub.ancientCode ? '#5ca4be' : '#d96b27'">
              {{ sub.sender }} {{ sub.ancientCode ? '· Starověký kód' : '· Telepatie' }}
            </span>
            <p class="text-xs text-[#ece9e3] leading-snug">{{ sub.text }}</p>
          </div>
        </div>
      }

      @if (!state.inMainMenu() && state.lastDamageBanner(); as dmg) {
        <div class="absolute top-1/3 left-1/2 -translate-x-1/2 z-20 pointer-events-none font-mono-tech text-sm font-semibold text-[#f3a65e]">
          {{ dmg }}
        </div>
      }

      <!-- Compact shared top-center utility bar (non-intrusive for all split-screen layouts) -->
      @if (!state.inMainMenu()) {
        <div class="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-[#111319]/92 border border-[#e8e5df]/15 rounded-xl px-1.5 py-1">
          <button
            type="button"
            class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg text-[#b8b3aa] hover:text-white hover:bg-[#1b1f27] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            (click)="state.dockCollapsed.set(!state.dockCollapsed())"
          >
            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">{{ state.dockCollapsed() ? 'visibility' : 'visibility_off' }}</mat-icon>
            {{ state.dockCollapsed() ? 'Lišty (H)' : 'Skrýt (H)' }}
          </button>

          <button
            type="button"
            class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg text-[#ece9e3] hover:bg-[#1b1f27] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            (click)="triggerScanPing()"
          >
            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">radar</mat-icon>
            Ping
          </button>

          <button
            type="button"
            class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg text-[#e6b86a] hover:bg-[#1b1f27] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            (click)="returnToCamp()"
          >
            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">home</mat-icon>
            Tábor
          </button>

          <button
            type="button"
            class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg text-[#ff7076] hover:bg-[#1b1f27] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            (click)="goToCastle()"
          >
            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">fort</mat-icon>
            Hrad
          </button>

          <button
            type="button"
            class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg text-[#7fd6ba] hover:bg-[#1b1f27] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            (click)="state.caveMapOpen.set(!state.caveMapOpen())"
          >
            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">map</mat-icon>
            Mapa (G)
          </button>

          <button
            type="button"
            class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg text-[#f3a65e] hover:bg-[#1b1f27] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            (click)="state.resetArena()"
          >
            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">replay</mat-icon>
            Restart
          </button>

          <button
            type="button"
            class="flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg text-[#ece9e3] hover:bg-[#1b1f27] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            (click)="state.openMainMenu()"
          >
            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">tune</mat-icon>
            Hráči ({{ state.playerCount() }})
          </button>

          <span class="text-[10px] font-mono-tech text-[#a8a49c] px-1.5 whitespace-nowrap shrink-0 tabular-nums">
            Věž {{ MathRound(state.towerHp()) }} · Strážnice {{ state.watchtowersAlive() }} · Zabití {{ state.killCount() }}
            @if (state.shruikanAlive()) {
              · Shrujkan {{ MathRound(state.shruikanHp()) }}
            }
            @if (state.caveEggsCount() > 0 || state.caveHatchlingsCount() > 0) {
              · Vejce {{ state.caveEggsCount() }}/{{ state.caveHatchlingsCount() }}
            }
          </span>

          <button
            type="button"
            class="flex items-center justify-center w-7 h-7 rounded-lg text-[#b9b4aa] hover:text-white hover:bg-[#1b1f27] cursor-pointer shrink-0"
            [attr.aria-label]="state.soundMuted() ? 'Zapnout zvuk' : 'Ztlumit zvuk'"
            (click)="toggleMute()"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">{{ state.soundMuted() ? 'volume_off' : 'volume_up' }}</mat-icon>
          </button>
        </div>

        @if (state.caveMapOpen()) {
          <app-cave-map (closed)="state.caveMapOpen.set(false)" />
        }

        @if (state.shruikanAlive() && state.shruikanNearby()) {
          <div class="absolute top-[52px] left-1/2 -translate-x-1/2 z-20 w-[260px] bg-[#0d0f16]/90 border border-[#6dd6ff]/45 rounded-xl px-3 py-1.5 pointer-events-none">
            <div class="flex items-center justify-between gap-2 text-[10px] font-mono-tech">
              <span class="flex items-center gap-1 text-[#b8f0ff] font-semibold tracking-wider uppercase">
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">whatshot</mat-icon>
                Shrujkan
              </span>
              <span class="text-[#94b6c7]">{{ state.shruikanHostile() ? 'Útočí' : (state.galbatorixServing() ? 'Strážce · Spojenec' : 'Strážce hradu') }}</span>
              <span class="text-[#d9eef7] tabular-nums">{{ MathRound(state.shruikanHp()) }}/{{ state.shruikanMaxHp }}</span>
            </div>
            <div class="h-1.5 bg-[#1b2230] rounded-full overflow-hidden mt-1">
              <div
                class="h-full transition-all duration-150"
                [style.width.%]="(state.shruikanHp() / state.shruikanMaxHp) * 100"
                [style.background]="state.shruikanHostile() ? 'linear-gradient(90deg, #5ecbff, #ff3d47)' : 'linear-gradient(90deg, #3c8dad, #9ce6ff)'"
              ></div>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class Arena3D implements AfterViewInit, OnDestroy {
  @ViewChild('mountRef', { static: true }) mountRef!: ElementRef<HTMLDivElement>;

  readonly state = inject(GameState);
  private readonly audio = inject(AudioSynth);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly webglError = signal<string | null>(null);
  readonly uiPanes = signal<PaneRect[]>([]);

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private sharedCam!: THREE.PerspectiveCamera;
  private keyLight!: THREE.DirectionalLight;
  private skyDome!: THREE.Mesh;
  private groundMat!: THREE.MeshStandardMaterial;
  private lavaTex!: THREE.CanvasTexture;
  private cloudGroup!: THREE.Group;

  // Infinite procedural chunk system
  private readonly chunkSize = 140;
  private readonly chunkRadius = 2;
  private readonly terrainChunks = new Map<string, THREE.Group>();
  private lastChunkAnchorKey = '';
  private chunkPineTrunkGeo!: THREE.BufferGeometry;
  private chunkPineTier1Geo!: THREE.BufferGeometry;
  private chunkPineTier2Geo!: THREE.BufferGeometry;
  private chunkPineTrunkMat!: THREE.MeshStandardMaterial;
  private chunkPineLeafMat!: THREE.MeshStandardMaterial;
  private chunkRockGeo!: THREE.BufferGeometry;
  private chunkRockMat!: THREE.MeshStandardMaterial;
  private chunkShrineGeo!: THREE.BufferGeometry;
  private chunkShrineMat!: THREE.MeshStandardMaterial;

  private dragons!: Record<'H1' | 'H3', DragonActor>;
  private riders!: Record<'H2' | 'H4', RiderActor>;
  private tower!: ReturnType<typeof buildCitadelTower>;
  private eggMesh!: THREE.Mesh;
  private coreMesh!: THREE.Mesh;
  private roarRing!: THREE.Mesh;
  private emberPoints!: THREE.Points;
  private emberData: EmberParticle[] = [];
  private ashPoints!: THREE.Points;
  private soldiers: SoldierActor[] = [];
  private watchtowers: WatchtowerActor[] = [];
  private obeliskRings: THREE.Mesh[] = [];
  private galbatorixGroup!: THREE.Group;
  private galbatorixPos = new THREE.Vector3();
  private shruikan!: {
    rig: DragonRig;
    flameOuter: THREE.Mesh;
    flameInner: THREE.Mesh;
    pos: THREE.Vector3;
    yaw: number;
    orbitAngle: number;
    hp: number;
    maxHp: number;
    alive: boolean;
    provoked: boolean;
    hitFlash: number;
    fireCooldown: number;
    breathTimer: number;
  };
  private questBeaconGroup!: THREE.Group;
  private questBeaconRing!: THREE.Mesh;
  private riderBondMarkers!: Record<'H1' | 'H3', { group: THREE.Group; diamond: THREE.Mesh; ring: THREE.Mesh }>;
  private caveEggs: CaveEggActor[] = [];
  private hatchlings: HatchlingActor[] = [];
  private projectiles: Projectile[] = [];
  private beacons: ActiveBeacon[] = [];

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private damageBannerTimer = 0;
  private subtitleTimer = 0;
  private roarRingScale = 0;
  private towerFireCooldown = 3.5;
  private lastActionSeq = 0;
  private hudSyncAccum = 0;

  // Input state
  private keys = new Set<string>();
  private prevGamepadButtons: boolean[][] = [[], [], [], []];
  private activeDragSlot: SlotId = 'H1';
  private pointerDown = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private climbHold: Record<'H1' | 'H3', number> = { H1: 0, H3: 0 };
  private flameHoldUi: Record<'H1' | 'H3', boolean> = { H1: false, H3: false };

  private readonly towerPos = new THREE.Vector3(46, 0, -48);
  private readonly cathedralPos = new THREE.Vector3(-56, 0, -52);
  private readonly lavaCenter = new THREE.Vector3(42, 0, 44);
  private readonly cavePos = new THREE.Vector3(-86, 0, 48);
  private readonly caveRotY = Math.atan2(86, -48);
  private dragonCaves: { id: string; x: number; z: number; rotY: number; isPrimary: boolean; isCustom?: boolean }[] = [
    { id: 'cave-0', x: -86, z: 48, rotY: Math.atan2(86, -48), isPrimary: true },
    ...EXTRA_CAVE_COORDS.map((c, idx) => ({
      id: `cave-${idx + 1}`,
      x: c.x,
      z: c.z,
      rotY: Math.atan2(-c.x, -c.z),
      isPrimary: false,
    })),
  ];
  private customCaveMeshes = new Map<string, THREE.Group>();
  private readonly campPos = new THREE.Vector3(-14, 0, 114);
  private readonly campRadius = 24;
  private readonly shelterPos = new THREE.Vector3(-46, 0, 126);
  private readonly shelterRotY = Math.atan2(32, -12);
  private readonly shelterRadius = 8.4;
  private readonly castlePos = new THREE.Vector3(-135, 0, -148);
  private readonly castleRotY = Math.atan2(135, 148);
  private readonly watchtowerCoords: { x: number; z: number }[] = [
    { x: 92, z: -16 },
    { x: -78, z: -112 },
    { x: 48, z: -132 },
  ];
  private readonly aqueductCoords: { x: number; z: number; rot: number }[] = [
    { x: -26, z: -78, rot: 0.42 },
    { x: 96, z: 62, rot: -0.85 },
  ];
  private readonly obeliskCoords: { x: number; z: number }[] = [
    { x: 140, z: -82 },
    { x: -138, z: 12 },
    { x: 28, z: 152 },
  ];
  private campRestRing!: THREE.Mesh;
  private shelterRing!: THREE.Mesh;
  private resting: Record<SlotId, boolean> = { H1: false, H2: false, H3: false, H4: false };
  private shelterAnnounced: Record<'H2' | 'H4', boolean> = { H2: false, H4: false };
  private readonly eggHomePos = new THREE.Vector3(-42, 0, 26);
  private readonly coreHomePos = new THREE.Vector3(-56, 0, -54);
  private readonly mountMaxDist = 9;
  private readonly mountMaxAlt = 4;
  private breedCooldown = 0;
  private soloCaveWaitTimer = 0;
  private gpArenaLockTimer = 0;
  private wasArenaBlocked = true;

  private readonly aiWaypoints: { x: number; z: number; alt: number; rest: boolean }[] = [
    { x: 34, z: -34, alt: 16, rest: false },
    { x: 26, z: 18, alt: 22, rest: false },
    { x: -16, z: 10, alt: 0, rest: true },
    { x: -14, z: 114, alt: 16, rest: false },
    { x: -86 + Math.sin(Math.atan2(86, -48)) * -2, z: 48 + Math.cos(Math.atan2(86, -48)) * -2, alt: CAVE_ELEVATION + 3, rest: true },
    { x: -46, z: -40, alt: 22, rest: false },
    { x: -4, z: -120, alt: 24, rest: false },
  ];

  private dragonAi: Record<'H1' | 'H3', DragonAiState> = {
    H1: { waypointIdx: 2, restTimer: 0, flameTimer: 0, fireCooldown: 3.5, roarCooldown: 18 },
    H3: { waypointIdx: 0, restTimer: 0, flameTimer: 0, fireCooldown: 2.8, roarCooldown: 14 },
  };

  private riderAi: Record<'H2' | 'H4', RiderAiState> = {
    H2: { mountCooldown: 4.5, rideTimer: 0, strikeCooldown: 3.0, shieldCooldown: 9.0, wanderAngle: 0.4 },
    H4: { mountCooldown: 2.5, rideTimer: 0, strikeCooldown: 3.8, shieldCooldown: 11.0, wanderAngle: 2.2 },
  };

  constructor() {
    effect(() => {
      const h1 = this.state.dragons().H1;
      const h3 = this.state.dragons().H3;
      if (this.dragons) {
        applyDragonAppearance(this.dragons.H1.rig, h1);
        (this.dragons.H1.flameOuter.material as THREE.MeshBasicMaterial).color.set(h1.plasmaColor);
        (this.dragons.H1.flameShockRing.material as THREE.MeshBasicMaterial).color.set(h1.plasmaColor);
        applyDragonAppearance(this.dragons.H3.rig, h3);
        (this.dragons.H3.flameOuter.material as THREE.MeshBasicMaterial).color.set(h3.plasmaColor);
        (this.dragons.H3.flameShockRing.material as THREE.MeshBasicMaterial).color.set(h3.plasmaColor);
      }
    });

    effect(() => {
      const h2 = this.state.riders().H2;
      const h4 = this.state.riders().H4;
      if (this.riders) {
        applyRiderAppearance(this.riders.H2.rig, h2);
        applyRiderAppearance(this.riders.H4.rig, h4);
      }
    });

    effect(() => {
      const count = this.state.playerCount();
      this.uiPanes.set(this.computePaneRects(count, 100, 100));
    });

    effect(() => {
      const biome = this.state.currentBiome();
      if (this.scene && this.keyLight && this.groundMat) {
        this.scene.background = new THREE.Color(biome.skyHex);
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.set(biome.fogHex);
        }
        this.keyLight.color.set(biome.keyLightHex);
        this.groundMat.color.set(biome.groundTint);
      }
    });

    effect(() => {
      const records = this.state.caveRecords();
      if (this.scene) {
        this.syncCustomCaves(records);
      }
    });

    effect(() => {
      const act = this.state.pendingAction();
      if (!act || act.seq === this.lastActionSeq || !this.scene) return;
      this.lastActionSeq = act.seq;
      if (act.type === 'ping') {
        const p = act.payload as { color?: string };
        this.spawnBeacon(this.towerPos.x, this.towerPos.z, p?.color ?? '#e87a2c');
      } else if (act.type === 'shield' && this.riders) {
        this.riders.H2.shieldTimer = 5.0;
      } else if (act.type === 'flameBurst') {
        this.firePlasmaBurst('H1');
      } else if (act.type === 'pingCave') {
        const p = act.payload as { x: number; z: number; caveName?: string; color?: string };
        this.spawnBeacon(p.x, p.z, p.color ?? '#5ee0b0');
        this.audio.playTelepathyPing('high');
        this.showDamage(`Jeskyně označena: ${p.caveName ?? 'Dračí jeskyně'}`);
      } else if (act.type === 'teleportCave') {
        const p = act.payload as { caveId: string; x: number; z: number; who: 'all' | 'dragons' | 'riders'; caveName?: string };
        this.teleportToCave(p.caveId, p.x, p.z, p.who, p.caveName ?? 'Dračí jeskyně');
      } else if (act.type === 'reset') {
        this.resetEntities();
      }
    });
  }

  MathRound(v: number): number {
    return Math.round(v);
  }

  btn(xbox: string): string {
    if (this.state.gamepadPlatform() === 'xbox') return xbox;
    const map: Record<string, string> = { A: '✕', X: '□', B: '○', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2' };
    return map[xbox] ?? xbox;
  }

  getSlotName(slot: SlotId): string {
    if (slot === 'H1' || slot === 'H3') return this.state.dragons()[slot].name;
    return this.state.riders()[slot].name;
  }

  getSlotGenderLabel(slot: SlotId): string {
    if (slot === 'H1' || slot === 'H3') {
      return this.state.dragons()[slot].gender === 'male' ? 'Samec · Drak' : 'Samička · Drak';
    }
    return this.state.riders()[slot].gender === 'male' ? 'Muž · Jezdec' : 'Žena · Jezdec';
  }

  getSlotAccent(slot: SlotId): string {
    const map: Record<SlotId, string> = { H1: '#d96b27', H2: '#5ca4be', H3: '#c2423d', H4: '#d19843' };
    return map[slot];
  }

  private isHumanSlot(slot: SlotId): boolean {
    const count = this.state.playerCount();
    if (slot === 'H1') return true;
    if (slot === 'H2') return count >= 2;
    if (slot === 'H3') return count >= 3;
    return count >= 4;
  }

  private toSpecificCaveLocal(cave: { x: number; z: number; rotY: number }, x: number, z: number): { lx: number; lz: number } {
    const dx = x - cave.x;
    const dz = z - cave.z;
    const c = Math.cos(cave.rotY);
    const s = Math.sin(cave.rotY);
    return {
      lx: dx * c - dz * s,
      lz: dx * s + dz * c,
    };
  }

  private specificCaveLocalToWorld(cave: { x: number; z: number; rotY: number }, lx: number, lz: number): { x: number; z: number } {
    const c = Math.cos(cave.rotY);
    const s = Math.sin(cave.rotY);
    return {
      x: cave.x + lx * c + lz * s,
      z: cave.z - lx * s + lz * c,
    };
  }

  private caveLocalToWorld(lx: number, lz: number): { x: number; z: number } {
    return this.specificCaveLocalToWorld(this.dragonCaves[0], lx, lz);
  }

  private isInsideCaveZone(x: number, z: number): boolean {
    for (const cave of this.dragonCaves) {
      if (Math.abs(x - cave.x) > 34 || Math.abs(z - cave.z) > 34) continue;
      const { lx, lz } = this.toSpecificCaveLocal(cave, x, z);
      if (Math.abs(lx) < 17.5 && lz > -25 && lz < 18.0) return true;
    }
    return false;
  }

  private isOverCaveLedge(x: number, z: number): boolean {
    for (const cave of this.dragonCaves) {
      if (Math.abs(x - cave.x) > 38 || Math.abs(z - cave.z) > 38) continue;
      const { lx, lz } = this.toSpecificCaveLocal(cave, x, z);
      if (Math.abs(lx) < 16.5 && lz > -24 && lz < 29.0) return true;
    }
    return false;
  }

  private dragonFloorAt(x: number, z: number): number {
    for (const cave of this.dragonCaves) {
      if (Math.abs(x - cave.x) > 38 || Math.abs(z - cave.z) > 38) continue;
      const { lx, lz } = this.toSpecificCaveLocal(cave, x, z);
      if (Math.abs(lx) < 16.5 && lz > -24 && lz < 29.0) {
        return groundHeightAt(cave.x, cave.z) + CAVE_ELEVATION + 0.4;
      }
    }
    return groundHeightAt(x, z);
  }

  private riderFloorAt(x: number, z: number, currentY: number): number {
    const baseY = groundHeightAt(x, z);
    if (this.isInsideCaveZone(x, z) || (this.isOverCaveLedge(x, z) && currentY > baseY + 6)) {
      return this.dragonFloorAt(x, z);
    }
    return baseY;
  }

  canMount(slot: 'H2' | 'H4'): boolean {
    const mountSlot = slot === 'H2' ? 'H1' : 'H3';
    return this.state.riderDistToDragon()[slot] <= this.mountMaxDist && this.state.dragonGrounded()[mountSlot];
  }

  getRiderDistText(slot: 'H2' | 'H4'): string {
    if (this.state.playerMounted()[slot]) return 'V sedle';
    const mountSlot = slot === 'H2' ? 'H1' : 'H3';
    if (!this.state.dragonGrounded()[mountSlot]) {
      return `Drak letí · ${this.state.riderDistToDragon()[slot]} m`;
    }
    return `Drak: ${this.state.riderDistToDragon()[slot]} m`;
  }

  getMountButtonLabel(slot: 'H2' | 'H4'): string {
    if (this.state.playerMounted()[slot]) return 'Sesednout';
    const mountSlot = slot === 'H2' ? 'H1' : 'H3';
    const dist = this.state.riderDistToDragon()[slot];
    if (dist > this.mountMaxDist) return `Nasednout (${dist} m)`;
    if (!this.state.dragonGrounded()[mountSlot]) return 'Drak letí';
    return 'Nasednout';
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    this.initScene();
  }

  ngOnDestroy(): void {
    this.disposed = true;
    this.audio.stopFlameLoop();
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    }
    if (this.renderer) this.renderer.dispose();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private computePaneRects(count: 1 | 2 | 3 | 4, w: number, h: number): PaneRect[] {
    if (count === 1) {
      return [{ slot: 'H1', x: 0, y: 0, w, h, cssLeft: 0, cssTop: 0, cssW: 100, cssH: 100 }];
    }
    if (count === 2) {
      const hw = w / 2;
      return [
        { slot: 'H1', x: 0, y: 0, w: hw, h, cssLeft: 0, cssTop: 0, cssW: 50, cssH: 100 },
        { slot: 'H2', x: hw, y: 0, w: hw, h, cssLeft: 50, cssTop: 0, cssW: 50, cssH: 100 },
      ];
    }
    if (count === 3) {
      const hw = w / 2;
      const hh = h / 2;
      // Note: WebGL y=0 is bottom of canvas
      return [
        { slot: 'H1', x: 0, y: hh, w: hw, h: hh, cssLeft: 0, cssTop: 0, cssW: 50, cssH: 50 },
        { slot: 'H2', x: hw, y: hh, w: hw, h: hh, cssLeft: 50, cssTop: 0, cssW: 50, cssH: 50 },
        { slot: 'H3', x: 0, y: 0, w, h: hh, cssLeft: 0, cssTop: 50, cssW: 100, cssH: 50 },
      ];
    }
    const hw = w / 2;
    const hh = h / 2;
    return [
      { slot: 'H1', x: 0, y: hh, w: hw, h: hh, cssLeft: 0, cssTop: 0, cssW: 50, cssH: 50 },
      { slot: 'H2', x: hw, y: hh, w: hw, h: hh, cssLeft: 50, cssTop: 0, cssW: 50, cssH: 50 },
      { slot: 'H3', x: 0, y: 0, w: hw, h: hh, cssLeft: 0, cssTop: 50, cssW: 50, cssH: 50 },
      { slot: 'H4', x: hw, y: 0, w: hw, h: hh, cssLeft: 50, cssTop: 50, cssW: 50, cssH: 50 },
    ];
  }

  private initScene(): void {
    const container = this.mountRef.nativeElement;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || 600;

    this.isSoftwareGl = this.detectSoftwareWebGL();
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.webglError.set('Prohlížeč nepodporuje WebGL pro vykreslení 3D světa.');
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.renderer.setScissorTest(true);
    container.appendChild(this.renderer.domElement);

    const biome = this.state.currentBiome();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(biome.skyHex);
    this.scene.fog = new THREE.FogExp2(biome.fogHex, 0.0029);

    this.sharedCam = new THREE.PerspectiveCamera(58, w / h, 0.5, 1200);

    // PBR Environment Reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Procedural Sky Dome with sun piercing ash clouds (follows player infinitely)
    const skyTex = createSkyDomeTexture();
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(480, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(this.skyDome);

    // Warm/Cool dramatic lighting rig
    const hemi = new THREE.HemisphereLight('#8598b3', '#3b261d', 0.95);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(biome.keyLightHex, 2.5);
    this.keyLight.position.set(80, 95, 60);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.left = -95;
    this.keyLight.shadow.camera.right = 95;
    this.keyLight.shadow.camera.top = 95;
    this.keyLight.shadow.camera.bottom = -95;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.04;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight('#6c9cb5', 0.9);
    rimLight.position.set(-75, 48, -65);
    this.scene.add(rimLight);

    // Seamless Infinite Ash World Terrain material (shared across dynamically streamed chunks)
    const { map, roughnessMap } = createAshGroundTextures();
    map.repeat.set(1, 1);
    roughnessMap.repeat.set(1, 1);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    map.anisotropy = maxAniso;
    roughnessMap.anisotropy = maxAniso;

    this.groundMat = new THREE.MeshStandardMaterial({
      color: biome.groundTint,
      map,
      roughnessMap,
      roughness: 0.9,
      metalness: 0.06,
    });

    // Shared geometries & materials for infinite procedural pine forests, boulders & wild shrines
    this.chunkPineTrunkGeo = new THREE.CylinderGeometry(0.28, 0.72, 6.2, 6);
    this.chunkPineTier1Geo = new THREE.ConeGeometry(4.1, 7.6, 6);
    this.chunkPineTier2Geo = new THREE.ConeGeometry(2.8, 6.0, 6);
    this.chunkPineTrunkMat = new THREE.MeshStandardMaterial({ color: '#332721', roughness: 0.94, metalness: 0.04 });
    this.chunkPineLeafMat = new THREE.MeshStandardMaterial({ color: '#2b3e34', roughness: 0.88, metalness: 0.04 });
    this.chunkRockGeo = new THREE.DodecahedronGeometry(3.2, 0);
    this.chunkRockMat = new THREE.MeshStandardMaterial({ color: '#2a282c', roughness: 0.94, metalness: 0.08 });
    this.chunkShrineGeo = new THREE.OctahedronGeometry(2.0, 0);
    this.chunkShrineMat = new THREE.MeshStandardMaterial({
      color: '#6ec4dc',
      emissive: '#3a849e',
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    // Stream initial chunks around origin immediately
    this.updateInfiniteChunks([{ x: 0, z: 0 }]);

    // Volcanic Lava Lake (south-east basin) + Forge Bridge
    this.lavaTex = createLavaTexture();
    const lavaLake = new THREE.Mesh(
      new THREE.CircleGeometry(30, 32),
      new THREE.MeshBasicMaterial({ map: this.lavaTex })
    );
    lavaLake.rotation.x = -Math.PI / 2;
    lavaLake.position.set(this.lavaCenter.x, -1.6, this.lavaCenter.z);
    this.scene.add(lavaLake);

    const lavaGlow = new THREE.PointLight('#ff6e2b', 18, 60, 1.4);
    lavaGlow.position.set(this.lavaCenter.x, 4, this.lavaCenter.z);
    this.scene.add(lavaGlow);

    const bridge = buildForgeBridge();
    bridge.position.set(this.lavaCenter.x, -1.8, this.lavaCenter.z);
    bridge.rotation.y = 0.65;
    this.scene.add(bridge);

    // Outer mountains, pine forests & wild rune shrines now stream infinitely around players!

    // Vast Glass-Ash Forest (72 crystal trees on western flank)
    const treeCount = 72;
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.65, 11, 5);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#393d45', roughness: 0.34, metalness: 0.68 });
    const trees = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopyGeo = new THREE.OctahedronGeometry(2.1, 0);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#5a94a8',
      emissive: '#1e3c47',
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.3,
      transparent: true,
      opacity: 0.78,
    });
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    for (let i = 0; i < treeCount; i++) {
      const a = Math.PI * 0.52 + Math.random() * Math.PI * 0.95;
      const r = 46 + Math.random() * 68;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = groundHeightAt(x, z);
      const s = 0.7 + Math.random() * 1.05;
      _dummy.position.set(x, y + 5.2 * s, z);
      _dummy.rotation.set(0, Math.random() * Math.PI, (Math.random() - 0.5) * 0.14);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      trees.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, y + 11.4 * s, z);
      _dummy.scale.set(s * 1.25, s * 1.65, s * 1.25);
      _dummy.updateMatrix();
      canopies.setMatrixAt(i, _dummy.matrix);
    }
    trees.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    trees.computeBoundingSphere();
    canopies.computeBoundingSphere();
    this.scene.add(trees, canopies);

    // Infinite outer forest, boulders, and wild shrines are generated per chunk in updateInfiniteChunks()

    // Great Cave Mountain + 6 additional elevated Dragon Caves scattered across the entire world
    for (const cave of this.dragonCaves) {
      const caveMountain = buildGreatCaveMountain(cave.isPrimary);
      caveMountain.position.set(cave.x, groundHeightAt(cave.x, cave.z), cave.z);
      caveMountain.rotation.y = cave.rotY;
      this.scene.add(caveMountain);
    }
    this.syncCustomCaves(this.state.caveRecords());

    // Fortified War Camp on the flat south meadow clearing
    const warCamp = buildWarCamp();
    const campY = groundHeightAt(this.campPos.x, this.campPos.z);
    warCamp.position.set(this.campPos.x, campY, this.campPos.z);
    warCamp.rotation.y = 0.25;
    this.scene.add(warCamp);

    // Subtle warm sanctuary ring showing where players can rest and recover
    this.campRestRing = new THREE.Mesh(
      new THREE.RingGeometry(this.campRadius - 0.85, this.campRadius, 48),
      new THREE.MeshBasicMaterial({
        color: '#e6b86a',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    this.campRestRing.rotation.x = -Math.PI / 2;
    this.campRestRing.position.set(this.campPos.x, campY + 0.2, this.campPos.z);
    this.scene.add(this.campRestRing);

    // Rider's Healing & Stealth Rock Shelter right next to the War Camp
    const shelter = buildRiderShelterRock();
    const shelterY = groundHeightAt(this.shelterPos.x, this.shelterPos.z);
    shelter.position.set(this.shelterPos.x, shelterY, this.shelterPos.z);
    shelter.rotation.y = this.shelterRotY;
    this.scene.add(shelter);

    this.shelterRing = new THREE.Mesh(
      new THREE.RingGeometry(this.shelterRadius - 0.55, this.shelterRadius, 36),
      new THREE.MeshBasicMaterial({
        color: '#5ee0b0',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    this.shelterRing.rotation.x = -Math.PI / 2;
    this.shelterRing.position.set(this.shelterPos.x, shelterY + 0.18, this.shelterPos.z);
    this.scene.add(this.shelterRing);

    // Floating Volumetric Cloud Layer (so players can soar ABOVE the clouds!)
    this.cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#9e9792',
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    for (let i = 0; i < 32; i++) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(8 + Math.random() * 11, 0), cloudMat);
      c.scale.set(2.4, 0.42, 1.8);
      c.position.set((Math.random() - 0.5) * 420, 30 + Math.random() * 14, (Math.random() - 0.5) * 420);
      this.cloudGroup.add(c);
    }
    this.scene.add(this.cloudGroup);

    // Iconic Landmarks across the giant map
    const mech1 = buildFallenMech();
    mech1.position.set(-24, groundHeightAt(-24, 18), 18);
    mech1.rotation.y = 0.85;
    this.scene.add(mech1);

    const mech2 = buildFallenMech();
    mech2.position.set(12, groundHeightAt(12, 62), 62);
    mech2.rotation.y = -2.1;
    mech2.scale.setScalar(1.3);
    this.scene.add(mech2);

    const cathedral = buildSunkenCathedral();
    cathedral.position.set(this.cathedralPos.x, groundHeightAt(this.cathedralPos.x, this.cathedralPos.z), this.cathedralPos.z);
    cathedral.rotation.y = 0.55;
    this.scene.add(cathedral);

    const arch1 = buildStoneArch();
    arch1.position.set(0, groundHeightAt(0, -34) - 1, -34);
    arch1.rotation.y = 0.3;
    this.scene.add(arch1);

    const arch2 = buildStoneArch();
    arch2.position.set(26, groundHeightAt(26, 8) - 1, 8);
    arch2.rotation.y = -0.7;
    arch2.scale.setScalar(1.25);
    this.scene.add(arch2);

    // Citadel of the Black Heart target tower (larger scale!)
    this.tower = buildCitadelTower();
    this.tower.group.scale.setScalar(1.35);
    this.tower.group.position.set(this.towerPos.x, groundHeightAt(this.towerPos.x, this.towerPos.z), this.towerPos.z);
    this.scene.add(this.tower.group);

    // 3 fortified destructible Watchtowers defending the Citadel approaches
    for (let i = 0; i < this.watchtowerCoords.length; i++) {
      const wc = this.watchtowerCoords[i];
      const wt = buildWatchtower();
      const wy = groundHeightAt(wc.x, wc.z);
      wt.group.position.set(wc.x, wy, wc.z);
      this.scene.add(wt.group);
      this.watchtowers.push({
        group: wt.group,
        pos: new THREE.Vector3(wc.x, wy, wc.z),
        hp: 260,
        maxHp: 260,
        alive: true,
        fireCooldown: 2.2 + i * 0.9,
        coreMesh: wt.coreMesh,
        coreMat: wt.coreMat,
        turretHead: wt.turretHead,
      });
    }

    // 2 towering ruined stone aqueducts spanning valleys
    for (const aq of this.aqueductCoords) {
      const aqueduct = buildRuinAqueduct();
      aqueduct.position.set(aq.x, groundHeightAt(aq.x, aq.z), aq.z);
      aqueduct.rotation.y = aq.rot;
      this.scene.add(aqueduct);
    }

    // 3 ancient glowing rune obelisk portals framing the frontier
    for (const ob of this.obeliskCoords) {
      const obelisk = buildObeliskPortal();
      obelisk.group.position.set(ob.x, groundHeightAt(ob.x, ob.z), ob.z);
      this.scene.add(obelisk.group);
      this.obeliskRings.push(obelisk.coreRing);
    }

    // Galbatorix's Castle — towering gothic obsidian fortress on the north-west basalt plateau
    const castle = buildGalbatorixCastle();
    const castleBaseY = groundHeightAt(this.castlePos.x, this.castlePos.z);
    castle.group.position.set(this.castlePos.x, castleBaseY, this.castlePos.z);
    castle.group.rotation.y = this.castleRotY;
    this.scene.add(castle.group);
    this.obeliskRings.push(castle.crownRing);

    // Galbatorix himself standing in the castle courtyard (ONLY visible to dragons!)
    const galb = buildGalbatorixFigure();
    const forwardX = Math.sin(this.castleRotY);
    const forwardZ = Math.cos(this.castleRotY);
    this.galbatorixPos.set(this.castlePos.x + forwardX * 10.5, castleBaseY + 2.1, this.castlePos.z + forwardZ * 10.5);
    galb.group.position.copy(this.galbatorixPos);
    galb.group.rotation.y = this.castleRotY;
    galb.group.visible = false;
    this.scene.add(galb.group);
    this.galbatorixGroup = galb.group;
    this.obeliskRings.push(galb.haloRing);

    // Shruikan — Galbatorix's colossal black dragon circling above the castle (visible to everyone!)
    const shr = buildShruikanRig();
    const shrPos = new THREE.Vector3(this.castlePos.x + 42, castleBaseY + 34, this.castlePos.z);
    shr.rig.root.position.copy(shrPos);
    this.scene.add(shr.rig.root);
    this.shruikan = {
      rig: shr.rig,
      flameOuter: shr.flameOuter,
      flameInner: shr.flameInner,
      pos: shrPos,
      yaw: 0,
      orbitAngle: 0,
      hp: this.state.shruikanMaxHp,
      maxHp: this.state.shruikanMaxHp,
      alive: true,
      provoked: false,
      hitFlash: 0,
      fireCooldown: 3.0,
      breathTimer: 0,
    };

    // Glowing objective pillar for Galbatorix's active quest (ONLY visible to dragons!)
    this.questBeaconGroup = new THREE.Group();
    const qPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.65, 95, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#ff3d47',
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    qPillar.position.y = 47.5;
    this.questBeaconGroup.add(qPillar);

    const qDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(2.4, 0),
      new THREE.MeshBasicMaterial({ color: '#f0b65e' })
    );
    qDiamond.position.y = 14;
    this.questBeaconGroup.add(qDiamond);

    this.questBeaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.5, 0.35, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#ff3d47', transparent: true, opacity: 0.85 })
    );
    this.questBeaconRing.rotation.x = Math.PI / 2;
    this.questBeaconRing.position.y = 2.6;
    this.questBeaconGroup.add(this.questBeaconRing);
    this.questBeaconGroup.visible = false;
    this.scene.add(this.questBeaconGroup);

    // Private dragon-sight bond beacons so each dragon ALWAYS sees their bonded rider through terrain & rocks
    const makeBondMarker = (color: string) => {
      const group = new THREE.Group();
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.55, 78, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          side: THREE.DoubleSide,
        })
      );
      pillar.position.y = 39;
      pillar.renderOrder = 998;
      group.add(pillar);

      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.1, 0),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          depthTest: false,
        })
      );
      diamond.position.y = 5.2;
      diamond.renderOrder = 999;
      group.add(diamond);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.14, 6, 24),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          depthTest: false,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.4;
      ring.renderOrder = 998;
      group.add(ring);

      group.visible = false;
      this.scene.add(group);
      return { group, diamond, ring };
    };
    this.riderBondMarkers = {
      H1: makeBondMarker('#5ca4be'),
      H3: makeBondMarker('#f0a855'),
    };

    // Lost Dragon Egg & Eldunarí Core
    const nest = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.5, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#473d34', roughness: 0.9 })
    );
    nest.rotation.x = Math.PI / 2;
    nest.position.set(this.eggHomePos.x, groundHeightAt(this.eggHomePos.x, this.eggHomePos.z) + 0.3, this.eggHomePos.z);
    this.scene.add(nest);

    this.eggMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 14),
      new THREE.MeshStandardMaterial({
        color: '#e6d8bd',
        emissive: '#d96b27',
        emissiveIntensity: 0.7,
        roughness: 0.25,
      })
    );
    this.eggMesh.scale.set(0.88, 1.28, 0.88);
    this.eggMesh.position.set(this.eggHomePos.x, groundHeightAt(this.eggHomePos.x, this.eggHomePos.z) + 1.3, this.eggHomePos.z);
    this.scene.add(this.eggMesh);

    this.coreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.35, 1),
      new THREE.MeshStandardMaterial({
        color: '#6ec4dc',
        emissive: '#4fa3bd',
        emissiveIntensity: 2.2,
        roughness: 0.14,
      })
    );
    this.coreMesh.position.set(this.coreHomePos.x, groundHeightAt(this.coreHomePos.x, this.coreHomePos.z) + 4.5, this.coreHomePos.z);
    this.scene.add(this.coreMesh);

    // Patrol soldiers around citadel (8 regular + 3 Elite Black-Guard champions)
    for (let i = 0; i < 8; i++) {
      const s = buildSoldierMesh(i % 2 === 0 ? '#8d2f2b' : '#4a6b7d');
      const ang = (i / 8) * Math.PI * 2;
      const sx = this.towerPos.x + Math.cos(ang) * 16;
      const sz = this.towerPos.z + Math.sin(ang) * 16;
      s.group.position.set(sx, groundHeightAt(sx, sz), sz);
      this.scene.add(s.group);
      this.soldiers.push({
        group: s.group,
        banner: s.banner,
        baseAngle: ang,
        fleeTimer: 0,
        pos: s.group.position,
        alive: true,
        hp: 45,
        maxHp: 45,
        isElite: false,
        isCampGuard: false,
        fireCooldown: 2.0 + Math.random() * 2.2,
        patrolX: this.towerPos.x,
        patrolZ: this.towerPos.z,
        patrolRadius: 16,
        homeX: sx,
        homeZ: sz,
      });
    }

    // 3 Elite Black-Guard champions around the Citadel + 1 guarding each Watchtower
    for (let i = 0; i < 3; i++) {
      const s = buildSoldierMesh('#d93829');
      s.group.scale.setScalar(1.32);
      const ang = (i / 3) * Math.PI * 2 + 0.4;
      const sx = this.towerPos.x + Math.cos(ang) * 23;
      const sz = this.towerPos.z + Math.sin(ang) * 23;
      s.group.position.set(sx, groundHeightAt(sx, sz), sz);
      this.scene.add(s.group);
      this.soldiers.push({
        group: s.group,
        banner: s.banner,
        baseAngle: ang,
        fleeTimer: 0,
        pos: s.group.position,
        alive: true,
        hp: 90,
        maxHp: 90,
        isElite: true,
        isCampGuard: false,
        fireCooldown: 1.8 + Math.random() * 1.4,
        patrolX: this.towerPos.x,
        patrolZ: this.towerPos.z,
        patrolRadius: 23,
        homeX: sx,
        homeZ: sz,
      });
    }

    for (let i = 0; i < this.watchtowerCoords.length; i++) {
      const wc = this.watchtowerCoords[i];
      const s = buildSoldierMesh('#d93829');
      s.group.scale.setScalar(1.32);
      const ang = i * 1.1;
      const sx = wc.x + Math.cos(ang) * 10;
      const sz = wc.z + Math.sin(ang) * 10;
      s.group.position.set(sx, groundHeightAt(sx, sz), sz);
      this.scene.add(s.group);
      this.soldiers.push({
        group: s.group,
        banner: s.banner,
        baseAngle: ang,
        fleeTimer: 0,
        pos: s.group.position,
        alive: true,
        hp: 90,
        maxHp: 90,
        isElite: true,
        isCampGuard: false,
        fireCooldown: 1.5 + Math.random() * 1.5,
        patrolX: wc.x,
        patrolZ: wc.z,
        patrolRadius: 10,
        homeX: sx,
        homeZ: sz,
      });
    }

    // 4 Elite Black-Guard defenders guarding Galbatorix's Castle gatehouse
    for (let i = 0; i < 4; i++) {
      const s = buildSoldierMesh('#d93829');
      s.group.scale.setScalar(1.36);
      const ang = (i / 4) * Math.PI * 2 + 0.35;
      const sx = this.castlePos.x + Math.sin(this.castleRotY) * 28 + Math.cos(ang) * 10;
      const sz = this.castlePos.z + Math.cos(this.castleRotY) * 28 + Math.sin(ang) * 10;
      s.group.position.set(sx, groundHeightAt(sx, sz), sz);
      this.scene.add(s.group);
      this.soldiers.push({
        group: s.group,
        banner: s.banner,
        baseAngle: ang,
        fleeTimer: 0,
        pos: s.group.position,
        alive: true,
        hp: 100,
        maxHp: 100,
        isElite: true,
        isCampGuard: false,
        fireCooldown: 1.8 + Math.random() * 1.4,
        patrolX: this.castlePos.x + Math.sin(this.castleRotY) * 28,
        patrolZ: this.castlePos.z + Math.cos(this.castleRotY) * 28,
        patrolRadius: 11,
        homeX: sx,
        homeZ: sz,
      });
    }

    // Patrol guards defending the War Camp
    for (let i = 0; i < 4; i++) {
      const s = buildSoldierMesh(i % 2 === 0 ? '#4a6b7d' : '#a86b3a');
      const ang = (i / 4) * Math.PI * 2;
      const sx = this.campPos.x + Math.cos(ang) * 14;
      const sz = this.campPos.z + Math.sin(ang) * 14;
      s.group.position.set(sx, groundHeightAt(sx, sz), sz);
      this.scene.add(s.group);
      this.soldiers.push({
        group: s.group,
        banner: s.banner,
        baseAngle: ang,
        fleeTimer: 0,
        pos: s.group.position,
        alive: true,
        hp: 55,
        maxHp: 55,
        isElite: false,
        isCampGuard: true,
        fireCooldown: 99,
        patrolX: this.campPos.x,
        patrolZ: this.campPos.z,
        patrolRadius: 14,
        homeX: sx,
        homeZ: sz,
      });
    }

    const shadowTex = createContactShadowTexture();

    // Build BOTH Dragons (H1 & H3) simultaneously
    const makeDragonActor = (slot: 'H1' | 'H3', x: number, z: number, yaw: number): DragonActor => {
      const app = this.state.dragons()[slot];
      const rig = buildDragonRig(app);
      const pos = new THREE.Vector3(x, groundHeightAt(x, z), z);
      rig.root.position.copy(pos);

      const dShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(9.5, 9.5),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.45, depthWrite: false })
      );
      dShadow.rotation.x = -Math.PI / 2;
      dShadow.position.y = 0.08;
      rig.root.add(dShadow);

      const coneOuterGeo = new THREE.ConeGeometry(1, 1, 14, 1, true);
      coneOuterGeo.translate(0, -0.5, 0);
      coneOuterGeo.rotateX(-Math.PI / 2);
      const flameOuter = new THREE.Mesh(
        coneOuterGeo,
        new THREE.MeshBasicMaterial({
          color: app.plasmaColor,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      rig.muzzleSocket.add(flameOuter);

      const coneInnerGeo = new THREE.ConeGeometry(0.45, 0.92, 12, 1, true);
      coneInnerGeo.translate(0, -0.46, 0);
      coneInnerGeo.rotateX(-Math.PI / 2);
      const flameInner = new THREE.Mesh(
        coneInnerGeo,
        new THREE.MeshBasicMaterial({
          color: '#fff4cf',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      rig.muzzleSocket.add(flameInner);

      const flameShockRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.14, 8, 24),
        new THREE.MeshBasicMaterial({
          color: app.plasmaColor,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flameShockRing.position.z = 0.6;
      rig.muzzleSocket.add(flameShockRing);

      this.scene.add(rig.root);
      return {
        slot,
        rig,
        pos,
        spawnPos: pos.clone(),
        yaw,
        spawnYaw: yaw,
        alt: 0,
        targetAlt: 12,
        isFlying: slot === 'H3',
        isBreathing: false,
        heat: 0,
        clawTimer: 0,
        roarTimer: 0,
        flameOuter,
        flameInner,
        flameShockRing,
        shockTimer: 0,
        breathShake: 0,
        camYaw: yaw + Math.PI,
        camPitch: 0.25,
        hp: slot === 'H3' ? 180 : 260,
        maxHp: slot === 'H3' ? 180 : 260,
        alive: true,
        hitFlash: 0,
      };
    };

    this.dragons = {
      H1: makeDragonActor('H1', -10, 14, Math.PI * 0.72),
      H3: makeDragonActor('H3', 20, 4, -Math.PI * 0.65),
    };

    // Build BOTH Riders (H2 & H4) simultaneously
    const makeRiderActor = (slot: 'H2' | 'H4', mountSlot: 'H1' | 'H3', x: number, z: number, yaw: number): RiderActor => {
      const rig = buildRiderRig(this.state.riders()[slot]);
      const pos = new THREE.Vector3(x, groundHeightAt(x, z), z);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);
      return {
        slot,
        rig,
        pos,
        spawnPos: pos.clone(),
        yaw,
        spawnYaw: yaw,
        isMounted: false,
        mountSlot,
        shieldTimer: 0,
        strikeTimer: 0,
        strikeCooldown: 0,
        hp: slot === 'H4' ? 150 : 220,
        maxHp: slot === 'H4' ? 150 : 220,
        alive: true,
        hitFlash: 0,
        camYaw: yaw + Math.PI,
        camPitch: 0.22,
      };
    };

    this.riders = {
      H2: makeRiderActor('H2', 'H1', -4, 18, Math.PI * 0.78),
      H4: makeRiderActor('H4', 'H3', 24, -6, -Math.PI * 0.65),
    };

    // Roar shockwave ring
    this.roarRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.2, 32),
      new THREE.MeshBasicMaterial({ color: '#e87a2c', side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false })
    );
    this.roarRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.roarRing);

    // Ember pool
    const emberCount = 200;
    const emberPositions = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      this.emberData.push({ pos: new THREE.Vector3(0, -999, 0), vel: new THREE.Vector3(), age: 99, maxAge: 1 });
      emberPositions[i * 3 + 1] = -999;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
    this.emberPoints = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({ color: '#ffb559', size: 0.75, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.emberPoints.frustumCulled = false;
    this.scene.add(this.emberPoints);

    // Atmospheric drifting ash
    const ashCount = 260;
    const ashPos = new Float32Array(ashCount * 3);
    for (let i = 0; i < ashCount; i++) {
      ashPos[i * 3] = (Math.random() - 0.5) * 340;
      ashPos[i * 3 + 1] = Math.random() * 54;
      ashPos[i * 3 + 2] = (Math.random() - 0.5) * 340;
    }
    const ashGeo = new THREE.BufferGeometry();
    ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
    this.ashPoints = new THREE.Points(
      ashGeo,
      new THREE.PointsMaterial({ color: '#e6b894', size: 0.28, transparent: true, opacity: 0.52, depthWrite: false })
    );
    this.scene.add(this.ashPoints);

    this.uiPanes.set(this.computePaneRects(this.state.playerCount(), 100, 100));

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.sharedCam);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    this.pollGamepads(dt);
    this.updateInputsAndMovement(dt);
    this.updateEffectsAndWorld(dt);
    this.renderSplitScreen();

    // Sync lightweight UI telemetry ~10Hz
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum > 0.1) {
      this.hudSyncAccum = 0;
      this.state.playerAltitudes.set({
        H1: this.dragons.H1.alt,
        H2: this.riders.H2.pos.y,
        H3: this.dragons.H3.alt,
        H4: this.riders.H4.pos.y,
      });
      this.state.playerFlying.set({
        H1: this.dragons.H1.isFlying,
        H3: this.dragons.H3.isFlying,
      });
      this.state.playerHeat.set({
        H1: this.dragons.H1.heat,
        H3: this.dragons.H3.heat,
      });
      this.state.playerBreathing.set({
        H1: this.dragons.H1.isBreathing && this.dragons.H1.heat < 100,
        H3: this.dragons.H3.isBreathing && this.dragons.H3.heat < 100,
      });
      this.state.heatLevel.set(Math.round(this.dragons.H1.heat));
      this.state.isBreathingFlame.set(this.dragons.H1.isBreathing);
      this.state.playerMounted.set({
        H2: this.riders.H2.isMounted,
        H4: this.riders.H4.isMounted,
      });
      this.state.isMounted.set(this.riders.H2.isMounted);
      this.state.dragonGrounded.set({
        H1: this.dragons.H1.alt <= this.mountMaxAlt,
        H3: this.dragons.H3.alt <= this.mountMaxAlt,
      });
      this.state.riderDistToDragon.set({
        H2: Math.round(Math.hypot(this.riders.H2.pos.x - this.dragons.H1.pos.x, this.riders.H2.pos.z - this.dragons.H1.pos.z)),
        H4: Math.round(Math.hypot(this.riders.H4.pos.x - this.dragons.H3.pos.x, this.riders.H4.pos.z - this.dragons.H3.pos.z)),
      });
      const h1Pct = Math.round((this.dragons.H1.hp / this.dragons.H1.maxHp) * 100);
      const h2Pct = Math.round((this.riders.H2.hp / this.riders.H2.maxHp) * 100);
      const h3Pct = Math.round((this.dragons.H3.hp / this.dragons.H3.maxHp) * 100);
      const h4Pct = Math.round((this.riders.H4.hp / this.riders.H4.maxHp) * 100);
      this.state.playerHp.set({
        H1: h1Pct,
        H2: h2Pct,
        H3: h3Pct,
        H4: h4Pct,
      });
      this.state.playerAlive.set({
        H1: this.dragons.H1.alive,
        H2: this.riders.H2.alive,
        H3: this.dragons.H3.alive,
        H4: this.riders.H4.alive,
      });
      this.state.playerInCamp.set({
        H1: this.isInCamp(this.dragons.H1.pos.x, this.dragons.H1.pos.z),
        H2: this.isInCamp(this.riders.H2.pos.x, this.riders.H2.pos.z),
        H3: this.isInCamp(this.dragons.H3.pos.x, this.dragons.H3.pos.z),
        H4: this.isInCamp(this.riders.H4.pos.x, this.riders.H4.pos.z),
      });
      this.state.playerResting.set({ ...this.resting });
      this.state.riderHiddenInRock.set({
        H2: this.isRiderHiddenInShelter('H2'),
        H4: this.isRiderHiddenInShelter('H4'),
      });
      this.state.dragonHp.set(h1Pct);
      this.state.riderHp.set(h2Pct);
      this.state.altitude.set(this.dragons.H1.alt);
      this.state.playerPositions.set({
        H1: { x: Math.round(this.dragons.H1.pos.x), z: Math.round(this.dragons.H1.pos.z) },
        H2: { x: Math.round(this.riders.H2.pos.x), z: Math.round(this.riders.H2.pos.z) },
        H3: { x: Math.round(this.dragons.H3.pos.x), z: Math.round(this.dragons.H3.pos.z) },
        H4: { x: Math.round(this.riders.H4.pos.x), z: Math.round(this.riders.H4.pos.z) },
      });
      // Compute which players are currently inside each dragon cave (including custom caves)
      const occupants: Record<string, ('H1' | 'H2' | 'H3' | 'H4')[]> = {};
      for (const cave of this.dragonCaves) {
        const inside: ('H1' | 'H2' | 'H3' | 'H4')[] = [];
        const checkIn = (x: number, z: number): boolean => {
          if (Math.abs(x - cave.x) > 34 || Math.abs(z - cave.z) > 34) return false;
          const { lx, lz } = this.toSpecificCaveLocal(cave, x, z);
          return Math.abs(lx) < 17.5 && lz > -25 && lz < 18.0;
        };
        if (this.dragons.H1.alive && checkIn(this.dragons.H1.pos.x, this.dragons.H1.pos.z)) inside.push('H1');
        if (this.riders.H2.alive && !this.riders.H2.isMounted && checkIn(this.riders.H2.pos.x, this.riders.H2.pos.z)) inside.push('H2');
        if (this.dragons.H3.alive && checkIn(this.dragons.H3.pos.x, this.dragons.H3.pos.z)) inside.push('H3');
        if (this.riders.H4.alive && !this.riders.H4.isMounted && checkIn(this.riders.H4.pos.x, this.riders.H4.pos.z)) inside.push('H4');
        if (inside.length > 0) occupants[cave.id] = inside;
      }
      this.state.caveOccupants.set(occupants);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private pollGamepads(dt: number): void {
    if (!this.isBrowser || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    const connected = pads.filter((p): p is Gamepad => Boolean(p && p.connected));
    if (this.state.connectedGamepadCount() !== connected.length) {
      this.state.connectedGamepadCount.set(connected.length);
      this.state.connectedGamepadName.set(connected[0]?.id ?? null);
    }

    const blocked =
      this.state.inMainMenu() ||
      this.state.activeView() !== 'arena' ||
      this.state.radialOpen() ||
      this.state.ancientWheelOpen();

    if (blocked) {
      this.wasArenaBlocked = true;
      for (let i = 0; i < Math.min(4, connected.length); i++) {
        this.prevGamepadButtons[i] = connected[i].buttons.map((b) => Boolean(b?.pressed));
      }
      return;
    }

    if (this.wasArenaBlocked) {
      this.wasArenaBlocked = false;
      this.gpArenaLockTimer = 0.24;
      for (let i = 0; i < Math.min(4, connected.length); i++) {
        this.prevGamepadButtons[i] = connected[i].buttons.map((b) => Boolean(b?.pressed));
      }
      return;
    }

    if (this.gpArenaLockTimer > 0) this.gpArenaLockTimer = Math.max(0, this.gpArenaLockTimer - dt);

    const slots: SlotId[] = ['H1', 'H2', 'H3', 'H4'];
    const dead = (v: number) => (Math.abs(v) < 0.16 ? 0 : v);

    for (let pIdx = 0; pIdx < Math.min(4, connected.length); pIdx++) {
      const gp = connected[pIdx];
      const slot = slots[pIdx];
      if (!this.isHumanSlot(slot)) continue;
      const lx = dead(gp.axes[0] ?? 0);
      const ly = dead(gp.axes[1] ?? 0);
      const rx = dead(gp.axes[2] ?? 0);
      const ry = dead(gp.axes[3] ?? 0);
      const pressed = (i: number) => Boolean(gp.buttons[i]?.pressed);
      const prev = this.prevGamepadButtons[pIdx] ?? [];
      const just = (i: number) => this.gpArenaLockTimer <= 0 && pressed(i) && !prev[i];

      if (slot === 'H1' || slot === 'H3') {
        const d = this.dragons[slot];
        if (!d.alive) {
          this.prevGamepadButtons[pIdx] = gp.buttons.map((b) => Boolean(b?.pressed));
          continue;
        }
        d.camYaw -= rx * dt * 2.2;
        d.camPitch = THREE.MathUtils.clamp(d.camPitch + ry * dt * 1.4, -0.1, 0.85);
        this.moveDragon(d, lx, ly, dt);
        const climb = ((gp.buttons[7]?.value ?? 0) > 0.12 ? gp.buttons[7].value : 0) - ((gp.buttons[6]?.value ?? 0) > 0.12 ? gp.buttons[6].value : 0);
        if (Math.abs(climb) > 0.05) {
          if (climb > 0 && !d.isFlying) d.isFlying = true;
          d.targetAlt = THREE.MathUtils.clamp(d.targetAlt + climb * 16 * dt, 2.5, 62);
        }
        if (this.gpArenaLockTimer <= 0 && pressed(0) && d.heat < 98) {
          if (!d.isBreathing) this.startFlame(slot);
        } else if (!this.flameHoldUi[slot] && d.isBreathing && !this.keys.has(slot === 'H1' ? 'Space' : 'KeyU')) {
          this.stopFlame(slot);
        }
        if (just(1)) this.toggleFlight(slot);
        if (just(2)) this.triggerClaw(slot);
        if (just(3)) this.triggerRoar(slot);
        if (just(4)) this.state.radialOpen.set(true);
        if (just(5)) this.triggerScanPing();
        // D-Pad quick telepathy messages
        if (just(12)) this.sendQuickDpadMessage(slot, 'Útok!', 'high');
        if (just(13)) this.sendQuickDpadMessage(slot, 'Pozor, past!', 'low');
        if (just(14)) this.sendQuickDpadMessage(slot, 'Potřebuju tě tady!', 'resonant');
        if (just(15)) this.sendQuickDpadMessage(slot, 'Do jeskyně!', 'resonant');
      } else {
        const r = this.riders[slot];
        if (!r.alive) {
          this.prevGamepadButtons[pIdx] = gp.buttons.map((b) => Boolean(b?.pressed));
          continue;
        }
        r.camYaw -= rx * dt * 2.2;
        r.camPitch = THREE.MathUtils.clamp(r.camPitch + ry * dt * 1.4, -0.05, 0.82);
        this.moveRider(r, lx, ly, dt);
        if (just(0)) this.tryToggleMount(slot);
        if (just(1)) this.triggerRiderShield(slot);
        if (just(2)) this.triggerRiderStrike(slot);
        if (just(3)) {
          this.state.radialHoveredId.set('rally');
          this.state.ancientWheelOpen.set(true);
        }
        if (just(4)) this.state.radialOpen.set(true);
        if (just(5)) this.cycleRiderOrder();
        if (just(7)) this.triggerScanPing();
        // D-Pad quick telepathy messages
        if (just(12)) this.sendQuickDpadMessage(slot, 'Útok!', 'high');
        if (just(13)) this.sendQuickDpadMessage(slot, 'Obrana u tábora!', 'low');
        if (just(14)) this.sendQuickDpadMessage(slot, 'Potřebuju tě tady!', 'resonant');
        if (just(15)) this.sendQuickDpadMessage(slot, 'Ustoupit!', 'resonant');
      }
      this.prevGamepadButtons[pIdx] = gp.buttons.map((b) => Boolean(b?.pressed));
    }
  }

  private sendQuickDpadMessage(slot: SlotId, text: string, tone: 'low' | 'mid' | 'high' | 'resonant'): void {
    const isDragon = slot === 'H1' || slot === 'H3';
    const name = isDragon ? this.state.dragons()[slot].name : this.state.riders()[slot].name;
    const channel = slot === 'H1' || slot === 'H2' ? 'H1+H2' : 'H3+H4';
    this.audio.playTelepathyPing(tone);
    this.state.pushMessage(`${name} (${slot})`, channel, text, false);
    this.showDamage(`${slot}: ${text}`);
    this.subtitleTimer = 2.8;
  }

  private moveDragon(d: DragonActor, lx: number, ly: number, dt: number): void {
    if (!d.alive || (lx === 0 && ly === 0)) return;
    if (this.resting[d.slot]) this.resting[d.slot] = false;
    const speed = d.isFlying ? 32 : 14;
    const fx = -Math.sin(d.camYaw);
    const fz = -Math.cos(d.camYaw);
    const rx = Math.cos(d.camYaw);
    const rz = -Math.sin(d.camYaw);
    const mx = rx * lx - fx * ly;
    const mz = rz * lx - fz * ly;
    const len = Math.hypot(mx, mz);
    if (len < 0.01) return;
    const nx = mx / len;
    const nz = mz / len;
    d.pos.x += nx * speed * dt;
    d.pos.z += nz * speed * dt;
    d.yaw = this.dampAngle(d.yaw, Math.atan2(nx, nz), 6.5, dt);
  }

  private moveRider(r: RiderActor, lx: number, ly: number, dt: number): void {
    if (!r.alive) return;
    if (r.isMounted) {
      this.moveDragon(this.dragons[r.mountSlot], lx, ly, dt);
      return;
    }
    if (lx === 0 && ly === 0) return;
    if (this.resting[r.slot]) this.resting[r.slot] = false;
    const speed = 10.5;
    const fx = -Math.sin(r.camYaw);
    const fz = -Math.cos(r.camYaw);
    const rx = Math.cos(r.camYaw);
    const rz = -Math.sin(r.camYaw);
    const mx = rx * lx - fx * ly;
    const mz = rz * lx - fz * ly;
    const len = Math.hypot(mx, mz);
    if (len < 0.01) return;
    const nx = mx / len;
    const nz = mz / len;
    const nextX = r.pos.x + nx * speed * dt;
    const nextZ = r.pos.z + nz * speed * dt;
    r.pos.x = nextX;
    r.pos.z = nextZ;
    r.yaw = this.dampAngle(r.yaw, Math.atan2(nx, nz), 10, dt);
  }

  private updateInputsAndMovement(dt: number): void {
    const inMenu = this.state.inMainMenu();

    if (!inMenu) {
      // H1 Keyboard: WASD + C/V (always human when playing)
      let h1x = 0;
      let h1y = 0;
      if (this.keys.has('KeyA')) h1x -= 1;
      if (this.keys.has('KeyD')) h1x += 1;
      if (this.keys.has('KeyW')) h1y -= 1;
      if (this.keys.has('KeyS')) h1y += 1;
      this.moveDragon(this.dragons.H1, h1x, h1y, dt);

      let c1 = this.climbHold.H1;
      if (this.keys.has('KeyC') || this.keys.has('PageUp')) c1 += 1;
      if (this.keys.has('KeyV') || this.keys.has('PageDown')) c1 -= 1;
      if (Math.abs(c1) > 0.05) {
        if (c1 > 0 && !this.dragons.H1.isFlying) this.dragons.H1.isFlying = true;
        this.dragons.H1.targetAlt = THREE.MathUtils.clamp(this.dragons.H1.targetAlt + c1 * 16 * dt, 2.5, 62);
      }

      // H2: Keyboard if human, otherwise autonomous AI
      if (this.isHumanSlot('H2')) {
        let h2x = 0;
        let h2y = 0;
        if (this.keys.has('ArrowLeft')) h2x -= 1;
        if (this.keys.has('ArrowRight')) h2x += 1;
        if (this.keys.has('ArrowUp')) h2y -= 1;
        if (this.keys.has('ArrowDown')) h2y += 1;
        this.moveRider(this.riders.H2, h2x, h2y, dt);
      } else {
        this.updateRiderAi('H2', dt);
      }

      // H3: Keyboard if human, otherwise autonomous AI
      if (this.isHumanSlot('H3')) {
        let h3x = 0;
        let h3y = 0;
        if (this.keys.has('KeyJ')) h3x -= 1;
        if (this.keys.has('KeyL')) h3x += 1;
        if (this.keys.has('KeyI')) h3y -= 1;
        if (this.keys.has('KeyK')) h3y += 1;
        this.moveDragon(this.dragons.H3, h3x, h3y, dt);

        let c3 = this.climbHold.H3;
        if (this.keys.has('KeyN')) c3 += 1;
        if (this.keys.has('KeyM')) c3 -= 1;
        if (Math.abs(c3) > 0.05) {
          if (c3 > 0 && !this.dragons.H3.isFlying) this.dragons.H3.isFlying = true;
          this.dragons.H3.targetAlt = THREE.MathUtils.clamp(this.dragons.H3.targetAlt + c3 * 16 * dt, 2.5, 62);
        }
      } else {
        this.updateDragonAi('H3', dt);
      }

      // H4: Keyboard if human, otherwise autonomous AI
      if (this.isHumanSlot('H4')) {
        let h4x = 0;
        let h4y = 0;
        if (this.keys.has('Numpad4')) h4x -= 1;
        if (this.keys.has('Numpad6')) h4x += 1;
        if (this.keys.has('Numpad8')) h4y -= 1;
        if (this.keys.has('Numpad5')) h4y += 1;
        this.moveRider(this.riders.H4, h4x, h4y, dt);
      } else {
        this.updateRiderAi('H4', dt);
      }
    } else {
      // Lively background motion while in the main menu (keep H1 & H2 near spawn)
      this.updateDragonAi('H3', dt);
      this.updateRiderAi('H4', dt);
    }

    // Update both Dragon actors (supports landing high up on the elevated sky cave!)
    (['H1', 'H3'] as const).forEach((slot) => {
      const d = this.dragons[slot];
      if (!d.alive) {
        d.isBreathing = false;
        d.rig.root.visible = false;
        d.rig.flameLight.intensity = 0;
        (d.flameOuter.material as THREE.MeshBasicMaterial).opacity = 0;
        (d.flameInner.material as THREE.MeshBasicMaterial).opacity = 0;
        return;
      }
      d.rig.root.visible = true;
      const baseGround = groundHeightAt(d.pos.x, d.pos.z);
      const floorY = this.dragonFloorAt(d.pos.x, d.pos.z);
      const hover = Math.sin(this.elapsed * 1.4 + (slot === 'H3' ? 2 : 0)) * 0.75;
      const targetWorldY = d.isFlying ? Math.max(floorY + 2.0, baseGround + d.targetAlt + hover) : floorY;
      d.pos.y = THREE.MathUtils.damp(d.pos.y, targetWorldY, 3.6, dt);
      d.alt = Math.max(0, d.pos.y - floorY);
      d.rig.root.position.copy(d.pos);
      d.rig.root.rotation.y = d.yaw;

      const flapSpeed = d.isFlying ? 5.2 : 1.2;
      const flapAmp = d.isFlying ? 0.54 : 0.14;
      const flap = Math.sin(this.elapsed * flapSpeed + (slot === 'H3' ? 1.3 : 0)) * flapAmp;
      d.rig.leftWingPivot.rotation.z = flap + 0.14;
      d.rig.rightWingPivot.rotation.z = -flap - 0.14;

      const jaw = d.isBreathing ? 0.62 : d.roarTimer > 0 ? 0.78 : 0.06;
      d.rig.jawPivot.rotation.x = THREE.MathUtils.damp(d.rig.jawPivot.rotation.x, jaw, 10, dt);
      for (let i = 0; i < d.rig.tailSegments.length; i++) {
        d.rig.tailSegments[i].rotation.y = Math.sin(this.elapsed * 2.3 - i * 0.7) * 0.14;
      }

      if (d.clawTimer > 0) d.clawTimer = Math.max(0, d.clawTimer - dt);
      if (d.roarTimer > 0) d.roarTimer = Math.max(0, d.roarTimer - dt);

      // Flame VFX & damage
      if (d.isBreathing && d.heat < 100) {
        d.heat = Math.min(100, d.heat + this.state.flameHeatRate() * dt);
        const heat01 = d.heat / 100;
        if (d.heat >= 100) {
          this.audio.playPlasmaOverheat();
          this.showDamage(`${slot}: přehřátí plazmy!`);
          if (this.isHumanSlot(slot)) this.stopFlame(slot);
          else d.isBreathing = false;
        }
        const range = this.state.flameRange() * (0.94 + Math.sin(this.elapsed * 32) * 0.08 + heat01 * 0.14);
        const cone = this.state.flameCone() * (0.94 + Math.cos(this.elapsed * 28) * 0.08 + heat01 * 0.12);
        d.flameOuter.scale.set(cone, cone, range);
        d.flameInner.scale.set(cone * 0.56, cone * 0.56, range * 0.9);
        (d.flameOuter.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(this.elapsed * 34) * 0.12;
        (d.flameInner.material as THREE.MeshBasicMaterial).opacity = 0.8 + Math.cos(this.elapsed * 30) * 0.12;
        d.rig.flameLight.intensity = 17 + Math.sin(this.elapsed * 38) * 6 + heat01 * 6;
        d.rig.plasmaMat.emissiveIntensity = 3.2 + heat01 * 1.4 + Math.sin(this.elapsed * 36) * 0.4;
        d.rig.eyeMat.emissiveIntensity = 4.2 + heat01 * 1.2;
        d.breathShake = Math.max(d.breathShake, 0.24 + heat01 * 0.26);

        if (this.isHumanSlot(slot)) {
          this.audio.updateFlameLoopIntensity(heat01);
        }

        d.rig.muzzleSocket.getWorldPosition(_vec3A);
        d.rig.muzzleSocket.getWorldDirection(_vec3B);
        for (let k = 0; k < 6; k++) {
          const e = this.emberData.find((p) => p.age >= p.maxAge);
          if (!e) break;
          e.pos.copy(_vec3A);
          e.vel.copy(_vec3B).multiplyScalar(22 + Math.random() * 14).add(_vec3C.set((Math.random() - 0.5) * 5.2, (Math.random() - 0.5) * 5.2, (Math.random() - 0.5) * 5.2));
          e.age = 0;
          e.maxAge = 0.45 + Math.random() * 0.35;
        }
        let burnedSomething = false;
        if (this.state.towerHp() > 0 && _vec3A.distanceTo(this.tower.group.position) < range + 10) {
          this.state.towerHp.update((hp) => Math.max(0, hp - this.state.flameDps() * dt));
          this.tower.coreMat.emissiveIntensity = 5.2;
          burnedSomething = true;
        }
        // Flame burns Watchtowers
        for (const wt of this.watchtowers) {
          if (!wt.alive) continue;
          if (Math.hypot(_vec3A.x - wt.pos.x, _vec3A.z - wt.pos.z) < range + 8) {
            this.damageWatchtower(wt, this.state.flameDps() * dt, slot, true);
            burnedSomething = true;
          }
        }
        // Flame damages nearby soldiers & elite champions
        for (const s of this.soldiers) {
          if (!s.alive) continue;
          if (_vec3A.distanceTo(s.pos) < range + 3) {
            this.damageSoldier(s, this.state.flameDps() * dt, slot, true);
            burnedSomething = true;
          }
        }
        // Flame burns colossal Shruikan
        if (this.shruikan?.alive && _vec3A.distanceTo(this.shruikan.pos) < range + 12) {
          this.damageShruikan(this.state.flameDps() * dt, slot, true);
          burnedSomething = true;
        }
        if (burnedSomething && this.isHumanSlot(slot)) {
          this.audio.playPlasmaSizzle();
        }
      } else {
        d.heat = Math.max(0, d.heat - 24 * dt);
        (d.flameOuter.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
          (d.flameOuter.material as THREE.MeshBasicMaterial).opacity,
          0,
          12,
          dt
        );
        (d.flameInner.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
          (d.flameInner.material as THREE.MeshBasicMaterial).opacity,
          0,
          12,
          dt
        );
        d.rig.flameLight.intensity = THREE.MathUtils.damp(d.rig.flameLight.intensity, 0, 10, dt);
        d.rig.plasmaMat.emissiveIntensity = THREE.MathUtils.damp(d.rig.plasmaMat.emissiveIntensity, 2.2, 8, dt);
        d.rig.eyeMat.emissiveIntensity = THREE.MathUtils.damp(d.rig.eyeMat.emissiveIntensity, 3.0, 8, dt);
        d.breathShake = Math.max(0, d.breathShake - dt * 1.9);
      }

      // Muzzle plasma shockwave ring animation
      if (d.shockTimer > 0) {
        d.shockTimer = Math.max(0, d.shockTimer - dt);
        const progress = 1 - d.shockTimer / 0.36;
        d.flameShockRing.scale.setScalar(0.6 + progress * 3.4);
        (d.flameShockRing.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.85;
      } else {
        (d.flameShockRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    });

    // Update both Rider actors
    (['H2', 'H4'] as const).forEach((slot) => {
      const r = this.riders[slot];
      if (!r.alive) {
        r.isMounted = false;
        r.rig.root.visible = false;
        return;
      }
      r.rig.root.visible = true;
      if (r.isMounted) {
        const d = this.dragons[r.mountSlot];
        d.rig.saddleSocket.getWorldPosition(_vec3A);
        r.rig.root.position.copy(_vec3A);
        r.rig.root.rotation.y = d.yaw;
        r.rig.leftLeg.rotation.x = -0.65;
        r.rig.rightLeg.rotation.x = -0.65;
      } else {
        r.pos.y = this.riderFloorAt(r.pos.x, r.pos.z, r.pos.y);
        r.rig.root.position.copy(r.pos);
        r.rig.root.rotation.y = r.yaw;
        r.rig.leftLeg.rotation.x = Math.sin(this.elapsed * 2) * 0.08;
        r.rig.rightLeg.rotation.x = -Math.sin(this.elapsed * 2) * 0.08;
      }
      r.rig.cloakPivot.rotation.x = 0.14 + Math.sin(this.elapsed * 3.0) * 0.1;
      if (r.strikeCooldown > 0) r.strikeCooldown = Math.max(0, r.strikeCooldown - dt);
      if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt);
      if (r.strikeTimer > 0) {
        r.strikeTimer = Math.max(0, r.strikeTimer - dt);
        const swing = Math.sin((1 - r.strikeTimer / 0.36) * Math.PI);
        r.rig.weaponPivot.rotation.x = swing * 1.45;
        r.rig.weaponPivot.rotation.z = -swing * 0.55;
      } else {
        r.rig.weaponPivot.rotation.x = THREE.MathUtils.damp(r.rig.weaponPivot.rotation.x, 0, 12, dt);
        r.rig.weaponPivot.rotation.z = THREE.MathUtils.damp(r.rig.weaponPivot.rotation.z, 0, 12, dt);
      }
      if (r.shieldTimer > 0) {
        r.shieldTimer = Math.max(0, r.shieldTimer - dt);
        (r.rig.shieldMesh.material as THREE.MeshBasicMaterial).opacity = 0.55;
        r.rig.shieldMesh.rotation.y += dt * 1.4;
      } else {
        (r.rig.shieldMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    });
  }

  private updateEffectsAndWorld(dt: number): void {
    // Primary anchor follows active human player so sky, clouds, ash, shadows & terrain extend infinitely
    const anchors = this.getChunkAnchors();
    const anchor = anchors[0] ?? { x: 0, z: 0 };

    // Stream procedural terrain chunks infinitely around every active player cluster
    this.updateInfiniteChunks(anchors);

    // Keep sky dome, clouds, and shadow camera centered around the player infinitely
    if (this.skyDome) {
      this.skyDome.position.set(anchor.x, 0, anchor.z);
    }
    if (this.cloudGroup) {
      this.cloudGroup.position.set(anchor.x, 0, anchor.z);
      this.cloudGroup.rotation.y += dt * 0.008;
    }
    if (this.keyLight) {
      this.keyLight.position.set(anchor.x + 80, 95, anchor.z + 60);
      this.keyLight.target.position.set(anchor.x, 0, anchor.z);
      this.keyLight.target.updateMatrixWorld();
    }

    // Scroll lava glow
    if (this.lavaTex) {
      this.lavaTex.offset.x += dt * 0.02;
      this.lavaTex.offset.y += dt * 0.015;
    }

    // Rotate core & egg subtle float
    this.coreMesh.rotation.y += dt * 0.9;
    this.coreMesh.position.y = groundHeightAt(this.coreHomePos.x, this.coreHomePos.z) + 4.5 + Math.sin(this.elapsed * 2.0) * 0.5;

    // Ember particles
    const posAttr = this.emberPoints.geometry.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < this.emberData.length; i++) {
      const e = this.emberData[i];
      if (e.age < e.maxAge) {
        e.age += dt;
        e.pos.addScaledVector(e.vel, dt);
        e.vel.y += 2.2 * dt;
        posAttr.setXYZ(i, e.pos.x, e.pos.y, e.pos.z);
      } else {
        posAttr.setXYZ(i, 0, -999, 0);
      }
    }
    posAttr.needsUpdate = true;

    // Drifting ash (follows anchor seamlessly across infinite world)
    this.ashPoints.position.set(anchor.x, 0, anchor.z);
    const ashAttr = this.ashPoints.geometry.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < ashAttr.count; i++) {
      let y = ashAttr.getY(i) - dt * 0.65;
      if (y < 0.2) y = 52;
      ashAttr.setY(i, y);
    }
    ashAttr.needsUpdate = true;

    // Roar shockwave
    if (this.roarRingScale > 0) {
      this.roarRingScale += dt * 36;
      this.roarRing.scale.setScalar(this.roarRingScale);
      const mat = this.roarRing.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, mat.opacity - dt * 0.75);
      if (mat.opacity <= 0.01) this.roarRingScale = 0;
    }

    // Animate glowing rune obelisk rings
    for (const ring of this.obeliskRings) {
      ring.rotation.z += dt * 0.9;
    }

    // Dragon-only Galbatorix oath proximity & 10-quest tracker
    this.updateGalbatorixQuests(dt);

    // Shruikan — colossal black dragon soaring over Galbatorix's Castle
    this.updateShruikan(dt);

    // Bond sight: each dragon always sees their bonded rider anywhere in the world
    this.updateRiderBondSight(dt);

    // Soldiers patrol around citadel, watchtowers, or war camp & fire retaliation bolts
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      if (s.fleeTimer > 0) {
        s.fleeTimer -= dt;
      }
      const tx = s.patrolX + Math.cos(s.baseAngle + this.elapsed * (s.isElite ? 0.34 : 0.22)) * s.patrolRadius;
      const tz = s.patrolZ + Math.sin(s.baseAngle + this.elapsed * (s.isElite ? 0.34 : 0.22)) * s.patrolRadius;
      s.pos.x = THREE.MathUtils.damp(s.pos.x, tx, 2.2, dt);
      s.pos.z = THREE.MathUtils.damp(s.pos.z, tz, 2.2, dt);
      s.pos.y = groundHeightAt(s.pos.x, s.pos.z);

      if (!s.isCampGuard && !this.state.inMainMenu()) {
        s.fireCooldown = Math.max(0, s.fireCooldown - dt);
        if (s.fireCooldown <= 0 && s.fleeTimer <= 0) {
          const target = this.pickEnemyTarget(s.pos.x, s.pos.z, s.isElite ? 34 : 26);
          if (target) {
            s.fireCooldown = s.isElite ? 2.6 : 3.6;
            const start = new THREE.Vector3(s.pos.x, s.pos.y + (s.isElite ? 2.4 : 1.7), s.pos.z);
            const aim = target.pos.clone().add(_vec3C.set(0, 1.8, 0));
            const dir = aim.sub(start).normalize();
            const bolt = new THREE.Mesh(
              new THREE.SphereGeometry(s.isElite ? 0.38 : 0.28, 6, 6),
              new THREE.MeshBasicMaterial({ color: s.isElite ? '#ff4f38' : '#e88b45' })
            );
            bolt.position.copy(start);
            this.scene.add(bolt);
            this.projectiles.push({
              mesh: bolt,
              vel: dir.multiplyScalar(s.isElite ? 32 : 26),
              ttl: 2.2,
              friendly: false,
              owner: 'soldier',
              damage: s.isElite ? 14 : 9,
            });
          }
        }
      }
    }

    // Elevated sky cave dragon breeding & hatchling flight
    this.updateDragonBreeding(dt);

    // Camp rest healing, rapid cooling & warm sanctuary glow
    this.updateCampRest(dt);

    // Active destructible Watchtowers defense
    for (const wt of this.watchtowers) {
      if (!wt.alive) continue;
      wt.coreMesh.rotation.y += dt * 1.6;
      wt.coreMat.emissiveIntensity = THREE.MathUtils.damp(wt.coreMat.emissiveIntensity, 2.6, 4, dt);
      wt.fireCooldown = Math.max(0, wt.fireCooldown - dt);
      const wtTarget = this.pickEnemyTarget(wt.pos.x, wt.pos.z, 76);
      if (wtTarget) {
        wt.turretHead.lookAt(wtTarget.pos.x, wtTarget.pos.y + 2, wtTarget.pos.z);
        if (wt.fireCooldown <= 0 && !this.state.inMainMenu()) {
          wt.fireCooldown = 3.8;
          const start = new THREE.Vector3(wt.pos.x, wt.pos.y + 21, wt.pos.z);
          const dir = wtTarget.pos.clone().add(_vec3C.set(0, 2.2, 0)).sub(start).normalize();
          const bolt = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.18, 2.9, 5),
            new THREE.MeshBasicMaterial({ color: '#ff6f3a' })
          );
          bolt.position.copy(start);
          bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          this.scene.add(bolt);
          this.projectiles.push({
            mesh: bolt,
            vel: dir.multiplyScalar(32),
            ttl: 3.1,
            friendly: false,
            owner: 'watchtower',
            damage: 18,
          });
        }
      }
    }

    // Citadel Tower defense (stronger, faster, twin spread below 700 HP; respects camp rest)
    if (this.state.towerHp() > 0) {
      const h1Valid = this.dragons.H1.alive && !(this.resting.H1 && this.isInCamp(this.dragons.H1.pos.x, this.dragons.H1.pos.z));
      const h3Valid = this.dragons.H3.alive && !(this.resting.H3 && this.isInCamp(this.dragons.H3.pos.x, this.dragons.H3.pos.z));
      const towerTarget = h1Valid ? this.dragons.H1 : h3Valid ? this.dragons.H3 : null;
      if (towerTarget) {
        this.tower.turretHead.lookAt(towerTarget.pos.x, towerTarget.pos.y + 2, towerTarget.pos.z);
      }
      this.tower.coreMesh.rotation.y += dt * 1.1;
      this.tower.coreMat.emissiveIntensity = THREE.MathUtils.damp(this.tower.coreMat.emissiveIntensity, 2.2, 4, dt);
      this.towerFireCooldown -= dt;
      if (towerTarget && this.towerFireCooldown <= 0 && !this.state.inMainMenu()) {
        this.towerFireCooldown = 3.4;
        this.spawnHarpoonBolt(towerTarget.pos, 0);
        if (this.state.towerHp() < 700) {
          this.spawnHarpoonBolt(towerTarget.pos, 0.11);
          this.spawnHarpoonBolt(towerTarget.pos, -0.11);
        }
      }
    }

    // Projectiles with team-aware hits against Tower, Watchtowers, Riders, Dragons & Soldiers
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.ttl -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      let hit = false;

      const isAllyOwner = p.owner === 'H1' || p.owner === 'H2';
      const isEnemyOwner = p.owner === 'H3' || p.owner === 'H4';
      const isStructureOwner = p.owner === 'tower' || p.owner === 'watchtower' || p.owner === 'soldier' || p.owner === 'shruikan';

      // Hit Citadel Tower
      if (!isStructureOwner && this.state.towerHp() > 0 && Math.hypot(p.mesh.position.x - this.towerPos.x, p.mesh.position.z - this.towerPos.z) < 8.5) {
        this.state.towerHp.update((hp) => Math.max(0, hp - p.damage));
        this.tower.coreMat.emissiveIntensity = 4.6;
        this.showDamage(`Věž -${p.damage}`);
        this.audio.playClawHit();
        hit = true;
      }

      // Hit Watchtowers
      if (!hit && !isStructureOwner) {
        for (const wt of this.watchtowers) {
          if (!wt.alive) continue;
          if (Math.hypot(p.mesh.position.x - wt.pos.x, p.mesh.position.z - wt.pos.z) < 6.4 && Math.abs(p.mesh.position.y - (wt.pos.y + 10)) < 14) {
            this.damageWatchtower(wt, p.damage, p.owner, false);
            hit = true;
            break;
          }
        }
      }

      // Hit Shruikan
      if (!hit && !isStructureOwner && this.shruikan?.alive) {
        const sd = Math.hypot(p.mesh.position.x - this.shruikan.pos.x, p.mesh.position.z - this.shruikan.pos.z);
        const sdy = Math.abs(p.mesh.position.y - (this.shruikan.pos.y + 5.5));
        if (sd < 9.5 && sdy < 9.5) {
          this.damageShruikan(p.damage, p.owner, false);
          hit = true;
        }
      }

      // Hit opposing Riders
      if (!hit) {
        const targetRiderSlots: ('H2' | 'H4')[] =
          p.owner === 'shruikan' ? ['H2', 'H4'] : isAllyOwner ? ['H4'] : isEnemyOwner ? ['H2'] : isStructureOwner ? ['H2'] : ['H2', 'H4'];
        for (const rSlot of targetRiderSlots) {
          const target = this.riders[rSlot];
          if (!target.alive || target.isMounted) continue;
          const d = Math.hypot(p.mesh.position.x - target.pos.x, p.mesh.position.z - target.pos.z);
          const dy = Math.abs(p.mesh.position.y - (target.pos.y + 1.5));
          if (d < 2.6 && dy < 3.2) {
            this.applyDamageToRider(rSlot, p.damage, p.owner);
            hit = true;
            break;
          }
        }
      }

      // Hit opposing Dragons
      if (!hit) {
        const targetDragonSlots: ('H1' | 'H3')[] =
          p.owner === 'shruikan' ? ['H1', 'H3'] : isAllyOwner ? ['H3'] : isEnemyOwner ? ['H1'] : isStructureOwner ? ['H1'] : ['H1', 'H3'];
        for (const dSlot of targetDragonSlots) {
          const target = this.dragons[dSlot];
          if (!target.alive) continue;
          const d = Math.hypot(p.mesh.position.x - target.pos.x, p.mesh.position.z - target.pos.z);
          const dy = Math.abs(p.mesh.position.y - (target.pos.y + 3.0));
          if (d < 5.2 && dy < 4.5) {
            this.applyDamageToDragon(dSlot, p.damage, p.owner);
            hit = true;
            break;
          }
        }
      }

      // Hit patrolling soldiers & elite guards
      if (!hit && !isStructureOwner) {
        for (const s of this.soldiers) {
          if (!s.alive) continue;
          if (p.mesh.position.distanceTo(s.pos) < (s.isElite ? 3.2 : 2.5)) {
            this.damageSoldier(s, p.damage, p.owner, false);
            hit = true;
            break;
          }
        }
      }

      if (hit || p.ttl <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Ping beacons
    for (let i = this.beacons.length - 1; i >= 0; i--) {
      const b = this.beacons[i];
      b.ttl -= dt;
      const ratio = Math.max(0, b.ttl / b.maxTtl);
      b.group.children.forEach((ch) => {
        if (ch instanceof THREE.Mesh && ch.material instanceof THREE.MeshBasicMaterial) {
          ch.material.opacity = ratio * 0.65;
        }
      });
      if (b.ttl <= 0) {
        this.scene.remove(b.group);
        this.beacons.splice(i, 1);
      }
    }

    if (this.damageBannerTimer > 0) {
      this.damageBannerTimer -= dt;
      if (this.damageBannerTimer <= 0) this.state.lastDamageBanner.set(null);
    }
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.state.activeSubtitle.set(null);
    }
  }

  private renderSplitScreen(): void {
    const size = new THREE.Vector2();
    this.renderer.getSize(size);
    const w = size.x;
    const h = size.y;

    if (this.state.inMainMenu()) {
      if (this.galbatorixGroup) this.galbatorixGroup.visible = false;
      if (this.questBeaconGroup) this.questBeaconGroup.visible = false;
      if (this.riderBondMarkers) {
        this.riderBondMarkers.H1.group.visible = false;
        this.riderBondMarkers.H3.group.visible = false;
      }
      // Sweeping cinematic backdrop camera over the living 3D world
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.setScissor(0, 0, w, h);
      this.sharedCam.aspect = w / h;
      this.sharedCam.updateProjectionMatrix();
      const ang = this.elapsed * 0.14;
      this.sharedCam.position.set(Math.cos(ang) * 52, 22 + Math.sin(ang * 0.7) * 4, Math.sin(ang) * 52);
      this.sharedCam.lookAt(4, 5, -6);
      this.renderer.render(this.scene, this.sharedCam);
      return;
    }

    const hasActiveQuest = this.state.activeGalbatorixQuest() !== null;
    const panes = this.computePaneRects(this.state.playerCount(), w, h);
    for (const pane of panes) {
      const isDragonPane = pane.slot === 'H1' || pane.slot === 'H3';
      if (this.galbatorixGroup) this.galbatorixGroup.visible = isDragonPane;
      if (this.questBeaconGroup) this.questBeaconGroup.visible = isDragonPane && hasActiveQuest;
      if (this.riderBondMarkers) {
        this.riderBondMarkers.H1.group.visible = pane.slot === 'H1' && this.riders.H2.alive && !this.riders.H2.isMounted;
        this.riderBondMarkers.H3.group.visible = pane.slot === 'H3' && this.riders.H4.alive && !this.riders.H4.isMounted;
      }
      this.renderer.setViewport(pane.x, pane.y, pane.w, pane.h);
      this.renderer.setScissor(pane.x, pane.y, pane.w, pane.h);
      this.sharedCam.aspect = Math.max(0.2, pane.w / Math.max(1, pane.h));
      this.sharedCam.updateProjectionMatrix();
      this.aimCameraForSlot(pane.slot);
      this.renderer.render(this.scene, this.sharedCam);
    }
  }

  private updateRiderBondSight(dt: number): void {
    if (!this.dragons || !this.riders || !this.riderBondMarkers) return;
    const pairs: { dSlot: 'H1' | 'H3'; rSlot: 'H2' | 'H4' }[] = [
      { dSlot: 'H1', rSlot: 'H2' },
      { dSlot: 'H3', rSlot: 'H4' },
    ];
    const sightText: Record<'H1' | 'H3', string> = { H1: '', H3: '' };
    const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

    for (const { dSlot, rSlot } of pairs) {
      const d = this.dragons[dSlot];
      const r = this.riders[rSlot];
      const marker = this.riderBondMarkers[dSlot];
      const rName = this.state.riders()[rSlot].name;

      marker.group.position.set(r.pos.x, r.pos.y, r.pos.z);
      marker.diamond.rotation.y += dt * 2.2;
      marker.diamond.position.y = 5.2 + Math.sin(this.elapsed * 3.0) * 0.55;
      marker.ring.rotation.z -= dt * 1.1;

      if (!r.alive) {
        sightText[dSlot] = `${rName} · PADL`;
        continue;
      }
      if (r.isMounted) {
        sightText[dSlot] = `${rName} · na hřbetě`;
        continue;
      }
      const dx = r.pos.x - d.pos.x;
      const dz = r.pos.z - d.pos.z;
      const dist = Math.round(Math.hypot(dx, dz));
      const worldAngle = Math.atan2(dx, -dz);
      const lookAngle = Math.atan2(-Math.sin(d.camYaw), Math.cos(d.camYaw));
      const rel = worldAngle - lookAngle;
      const norm = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
      const hidden = this.isRiderHiddenInShelter(rSlot);
      sightText[dSlot] = hidden
        ? `${rName} · skála ${arrows[norm]} ${dist} m`
        : `${rName} ${arrows[norm]} ${dist} m`;
    }
    this.state.dragonRiderSight.set(sightText);
  }

  private aimCameraForSlot(slot: SlotId): void {
    if (slot === 'H1' || slot === 'H3') {
      const d = this.dragons[slot];
      const dist = 22;
      _camTarget.set(d.pos.x, d.pos.y + 3.8, d.pos.z);
      _desiredCamPos.set(
        _camTarget.x + Math.sin(d.camYaw) * Math.cos(d.camPitch) * dist,
        _camTarget.y + Math.sin(d.camPitch) * dist + 1.8,
        _camTarget.z + Math.cos(d.camYaw) * Math.cos(d.camPitch) * dist
      );
    } else {
      const r = this.riders[slot];
      const focus = r.isMounted ? this.dragons[r.mountSlot].pos : r.pos;
      const dist = r.isMounted ? 20 : 12;
      _camTarget.set(focus.x, focus.y + (r.isMounted ? 4.2 : 2.1), focus.z);
      _desiredCamPos.set(
        _camTarget.x + Math.sin(r.camYaw) * Math.cos(r.camPitch) * dist,
        _camTarget.y + Math.sin(r.camPitch) * dist + 1.4,
        _camTarget.z + Math.cos(r.camYaw) * Math.cos(r.camPitch) * dist
      );
    }
    const minY = groundHeightAt(_desiredCamPos.x, _desiredCamPos.z) + 1.8;
    if (_desiredCamPos.y < minY) _desiredCamPos.y = minY;
    // Apply subtle plasma breath tremor to the breathing dragon (and its mounted rider)
    const shakeSource =
      slot === 'H1' || slot === 'H3'
        ? this.dragons[slot].breathShake
        : this.riders[slot].isMounted
          ? this.dragons[this.riders[slot].mountSlot].breathShake * 0.8
          : 0;
    if (shakeSource > 0.01) {
      const amp = shakeSource * 0.42;
      _desiredCamPos.x += Math.sin(this.elapsed * 53) * amp;
      _desiredCamPos.y += Math.cos(this.elapsed * 61) * amp;
    }
    this.sharedCam.position.copy(_desiredCamPos);
    this.sharedCam.lookAt(_camTarget);
  }

  private dampAngle(current: number, target: number, lambda: number, dt: number): number {
    const diff = ((target - current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return current + diff * (1 - Math.exp(-lambda * dt));
  }

  private spawnBeacon(x: number, z: number, color: string): void {
    const group = new THREE.Group();
    const y = groundHeightAt(x, z);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.45, 58, 8, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    pillar.position.set(x, y + 29, z);
    group.add(pillar);
    this.scene.add(group);
    this.beacons.push({ group, ttl: 12, maxTtl: 12 });
  }

  private spawnHarpoonBolt(targetPos: THREE.Vector3, spreadYaw = 0): void {
    const start = new THREE.Vector3(this.towerPos.x, groundHeightAt(this.towerPos.x, this.towerPos.z) + 17, this.towerPos.z);
    const dir = targetPos.clone().add(_vec3C.set(0, 2.5, 0)).sub(start).normalize();
    if (spreadYaw !== 0) {
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadYaw).normalize();
    }
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, 4.0, 5),
      new THREE.MeshBasicMaterial({ color: '#ff6e42' })
    );
    mesh.position.copy(start);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, vel: dir.multiplyScalar(38), ttl: 3.6, friendly: false, owner: 'tower', damage: 22 });
  }

  private spawnPlasmaIgnitionBurst(slot: 'H1' | 'H3'): void {
    const d = this.dragons[slot];
    d.shockTimer = 0.36;
    d.breathShake = Math.max(d.breathShake, 0.72);
    d.rig.flameLight.intensity = 28;
    d.rig.muzzleSocket.getWorldPosition(_vec3A);
    d.rig.muzzleSocket.getWorldDirection(_vec3B);
    for (let k = 0; k < 14; k++) {
      const e = this.emberData.find((p) => p.age >= p.maxAge);
      if (!e) break;
      e.pos.copy(_vec3A);
      e.vel.copy(_vec3B).multiplyScalar(16 + Math.random() * 18).add(_vec3C.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9));
      e.age = 0;
      e.maxAge = 0.4 + Math.random() * 0.35;
    }
  }

  private firePlasmaBurst(slot: 'H1' | 'H3'): void {
    const d = this.dragons[slot];
    if (!d.alive) return;
    d.rig.muzzleSocket.getWorldPosition(_vec3A);
    d.rig.muzzleSocket.getWorldDirection(_vec3B);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 12),
      new THREE.MeshBasicMaterial({ color: this.state.dragons()[slot].plasmaColor })
    );
    mesh.position.copy(_vec3A);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, vel: _vec3B.clone().multiplyScalar(42), ttl: 2.2, friendly: true, owner: slot, damage: 85 });
    this.spawnPlasmaIgnitionBurst(slot);
    this.audio.playFlameBurst();
  }

  private showDamage(text: string): void {
    this.state.lastDamageBanner.set(text);
    this.damageBannerTimer = 1.2;
  }

  // Controls
  startFlame(slot: 'H1' | 'H3'): void {
    const d = this.dragons[slot];
    if (!d.alive || d.heat >= 98) return;
    const wasOff = !d.isBreathing;
    this.flameHoldUi[slot] = true;
    d.isBreathing = true;
    if (wasOff) {
      this.spawnPlasmaIgnitionBurst(slot);
      this.audio.playPlasmaIgnite();
    }
    this.audio.startFlameLoop();
  }

  private updateDragonAi(slot: 'H1' | 'H3', dt: number): void {
    const d = this.dragons[slot];
    if (!d.alive) return;
    const ai = this.dragonAi[slot];
    ai.fireCooldown = Math.max(0, ai.fireCooldown - dt);
    ai.roarCooldown = Math.max(0, ai.roarCooldown - dt);

    // Solo breeding assist: if player H1 waits inside elevated sky cave with opposite-gender pair, steer H3 there!
    if (
      slot === 'H3' &&
      !this.state.inMainMenu() &&
      this.dragons.H1.alive &&
      this.state.isSecretDragonPair() &&
      this.soloCaveWaitTimer > 1.8
    ) {
      const nest = this.caveLocalToWorld(3.0, -5.0);
      const dxC = nest.x - d.pos.x;
      const dzC = nest.z - d.pos.z;
      const distC = Math.hypot(dxC, dzC);
      if (distC > 6.5) {
        d.isFlying = true;
        d.targetAlt = CAVE_ELEVATION + 2;
        const speed = 22;
        d.pos.x += (dxC / distC) * speed * dt;
        d.pos.z += (dzC / distC) * speed * dt;
        d.yaw = this.dampAngle(d.yaw, Math.atan2(dxC, dzC), 4.0, dt);
      } else {
        d.isFlying = false;
        d.targetAlt = 0;
        const faceH1 = Math.atan2(this.dragons.H1.pos.x - d.pos.x, this.dragons.H1.pos.z - d.pos.z);
        d.yaw = this.dampAngle(d.yaw, faceH1, 3.0, dt);
      }
      return;
    }

    if (ai.flameTimer > 0) {
      ai.flameTimer -= dt;
      if (ai.flameTimer <= 0 || d.heat >= 85) {
        ai.flameTimer = 0;
        d.isBreathing = false;
      }
    }

    if (ai.restTimer > 0) {
      ai.restTimer -= dt;
      d.isFlying = false;
      d.targetAlt = 0;
      d.isBreathing = false;
      // Gently turn toward the citadel while resting
      const toTowerYaw = Math.atan2(this.towerPos.x - d.pos.x, this.towerPos.z - d.pos.z);
      d.yaw = this.dampAngle(d.yaw, toTowerYaw, 1.1, dt);
      if (ai.restTimer <= 0) {
        ai.waypointIdx = (ai.waypointIdx + 1) % this.aiWaypoints.length;
      }
      return;
    }

    const wp = this.aiWaypoints[ai.waypointIdx];
    const dx = wp.x - d.pos.x;
    const dz = wp.z - d.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 10) {
      if (wp.rest) {
        ai.restTimer = 7 + Math.random() * 5;
        d.isFlying = false;
        d.targetAlt = wp.alt > 2 ? CAVE_ELEVATION : 0;
        return;
      }
      ai.waypointIdx = (ai.waypointIdx + 1) % this.aiWaypoints.length;
    }

    d.isFlying = wp.alt > 2 || dist > 18;
    d.targetAlt = d.isFlying ? Math.max(8, wp.alt) : 0;

    const speed = d.isFlying ? 17.5 : 8.5;
    if (dist > 0.5) {
      const nx = dx / dist;
      const nz = dz / dist;
      d.pos.x += nx * speed * dt;
      d.pos.z += nz * speed * dt;
      d.yaw = this.dampAngle(d.yaw, Math.atan2(nx, nz), 3.4, dt);
    }

    // Combat behavior: H3 aggressively hunts players (H1/H2) when nearby, or assaults Citadel
    if (!this.state.inMainMenu()) {
      if (slot === 'H3') {
        const playerTarget = this.pickEnemyTarget(d.pos.x, d.pos.z, 54);
        if (playerTarget && ai.fireCooldown <= 0) {
          ai.fireCooldown = 3.0 + Math.random() * 1.4;
          d.rig.muzzleSocket.getWorldPosition(_vec3A);
          this.spawnAiPlasmaShot(_vec3A, playerTarget.pos, this.state.dragons().H3.plasmaColor, 34, 'H3');
          if (Math.hypot(playerTarget.pos.x - d.pos.x, playerTarget.pos.z - d.pos.z) < 28 && d.heat < 70) {
            d.isBreathing = true;
            ai.flameTimer = 1.9;
          }
        }
      } else if (this.state.towerHp() > 0) {
        const towerDist = Math.hypot(this.towerPos.x - d.pos.x, this.towerPos.z - d.pos.z);
        if (towerDist < 48 && ai.fireCooldown <= 0) {
          ai.fireCooldown = 4.2 + Math.random() * 2.5;
          d.rig.muzzleSocket.getWorldPosition(_vec3A);
          this.spawnAiPlasmaShot(_vec3A, this.towerPos, this.state.dragons()[slot].plasmaColor, 40, slot);
          if (towerDist < 34 && d.heat < 60) {
            d.isBreathing = true;
            ai.flameTimer = 1.6;
          }
        }
      }
    }

    // Occasional silent roar shockwave for living atmosphere
    if (ai.roarCooldown <= 0 && !this.state.inMainMenu() && d.alt < 20) {
      ai.roarCooldown = 24 + Math.random() * 14;
      d.roarTimer = 1.0;
      this.roarRingScale = 1;
      this.roarRing.position.set(d.pos.x, d.pos.y + 0.5, d.pos.z);
      (this.roarRing.material as THREE.MeshBasicMaterial).opacity = 0.72;
      this.soldiers.forEach((s) => (s.fleeTimer = 2.0));
    }
  }

  private updateRiderAi(slot: 'H2' | 'H4', dt: number): void {
    const r = this.riders[slot];
    if (!r.alive) return;
    const d = this.dragons[r.mountSlot];
    const ai = this.riderAi[slot];
    ai.mountCooldown = Math.max(0, ai.mountCooldown - dt);
    ai.strikeCooldown = Math.max(0, ai.strikeCooldown - dt);
    ai.shieldCooldown = Math.max(0, ai.shieldCooldown - dt);

    if (r.isMounted) {
      ai.rideTimer += dt;
      // Dismount gently once dragon lands after a ride
      if (!d.alive || (ai.rideTimer > 14 && d.alt <= this.mountMaxAlt && Math.random() < dt * 0.25)) {
        r.isMounted = false;
        ai.rideTimer = 0;
        ai.mountCooldown = 10 + Math.random() * 6;
        const sx = d.pos.x + Math.cos(d.yaw) * 3.4;
        const sz = d.pos.z - Math.sin(d.yaw) * 3.4;
        r.pos.set(sx, this.riderFloorAt(sx, sz, d.pos.y), sz);
      }
      return;
    }

    // Decide steering target: duel rival rider actively during play, otherwise stick near dragon / patrol
    const enemySlot: 'H2' | 'H4' = slot === 'H2' ? 'H4' : 'H2';
    const enemyRider = this.riders[enemySlot];
    const enemyDragon = this.dragons[slot === 'H2' ? 'H3' : 'H1'];
    const enemyRiderHidden = this.isRiderHiddenInShelter(enemySlot);
    const distToEnemyRider = Math.hypot(enemyRider.pos.x - r.pos.x, enemyRider.pos.z - r.pos.z);
    const distToEnemyDragon = Math.hypot(enemyDragon.pos.x - r.pos.x, enemyDragon.pos.z - r.pos.z);
    const distToDragon = Math.hypot(d.pos.x - r.pos.x, d.pos.z - r.pos.z);

    let tx = r.pos.x;
    let tz = r.pos.z;
    let desiredStop = 5.2;
    let fightingEnemy = false;

    if (!this.state.inMainMenu() && enemyRider.alive && !enemyRider.isMounted && !enemyRiderHidden && distToEnemyRider <= 58) {
      // Active Rider vs Rider duel!
      tx = enemyRider.pos.x;
      tz = enemyRider.pos.z;
      desiredStop = 5.5;
      fightingEnemy = true;
    } else if (!this.state.inMainMenu() && enemyDragon.alive && enemyDragon.alt <= 8 && distToEnemyDragon <= 40) {
      tx = enemyDragon.pos.x;
      tz = enemyDragon.pos.z;
      desiredStop = 10.5;
      fightingEnemy = true;
    } else if (d.alive && d.alt <= this.mountMaxAlt && distToDragon <= 42) {
      tx = d.pos.x;
      tz = d.pos.z;
      desiredStop = ai.mountCooldown <= 0 ? 4.2 : 7.5;
      if (ai.mountCooldown <= 0 && distToDragon <= this.mountMaxDist - 0.5 && d.alt <= this.mountMaxAlt) {
        r.isMounted = true;
        ai.rideTimer = 0;
        return;
      }
    } else {
      ai.wanderAngle += dt * 0.35;
      const anchorX = slot === 'H2' ? this.campPos.x : 12;
      const anchorZ = slot === 'H2' ? this.campPos.z : -10;
      tx = anchorX + Math.cos(ai.wanderAngle) * 16;
      tz = anchorZ + Math.sin(ai.wanderAngle) * 14;
      desiredStop = 1.5;
    }

    const dx = tx - r.pos.x;
    const dz = tz - r.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > desiredStop) {
      let nx = dx / dist;
      let nz = dz / dist;
      // Steer around the molten lava lake
      const lx = r.pos.x - this.lavaCenter.x;
      const lz = r.pos.z - this.lavaCenter.z;
      const lDist = Math.hypot(lx, lz);
      if (lDist < 34 && lDist > 0.1) {
        nx += (lx / lDist) * 1.4;
        nz += (lz / lDist) * 1.4;
      }
      const norm = Math.hypot(nx, nz) || 1;
      nx /= norm;
      nz /= norm;
      const speed = fightingEnemy ? 7.4 : dist > 14 ? 8.2 : 5.8;
      r.pos.x += nx * speed * dt;
      r.pos.z += nz * speed * dt;
      r.yaw = this.dampAngle(r.yaw, Math.atan2(nx, nz), 7.5, dt);
    } else if (fightingEnemy && dist > 0.2) {
      r.yaw = this.dampAngle(r.yaw, Math.atan2(dx, dz), 9.0, dt);
    }

    // Active combat AI: duel enemy rider, shoot enemy dragon, defend with shield, or strike Citadel
    if (!this.state.inMainMenu()) {
      if (fightingEnemy && distToEnemyRider < 16 && ai.shieldCooldown <= 0) {
        ai.shieldCooldown = 11 + Math.random() * 6;
        r.shieldTimer = 3.5;
      }
      if (fightingEnemy && ai.strikeCooldown <= 0) {
        ai.strikeCooldown = slot === 'H4' ? 1.5 + Math.random() * 0.7 : 2.2 + Math.random() * 1.4;
        this.triggerRiderStrike(slot, true);
      } else if (!fightingEnemy && this.state.towerHp() > 0) {
        const towerDist = Math.hypot(this.towerPos.x - r.pos.x, this.towerPos.z - r.pos.z);
        if (towerDist < 42 && ai.shieldCooldown <= 0) {
          ai.shieldCooldown = 14 + Math.random() * 8;
          r.shieldTimer = 3.8;
        }
        if (towerDist < 60 && ai.strikeCooldown <= 0) {
          ai.strikeCooldown = 4.6 + Math.random() * 2.5;
          _vec3A.set(r.pos.x, r.pos.y + 1.8, r.pos.z);
          this.spawnAiPlasmaShot(_vec3A, this.towerPos, this.state.riders()[slot].runeColor, 26, slot);
        }
      }
    }
  }

  private spawnAiPlasmaShot(
    from: THREE.Vector3,
    target: THREE.Vector3,
    color: string,
    damage: number,
    owner: 'H1' | 'H2' | 'H3' | 'H4' | 'tower' = 'H3'
  ): void {
    const dir = _vec3C.set(target.x, groundHeightAt(target.x, target.z) + 10, target.z).sub(from).normalize();
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 8, 8),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, vel: dir.clone().multiplyScalar(36), ttl: 2.6, friendly: owner === 'H1' || owner === 'H2', owner, damage });
  }

  private pickEnemyTarget(ox: number, oz: number, maxRange: number): { pos: THREE.Vector3; slot: 'H1' | 'H2' } | null {
    const d1 = this.dragons.H1;
    const r2 = this.riders.H2;
    let best: { pos: THREE.Vector3; slot: 'H1' | 'H2' } | null = null;
    let bestDist = maxRange;

    if (d1.alive && !(this.resting.H1 && this.isInCamp(d1.pos.x, d1.pos.z)) && !this.isInsideCaveZone(d1.pos.x, d1.pos.z)) {
      const dist = Math.hypot(d1.pos.x - ox, d1.pos.z - oz);
      if (dist < bestDist) {
        bestDist = dist;
        best = { pos: d1.pos, slot: 'H1' };
      }
    }
    if (
      r2.alive &&
      !r2.isMounted &&
      !(this.resting.H2 && this.isInCamp(r2.pos.x, r2.pos.z)) &&
      !this.isRiderHiddenInShelter('H2') &&
      !this.isInsideCaveZone(r2.pos.x, r2.pos.z)
    ) {
      const dist = Math.hypot(r2.pos.x - ox, r2.pos.z - oz);
      if (dist < bestDist) {
        best = { pos: r2.pos, slot: 'H2' };
      }
    }
    return best;
  }

  private damageSoldier(s: SoldierActor, dmg: number, attacker: DamageSource, silentDot: boolean): void {
    if (!s.alive) return;
    s.hp = Math.max(0, s.hp - dmg);
    if (s.hp <= 0) {
      s.alive = false;
      s.group.visible = false;
      this.state.killCount.update((k) => k + 1);
      this.audio.playClawHit();
      this.showDamage(`${s.isElite ? 'Elitní stráž' : 'Voják'} zabit (${attacker})`);
    } else if (!silentDot) {
      this.audio.playClawHit();
      this.showDamage(`${s.isElite ? 'Elita' : 'Voják'} ${Math.round(s.hp)}/${s.maxHp}`);
    }
  }

  private damageWatchtower(wt: WatchtowerActor, dmg: number, attacker: DamageSource, silentDot: boolean): void {
    if (!wt.alive) return;
    wt.hp = Math.max(0, wt.hp - dmg);
    wt.coreMat.emissiveIntensity = 5.2;
    if (wt.hp <= 0) {
      wt.alive = false;
      wt.hp = 0;
      wt.group.visible = false;
      const aliveCount = this.watchtowers.filter((t) => t.alive).length;
      this.state.watchtowersAlive.set(aliveCount);
      this.state.killCount.update((k) => k + 1);
      this.audio.playClawHit();
      this.showDamage(`Strážní věž zničena! (${attacker})`);
      this.state.pushMessage('Bitva', 'Veřejný kód', `Nepřátelská strážní věž byla zničena (${attacker})! Zbývá: ${aliveCount}.`, false);
      this.subtitleTimer = 3.2;
    } else if (!silentDot) {
      this.audio.playClawHit();
      this.showDamage(`Strážnice -${Math.round(dmg)} (${Math.round(wt.hp)} HP)`);
    }
  }

  private applyDamageToRider(slot: 'H2' | 'H4', rawDamage: number, attacker: DamageSource): void {
    const r = this.riders[slot];
    if (!r.alive) return;
    if (this.isRiderHiddenInShelter(slot)) {
      this.showDamage(`${slot}: krytý ve skále`);
      return;
    }
    const blocked = r.shieldTimer > 0;
    const dmg = blocked ? Math.max(4, Math.round(rawDamage * 0.25)) : rawDamage;
    r.hp = Math.max(0, r.hp - dmg);
    r.hitFlash = 0.2;
    this.audio.playClawHit();
    if (blocked) {
      this.showDamage(`${slot}: štít odrazil (-${dmg}, ${Math.round(r.hp)}/${r.maxHp})`);
    } else {
      this.showDamage(`${slot}: -${dmg} HP (${Math.round(r.hp)}/${r.maxHp} · ${attacker})`);
    }
    if (r.hp <= 0) {
      r.alive = false;
      r.hp = 0;
      r.isMounted = false;
      r.rig.root.visible = false;
      this.state.playerAlive.update((a) => ({ ...a, [slot]: false }));
      this.state.playerHp.update((h) => ({ ...h, [slot]: 0 }));
      this.state.playerMounted.update((m) => ({ ...m, [slot]: false }));
      this.state.isMounted.set(this.riders.H2.isMounted);
      this.state.killCount.update((k) => k + 1);
      const name = this.state.riders()[slot].name;
      this.showDamage(`${slot} (${name}) ZABIT! (${attacker})`);
      this.state.pushMessage('Bitva', 'Veřejný kód', `${name} (${slot}) padl rukou ${attacker}. Použij Restart pro oživení.`, false);
      this.subtitleTimer = 4.0;
    }
  }

  private applyDamageToDragon(slot: 'H1' | 'H3', rawDamage: number, attacker: DamageSource): void {
    const d = this.dragons[slot];
    if (!d.alive) return;
    d.hp = Math.max(0, d.hp - rawDamage);
    d.hitFlash = 0.2;
    this.audio.playClawHit();
    this.showDamage(`${slot}: -${rawDamage} HP (${Math.round(d.hp)}/${d.maxHp} · ${attacker})`);
    if (d.hp <= 0) {
      d.alive = false;
      d.hp = 0;
      d.isBreathing = false;
      d.rig.root.visible = false;
      // Safely dismount rider if dragon dies
      const riderSlot: 'H2' | 'H4' = slot === 'H1' ? 'H2' : 'H4';
      if (this.riders[riderSlot].isMounted) {
        this.riders[riderSlot].isMounted = false;
        const dx = d.pos.x + 2;
        const dz = d.pos.z + 2;
        this.riders[riderSlot].pos.set(dx, this.riderFloorAt(dx, dz, d.pos.y), dz);
        this.state.playerMounted.update((m) => ({ ...m, [riderSlot]: false }));
        this.state.isMounted.set(this.riders.H2.isMounted);
      }
      this.state.playerAlive.update((a) => ({ ...a, [slot]: false }));
      this.state.playerHp.update((h) => ({ ...h, [slot]: 0 }));
      this.state.killCount.update((k) => k + 1);
      const name = this.state.dragons()[slot].name;
      this.showDamage(`${slot} (${name}) ZABIT! (${attacker})`);
      this.state.pushMessage('Bitva', 'Veřejný kód', `Drak ${name} (${slot}) byl zabit (${attacker}). Použij Restart pro oživení.`, false);
      this.subtitleTimer = 4.0;
    }
  }

  stopFlame(slot: 'H1' | 'H3'): void {
    this.flameHoldUi[slot] = false;
    if (this.dragons) this.dragons[slot].isBreathing = false;
    if (!this.flameHoldUi.H1 && !this.flameHoldUi.H3) {
      this.audio.stopFlameLoop();
    }
  }

  tapFlameBurst(slot: 'H1' | 'H3'): void {
    if (this.dragons[slot].alive && !this.dragons[slot].isBreathing) this.firePlasmaBurst(slot);
  }

  toggleFlight(slot: 'H1' | 'H3'): void {
    const d = this.dragons[slot];
    if (!d.alive) return;
    d.isFlying = !d.isFlying;
    if (d.isFlying && d.targetAlt < 8) d.targetAlt = 12;
    this.audio.playWingFlap();
  }

  setClimb(slot: 'H1' | 'H3', dir: number): void {
    this.climbHold[slot] = dir;
  }

  triggerClaw(slot: 'H1' | 'H3'): void {
    const d = this.dragons[slot];
    if (!d.alive) return;
    d.clawTimer = 0.35;
    this.audio.playClawHit();
    const enemyRider: 'H2' | 'H4' = slot === 'H1' ? 'H4' : 'H2';
    const enemyDragon: 'H1' | 'H3' = slot === 'H1' ? 'H3' : 'H1';
    let hitSomething = false;
    if (this.state.towerHp() > 0 && Math.hypot(d.pos.x - this.towerPos.x, d.pos.z - this.towerPos.z) < 16) {
      this.state.towerHp.update((hp) => Math.max(0, hp - 45));
      this.tower.coreMat.emissiveIntensity = 4.6;
      this.showDamage(`${slot}: drápy na věž -45`);
      hitSomething = true;
    }
    for (const wt of this.watchtowers) {
      if (wt.alive && Math.hypot(d.pos.x - wt.pos.x, d.pos.z - wt.pos.z) < 13) {
        this.damageWatchtower(wt, 55, slot, false);
        hitSomething = true;
      }
    }
    const er = this.riders[enemyRider];
    if (er.alive && !er.isMounted && Math.hypot(d.pos.x - er.pos.x, d.pos.z - er.pos.z) < 12 && d.alt < 8) {
      this.applyDamageToRider(enemyRider, slot === 'H3' ? 34 : 28, slot);
      hitSomething = true;
    }
    const ed = this.dragons[enemyDragon];
    if (ed.alive && d.pos.distanceTo(ed.pos) < 14) {
      this.applyDamageToDragon(enemyDragon, slot === 'H3' ? 32 : 26, slot);
      hitSomething = true;
    }
    for (const s of this.soldiers) {
      if (s.alive && Math.hypot(d.pos.x - s.pos.x, d.pos.z - s.pos.z) < 11 && d.alt < 8) {
        this.damageSoldier(s, 55, slot, false);
        hitSomething = true;
      }
    }
    if (this.shruikan?.alive && d.pos.distanceTo(this.shruikan.pos) < 18) {
      this.damageShruikan(40, slot, false);
      hitSomething = true;
    }
    if (!hitSomething) this.showDamage(`${slot}: útok drápy`);
  }

  triggerRoar(slot: 'H1' | 'H3'): void {
    const d = this.dragons[slot];
    if (!d.alive) return;
    d.roarTimer = 1.1;
    this.roarRingScale = 1;
    this.roarRing.position.set(d.pos.x, d.pos.y + 0.5, d.pos.z);
    (this.roarRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
    this.audio.playRoar(this.state.dragons()[slot].gender === 'female');
    this.soldiers.forEach((s) => (s.fleeTimer = 2.6));
    this.state.pushMessage(this.state.dragons()[slot].name, 'Veřejný kód', 'Drtivý řev otřásl zemí!', false);
    this.subtitleTimer = 3.5;
  }

  triggerBreedBoost(slot: 'H1' | 'H3'): void {
    const d = this.dragons[slot];
    if (!d.alive) return;
    if (!this.isInsideCaveZone(d.pos.x, d.pos.z)) {
      this.showDamage('Vyleť s drakem do jeskyně nahoře ve skále');
      return;
    }
    if (!this.state.isSecretDragonPair()) {
      this.showDamage('Pro rozmnožení je potřeba pár (samec + samička)');
      return;
    }
    if (!this.dragons.H1.alive || !this.dragons.H3.alive) {
      this.showDamage('Oba draci musí být naživu');
      return;
    }
    if (!this.state.dragonsTogetherInCave()) {
      this.showDamage('Počkej v jeskyni na druhého draka');
      return;
    }
    const next = Math.min(100, this.state.caveBreedProgress() + 34);
    this.state.caveBreedProgress.set(next);
    this.audio.playTelepathyPing('resonant');
    if (next >= 100) {
      this.spawnCaveEgg();
    } else {
      this.showDamage(`Hnízdění v jeskyni: ${Math.round(next)} %`);
    }
  }

  private updateDragonBreeding(dt: number): void {
    if (this.breedCooldown > 0) this.breedCooldown = Math.max(0, this.breedCooldown - dt);

    // Update eggs and hatching timers inside the elevated sky cave
    for (const egg of this.caveEggs) {
      egg.mesh.rotation.y += dt * 0.9;
      if (!egg.hatched) {
        egg.hatchTimer -= dt;
        const pulse = 1.0 + Math.sin(this.elapsed * 6.5) * 0.06;
        egg.mesh.scale.set(0.85 * pulse, 1.25 * pulse, 0.85 * pulse);
        if (egg.hatchTimer <= 0) {
          this.hatchCaveEgg(egg);
        }
      }
    }

    // Animate baby mini-dragons flying joyfully around the sky cave sanctuary
    for (const h of this.hatchlings) {
      h.phase += dt * h.speed;
      const lx = Math.cos(h.phase) * h.radius;
      const lz = Math.sin(h.phase) * h.radius * 0.85 + 6.0;
      const wp = this.caveLocalToWorld(lx, lz);
      const baseFloor = groundHeightAt(this.cavePos.x, this.cavePos.z) + CAVE_ELEVATION;
      const wy = baseFloor + h.heightOffset + Math.sin(h.phase * 2.2) * 1.6;
      h.mesh.position.set(wp.x, wy, wp.z);
      const nextWp = this.caveLocalToWorld(
        Math.cos(h.phase + 0.1) * h.radius,
        Math.sin(h.phase + 0.1) * h.radius * 0.85 + 6.0
      );
      h.mesh.rotation.y = Math.atan2(nextWp.x - wp.x, nextWp.z - wp.z);
      const flap = Math.sin(this.elapsed * 11 + h.phase) * 0.65;
      const lw = h.mesh.getObjectByName('leftWing');
      const rw = h.mesh.getObjectByName('rightWing');
      if (lw) lw.rotation.z = flap;
      if (rw) rw.rotation.z = -flap;
    }

    const d1 = this.dragons.H1;
    const d3 = this.dragons.H3;
    const d1InCave = d1.alive && this.isInsideCaveZone(d1.pos.x, d1.pos.z);
    const d3InCave = d3.alive && this.isInsideCaveZone(d3.pos.x, d3.pos.z);

    if (d1InCave && this.state.playerCount() < 3 && d3.alive && this.state.isSecretDragonPair() && !this.state.inMainMenu()) {
      this.soloCaveWaitTimer += dt;
    } else if (!d1InCave) {
      this.soloCaveWaitTimer = 0;
    }

    const together =
      d1InCave &&
      d3InCave &&
      d1.alt <= 6.5 &&
      d3.alt <= 6.5 &&
      Math.hypot(d1.pos.x - d3.pos.x, d1.pos.z - d3.pos.z) <= 16.5;

    if (this.state.dragonsTogetherInCave() !== together) {
      this.state.dragonsTogetherInCave.set(together);
    }

    if (together && this.state.isSecretDragonPair() && this.breedCooldown <= 0 && !this.state.inMainMenu()) {
      const next = Math.min(100, this.state.caveBreedProgress() + 16 * dt);
      this.state.caveBreedProgress.set(next);
      if (next >= 100) {
        this.spawnCaveEgg();
      }
    } else if (!together && this.state.caveBreedProgress() > 0) {
      this.state.caveBreedProgress.set(Math.max(0, this.state.caveBreedProgress() - 10 * dt));
    }
  }

  private spawnCaveEgg(): void {
    this.state.caveBreedProgress.set(0);
    this.breedCooldown = 2.5;
    const idx = this.caveEggs.length;
    const lx = ((idx % 3) - 1) * 2.4;
    const lz = -9.0 + Math.floor(idx / 3) * 2.1;
    const wp = this.caveLocalToWorld(lx, lz);
    const floorY = groundHeightAt(this.cavePos.x, this.cavePos.z) + CAVE_ELEVATION + 0.4;
    const scaleColor = idx % 2 === 0 ? this.state.dragons().H1.scaleColor : this.state.dragons().H3.scaleColor;
    const plasmaColor = idx % 2 === 0 ? this.state.dragons().H3.plasmaColor : this.state.dragons().H1.plasmaColor;

    const eggMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 14, 12),
      new THREE.MeshStandardMaterial({
        color: scaleColor,
        emissive: plasmaColor,
        emissiveIntensity: 0.9,
        roughness: 0.28,
        metalness: 0.22,
      })
    );
    eggMesh.position.set(wp.x, floorY + 0.95, wp.z);
    eggMesh.scale.set(0.85, 1.25, 0.85);
    this.scene.add(eggMesh);
    this.caveEggs.push({ mesh: eggMesh, hatchTimer: 4.5, hatched: false, scaleColor, plasmaColor });
    this.state.caveEggsCount.set(this.caveEggs.length);
    this.audio.playRoar(true);
    this.showDamage('Nové dračí vejce sneseno v jeskyni!');
    this.state.pushMessage('Dračí hnízdo', 'Tajný H1+H3', 'V nebeské jeskyni bylo sneseno nové dračí vejce! Brzy se vylíhne.', true);
    this.subtitleTimer = 4.0;
  }

  private hatchCaveEgg(egg: CaveEggActor): void {
    egg.hatched = true;
    this.scene.remove(egg.mesh);
    const mesh = buildMiniDragonMesh(egg.scaleColor, egg.plasmaColor);
    this.scene.add(mesh);
    this.hatchlings.push({
      mesh,
      phase: Math.random() * Math.PI * 2,
      speed: 0.9 + Math.random() * 0.45,
      radius: 9.5 + Math.random() * 5.0,
      heightOffset: 5.5 + Math.random() * 4.5,
    });
    this.state.caveHatchlingsCount.set(this.hatchlings.length);
    this.audio.playTelepathyPing('resonant');
    this.showDamage('Vylíhlo se nové dračí mládě!');
    this.state.pushMessage('Dračí hnízdo', 'Tajný H1+H3', 'Z vejce v jeskyni se vylíhlo nové dračí mládě a létá kolem úkrytu!', true);
    this.subtitleTimer = 4.2;
  }

  tryToggleMount(slot: 'H2' | 'H4'): void {
    const r = this.riders[slot];
    if (!r.alive) return;
    const d = this.dragons[r.mountSlot];
    if (r.isMounted) {
      r.isMounted = false;
      const sx = d.pos.x + Math.cos(d.yaw) * 3.4;
      const sz = d.pos.z - Math.sin(d.yaw) * 3.4;
      r.pos.set(sx, this.riderFloorAt(sx, sz, d.pos.y), sz);
      this.state.playerMounted.update((m) => ({ ...m, [slot]: false }));
      this.state.isMounted.set(this.riders.H2.isMounted);
      this.showDamage(`${slot}: sesedl z draka`);
      return;
    }
    if (!d.alive) {
      this.showDamage('Drak je mrtvý — použij Restart');
      return;
    }
    const dist = Math.hypot(r.pos.x - d.pos.x, r.pos.z - d.pos.z);
    if (dist > this.mountMaxDist) {
      this.showDamage(`Přibliž se k drakovi (${Math.round(dist)} m)`);
      return;
    }
    if (d.alt > this.mountMaxAlt) {
      this.showDamage('Drak je příliš vysoko — musí přistát');
      return;
    }
    r.isMounted = true;
    this.state.playerMounted.update((m) => ({ ...m, [slot]: true }));
    this.state.isMounted.set(this.riders.H2.isMounted);
    this.audio.playWingFlap();
    this.showDamage(`${slot}: v sedle ${this.state.dragons()[r.mountSlot].name}`);
  }

  triggerRiderShield(slot: 'H2' | 'H4'): void {
    if (!this.riders[slot].alive) return;
    this.riders[slot].shieldTimer = 4.5;
    this.audio.playTelepathyPing('low');
    this.showDamage(`${slot}: štít aktivován`);
  }

  cycleRiderOrder(): void {
    const orders: ('Útok' | 'Obrana' | 'Přeskupit' | 'Tábor')[] = ['Útok', 'Obrana', 'Přeskupit', 'Tábor'];
    const idx = orders.indexOf(this.state.soldierOrder());
    const next = orders[(idx + 1) % orders.length];
    this.state.soldierOrder.set(next);
    this.audio.playTelepathyPing('resonant');
    this.showDamage(`Rozkaz vojákům: ${next}`);
  }

  triggerRiderStrike(slot: 'H2' | 'H4', silentAi = false): void {
    const r = this.riders[slot];
    if (!r.alive || r.strikeCooldown > 0) return;
    r.strikeTimer = 0.36;
    r.strikeCooldown = 0.48;
    const runeColor = this.state.riders()[slot].runeColor;
    const enemyRiderSlot: 'H2' | 'H4' = slot === 'H2' ? 'H4' : 'H2';
    const enemyDragonSlot: 'H1' | 'H3' = slot === 'H2' ? 'H3' : 'H1';
    const er = this.riders[enemyRiderSlot];
    const ed = this.dragons[enemyDragonSlot];

    // Origin slightly above rider's weapon hand
    const origin = _vec3A.set(r.pos.x, r.pos.y + 1.65, r.pos.z);
    if (r.isMounted) {
      this.dragons[r.mountSlot].rig.saddleSocket.getWorldPosition(origin);
      origin.y += 1.2;
    }

    // Immediate halberd melee hit if enemy rider/dragon/soldier/tower is within close reach
    const strikeDmg = slot === 'H4' ? 30 : 26;
    let meleeHit = false;
    if (er.alive && !er.isMounted && Math.hypot(origin.x - er.pos.x, origin.z - er.pos.z) < 8.8) {
      this.applyDamageToRider(enemyRiderSlot, strikeDmg, slot);
      const kx = er.pos.x - origin.x;
      const kz = er.pos.z - origin.z;
      const kLen = Math.hypot(kx, kz) || 1;
      er.pos.x += (kx / kLen) * 2.2;
      er.pos.z += (kz / kLen) * 2.2;
      meleeHit = true;
    } else if (ed.alive && Math.hypot(origin.x - ed.pos.x, origin.z - ed.pos.z) < 10.5 && ed.alt < 7) {
      this.applyDamageToDragon(enemyDragonSlot, slot === 'H4' ? 28 : 22, slot);
      meleeHit = true;
    } else if (this.state.towerHp() > 0 && Math.hypot(origin.x - this.towerPos.x, origin.z - this.towerPos.z) < 12) {
      this.state.towerHp.update((hp) => Math.max(0, hp - 30));
      this.tower.coreMat.emissiveIntensity = 4.6;
      this.showDamage(`Věž -30 (${slot})`);
      meleeHit = true;
    }

    for (const wt of this.watchtowers) {
      if (wt.alive && Math.hypot(origin.x - wt.pos.x, origin.z - wt.pos.z) < 11) {
        this.damageWatchtower(wt, 36, slot, false);
        meleeHit = true;
      }
    }

    for (const s of this.soldiers) {
      if (s.alive && Math.hypot(origin.x - s.pos.x, origin.z - s.pos.z) < 7.5) {
        this.damageSoldier(s, 48, slot, false);
        meleeHit = true;
      }
    }

    if (this.shruikan?.alive && origin.distanceTo(this.shruikan.pos) < 15) {
      this.damageShruikan(34, slot, false);
      meleeHit = true;
    }

    // Also launch a glowing rune bolt toward nearest alive enemy target (soft-lock) or straight ahead
    let dirX = Math.sin(r.yaw);
    let dirY = 0.04;
    let dirZ = Math.cos(r.yaw);
    if (er.alive && !er.isMounted && Math.hypot(er.pos.x - origin.x, er.pos.z - origin.z) < 42) {
      _vec3B.set(er.pos.x - origin.x, er.pos.y + 1.4 - origin.y, er.pos.z - origin.z).normalize();
      dirX = _vec3B.x;
      dirY = _vec3B.y;
      dirZ = _vec3B.z;
    } else if (ed.alive && Math.hypot(ed.pos.x - origin.x, ed.pos.z - origin.z) < 44 && !this.isInsideCaveZone(ed.pos.x, ed.pos.z)) {
      _vec3B.set(ed.pos.x - origin.x, ed.pos.y + 2.6 - origin.y, ed.pos.z - origin.z).normalize();
      dirX = _vec3B.x;
      dirY = _vec3B.y;
      dirZ = _vec3B.z;
    } else if (this.state.towerHp() > 0 && Math.hypot(this.towerPos.x - origin.x, this.towerPos.z - origin.z) < 55) {
      _vec3B.set(this.towerPos.x - origin.x, groundHeightAt(this.towerPos.x, this.towerPos.z) + 9 - origin.y, this.towerPos.z - origin.z).normalize();
      dirX = _vec3B.x;
      dirY = _vec3B.y;
      dirZ = _vec3B.z;
    }

    const bolt = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshBasicMaterial({ color: runeColor })
    );
    bolt.position.copy(origin);
    this.scene.add(bolt);
    const vel = new THREE.Vector3(dirX, dirY, dirZ).normalize().multiplyScalar(38);
    this.projectiles.push({
      mesh: bolt,
      vel,
      ttl: 2.0,
      friendly: slot === 'H2',
      owner: slot,
      damage: slot === 'H4' ? 28 : 24,
    });

    if (!silentAi) {
      this.audio.playClawHit();
      if (!meleeHit) this.showDamage(`${slot}: runový úder!`);
    }
  }

  triggerScanPing(): void {
    this.audio.playTelepathyPing('resonant');
    this.spawnBeacon(this.eggMesh.position.x, this.eggMesh.position.z, '#e8b464');
    this.spawnBeacon(this.coreMesh.position.x, this.coreMesh.position.z, '#5ca4be');
    this.spawnBeacon(this.campPos.x, this.campPos.z, '#d96b27');
    this.spawnBeacon(this.shelterPos.x, this.shelterPos.z, '#5ee0b0');
    this.spawnBeacon(this.castlePos.x, this.castlePos.z, '#ff3d47');
    this.showDamage('Ping: vejce, jádro, tábor, léčivá skála, Hrad i Shrujkan označeni');
  }

  goToCastle(): void {
    const gx = this.castlePos.x + Math.sin(this.castleRotY) * 44;
    const gz = this.castlePos.z + Math.cos(this.castleRotY) * 44;
    const gy = groundHeightAt(gx, gz);
    const faceYaw = Math.atan2(this.castlePos.x - gx, this.castlePos.z - gz);
    if (this.dragons.H1.alive && this.isHumanSlot('H1')) {
      this.dragons.H1.pos.set(gx - 6, gy, gz);
      this.dragons.H1.yaw = faceYaw;
      this.dragons.H1.isFlying = false;
      this.dragons.H1.targetAlt = 0;
    }
    if (this.dragons.H3.alive && this.isHumanSlot('H3')) {
      this.dragons.H3.pos.set(gx + 6, gy, gz);
      this.dragons.H3.yaw = faceYaw;
      this.dragons.H3.isFlying = false;
      this.dragons.H3.targetAlt = 0;
    }
    if (this.riders.H2.alive && !this.riders.H2.isMounted && this.isHumanSlot('H2')) {
      this.riders.H2.pos.set(gx - 2.5, gy, gz + 3);
      this.riders.H2.yaw = faceYaw;
    }
    if (this.riders.H4.alive && !this.riders.H4.isMounted && this.isHumanSlot('H4')) {
      this.riders.H4.pos.set(gx + 2.5, gy, gz + 3);
      this.riders.H4.yaw = faceYaw;
    }
    this.audio.playTelepathyPing('high');
    this.showDamage(this.shruikan?.alive ? 'Před branami Hradu — nad hlavou krouží Shrujkan!' : 'Před branami Hradu Galbatorixe!');
  }

  acceptGalbatorixService(): void {
    this.state.galbatorixServing.set(true);
    this.state.galbatorixDeclined.set(false);
    this.state.galbatorixQuestIndex.set(0);
    this.state.galbatorixAllDone.set(false);
    if (this.shruikan) {
      this.shruikan.provoked = false;
      this.shruikan.breathTimer = 0;
    }
    const first = GALBATORIX_QUESTS[0];
    this.audio.playRoar(false);
    this.showDamage(`Přísaha přijata! Shrujkan tě respektuje. Úkol 1/10: ${first.title}`);
  }

  declineGalbatorixService(): void {
    this.state.galbatorixDeclined.set(true);
    this.audio.playTelepathyPing('low');
    this.showDamage('Odmítl jsi službu Galbatorixovi.');
  }

  private damageShruikan(dmg: number, attacker: DamageSource, silentDot: boolean): void {
    if (!this.shruikan || !this.shruikan.alive) return;
    this.shruikan.hp = Math.max(0, this.shruikan.hp - dmg);
    this.shruikan.provoked = true;
    this.shruikan.hitFlash = 0.22;
    this.state.shruikanHp.set(this.shruikan.hp);
    if (!silentDot) {
      this.audio.playClawHit();
      this.showDamage(`Shrujkan -${Math.round(dmg)} (${Math.round(this.shruikan.hp)}/${this.shruikan.maxHp} · ${attacker})`);
    }
    if (this.shruikan.hp <= 0) {
      this.shruikan.alive = false;
      this.shruikan.rig.root.visible = false;
      this.state.shruikanAlive.set(false);
      this.state.shruikanNearby.set(false);
      this.state.shruikanHostile.set(false);
      this.state.killCount.update((k) => k + 1);
      this.audio.playRoar(false);
      this.showDamage('Obří drak Shrujkan byl poražen!');
      this.state.pushMessage('Bitva', 'Veřejný kód', `Kolosální černý drak Shrujkan padl rukou ${attacker}!`, false);
      this.subtitleTimer = 4.5;
    }
  }

  private updateShruikan(dt: number): void {
    if (!this.shruikan || !this.shruikan.alive || !this.dragons || !this.riders) return;
    const shr = this.shruikan;
    const castleY = groundHeightAt(this.castlePos.x, this.castlePos.z);

    // Find nearest alive player target to determine proximity & hostility
    let nearestPos: THREE.Vector3 | null = null;
    let nearestDist = Infinity;
    const consider = (pos: THREE.Vector3, active: boolean) => {
      if (!active) return;
      const d = Math.hypot(pos.x - this.castlePos.x, pos.z - this.castlePos.z);
      const sd = Math.hypot(pos.x - shr.pos.x, pos.z - shr.pos.z);
      const best = Math.min(d, sd);
      if (best < nearestDist) {
        nearestDist = best;
        nearestPos = pos;
      }
    };
    consider(this.dragons.H1.pos, this.dragons.H1.alive && !(this.resting.H1 && this.isInCamp(this.dragons.H1.pos.x, this.dragons.H1.pos.z)));
    consider(this.dragons.H3.pos, this.dragons.H3.alive && !(this.resting.H3 && this.isInCamp(this.dragons.H3.pos.x, this.dragons.H3.pos.z)));
    consider(this.riders.H2.pos, this.riders.H2.alive && !this.riders.H2.isMounted && !this.isRiderHiddenInShelter('H2'));
    consider(this.riders.H4.pos, this.riders.H4.alive && !this.riders.H4.isMounted && !this.isRiderHiddenInShelter('H4'));

    const nearby = !this.state.inMainMenu() && nearestDist < 135;
    if (this.state.shruikanNearby() !== nearby) this.state.shruikanNearby.set(nearby);

    const isHostile =
      !this.state.inMainMenu() &&
      nearestPos !== null &&
      ((!this.state.galbatorixServing() && nearestDist < 95) || (shr.provoked && nearestDist < 145));
    if (this.state.shruikanHostile() !== isHostile) this.state.shruikanHostile.set(isHostile);

    // Choose flight destination: swooping orbit around target when hostile, majestic castle patrol otherwise
    let targetX = this.castlePos.x;
    let targetY = castleY + 34;
    let targetZ = this.castlePos.z;
    if (isHostile && nearestPos) {
      shr.orbitAngle += dt * 0.58;
      const tPos = nearestPos as THREE.Vector3;
      targetX = tPos.x + Math.cos(shr.orbitAngle) * 28;
      targetZ = tPos.z + Math.sin(shr.orbitAngle) * 28;
      targetY = Math.max(groundHeightAt(targetX, targetZ) + 14, tPos.y + 13 + Math.sin(this.elapsed * 1.4) * 4);
    } else {
      shr.orbitAngle += dt * 0.24;
      targetX = this.castlePos.x + Math.cos(shr.orbitAngle) * 44;
      targetZ = this.castlePos.z + Math.sin(shr.orbitAngle) * 44;
      targetY = castleY + 34 + Math.sin(this.elapsed * 0.9) * 5;
    }

    const dx = targetX - shr.pos.x;
    const dy = targetY - shr.pos.y;
    const dz = targetZ - shr.pos.z;
    const dLen = Math.hypot(dx, dz) || 1;
    const speed = isHostile ? 26 : 16;
    shr.pos.x += (dx / dLen) * Math.min(dLen, speed * dt);
    shr.pos.z += (dz / dLen) * Math.min(dLen, speed * dt);
    shr.pos.y = THREE.MathUtils.damp(shr.pos.y, targetY, isHostile ? 2.4 : 1.6, dt);

    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - shr.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    shr.yaw += diff * Math.min(1, dt * (isHostile ? 3.2 : 1.8));

    shr.rig.root.position.copy(shr.pos);
    shr.rig.root.rotation.y = shr.yaw;
    shr.rig.body.rotation.z = THREE.MathUtils.clamp(-diff * 0.5, -0.42, 0.42);
    shr.rig.body.rotation.x = THREE.MathUtils.clamp(-dy * 0.025, -0.25, 0.25);

    // Heavy colossal wingbeats & tail undulation
    const flap = Math.sin(this.elapsed * (isHostile ? 4.4 : 2.9)) * 0.58;
    shr.rig.leftWingPivot.rotation.z = flap;
    shr.rig.rightWingPivot.rotation.z = -flap;
    shr.rig.neckPivot.rotation.x = Math.sin(this.elapsed * 1.4) * 0.08 + (shr.breathTimer > 0 ? -0.18 : 0);
    shr.rig.jawPivot.rotation.x = shr.breathTimer > 0 ? 0.52 : 0.08 + Math.sin(this.elapsed * 2.0) * 0.04;
    shr.rig.tailSegments.forEach((seg, idx) => {
      seg.rotation.y = Math.sin(this.elapsed * 2.6 - idx * 0.7) * 0.2;
    });

    // Hit flash on scales
    if (shr.hitFlash > 0) {
      shr.hitFlash = Math.max(0, shr.hitFlash - dt);
      shr.rig.scaleMat.emissive.set('#6dd6ff');
      shr.rig.scaleMat.emissiveIntensity = shr.hitFlash * 2.5;
    } else if (shr.rig.scaleMat.emissiveIntensity > 0) {
      shr.rig.scaleMat.emissiveIntensity = 0;
    }

    // Icy-blue flame projectile attack when hostile
    shr.fireCooldown = Math.max(0, shr.fireCooldown - dt);
    shr.breathTimer = Math.max(0, shr.breathTimer - dt);
    if (isHostile && nearestPos && shr.fireCooldown <= 0) {
      const aimTarget = nearestPos as THREE.Vector3;
      const distToTarget = shr.pos.distanceTo(aimTarget);
      if (distToTarget < 88) {
        shr.fireCooldown = 3.2;
        shr.breathTimer = 0.85;
        const start = new THREE.Vector3();
        shr.rig.muzzleSocket.getWorldPosition(start);
        const dir = aimTarget.clone().add(_vec3C.set(0, 2.2, 0)).sub(start).normalize();
        const bolt = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 10, 10),
          new THREE.MeshBasicMaterial({ color: '#7de0ff' })
        );
        bolt.position.copy(start);
        this.scene.add(bolt);
        this.projectiles.push({
          mesh: bolt,
          vel: dir.multiplyScalar(38),
          ttl: 3.4,
          friendly: false,
          owner: 'shruikan',
          damage: 20,
        });
      }
    }

    // Breath cone glow pulse
    const targetOpacity = shr.breathTimer > 0 ? 0.72 : 0;
    (shr.flameOuter.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
      (shr.flameOuter.material as THREE.MeshBasicMaterial).opacity,
      targetOpacity,
      10,
      dt
    );
    (shr.flameInner.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
      (shr.flameInner.material as THREE.MeshBasicMaterial).opacity,
      targetOpacity * 1.1,
      10,
      dt
    );
    const len = 11.5;
    shr.flameOuter.scale.set(2.4, 2.4, len);
    shr.flameInner.scale.set(1.9, 1.9, len * 0.88);
  }

  private updateGalbatorixQuests(dt: number): void {
    if (!this.dragons || !this.galbatorixGroup) return;
    const h1 = this.dragons.H1;
    const h3 = this.dragons.H3;
    const nearH1 = h1.alive && Math.hypot(h1.pos.x - this.galbatorixPos.x, h1.pos.z - this.galbatorixPos.z) < 38;
    const nearH3 = h3.alive && Math.hypot(h3.pos.x - this.galbatorixPos.x, h3.pos.z - this.galbatorixPos.z) < 38;
    const prevNear = this.state.dragonNearGalbatorix();
    if (prevNear.H1 !== nearH1 || prevNear.H3 !== nearH3) {
      this.state.dragonNearGalbatorix.set({ H1: nearH1, H3: nearH3 });
    }

    const q = this.state.activeGalbatorixQuest();
    if (!q || !this.questBeaconGroup) return;

    const qy = groundHeightAt(q.x, q.z);
    this.questBeaconGroup.position.set(q.x, qy, q.z);
    this.questBeaconRing.rotation.z += dt * 1.4;
    this.questBeaconRing.position.y = 2.6 + Math.sin(this.elapsed * 2.5) * 0.6;

    const d1 = Math.round(Math.hypot(h1.pos.x - q.x, h1.pos.z - q.z));
    const d3 = Math.round(Math.hypot(h3.pos.x - q.x, h3.pos.z - q.z));
    this.state.galbatorixQuestDist.set({ H1: d1, H3: d3 });

    const dirLabelFor = (dr: DragonActor): string => {
      const dx = q.x - dr.pos.x;
      const dz = q.z - dr.pos.z;
      const worldAngle = Math.atan2(dx, -dz); // 0 = North (-Z), PI/2 = East (+X)
      const worldDirs = ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'];
      const worldIdx = (Math.round(worldAngle / (Math.PI / 4)) + 8) % 8;
      // Camera looks along (-sin(camYaw), -cos(camYaw))
      const lookAngle = Math.atan2(-Math.sin(dr.camYaw), Math.cos(dr.camYaw));
      const rel = worldAngle - lookAngle;
      const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
      const norm = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
      return `${arrows[norm]} ${worldDirs[worldIdx]}`;
    };
    this.state.galbatorixQuestDir.set({ H1: dirLabelFor(h1), H3: dirLabelFor(h3) });

    const reached = (h1.alive && d1 <= 28) || (h3.alive && d3 <= 28);
    if (reached && !this.state.inMainMenu()) {
      const nextIdx = this.state.galbatorixQuestIndex() + 1;
      this.audio.playTelepathyPing('resonant');
      if (nextIdx >= GALBATORIX_QUESTS.length) {
        this.state.galbatorixAllDone.set(true);
        // Reward both dragons with full restoration & empowered max HP!
        (['H1', 'H3'] as const).forEach((s) => {
          const dr = this.dragons[s];
          dr.maxHp = Math.max(dr.maxHp, s === 'H1' ? 360 : 260);
          dr.hp = dr.maxHp;
        });
        this.showDamage('Všech 10 úkolů splněno! Galbatorix ti zvýšil sílu (+HP).');
      } else {
        this.state.galbatorixQuestIndex.set(nextIdx);
        const nextQ = GALBATORIX_QUESTS[nextIdx];
        this.showDamage(`Úkol ${q.index}/10 splněn! Další: ${nextQ.title}`);
      }
    }
  }

  returnToCamp(): void {
    const campY = groundHeightAt(this.campPos.x, this.campPos.z);
    if (this.dragons.H1.alive && this.isHumanSlot('H1')) {
      this.dragons.H1.pos.set(this.campPos.x - 5, campY, this.campPos.z + 4);
      this.dragons.H1.isFlying = false;
      this.dragons.H1.targetAlt = 0;
    }
    if (this.dragons.H3.alive && this.isHumanSlot('H3')) {
      this.dragons.H3.pos.set(this.campPos.x + 6, campY, this.campPos.z + 4);
      this.dragons.H3.isFlying = false;
      this.dragons.H3.targetAlt = 0;
    }
    if (this.riders.H2.alive && !this.riders.H2.isMounted && this.isHumanSlot('H2')) {
      this.riders.H2.pos.set(this.campPos.x - 3, campY, this.campPos.z - 5);
    }
    if (this.riders.H4.alive && !this.riders.H4.isMounted && this.isHumanSlot('H4')) {
      this.riders.H4.pos.set(this.campPos.x + 3, campY, this.campPos.z - 5);
    }
    this.audio.playTelepathyPing('resonant');
    this.showDamage('Návrat do válečného tábora');
  }

  private getChunkAnchors(): { x: number; z: number }[] {
    if (!this.dragons || this.state.inMainMenu()) {
      return [{ x: 0, z: 0 }];
    }
    const anchors: { x: number; z: number }[] = [];
    const candidates: { x: number; z: number }[] = [];
    const slots: SlotId[] = ['H1', 'H2', 'H3', 'H4'];
    for (const s of slots) {
      if (!this.isHumanSlot(s)) continue;
      if (s === 'H1' || s === 'H3') {
        if (this.dragons[s].alive) candidates.push({ x: this.dragons[s].pos.x, z: this.dragons[s].pos.z });
      } else if (this.riders[s].alive) {
        const focus = this.riders[s].isMounted ? this.dragons[this.riders[s].mountSlot].pos : this.riders[s].pos;
        candidates.push({ x: focus.x, z: focus.z });
      }
    }
    for (const c of candidates) {
      let covered = false;
      for (const a of anchors) {
        if (Math.hypot(c.x - a.x, c.z - a.z) < 160) {
          covered = true;
          break;
        }
      }
      if (!covered) anchors.push(c);
    }
    return anchors.length > 0 ? anchors : [{ x: 0, z: 0 }];
  }

  private chunkHash(cx: number, cz: number, salt: number): number {
    let n = Math.imul(cx, 374761393) + Math.imul(cz, 668265263) + Math.imul(salt, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  private updateInfiniteChunks(anchors: { x: number; z: number }[]): void {
    const keyParts: string[] = [];
    for (const a of anchors) {
      const acx = Math.floor(a.x / this.chunkSize + 0.5);
      const acz = Math.floor(a.z / this.chunkSize + 0.5);
      keyParts.push(`${acx},${acz}`);
    }
    const anchorKey = keyParts.join('|');
    if (anchorKey === this.lastChunkAnchorKey && this.terrainChunks.size > 0) return;
    this.lastChunkAnchorKey = anchorKey;

    const needed = new Set<string>();
    for (const a of anchors) {
      const acx = Math.floor(a.x / this.chunkSize + 0.5);
      const acz = Math.floor(a.z / this.chunkSize + 0.5);
      for (let dz = -this.chunkRadius; dz <= this.chunkRadius; dz++) {
        for (let dx = -this.chunkRadius; dx <= this.chunkRadius; dx++) {
          const cx = acx + dx;
          const cz = acz + dz;
          const key = `${cx},${cz}`;
          needed.add(key);
          if (!this.terrainChunks.has(key)) {
            const chunk = this.buildWorldChunk(cx, cz);
            this.terrainChunks.set(key, chunk);
            this.scene.add(chunk);
          }
        }
      }
    }

    for (const [key, group] of this.terrainChunks.entries()) {
      if (!needed.has(key)) {
        this.scene.remove(group);
        // Dispose per-chunk terrain geometry and procedural structure geometries; keep shared assets intact
        const sharedGeos = new Set<THREE.BufferGeometry>([
          this.chunkPineTrunkGeo,
          this.chunkPineTier1Geo,
          this.chunkPineTier2Geo,
          this.chunkRockGeo,
          this.chunkShrineGeo,
        ]);
        group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && !sharedGeos.has(obj.geometry)) {
            obj.geometry.dispose();
          }
        });
        this.terrainChunks.delete(key);
      }
    }
  }

  private isNearLandmark(wx: number, wz: number, extraPad = 0): boolean {
    if (Math.hypot(wx, wz) < 74 + extraPad) return true;
    if (Math.hypot(wx - this.towerPos.x, wz - this.towerPos.z) < 38 + extraPad) return true;
    if (Math.hypot(wx - this.lavaCenter.x, wz - this.lavaCenter.z) < 40 + extraPad) return true;
    if (Math.hypot(wx - this.cathedralPos.x, wz - this.cathedralPos.z) < 30 + extraPad) return true;
    if (Math.hypot(wx - this.cavePos.x, wz - this.cavePos.z) < 46 + extraPad) return true;
    if (Math.hypot(wx - (this.cavePos.x + 28), wz - (this.cavePos.z - 16)) < 26 + extraPad) return true;
    if (this.dragonCaves.some((c) => Math.hypot(wx - c.x, wz - c.z) < 46 + extraPad)) return true;
    if (Math.hypot(wx - this.campPos.x, wz - this.campPos.z) < 34 + extraPad) return true;
    if (Math.hypot(wx - this.shelterPos.x, wz - this.shelterPos.z) < 20 + extraPad) return true;
    if (Math.hypot(wx - this.castlePos.x, wz - this.castlePos.z) < 50 + extraPad) return true;
    if (this.watchtowerCoords.some((c) => Math.hypot(wx - c.x, wz - c.z) < 20 + extraPad)) return true;
    if (this.aqueductCoords.some((c) => Math.hypot(wx - c.x, wz - c.z) < 28 + extraPad)) return true;
    if (this.obeliskCoords.some((c) => Math.hypot(wx - c.x, wz - c.z) < 20 + extraPad)) return true;
    return false;
  }

  private buildWorldChunk(cx: number, cz: number): THREE.Group {
    const group = new THREE.Group();
    const size = this.chunkSize;
    const centerX = cx * size;
    const centerZ = cz * size;

    // Seamless terrain tile with global-coordinate heightfield and world-space UVs
    const segs = 16;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const posAttr = geo.attributes['position'];
    const uvAttr = geo.attributes['uv'];
    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i) + centerX;
      const wz = posAttr.getZ(i) + centerZ;
      posAttr.setY(i, groundHeightAt(wx, wz));
      uvAttr.setXY(i, wx / 14, wz / 14);
    }
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, this.groundMat);
    terrain.name = 'chunkTerrain';
    terrain.position.set(centerX, 0, centerZ);
    terrain.receiveShadow = true;
    group.add(terrain);

    // Spread structures naturally across the entire infinite world (1 landmark in ~28% of chunks, never crowded)
    const localStructSpots: { x: number; z: number }[] = [];
    if (this.chunkHash(cx, cz, 910) < 0.28) {
      const salt = 920;
      const sx = centerX + (this.chunkHash(cx, cz, salt) - 0.5) * (size - 40);
      const sz = centerZ + (this.chunkHash(cx, cz, salt + 1) - 0.5) * (size - 40);
      if (!this.isNearLandmark(sx, sz, 24)) {
        const kind = Math.floor(this.chunkHash(cx, cz, salt + 2) * 6);
        const rot = this.chunkHash(cx, cz, salt + 3) * Math.PI * 2;
        const scale = 0.92 + this.chunkHash(cx, cz, salt + 4) * 0.34;
        const sy = groundHeightAt(sx, sz);

        let structObj: THREE.Object3D;
        if (kind === 0) {
          structObj = buildRuinedKeep();
        } else if (kind === 1) {
          structObj = buildStoneCircle();
        } else if (kind === 2) {
          structObj = buildBrokenColonnade();
        } else if (kind === 3) {
          structObj = buildWildWatchBeacon();
        } else if (kind === 4) {
          structObj = buildRuinAqueduct();
        } else {
          structObj = buildObeliskPortal().group;
        }

        structObj.position.set(sx, sy, sz);
        structObj.rotation.y = rot;
        structObj.scale.setScalar(scale);
        group.add(structObj);
        localStructSpots.push({ x: sx, z: sz });
      }
    } else if (Math.hypot(centerX, centerZ) > 180 && this.chunkHash(cx, cz, 999) < 0.08) {
      // Rare solitary floating rune shrine in open wilds
      const sx = centerX + (this.chunkHash(cx, cz, 991) - 0.5) * 68;
      const sz = centerZ + (this.chunkHash(cx, cz, 992) - 0.5) * 68;
      if (!this.isNearLandmark(sx, sz, 20)) {
        const shrine = new THREE.Mesh(this.chunkShrineGeo, this.chunkShrineMat);
        shrine.position.set(sx, groundHeightAt(sx, sz) + 4.8, sz);
        group.add(shrine);
        localStructSpots.push({ x: sx, z: sz });
      }
    }

    // Deterministic procedural pines & boulders kept clear of all landmarks and chunk structures
    const pineSpots: { x: number; z: number; s: number; rot: number }[] = [];
    const rockSpots: { x: number; z: number; s: number; rot: number }[] = [];

    const maxPines = 15;
    for (let i = 0; i < maxPines; i++) {
      const rx = this.chunkHash(cx, cz, 10 + i * 3) - 0.5;
      const rz = this.chunkHash(cx, cz, 11 + i * 3) - 0.5;
      const wx = centerX + rx * size;
      const wz = centerZ + rz * size;
      if (this.isNearLandmark(wx, wz)) continue;
      if (localStructSpots.some((p) => Math.hypot(wx - p.x, wz - p.z) < 20)) continue;
      const s = 0.72 + this.chunkHash(cx, cz, 12 + i * 3) * 0.95;
      pineSpots.push({ x: wx, z: wz, s, rot: this.chunkHash(cx, cz, 200 + i) * Math.PI * 2 });
    }

    if (pineSpots.length > 0) {
      const trunks = new THREE.InstancedMesh(this.chunkPineTrunkGeo, this.chunkPineTrunkMat, pineSpots.length);
      const t1 = new THREE.InstancedMesh(this.chunkPineTier1Geo, this.chunkPineLeafMat, pineSpots.length);
      const t2 = new THREE.InstancedMesh(this.chunkPineTier2Geo, this.chunkPineLeafMat, pineSpots.length);
      const foliageColor = new THREE.Color();
      for (let i = 0; i < pineSpots.length; i++) {
        const p = pineSpots[i];
        const y = groundHeightAt(p.x, p.z);
        _dummy.position.set(p.x, y + 3.0 * p.s, p.z);
        _dummy.rotation.set(0, p.rot, 0);
        _dummy.scale.setScalar(p.s);
        _dummy.updateMatrix();
        trunks.setMatrixAt(i, _dummy.matrix);

        foliageColor.setHSL(0.35 + (this.chunkHash(cx, cz, 400 + i) - 0.5) * 0.08, 0.24, 0.16 + this.chunkHash(cx, cz, 500 + i) * 0.08);
        _dummy.position.set(p.x, y + 7.2 * p.s, p.z);
        _dummy.updateMatrix();
        t1.setMatrixAt(i, _dummy.matrix);
        t1.setColorAt(i, foliageColor);

        _dummy.position.set(p.x, y + 11.4 * p.s, p.z);
        _dummy.updateMatrix();
        t2.setMatrixAt(i, _dummy.matrix);
        t2.setColorAt(i, foliageColor);
      }
      trunks.instanceMatrix.needsUpdate = true;
      t1.instanceMatrix.needsUpdate = true;
      t2.instanceMatrix.needsUpdate = true;
      trunks.computeBoundingSphere();
      t1.computeBoundingSphere();
      t2.computeBoundingSphere();
      group.add(trunks, t1, t2);
    }

    for (let i = 0; i < 4; i++) {
      const wx = centerX + (this.chunkHash(cx, cz, 700 + i * 3) - 0.5) * size;
      const wz = centerZ + (this.chunkHash(cx, cz, 701 + i * 3) - 0.5) * size;
      if (this.isNearLandmark(wx, wz, 8)) continue;
      if (localStructSpots.some((p) => Math.hypot(wx - p.x, wz - p.z) < 18)) continue;
      const s = 0.8 + this.chunkHash(cx, cz, 702 + i * 3) * 1.6;
      rockSpots.push({ x: wx, z: wz, s, rot: this.chunkHash(cx, cz, 800 + i) * Math.PI * 2 });
    }

    if (rockSpots.length > 0) {
      const rocks = new THREE.InstancedMesh(this.chunkRockGeo, this.chunkRockMat, rockSpots.length);
      for (let i = 0; i < rockSpots.length; i++) {
        const rk = rockSpots[i];
        _dummy.position.set(rk.x, groundHeightAt(rk.x, rk.z) + 0.8 * rk.s, rk.z);
        _dummy.rotation.set(rk.rot * 0.3, rk.rot, rk.rot * 0.2);
        _dummy.scale.set(rk.s * 1.35, rk.s * 0.85, rk.s);
        _dummy.updateMatrix();
        rocks.setMatrixAt(i, _dummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
      rocks.computeBoundingSphere();
      group.add(rocks);
    }

    return group;
  }

  toggleMute(): void {
    const next = !this.state.soundMuted();
    this.state.soundMuted.set(next);
    this.audio.setMuted(next);
  }

  private resetEntities(): void {
    this.towerFireCooldown = 3.5;
    this.breedCooldown = 0;
    this.soloCaveWaitTimer = 0;
    this.flameHoldUi = { H1: false, H3: false };
    this.audio.stopFlameLoop();

    // Remove projectiles
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];

    // Remove bred dragon eggs & hatchlings
    for (const e of this.caveEggs) this.scene.remove(e.mesh);
    this.caveEggs = [];
    for (const h of this.hatchlings) this.scene.remove(h.mesh);
    this.hatchlings = [];

    // Revive and restore all dragons
    (['H1', 'H3'] as const).forEach((slot) => {
      const d = this.dragons[slot];
      d.alive = true;
      d.hp = d.maxHp;
      d.pos.copy(d.spawnPos);
      d.yaw = d.spawnYaw;
      d.camYaw = d.spawnYaw + Math.PI;
      d.camPitch = 0.25;
      d.alt = 0;
      d.isFlying = slot === 'H3';
      d.targetAlt = slot === 'H3' ? 12 : 0;
      d.heat = 0;
      d.isBreathing = false;
      d.shockTimer = 0;
      d.breathShake = 0;
      d.clawTimer = 0;
      d.roarTimer = 0;
      d.hitFlash = 0;
      d.rig.root.visible = true;
    });

    // Revive and restore all riders
    (['H2', 'H4'] as const).forEach((slot) => {
      const r = this.riders[slot];
      r.alive = true;
      r.hp = r.maxHp;
      r.pos.copy(r.spawnPos);
      r.yaw = r.spawnYaw;
      r.camYaw = r.spawnYaw + Math.PI;
      r.camPitch = 0.22;
      r.isMounted = false;
      r.shieldTimer = 0;
      r.strikeTimer = 0;
      r.strikeCooldown = 0;
      r.hitFlash = 0;
      r.rig.root.visible = true;
    });

    // Restore all Watchtowers
    for (let i = 0; i < this.watchtowers.length; i++) {
      const wt = this.watchtowers[i];
      wt.alive = true;
      wt.hp = wt.maxHp;
      wt.fireCooldown = 2.2 + i * 0.9;
      wt.group.visible = true;
    }

    // Revive all soldiers & elite champions (citadel + watchtowers + camp guards)
    for (const s of this.soldiers) {
      s.alive = true;
      s.hp = s.maxHp;
      s.fleeTimer = 0;
      s.fireCooldown = s.isCampGuard ? 99 : 2.0 + Math.random() * 1.8;
      s.pos.set(s.homeX, groundHeightAt(s.homeX, s.homeZ), s.homeZ);
      s.group.visible = true;
    }

    // Revive and reset Shruikan above Galbatorix's Castle
    if (this.shruikan) {
      const castleY = groundHeightAt(this.castlePos.x, this.castlePos.z);
      this.shruikan.alive = true;
      this.shruikan.hp = this.shruikan.maxHp;
      this.shruikan.provoked = false;
      this.shruikan.hitFlash = 0;
      this.shruikan.orbitAngle = 0;
      this.shruikan.fireCooldown = 3.0;
      this.shruikan.breathTimer = 0;
      this.shruikan.pos.set(this.castlePos.x + 44, castleY + 34, this.castlePos.z);
      this.shruikan.rig.root.position.copy(this.shruikan.pos);
      this.shruikan.rig.root.visible = true;
    }

    this.state.playerMounted.set({ H2: false, H4: false });
    this.state.isMounted.set(false);
    this.resting = { H1: false, H2: false, H3: false, H4: false };
    this.state.playerResting.set({ H1: false, H2: false, H3: false, H4: false });
    this.state.playerInCamp.set({ H1: false, H2: false, H3: false, H4: false });
    this.shelterAnnounced = { H2: false, H4: false };
    this.state.riderHiddenInRock.set({ H2: false, H4: false });
    this.showDamage('Bitva restartována — všichni oživeni!');
  }

  private isInCamp(x: number, z: number): boolean {
    return Math.hypot(x - this.campPos.x, z - this.campPos.z) <= this.campRadius;
  }

  private isRiderHiddenInShelter(slot: 'H2' | 'H4'): boolean {
    if (!this.riders) return false;
    const r = this.riders[slot];
    if (!r.alive || r.isMounted) return false;
    return Math.hypot(r.pos.x - this.shelterPos.x, r.pos.z - this.shelterPos.z) <= this.shelterRadius;
  }

  toggleRest(slot: SlotId): void {
    const isDragon = slot === 'H1' || slot === 'H3';
    if (isDragon ? !this.dragons[slot].alive : !this.riders[slot].alive) return;
    const pos = isDragon ? this.dragons[slot].pos : this.riders[slot].pos;
    if (!this.isInCamp(pos.x, pos.z)) {
      this.showDamage('Dojdi nebo doleť do tábora (jižní mýtina)');
      return;
    }
    const next = !this.resting[slot];
    this.resting[slot] = next;
    if (next && isDragon) {
      const d = this.dragons[slot];
      d.isFlying = false;
      d.targetAlt = 0;
      d.isBreathing = false;
      this.flameHoldUi[slot] = false;
    }
    this.state.playerResting.update((r) => ({ ...r, [slot]: next }));
    this.audio.playTelepathyPing(next ? 'low' : 'resonant');
    this.showDamage(next ? `${slot}: odpočívá u ohně (+HP)` : `${slot}: připraven k boji`);
  }

  private updateCampRest(dt: number): void {
    if (this.campRestRing) {
      const anyResting = this.resting.H1 || this.resting.H2 || this.resting.H3 || this.resting.H4;
      const mat = this.campRestRing.material as THREE.MeshBasicMaterial;
      mat.color.set(anyResting ? '#6cc495' : '#e6b86a');
      mat.opacity = (anyResting ? 0.52 : 0.28) + Math.sin(this.elapsed * 2.2) * 0.08;
    }

    (['H1', 'H3'] as const).forEach((slot) => {
      const d = this.dragons[slot];
      if (!d.alive) {
        this.resting[slot] = false;
        return;
      }
      const inCamp = this.isInCamp(d.pos.x, d.pos.z);
      if (!inCamp && this.resting[slot]) {
        this.resting[slot] = false;
      }
      if (inCamp) {
        const active = this.resting[slot];
        if (active) {
          d.isFlying = false;
          d.targetAlt = 0;
          d.isBreathing = false;
        }
        const healRate = active ? 42 : 14;
        const coolRate = active ? 48 : 26;
        if (d.hp < d.maxHp) d.hp = Math.min(d.maxHp, d.hp + healRate * dt);
        if (d.heat > 0) d.heat = Math.max(0, d.heat - coolRate * dt);
        if (active && d.hp >= d.maxHp && d.heat <= 0.1) {
          this.resting[slot] = false;
          this.showDamage(`${slot}: plně zotaven v táboře!`);
        }
      }
    });

    (['H2', 'H4'] as const).forEach((slot) => {
      const r = this.riders[slot];
      if (!r.alive) {
        this.resting[slot] = false;
        return;
      }
      const inCamp = this.isInCamp(r.pos.x, r.pos.z);
      if (!inCamp && this.resting[slot]) {
        this.resting[slot] = false;
      }
      if (inCamp) {
        const active = this.resting[slot];
        const healRate = active ? 44 : 16;
        if (r.hp < r.maxHp) r.hp = Math.min(r.maxHp, r.hp + healRate * dt);
        if (active && r.hp >= r.maxHp) {
          this.resting[slot] = false;
          this.showDamage(`${slot}: plně zotaven v táboře!`);
        }
      }

      // Sheltered healing rock near the War Camp — hides rider from enemies and heals rapidly!
      const inShelter = this.isRiderHiddenInShelter(slot);
      if (inShelter) {
        if (!this.shelterAnnounced[slot]) {
          this.shelterAnnounced[slot] = true;
          this.audio.playTelepathyPing('low');
          this.showDamage(`${slot}: skryt ve skále — rychlé léčení (+HP)`);
        }
        if (r.hp < r.maxHp) {
          r.hp = Math.min(r.maxHp, r.hp + 42 * dt);
        }
      } else {
        this.shelterAnnounced[slot] = false;
      }
    });

    if (this.shelterRing) {
      const anyHidden = this.isRiderHiddenInShelter('H2') || this.isRiderHiddenInShelter('H4');
      const smat = this.shelterRing.material as THREE.MeshBasicMaterial;
      smat.opacity = (anyHidden ? 0.62 : 0.28) + Math.sin(this.elapsed * 2.8) * 0.08;
    }
  }

  onPointerDown(e: PointerEvent): void {
    if (e.button === 2) {
      this.triggerScanPing();
      return;
    }
    this.pointerDown = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    // Detect which split-screen pane the user dragged in
    const rect = this.mountRef.nativeElement.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
    const count = this.state.playerCount();
    if (count === 1) this.activeDragSlot = 'H1';
    else if (count === 2) this.activeDragSlot = relX < 0.5 ? 'H1' : 'H2';
    else if (count === 3) this.activeDragSlot = relY >= 0.5 ? 'H3' : relX < 0.5 ? 'H1' : 'H2';
    else this.activeDragSlot = relY < 0.5 ? (relX < 0.5 ? 'H1' : 'H2') : relX < 0.5 ? 'H3' : 'H4';
  }

  onPointerMove(e: PointerEvent): void {
    if (!this.pointerDown || this.state.inMainMenu()) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const s = this.activeDragSlot;
    if (s === 'H1' || s === 'H3') {
      this.dragons[s].camYaw -= dx * 0.006;
      this.dragons[s].camPitch = THREE.MathUtils.clamp(this.dragons[s].camPitch + dy * 0.005, -0.05, 0.85);
    } else {
      this.riders[s].camYaw -= dx * 0.006;
      this.riders[s].camPitch = THREE.MathUtils.clamp(this.riders[s].camPitch + dy * 0.005, -0.05, 0.85);
    }
  }

  onPointerUp(): void {
    this.pointerDown = false;
  }

  onKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);

    if (e.code === 'Space' && !this.state.inMainMenu()) {
      e.preventDefault();
      if (!e.repeat) this.startFlame('H1');
    } else if (e.code === 'KeyU' && !e.repeat && this.isHumanSlot('H3')) {
      this.startFlame('H3');
    } else if (e.code === 'KeyR' && !e.repeat) {
      this.toggleFlight('H1');
    } else if (e.code === 'KeyO' && !e.repeat && this.isHumanSlot('H3')) {
      this.toggleFlight('H3');
    } else if (e.code === 'KeyF' && !e.repeat) {
      this.triggerClaw('H1');
    } else if (e.code === 'KeyP' && !e.repeat && this.isHumanSlot('H3')) {
      this.triggerClaw('H3');
    } else if (e.code === 'ShiftRight' && !e.repeat && this.isHumanSlot('H2')) {
      this.tryToggleMount('H2');
    } else if (e.code === 'Numpad0' && !e.repeat && this.isHumanSlot('H4')) {
      this.tryToggleMount('H4');
    } else if (e.code === 'Enter' && !e.repeat && !this.state.inMainMenu() && this.isHumanSlot('H2')) {
      this.triggerRiderStrike('H2');
    } else if (e.code === 'NumpadEnter' && !e.repeat && !this.state.inMainMenu() && this.isHumanSlot('H4')) {
      this.triggerRiderStrike('H4');
    } else if (e.code === 'NumpadAdd' && !e.repeat && !this.state.inMainMenu() && this.isHumanSlot('H4')) {
      this.triggerRiderShield('H4');
    } else if (e.code === 'Slash' && !e.repeat && !this.state.inMainMenu() && this.isHumanSlot('H2')) {
      this.triggerRiderShield('H2');
    } else if (e.code === 'KeyE' && !e.repeat && !this.state.inMainMenu()) {
      this.toggleRest('H1');
    } else if (e.code === 'KeyQ' && !e.repeat) {
      this.triggerScanPing();
    } else if (e.code === 'Tab' && !e.repeat && !this.state.inMainMenu()) {
      e.preventDefault();
      this.state.radialOpen.set(!this.state.radialOpen());
    } else if (e.code === 'KeyG' && !e.repeat && !this.state.inMainMenu()) {
      this.state.caveMapOpen.update((v) => !v);
    } else if (e.code === 'KeyH' && !e.repeat) {
      this.state.dockCollapsed.update((v) => !v);
    } else if (e.code === 'Escape') {
      this.state.caveMapOpen.set(false);
      this.state.radialOpen.set(false);
      this.state.ancientWheelOpen.set(false);
    }
  }

  private syncCustomCaves(records: { id: string; x: number; z: number; isCustom?: boolean }[]): void {
    const customRecords = records.filter((r) => r.isCustom);
    const activeIds = new Set(customRecords.map((r) => r.id));

    for (const [id, mesh] of this.customCaveMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.customCaveMeshes.delete(id);
      }
    }
    this.dragonCaves = this.dragonCaves.filter((c) => !c.isCustom || activeIds.has(c.id));

    for (const rec of customRecords) {
      if (this.customCaveMeshes.has(rec.id)) continue;
      const rotY = Math.atan2(-rec.x, -rec.z);
      const caveMountain = buildGreatCaveMountain(false);
      caveMountain.position.set(rec.x, groundHeightAt(rec.x, rec.z), rec.z);
      caveMountain.rotation.y = rotY;
      this.scene.add(caveMountain);
      this.customCaveMeshes.set(rec.id, caveMountain);
      this.dragonCaves.push({ id: rec.id, x: rec.x, z: rec.z, rotY, isPrimary: false, isCustom: true });
    }
  }

  private teleportToCave(caveId: string, x: number, z: number, who: 'all' | 'dragons' | 'riders', caveName: string): void {
    const idx = Number.parseInt(caveId.replace('cave-', ''), 10);
    const cave =
      this.dragonCaves.find((c) => c.id === caveId) ??
      (Number.isFinite(idx) ? this.dragonCaves[idx] : undefined) ?? {
        id: caveId,
        x,
        z,
        rotY: Math.atan2(-x, -z),
        isPrimary: false,
      };
    const floorY = groundHeightAt(cave.x, cave.z) + CAVE_ELEVATION + 0.4;
    const faceYaw = cave.rotY + Math.PI;
    const moveDragons = who === 'all' || who === 'dragons';
    const moveRiders = who === 'all' || who === 'riders';

    if (moveDragons) {
      if (this.dragons.H1.alive && this.isHumanSlot('H1')) {
        const pt = this.specificCaveLocalToWorld(cave, -4.2, -3.5);
        this.dragons.H1.pos.set(pt.x, floorY, pt.z);
        this.dragons.H1.yaw = faceYaw;
        this.dragons.H1.camYaw = cave.rotY;
        this.dragons.H1.isFlying = false;
        this.dragons.H1.targetAlt = 0;
        this.dragons.H1.alt = 0;
      }
      if (this.dragons.H3.alive && this.isHumanSlot('H3')) {
        const pt = this.specificCaveLocalToWorld(cave, 4.2, -3.5);
        this.dragons.H3.pos.set(pt.x, floorY, pt.z);
        this.dragons.H3.yaw = faceYaw;
        this.dragons.H3.camYaw = cave.rotY;
        this.dragons.H3.isFlying = false;
        this.dragons.H3.targetAlt = 0;
        this.dragons.H3.alt = 0;
      }
    }

    if (moveRiders) {
      if (this.riders.H2.alive && this.isHumanSlot('H2')) {
        if (this.riders.H2.isMounted && who === 'riders') {
          this.riders.H2.isMounted = false;
          this.state.playerMounted.update((m) => ({ ...m, H2: false }));
          this.state.isMounted.set(false);
        }
        if (!this.riders.H2.isMounted) {
          const pt = this.specificCaveLocalToWorld(cave, -2.5, 4.5);
          this.riders.H2.pos.set(pt.x, floorY, pt.z);
          this.riders.H2.yaw = faceYaw;
          this.riders.H2.camYaw = cave.rotY;
        }
      }
      if (this.riders.H4.alive && this.isHumanSlot('H4')) {
        if (this.riders.H4.isMounted && who === 'riders') {
          this.riders.H4.isMounted = false;
          this.state.playerMounted.update((m) => ({ ...m, H4: false }));
        }
        if (!this.riders.H4.isMounted) {
          const pt = this.specificCaveLocalToWorld(cave, 2.5, 4.5);
          this.riders.H4.pos.set(pt.x, floorY, pt.z);
          this.riders.H4.yaw = faceYaw;
          this.riders.H4.camYaw = cave.rotY;
        }
      }
    }

    this.audio.playTelepathyPing('resonant');
    const whoLabel = who === 'riders' ? 'Jezdec vstoupil' : who === 'dragons' ? 'Drak vstoupil' : 'Skupina vstoupila';
    this.showDamage(`${whoLabel} do jeskyně: ${caveName}`);
  }

  onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
    if (e.code === 'Space') this.stopFlame('H1');
    if (e.code === 'KeyU' && this.isHumanSlot('H3')) this.stopFlame('H3');
  }

  onResize(): void {
    if (!this.renderer || !this.mountRef) return;
    const container = this.mountRef.nativeElement;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || 600;
    this.renderer.setSize(w, h);
  }
}
