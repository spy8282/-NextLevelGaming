import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface MaintenanceWindow { id: string; startsAt: string; endsAt: string; }
export interface ScreenAvailability {
  screenNumber: number;
  status: 'Available' | 'Occupied' | 'Reserved' | 'Maintenance';
  nextAvailableAt: string | null;
  activeSessionEndsAt: string | null;
  slots: string[];
  maintenance: MaintenanceWindow[];
}

@Injectable({ providedIn: 'root' })
export class ScreenService {
  private readonly http = inject(HttpClient);

  availability(date?: string, gameId?: string) {
    return this.http.get<ScreenAvailability[]>('/api/screens', { params: { ...(date ? { date } : {}), ...(gameId ? { gameId } : {}) } });
  }

  schedule(number: number, startsAt: string, endsAt: string) {
    return this.http.post<void>(`/api/screens/${number}/maintenance`, { startsAt: startsAt || null, endsAt });
  }

  remove(number: number, id: string) {
    return this.http.delete<void>(`/api/screens/${number}/maintenance/${id}`);
  }
}

export function venueDateTime(value: string): Date {
  return new Date(`${value}+05:30`);
}
