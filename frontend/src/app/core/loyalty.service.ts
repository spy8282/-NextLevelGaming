import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface LoyaltySettings { enabled: boolean; spendUnit: number; pointsPerUnit: number; redemptionPoints: number; redemptionDiscount: number; }
export interface LoyaltyEntry { id: string; type: 'Earn' | 'Redeem' | 'RestoreRedemption' | 'RefundAdjustment' | 'Campaign'; points: number; createdUtc: string; bookingId: string | null; }
export interface LoyaltyCampaign { id: string; name: string; bonusPoints: number; endsUtc: string; claimed?: boolean; }
export interface LoyaltySummary { settings: LoyaltySettings; balance: number; pendingRecovery: number; transactions: LoyaltyEntry[]; campaigns: LoyaltyCampaign[]; }
export interface LoyaltyCustomer { id: string; name: string; email: string; balance: number; }

export const loyaltyEntryLabels: Record<LoyaltyEntry['type'], string> = {
  Earn: 'Session completed', Redeem: 'Booking reward', RestoreRedemption: 'Reward points returned',
  RefundAdjustment: 'Refund adjustment', Campaign: 'Campaign bonus',
};

@Injectable({ providedIn: 'root' })
export class LoyaltyService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/loyalty';
  mine() { return this.http.get<LoyaltySummary>(`${this.base}/mine`); }
  claim(id: string) { return this.http.post<void>(`${this.base}/campaigns/${id}/claim`, {}); }
  settings() { return this.http.get<LoyaltySettings>(`${this.base}/admin/settings`); }
  updateSettings(settings: LoyaltySettings) { return this.http.put<void>(`${this.base}/admin/settings`, settings); }
  customers() { return this.http.get<LoyaltyCustomer[]>(`${this.base}/admin/customers`); }
  history(id: string) { return this.http.get<LoyaltyEntry[]>(`${this.base}/admin/customers/${id}`); }
  campaigns() { return this.http.get<LoyaltyCampaign[]>(`${this.base}/admin/campaigns`); }
  addCampaign(campaign: { name: string; bonusPoints: number; startsAt: string; endsAt: string }) {
    return this.http.post<LoyaltyCampaign>(`${this.base}/admin/campaigns`, campaign);
  }
}
