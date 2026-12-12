import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { Booking, BookingService } from '../../core/booking.service';
import { LoyaltyService } from '../../core/loyalty.service';
import { BookingCardComponent } from './booking-card.component';
import { bookingDateLabel, bookingDuration, bookingEnd, bookingMinutes, bookingMoney, bookingStart, bookingStatus, bookingTimeRange, paymentStatus, upcomingBookings } from './booking-display';

const tabs = ['Upcoming', 'Completed', 'Cancelled'] as const;
type BookingTab = typeof tabs[number];

@Component({
  selector: 'app-my-bookings', imports: [RouterLink, BookingCardComponent],
  templateUrl: './my-bookings.component.html', styleUrl: './my-bookings.component.scss',
})
export class MyBookingsComponent implements OnInit, OnDestroy {
  private readonly api = inject(BookingService);
  private readonly loyalty = inject(LoyaltyService);
  private readonly auth = inject(AuthService);
  protected readonly bookingId = inject(ActivatedRoute).snapshot.paramMap.get('bookingId');
  protected readonly customer = this.auth.currentUser;
  protected readonly tabs = tabs;
  protected readonly activeTab = signal<BookingTab>('Upcoming');
  protected readonly bookings = signal<Booking[] | null>(null);
  protected readonly error = signal(false);
  protected readonly now = signal(Date.now());
  private readonly points = signal(new Map<string, number>());
  private timer?: number;

  protected readonly selected = computed(() => this.bookings()?.find(booking => booking.id === this.bookingId));
  protected readonly upcoming = computed(() => upcomingBookings(this.bookings() ?? [], this.now()));
  protected readonly completed = computed(() => this.byNewest().filter(booking => booking.status === 'Confirmed' && booking.completedUtc));
  protected readonly cancelled = computed(() => this.byNewest().filter(booking => booking.status === 'Cancelled'));
  protected readonly awaiting = computed(() => this.byNewest().filter(booking =>
    booking.status === 'Confirmed' && !booking.completedUtc && bookingEnd(booking) <= this.now()));
  protected readonly completedMinutes = computed(() => this.completed().reduce((total, booking) => total + bookingMinutes(booking), 0));
  protected readonly completedSpending = computed(() => this.completed().reduce((total, booking) =>
    total + Math.max(0, (booking.paidAmount ?? 0) - (booking.refundedAmount ?? 0)), 0));

  protected readonly formatDate = bookingDateLabel;
  protected readonly timeRange = bookingTimeRange;
  protected readonly minutes = bookingMinutes;
  protected readonly duration = bookingDuration;
  protected readonly money = bookingMoney;
  protected readonly status = bookingStatus;
  protected readonly payment = paymentStatus;

  ngOnInit(): void {
    void this.load();
    if (!this.bookingId) void this.loadPoints();
    this.timer = window.setInterval(() => this.now.set(Date.now()), 1000);
  }

  ngOnDestroy(): void { window.clearInterval(this.timer); }

  protected async load(): Promise<void> {
    this.error.set(false);
    try { this.bookings.set(await this.api.mine()); }
    catch { this.error.set(true); }
  }

  protected earned(id: string): number { return Math.max(0, this.points().get(id) ?? 0); }

  protected tabKeys(event: KeyboardEvent, index: number): void {
    const movement: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
    const next = movement[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = (next + tabs.length) % tabs.length;
    this.activeTab.set(tabs[target]);
    (event.currentTarget as HTMLElement).parentElement?.querySelectorAll('button')[target]?.focus();
  }

  private byNewest(): Booking[] {
    return [...(this.bookings() ?? [])].sort((first, second) => bookingStart(second) - bookingStart(first));
  }

  private async loadPoints(): Promise<void> {
    try {
      const summary = await firstValueFrom(this.loyalty.mine());
      const totals = new Map<string, number>();
      for (const entry of summary.transactions) {
        if (!entry.bookingId || (entry.type !== 'Earn' && entry.type !== 'RefundAdjustment')) continue;
        totals.set(entry.bookingId, (totals.get(entry.bookingId) ?? 0) + entry.points);
      }
      this.points.set(totals);
    } catch { /* Booking history is available independently of loyalty. */ }
  }
}
