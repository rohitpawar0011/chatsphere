import { Component, computed, input } from '@angular/core';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [],
  templateUrl: './avatar.html',
  styleUrl: './avatar.css',
})
export class Avatar {
  readonly name = input('');
  readonly imageUrl = input<string | null | undefined>(null);
  readonly sizeClass = input('w-9 h-9 text-sm');
  readonly online = input<boolean | null>(null);

  private readonly backendOrigin = environment.apiUrl.replace(/\/api\/?$/, '');

  protected readonly resolvedImageUrl = computed(() => {
    const raw = this.imageUrl()?.trim();
    if (!raw) {
      return null;
    }
    if (raw.startsWith('/uploads/')) {
      return `${this.backendOrigin}${raw}`;
    }
    return raw;
  });

  protected readonly initials = computed(() => {
    const trimmed = this.name().trim();
    if (!trimmed) {
      return '?';
    }
    return trimmed
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('');
  });
}
