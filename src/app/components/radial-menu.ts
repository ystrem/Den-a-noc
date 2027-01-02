import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ANCIENT_CODE_SPELLS, RADIAL_MESSAGES } from '../models/game.data';
import { GameState } from '../services/game-state';
import { AudioSynth } from '../services/audio-synth';

@Component({
  selector: 'app-radial-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    @if (state.radialOpen() || state.ancientWheelOpen()) {
      <div
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        class="fixed inset-0 z-50 flex items-center justify-center bg-[#08090c]/74 p-4"
        (click)="closeAll()"
        (keydown.escape)="closeAll()"
      >
        <div
          role="presentation"
          class="w-full max-w-[540px] rounded-2xl border border-[#e8e5df]/16 bg-[#11141b]/96 p-4 shadow-xl text-[#ece9e3]"
          (click)="$event.stopPropagation()"
          (keydown)="$event.stopPropagation()"
        >
          <!-- Header -->
          <div class="flex items-center justify-between gap-3 pb-3 border-b border-[#e8e5df]/10">
            <div class="flex items-center gap-2 min-w-0">
              <mat-icon
                class="!text-[18px] !w-[18px] !h-[18px] shrink-0"
                [style.color]="state.ancientWheelOpen() ? '#5ca4be' : '#d96b27'"
              >{{ state.ancientWheelOpen() ? 'auto_awesome' : 'forum' }}</mat-icon>
              <div class="min-w-0">
                <h3 class="font-display text-sm font-semibold leading-tight truncate">
                  {{ state.ancientWheelOpen() ? 'Starověký kód' : 'Rychlé zprávy a nabídka' }}
                </h3>
                <p class="text-[11px] text-[#9b968d] truncate">
                  {{ state.ancientWheelOpen() ? hoveredSpellEffect() : hoveredLabel() + ' · ' + hoveredChannel() }}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              @if (!state.ancientWheelOpen()) {
                <button
                  type="button"
                  class="flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  [class]="ancientMode() ? 'bg-[#192832] border-[#5ca4be]/70 text-[#9ed8ec]' : 'bg-[#181c24] border-[#e8e5df]/14 text-[#c7c2b9] hover:text-white'"
                  (click)="ancientMode.set(!ancientMode())"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">translate</mat-icon>
                  {{ ancientMode() ? 'Kód: zapnuto' : 'Použít kód' }}
                </button>
              }
              <button
                type="button"
                aria-label="Zavřít panel"
                class="w-7 h-7 rounded-lg flex items-center justify-center border border-[#e8e5df]/14 bg-[#181c24] text-[#b9b4aa] hover:text-white cursor-pointer"
                (click)="closeAll()"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">close</mat-icon>
              </button>
            </div>
          </div>

          <!-- Rectangular grid items (replaces circular wheel) -->
          @if (state.ancientWheelOpen()) {
            <div class="grid grid-cols-2 gap-2 mt-3">
              @for (spell of spells; track spell.id) {
                <button
                  type="button"
                  class="flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer"
                  [style.borderColor]="hoveredId() === spell.id ? spell.color : 'rgba(232,229,223,0.12)'"
                  [style.background]="hoveredId() === spell.id ? '#202633' : '#161a22'"
                  (mouseenter)="hoveredId.set(spell.id)"
                  (click)="castSpell(spell.id)"
                >
                  <span class="font-display text-xs font-semibold" [style.color]="spell.color">{{ spell.word }}</span>
                  <span class="text-[11px] font-medium text-[#ece9e3]">{{ spell.label }}</span>
                  <span class="text-[10px] text-[#9b968d] leading-snug">{{ spell.effect }}</span>
                </button>
              }
            </div>
          } @else {
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
              @for (opt of messages; track opt.id) {
                <button
                  type="button"
                  class="flex flex-col items-start gap-0.5 px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer"
                  [style.borderColor]="hoveredId() === opt.id ? opt.color : 'rgba(232,229,223,0.12)'"
                  [style.background]="hoveredId() === opt.id ? '#202633' : '#161a22'"
                  (mouseenter)="hoveredId.set(opt.id)"
                  (click)="selectMessage(opt.id)"
                >
                  <span class="text-xs font-semibold text-[#ece9e3] whitespace-nowrap">{{ opt.shortLabel }}</span>
                  <span class="text-[10px] truncate w-full" [style.color]="opt.color">{{ opt.channel }}</span>
                </button>
              }
            </div>

            <!-- Full gamepad-accessible game shortcuts -->
            <div class="mt-3 pt-3 border-t border-[#e8e5df]/10 grid grid-cols-4 gap-1.5">
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#ff7d3b]/45 bg-[#261611] hover:bg-[#351f17] text-[#ffb48a] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="openDragonSkills()"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">auto_graph</mat-icon>
                Dovednosti (RT)
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#e6b86a]/45 bg-[#241b12] hover:bg-[#312418] text-[#f3cf8c] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="openForge()"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">hardware</mat-icon>
                Kovář
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#ff6b57]/40 bg-[#241414] hover:bg-[#311a1a] text-[#ff9b8f] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="goToGreatTower()"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">castle</mat-icon>
                Věž
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#5ee0b0]/35 bg-[#121f1c] hover:bg-[#1a2b27] text-[#9bf5d4] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="openCaveMap()"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">map</mat-icon>
                Mapa
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#6dd6ff]/35 bg-[#141f28] hover:bg-[#1c2b38] text-[#9ed8ec] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="openWeather()"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">thunderstorm</mat-icon>
                Počasí
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#e8e5df]/14 bg-[#181c24] hover:bg-[#222834] text-[#ece9e3] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="openView('editor')"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">palette</mat-icon>
                Vzhled
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#e8e5df]/14 bg-[#181c24] hover:bg-[#222834] text-[#ece9e3] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="openView('controls')"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">sports_esports</mat-icon>
                Ovládání
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#f3a65e]/35 bg-[#241a12] hover:bg-[#312217] text-[#ffd099] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="restartArena()"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">replay</mat-icon>
                Restart
              </button>
              <button
                type="button"
                class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#e8e5df]/14 bg-[#181c24] hover:bg-[#222834] text-[#ece9e3] text-[10px] font-medium cursor-pointer whitespace-nowrap"
                (click)="goMainMenu()"
              >
                <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">home</mat-icon>
                Menu
              </button>
            </div>
          }

          <!-- Concise footer hint -->
          <div class="mt-3 pt-2 border-t border-[#e8e5df]/10 flex items-center justify-between gap-2 text-[10px] text-[#8d8980] font-mono-tech">
            <span>D-Pad / Páčka: výběr · A: potvrdit · RT: dovednosti</span>
            <span>B / LB / ≡: zavřít</span>
          </div>
        </div>
      </div>
    }
  `,
})
export class RadialMenu {
  readonly state = inject(GameState);
  private readonly audio = inject(AudioSynth);

  readonly messages = RADIAL_MESSAGES;
  readonly spells = ANCIENT_CODE_SPELLS;
  readonly hoveredId = this.state.radialHoveredId;
  readonly ancientMode = this.state.radialAncientMode;

  readonly hoveredLabel = computed(() => {
    const found = this.messages.find((m) => m.id === this.hoveredId());
    return found ? (this.ancientMode() ? found.ancientCodeText : found.label) : 'Vyber zprávu';
  });

  readonly hoveredChannel = computed(() => {
    const found = this.messages.find((m) => m.id === this.hoveredId());
    return found ? found.channel : 'H1+H2';
  });

  readonly hoveredSpellEffect = computed(() => {
    const found = this.spells.find((s) => s.id === this.hoveredId()) ?? this.spells[0];
    return `${found.word} · ${found.label} — ${found.effect}`;
  });

  selectMessage(id: string): void {
    const opt = this.messages.find((m) => m.id === id);
    if (opt) {
      this.audio.playTelepathyPing(opt.voiceTone);
    }
    this.state.sendQuickRadial(id, this.ancientMode());
    this.state.radialOpen.set(false);
  }

  castSpell(id: string): void {
    const sp = this.spells.find((s) => s.id === id);
    if (!sp) return;
    this.audio.playTelepathyPing('resonant');
    const rider = this.state.currentRider();
    this.state.pushMessage(
      `${rider.name} (${this.state.activeRiderSlot()})`,
      'Veřejný kód',
      `${sp.word}! — ${sp.effect}`,
      true
    );
    if (sp.id === 'rally') {
      this.state.soldierLoyalty.update((v) => Math.min(100, v + 18));
    } else if (sp.id === 'shield') {
      this.state.emitAction('shield');
    } else if (sp.id === 'lance') {
      this.state.emitAction('flameBurst');
    }
    this.state.ancientWheelOpen.set(false);
  }

  openDragonSkills(): void {
    this.closeAll();
    this.state.dragonSkillsOpen.set(true);
  }

  openForge(): void {
    this.closeAll();
    this.state.forgeOpen.set(true);
  }

  goToGreatTower(): void {
    this.closeAll();
    this.state.emitAction('goToGreatTower');
  }

  openCaveMap(): void {
    this.closeAll();
    this.state.caveMapOpen.set(true);
  }

  openWeather(): void {
    this.closeAll();
    this.state.weatherPanelOpen.set(true);
  }

  openView(view: 'editor' | 'controls' | 'world'): void {
    this.closeAll();
    this.state.activeView.set(view);
  }

  restartArena(): void {
    this.closeAll();
    this.state.resetArena();
  }

  goMainMenu(): void {
    this.closeAll();
    this.state.openMainMenu();
  }

  closeAll(): void {
    this.state.radialOpen.set(false);
    this.state.ancientWheelOpen.set(false);
  }
}
