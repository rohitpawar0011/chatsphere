import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GroupCard } from './group-card';

describe('GroupCard', () => {
  let component: GroupCard;
  let fixture: ComponentFixture<GroupCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GroupCard]
    }).compileComponents();

    fixture = TestBed.createComponent(GroupCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('group', {
      id: '10',
      name: 'Design Team',
      initials: 'DT',
      online: false,
      lastMessage: '',
      updatedAt: new Date(),
      unreadCount: 0,
      messages: [],
      type: 'GROUP',
      memberIds: [1, 2, 3],
      profilePicture: null
    });
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create and display group name and member count', () => {
    expect(component).toBeTruthy();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Design Team');
    expect(text).toContain('3 members');
  });
});
