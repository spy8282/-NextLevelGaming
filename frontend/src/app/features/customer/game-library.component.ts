import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Game, GameFilters, GameService } from '../../core/game.service';
import { BookingDropdownComponent, BookingOption } from './booking-dropdown.component';

@Component({
  selector: 'app-game-library', imports: [FormsModule, RouterLink, BookingDropdownComponent],
  styleUrl: './game-library.component.scss',
  template: `
    <div class="catalog-heading"><h1>{{ game()?.title || 'Game library' }}</h1><a class="button secondary" [routerLink]="detailId ? '/customer/games' : '/customer'">{{ detailId ? 'Game library' : 'Book a session' }}</a></div>
    @if (error()) { <p class="error" role="status">{{ error() }}</p> }
    @if (loading()) { <div class="screen-skeleton" role="status">Loading games…</div> }
    @if (game(); as game) {
      <article class="card game-detail">
        <div class="game-cover">
          @if (game.hasCover) { <img [src]="api.coverUrl(game.id)" alt="" /> }
          @else { <span>{{ game.title }}</span> }
        </div>
        <div><p class="game-meta">{{ game.genre }} · {{ game.platform }} · {{ playerLabel(game) }}</p>
          @if (game.description) { <p class="game-description">{{ game.description }}</p> }
          <p>{{ game.screenNumbers.length ? 'Installed on screens ' + game.screenNumbers.join(', ') : 'No installed screens' }}</p>
          @if (!game.isAvailable) { <p class="muted">Temporarily unavailable</p> }
          <div class="game-actions">
            <button class="button secondary" type="button" [attr.aria-pressed]="game.isFavorite" [disabled]="saving() === game.id" (click)="favorite(game)">{{ game.isFavorite ? 'Remove favorite' : 'Add favorite' }}</button>
            @if (game.isAvailable && game.screenNumbers.length) { <a class="button" routerLink="/customer" fragment="stations" [queryParams]="{ game: game.id }">Find available screens</a> }
          </div>
        </div>
      </article>
    } @else if (!detailId && !loading()) {
      <div class="game-filters" role="group" aria-label="Game filters">
        <label class="search-field">Search games<input type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" /></label>
        <app-booking-dropdown fieldId="catalog-genre" label="Genre" [selectionRequired]="false"
          [options]="genreOptions()" [ngModel]="genre()" (ngModelChange)="genre.set($event)" />
        <app-booking-dropdown fieldId="catalog-platform" label="Platform" [selectionRequired]="false"
          [options]="platformOptions()" [ngModel]="platform()" (ngModelChange)="platform.set($event)" />
        <label>Minimum players<input type="number" min="1" max="64" [ngModel]="players()" (ngModelChange)="players.set($event)" /></label>
        <label class="check favorites-filter"><input type="checkbox" [ngModel]="favoritesOnly()" (ngModelChange)="favoritesOnly.set($event)" /> Favorites only</label>
        <button class="button secondary clear-filters" type="button" (click)="clearFilters()">Clear filters</button>
      </div>
      <div class="game-grid">
        @for (game of filtered(); track game.id) {
          <article class="card game-card">
            <a class="game-cover" [routerLink]="['/customer/games', game.id]" [attr.aria-label]="game.title + ' details'">
              @if (game.hasCover) { <img [src]="api.coverUrl(game.id)" alt="" loading="lazy" /> }
              @else { <span>{{ game.title }}</span> }
            </a>
            <h2><a [routerLink]="['/customer/games', game.id]">{{ game.title }}</a></h2>
            <p class="game-meta">{{ game.genre }} · {{ game.platform }}</p>
            <p class="game-players">{{ game.maxPlayers === 1 ? 'Single player' : 'Up to ' + game.maxPlayers + ' players' }}</p>
            <p class="game-availability muted">{{ !game.isAvailable ? 'Temporarily unavailable' : game.screenNumbers.length ? 'Screens ' + game.screenNumbers.join(', ') : 'No installed screens' }}</p>
            <button class="button secondary game-favorite" type="button" [attr.aria-label]="'Favorite ' + game.title" [attr.aria-pressed]="game.isFavorite" [disabled]="!!saving()" (click)="favorite(game)">{{ game.isFavorite ? 'Favorited' : 'Favorite' }}</button>
          </article>
        } @empty { @if (!error()) { <p class="muted catalog-empty" role="status">{{ games().length ? 'No games match these filters.' : 'The game library is empty.' }}</p> } }
      </div>
    }
  `,
})
export class GameLibraryComponent implements OnInit {
  protected readonly api = inject(GameService);
  protected readonly detailId = inject(ActivatedRoute).snapshot.paramMap.get('gameId');
  protected readonly game = signal<Game | null>(null);
  protected readonly games = signal<Game[]>([]);
  protected readonly filters = signal<GameFilters | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly genre = signal(0);
  protected readonly platform = signal(0);
  protected readonly players = signal<number | null>(null);
  protected readonly favoritesOnly = signal(false);
  protected readonly genreOptions = computed<BookingOption[]>(() => [
    { value: 0, label: 'All genres' },
    ...(this.filters()?.genres ?? []).map(({ id, name }) => ({ value: id, label: name })),
  ]);
  protected readonly platformOptions = computed<BookingOption[]>(() => [
    { value: 0, label: 'All platforms' },
    ...(this.filters()?.platforms ?? []).map(({ id, name }) => ({ value: id, label: name })),
  ]);
  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLocaleLowerCase();
    return this.games().filter(game => game.title.toLocaleLowerCase().includes(term) &&
      (!this.genre() || game.genreId === this.genre()) && (!this.platform() || game.platformId === this.platform()) &&
      game.maxPlayers >= (this.players() ?? 1) && (!this.favoritesOnly() || game.isFavorite));
  });

  async ngOnInit(): Promise<void> {
    try {
      if (this.detailId) this.game.set(await firstValueFrom(this.api.detail(this.detailId)));
      else {
        const [games, filters] = await Promise.all([firstValueFrom(this.api.list()), firstValueFrom(this.api.filters())]);
        this.games.set(games);
        this.filters.set(filters);
      }
    } catch { this.error.set(this.detailId ? 'Game details are unavailable.' : 'Unable to load the game library.'); }
    finally { this.loading.set(false); }
  }

  protected playerLabel(game: Game): string { return game.maxPlayers === 1 ? 'Single player' : `Multiplayer · Up to ${game.maxPlayers} players`; }

  protected clearFilters(): void {
    this.search.set('');
    this.genre.set(0);
    this.platform.set(0);
    this.players.set(null);
    this.favoritesOnly.set(false);
  }

  protected async favorite(game: Game): Promise<void> {
    if (this.saving()) return;
    this.saving.set(game.id);
    this.error.set('');
    try {
      const updated = { ...game, isFavorite: !game.isFavorite };
      await firstValueFrom(this.api.favorite(game.id, updated.isFavorite));
      if (this.game()?.id === game.id) this.game.set(updated);
      this.games.update(games => games.map(item => item.id === game.id ? updated : item));
    } catch { this.error.set('Unable to update favorites.'); }
    finally { this.saving.set(null); }
  }
}
