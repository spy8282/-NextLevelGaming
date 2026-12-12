import { Booking } from '../../core/booking.service';
import { venueDateTime } from '../../core/screen.service';

const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });

export const bookingStart = (booking: Booking): number => venueDateTime(`${booking.bookingDate}T${booking.startTime}`).getTime();
export const bookingEnd = (booking: Booking): number => venueDateTime(`${booking.bookingDate}T${booking.endTime}`).getTime();
export const bookingMinutes = (booking: Booking): number => Math.round((bookingEnd(booking) - bookingStart(booking)) / 60000);
export const bookingMoney = (amount: number): string => money.format(amount);

export function bookingDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours} hr` : '', remainder || !hours ? `${remainder} min` : ''].filter(Boolean).join(' ');
}

export function bookingTimeRange(booking: Booking): string {
  return `${time.format(bookingStart(booking))} – ${time.format(bookingEnd(booking))}`;
}

export function bookingDateLabel(booking: Booking): string {
  const date = new Date(bookingStart(booking));
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Asia/Kolkata' });
  return `${weekday}, ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}`;
}

export function upcomingBookings(bookings: readonly Booking[], now: number): Booking[] {
  return bookings.filter(booking => booking.status === 'Confirmed' && !booking.completedUtc && bookingEnd(booking) > now)
    .sort((first, second) => bookingStart(first) - bookingStart(second));
}

export function bookingStatus(booking: Booking, now: number): string {
  if (booking.status === 'Cancelled') return 'Cancelled';
  if (booking.completedUtc) return 'Completed';
  if (bookingEnd(booking) <= now) return 'Awaiting completion';
  return bookingStart(booking) <= now ? 'In progress' : 'Confirmed';
}

export function bookingCountdown(booking: Booking, now: number): string {
  const start = bookingStart(booking);
  const end = bookingEnd(booking);
  if (now >= end) return '';
  const minutes = Math.ceil(((now < start ? start : end) - now) / 60000);
  const days = Math.floor(minutes / 1440);
  const remainder = minutes % 1440;
  const duration = [days ? `${days}d` : '', remainder ? bookingDuration(remainder) : ''].filter(Boolean).join(' ');
  return `${now < start ? 'Starts' : 'Ends'} in ${duration}`;
}

export function paymentStatus(booking: Booking): string {
  if (booking.paidAmount == null) return 'Payment unconfirmed';
  if (booking.refundedAmount) return booking.refundedAmount >= booking.paidAmount ? 'Refunded' : 'Partially refunded';
  return booking.paidAmount > 0 ? 'Paid' : 'No payment due';
}
