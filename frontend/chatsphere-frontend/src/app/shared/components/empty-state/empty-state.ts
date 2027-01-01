import { Component, input, output } from '@angular/core';
import { LucideInfo } from '@lucide/angular';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [LucideInfo],
  templateUrl: './empty-state.html',
  styleUrl: './empty-state.css',
})
export class EmptyState {
  readonly title = input('Nothing here yet');
  readonly message = input('');
  readonly actionLabel = input('');
  readonly showDefaultIcon = input(true);

  readonly action = output<void>();
}
