import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GroupList } from './group-list';

describe('GroupList', () => {
  let component: GroupList;
  let fixture: ComponentFixture<GroupList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GroupList]
    }).compileComponents();

    fixture = TestBed.createComponent(GroupList);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('groups', []);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should show empty state when there are no groups', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('No groups yet');
  });
});
