import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SettingsService } from './features/settings/services/settings.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('chatsphere-frontend');
  // Instantiate SettingsService eagerly so saved theme applies on startup.
  protected readonly settingsService = inject(SettingsService);
}
