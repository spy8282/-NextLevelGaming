import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, forwardRef, inject, input, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

type BookingValue = string | number;

export interface BookingOption {
  value: BookingValue;
  label: string;
  detail?: string;
}

@Component({
  selector: 'app-booking-dropdown',
  imports: [NgTemplateOutlet],
  templateUrl: './booking-dropdown.component.html',
  styleUrl: './booking-dropdown.component.scss',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => BookingDropdownComponent),
    multi: true,
  }],
  host: {
    '(document:pointerdown)': 'dismissOutside($event)',
    '(window:resize)': 'positionMenu()',
    '(window:scroll)': 'positionMenu()',
  },
})
export class BookingDropdownComponent implements ControlValueAccessor {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly BookingOption[]>();
  readonly placeholder = input('Select an option');
  readonly controllerIcon = input(false);
  readonly selectionRequired = input(true);

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly document = inject(DOCUMENT);
  private readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');
  private readonly menu = viewChild.required<ElementRef<HTMLElement>>('menu');
  private onChange: (value: BookingValue) => void = () => {};
  protected onTouched: () => void = () => {};

  protected value: BookingValue | null = null;
  protected disabled = false;
  protected expanded = false;
  protected activeIndex = -1;
  protected opensUp = false;
  protected menuHeight = 240;

  protected get selected(): BookingOption | undefined {
    return this.options().find(option => option.value === this.value);
  }

  protected get activeId(): string | null {
    return this.expanded && this.options()[this.activeIndex] ? this.optionId(this.activeIndex) : null;
  }

  writeValue(value: BookingValue | null): void {
    this.value = value;
    this.close();
  }

  registerOnChange(callback: (value: BookingValue) => void): void { this.onChange = callback; }
  registerOnTouched(callback: () => void): void { this.onTouched = callback; }
  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    if (disabled) this.close();
  }

  protected optionId(index: number): string { return `${this.fieldId()}-option-${index}`; }

  protected toggle(): void {
    if (this.expanded) this.close();
    else this.open(0);
  }

  protected blur(): void {
    this.close();
    this.onTouched();
  }

  protected dismissOutside(event: PointerEvent): void {
    if (this.expanded && !event.composedPath().includes(this.host.nativeElement)) this.close();
  }

  protected positionMenu(): void {
    if (!this.expanded) return;
    const rect = this.trigger().nativeElement.getBoundingClientRect();
    const below = this.document.documentElement.clientHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const desired = Math.min(240, this.menu().nativeElement.scrollHeight + 2);
    this.opensUp = below < desired && above > below;
    this.menuHeight = Math.max(0, Math.min(240, this.opensUp ? above : below));
  }

  protected choose(option: BookingOption): void {
    this.value = option.value;
    this.onChange(option.value);
    this.onTouched();
    this.close();
  }

  protected navigate(event: KeyboardEvent): void {
    const last = this.options().length - 1;
    if (last < 0) return;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        if (this.expanded) this.activate(this.activeIndex + step);
        else this.open(step === 1 ? 0 : last);
        break;
      }
      case 'Home':
      case 'End':
        if (!this.expanded) return;
        this.activate(event.key === 'Home' ? 0 : last);
        break;
      case 'Enter':
      case ' ':
        if (this.expanded) this.choose(this.options()[this.activeIndex]);
        else this.open(0);
        break;
      case 'Escape':
        if (!this.expanded) return;
        this.close();
        event.stopPropagation();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  private open(fallbackIndex: number): void {
    if (this.disabled || !this.options().length) return;
    const selectedIndex = this.options().findIndex(option => option.value === this.value);
    this.expanded = true;
    this.positionMenu();
    this.activate(selectedIndex === -1 ? fallbackIndex : selectedIndex);
  }

  private close(): void { this.expanded = false; }

  private activate(index: number): void {
    this.activeIndex = Math.max(0, Math.min(index, this.options().length - 1));
    requestAnimationFrame(() => {
      if (!this.expanded) return;
      const menu = this.menu().nativeElement;
      const option = menu.children.item(this.activeIndex) as HTMLElement | null;
      if (!option) return;
      const bottom = option.offsetTop + option.offsetHeight;
      if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop;
      else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
    });
  }
}
