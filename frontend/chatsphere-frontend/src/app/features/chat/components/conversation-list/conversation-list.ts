import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  switchMap,
  tap
} from 'rxjs';
import {
  LucideMessageSquarePlus,
  LucideSearch,
  LucideX
} from '@lucide/angular';

import { UserSummary } from '../../../../core/models/user.model';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { RelativeTimePipe } from '../../../../shared/pipes/relative-time-pipe';
import { ChatService } from '../../services/chat';

@Component({
  selector: 'app-conversation-list',
  standalone: true,
  imports: [
    RelativeTimePipe,
    Avatar,
    LucideMessageSquarePlus,
    LucideSearch,
    LucideX
  ],
  templateUrl: './conversation-list.html',
  styleUrl: './conversation-list.css'
})
export class ConversationList {

  protected readonly chatService = inject(ChatService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isNewChatOpen = signal(false);
  protected readonly userQuery = signal('');
  protected readonly userResults = signal<UserSummary[]>([]);
  protected readonly isSearchingUsers = signal(false);
  protected readonly hasSearched = signal(false);
  protected readonly userSearchError = signal('');
  protected readonly startingUserId = signal<number | null>(null);

  private readonly userSearchInput$ = new Subject<string>();

  constructor() {
    this.userSearchInput$
      .pipe(
        map(value => value.trim()),
        debounceTime(300),
        distinctUntilChanged(),
        tap(query => {
          this.userSearchError.set('');
          if (!query) {
            this.userResults.set([]);
            this.isSearchingUsers.set(false);
            this.hasSearched.set(false);
            return;
          }
          this.isSearchingUsers.set(true);
        }),
        switchMap(query => {
          if (!query) {
            return of<UserSummary[] | null>(null);
          }

          return this.chatService.searchUsers(query).pipe(
            catchError(() => {
              this.userSearchError.set(
                'Unable to search users. Please try again.'
              );
              return of<UserSummary[] | null>(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(results => {
        this.isSearchingUsers.set(false);

        if (results === null) {
          this.userResults.set([]);
          this.hasSearched.set(false);
          return;
        }

        this.userResults.set(results);
        this.hasSearched.set(true);
      });
  }

  toggleNewChat(): void {
    if (this.isNewChatOpen()) {
      this.closeNewChat();
    } else {
      this.isNewChatOpen.set(true);
      this.resetUserSearch();
    }
  }

  closeNewChat(): void {
    this.isNewChatOpen.set(false);
    this.resetUserSearch();
  }

  onUserQueryChange(value: string): void {
    this.userQuery.set(value);
    this.userSearchInput$.next(value);
  }

  handleUserSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeNewChat();
    }
  }

  startChat(user: UserSummary): void {
    if (this.startingUserId() !== null) {
      return;
    }

    this.startingUserId.set(user.id);
    this.userSearchError.set('');

    this.chatService.startPrivateConversation(user.id).subscribe({
      next: () => {
        this.startingUserId.set(null);
        this.closeNewChat();
      },
      error: (error) => {
        this.startingUserId.set(null);
        this.userSearchError.set(
          error.error?.message || 'Unable to start conversation. Please try again.'
        );
      }
    });
  }

  selectConversation(id: string): void {
    this.chatService.selectConversation(id);
  }

  updateSearchTerm(value: string): void {
    this.chatService.searchTerm.set(value);
  }

  private resetUserSearch(): void {
    this.userQuery.set('');
    this.userResults.set([]);
    this.isSearchingUsers.set(false);
    this.hasSearched.set(false);
    this.userSearchError.set('');
    this.startingUserId.set(null);
    this.userSearchInput$.next('');
  }
}
