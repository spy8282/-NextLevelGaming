import { Booking } from '../../core/booking.service';
import { bookingCountdown, bookingDateLabel, bookingStatus, paymentStatus, upcomingBookings } from './booking-display';

const session: Booking = {
  id: 'session', screenNumber: 1, controllerCount: 2, bookingDate: '2026-12-12',
  startTime: '11:00:00', endTime: '12:00:00', totalAmount: 400, status: 'Confirmed',
};

describe('customer booking display', () => {
  it('sorts live and future bookings using venue time and excludes sessions at their end', () => {
    const future = { ...session, id: 'future', startTime: '14:00:00', endTime: '15:00:00' };
    const cancelled: Booking = { ...future, id: 'cancelled', status: 'Cancelled' };
    const completed = { ...future, id: 'completed', completedUtc: '2026-12-12T06:00:00Z' };
    expect(upcomingBookings([future, cancelled, completed, session], Date.parse('2026-12-12T06:00:00Z'))).toEqual([session, future]);
    expect(upcomingBookings([session], Date.parse('2026-12-12T06:30:00Z'))).toEqual([]);
  });

  it('keeps elapsed sessions awaiting completion until the backend records it', () => {
    const now = Date.parse('2026-12-12T07:00:00Z');
    expect(bookingStatus(session, now)).toBe('Awaiting completion');
    expect(bookingStatus({ ...session, completedUtc: '2026-12-12T06:50:00Z' }, now)).toBe('Completed');
    expect(bookingStatus({ ...session, status: 'Cancelled' }, now)).toBe('Cancelled');
  });

  it('formats the venue date and switches the countdown at the start', () => {
    expect(bookingDateLabel(session)).toBe('Sat, 12 Dec 2026');
    expect(bookingCountdown(session, Date.parse('2026-12-12T05:00:00Z'))).toBe('Starts in 30 min');
    expect(bookingCountdown(session, Date.parse('2026-12-12T05:30:00Z'))).toBe('Ends in 1 hr');
  });

  it('only shows confirmed payments and recognizes refunds', () => {
    expect(paymentStatus(session)).toBe('Payment unconfirmed');
    expect(paymentStatus({ ...session, paidAmount: 400 })).toBe('Paid');
    expect(paymentStatus({ ...session, paidAmount: 400, refundedAmount: 50 })).toBe('Partially refunded');
    expect(paymentStatus({ ...session, paidAmount: 400, refundedAmount: 400 })).toBe('Refunded');
  });
});
