import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Game, GameFilter, GameFilterKind, GameFilters, GameInput, GameService } from '../../core/game.service';
import { ScreenAvailability, ScreenService } from '../../core/screen.service';

@Component({
  selector: 'app-admin-games', imports: [FormsModule, RouterLink],
  template: `
    <div class="feature-heading"><h1>Manage games</h1><a class="button secondary" routerLink="/admin">Admin portal</a></div>
    @if (error()) { <p class="error" role="status">{{ error() }}</p> }
    @if (message()) { <p class="success" role="status">{{ message() }}</p> }
    @if (loading()) { <div class="screen-skeleton" role="status">Loading the game catalog…</div> }
    @if (filters(); as choices) {
      <div class="grid">
        @for (group of groups; track group.kind) {
          <section class="card"><h2>{{ group.label }}</h2>
            @for (item of choices[group.kind]; track item.id) {
              <div class="booking-row"><span>{{ item.name }}</span><div class="booking-actions">
                <button class="button secondary" type="button" (click)="editFilter(group.kind, item)" [disabled]="busy()">Edit</button>
                <button class="button danger" type="button" (click)="removeFilter(group.kind, item)" [disabled]="busy()">Remove</button>
              </div></div>
            } @empty { <p class="muted">No values configured.</p> }
            <form class="feature-form" (ngSubmit)="saveFilter(group.kind)">
              <label>{{ group.singular }} name<input name="filterName" [(ngModel)]="filterName[group.kind]" maxlength="80" required /></label>
              <button class="button secondary" type="submit" [disabled]="busy() || !filterName[group.kind].trim()">{{ filterId[group.kind] === undefined ? 'Add' : 'Save' }}</button>
              @if (filterId[group.kind] !== undefined) { <button class="button secondary" type="button" (click)="editFilter(group.kind)">Cancel edit</button> }
            </form>
          </section>
        }
      </div>
      <section class="card feature-section"><h2>{{ editingId() ? 'Edit game' : 'Add game' }}</h2>
        @if (!choices.genres.length || !choices.platforms.length) { <p class="muted">Add a genre and platform before saving a game.</p> }
        <form #gameForm="ngForm" (ngSubmit)="saveGame()">
          <div class="feature-form">
            <label>Title<input name="title" [(ngModel)]="draft.title" maxlength="150" required /></label>
            <label>Genre<select name="genre" [(ngModel)]="draft.genreId"><option [ngValue]="0" disabled>Select genre</option>@for (item of choices.genres; track item.id) { <option [ngValue]="item.id">{{ item.name }}</option> }</select></label>
            <label>Platform<select name="platform" [(ngModel)]="draft.platformId"><option [ngValue]="0" disabled>Select platform</option>@for (item of choices.platforms; track item.id) { <option [ngValue]="item.id">{{ item.name }}</option> }</select></label>
            <label>Maximum players<input type="number" name="players" [(ngModel)]="draft.maxPlayers" min="1" max="64" required /></label>
            <label class="check"><input type="checkbox" name="available" [(ngModel)]="draft.isAvailable" /> Available for booking</label>
          </div>
          <label>Description<textarea rows="4" name="description" [(ngModel)]="draft.description" maxlength="4000"></textarea></label>
          <fieldset class="screen-assignment"><legend>Installed screens</legend>
            @for (screen of screens(); track screen.screenNumber) {
              <label class="check"><input type="checkbox" [checked]="draft.screenNumbers.includes(screen.screenNumber)" (change)="assign(screen.screenNumber, $event)" /> Screen {{ screen.screenNumber }}</label>
            } @empty { <p class="muted">No screens configured.</p> }
          </fieldset>
          <label>Cover image (PNG, JPEG, or WebP, up to 2 MB)<input #cover type="file" accept="image/png,image/jpeg,image/webp" (change)="file = cover.files?.item(0) ?? null" /></label>
          <div class="game-actions"><button class="button" type="submit" [disabled]="busy() || gameForm.invalid || !draft.genreId || !draft.platformId">Save game</button>
            @if (editingId()) { <button class="button secondary" type="button" (click)="editGame()">Cancel edit</button> }
          </div>
        </form>
      </section>
      <section class="card feature-section"><h2>Catalog</h2>
        @for (game of games(); track game.id) {
          <div class="booking-row"><div><strong>{{ game.title }}</strong><span class="muted">{{ game.genre }} · {{ game.platform }} · {{ game.isAvailable ? 'Available' : 'Unavailable' }}</span></div>
            <div class="booking-actions"><button class="button secondary" type="button" [disabled]="busy()" (click)="editGame(game)">Edit game</button>
              <button class="button danger" type="button" [disabled]="busy()" (click)="archive(game)">Remove game</button></div>
          </div>
        } @empty { <p class="muted">No games have been added.</p> }
      </section>
    }
  `,
})
export class AdminGamesComponent implements OnInit {
  private readonly api = inject(GameService);
  private readonly screenApi = inject(ScreenService);
  protected readonly groups: { kind: GameFilterKind; label: string; singular: string }[] = [
    { kind: 'genres', label: 'Genres and categories', singular: 'Genre' }, { kind: 'platforms', label: 'Platforms', singular: 'Platform' },
  ];
  protected readonly filters = signal<GameFilters | null>(null);
  protected readonly games = signal<Game[]>([]);
  protected readonly screens = signal<ScreenAvailability[]>([]);
  protected readonly editingId = signal<string | undefined>(undefined);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly filterName = { genres: '', platforms: '' };
  protected readonly filterId: Partial<Record<GameFilterKind, number>> = {};
  protected draft = this.blankGame();
  protected file: File | null = null;

  async ngOnInit(): Promise<void> {
    try {
      const [filters, games, screens] = await Promise.all([firstValueFrom(this.api.filters()), firstValueFrom(this.api.list()), firstValueFrom(this.screenApi.availability())]);
      this.filters.set(filters);
      this.games.set(games);
      this.screens.set(screens);
    } catch { this.error.set('Unable to load catalog administration.'); }
    finally { this.loading.set(false); }
  }

  protected editFilter(kind: GameFilterKind, item?: GameFilter): void {
    this.filterName[kind] = item?.name ?? '';
    this.filterId[kind] = item?.id;
  }

  protected saveFilter(kind: GameFilterKind): Promise<void> {
    return this.save(async () => {
      await firstValueFrom(this.api.saveFilter(kind, this.filterName[kind], this.filterId[kind]));
      this.editFilter(kind);
      await this.refreshCatalog();
    }, 'Catalog filter saved.');
  }

  protected removeFilter(kind: GameFilterKind, item: GameFilter): Promise<void> {
    return this.save(async () => {
      await firstValueFrom(this.api.deleteFilter(kind, item.id));
      if (this.filterId[kind] === item.id) this.editFilter(kind);
      await this.refreshCatalog();
    }, 'Catalog filter removed.');
  }

  protected editGame(game?: Game): void {
    this.editingId.set(game?.id);
    this.draft = game ? { ...game, screenNumbers: [...game.screenNumbers] } : this.blankGame();
    this.file = null;
  }

  protected assign(number: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.draft.screenNumbers = checked ? [...this.draft.screenNumbers, number] : this.draft.screenNumbers.filter(item => item !== number);
  }

  protected saveGame(): Promise<void> {
    return this.save(async () => {
      const file = this.file;
      if (file && (file.size > 2_097_152 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)))
        throw new Error('Choose a PNG, JPEG, or WebP cover up to 2 MB.');
      const game = await firstValueFrom(this.api.save(this.draft, this.editingId()));
      this.editingId.set(game.id);
      if (file) await firstValueFrom(this.api.upload(game.id, file));
      this.editGame();
      await this.refreshCatalog();
    }, 'Game saved.');
  }

  protected async archive(game: Game): Promise<void> {
    if (!window.confirm(`Remove ${game.title} from the catalog?`)) return;
    await this.save(async () => {
      await firstValueFrom(this.api.archive(game.id));
      if (this.editingId() === game.id) this.editGame();
      await this.refreshCatalog();
    }, 'Game removed from the catalog.');
  }

  private async refreshCatalog(): Promise<void> {
    const [games, filters] = await Promise.all([firstValueFrom(this.api.list()), firstValueFrom(this.api.filters())]);
    this.games.set(games);
    this.filters.set(filters);
  }

  private async save(operation: () => Promise<void>, confirmation: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    this.error.set('');
    try { await operation(); this.message.set(confirmation); }
    catch (error) {
      this.error.set(error instanceof HttpErrorResponse ? (typeof error.error === 'string' ? error.error : 'Unable to save catalog changes.') : (error instanceof Error ? error.message : 'Unable to save catalog changes.'));
    } finally { this.busy.set(false); }
  }

  private blankGame(): GameInput {
    return { title: '', description: '', genreId: 0, platformId: 0, maxPlayers: 1, isAvailable: true, screenNumbers: [] };
  }
}
