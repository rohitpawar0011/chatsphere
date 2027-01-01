import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AutoFocus } from './auto-focus';

@Component({
  standalone: true,
  imports: [AutoFocus],
  template: `<input id="focus-target" appAutoFocus />`
})
class TestHost {}

describe('AutoFocus', () => {
  let fixture: ComponentFixture<TestHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHost],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should focus the host element after rendering', () => {
    const input = fixture.nativeElement.querySelector('#focus-target') as HTMLInputElement;
    expect(document.activeElement).toBe(input);
  });
});
