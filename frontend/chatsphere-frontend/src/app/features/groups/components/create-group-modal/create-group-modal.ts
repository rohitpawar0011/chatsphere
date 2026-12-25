import {
  Component,
  DestroyRef,
  inject,
  output,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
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
  LucideCheck,
  LucideSearch,
  LucideX
} from '@lucide/angular';

import { UserSummary } from '../../../../core/models/user.model';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { ChatService } from '../../../chat/services/chat';
import { GroupDetails } from '../../models/group.models';
import { GroupService } from '../../services/group.service';

@Component({
  selector: 'app-create-group-modal',
  standalone: true,
  imports: [
    Avatar,
    LucideCheck,
    LucideSearch,
    LucideX
  ],
  templateUrl: './create-group-modal.html',
  styleUrl: './create-group-modal.css'
})
export class CreateGroupModal {

  private readonly groupService = inject(GroupService);
  private readonly chatService = inject(ChatService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly closed = output<void>();
  readonly created = output<GroupDetails>();

  protected readonly groupName = signal('');
  protected readonly searchQuery = signal('');
  protected readonly searchResults = signal<UserSummary[]>([]);
  protected readonly selectedUsers = signal<UserSummary[]>([]);
  protected readonly isSearching = signal(false);
  protected readonly hasSearched = signal(false);
  protected readonly searchError = signal('');
  protected readonly formError = signal('');
  protected readonly isSubmitting = signal(false);

  private readonly searchInput$ = new Subject<string>();

  constructor() {
    this.searchInput$
      .pipe(
        map(value => value.trim()),
        debounceTime(300),
        distinctUntilChanged(),
        tap(query => {
          this.searchError.set('');
          if (!query) {
            this.searchResults.set([]);
            this.isSearching.set(false);
            this.hasSearched.set(false);
            return;
          }
          this.isSearching.set(true);
        }),
        switchMap(query => {
          if (!query) {
            return of<UserSummary[] | null>(null);
          }

          return this.chatService.searchUsers(query).pipe(
            catchError(() => {
              this.searchError.set('Unable to search users. Please try again.');
              return of<UserSummary[] | null>(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(results => {
        this.isSearching.set(false);
        if (results === null) {
          this.searchResults.set([]);
          this.hasSearched.set(false);
          return;
        }
        this.searchResults.set(results);
        this.hasSearched.set(true);
      });
  }

  onNameChange(value: string): void {
    this.groupName.set(value);
    if (this.formError()) {
      this.formError.set('');
    }
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.searchInput$.next(value);
  }

  isSelected(userId: number): boolean {
    return this.selectedUsers().some(user => user.id === userId);
  }

  toggleUser(user: UserSummary): void {
    if (this.isSelected(user.id)) {
      this.removeUser(user.id);
      return;
    }

    this.selectedUsers.update(users => [...users, user]);
    if (this.formError()) {
      this.formError.set('');
    }
  }

  removeUser(userId: number): void {
    this.selectedUsers.update(users =>
      users.filter(user => user.id !== userId)
    );
  }

  close(): void {
    if (!this.isSubmitting()) {
      this.closed.emit();
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }

  submit(event: Event): void {
    event.preventDefault();

    const trimmedName = this.groupName().trim();
    if (!trimmedName) {
      this.formError.set('Group name is required.');
      return;
    }
    if (trimmedName.length > 100) {
      this.formError.set('Group name cannot exceed 100 characters.');
      return;
    }
    if (this.selectedUsers().length === 0) {
      this.formError.set('Select at least one member to create a group.');
      return;
    }

    if (this.isSubmitting()) {
      return;
    }

    this.isSubmitting.set(true);
    this.formError.set('');

    this.groupService.createGroup({
      name: trimmedName,
      memberIds: this.selectedUsers().map(user => user.id)
    }).subscribe({
      next: (group) => {
        this.isSubmitting.set(false);
        this.chatService.addOrUpdateGroupConversation(group, true);
        this.created.emit(group);
        this.closed.emit();
        this.router.navigate(['/chat']);
      },
      error: (error) => {
        this.isSubmitting.set(false);
        this.formError.set(
          error.error?.message || 'Unable to create group. Please try again.'
        );
      }
    });
  }
}
