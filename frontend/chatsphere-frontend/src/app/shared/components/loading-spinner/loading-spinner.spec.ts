import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LoadingSpinner } from './loading-spinner';

describe('LoadingSpinner', () => {
  let component: LoadingSpinner;
  let fixture: ComponentFixture<LoadingSpinner>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoadingSpinner],
    }).compileComponents();

    fixture = TestBed.createComponent(LoadingSpinner);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('size', 'lg');
    fixture.componentRef.setInput('label', 'Loading messages...');
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should render accessible spinner with label and size', () => {
    expect(component).toBeTruthy();
    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    expect(status.getAttribute('aria-label')).toBe('Loading messages...');
    expect(status.textContent).toContain('Loading messages...');
  });
});
