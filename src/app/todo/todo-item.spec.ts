import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { TodoItemComponent } from './todo-item';
import { TodoService } from './todo.service';
import { Todo } from './todo';
import { Label } from '../label/label';

const makeTodo = (overrides: Partial<Todo> = {}): Todo => ({
  id: 'abc',
  title: 'Test todo',
  completed: false,
  description: '',
  due_date: '',
  priority: '',
  label: '',
  created: '2026-02-19T10:00:00.000Z',
  updated: '2026-02-19T10:00:00.000Z',
  ...overrides,
});

describe('TodoItemComponent', () => {
  let fixture: ComponentFixture<TodoItemComponent>;
  let toggleFn: ReturnType<typeof vi.fn>;
  let deleteFn: ReturnType<typeof vi.fn>;

  const setup = async (todo: Todo, label: Label | null = null) => {
    toggleFn = vi.fn().mockResolvedValue(undefined);
    deleteFn = vi.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [TodoItemComponent],
      providers: [
        {
          provide: TodoService,
          useValue: {
            toggleTodo: toggleFn,
            deleteTodo: deleteFn,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TodoItemComponent);
    fixture.componentRef.setInput('todo', todo);
    fixture.componentRef.setInput('label', label);
    fixture.detectChanges();
  };

  it('should render the todo title', async () => {
    await setup(makeTodo({ title: 'My task' }));
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('My task');
  });

  it('should not have line-through class when todo is not completed', async () => {
    await setup(makeTodo({ completed: false }));
    const el = fixture.nativeElement as HTMLElement;
    const titleEl = el.querySelector('[data-title]') ?? el.querySelector('span, p, label');
    expect(titleEl?.classList.contains('line-through')).toBe(false);
  });

  it('should have line-through and text-gray-400 classes when todo is completed', async () => {
    await setup(makeTodo({ completed: true }));
    const el = fixture.nativeElement as HTMLElement;
    const titleEl = el.querySelector('.line-through');
    expect(titleEl).toBeTruthy();
    expect(titleEl?.classList.contains('text-gray-400')).toBe(true);
  });

  it('should call TodoService.toggleTodo() with toggled value when toggle button clicked', async () => {
    await setup(makeTodo({ id: 'abc', completed: false }));
    const toggleBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label*="Mark"]')!;
    toggleBtn.click();
    fixture.detectChanges();
    expect(toggleFn).toHaveBeenCalledWith('abc', true);
  });

  it('should call TodoService.deleteTodo() with todo id when delete button clicked', async () => {
    await setup(makeTodo({ id: 'abc' }));
    const deleteBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-delete]')!;
    deleteBtn.click();
    fixture.detectChanges();
    expect(deleteFn).toHaveBeenCalledWith('abc');
  });

  it('should render a delete button', async () => {
    await setup(makeTodo());
    const el = fixture.nativeElement as HTMLElement;
    const deleteBtn = el.querySelector('[data-delete]');
    expect(deleteBtn).toBeTruthy();
  });

  describe('priority badge', () => {
    it('should render HIGH badge with bg-red-100 text-red-600 for priority "high"', async () => {
      await setup(makeTodo({ priority: 'high' }));
      const badge = (fixture.nativeElement as HTMLElement).querySelector('[data-priority-badge]');
      expect(badge).toBeTruthy();
      expect(badge?.textContent?.toUpperCase()).toContain('HIGH');
      expect(badge?.classList.contains('bg-red-100')).toBe(true);
      expect(badge?.classList.contains('text-red-600')).toBe(true);
    });

    it('should render MEDIUM badge with bg-orange-100 text-orange-600 for priority "medium"', async () => {
      await setup(makeTodo({ priority: 'medium' }));
      const badge = (fixture.nativeElement as HTMLElement).querySelector('[data-priority-badge]');
      expect(badge).toBeTruthy();
      expect(badge?.classList.contains('bg-orange-100')).toBe(true);
      expect(badge?.classList.contains('text-orange-600')).toBe(true);
    });

    it('should render LOW badge with bg-blue-100 text-blue-600 for priority "low"', async () => {
      await setup(makeTodo({ priority: 'low' }));
      const badge = (fixture.nativeElement as HTMLElement).querySelector('[data-priority-badge]');
      expect(badge).toBeTruthy();
      expect(badge?.classList.contains('bg-blue-100')).toBe(true);
      expect(badge?.classList.contains('text-blue-600')).toBe(true);
    });

    it('should render no badge when priority is empty', async () => {
      await setup(makeTodo({ priority: '' }));
      const badge = (fixture.nativeElement as HTMLElement).querySelector('[data-priority-badge]');
      expect(badge).toBeNull();
    });
  });

  describe('due date display', () => {
    it('should render the formatted due date when due_date is set', async () => {
      await setup(makeTodo({ due_date: '2026-03-01', completed: false }));
      const el = fixture.nativeElement as HTMLElement;
      // Should render "Mar 1" or similar
      expect(el.textContent).toMatch(/Mar\s+1|1 Mar/);
    });

    it('should show an overdue indicator when due_date is in the past and not completed', async () => {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      await setup(makeTodo({ due_date: yesterday, completed: false }));
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('[data-overdue]')).toBeTruthy();
    });

    it('should not show overdue indicator when completed', async () => {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      await setup(makeTodo({ due_date: yesterday, completed: true }));
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('[data-overdue]')).toBeNull();
    });
  });

  describe('label display', () => {
    it('should render a coloured dot and label name when label is provided', async () => {
      const label: Label = {
        id: 'lbl1',
        name: 'Work',
        colour: '#3b82f6',
        created: '2026-02-24T00:00:00Z',
        updated: '2026-02-24T00:00:00Z',
      };
      await setup(makeTodo(), label);
      const el = fixture.nativeElement as HTMLElement;
      expect(el.textContent).toContain('Work');
      expect(el.querySelector('[data-label-tag]')).toBeTruthy();
    });

    it('should not render label tag when label is null', async () => {
      await setup(makeTodo(), null);
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('[data-label-tag]')).toBeNull();
    });
  });
});
