import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { LoyaltyCampaign, LoyaltyCustomer, LoyaltyEntry, LoyaltyService, LoyaltySettings, loyaltyEntryLabels } from '../../core/loyalty.service';

@Component({
  selector: 'app-admin-loyalty', imports: [FormsModule, DatePipe],
  template: `
    <section class="card feature-section"><h2>Loyalty and rewards</h2>
      @if (error()) { <p class="error" role="status">{{ error() }}</p> }
      @if (message()) { <p class="success" role="status">{{ message() }}</p> }
      @if (settings(); as rules) {
        <form class="feature-form" (ngSubmit)="saveRules(rules)">
          <label class="check"><input type="checkbox" name="enabled" [(ngModel)]="rules.enabled" /> Enable rewards</label>
          <label>Spend per earning unit (INR)<input type="number" step="0.01" min="1" name="spendUnit" [(ngModel)]="rules.spendUnit" required /></label>
          <label>Points per earning unit<input type="number" min="1" name="pointsPerUnit" [(ngModel)]="rules.pointsPerUnit" required /></label>
          <label>Points required for redemption<input type="number" min="1" name="redemptionPoints" [(ngModel)]="rules.redemptionPoints" required /></label>
          <label>Booking discount (INR)<input type="number" step="0.01" min="0.01" name="discount" [(ngModel)]="rules.redemptionDiscount" required /></label>
          <button class="button" type="submit" [disabled]="busy()">Save rules</button>
        </form>
      } @else if (!error()) { <div class="screen-skeleton" role="status">Loading loyalty settings…</div> }
      <h3>Bonus campaigns</h3>
      <form class="feature-form" #campaignForm="ngForm" (ngSubmit)="createCampaign()">
        <label>Campaign name<input name="name" [(ngModel)]="campaignName" maxlength="120" required /></label>
        <label>Bonus points<input type="number" min="1" name="points" [(ngModel)]="campaignPoints" required /></label>
        <label>Starts (IST)<input type="datetime-local" name="starts" [(ngModel)]="campaignStart" required /></label>
        <label>Ends (IST)<input type="datetime-local" name="ends" [(ngModel)]="campaignEnd" required /></label>
        <button class="button secondary" type="submit" [disabled]="busy() || campaignForm.invalid">Create campaign</button>
      </form>
      @for (campaign of campaigns(); track campaign.id) { <p>{{ campaign.name }} · {{ campaign.bonusPoints }} points · Ends {{ campaign.endsUtc | date:'medium' }}</p> }
      <h3>Customer balances</h3>
      @for (customer of customers(); track customer.id) {
        <div class="booking-row"><div><strong>{{ customer.name }}</strong><span class="muted">{{ customer.email }}</span></div><span>{{ customer.balance > 0 ? customer.balance : 0 }} points</span>
          <button class="button secondary" type="button" [attr.aria-expanded]="customer.id === customerId()" (click)="viewHistory(customer.id)">View transactions</button></div>
        @if (customer.id === customerId()) {
          @if (history(); as entries) {
            @for (entry of entries; track entry.id) { <p>{{ entry.createdUtc | date:'medium' }} · {{ labels[entry.type] }} · {{ entry.points }} points</p> }
            @empty { <p class="muted">No transactions.</p> }
          } @else if (!error()) { <p role="status">Loading transactions…</p> }
        }
      } @empty { <p class="muted">No customer balances to display.</p> }
    </section>
  `,
})
export class AdminLoyaltyComponent implements OnInit {
  private readonly api = inject(LoyaltyService);
  protected readonly labels = loyaltyEntryLabels;
  protected readonly settings = signal<LoyaltySettings | null>(null);
  protected readonly campaigns = signal<LoyaltyCampaign[]>([]);
  protected readonly customers = signal<LoyaltyCustomer[]>([]);
  protected readonly history = signal<LoyaltyEntry[] | null>(null);
  protected readonly customerId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly busy = signal(false);
  protected campaignName = '';
  protected campaignPoints: number | null = null;
  protected campaignStart = '';
  protected campaignEnd = '';

  async ngOnInit(): Promise<void> {
    try {
      const [settings, campaigns, customers] = await Promise.all([firstValueFrom(this.api.settings()), firstValueFrom(this.api.campaigns()), firstValueFrom(this.api.customers())]);
      this.settings.set(settings);
      this.campaigns.set(campaigns);
      this.customers.set(customers);
    } catch { this.error.set('Unable to load loyalty administration.'); }
  }

  protected saveRules(rules: LoyaltySettings): Promise<void> {
    return this.save(async () => { await firstValueFrom(this.api.updateSettings(rules)); }, 'Loyalty rules saved.');
  }

  protected createCampaign(): Promise<void> {
    return this.save(async () => {
      if (!this.campaignPoints) return;
      const campaign = await firstValueFrom(this.api.addCampaign({ name: this.campaignName, bonusPoints: this.campaignPoints,
        startsAt: `${this.campaignStart}:00+05:30`, endsAt: `${this.campaignEnd}:00+05:30` }));
      this.campaigns.update(campaigns => [campaign, ...campaigns]);
      this.campaignName = '';
    }, 'Campaign created.');
  }

  protected async viewHistory(id: string): Promise<void> {
    if (this.customerId() === id) { this.customerId.set(null); return; }
    this.error.set('');
    this.customerId.set(id);
    this.history.set(null);
    try {
      const history = await firstValueFrom(this.api.history(id));
      if (this.customerId() === id) this.history.set(history);
    } catch { this.error.set('Unable to load customer transactions.'); }
  }

  private async save(operation: () => Promise<void>, confirmation: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    this.error.set('');
    try { await operation(); this.message.set(confirmation); }
    catch (error) { this.error.set(error instanceof HttpErrorResponse && typeof error.error === 'string' ? error.error : 'Unable to save loyalty changes.'); }
    finally { this.busy.set(false); }
  }
}
