import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EmptyState } from './empty-state';

describe('EmptyState', () => {
  let component: EmptyState;
  let fixture: ComponentFixture<EmptyState>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmptyState],
    }).compileComponents();

    fixture = TestBed.createComponent(EmptyState);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('title', 'No chats yet');
    fixture.componentRef.setInput('message', 'Start a conversation to say hi.');
    fixture.componentRef.setInput('actionLabel', 'New Chat');
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should render title, message, and emit action on CTA click', () => {
    const spy = vi.fn();
    component.action.subscribe(spy);

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('No chats yet');
    expect(text).toContain('Start a conversation to say hi.');

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe('New Chat');
    button.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
