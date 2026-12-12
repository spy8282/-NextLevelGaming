import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminService, OperatingHour, PricingRule, RevenueSummary } from '../../core/admin.service';
import { AdminBooking as Booking } from '../../core/booking.service';
import { AdminScreensComponent } from './admin-screens.component';
import { AdminLoyaltyComponent } from './admin-loyalty.component';
import { venueDateTime } from '../../core/screen.service';

@Component({ selector: 'app-admin-dashboard', imports: [FormsModule, RouterLink, AdminScreensComponent, AdminLoyaltyComponent], template: `
    <section class="hero admin-hero"><div><div class="eyebrow">Command center</div><h1>Operations at a glance.</h1><p class="muted">Monitor bookings, revenue, pricing, and operating hours from one place.</p></div></section>
    @if (message) { <div class="success-toast" role="status"><strong>Update saved</strong><span>{{ message }}</span><button type="button" (click)="dismissToast()">Dismiss</button></div> } @if (error) { <p class="error">{{ error }}</p> }
    <app-admin-screens />
    <div class="feature-section"><a class="button secondary" routerLink="/admin/games">Manage game library</a></div>
    <section class="grid admin-kpis"><article class="card admin-kpi"><div class="kpi-icon">₹</div><div class="eyebrow">Today</div><strong>INR {{ revenue.day }}</strong><p class="muted">Revenue</p></article><article class="card admin-kpi"><div class="kpi-icon">↗</div><div class="eyebrow">This week</div><strong>INR {{ revenue.week }}</strong><p class="muted">Revenue</p></article><article class="card admin-kpi"><div class="kpi-icon">▦</div><div class="eyebrow">This month</div><strong>INR {{ revenue.month }}</strong><p class="muted">Revenue</p></article></section>
    <section class="card booking-panel admin-bookings"><div class="eyebrow">Live operations</div><div class="section-heading"><div><h2>Bookings</h2><p class="muted">Review and manage every gaming session.</p></div><button class="button secondary" type="button" (click)="refreshData()" [disabled]="refreshing">{{ refreshing ? 'Refreshing...' : 'Refresh bookings' }}</button></div><label class="booking-view">Show bookings<select [(ngModel)]="bookingView"><option value="all">All bookings</option><option value="current">Current sessions</option><option value="upcoming">Upcoming reservations</option></select></label>
    @if (visibleBookings.length === 0) { <p class="muted">No bookings match this view.</p> }@for (booking of visibleBookings; track booking.id) { <div class="booking-row"><div><strong>{{ booking.bookedBy || 'Unknown customer' }}</strong><span class="muted">Players: {{ booking.playerOneName }}{{ booking.playerTwoName ? ' & ' + booking.playerTwoName : '' }}<br>Screen {{ booking.screenNumber }} - {{ booking.controllerCount }} controller{{ booking.controllerCount === 1 ? '' : 's' }} - {{ booking.bookingDate }} - {{ formatTime(booking.startTime) }} to {{ formatTime(booking.endTime) }} - {{ booking.status }}</span></div><div class="booking-actions"><strong>INR {{ booking.totalAmount }}</strong>@if (booking.status !== 'Cancelled') {
      @if (booking.paidAmount === null) { <button class="button secondary" type="button" [disabled]="refreshing" (click)="settle(booking, { paid: true })">Record payment</button> }
      @if (!booking.completedUtc) { <button class="button secondary" type="button" [disabled]="refreshing" (click)="settle(booking, { completed: true })">Mark complete</button> }
      @if (booking.completedUtc) { <span>Completed</span> }
      @if (booking.paidAmount !== null && booking.paidAmount > booking.refundedAmount) {
        <form class="settlement-form" (ngSubmit)="settle(booking, { refundedAmount: refund.valueAsNumber })">
          <label>Refund total (INR)<input #refund type="number" step="0.01" [min]="booking.refundedAmount" [max]="booking.paidAmount" required /></label>
          <button class="button secondary" type="submit" [disabled]="refreshing">Record refund</button>
        </form>
      }
      <button class="button secondary" type="button" (click)="cancelBooking(booking)" [disabled]="refreshing">Cancel</button> }<button class="button danger" type="button" (click)="deleteBooking(booking)" [disabled]="refreshing">Delete</button></div></div> }</section>
    <app-admin-loyalty />
    <section class="grid admin-next"><article class="card"><div class="eyebrow">Pricing</div><h2>Rates</h2>@for (rule of pricing; track rule.rateType) { <div class="settings-row"><strong>{{ rateLabel(rule.rateType) }}</strong><input type="number" min="1" [(ngModel)]="rule.oneControllerHourlyRate" aria-label="One controller rate" /><input type="number" min="1" [(ngModel)]="rule.twoControllerHourlyRate" aria-label="Two controller rate" /><button class="button secondary" type="button" (click)="savePricing(rule)">Save</button></div> }</article><article class="card"><div class="eyebrow">Operating hours</div><h2>Daily schedule</h2>@if (hours.length === 0) { <p class="muted">Operating hours are not configured.</p> }@for (hour of hours; track hour.dayOfWeek) { <div class="settings-row"><strong>{{ dayLabel(hour.dayOfWeek) }}</strong><input type="time" [(ngModel)]="hour.opensAt" [disabled]="hour.isClosed" /><input type="time" [(ngModel)]="hour.closesAt" [disabled]="hour.isClosed" /><label class="check"><input type="checkbox" [(ngModel)]="hour.isClosed" /> Closed</label><button class="button secondary" type="button" (click)="saveHours(hour)">Save</button></div> }</article></section>
  ` })
export class AdminDashboardComponent implements OnInit, OnDestroy {
  private readonly admin = inject(AdminService); private readonly cdr = inject(ChangeDetectorRef); private refreshTimer?: number; private toastTimer?: number;
  protected bookings: Booking[] = []; protected revenue: RevenueSummary = { day: 0, week: 0, month: 0 }; protected pricing: PricingRule[] = []; protected hours: OperatingHour[] = []; protected error = ''; protected message = ''; protected refreshing = false;
  protected readonly dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  protected bookingView: 'all' | 'current' | 'upcoming' = 'all';

  protected get visibleBookings(): Booking[] {
    if (this.bookingView === 'all') return this.bookings;
    const now = Date.now();
    const startOf = (booking: Booking) => venueDateTime(booking.bookingDate + 'T' + booking.startTime).getTime();
    return this.bookings.filter(booking => {
      if (booking.status !== 'Confirmed' || booking.completedUtc) return false;
      const starts = startOf(booking);
      if (this.bookingView === 'upcoming') return starts > now;
      return starts <= now && venueDateTime(booking.bookingDate + 'T' + booking.endTime).getTime() > now;
    }).sort((first, second) => startOf(first) - startOf(second));
  }

  ngOnInit(): void { this.refreshData(); this.refreshTimer = window.setInterval(() => { if (!document.hidden && !this.refreshing) this.refreshData(); }, 10000); this.admin.settings().subscribe({ next: value => { this.pricing = value.pricing; this.hours = value.hours.map(hour => ({ ...hour, opensAt: hour.opensAt.slice(0, 5), closesAt: hour.closesAt.slice(0, 5) })); }, error: () => this.error = 'Unable to load pricing and timings.' }); }
  ngOnDestroy(): void { if (this.refreshTimer) window.clearInterval(this.refreshTimer); if (this.toastTimer) window.clearTimeout(this.toastTimer); }
  refreshData(): void { this.refreshing = true; this.error = ''; this.admin.revenue().subscribe({ next: value => { this.revenue = value; this.cdr.detectChanges(); }, error: () => { this.error = 'Unable to load revenue reports.'; this.refreshing = false; this.cdr.detectChanges(); } }); this.admin.bookings().subscribe({ next: value => { this.bookings = value; this.refreshing = false; this.cdr.detectChanges(); }, error: () => { this.error = 'Unable to load bookings.'; this.refreshing = false; this.cdr.detectChanges(); } }); }
  cancelBooking(booking: Booking): void { if (window.confirm('Cancel this booking permanently? This cannot be undone.')) this.action(this.admin.cancelBooking(booking.id), 'Booking permanently cancelled.'); }
  protected settle(booking: Booking, settlement: { paid?: boolean; completed?: boolean; refundedAmount?: number }): void {
    if (settlement.refundedAmount !== undefined && !Number.isFinite(settlement.refundedAmount)) return;
    this.action(this.admin.settleBooking(booking.id, settlement), 'Booking settlement updated.');
  }
  deleteBooking(booking: Booking): void { if (window.confirm('Delete this booking? It will be soft-deleted and hidden from normal views.')) this.action(this.admin.deleteBooking(booking.id), 'Booking soft-deleted.'); }
  savePricing(rule: PricingRule): void { this.save(this.admin.updatePricing(rule.rateType, rule.oneControllerHourlyRate, rule.twoControllerHourlyRate), `${this.rateLabel(rule.rateType)} rates are now active for customers.`); }
  saveHours(hour: OperatingHour): void { this.save(this.admin.updateHours(hour.dayOfWeek, hour.opensAt, hour.closesAt, hour.isClosed), 'Operating hours saved.'); }
  dayLabel(day: OperatingHour['dayOfWeek']): string { if (typeof day === 'number') return this.dayNames[day] ?? 'Day'; const index = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(day); return this.dayNames[index] ?? day; }
  rateLabel(rateType: PricingRule['rateType']): string { return rateType === 'Weekday' || rateType === 0 ? 'Weekday (Monday-Friday)' : 'Weekend (Saturday-Sunday)'; }
  formatTime(value: string): string { const hour = Number(value.slice(0, 2)); return `${hour % 12 || 12}:${value.slice(3, 5)} ${hour >= 12 ? 'PM' : 'AM'}`; }
  dismissToast(): void { this.message = ''; if (this.toastTimer) window.clearTimeout(this.toastTimer); }
  private action(request: import('rxjs').Observable<void>, successMessage: string): void { this.refreshing = true; request.subscribe({ next: () => { this.message = successMessage; this.toastTimer = window.setTimeout(() => this.dismissToast(), 4000); this.refreshData(); }, error: error => { this.refreshing = false; this.error = error.error ?? 'Unable to update booking.'; this.cdr.detectChanges(); } }); }
  private save(request: import('rxjs').Observable<void>, successMessage: string): void { this.error = ''; this.dismissToast(); request.subscribe({ next: () => { this.message = successMessage; this.toastTimer = window.setTimeout(() => this.dismissToast(), 4000); this.cdr.detectChanges(); }, error: error => { this.error = error.error ?? 'Unable to save settings.'; this.cdr.detectChanges(); } }); }
}
