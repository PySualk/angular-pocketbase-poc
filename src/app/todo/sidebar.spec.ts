import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidebarComponent } from './sidebar';
import { Label } from '../label/label';
import { ActiveView } from './todo';

const makeLabel = (overrides: Partial<Label> = {}): Label => ({
  id: 'lbl1',
  name: 'Work',
  colour: '#3b82f6',
  created: '2026-02-24T10:00:00.000Z',
  updated: '2026-02-24T10:00:00.000Z',
  ...overrides,
});

describe('SidebarComponent', () => {
  let fixture: ComponentFixture<SidebarComponent>;

  const setup = async (activeView: ActiveView = 'today', labels: Label[] = []) => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SidebarComponent);
    fixture.componentRef.setInput('activeView', activeView);
    fixture.componentRef.setInput('labels', labels);
    fixture.detectChanges();
  };

  it('should render the four nav links with correct text', async () => {
    await setup();
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    expect(text).toContain('Today');
    expect(text).toContain('Upcoming');
    expect(text).toContain('All Tasks');
    expect(text).toContain('Completed');
  });

  it('should emit viewChange with "today" when Today link is clicked', async () => {
    await setup('all');
    const emitted: ActiveView[] = [];
    fixture.componentInstance.viewChange.subscribe((v: ActiveView) => emitted.push(v));

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-nav]');
    const todayLink = Array.from(links).find((l) => l.textContent?.includes('Today'));
    expect(todayLink).toBeTruthy();
    todayLink!.click();

    expect(emitted).toContain('today');
  });

  it('should emit viewChange with "upcoming" when Upcoming link is clicked', async () => {
    await setup('today');
    const emitted: ActiveView[] = [];
    fixture.componentInstance.viewChange.subscribe((v: ActiveView) => emitted.push(v));

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-nav]');
    const link = Array.from(links).find((l) => l.textContent?.includes('Upcoming'));
    link!.click();

    expect(emitted).toContain('upcoming');
  });

  it('should emit viewChange with "all" when All Tasks link is clicked', async () => {
    await setup('today');
    const emitted: ActiveView[] = [];
    fixture.componentInstance.viewChange.subscribe((v: ActiveView) => emitted.push(v));

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-nav]');
    const link = Array.from(links).find((l) => l.textContent?.includes('All Tasks'));
    link!.click();

    expect(emitted).toContain('all');
  });

  it('should emit viewChange with "completed" when Completed link is clicked', async () => {
    await setup('today');
    const emitted: ActiveView[] = [];
    fixture.componentInstance.viewChange.subscribe((v: ActiveView) => emitted.push(v));

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-nav]');
    const link = Array.from(links).find((l) => l.textContent?.includes('Completed'));
    link!.click();

    expect(emitted).toContain('completed');
  });

  it('should apply active-nav class to the active view link', async () => {
    await setup('upcoming');
    const links = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-nav]');
    const activeLink = Array.from(links).find((l) => l.classList.contains('active-nav'));
    expect(activeLink?.textContent).toContain('Upcoming');
  });

  it('should not apply active-nav class to non-active links', async () => {
    await setup('today');
    const links = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-nav]');
    const nonActiveWithClass = Array.from(links).filter(
      (l) => l.classList.contains('active-nav') && !l.textContent?.includes('Today'),
    );
    expect(nonActiveWithClass.length).toBe(0);
  });

  it('should render a coloured dot and label name for each label in the Projects section', async () => {
    await setup('today', [
      makeLabel({ id: 'l1', name: 'Work', colour: '#3b82f6' }),
      makeLabel({ id: 'l2', name: 'Personal', colour: '#10b981' }),
    ]);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Work');
    expect(el.textContent).toContain('Personal');
    const dots = el.querySelectorAll('[data-label-dot]');
    expect(dots.length).toBe(2);
  });
});
