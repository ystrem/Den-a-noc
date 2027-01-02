import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  DRAGON_SKILL_BRANCHES,
  DragonSkillBranchDef,
  DragonSkillBranchId,
  DragonSkillTierDef,
} from '../models/dragon-skills.data';
import { AudioSynth } from '../services/audio-synth';
import { GameState } from '../services/game-state';

@Component({
  selector: 'app-dragon-skills',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    @if (state.dragonSkillsOpen()) {
      <div
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        class="fixed inset-0 z-50 flex items-center justify-center bg-[#08090c]/80 p-4"
        (click)="close()"
        (keydown.escape)="close()"
      >
        <div
          role="presentation"
          class="w-full max-w-[820px] max-h-[90vh] overflow-y-auto rounded-2xl border border-[#e8e5df]/18 bg-[#11141c]/98 p-5 shadow-xl text-[#ece9e3]"
          (click)="$event.stopPropagation()"
          (keydown)="$event.stopPropagation()"
        >
          <!-- Header -->
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#e8e5df]/12">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-[#261611] border border-[#ff7d3b]/45 flex items-center justify-center shrink-0">
                <mat-icon class="!text-[20px] !w-[20px] !h-[20px] text-[#ff935c]">auto_graph</mat-icon>
              </div>
              <div class="min-w-0">
                <h2 class="font-display text-lg font-semibold leading-tight text-[#f4efe7]">
                  Strom dovedností draka
                </h2>
                <p class="text-[11px] text-[#a39e95]">
                  Vylepši plazmový dech, pancíř i rychlost letu za body získané v boji a patrech věže.
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <div class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1f1912] border border-[#e6b86a]/50 text-[#f3cf8c] text-xs font-mono-tech font-semibold tabular-nums">
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">stars</mat-icon>
                <span>Volné body: {{ points() }}</span>
              </div>
              <button
                type="button"
                aria-label="Zavřít strom dovedností"
                class="w-8 h-8 rounded-lg flex items-center justify-center border border-[#e8e5df]/14 bg-[#181c24] text-[#b9b4aa] hover:text-white cursor-pointer"
                (click)="close()"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">close</mat-icon>
              </button>
            </div>
          </div>

          <!-- Dragon Selector -->
          <div class="flex flex-wrap items-center justify-between gap-3 mt-4">
            <div class="flex items-center gap-2">
              @for (slot of dragonSlots; track slot) {
                <button
                  type="button"
                  class="flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
                  [class]="
                    selectedSlot() === slot
                      ? 'bg-[#251a14] border-[#ff7d3b] text-white'
                      : 'bg-[#171b24] border-[#e8e5df]/12 text-[#a8a49c] hover:text-white'
                  "
                  (click)="selectedSlot.set(slot)"
                >
                  <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    [style.backgroundColor]="state.dragons()[slot].plasmaColor"
                  ></span>
                  <span>{{ slot }} · {{ state.dragons()[slot].name }}</span>
                  <span class="px-1.5 py-0.5 rounded bg-[#0e1015] text-[10px] font-mono-tech text-[#f3cf8c] tabular-nums">
                    {{ state.dragonSkillPoints()[slot] }} b.
                  </span>
                </button>
              }
            </div>

            <button
              type="button"
              class="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#e8e5df]/14 bg-[#181c24] text-[11px] text-[#c7c2b9] hover:text-white hover:border-[#e6b86a]/50 cursor-pointer"
              (click)="resetSkills()"
            >
              <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">restart_alt</mat-icon>
              Přerozdělit body
            </button>
          </div>

          @if (statusMessage()) {
            <div class="mt-3 px-3 py-2 rounded-xl bg-[#182620] border border-[#5ee0b0]/45 text-[11px] font-medium text-[#b8f7dc] flex items-center gap-1.5">
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#5ee0b0]">check_circle</mat-icon>
              {{ statusMessage() }}
            </div>
          }

          <!-- 3 Connected Skill Tree Columns -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5 mt-4">
            @for (branch of branches; track branch.id) {
              <div class="rounded-2xl border border-[#e8e5df]/12 bg-[#0e1118] p-3.5 flex flex-col">
                <div class="flex items-center gap-2 pb-2.5 border-b border-[#e8e5df]/10">
                  <div
                    class="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0"
                    [class]="branch.bgClass"
                    [style.borderColor]="branch.accentHex + '66'"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]" [style.color]="branch.accentHex">
                      {{ branch.icon }}
                    </mat-icon>
                  </div>
                  <div class="min-w-0">
                    <h3 class="font-display text-sm font-semibold text-[#f2eee7] leading-tight">
                      {{ branch.name }}
                    </h3>
                    <span class="text-[10px] font-mono-tech tabular-nums" [style.color]="branch.accentHex">
                      Úroveň {{ currentLevels()[branch.id] }} / 3
                    </span>
                  </div>
                </div>

                <p class="text-[10px] text-[#9b968d] mt-2 leading-snug">{{ branch.description }}</p>

                <!-- Tier Nodes with connecting stem -->
                <div class="mt-3 flex flex-col items-stretch">
                  @for (tier of branch.tiers; track tier.tier; let last = $last) {
                    <div
                      class="rounded-xl border p-2.5 transition-colors"
                      [class]="nodeClass(branch, tier)"
                      [style.borderColor]="isTierUnlocked(branch.id, tier.tier) ? branch.accentHex : null"
                    >
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-semibold text-[#f4efe7] flex items-center gap-1.5">
                          <mat-icon
                            class="!text-[14px] !w-[14px] !h-[14px]"
                            [style.color]="isTierUnlocked(branch.id, tier.tier) ? branch.accentHex : '#736f68'"
                          >
                            {{ isTierUnlocked(branch.id, tier.tier) ? 'verified' : isTierNext(branch.id, tier.tier) ? 'add_circle' : 'lock' }}
                          </mat-icon>
                          <span>{{ tier.tier }}. {{ tier.title }}</span>
                        </span>
                        <span class="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-[#0a0c10] text-[#d5d0c7]">
                          {{ isTierUnlocked(branch.id, tier.tier) ? 'Aktivní' : tier.cost + ' bod' }}
                        </span>
                      </div>
                      <p class="text-[10px] text-[#b8b3aa] mt-1 leading-snug">{{ tier.effect }}</p>

                      @if (isTierNext(branch.id, tier.tier)) {
                        <button
                          type="button"
                          class="mt-2 w-full flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer"
                          [class]="
                            points() >= tier.cost
                              ? 'text-[#0c0d10] hover:brightness-110'
                              : 'bg-[#1a1d26] border border-[#e8e5df]/10 text-[#6e6a63] cursor-not-allowed'
                          "
                          [style.backgroundColor]="points() >= tier.cost ? branch.accentHex : null"
                          [disabled]="points() < tier.cost"
                          (click)="upgrade(branch.id)"
                        >
                          <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">upgrade</mat-icon>
                          {{ points() >= tier.cost ? 'Vylepšit za ' + tier.cost + ' bod' : 'Málo bodů' }}
                        </button>
                      }
                    </div>

                    @if (!last) {
                      <div class="flex justify-center py-1">
                        <div
                          class="w-0.5 h-3.5 rounded-full"
                          [style.backgroundColor]="isTierUnlocked(branch.id, tier.tier) ? branch.accentHex : 'rgba(232,229,223,0.16)'"
                        ></div>
                      </div>
                    }
                  }
                </div>
              </div>
            }
          </div>

          <!-- Effective stats summary -->
          <div class="mt-4 pt-3 border-t border-[#e8e5df]/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono-tech tabular-nums">
            <div class="rounded-xl bg-[#0c0e14] border border-[#e8e5df]/10 px-2.5 py-1.5">
              <div class="text-[9px] text-[#8d8980]">Síla plamene</div>
              <div class="text-xs font-semibold text-[#ff935c]">{{ MathRound(bonuses().plasmaDmgMul * 100) }} %</div>
            </div>
            <div class="rounded-xl bg-[#0c0e14] border border-[#e8e5df]/10 px-2.5 py-1.5">
              <div class="text-[9px] text-[#8d8980]">Odolnost pancíře</div>
              <div class="text-xs font-semibold text-[#6dd6ff]">−{{ MathRound((1 - bonuses().damageTakenMul) * 100) }} %</div>
            </div>
            <div class="rounded-xl bg-[#0c0e14] border border-[#e8e5df]/10 px-2.5 py-1.5">
              <div class="text-[9px] text-[#8d8980]">Bonus max HP</div>
              <div class="text-xs font-semibold text-[#9ed8ec]">+{{ bonuses().bonusMaxHp }} HP</div>
            </div>
            <div class="rounded-xl bg-[#0c0e14] border border-[#e8e5df]/10 px-2.5 py-1.5">
              <div class="text-[9px] text-[#8d8980]">Rychlost letu</div>
              <div class="text-xs font-semibold text-[#5ee0b0]">{{ MathRound(bonuses().flightSpeedMul * 100) }} %</div>
            </div>
          </div>

          <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#8d8980] font-mono-tech">
            <span>Nový bod: každá 3 zabití a každé vyčištěné patro věže.</span>
            <span>D-Pad / LS: výběr · A: vylepšit · B / RT: zavřít</span>
          </div>
        </div>
      </div>
    }
  `,
})
export class DragonSkills {
  readonly state = inject(GameState);
  private readonly audio = inject(AudioSynth);

  readonly dragonSlots: ('H1' | 'H3')[] = ['H1', 'H3'];
  readonly branches = DRAGON_SKILL_BRANCHES;
  readonly selectedSlot = signal<'H1' | 'H3'>('H1');
  readonly statusMessage = signal<string | null>(null);

  readonly currentLevels = computed(() => this.state.dragonSkills()[this.selectedSlot()]);
  readonly bonuses = computed(() => this.state.dragonSkillBonuses()[this.selectedSlot()]);
  readonly points = computed(() => this.state.dragonSkillPoints()[this.selectedSlot()]);

  MathRound(v: number): number {
    return Math.round(v);
  }

  isTierUnlocked(branchId: DragonSkillBranchId, tier: number): boolean {
    return this.currentLevels()[branchId] >= tier;
  }

  isTierNext(branchId: DragonSkillBranchId, tier: number): boolean {
    return this.currentLevels()[branchId] + 1 === tier;
  }

  nodeClass(branch: DragonSkillBranchDef, tier: DragonSkillTierDef): string {
    if (this.isTierUnlocked(branch.id, tier.tier)) {
      return 'bg-[#1a1f28]';
    }
    if (this.isTierNext(branch.id, tier.tier)) {
      return 'bg-[#141821] border-[#e8e5df]/22';
    }
    return 'bg-[#0b0d12] border-[#e8e5df]/8 opacity-75';
  }

  upgrade(branchId: DragonSkillBranchId): void {
    const res = this.state.upgradeDragonSkill(this.selectedSlot(), branchId);
    if (res.ok) {
      this.audio.playRelicChime();
      this.statusMessage.set(`${this.selectedSlot()}: ${res.message}`);
    } else {
      this.statusMessage.set(res.message);
    }
  }

  resetSkills(): void {
    this.state.resetDragonSkills(this.selectedSlot());
    this.audio.playTelepathyPing('low');
    this.statusMessage.set(`Body pro ${this.selectedSlot()} byly vráceny k novému rozdělení.`);
  }

  close(): void {
    this.statusMessage.set(null);
    this.state.dragonSkillsOpen.set(false);
  }
}
