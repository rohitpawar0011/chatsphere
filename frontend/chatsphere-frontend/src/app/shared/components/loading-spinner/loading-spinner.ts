import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  imports: [],
  templateUrl: './loading-spinner.html',
  styleUrl: './loading-spinner.css',
})
export class LoadingSpinner {
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly label = input('');

  protected readonly spinnerClass = computed(() => {
    switch (this.size()) {
      case 'sm':
        return 'w-4 h-4 border-2';
      case 'lg':
        return 'w-10 h-10 border-4';
      default:
        return 'w-6 h-6 border-[3px]';
    }
  });
}
