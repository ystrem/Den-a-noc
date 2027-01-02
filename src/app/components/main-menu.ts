import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  CHARACTER_PROFILES,
  DRAGON_SCALE_PRESETS,
  RIDER_ARMOR_PRESETS,
} from '../models/game.data';
import { GameState } from '../services/game-state';

@Component({
  selector: 'app-main-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div class="fixed inset-0 z-30 overflow-y-auto bg-[#090a0e]/78 flex flex-col justify-between">
      <div class="max-w-[1220px] w-full mx-auto px-6 py-8 md:py-10 space-y-8 my-auto">
        <!-- Hero Header -->
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#e8e5df]/12 pb-6">
          <div>
            <p class="text-xs text-[#d96b27]">Temný středověk · 1 až 4 hráči na jedné obrazovce</p>
            <h1 class="font-display text-4xl sm:text-5xl font-bold text-[#f2eee7] mt-1 tracking-wide">
              Dračí cesta
            </h1>
            <p class="text-sm text-[#b4afa6] mt-2 max-w-xl leading-relaxed">
              Vyber počet hráčů a uprav pohlaví i vzhled draků a jezdců. Obrazovka se po spuštění automaticky rozdělí podle počtu hráčů.
            </p>
          </div>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              class="flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold rounded-xl bg-[#261611] border border-[#ff7d3b]/55 text-[#ffb48a] hover:bg-[#351f17] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shadow-lg"
              (click)="state.dragonSkillsOpen.set(true)"
            >
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">auto_graph</mat-icon>
              <span>Strom dovedností</span>
              @if (state.totalDragonSkillPoints() > 0) {
                <span class="px-1.5 py-0.5 rounded bg-[#ff7d3b] text-[#0c0d10] text-[10px] font-mono-tech font-bold leading-none tabular-nums">
                  {{ state.totalDragonSkillPoints() }}
                </span>
              }
            </button>
            <button
              type="button"
              class="flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold rounded-xl bg-[#241b12] border border-[#e6b86a]/55 text-[#f3cf8c] hover:bg-[#332619] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shadow-lg"
              (click)="state.forgeOpen.set(true)"
            >
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">hardware</mat-icon>
              Kovář relikvií
            </button>
            <button
              type="button"
              class="flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold rounded-xl bg-[#d96b27] text-[#0c0d10] hover:bg-[#e77e3d] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shadow-lg"
              (click)="state.startGame()"
            >
              <mat-icon class="!text-[20px] !w-[20px] !h-[20px]">play_arrow</mat-icon>
              Spustit hru
            </button>
          </div>
        </div>

        <!-- Player count & split-screen preview -->
        <div class="flex flex-wrap items-center justify-between gap-5 bg-[#12141b]/92 border border-[#e8e5df]/12 rounded-xl px-5 py-4">
          <div class="space-y-2">
            <span class="block text-xs text-[#a8a49c]">Počet hráčů (rozdělení obrazovky)</span>
            <div class="flex flex-wrap items-center gap-1.5">
              @for (n of counts; track n) {
                <button
                  type="button"
                  class="px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
                  [class.bg-[#d96b27]]="state.playerCount() === n"
                  [class.text-[#0c0d10]]="state.playerCount() === n"
                  [class.border-[#d96b27]]="state.playerCount() === n"
                  [class.bg-[#1a1d26]]="state.playerCount() !== n"
                  [class.text-[#d5d0c7]]="state.playerCount() !== n"
                  [class.border-[#e8e5df]/12]="state.playerCount() !== n"
                  (click)="state.setPlayerCount(n)"
                >
                  {{ n }} {{ n === 1 ? 'hráč' : (n < 5 ? 'hráči' : 'hráčů') }}
                </button>
              }
            </div>
          </div>

          <!-- Visual miniature split-screen layout preview -->
          <div class="flex items-center gap-4">
            <div class="w-28 h-16 rounded-md border border-[#e8e5df]/20 bg-[#0a0b0e] p-1 grid gap-1"
              [class.grid-cols-1]="state.playerCount() === 1"
              [class.grid-cols-2]="state.playerCount() >= 2"
              [class.grid-rows-2]="state.playerCount() >= 3"
            >
              <div class="rounded-[2px] bg-[#d96b27]/40 border border-[#d96b27]/60 flex items-center justify-center text-[9px] font-mono-tech text-[#f2e8dd]">H1</div>
              @if (state.playerCount() >= 2) {
                <div class="rounded-[2px] bg-[#5ca4be]/35 border border-[#5ca4be]/60 flex items-center justify-center text-[9px] font-mono-tech text-[#e2f2f7]">H2</div>
              }
              @if (state.playerCount() === 3) {
                <div class="col-span-2 rounded-[2px] bg-[#c2423d]/40 border border-[#c2423d]/60 flex items-center justify-center text-[9px] font-mono-tech text-[#f7e5e4]">H3</div>
              }
              @if (state.playerCount() === 4) {
                <div class="rounded-[2px] bg-[#c2423d]/40 border border-[#c2423d]/60 flex items-center justify-center text-[9px] font-mono-tech text-[#f7e5e4]">H3</div>
                <div class="rounded-[2px] bg-[#d19843]/35 border border-[#d19843]/60 flex items-center justify-center text-[9px] font-mono-tech text-[#f7edd9]">H4</div>
              }
            </div>
            <div class="text-xs text-[#9c978e] leading-snug max-w-[190px]">
              <p class="text-[#ece9e3] font-medium">
                @if (state.connectedGamepadCount() > 0) {
                  Připojeno ovladačů: {{ state.connectedGamepadCount() }}
                } @else {
                  Podpora až 4 ovladačů
                }
              </p>
              <p class="mt-0.5">Klávesnice funguje souběžně pro testování.</p>
            </div>
          </div>
        </div>

        <!-- Active player customization cards -->
        <div
          class="grid gap-4"
          [class.md:grid-cols-1]="state.playerCount() === 1"
          [class.md:grid-cols-2]="state.playerCount() === 2"
          [class.lg:grid-cols-3]="state.playerCount() === 3"
          [class.lg:grid-cols-4]="state.playerCount() === 4"
        >
          <!-- H1 Dragon -->
          <div class="bg-[#12141b]/92 border border-[#e8e5df]/12 rounded-xl p-4 space-y-3.5">
            <div class="flex items-baseline justify-between">
              <span class="font-display text-lg font-semibold text-[#ece9e3]">{{ state.dragons().H1.name }}</span>
              <span class="text-[11px] font-mono-tech text-[#d96b27]">H1 · Drak</span>
            </div>

            <div class="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                class="py-1.5 text-xs rounded-md border transition-colors cursor-pointer"
                [class.bg-[#252a35]]="state.dragons().H1.gender === 'male'"
                [class.border-[#d96b27]]="state.dragons().H1.gender === 'male'"
                [class.text-white]="state.dragons().H1.gender === 'male'"
                [class.border-[#e8e5df]/10]="state.dragons().H1.gender !== 'male'"
                [class.text-[#98938a]]="state.dragons().H1.gender !== 'male'"
                (click)="setDragonGender('H1', 'male')"
              >Samec</button>
              <button
                type="button"
                class="py-1.5 text-xs rounded-md border transition-colors cursor-pointer"
                [class.bg-[#252a35]]="state.dragons().H1.gender === 'female'"
                [class.border-[#d96b27]]="state.dragons().H1.gender === 'female'"
                [class.text-white]="state.dragons().H1.gender === 'female'"
                [class.border-[#e8e5df]/10]="state.dragons().H1.gender !== 'female'"
                [class.text-[#98938a]]="state.dragons().H1.gender !== 'female'"
                (click)="setDragonGender('H1', 'female')"
              >Samička</button>
            </div>

            <div class="grid grid-cols-2 gap-1.5">
              @for (p of scalePresets; track p.id) {
                <button
                  type="button"
                  class="flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-[11px] transition-colors cursor-pointer"
                  [class.border-[#d96b27]]="state.dragons().H1.scalePresetId === p.id"
                  [class.bg-[#222631]]="state.dragons().H1.scalePresetId === p.id"
                  [class.border-[#e8e5df]/10]="state.dragons().H1.scalePresetId !== p.id"
                  (click)="applyScale('H1', p.id)"
                >
                  <span class="w-3 h-3 rounded-sm shrink-0" [style.background]="p.plasmaColor"></span>
                  <span class="truncate text-[#e8e5df]">{{ p.label }}</span>
                </button>
              }
            </div>

            <div class="flex items-center gap-1.5 pt-1">
              <span class="text-[11px] text-[#8d8980] mr-auto">Rohy:</span>
              @for (v of variants; track v) {
                <button
                  type="button"
                  class="w-7 h-7 text-xs rounded border cursor-pointer"
                  [class.bg-[#d96b27]]="state.dragons().H1.hornVariant === v"
                  [class.text-[#0c0d10]]="state.dragons().H1.hornVariant === v"
                  [class.border-[#d96b27]]="state.dragons().H1.hornVariant === v"
                  [class.border-[#e8e5df]/12]="state.dragons().H1.hornVariant !== v"
                  [class.text-[#a8a49c]]="state.dragons().H1.hornVariant !== v"
                  (click)="state.updateDragon('H1', { hornVariant: v })"
                >{{ v + 1 }}</button>
              }
            </div>

            <p class="text-[11px] text-[#8d8980] pt-2 border-t border-[#e8e5df]/8 font-mono-tech">
              Gamepad 1 · WASD · Mezerník · R · C/V
            </p>
          </div>

          <!-- H2 Rider -->
          @if (state.playerCount() >= 2) {
            <div class="bg-[#12141b]/92 border border-[#e8e5df]/12 rounded-xl p-4 space-y-3.5">
              <div class="flex items-baseline justify-between">
                <span class="font-display text-lg font-semibold text-[#ece9e3]">{{ state.riders().H2.name }}</span>
                <span class="text-[11px] font-mono-tech text-[#5ca4be]">H2 · Jezdec</span>
              </div>

              <div class="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  class="py-1.5 text-xs rounded-md border transition-colors cursor-pointer"
                  [class.bg-[#252a35]]="state.riders().H2.gender === 'male'"
                  [class.border-[#5ca4be]]="state.riders().H2.gender === 'male'"
                  [class.text-white]="state.riders().H2.gender === 'male'"
                  [class.border-[#e8e5df]/10]="state.riders().H2.gender !== 'male'"
                  [class.text-[#98938a]]="state.riders().H2.gender !== 'male'"
                  (click)="setRiderGender('H2', 'male')"
                >Muž</button>
                <button
                  type="button"
                  class="py-1.5 text-xs rounded-md border transition-colors cursor-pointer"
                  [class.bg-[#252a35]]="state.riders().H2.gender === 'female'"
                  [class.border-[#5ca4be]]="state.riders().H2.gender === 'female'"
                  [class.text-white]="state.riders().H2.gender === 'female'"
                  [class.border-[#e8e5df]/10]="state.riders().H2.gender !== 'female'"
                  [class.text-[#98938a]]="state.riders().H2.gender !== 'female'"
                  (click)="setRiderGender('H2', 'female')"
                >Žena</button>
              </div>

              <div class="grid grid-cols-2 gap-1.5">
                @for (p of armorPresets; track p.id) {
                  <button
                    type="button"
                    class="flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-[11px] transition-colors cursor-pointer"
                    [class.border-[#5ca4be]]="state.riders().H2.armorPresetId === p.id"
                    [class.bg-[#222631]]="state.riders().H2.armorPresetId === p.id"
                    [class.border-[#e8e5df]/10]="state.riders().H2.armorPresetId !== p.id"
                    (click)="applyArmor('H2', p.id)"
                  >
                    <span class="w-3 h-3 rounded-sm shrink-0" [style.background]="p.runeColor"></span>
                    <span class="truncate text-[#e8e5df]">{{ p.label }}</span>
                  </button>
                }
              </div>

              <div class="flex gap-1.5 pt-1">
                <button
                  type="button"
                  class="flex-1 py-1 text-[11px] rounded border cursor-pointer"
                  [class.border-[#5ca4be]]="state.riders().H2.showHelmet"
                  [class.text-white]="state.riders().H2.showHelmet"
                  [class.border-[#e8e5df]/12]="!state.riders().H2.showHelmet"
                  [class.text-[#8d8980]]="!state.riders().H2.showHelmet"
                  (click)="togglePart('H2', 'showHelmet')"
                >Helma</button>
                <button
                  type="button"
                  class="flex-1 py-1 text-[11px] rounded border cursor-pointer"
                  [class.border-[#5ca4be]]="state.riders().H2.showCloak"
                  [class.text-white]="state.riders().H2.showCloak"
                  [class.border-[#e8e5df]/12]="!state.riders().H2.showCloak"
                  [class.text-[#8d8980]]="!state.riders().H2.showCloak"
                  (click)="togglePart('H2', 'showCloak')"
                >Plášť</button>
              </div>

              <p class="text-[11px] text-[#8d8980] pt-2 border-t border-[#e8e5df]/8 font-mono-tech">
                Gamepad 2 · Šipky · Enter · RShift
              </p>
            </div>
          }

          <!-- H3 Dragon -->
          @if (state.playerCount() >= 3) {
            <div class="bg-[#12141b]/92 border border-[#e8e5df]/12 rounded-xl p-4 space-y-3.5">
              <div class="flex items-baseline justify-between">
                <span class="font-display text-lg font-semibold text-[#ece9e3]">{{ state.dragons().H3.name }}</span>
                <span class="text-[11px] font-mono-tech text-[#c2423d]">H3 · Drak</span>
              </div>

              <div class="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  class="py-1.5 text-xs rounded-md border transition-colors cursor-pointer"
                  [class.bg-[#252a35]]="state.dragons().H3.gender === 'male'"
                  [class.border-[#c2423d]]="state.dragons().H3.gender === 'male'"
                  [class.text-white]="state.dragons().H3.gender === 'male'"
                  [class.border-[#e8e5df]/10]="state.dragons().H3.gender !== 'male'"
                  [class.text-[#98938a]]="state.dragons().H3.gender !== 'male'"
                  (click)="setDragonGender('H3', 'male')"
                >Samec</button>
                <button
                  type="button"
                  class="py-1.5 text-xs rounded-md border transition-colors cursor-pointer"
                  [class.bg-[#252a35]]="state.dragons().H3.gender === 'female'"
                  [class.border-[#c2423d]]="state.dragons().H3.gender === 'female'"
                  [class.text-white]="state.dragons().H3.gender === 'female'"
                  [class.border-[#e8e5df]/10]="state.dragons().H3.gender !== 'female'"
                  [class.text-[#98938a]]="state.dragons().H3.gender !== 'female'"
                  (click)="setDragonGender('H3', 'female')"
                >Samička</button>
              </div>

              <div class="grid grid-cols-2 gap-1.5">
                @for (p of scalePresets; track p.id) {
                  <button
                    type="button"
                    class="flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-[11px] transition-colors cursor-pointer"
                    [class.border-[#c2423d]]="state.dragons().H3.scalePresetId === p.id"
                    [class.bg-[#222631]]="state.dragons().H3.scalePresetId === p.id"
                    [class.border-[#e8e5df]/10]="state.dragons().H3.scalePresetId !== p.id"
                    (click)="applyScale('H3', p.id)"
                  >
                    <span class="w-3 h-3 rounded-sm shrink-0" [style.background]="p.plasmaColor"></span>
                    <span class="truncate text-[#e8e5df]">{{ p.label }}</span>
                  </button>
                }
              </div>

              <div class="flex items-center gap-1.5 pt-1">
                <span class="text-[11px] text-[#8d8980] mr-auto">Rohy:</span>
                @for (v of variants; track v) {
                  <button
                    type="button"
                    class="w-7 h-7 text-xs rounded border cursor-pointer"
                    [class.bg-[#c2423d]]="state.dragons().H3.hornVariant === v"
                    [class.text-white]="state.dragons().H3.hornVariant === v"
                    [class.border-[#c2423d]]="state.dragons().H3.hornVariant === v"
                    [class.border-[#e8e5df]/12]="state.dragons().H3.hornVariant !== v"
                    [class.text-[#a8a49c]]="state.dragons().H3.hornVariant !== v"
                    (click)="state.updateDragon('H3', { hornVariant: v })"
                  >{{ v + 1 }}</button>
                }
              </div>

              <p class="text-[11px] text-[#8d8980] pt-2 border-t border-[#e8e5df]/8 font-mono-tech">
                Gamepad 3 · IJKL · U · O · N/M
              </p>
            </div>
          }

          <!-- H4 Rider -->
          @if (state.playerCount() === 4) {
            <div class="bg-[#12141b]/92 border border-[#e8e5df]/12 rounded-xl p-4 space-y-3.5">
              <div class="flex items-baseline justify-between">
                <span class="font-display text-lg font-semibold text-[#ece9e3]">{{ state.riders().H4.name }}</span>
                <span class="text-[11px] font-mono-tech text-[#d19843]">H4 · Jezdec</span>
              </div>

              <div class="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  class="py-1.5 text-xs rounded-md border transition-colors cursor-pointer"
                  [class.bg-[#252a35]]="state.riders().H4.gender === 'male'"
                  [class.border-[#d19843]]="state.riders().H4.gender === 'male'"
                  [class.text-white]="state.riders().H4.gender === 'male'"
                  [class.border-[#e8e5df]/10]="state.riders().H4.gender !== 'male'"
                  [class.text-[#98938a]]="state.riders().H4.gender !== 'male'"
                  (click)="setRiderGender('H4', 'male')"
                >Muž</button>
                <button
                  type="button"
                  class="py-1.5 text-xs rounded-md border transition-colors cursor-pointer"
                  [class.bg-[#252a35]]="state.riders().H4.gender === 'female'"
                  [class.border-[#d19843]]="state.riders().H4.gender === 'female'"
                  [class.text-white]="state.riders().H4.gender === 'female'"
                  [class.border-[#e8e5df]/10]="state.riders().H4.gender !== 'female'"
                  [class.text-[#98938a]]="state.riders().H4.gender !== 'female'"
                  (click)="setRiderGender('H4', 'female')"
                >Žena</button>
              </div>

              <div class="grid grid-cols-2 gap-1.5">
                @for (p of armorPresets; track p.id) {
                  <button
                    type="button"
                    class="flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-[11px] transition-colors cursor-pointer"
                    [class.border-[#d19843]]="state.riders().H4.armorPresetId === p.id"
                    [class.bg-[#222631]]="state.riders().H4.armorPresetId === p.id"
                    [class.border-[#e8e5df]/10]="state.riders().H4.armorPresetId !== p.id"
                    (click)="applyArmor('H4', p.id)"
                  >
                    <span class="w-3 h-3 rounded-sm shrink-0" [style.background]="p.runeColor"></span>
                    <span class="truncate text-[#e8e5df]">{{ p.label }}</span>
                  </button>
                }
              </div>

              <div class="flex gap-1.5 pt-1">
                <button
                  type="button"
                  class="flex-1 py-1 text-[11px] rounded border cursor-pointer"
                  [class.border-[#d19843]]="state.riders().H4.showHelmet"
                  [class.text-white]="state.riders().H4.showHelmet"
                  [class.border-[#e8e5df]/12]="!state.riders().H4.showHelmet"
                  [class.text-[#8d8980]]="!state.riders().H4.showHelmet"
                  (click)="togglePart('H4', 'showHelmet')"
                >Helma</button>
                <button
                  type="button"
                  class="flex-1 py-1 text-[11px] rounded border cursor-pointer"
                  [class.border-[#d19843]]="state.riders().H4.showCloak"
                  [class.text-white]="state.riders().H4.showCloak"
                  [class.border-[#e8e5df]/12]="!state.riders().H4.showCloak"
                  [class.text-[#8d8980]]="!state.riders().H4.showCloak"
                  (click)="togglePart('H4', 'showCloak')"
                >Plášť</button>
              </div>

              <p class="text-[11px] text-[#8d8980] pt-2 border-t border-[#e8e5df]/8 font-mono-tech">
                Gamepad 4 · Numpad 8456
              </p>
            </div>
          }
        </div>

        <!-- Footer quick hint + secret dragon pair callout -->
        <div class="flex flex-wrap items-center justify-between gap-4 text-xs text-[#a8a49c] border-t border-[#e8e5df]/10 pt-4">
          <span>
            @if (state.playerCount() >= 3 && state.isSecretDragonPair()) {
              <strong class="text-[#d96b27] font-medium">Tajná dvojice aktivní:</strong>
              {{ state.dragons().H1.name }} a {{ state.dragons().H3.name }} tvoří pár (samec + samička) — odemyká linii Nového rodu.
            } @else {
              Tip: Celé menu i hru ovládáš gamepadem — LS/D-Pad pohyb · A potvrdit · LB/RB počet hráčů · ≡ / Start hrát.
            }
          </span>
          <span class="whitespace-nowrap">
            Let: RT/LT výš/níž · ≡ a šipky zprávy · Select menu
          </span>
        </div>
      </div>
    </div>
  `,
})
export class MainMenu {
  readonly state = inject(GameState);
  readonly counts: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
  readonly variants: (0 | 1 | 2)[] = [0, 1, 2];
  readonly scalePresets = DRAGON_SCALE_PRESETS;
  readonly armorPresets = RIDER_ARMOR_PRESETS;

  setDragonGender(slot: 'H1' | 'H3', gender: 'male' | 'female'): void {
    const prof = CHARACTER_PROFILES.find((p) => p.slot === slot);
    const name = prof ? (gender === 'male' ? prof.defaultMale : prof.defaultFemale) : this.state.dragons()[slot].name;
    this.state.updateDragon(slot, { gender, name });
  }

  setRiderGender(slot: 'H2' | 'H4', gender: 'male' | 'female'): void {
    const prof = CHARACTER_PROFILES.find((p) => p.slot === slot);
    const name = prof ? (gender === 'male' ? prof.defaultMale : prof.defaultFemale) : this.state.riders()[slot].name;
    this.state.updateRider(slot, { gender, name });
  }

  applyScale(slot: 'H1' | 'H3', presetId: string): void {
    const found = this.scalePresets.find((p) => p.id === presetId);
    if (!found) return;
    this.state.updateDragon(slot, {
      scalePresetId: found.id,
      scaleColor: found.scaleColor,
      armorColor: found.armorColor,
      plasmaColor: found.plasmaColor,
    });
  }

  applyArmor(slot: 'H2' | 'H4', presetId: string): void {
    const found = this.armorPresets.find((p) => p.id === presetId);
    if (!found) return;
    this.state.updateRider(slot, {
      armorPresetId: found.id,
      armorColor: found.armorColor,
      clothColor: found.clothColor,
      runeColor: found.runeColor,
    });
  }

  togglePart(slot: 'H2' | 'H4', part: 'showHelmet' | 'showCloak'): void {
    const curr = this.state.riders()[slot];
    this.state.updateRider(slot, { [part]: !curr[part] });
  }
}
