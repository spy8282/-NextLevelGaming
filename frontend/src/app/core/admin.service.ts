import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AdminBooking } from './booking.service';

export interface RevenueSummary { day: number; week: number; month: number; }
export interface PricingRule { rateType: 'Weekday' | 'Weekend' | 0 | 1; oneControllerHourlyRate: number; twoControllerHourlyRate: number; }
export interface OperatingHour { dayOfWeek: number | string; opensAt: string; closesAt: string; isClosed: boolean; }
export interface AdminSettings { pricing: PricingRule[]; hours: OperatingHour[]; }

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  bookings(): Observable<AdminBooking[]> { return this.http.get<AdminBooking[]>('/api/admin/bookings'); }
  cancelBooking(id: string): Observable<void> { return this.http.post<void>(`/api/admin/bookings/${id}/cancel`, {}); }
  deleteBooking(id: string): Observable<void> { return this.http.delete<void>(`/api/admin/bookings/${id}`); }
  settleBooking(id: string, settlement: { paid?: boolean; completed?: boolean; refundedAmount?: number }): Observable<void> {
    return this.http.put<void>(`/api/admin/bookings/${id}/settlement`, settlement);
  }
  revenue(): Observable<RevenueSummary> { return this.http.get<RevenueSummary>('/api/admin/revenue'); }
  settings(): Observable<AdminSettings> { return this.http.get<AdminSettings>('/api/admin/settings'); }
  updatePricing(rateType: string | number, oneControllerHourlyRate: number, twoControllerHourlyRate: number): Observable<void> { return this.http.put<void>(`/api/admin/pricing/${rateType}`, { oneControllerHourlyRate, twoControllerHourlyRate }); }
  updateHours(dayOfWeek: number | string, opensAt: string, closesAt: string, isClosed: boolean): Observable<void> { return this.http.put<void>(`/api/admin/hours/${dayOfWeek}`, { opensAt: `${opensAt}:00`, closesAt: `${closesAt}:00`, isClosed }); }
}
