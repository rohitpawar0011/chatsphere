
import { Routes } from '@angular/router';
import {
  authGuard,
  guestGuard
} from './core/guards/auth-guard';

export const routes: Routes = [

  // Authentication routes
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login')
        .then(m => m.Login)
  },

  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register/register')
        .then(m => m.Register)
  },

  // Main application layout
  {
    path: '',
    loadComponent: () =>
      import('./layout/main-layout/main-layout')
        .then(m => m.MainLayout),

    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'chat'
      },
      {
        path: 'chat',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/chat/pages/chat-page/chat-page')
            .then(m => m.ChatPage)
      },
      {
        path: 'contacts',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/contacts/pages/contacts-page/contacts-page')
            .then(m => m.ContactsPage)
      },
      {
        path: 'groups',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/groups/pages/groups-page/groups-page')
            .then(m => m.GroupsPage)
      },
      {
        path: 'profile',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/profile/pages/profile-page/profile-page')
            .then(m => m.ProfilePage)
      },
      {
        path: 'settings',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/settings/pages/settings-page/settings-page')
            .then(m => m.SettingsPage)
      }
    ]
  },

  // Unknown routes
  {
    path: '**',
    redirectTo: 'login'
  }

];
