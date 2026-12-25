import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { ChatService } from '../../../chat/services/chat';
import { GroupDetails } from '../../models/group.models';
import { GroupService } from '../../services/group.service';
import { CreateGroupModal } from './create-group-modal';

describe('CreateGroupModal', () => {
  let component: CreateGroupModal;
  let fixture: ComponentFixture<CreateGroupModal>;
  let groupServiceSpy: { createGroup: ReturnType<typeof vi.fn> };
  let chatServiceSpy: {
    searchUsers: ReturnType<typeof vi.fn>;
    addOrUpdateGroupConversation: ReturnType<typeof vi.fn>;
  };
  let router: Router;

  const createdGroup: GroupDetails = {
    id: 42,
    name: 'Weekend Trip',
    type: 'GROUP',
    createdById: 1,
    memberCount: 2,
    members: [
      {
        userId: 1,
        username: 'alice',
        displayName: 'Alice',
        profilePicture: null,
        role: 'ADMIN',
        joinedAt: '2026-01-01T10:00:00'
      },
      {
        userId: 2,
        username: 'bob',
        displayName: 'Bob',
        profilePicture: null,
        role: 'MEMBER',
        joinedAt: '2026-01-01T10:00:00'
      }
    ],
    createdAt: '2026-01-01T10:00:00',
    updatedAt: '2026-01-01T10:00:00'
  };

  beforeEach(async () => {
    groupServiceSpy = {
      createGroup: vi.fn(() => of(createdGroup))
    };

    chatServiceSpy = {
      searchUsers: vi.fn(() =>
        of([{ id: 2, username: 'bob', displayName: 'Bob', profilePicture: null }])
      ),
      addOrUpdateGroupConversation: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [CreateGroupModal],
      providers: [
        provideRouter([]),
        { provide: GroupService, useValue: groupServiceSpy },
        { provide: ChatService, useValue: chatServiceSpy }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(CreateGroupModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should require a group name and at least one member', () => {
    component.submit(new Event('submit'));
    fixture.detectChanges();
    expect(groupServiceSpy.createGroup).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Group name is required.');

    component.onNameChange('Weekend Trip');
    component.submit(new Event('submit'));
    fixture.detectChanges();
    expect(groupServiceSpy.createGroup).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Select at least one member'
    );
  });

  it('should create group, add to ChatService, and navigate to /chat', () => {
    const closedSpy = vi.fn();
    component.closed.subscribe(closedSpy);

    component.onNameChange('Weekend Trip');
    component.toggleUser({
      id: 2,
      username: 'bob',
      displayName: 'Bob',
      profilePicture: null
    });
    component.submit(new Event('submit'));

    expect(groupServiceSpy.createGroup).toHaveBeenCalledWith({
      name: 'Weekend Trip',
      memberIds: [2]
    });
    expect(chatServiceSpy.addOrUpdateGroupConversation).toHaveBeenCalledWith(
      createdGroup,
      true
    );
    expect(closedSpy).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/chat']);
  });
});
