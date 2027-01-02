import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  INVENTORY_ITEMS,
  InventoryItemId,
  RELIC_FORGE_RECIPES,
} from '../models/inventory.data';
import { AudioSynth } from '../services/audio-synth';
import { GameState } from '../services/game-state';

@Component({
  selector: 'app-relic-forge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    @if (state.forgeOpen()) {
      <div
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        class="fixed inset-0 z-50 flex items-center justify-center bg-[#08090d]/82 p-4"
        (click)="close()"
        (keydown.escape)="close()"
      >
        <div
          role="presentation"
          class="w-full max-w-[780px] max-h-[88vh] overflow-y-auto rounded-2xl border border-[#e6b86a]/30 bg-[#121116] p-5 text-[#ece9e3] shadow-xl"
          (click)="$event.stopPropagation()"
          (keydown)="$event.stopPropagation()"
        >
          <!-- Header -->
          <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#e8e5df]/12">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-[#2a1d12] border border-[#e6b86a]/45 flex items-center justify-center shrink-0">
                <mat-icon class="!text-[22px] !w-[22px] !h-[22px] text-[#f3a65e]">hardware</mat-icon>
              </div>
              <div>
                <h2 class="font-display text-lg font-bold tracking-wide text-[#f2eee7]">Kovář relikvií</h2>
                <p class="text-xs text-[#a8a49c]">
                  Slož dvě nasbírané relikvie z dračích jeskyní na silnější kovaný talisman.
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer"
                [class]="selectedRider() === 'H2' ? 'bg-[#d96b27] border-[#f3a65e] text-[#0c0d10]' : 'bg-[#1a1c24] border-[#e8e5df]/14 text-[#b8b3aa] hover:text-white'"
                (click)="selectedRider.set('H2'); statusMsg.set(null)"
              >
                <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">person</mat-icon>
                {{ state.riders().H2.name }} (H2)
              </button>
              <button
                type="button"
                class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer"
                [class]="selectedRider() === 'H4' ? 'bg-[#d96b27] border-[#f3a65e] text-[#0c0d10]' : 'bg-[#1a1c24] border-[#e8e5df]/14 text-[#b8b3aa] hover:text-white'"
                (click)="selectedRider.set('H4'); statusMsg.set(null)"
              >
                <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">person</mat-icon>
                {{ state.riders().H4.name }} (H4)
              </button>
              <button
                type="button"
                aria-label="Zavřít kovárnu"
                class="w-8 h-8 rounded-lg flex items-center justify-center border border-[#e8e5df]/14 bg-[#1a1c24] text-[#b9b4aa] hover:text-white cursor-pointer"
                (click)="close()"
              >
                <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">close</mat-icon>
              </button>
            </div>
          </div>

          <!-- Owned relics strip -->
          <div class="mt-4 rounded-xl bg-[#0c0d12] border border-[#e8e5df]/10 px-3.5 py-2.5">
            <div class="flex items-center justify-between gap-2 text-[11px] text-[#9b968d] mb-2">
              <span class="flex items-center gap-1.5 font-medium text-[#d4cfc6]">
                <mat-icon class="!text-[14px] !w-[14px] !h-[14px] text-[#5ee0b0]">inventory_2</mat-icon>
                Relikvie a talismany v inventáři ({{ ownedRelics().length }})
              </span>
              <span class="font-mono-tech text-[10px]">Dají se získat jen v dračích jeskyních</span>
            </div>
            @if (ownedRelics().length === 0) {
              <p class="text-xs text-[#8d8980] py-1">
                Tento jezdec zatím nemá žádnou relikvii. Vstupte do dračích jeskyní (Mapa · G) a posbírejte krystaly na podstavcích.
              </p>
            } @else {
              <div class="flex flex-wrap gap-1.5">
                @for (item of ownedRelics(); track item.id) {
                  <span
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium"
                    [style.borderColor]="item.accentHex + '66'"
                    [style.background]="item.isForged ? '#261e12' : '#161b22'"
                    [style.color]="item.accentHex"
                  >
                    <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">{{ item.icon }}</mat-icon>
                    {{ item.name }}
                    @if (item.isForged) {
                      <span class="text-[9px] uppercase tracking-wider text-[#f3cf8c]">Kovaný</span>
                    }
                  </span>
                }
              </div>
            }
          </div>

          @if (statusMsg(); as msg) {
            <div
              class="mt-3 rounded-xl px-3.5 py-2 text-xs font-medium flex items-center gap-2 border"
              [class]="msg.ok ? 'bg-[#13261e] border-[#5ee0b0]/55 text-[#9bf5d4]' : 'bg-[#2a1616] border-[#ff5d47]/55 text-[#ffb3a8]'"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">{{ msg.ok ? 'verified' : 'info' }}</mat-icon>
              {{ msg.text }}
            </div>
          }

          <!-- Forging recipes grid -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
            @for (row of recipeViews(); track row.recipe.id) {
              <div
                class="rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors"
                [class]="row.canCraft ? 'bg-[#1e1812] border-[#e6b86a]/65' : 'bg-[#15171e] border-[#e8e5df]/10'"
              >
                <div class="space-y-2">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <div
                        class="w-9 h-9 rounded-lg flex items-center justify-center border shrink-0"
                        [style.borderColor]="row.result.accentHex + '80'"
                        [style.background]="row.result.accentHex + '1a'"
                      >
                        <mat-icon class="!text-[19px] !w-[19px] !h-[19px]" [style.color]="row.result.accentHex">{{ row.result.icon }}</mat-icon>
                      </div>
                      <div class="min-w-0">
                        <h3 class="font-display text-sm font-semibold text-[#f5f2ec] truncate">{{ row.result.name }}</h3>
                        <p class="text-[10px] text-[#b4afa6]">{{ row.recipe.craftLabel }}</p>
                      </div>
                    </div>
                    @if (row.alreadyOwned) {
                      <span class="px-2 py-0.5 rounded-md bg-[#182922] border border-[#5ee0b0]/45 text-[10px] font-semibold text-[#9bf5d4] shrink-0">
                        Ukováno
                      </span>
                    }
                  </div>

                  <p class="text-[11px] text-[#d4cfc6] leading-snug">{{ row.result.shortEffect }}</p>

                  <!-- Required ingredients -->
                  <div class="flex flex-wrap items-center gap-1.5 pt-1">
                    @for (ing of row.ingredients; track ing.def.id; let idx = $index) {
                      <span
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-medium"
                        [class]="ing.owned ? 'bg-[#15261e] border-[#5ee0b0]/50 text-[#9bf5d4]' : 'bg-[#101218] border-[#e8e5df]/12 text-[#7d7971]'"
                      >
                        <mat-icon class="!text-[12px] !w-[12px] !h-[12px]">{{ ing.owned ? 'check_circle' : ing.def.icon }}</mat-icon>
                        {{ ing.def.shortName }}
                      </span>
                      @if (idx === 0) {
                        <span class="text-[#8d8980] text-xs font-semibold">+</span>
                      }
                    }
                  </div>
                </div>

                <button
                  type="button"
                  [disabled]="!row.canCraft"
                  class="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors"
                  [class]="row.canCraft ? 'bg-[#e6b86a] border-[#f3cf8c] text-[#110e09] hover:bg-[#f0c77e] cursor-pointer' : 'bg-[#14161c] border-[#e8e5df]/10 text-[#6e6b64] cursor-not-allowed'"
                  (click)="craft(row.recipe.id)"
                >
                  <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">hardware</mat-icon>
                  {{ row.alreadyOwned ? 'Již v inventáři' : row.canCraft ? 'Ukout talisman' : 'Chybí relikvie z jeskyně' }}
                </button>
              </div>
            }
          </div>

          <div class="mt-4 pt-3 border-t border-[#e8e5df]/10 flex items-center justify-between gap-2 text-[10px] text-[#8d8980] font-mono-tech">
            <span>D-Pad / Páčka: výběr · A: ukout</span>
            <span>B / Esc / ≡: zavřít</span>
          </div>
        </div>
      </div>
    }
  `,
})
export class RelicForge {
  readonly state = inject(GameState);
  private readonly audio = inject(AudioSynth);

  readonly selectedRider = signal<'H2' | 'H4'>('H2');
  readonly statusMsg = signal<{ ok: boolean; text: string } | null>(null);

  readonly ownedRelics = computed(() => {
    const inv = this.state.riderInventories()[this.selectedRider()];
    const out: (typeof INVENTORY_ITEMS)[InventoryItemId][] = [];
    for (const s of inv) {
      if (s.itemId && s.count > 0 && INVENTORY_ITEMS[s.itemId].category === 'relic') {
        out.push(INVENTORY_ITEMS[s.itemId]);
      }
    }
    return out;
  });

  readonly recipeViews = computed(() => {
    const inv = this.state.riderInventories()[this.selectedRider()];
    const ownedIds = new Set<InventoryItemId>();
    for (const s of inv) {
      if (s.itemId && s.count > 0) ownedIds.add(s.itemId);
    }
    return RELIC_FORGE_RECIPES.map((recipe) => {
      const result = INVENTORY_ITEMS[recipe.resultId];
      const alreadyOwned = ownedIds.has(recipe.resultId);
      const ingredients = recipe.ingredients.map((id) => ({
        def: INVENTORY_ITEMS[id],
        owned: ownedIds.has(id),
      }));
      const canCraft = !alreadyOwned && ingredients.every((i) => i.owned);
      return { recipe, result, alreadyOwned, ingredients, canCraft };
    });
  });

  craft(recipeId: string): void {
    const slot = this.selectedRider();
    const res = this.state.forgeRelicRecipe(slot, recipeId);
    if (res.ok && res.resultId) {
      const def = INVENTORY_ITEMS[res.resultId];
      this.audio.playAnvilForge();
      this.statusMsg.set({ ok: true, text: `Ukováno! ${def.name} je nyní v inventáři (${slot}).` });
      this.state.pushMessage(
        'Kovář relikvií',
        'Veřejný kód',
        `${this.state.riders()[slot].name} (${slot}) ukul silnější talisman: ${def.name}!`,
        true
      );
    } else {
      this.statusMsg.set({ ok: false, text: res.reason ?? 'Nelze ukout.' });
    }
  }

  close(): void {
    this.statusMsg.set(null);
    this.state.forgeOpen.set(false);
  }
}
