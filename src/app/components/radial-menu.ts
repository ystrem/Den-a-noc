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
        class="fixed inset-0 z-50 flex items-center justify-center bg-[#08090c]/72"
        (click)="closeAll()"
        (keydown.escape)="closeAll()"
      >
        <div
          role="presentation"
          class="relative w-[min(92vw,440px)] h-[min(92vw,440px)] flex items-center justify-center"
          (click)="$event.stopPropagation()"
          (keydown)="$event.stopPropagation()"
        >
          <!-- Outer ring guide -->
          <div class="absolute inset-4 rounded-full border border-[#e8e5df]/15 bg-[#111318]/92 shadow-2xl"></div>
          <div class="absolute inset-20 rounded-full border border-[#e8e5df]/10"></div>

          <!-- Center hub -->
          <div class="relative z-10 w-36 h-36 rounded-full bg-[#181b22] border border-[#e8e5df]/18 flex flex-col items-center justify-center text-center px-3">
            @if (state.ancientWheelOpen()) {
              <p class="text-[11px] text-[#5ca4be] font-medium">Starověký kód</p>
              <p class="font-display text-sm font-semibold text-[#ece9e3] mt-0.5 leading-tight">
                {{ hoveredSpellLabel() }}
              </p>
              <p class="text-[11px] text-[#8d8980] mt-1 leading-tight">
                {{ hoveredSpellEffect() }}
              </p>
            } @else {
              <p class="text-[11px] text-[#d96b27] font-medium">Telepatie bez mikrofonu</p>
              <p class="font-display text-sm font-semibold text-[#ece9e3] mt-0.5 leading-tight">
                {{ hoveredLabel() }}
              </p>
              <p class="text-[11px] text-[#8d8980] mt-1">
                {{ hoveredChannel() }}
              </p>
              <button
                type="button"
                class="mt-2 px-2.5 py-1 text-[11px] rounded border border-[#e8e5df]/15 text-[#c7c2b9] hover:text-white hover:border-[#d96b27]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                (click)="ancientMode.set(!ancientMode())"
              >
                {{ ancientMode() ? 'Kód: zapnuto' : 'Použít kód' }}
              </button>
            }
          </div>

          <!-- Radial items -->
          @if (state.ancientWheelOpen()) {
            @for (spell of spells; track spell.id) {
              <button
                type="button"
                class="absolute w-28 -translate-x-1/2 -translate-y-1/2 px-2.5 py-2 rounded-lg border text-center transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5ca4be]"
                [style.left.%]="50 + 34 * cosDeg(spell.angle - 90)"
                [style.top.%]="50 + 34 * sinDeg(spell.angle - 90)"
                [style.border-color]="hoveredId() === spell.id ? spell.color : 'rgba(232,229,223,0.14)'"
                [style.background]="hoveredId() === spell.id ? '#232833' : '#161920'"
                (mouseenter)="hoveredId.set(spell.id)"
                (click)="castSpell(spell.id)"
              >
                <span class="block text-xs font-semibold font-display" [style.color]="spell.color">{{ spell.word }}</span>
                <span class="block text-[11px] text-[#d8d3c9] whitespace-nowrap">{{ spell.label }}</span>
              </button>
            }
          } @else {
            @for (opt of messages; track opt.id) {
              <button
                type="button"
                class="absolute w-28 -translate-x-1/2 -translate-y-1/2 px-2 py-2 rounded-lg border text-center transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d96b27]"
                [style.left.%]="50 + 36 * cosDeg(opt.angle - 90)"
                [style.top.%]="50 + 36 * sinDeg(opt.angle - 90)"
                [style.border-color]="hoveredId() === opt.id ? opt.color : 'rgba(232,229,223,0.13)'"
                [style.background]="hoveredId() === opt.id ? '#232833' : '#161920'"
                (mouseenter)="hoveredId.set(opt.id)"
                (click)="selectMessage(opt.id)"
              >
                <span class="block text-xs font-semibold text-[#ece9e3] whitespace-nowrap">{{ opt.shortLabel }}</span>
                <span class="block text-[10px] mt-0.5 truncate" [style.color]="opt.color">
                  {{ opt.channel === 'Tajný H1+H3' ? 'Tajný H1+H3' : opt.channel }}
                </span>
              </button>
            }
          }

          <!-- Close button -->
          <button
            type="button"
            class="absolute -bottom-11 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-lg border border-[#e8e5df]/15 bg-[#15181f] text-[#b9b4aa] hover:text-white hover:border-[#e8e5df]/35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            (click)="closeAll()"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">close</mat-icon>
            ≡ / B / LB zavřít · Šipky (D-Pad) výběr · A odeslat
          </button>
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

  readonly hoveredSpellLabel = computed(() => {
    const found = this.spells.find((s) => s.id === this.hoveredId()) ?? this.spells[0];
    return `${found.word} · ${found.label}`;
  });

  readonly hoveredSpellEffect = computed(() => {
    const found = this.spells.find((s) => s.id === this.hoveredId()) ?? this.spells[0];
    return found.effect;
  });

  cosDeg(deg: number): number {
    return Math.cos((deg * Math.PI) / 180);
  }

  sinDeg(deg: number): number {
    return Math.sin((deg * Math.PI) / 180);
  }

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

  closeAll(): void {
    this.state.radialOpen.set(false);
    this.state.ancientWheelOpen.set(false);
  }
}
