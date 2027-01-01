import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Avatar } from './avatar';

describe('Avatar', () => {
  let component: Avatar;
  let fixture: ComponentFixture<Avatar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Avatar],
    }).compileComponents();

    fixture = TestBed.createComponent(Avatar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and resolve relative /uploads avatar URLs to backend origin', () => {
    expect(component).toBeTruthy();

    fixture.componentRef.setInput('name', 'Alice');
    fixture.componentRef.setInput('imageUrl', '/uploads/avatars/a.png');
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.getAttribute('src')).toBe('http://localhost:8080/uploads/avatars/a.png');

    fixture.componentRef.setInput('imageUrl', 'https://cdn.example.com/a.png');
    fixture.detectChanges();
    expect(img.getAttribute('src')).toBe('https://cdn.example.com/a.png');
  });

  it('should show optional online status dot when online is true', () => {
    fixture.componentRef.setInput('name', 'Alice');
    fixture.componentRef.setInput('online', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-label="Online"]')).toBeNull();

    fixture.componentRef.setInput('online', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-label="Online"]')).toBeTruthy();
  });
});
