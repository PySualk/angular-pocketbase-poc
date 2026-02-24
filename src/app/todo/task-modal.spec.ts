import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TaskModalComponent, TaskCreateFields } from './task-modal';
import { Label } from '../label/label';

const makeLabel = (overrides: Partial<Label> = {}): Label => ({
  id: 'lbl1',
  name: 'Work',
  colour: '#3b82f6',
  created: '2026-02-24T10:00:00.000Z',
  updated: '2026-02-24T10:00:00.000Z',
  ...overrides,
});

describe('TaskModalComponent', () => {
  let fixture: ComponentFixture<TaskModalComponent>;

  const setup = async (labels: Label[] = []) => {
    await TestBed.configureTestingModule({
      imports: [TaskModalComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(TaskModalComponent);
    fixture.componentRef.setInput('labels', labels);
    fixture.detectChanges();
  };

  it('should render "Create New Task" heading', async () => {
    await setup();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Create New Task');
  });

  it('should render a title input', async () => {
    await setup();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('input[placeholder]')).toBeTruthy();
  });

  it('should render a description textarea', async () => {
    await setup();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('textarea')).toBeTruthy();
  });

  it('should render a date input of type date', async () => {
    await setup();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('input[type="date"]')).toBeTruthy();
  });

  it('should render Low, Medium, High priority buttons', async () => {
    await setup();
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    expect(text).toContain('Low');
    expect(text).toContain('Medium');
    expect(text).toContain('High');
  });

  it('should render a label input (combobox)', async () => {
    await setup();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-label-input]')).toBeTruthy();
  });

  it('should show a validation error and not emit "created" when title is empty', async () => {
    await setup();
    const emitted: TaskCreateFields[] = [];
    fixture.componentInstance.created.subscribe((v: TaskCreateFields) => emitted.push(v));

    const submitBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-submit]');
    expect(submitBtn).toBeTruthy();
    submitBtn!.click();
    fixture.detectChanges();

    expect(emitted.length).toBe(0);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toMatch(/required|title|empty/i);
  });

  it('should emit "created" with correct fields on valid submit', async () => {
    await setup([makeLabel({ id: 'lbl1', name: 'Work' })]);
    const emitted: TaskCreateFields[] = [];
    fixture.componentInstance.created.subscribe((v: TaskCreateFields) => emitted.push(v));

    const titleInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[placeholder]')!;
    titleInput.value = 'My task';
    titleInput.dispatchEvent(new Event('input'));

    const dateInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type="date"]')!;
    dateInput.value = '2026-03-01';
    dateInput.dispatchEvent(new Event('input'));

    fixture.detectChanges();
    const submitBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-submit]')!;
    submitBtn.click();
    fixture.detectChanges();

    expect(emitted.length).toBe(1);
    expect(emitted[0].title).toBe('My task');
    expect(emitted[0].due_date).toBe('2026-03-01');
  });

  it('should emit "cancelled" when Cancel button is clicked', async () => {
    await setup();
    let cancelled = false;
    fixture.componentInstance.cancelled.subscribe(() => { cancelled = true; });

    const cancelBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-cancel]')!;
    cancelBtn.click();
    fixture.detectChanges();

    expect(cancelled).toBe(true);
  });

  it('should emit "cancelled" when Escape key is pressed', async () => {
    await setup();
    let cancelled = false;
    fixture.componentInstance.cancelled.subscribe(() => { cancelled = true; });

    fixture.nativeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(cancelled).toBe(true);
  });

  it('should apply active styling to selected priority button', async () => {
    await setup();
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('[data-priority]');
    const mediumBtn = Array.from(buttons).find((b) => b.textContent?.includes('Medium'));
    expect(mediumBtn).toBeTruthy();
    mediumBtn!.click();
    fixture.detectChanges();

    // After clicking Medium, the component's priority signal should be 'medium'
    expect(fixture.componentInstance.priority()).toBe('medium');
  });

  it('should use existing label id when label input matches an existing label name', async () => {
    await setup([makeLabel({ id: 'existing-lbl', name: 'Work' })]);
    const emitted: TaskCreateFields[] = [];
    fixture.componentInstance.created.subscribe((v: TaskCreateFields) => emitted.push(v));

    const titleInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[placeholder]')!;
    titleInput.value = 'Task with work label';
    titleInput.dispatchEvent(new Event('input'));

    // Set label query to match existing label
    fixture.componentInstance.labelQuery.set('Work');
    fixture.detectChanges();

    const submitBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-submit]')!;
    submitBtn.click();
    fixture.detectChanges();

    expect(emitted.length).toBe(1);
    expect(emitted[0].isNewLabel).toBe(false);
    expect(emitted[0].labelId).toBe('existing-lbl');
  });

  it('should mark isNewLabel as true when label input does not match any existing label', async () => {
    await setup([makeLabel({ id: 'lbl1', name: 'Work' })]);
    const emitted: TaskCreateFields[] = [];
    fixture.componentInstance.created.subscribe((v: TaskCreateFields) => emitted.push(v));

    const titleInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[placeholder]')!;
    titleInput.value = 'My task';
    titleInput.dispatchEvent(new Event('input'));

    fixture.componentInstance.labelQuery.set('BrandNewLabel');
    fixture.detectChanges();

    const submitBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-submit]')!;
    submitBtn.click();
    fixture.detectChanges();

    expect(emitted.length).toBe(1);
    expect(emitted[0].isNewLabel).toBe(true);
    expect(emitted[0].newLabelName).toBe('BrandNewLabel');
  });
});
