import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideMessageCircle,
  LucideUsers,
  LucideUserRound,
  LucideSettings
} from '@lucide/angular';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../core/services/auth';
import { Avatar } from '../../shared/components/avatar/avatar';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideMessageCircle,
    LucideUsers,
    LucideUserRound,
    LucideSettings,
    MatTooltipModule,
    Avatar
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class Sidebar {
  protected readonly authService = inject(AuthService);
}