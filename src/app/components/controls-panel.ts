import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  CommsChannel,
  DRAGON_CONTROLS,
  RADIAL_MESSAGES,
  RIDER_CONTROLS,
} from '../models/game.data';
import { GameState } from '../services/game-state';
import { AudioSynth } from '../services/audio-synth';

@Component({
  selector: 'app-controls-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div class="max-w-[1200px] mx-auto px-6 py-10 space-y-10">
      <div class="flex flex-wrap items-end justify-between gap-4 border-b border-[#e8e5df]/10 pb-6">
        <div>
          <p class="text-xs text-[#d96b27]">Xbox · PlayStation · klávesnice · plně bez mikrofonu</p>
          <h2 class="font-display text-3xl font-semibold text-[#ece9e3] mt-1">Ovládání a telepatie</h2>
        </div>

        <div class="flex items-center gap-2">
          <div class="flex items-center gap-1 bg-[#181b22] p-0.5 rounded-lg border border-[#e8e5df]/10">
            <button
              type="button"
              class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
              [class.bg-[#d96b27]]="state.gamepadPlatform() === 'xbox'"
              [class.text-[#0c0d10]]="state.gamepadPlatform() === 'xbox'"
              [class.text-[#b9b4aa]]="state.gamepadPlatform() !== 'xbox'"
              (click)="state.gamepadPlatform.set('xbox')"
            >
              Xbox
            </button>
            <button
              type="button"
              class="px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
              [class.bg-[#d96b27]]="state.gamepadPlatform() === 'ps'"
              [class.text-[#0c0d10]]="state.gamepadPlatform() === 'ps'"
              [class.text-[#b9b4aa]]="state.gamepadPlatform() !== 'ps'"
              (click)="state.gamepadPlatform.set('ps')"
            >
              PlayStation
            </button>
          </div>
          <button
            type="button"
            class="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#e8e5df]/15 bg-[#181b22] text-[#ece9e3] hover:border-[#d96b27] transition-colors cursor-pointer whitespace-nowrap"
            (click)="state.radialOpen.set(true)"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">forum</mat-icon>
            Otevřít kruhové menu
          </button>
        </div>
      </div>

      <!-- Connected controller status -->
      <div class="flex flex-wrap items-center justify-between gap-4 bg-[#151820] border border-[#e8e5df]/10 rounded-xl px-5 py-3.5 text-xs">
        <span class="text-[#ece9e3]">
          {{ state.connectedGamepadName() ? 'Připojený ovladač: ' + state.connectedGamepadName() : 'Připoj Xbox nebo PlayStation ovladač a stiskni libovolné tlačítko, nebo použij WASD a myš.' }}
        </span>
        <span class="text-[#9c978e]">Hlasový chat je jen volitelný</span>
      </div>

      <!-- Bindings tables -->
      <div class="grid lg:grid-cols-2 gap-8">
        <section class="space-y-3">
          <h3 class="font-display text-xl font-semibold text-[#ece9e3]">Drak (H1 a H3)</h3>
          <div class="bg-[#151820] border border-[#e8e5df]/10 rounded-xl divide-y divide-[#e8e5df]/8">
            @for (b of dragonControls; track b.action) {
              <div class="px-4 py-3 flex items-start gap-3">
                <span class="font-mono-tech text-xs font-semibold text-[#d96b27] min-w-[54px] shrink-0 pt-0.5">
                  {{ state.gamepadPlatform() === 'xbox' ? b.xbox : b.ps }}
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-baseline justify-between gap-2">
                    <span class="text-sm font-medium text-[#ece9e3]">{{ b.action }}</span>
                    <span class="text-[11px] font-mono-tech text-[#8d8980] shrink-0">{{ b.keyboard }}</span>
                  </div>
                  <p class="text-xs text-[#9c978e] mt-0.5 leading-relaxed">{{ b.detail }}</p>
                </div>
              </div>
            }
          </div>
        </section>

        <section class="space-y-3">
          <h3 class="font-display text-xl font-semibold text-[#ece9e3]">Jezdec (H2 a H4)</h3>
          <div class="bg-[#151820] border border-[#e8e5df]/10 rounded-xl divide-y divide-[#e8e5df]/8">
            @for (b of riderControls; track b.action) {
              <div class="px-4 py-3 flex items-start gap-3">
                <span class="font-mono-tech text-xs font-semibold text-[#5ca4be] min-w-[54px] shrink-0 pt-0.5">
                  {{ state.gamepadPlatform() === 'xbox' ? b.xbox : b.ps }}
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-baseline justify-between gap-2">
                    <span class="text-sm font-medium text-[#ece9e3]">{{ b.action }}</span>
                    <span class="text-[11px] font-mono-tech text-[#8d8980] shrink-0">{{ b.keyboard }}</span>
                  </div>
                  <p class="text-xs text-[#9c978e] mt-0.5 leading-relaxed">{{ b.detail }}</p>
                </div>
              </div>
            }
          </div>
        </section>
      </div>

      <!-- Mic-free Telepathy Chat & Channel Voice Toggles -->
      <section class="bg-[#151820] border border-[#e8e5df]/10 rounded-xl p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="font-display text-xl font-semibold text-[#ece9e3]">Telepatické kanály a textový chat</h3>
            <p class="text-xs text-[#9c978e] mt-0.5">Všechny zprávy, varování i tajné dohody fungují přes text, rychlé volby a 3D pingy.</p>
          </div>
          <button
            type="button"
            class="px-3 py-1.5 text-xs rounded-lg border border-[#e8e5df]/14 text-[#ece9e3] hover:border-[#8f98c9] transition-colors cursor-pointer whitespace-nowrap"
            (click)="state.secretChannelUnlocked.set(!state.secretChannelUnlocked())"
          >
            Tajný kanál H1+H3: {{ state.secretChannelUnlocked() ? 'otevřen' : 'uzamčen' }}
          </button>
        </div>

        <!-- Channels + optional voice mute toggle -->
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
          @for (ch of channels; track ch) {
            <div
              class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border"
              [class.bg-[#202430]]="state.activeChannel() === ch"
              [class.border-[#d96b27]]="state.activeChannel() === ch"
              [class.border-[#e8e5df]/10]="state.activeChannel() !== ch"
            >
              <button
                type="button"
                class="text-xs font-medium text-left flex-1 truncate cursor-pointer"
                [class.text-white]="state.activeChannel() === ch"
                [class.text-[#b5b0a7]]="state.activeChannel() !== ch"
                [disabled]="ch === 'Tajný H1+H3' && !state.secretChannelUnlocked()"
                (click)="state.activeChannel.set(ch)"
              >
                {{ ch }}
              </button>
              <button
                type="button"
                class="text-[#9c978e] hover:text-white cursor-pointer shrink-0"
                [attr.aria-label]="state.voiceMutedChannels()[ch] ? 'Zapnout hlas' : 'Vypnout hlas'"
                (click)="state.toggleVoiceMute(ch)"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">
                  {{ state.voiceMutedChannels()[ch] ? 'mic_off' : 'mic' }}
                </mat-icon>
              </button>
            </div>
          }
        </div>

        <!-- Log -->
        <div class="bg-[#0e1015] border border-[#e8e5df]/8 rounded-lg p-3 h-48 overflow-y-auto space-y-2">
          @for (msg of state.chatLog(); track msg.id) {
            <div class="text-xs leading-relaxed">
              <span class="font-mono-tech text-[#726f68] mr-2">{{ msg.timestamp }}</span>
              <span class="font-medium" [style.color]="msg.ancientCode ? '#5ca4be' : '#d96b27'">{{ msg.sender }}</span>
              <span class="text-[#726f68] mx-1.5">· {{ msg.channel }}</span>
              <span class="text-[#e8e5df]">{{ msg.text }}</span>
            </div>
          }
        </div>

        <!-- Quick phrase row -->
        <div class="flex flex-wrap gap-2">
          @for (q of quickMessages; track q.id) {
            <button
              type="button"
              class="px-2.5 py-1.5 text-xs rounded-lg border border-[#e8e5df]/12 bg-[#1b1f28] text-[#d5d0c7] hover:border-[#d96b27]/70 transition-colors cursor-pointer whitespace-nowrap"
              (click)="sendQuick(q.id)"
            >
              {{ q.label }}
            </button>
          }
        </div>

        <!-- Free text input -->
        <form class="flex gap-2" (submit)="sendText($event)">
          <input
            type="text"
            [formControl]="msgCtrl"
            placeholder="Napiš zprávu nebo přísahu..."
            class="flex-1 px-3 py-2 text-sm rounded-lg bg-[#0f1217] border border-[#e8e5df]/14 text-[#ece9e3] placeholder:text-[#6f6c66] focus:outline-none focus:border-[#d96b27]"
          />
          <button
            type="button"
            class="px-3 py-2 text-xs rounded-lg border border-[#e8e5df]/15 text-[#c7c2b9] hover:border-[#5ca4be] transition-colors cursor-pointer whitespace-nowrap"
            [class.bg-[#1a303a]]="asAncientCode()"
            [class.border-[#5ca4be]]="asAncientCode()"
            (click)="asAncientCode.set(!asAncientCode())"
          >
            Starověký kód
          </button>
          <button
            type="submit"
            class="px-4 py-2 text-xs font-semibold rounded-lg bg-[#d96b27] text-[#0c0d10] hover:bg-[#e57c3b] transition-colors cursor-pointer whitespace-nowrap"
          >
            Odeslat
          </button>
        </form>
      </section>
    </div>
  `,
})
export class ControlsPanel {
  readonly state = inject(GameState);
  private readonly audio = inject(AudioSynth);

  readonly dragonControls = DRAGON_CONTROLS;
  readonly riderControls = RIDER_CONTROLS;
  readonly quickMessages = RADIAL_MESSAGES.slice(0, 6);
  readonly channels: CommsChannel[] = ['H1+H2', 'H3+H4', 'Veřejný kód', 'Tajný H1+H3'];

  readonly msgCtrl = new FormControl('', { nonNullable: true });
  readonly asAncientCode = signal(false);

  sendQuick(id: string): void {
    const opt = RADIAL_MESSAGES.find((m) => m.id === id);
    if (opt) this.audio.playTelepathyPing(opt.voiceTone);
    this.state.sendQuickRadial(id, this.asAncientCode());
  }

  sendText(ev: Event): void {
    ev.preventDefault();
    const text = this.msgCtrl.value.trim();
    if (!text) return;
    const sender = this.state.activeRole() === 'dragon'
      ? `${this.state.currentDragon().name} (${this.state.activeDragonSlot()})`
      : `${this.state.currentRider().name} (${this.state.activeRiderSlot()})`;
    this.audio.playTelepathyPing('mid');
    this.state.pushMessage(sender, this.state.activeChannel(), text, this.asAncientCode());
    this.msgCtrl.setValue('');
  }
}
