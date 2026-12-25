import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ChatService } from '../../../chat/services/chat';
import { GroupsPage } from './groups-page';

describe('GroupsPage', () => {
  let component: GroupsPage;
  let fixture: ComponentFixture<GroupsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GroupsPage],
      providers: [
        provideRouter([]),
        {
          provide: ChatService,
          useValue: {
            groupConversations: signal([]).asReadonly(),
            selectConversation: vi.fn()
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(GroupsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create and render groups heading', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Groups');
  });
});
