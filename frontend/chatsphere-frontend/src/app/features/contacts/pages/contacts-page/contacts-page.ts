import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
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
  LucideUserPlus,
  LucideX
} from '@lucide/angular';

import { UserSummary } from '../../../../core/models/user.model';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import {
  ConfirmationDialog,
  ConfirmationDialogData
} from '../../../../shared/components/confirmation-dialog/confirmation-dialog';
import { ChatService } from '../../../chat/services/chat';
import { ContactList } from '../../components/contact-list/contact-list';
import { Contact } from '../../models/contact.models';
import { ContactService } from '../../services/contact.service';

@Component({
  selector: 'app-contacts-page',
  standalone: true,
  imports: [
    RouterLink,
    Avatar,
    ContactList,
    LucideCheck,
    LucideSearch,
    LucideUserPlus,
    LucideX
  ],
  templateUrl: './contacts-page.html',
  styleUrl: './contacts-page.css'
})
export class ContactsPage implements OnInit {

  private readonly contactService = inject(ContactService);
  private readonly chatService = inject(ChatService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly contacts = signal<Contact[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal('');
  protected readonly actionError = signal('');

  protected readonly messagingUserId = signal<number | null>(null);
  protected readonly removingUserId = signal<number | null>(null);
  protected readonly addingUserId = signal<number | null>(null);

  // User search state
  protected readonly searchQuery = signal('');
  protected readonly nicknameInput = signal('');
  protected readonly searchResults = signal<UserSummary[]>([]);
  protected readonly isSearching = signal(false);
  protected readonly hasSearched = signal(false);
  protected readonly searchError = signal('');

  protected readonly contactUserIds = computed(
    () => new Set(this.contacts().map(contact => contact.contactUserId))
  );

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

  ngOnInit(): void {
    this.loadContacts();
  }

  loadContacts(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.contactService.getContacts().subscribe({
      next: (contacts) => {
        this.contacts.set(contacts);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.loadError.set(
          err.error?.message || 'Unable to load contacts. Please try again.'
        );
      }
    });
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.searchInput$.next(value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.nicknameInput.set('');
    this.searchResults.set([]);
    this.isSearching.set(false);
    this.hasSearched.set(false);
    this.searchError.set('');
    this.searchInput$.next('');
  }

  isAlreadyContact(userId: number): boolean {
    return this.contactUserIds().has(userId);
  }

  addContact(user: UserSummary): void {
    if (this.addingUserId() !== null || this.isAlreadyContact(user.id)) {
      return;
    }

    this.addingUserId.set(user.id);
    this.actionError.set('');
    this.searchError.set('');

    const nickname = this.nicknameInput().trim() || undefined;

    this.contactService.addContact({
      contactUserId: user.id,
      nickname
    }).subscribe({
      next: (created) => {
        this.addingUserId.set(null);
        this.contacts.update(list => this.sortContacts([...list, created]));
        this.nicknameInput.set('');
      },
      error: (err) => {
        this.addingUserId.set(null);
        this.searchError.set(
          err.error?.message || 'Unable to add contact. Please try again.'
        );
      }
    });
  }

  messageContact(contact: Contact): void {
    if (this.messagingUserId() !== null) {
      return;
    }

    this.messagingUserId.set(contact.contactUserId);
    this.actionError.set('');

    this.chatService.startPrivateConversation(contact.contactUserId).subscribe({
      next: () => {
        this.messagingUserId.set(null);
        this.router.navigate(['/chat']);
      },
      error: (err) => {
        this.messagingUserId.set(null);
        this.actionError.set(
          err.error?.message || 'Unable to start conversation. Please try again.'
        );
      }
    });
  }

  confirmRemoveContact(contact: Contact): void {
    if (this.removingUserId() !== null) {
      return;
    }

    const data: ConfirmationDialogData = {
      title: 'Remove Contact',
      message: `Remove ${contact.displayName} (@${contact.username}) from your contacts?`,
      confirmText: 'Remove',
      cancelText: 'Cancel'
    };

    const dialogRef = this.dialog.open(ConfirmationDialog, { data });
    dialogRef.afterClosed().subscribe(confirmed => {
      if (confirmed) {
        this.removeContact(contact);
      }
    });
  }

  private removeContact(contact: Contact): void {
    this.removingUserId.set(contact.contactUserId);
    this.actionError.set('');

    this.contactService.removeContact(contact.contactUserId).subscribe({
      next: () => {
        this.removingUserId.set(null);
        this.contacts.update(list =>
          list.filter(item => item.contactUserId !== contact.contactUserId)
        );
      },
      error: (err) => {
        this.removingUserId.set(null);
        this.actionError.set(
          err.error?.message || 'Unable to remove contact. Please try again.'
        );
      }
    });
  }

  private sortContacts(list: Contact[]): Contact[] {
    return [...list].sort((a, b) => {
      const aLabel = (a.nickname || a.displayName).toLowerCase();
      const bLabel = (b.nickname || b.displayName).toLowerCase();
      return aLabel.localeCompare(bLabel) || a.username.localeCompare(b.username);
    });
  }
}
