import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ScreenAvailability, ScreenService, venueDateTime } from '../../core/screen.service';

@Component({
  selector: 'app-admin-screens',
  imports: [FormsModule],
  template: `
    <section class="card live-screens">
      <h2>Screen occupancy</h2>
      @if (loadError()) { <p class="error" role="status">{{ loadError() }}</p> }
      @if (error()) { <p class="error" role="status">{{ error() }}</p> }
      @if (message()) { <p class="success" role="status">{{ message() }}</p> }
      @if (screens() === null && !loadError()) { <div class="screen-skeleton" role="status">Loading screens…</div> }
      @if (screens()?.length === 0) { <p class="muted">No screens are configured.</p> }
      <div class="grid">
        @for (screen of screens() ?? []; track screen.screenNumber) {
          <article class="card">
            <div class="station-top"><h3>Screen {{ screen.screenNumber }}</h3><span class="screen-status-badge" [attr.data-status]="screen.status">{{ screen.status }}</span></div>
            @if (screen.activeSessionEndsAt; as end) { <p class="muted">Session ends {{ format(end) }}</p> }
            @if (screen.nextAvailableAt; as next) { <p class="muted">Next slot {{ format(next) }}</p> }
            @for (window of screen.maintenance; track window.id) {
              <div class="maintenance-window"><span>{{ format(window.startsAt) }} to {{ format(window.endsAt) }}</span>
                <button class="button secondary" type="button" [disabled]="saving()" (click)="remove(screen.screenNumber, window.id)">Remove maintenance</button>
              </div>
            }
            <button class="button secondary" type="button" [attr.aria-expanded]="editing() === screen.screenNumber" (click)="edit(screen.screenNumber)">Schedule maintenance</button>
            @if (editing() === screen.screenNumber) {
              <form class="maintenance-form" (ngSubmit)="schedule(screen.screenNumber)">
                <label>Starts in venue time (IST), optional<input type="datetime-local" name="startsAt" [(ngModel)]="startsAt" /></label>
                <label>Ends in venue time (IST)<input type="datetime-local" name="endsAt" [(ngModel)]="endsAt" required /></label>
                <button class="button" type="submit" [disabled]="saving() || !endsAt">Save maintenance</button>
              </form>
            }
          </article>
        }
      </div>
    </section>
  `,
})
export class AdminScreensComponent implements OnInit, OnDestroy {
  private readonly api = inject(ScreenService);
  private timer?: number;
  private request = 0;
  protected readonly screens = signal<ScreenAvailability[] | null>(null);
  protected readonly error = signal('');
  protected readonly loadError = signal('');
  protected readonly message = signal('');
  protected readonly editing = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected startsAt = '';
  protected endsAt = '';

  ngOnInit(): void {
    void this.refresh();
    this.timer = window.setInterval(() => { if (!document.hidden) void this.refresh(); }, 10000);
  }

  ngOnDestroy(): void {
    window.clearInterval(this.timer);
    this.request++;
  }

  protected format(value: string): string {
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(venueDateTime(value));
  }

  protected edit(number: number): void {
    this.editing.set(this.editing() === number ? null : number);
    this.startsAt = '';
    this.endsAt = '';
  }

  protected async schedule(number: number): Promise<void> {
    if (!this.endsAt || this.saving()) return;
    await this.save(firstValueFrom(this.api.schedule(number, this.startsAt, this.endsAt)), 'Maintenance scheduled.');
  }

  protected async remove(number: number, id: string): Promise<void> {
    if (this.saving()) return;
    await this.save(firstValueFrom(this.api.remove(number, id)), 'Maintenance removed.');
  }

  private async refresh(): Promise<void> {
    const request = ++this.request;
    try {
      const screens = await firstValueFrom(this.api.availability());
      if (request !== this.request) return;
      this.screens.set(screens);
      this.loadError.set('');
    } catch {
      if (request !== this.request) return;
      this.screens.set(null);
      this.loadError.set('Screen occupancy could not be loaded. Retrying automatically.');
    }
  }

  private async save(operation: Promise<void>, message: string): Promise<void> {
    this.saving.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await operation;
      this.editing.set(null);
      this.message.set(message);
      await this.refresh();
    } catch (error) {
      this.error.set(error instanceof HttpErrorResponse && typeof error.error === 'string' ? error.error : 'Unable to update maintenance.');
    } finally {
      this.saving.set(false);
    }
  }
}
