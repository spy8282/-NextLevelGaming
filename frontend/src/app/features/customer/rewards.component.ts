import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { LoyaltyService, LoyaltySummary, loyaltyEntryLabels } from '../../core/loyalty.service';

@Component({
  selector: 'app-rewards', imports: [RouterLink, DatePipe],
  template: `
    <section class="feature-heading"><h1>Rewards</h1><a class="button secondary" routerLink="/customer" fragment="booking">Book a session</a></section>
    @if (error()) { <p class="error" role="status">{{ error() }}</p> }
    @if (message()) { <p class="success" role="status">{{ message() }}</p> }
    @if (summary(); as rewards) {
      <section class="card reward-card">
        <h2>Your points</h2><strong>{{ rewards.balance }} points</strong>
        @if (rewards.settings.enabled) {
          <p>Earn {{ rewards.settings.pointsPerUnit }} points for every INR {{ rewards.settings.spendUnit }} paid on a completed session.</p>
          <label for="reward-progress">INR {{ rewards.settings.redemptionDiscount }} booking reward at {{ rewards.settings.redemptionPoints }} points</label>
          <progress class="reward-progress" id="reward-progress" [attr.max]="rewards.settings.redemptionPoints" [value]="rewards.balance"></progress>
        } @else { <p class="muted">The loyalty program is currently paused.</p> }
        @if (rewards.pendingRecovery) { <p class="muted">{{ rewards.pendingRecovery }} points from future earnings will cover earlier refunds.</p> }
      </section>
      @if (rewards.campaigns.length) {
        <section class="card feature-section"><h2>Bonus campaigns</h2>
          @for (campaign of rewards.campaigns; track campaign.id) {
            <div class="booking-row"><div><strong>{{ campaign.name }}</strong><span>{{ campaign.bonusPoints }} points · Ends {{ campaign.endsUtc | date:'medium' }}</span></div>
              <button class="button secondary" type="button" [disabled]="campaign.claimed || busy()" (click)="claim(campaign.id)">{{ campaign.claimed ? 'Claimed' : 'Claim bonus' }}</button></div>
          }
        </section>
      }
      <section class="card feature-section"><h2>Points history</h2>
        @for (entry of rewards.transactions; track entry.id) {
          <div class="booking-row"><div>{{ labels[entry.type] }}<span class="muted">{{ entry.createdUtc | date:'medium' }}</span></div><span>{{ entry.points > 0 ? '+' : '' }}{{ entry.points }} points</span></div>
        } @empty { <p class="muted">No points activity yet.</p> }
      </section>
    } @else if (!error()) { <div class="screen-skeleton" role="status">Loading rewards…</div> }
  `,
})
export class RewardsComponent implements OnInit {
  private readonly api = inject(LoyaltyService);
  protected readonly labels = loyaltyEntryLabels;
  protected readonly summary = signal<LoyaltySummary | null>(null);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly busy = signal(false);

  ngOnInit(): void { void this.load(); }

  protected async claim(id: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await firstValueFrom(this.api.claim(id));
      this.message.set('Bonus claimed.');
      await this.load();
    } catch { this.error.set('This bonus could not be claimed.'); }
    finally { this.busy.set(false); }
  }

  private async load(): Promise<void> {
    try { this.summary.set(await firstValueFrom(this.api.mine())); }
    catch { this.error.set('Unable to load rewards.'); }
  }
}
