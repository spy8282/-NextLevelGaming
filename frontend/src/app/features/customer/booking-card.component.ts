import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Booking } from '../../core/booking.service';
import { bookingCountdown, bookingDateLabel, bookingDuration, bookingMinutes, bookingMoney, bookingStatus, bookingTimeRange } from './booking-display';

@Component({
  selector: 'app-customer-booking-card', imports: [RouterLink], styleUrl: './booking-card.component.scss',
  template: `
    <article class="session">
      <header class="session-heading">
        <span class="session-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10c2.5 0 4.6 3.1 4.9 6.8.2 2.3-.8 3.6-2.1 3.6-1 0-2.3-1.5-3.7-2.4H7.9c-1.4.9-2.7 2.4-3.7 2.4-1.3 0-2.3-1.3-2.1-3.6C2.4 10.1 4.5 7 7 7Z"/><path d="M6 11h4m-2-2v4m7.5-1h.01M18 10h.01"/></svg></span>
        <div><h3>Screen {{ booking().screenNumber }}</h3><p>{{ formatDate(booking()) }}</p></div>
        <span class="status" [attr.data-status]="status(booking(), now())">{{ status(booking(), now()) }}</span>
      </header>
      <p class="session-time">{{ timeRange(booking()) }} <small>IST</small></p>
      <p class="session-meta">{{ duration(minutes(booking())) }} · {{ booking().controllerCount }} {{ booking().controllerCount === 1 ? 'controller' : 'controllers' }}</p>
      @if (showCountdown()) { @if (countdown(booking(), now()); as remaining) { <p class="countdown">{{ remaining }}</p> } }
      @if (earnedPoints(); as points) { <p class="countdown">+{{ points }} loyalty points</p> }
      @if (booking().status === 'Cancelled' && booking().refundedAmount) { <p class="session-meta">Refund recorded · {{ money(booking().refundedAmount ?? 0) }}</p> }
      <footer class="session-footer">
        <strong>{{ money(booking().totalAmount) }}</strong>
        <div class="session-actions">
          @if (rebook()) { <a class="button secondary" routerLink="/customer" fragment="booking" [queryParams]="{ screen: booking().screenNumber, controllers: booking().controllerCount }">Rebook</a> }
          <a class="button secondary" [routerLink]="['/customer/bookings', booking().id]" [attr.aria-label]="'View details for screen ' + booking().screenNumber + ' on ' + formatDate(booking())">View details</a>
        </div>
      </footer>
    </article>
  `,
})
export class BookingCardComponent {
  readonly booking = input.required<Booking>();
  readonly now = input.required<number>();
  readonly showCountdown = input(false);
  readonly rebook = input(false);
  readonly earnedPoints = input(0);
  protected readonly formatDate = bookingDateLabel;
  protected readonly timeRange = bookingTimeRange;
  protected readonly minutes = bookingMinutes;
  protected readonly duration = bookingDuration;
  protected readonly money = bookingMoney;
  protected readonly status = bookingStatus;
  protected readonly countdown = bookingCountdown;
}
