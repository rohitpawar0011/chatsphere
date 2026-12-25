import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AuthService, UserResponse } from '../../../../core/services/auth';
import { ChatService } from '../../../chat/services/chat';
import { GroupDetails } from '../../models/group.models';
import { GroupService } from '../../services/group.service';
import { GroupDetailsPanel } from './group-details-panel';

describe('GroupDetailsPanel', () => {
  let component: GroupDetailsPanel;
  let fixture: ComponentFixture<GroupDetailsPanel>;
  let currentUser: ReturnType<typeof signal<UserResponse | null>>;
  let groupServiceSpy: {
    getGroupDetails: ReturnType<typeof vi.fn>;
    updateGroup: ReturnType<typeof vi.fn>;
    addMembers: ReturnType<typeof vi.fn>;
    removeMember: ReturnType<typeof vi.fn>;
    updateMemberRole: ReturnType<typeof vi.fn>;
  };
  let chatServiceSpy: {
    searchUsers: ReturnType<typeof vi.fn>;
    addOrUpdateGroupConversation: ReturnType<typeof vi.fn>;
    removeConversation: ReturnType<typeof vi.fn>;
  };

  const baseGroup: GroupDetails = {
    id: 100,
    name: 'Core Team',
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
        joinedAt: '2026-01-01T10:05:00'
      }
    ],
    createdAt: '2026-01-01T10:00:00',
    updatedAt: '2026-01-01T10:05:00'
  };

  async function setup(userId: number) {
    currentUser = signal<UserResponse | null>({
      id: userId,
      username: userId === 1 ? 'alice' : 'bob',
      email: userId === 1 ? 'alice@example.com' : 'bob@example.com',
      displayName: userId === 1 ? 'Alice' : 'Bob',
      profilePicture: null
    });

    groupServiceSpy = {
      getGroupDetails: vi.fn(() => of(baseGroup)),
      updateGroup: vi.fn(() => of({ ...baseGroup, name: 'Renamed' })),
      addMembers: vi.fn(() => of(baseGroup)),
      removeMember: vi.fn(() => of(undefined)),
      updateMemberRole: vi.fn(() =>
        of({
          ...baseGroup,
          members: [
            baseGroup.members[0],
            { ...baseGroup.members[1], role: 'ADMIN' as const }
          ]
        })
      )
    };

    chatServiceSpy = {
      searchUsers: vi.fn(() => of([])),
      addOrUpdateGroupConversation: vi.fn(),
      removeConversation: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [GroupDetailsPanel],
      providers: [
        { provide: GroupService, useValue: groupServiceSpy },
        { provide: ChatService, useValue: chatServiceSpy },
        { provide: AuthService, useValue: { currentUser: currentUser.asReadonly() } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(GroupDetailsPanel);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('groupId', '100');
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('should show admin controls for admins and support role toggle / rename / leave', async () => {
    await setup(1);

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Core Team');
    expect(text).toContain('Admin');
    expect(text).toContain('Add members');
    expect(fixture.nativeElement.querySelector('button[aria-label="Rename group"]')).toBeTruthy();

    component.startEditName();
    component['editedName'].set('Renamed');
    component.saveName(new Event('submit'));
    expect(groupServiceSpy.updateGroup).toHaveBeenCalledWith(100, { name: 'Renamed' });

    component.toggleMemberRole(baseGroup.members[1]);
    expect(groupServiceSpy.updateMemberRole).toHaveBeenCalledWith(100, 2, 'ADMIN');

    component.requestLeave();
    component.confirmLeave();
    expect(groupServiceSpy.removeMember).toHaveBeenCalledWith(100, 1);
    expect(chatServiceSpy.removeConversation).toHaveBeenCalledWith('100');
  });

  it('should hide admin controls for regular members', async () => {
    await setup(2);

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Core Team');
    expect(text).not.toContain('Add members');
    expect(fixture.nativeElement.querySelector('button[aria-label="Rename group"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('button[aria-label="Remove Alice"]')).toBeNull();
    expect(text).toContain('Leave group');
  });
});
