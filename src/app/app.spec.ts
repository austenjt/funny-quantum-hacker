import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
  });

  it('shows the address field with the Mempool hint as placeholder', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input#addr') as HTMLInputElement;
    expect(input.placeholder).toBe('Copy an address from Mempool Explorer');
  });

  it('disables Start while the field is empty', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button[type=submit]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });
});
