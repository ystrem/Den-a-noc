import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  CHARACTER_PROFILES,
  DRAGON_SCALE_PRESETS,
  RIDER_ARMOR_PRESETS,
} from '../models/game.data';
import { GameState } from '../services/game-state';

@Component({
  selector: 'app-character-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div class="max-w-[1200px] mx-auto px-6 py-10 space-y-10">
      <div class="flex flex-wrap items-end justify-between gap-4 border-b border-[#e8e5df]/10 pb-6">
        <div>
          <p class="text-xs text-[#d96b27]">Úprava všech čtyř rolí · ukládá se automaticky</p>
          <h2 class="font-display text-3xl font-semibold text-[#ece9e3] mt-1">Editor draků a jezdců</h2>
        </div>
        <button
          type="button"
          class="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#d96b27] text-[#0c0d10] hover:bg-[#e57c3b] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          (click)="state.activeView.set('arena')"
        >
          <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">visibility</mat-icon>
          Zobrazit změny ve 3D
        </button>
      </div>

      <!-- Secret pair status line (clean unboxed text) -->
      <div class="flex flex-wrap items-center justify-between gap-4 bg-[#151820] border border-[#e8e5df]/10 rounded-xl px-5 py-4">
        <div class="text-sm">
          <span class="font-semibold text-[#ece9e3]">Složení dračí dvojice:</span>
          <span class="text-[#c7c2b9] ml-2">
            {{ state.dragons().H1.name }} ({{ state.dragons().H1.gender === 'male' ? 'samec' : 'samička' }})
            ·
            {{ state.dragons().H3.name }} ({{ state.dragons().H3.gender === 'male' ? 'samec' : 'samička' }})
          </span>
        </div>
        <div class="text-xs font-medium" [style.color]="state.isSecretDragonPair() ? '#d96b27' : '#8e8a81'">
          {{ state.isSecretDragonPair() ? 'Odemčena tajná linie: Vzpoura křídel / Nový rod' : 'Stejné pohlaví: klasická rivalita bez nového rodu' }}
        </div>
      </div>

      <div class="grid lg:grid-cols-2 gap-8 items-start">
        <!-- Dragon Editor -->
        <section class="bg-[#151820] border border-[#e8e5df]/10 rounded-xl p-6 space-y-6">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h3 class="font-display text-xl font-semibold text-[#ece9e3]">Drak</h3>
              <p class="text-xs text-[#9c978e] mt-0.5">Mění 3D siluetu rohů, křídel, šupin i barvu plamene.</p>
            </div>
            <div class="flex items-center gap-1 bg-[#1e222c] p-0.5 rounded-lg border border-[#e8e5df]/10">
              <button
                type="button"
                class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                [class.bg-[#d96b27]]="dragonTab() === 'H1'"
                [class.text-[#0c0d10]]="dragonTab() === 'H1'"
                [class.text-[#b9b4aa]]="dragonTab() !== 'H1'"
                (click)="selectDragonSlot('H1')"
              >
                H1
              </button>
              <button
                type="button"
                class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                [class.bg-[#c2423d]]="dragonTab() === 'H3'"
                [class.text-white]="dragonTab() === 'H3'"
                [class.text-[#b9b4aa]]="dragonTab() !== 'H3'"
                (click)="selectDragonSlot('H3')"
              >
                H3
              </button>
            </div>
          </div>

          <!-- Gender -->
          <div class="space-y-2">
            <span class="block text-xs text-[#b5b0a7]">Pohlaví draka</span>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                class="py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
                [class.bg-[#242833]]="state.dragons()[dragonTab()].gender === 'male'"
                [class.border-[#d96b27]]="state.dragons()[dragonTab()].gender === 'male'"
                [class.text-white]="state.dragons()[dragonTab()].gender === 'male'"
                [class.border-[#e8e5df]/10]="state.dragons()[dragonTab()].gender !== 'male'"
                [class.text-[#9c978e]]="state.dragons()[dragonTab()].gender !== 'male'"
                (click)="setDragonGender('male')"
              >
                Samec (širší pláty a rohy)
              </button>
              <button
                type="button"
                class="py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
                [class.bg-[#242833]]="state.dragons()[dragonTab()].gender === 'female'"
                [class.border-[#d96b27]]="state.dragons()[dragonTab()].gender === 'female'"
                [class.text-white]="state.dragons()[dragonTab()].gender === 'female'"
                [class.border-[#e8e5df]/10]="state.dragons()[dragonTab()].gender !== 'female'"
                [class.text-[#9c978e]]="state.dragons()[dragonTab()].gender !== 'female'"
                (click)="setDragonGender('female')"
              >
                Samička (delší křídla a hřeben)
              </button>
            </div>
          </div>

          <!-- Name -->
          <div class="space-y-2">
            <label for="dragon-name" class="block text-xs text-[#b5b0a7]">Vlastní jméno</label>
            <input
              id="dragon-name"
              type="text"
              [formControl]="dragonNameCtrl"
              (blur)="saveDragonName()"
              (keydown.enter)="saveDragonName()"
              class="w-full px-3 py-2 text-sm rounded-lg bg-[#0f1217] border border-[#e8e5df]/14 text-[#ece9e3] focus:outline-none focus:border-[#d96b27]"
            />
          </div>

          <!-- Scale Preset -->
          <div class="space-y-2">
            <span class="block text-xs text-[#b5b0a7]">Šupiny a kovové pláty</span>
            <div class="grid grid-cols-2 gap-2">
              @for (preset of scalePresets; track preset.id) {
                <button
                  type="button"
                  class="flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer"
                  [class.bg-[#232732]]="state.dragons()[dragonTab()].scalePresetId === preset.id"
                  [class.border-[#d96b27]]="state.dragons()[dragonTab()].scalePresetId === preset.id"
                  [class.border-[#e8e5df]/10]="state.dragons()[dragonTab()].scalePresetId !== preset.id"
                  (click)="applyScalePreset(preset.id)"
                >
                  <span class="w-4 h-4 rounded-sm shrink-0 border border-white/15" [style.background]="preset.plasmaColor"></span>
                  <span class="text-xs text-[#e8e5df] truncate">{{ preset.label }}</span>
                </button>
              }
            </div>
          </div>

          <!-- Horns & Wing armor -->
          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-2">
              <span class="block text-xs text-[#b5b0a7]">Tvar rohů</span>
              <div class="flex gap-1.5">
                @for (v of variants; track v) {
                  <button
                    type="button"
                    class="flex-1 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer"
                    [class.bg-[#d96b27]]="state.dragons()[dragonTab()].hornVariant === v"
                    [class.text-[#0c0d10]]="state.dragons()[dragonTab()].hornVariant === v"
                    [class.border-[#d96b27]]="state.dragons()[dragonTab()].hornVariant === v"
                    [class.border-[#e8e5df]/12]="state.dragons()[dragonTab()].hornVariant !== v"
                    [class.text-[#b5b0a7]]="state.dragons()[dragonTab()].hornVariant !== v"
                    (click)="state.updateDragon(dragonTab(), { hornVariant: v })"
                  >
                    {{ v + 1 }}
                  </button>
                }
              </div>
            </div>
            <div class="space-y-2">
              <span class="block text-xs text-[#b5b0a7]">Pancíř křídel</span>
              <div class="flex gap-1.5">
                @for (v of variants; track v) {
                  <button
                    type="button"
                    class="flex-1 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer"
                    [class.bg-[#d96b27]]="state.dragons()[dragonTab()].wingArmorVariant === v"
                    [class.text-[#0c0d10]]="state.dragons()[dragonTab()].wingArmorVariant === v"
                    [class.border-[#d96b27]]="state.dragons()[dragonTab()].wingArmorVariant === v"
                    [class.border-[#e8e5df]/12]="state.dragons()[dragonTab()].wingArmorVariant !== v"
                    [class.text-[#b5b0a7]]="state.dragons()[dragonTab()].wingArmorVariant !== v"
                    (click)="state.updateDragon(dragonTab(), { wingArmorVariant: v })"
                  >
                    {{ v + 1 }}
                  </button>
                }
              </div>
            </div>
          </div>

          <!-- Flame Tuning -->
          <div class="border-t border-[#e8e5df]/10 pt-5 space-y-3">
            <p class="text-xs font-medium text-[#d96b27]">Ladění plamene na tlačítko A</p>
            <div class="space-y-1">
              <div class="flex justify-between text-xs text-[#b5b0a7]">
                <span>Dosah proudu</span>
                <span class="font-mono-tech tabular-nums">{{ state.flameRange() }} m</span>
              </div>
              <input
                type="range"
                min="10"
                max="28"
                step="1"
                [value]="state.flameRange()"
                (input)="onRange('range', $event)"
                class="w-full ember-slider"
              />
            </div>
            <div class="space-y-1">
              <div class="flex justify-between text-xs text-[#b5b0a7]">
                <span>Šířka kužele</span>
                <span class="font-mono-tech tabular-nums">{{ state.flameCone().toFixed(1) }} m</span>
              </div>
              <input
                type="range"
                min="1.6"
                max="5"
                step="0.2"
                [value]="state.flameCone()"
                (input)="onRange('cone', $event)"
                class="w-full ember-slider"
              />
            </div>
            <div class="space-y-1">
              <div class="flex justify-between text-xs text-[#b5b0a7]">
                <span>Poškození za sekundu</span>
                <span class="font-mono-tech tabular-nums">{{ state.flameDps() }} DPS</span>
              </div>
              <input
                type="range"
                min="40"
                max="180"
                step="5"
                [value]="state.flameDps()"
                (input)="onRange('dps', $event)"
                class="w-full ember-slider"
              />
            </div>
          </div>
        </section>

        <!-- Rider Editor -->
        <section class="bg-[#151820] border border-[#e8e5df]/10 rounded-xl p-6 space-y-6">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h3 class="font-display text-xl font-semibold text-[#ece9e3]">Jezdec</h3>
              <p class="text-xs text-[#9c978e] mt-0.5">Postava viditelná po zemi i v sedle na zádech draka.</p>
            </div>
            <div class="flex items-center gap-1 bg-[#1e222c] p-0.5 rounded-lg border border-[#e8e5df]/10">
              <button
                type="button"
                class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                [class.bg-[#5ca4be]]="riderTab() === 'H2'"
                [class.text-[#0c0d10]]="riderTab() === 'H2'"
                [class.text-[#b9b4aa]]="riderTab() !== 'H2'"
                (click)="selectRiderSlot('H2')"
              >
                H2
              </button>
              <button
                type="button"
                class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                [class.bg-[#d19843]]="riderTab() === 'H4'"
                [class.text-[#0c0d10]]="riderTab() === 'H4'"
                [class.text-[#b9b4aa]]="riderTab() !== 'H4'"
                (click)="selectRiderSlot('H4')"
              >
                H4
              </button>
            </div>
          </div>

          <div class="space-y-2">
            <span class="block text-xs text-[#b5b0a7]">Pohlaví jezdce</span>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                class="py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer"
                [class.bg-[#242833]]="state.riders()[riderTab()].gender === 'male'"
                [class.border-[#5ca4be]]="state.riders()[riderTab()].gender === 'male'"
                [class.text-white]="state.riders()[riderTab()].gender === 'male'"
                [class.border-[#e8e5df]/10]="state.riders()[riderTab()].gender !== 'male'"
                [class.text-[#9c978e]]="state.riders()[riderTab()].gender !== 'male'"
                (click)="setRiderGender('male')"
              >
                Muž
              </button>
              <button
                type="button"
                class="py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer"
                [class.bg-[#242833]]="state.riders()[riderTab()].gender === 'female'"
                [class.border-[#5ca4be]]="state.riders()[riderTab()].gender === 'female'"
                [class.text-white]="state.riders()[riderTab()].gender === 'female'"
                [class.border-[#e8e5df]/10]="state.riders()[riderTab()].gender !== 'female'"
                [class.text-[#9c978e]]="state.riders()[riderTab()].gender !== 'female'"
                (click)="setRiderGender('female')"
              >
                Žena
              </button>
            </div>
          </div>

          <div class="space-y-2">
            <label for="rider-name" class="block text-xs text-[#b5b0a7]">Vlastní jméno</label>
            <input
              id="rider-name"
              type="text"
              [formControl]="riderNameCtrl"
              (blur)="saveRiderName()"
              (keydown.enter)="saveRiderName()"
              class="w-full px-3 py-2 text-sm rounded-lg bg-[#0f1217] border border-[#e8e5df]/14 text-[#ece9e3] focus:outline-none focus:border-[#5ca4be]"
            />
          </div>

          <div class="space-y-2">
            <span class="block text-xs text-[#b5b0a7]">Zbroj a barva znaku Starověkého kódu</span>
            <div class="grid grid-cols-2 gap-2">
              @for (preset of armorPresets; track preset.id) {
                <button
                  type="button"
                  class="flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer"
                  [class.bg-[#232732]]="state.riders()[riderTab()].armorPresetId === preset.id"
                  [class.border-[#5ca4be]]="state.riders()[riderTab()].armorPresetId === preset.id"
                  [class.border-[#e8e5df]/10]="state.riders()[riderTab()].armorPresetId !== preset.id"
                  (click)="applyArmorPreset(preset.id)"
                >
                  <span class="w-4 h-4 rounded-sm shrink-0 border border-white/15" [style.background]="preset.runeColor"></span>
                  <span class="text-xs text-[#e8e5df] truncate">{{ preset.label }}</span>
                </button>
              }
            </div>
          </div>

          <!-- Modular armor toggles -->
          <div class="space-y-2">
            <span class="block text-xs text-[#b5b0a7]">Části zbroje</span>
            <div class="grid grid-cols-3 gap-2">
              <button
                type="button"
                class="py-2 px-2 text-xs rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
                [class.bg-[#242833]]="state.riders()[riderTab()].showHelmet"
                [class.border-[#5ca4be]]="state.riders()[riderTab()].showHelmet"
                [class.text-white]="state.riders()[riderTab()].showHelmet"
                [class.border-[#e8e5df]/10]="!state.riders()[riderTab()].showHelmet"
                [class.text-[#9c978e]]="!state.riders()[riderTab()].showHelmet"
                (click)="toggleRiderPart('showHelmet')"
              >
                Helma
              </button>
              <button
                type="button"
                class="py-2 px-2 text-xs rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
                [class.bg-[#242833]]="state.riders()[riderTab()].showCloak"
                [class.border-[#5ca4be]]="state.riders()[riderTab()].showCloak"
                [class.text-white]="state.riders()[riderTab()].showCloak"
                [class.border-[#e8e5df]/10]="!state.riders()[riderTab()].showCloak"
                [class.text-[#9c978e]]="!state.riders()[riderTab()].showCloak"
                (click)="toggleRiderPart('showCloak')"
              >
                Plášť
              </button>
              <button
                type="button"
                class="py-2 px-2 text-xs rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
                [class.bg-[#242833]]="state.riders()[riderTab()].showPauldrons"
                [class.border-[#5ca4be]]="state.riders()[riderTab()].showPauldrons"
                [class.text-white]="state.riders()[riderTab()].showPauldrons"
                [class.border-[#e8e5df]/10]="!state.riders()[riderTab()].showPauldrons"
                [class.text-[#9c978e]]="!state.riders()[riderTab()].showPauldrons"
                (click)="toggleRiderPart('showPauldrons')"
              >
                Ramenní pláty
              </button>
            </div>
          </div>

          <div class="border-t border-[#e8e5df]/10 pt-5 space-y-2 text-xs text-[#9c978e]">
            <p class="font-medium text-[#ece9e3]">Vyzkoušet roli ve 3D aréně</p>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="px-3 py-1.5 rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#d96b27] transition-colors cursor-pointer"
                (click)="activateInArena('dragon', dragonTab())"
              >
                Hrát za {{ state.dragons()[dragonTab()].name }} ({{ dragonTab() }})
              </button>
              <button
                type="button"
                class="px-3 py-1.5 rounded-lg border border-[#e8e5df]/15 bg-[#1b1f27] text-[#ece9e3] hover:border-[#5ca4be] transition-colors cursor-pointer"
                (click)="activateInArena('rider', riderTab())"
              >
                Hrát za {{ state.riders()[riderTab()].name }} ({{ riderTab() }})
              </button>
            </div>
          </div>
        </section>
      </div>

      <!-- Cross-Rivalry Matrix -->
      <section class="border-t border-[#e8e5df]/10 pt-8">
        <h3 class="font-display text-2xl font-semibold text-[#ece9e3]">Křížová rivalita čtyř hráčů</h3>
        <p class="text-sm text-[#9c978e] mt-1">Osobní nepřátelství jde křížem mezi oběma týmy (H1 ↔ H4, H2 ↔ H3).</p>
        <div class="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          @for (p of profiles; track p.slot) {
            <div class="bg-[#151820] border border-[#e8e5df]/10 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <div class="flex items-baseline justify-between gap-2 text-xs text-[#8d8980]">
                  <span class="font-mono-tech">{{ p.slot }}</span>
                  <span>Nepřítel → {{ p.rivalSlot }}</span>
                </div>
                <p class="font-display text-lg font-semibold text-[#ece9e3] mt-1.5">{{ getDisplayName(p.slot) }}</p>
                <p class="text-xs text-[#d96b27] mt-0.5">{{ p.faction }}</p>
                <p class="text-xs text-[#b3aea5] mt-2.5 leading-relaxed">{{ p.rivalReason }}</p>
              </div>
              @if (p.units) {
                <div class="mt-3 pt-3 border-t border-[#e8e5df]/8 text-[11px] text-[#8d8980] space-y-1">
                  @for (u of p.units; track u) {
                    <p>{{ u }}</p>
                  }
                </div>
              }
            </div>
          }
        </div>
      </section>
    </div>
  `,
})
export class CharacterEditor {
  readonly state = inject(GameState);

  readonly scalePresets = DRAGON_SCALE_PRESETS;
  readonly armorPresets = RIDER_ARMOR_PRESETS;
  readonly profiles = CHARACTER_PROFILES;
  readonly variants: (0 | 1 | 2)[] = [0, 1, 2];

  readonly dragonTab = signal<'H1' | 'H3'>(this.state.activeDragonSlot());
  readonly riderTab = signal<'H2' | 'H4'>(this.state.activeRiderSlot());

  readonly dragonNameCtrl = new FormControl(this.state.dragons()[this.dragonTab()].name, { nonNullable: true });
  readonly riderNameCtrl = new FormControl(this.state.riders()[this.riderTab()].name, { nonNullable: true });

  selectDragonSlot(slot: 'H1' | 'H3'): void {
    this.dragonTab.set(slot);
    this.dragonNameCtrl.setValue(this.state.dragons()[slot].name);
  }

  selectRiderSlot(slot: 'H2' | 'H4'): void {
    this.riderTab.set(slot);
    this.riderNameCtrl.setValue(this.state.riders()[slot].name);
  }

  setDragonGender(gender: 'male' | 'female'): void {
    const slot = this.dragonTab();
    const prof = CHARACTER_PROFILES.find((p) => p.slot === slot);
    const nextName = prof ? (gender === 'male' ? prof.defaultMale : prof.defaultFemale) : this.state.dragons()[slot].name;
    this.state.updateDragon(slot, { gender, name: nextName });
    this.dragonNameCtrl.setValue(nextName);
  }

  setRiderGender(gender: 'male' | 'female'): void {
    const slot = this.riderTab();
    const prof = CHARACTER_PROFILES.find((p) => p.slot === slot);
    const nextName = prof ? (gender === 'male' ? prof.defaultMale : prof.defaultFemale) : this.state.riders()[slot].name;
    this.state.updateRider(slot, { gender, name: nextName });
    this.riderNameCtrl.setValue(nextName);
  }

  saveDragonName(): void {
    const val = this.dragonNameCtrl.value.trim();
    if (val) this.state.updateDragon(this.dragonTab(), { name: val });
  }

  saveRiderName(): void {
    const val = this.riderNameCtrl.value.trim();
    if (val) this.state.updateRider(this.riderTab(), { name: val });
  }

  applyScalePreset(presetId: string): void {
    const found = this.scalePresets.find((p) => p.id === presetId);
    if (!found) return;
    this.state.updateDragon(this.dragonTab(), {
      scalePresetId: found.id,
      scaleColor: found.scaleColor,
      armorColor: found.armorColor,
      plasmaColor: found.plasmaColor,
    });
  }

  applyArmorPreset(presetId: string): void {
    const found = this.armorPresets.find((p) => p.id === presetId);
    if (!found) return;
    this.state.updateRider(this.riderTab(), {
      armorPresetId: found.id,
      armorColor: found.armorColor,
      clothColor: found.clothColor,
      runeColor: found.runeColor,
    });
  }

  toggleRiderPart(part: 'showHelmet' | 'showCloak' | 'showPauldrons'): void {
    const curr = this.state.riders()[this.riderTab()];
    this.state.updateRider(this.riderTab(), { [part]: !curr[part] });
  }

  onRange(kind: 'range' | 'cone' | 'dps', ev: Event): void {
    const num = Number((ev.target as HTMLInputElement).value);
    if (kind === 'range') this.state.flameRange.set(num);
    else if (kind === 'cone') this.state.flameCone.set(num);
    else if (kind === 'dps') this.state.flameDps.set(num);
  }

  activateInArena(role: 'dragon' | 'rider', slot: 'H1' | 'H2' | 'H3' | 'H4'): void {
    if (role === 'dragon' && (slot === 'H1' || slot === 'H3')) {
      this.state.activeDragonSlot.set(slot);
    }
    if (role === 'rider' && (slot === 'H2' || slot === 'H4')) {
      this.state.activeRiderSlot.set(slot);
    }
    this.state.activeRole.set(role);
    this.state.activeView.set('arena');
  }

  getDisplayName(slot: 'H1' | 'H2' | 'H3' | 'H4'): string {
    if (slot === 'H1' || slot === 'H3') return this.state.dragons()[slot].name;
    return this.state.riders()[slot].name;
  }
}
