import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface Booking { id: string; screenNumber: number; controllerCount: number; bookingDate: string; startTime: string; endTime: string; totalAmount: number; status: 'Confirmed' | 'Cancelled'; bookedBy?: string; playerOneName?: string; playerTwoName?: string | null; paidAmount?: number | null; refundedAmount?: number; completedUtc?: string | null; }
export interface CreateBookingRequest { screenNumber: number; controllerCount: number; bookingDate: string; startTime: string; endTime: string; playerOneName: string; playerTwoName?: string; redeemReward?: boolean; gameId?: string; }
export interface AdminBooking extends Booking { paidAmount: number | null; refundedAmount: number; completedUtc: string | null; }
export interface Availability { isClosed: boolean; opensAt: string; closesAt: string; rateType: 'Weekday' | 'Weekend'; oneControllerHourlyRate: number; twoControllerHourlyRate: number; }

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly http = inject(HttpClient);
  mine(): Promise<Booking[]> { return this.get<Booking[]>('/api/bookings/mine'); }
  create(request: CreateBookingRequest): Promise<Booking> { return this.post<Booking>('/api/bookings', request); }
  availability(date: string): Promise<Availability> { return this.get<Availability>(`/api/bookings/availability?date=${encodeURIComponent(date)}`); }
  private async get<T>(url: string): Promise<T> { return this.read<T>(await fetch(url, { headers: this.authHeaders() })); }
  private async post<T>(url: string, body: unknown): Promise<T> { return this.read<T>(await fetch(url, { method: 'POST', headers: { ...this.authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) })); }
  private authHeaders(): Record<string, string> { try { const session = JSON.parse(localStorage.getItem('nextlevel-auth') ?? 'null') as { token?: string } | null; return session?.token ? { Authorization: `Bearer ${session.token}` } : {}; } catch { return {}; } }
  private async read<T>(response: Response): Promise<T> { const body = await response.json().catch(() => null); if (!response.ok) { const error = new Error(body ?? 'Unable to complete request.'); Object.assign(error, { status: response.status, error: body }); throw error; } return body as T; }
}
