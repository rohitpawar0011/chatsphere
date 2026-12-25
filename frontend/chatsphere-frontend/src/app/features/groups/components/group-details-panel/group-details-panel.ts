import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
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
  LucideCheck,
  LucideCrown,
  LucideLogOut,
  LucidePencil,
  LucideSearch,
  LucideShield,
  LucideUserMinus,
  LucideUserPlus,
  LucideX
} from '@lucide/angular';

import { UserSummary } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { ChatService } from '../../../chat/services/chat';
import { GroupDetails, GroupMember, GroupRole } from '../../models/group.models';
import { GroupService } from '../../services/group.service';

@Component({
  selector: 'app-group-details-panel',
  standalone: true,
  imports: [
    Avatar,
    LucideCheck,
    LucideCrown,
    LucideLogOut,
    LucidePencil,
    LucideSearch,
    LucideShield,
    LucideUserMinus,
    LucideUserPlus,
    LucideX
  ],
  templateUrl: './group-details-panel.html',
  styleUrl: './group-details-panel.css'
})
export class GroupDetailsPanel {

  private readonly groupService = inject(GroupService);
  private readonly chatService = inject(ChatService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly groupId = input.required<string>();
  readonly closed = output<void>();
  readonly left = output<string>();

  protected readonly details = signal<GroupDetails | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly error = signal('');
  protected readonly actionError = signal('');
  protected readonly busyUserId = signal<number | null>(null);

  // Rename state
  protected readonly isEditingName = signal(false);
  protected readonly editedName = signal('');
  protected readonly isSavingName = signal(false);

  // Add members state
  protected readonly isAddMembersOpen = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly searchResults = signal<UserSummary[]>([]);
  protected readonly isSearching = signal(false);
  protected readonly hasSearched = signal(false);
  protected readonly isAddingMember = signal(false);

  // Leave confirmation state
  protected readonly isConfirmingLeave = signal(false);
  protected readonly isLeaving = signal(false);

  protected readonly currentUserId = computed(
    () => this.authService.currentUser()?.id ?? null
  );

  protected readonly isCurrentUserAdmin = computed(() => {
    const userId = this.currentUserId();
    const details = this.details();
    if (userId == null || !details) {
      return false;
    }
    return details.members.some(
      member => member.userId === userId && member.role === 'ADMIN'
    );
  });

  protected readonly adminCount = computed(() =>
    this.details()?.members.filter(member => member.role === 'ADMIN').length ?? 0
  );

  protected readonly filteredSearchResults = computed(() => {
    const existingIds = new Set(
      this.details()?.members.map(member => member.userId) ?? []
    );
    return this.searchResults().filter(user => !existingIds.has(user.id));
  });

  private readonly searchInput$ = new Subject<string>();

  constructor() {
    effect((onCleanup) => {
      const id = this.groupId();
      if (!id) {
        return;
      }

      this.resetTransientState();
      this.isLoading.set(true);
      this.error.set('');

      const sub = this.groupService.getGroupDetails(id).subscribe({
        next: (group) => {
          this.details.set(group);
          this.isLoading.set(false);
          this.chatService.addOrUpdateGroupConversation(group);
        },
        error: (err) => {
          this.isLoading.set(false);
          this.error.set(
            err.error?.message || 'Unable to load group details.'
          );
        }
      });

      onCleanup(() => sub.unsubscribe());
    });

    this.searchInput$
      .pipe(
        map(value => value.trim()),
        debounceTime(300),
        distinctUntilChanged(),
        tap(query => {
          this.actionError.set('');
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
              this.actionError.set('Unable to search users. Please try again.');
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

  startEditName(): void {
    const currentName = this.details()?.name ?? '';
    this.editedName.set(currentName);
    this.actionError.set('');
    this.isEditingName.set(true);
  }

  cancelEditName(): void {
    this.isEditingName.set(false);
    this.editedName.set('');
  }

  saveName(event: Event): void {
    event.preventDefault();
    const details = this.details();
    if (!details || this.isSavingName()) {
      return;
    }

    const trimmed = this.editedName().trim();
    if (!trimmed) {
      this.actionError.set('Group name cannot be empty.');
      return;
    }
    if (trimmed.length > 100) {
      this.actionError.set('Group name cannot exceed 100 characters.');
      return;
    }

    this.isSavingName.set(true);
    this.actionError.set('');

    this.groupService.updateGroup(details.id, { name: trimmed }).subscribe({
      next: (updated) => {
        this.isSavingName.set(false);
        this.isEditingName.set(false);
        this.details.set(updated);
        this.chatService.addOrUpdateGroupConversation(updated);
      },
      error: (err) => {
        this.isSavingName.set(false);
        this.actionError.set(
          err.error?.message || 'Failed to rename group.'
        );
      }
    });
  }

  toggleAddMembers(): void {
    const next = !this.isAddMembersOpen();
    this.isAddMembersOpen.set(next);
    this.actionError.set('');
    if (!next) {
      this.searchQuery.set('');
      this.searchResults.set([]);
      this.hasSearched.set(false);
      this.searchInput$.next('');
    }
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.searchInput$.next(value);
  }

  addMember(user: UserSummary): void {
    const details = this.details();
    if (!details || this.isAddingMember()) {
      return;
    }

    this.isAddingMember.set(true);
    this.actionError.set('');

    this.groupService.addMembers(details.id, [user.id]).subscribe({
      next: (updated) => {
        this.isAddingMember.set(false);
        this.details.set(updated);
        this.chatService.addOrUpdateGroupConversation(updated);
        this.searchResults.update(list =>
          list.filter(item => item.id !== user.id)
        );
      },
      error: (err) => {
        this.isAddingMember.set(false);
        this.actionError.set(
          err.error?.message || 'Failed to add member.'
        );
      }
    });
  }

  toggleMemberRole(member: GroupMember): void {
    const details = this.details();
    if (!details || this.busyUserId() !== null) {
      return;
    }

    const nextRole: GroupRole = member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN';
    this.busyUserId.set(member.userId);
    this.actionError.set('');

    this.groupService
      .updateMemberRole(details.id, member.userId, nextRole)
      .subscribe({
        next: (updated) => {
          this.busyUserId.set(null);
          this.details.set(updated);
          this.chatService.addOrUpdateGroupConversation(updated);
        },
        error: (err) => {
          this.busyUserId.set(null);
          this.actionError.set(
            err.error?.message || 'Failed to update member role.'
          );
        }
      });
  }

  removeMember(member: GroupMember): void {
    const details = this.details();
    if (!details || this.busyUserId() !== null) {
      return;
    }

    this.busyUserId.set(member.userId);
    this.actionError.set('');

    this.groupService.removeMember(details.id, member.userId).subscribe({
      next: () => {
        this.busyUserId.set(null);
        const remaining = details.members.filter(
          item => item.userId !== member.userId
        );
        const updated: GroupDetails = {
          ...details,
          members: remaining,
          memberCount: remaining.length
        };
        this.details.set(updated);
        this.chatService.addOrUpdateGroupConversation(updated);
      },
      error: (err) => {
        this.busyUserId.set(null);
        this.actionError.set(
          err.error?.message || 'Failed to remove member.'
        );
      }
    });
  }

  requestLeave(): void {
    this.isConfirmingLeave.set(true);
    this.actionError.set('');
  }

  cancelLeave(): void {
    this.isConfirmingLeave.set(false);
  }

  confirmLeave(): void {
    const details = this.details();
    const userId = this.currentUserId();
    if (!details || userId == null || this.isLeaving()) {
      return;
    }

    this.isLeaving.set(true);
    this.actionError.set('');

    this.groupService.removeMember(details.id, userId).subscribe({
      next: () => {
        this.isLeaving.set(false);
        this.isConfirmingLeave.set(false);
        const id = String(details.id);
        this.chatService.removeConversation(id);
        this.left.emit(id);
        this.closed.emit();
      },
      error: (err) => {
        this.isLeaving.set(false);
        this.actionError.set(
          err.error?.message || 'Failed to leave group.'
        );
      }
    });
  }

  canModifyMember(member: GroupMember): boolean {
    return this.isCurrentUserAdmin() && member.userId !== this.currentUserId();
  }

  private resetTransientState(): void {
    this.details.set(null);
    this.actionError.set('');
    this.isEditingName.set(false);
    this.editedName.set('');
    this.isAddMembersOpen.set(false);
    this.searchQuery.set('');
    this.searchResults.set([]);
    this.hasSearched.set(false);
    this.isConfirmingLeave.set(false);
    this.busyUserId.set(null);
  }
}
