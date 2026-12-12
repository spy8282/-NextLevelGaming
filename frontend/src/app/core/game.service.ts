import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface GameFilter { id: number; name: string; }
export interface GameFilters { genres: GameFilter[]; platforms: GameFilter[]; }
export type GameFilterKind = keyof GameFilters;
export interface GameInput { title: string; description: string; genreId: number; platformId: number; maxPlayers: number; isAvailable: boolean; screenNumbers: number[]; }
export interface Game extends GameInput { id: string; genre: string; platform: string; hasCover: boolean; isFavorite: boolean; }

@Injectable({ providedIn: 'root' })
export class GameService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/games';

  list() { return this.http.get<Game[]>(this.base); }
  detail(id: string) { return this.http.get<Game>(`${this.base}/${id}`); }
  filters() { return this.http.get<GameFilters>(`${this.base}/filters`); }
  save(game: GameInput, id?: string) {
    return id ? this.http.put<Game>(`${this.base}/${id}`, game) : this.http.post<Game>(this.base, game);
  }
  archive(id: string) { return this.http.delete<void>(`${this.base}/${id}`); }
  coverUrl(id: string) { return `${this.base}/${id}/cover`; }
  upload(id: string, file: File) {
    const data = new FormData();
    data.append('file', file);
    return this.http.put<void>(this.coverUrl(id), data);
  }
  favorite(id: string, favorite: boolean) {
    const url = `${this.base}/${id}/favorite`;
    return favorite ? this.http.put<void>(url, {}) : this.http.delete<void>(url);
  }
  saveFilter(kind: GameFilterKind, name: string, id?: number) {
    const url = `${this.base}/filters/${kind}`;
    return id === undefined ? this.http.post<void>(url, { name }) : this.http.put<void>(`${url}/${id}`, { name });
  }
  deleteFilter(kind: GameFilterKind, id: number) { return this.http.delete<void>(`${this.base}/filters/${kind}/${id}`); }
}
