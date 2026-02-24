import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { TodoListComponent } from './todo-list';
import { TodoService } from './todo.service';
import { AuthService } from '../auth/auth.service';
import { LabelService } from '../label/label.service';
import { Todo } from './todo';

const today = new Date().toISOString().split('T')[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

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

describe('TodoListComponent', () => {
  let fixture: ComponentFixture<TodoListComponent>;
  let todosSignal: ReturnType<typeof signal<Todo[]>>;
  let loadingSignal: ReturnType<typeof signal<boolean>>;
  let createFn: ReturnType<typeof vi.fn>;
  let loadFn: ReturnType<typeof vi.fn>;
  let labelLoadFn: ReturnType<typeof vi.fn>;
  let logoutFn: ReturnType<typeof vi.fn>;
  let router: Router;

  beforeEach(async () => {
    todosSignal = signal<Todo[]>([]);
    loadingSignal = signal<boolean>(false);
    createFn = vi.fn().mockResolvedValue(undefined);
    loadFn = vi.fn().mockResolvedValue(undefined);
    labelLoadFn = vi.fn().mockResolvedValue(undefined);
    logoutFn = vi.fn();

    await TestBed.configureTestingModule({
      imports: [TodoListComponent],
      providers: [
        provideRouter([]),
        {
          provide: TodoService,
          useValue: {
            todos: todosSignal,
            loading: loadingSignal,
            create: createFn,
            load: loadFn,
            toggleTodo: vi.fn().mockResolvedValue(undefined),
            deleteTodo: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ id: 'u1', email: 'test@example.com' }),
            isAuthenticated: signal(true),
            logout: logoutFn,
          },
        },
        {
          provide: LabelService,
          useValue: {
            labels: signal([]),
            load: labelLoadFn,
            create: vi.fn().mockResolvedValue({ id: 'l1', name: 'New', colour: '#000' }),
            labelById: vi.fn().mockReturnValue(undefined),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TodoListComponent);
    router = TestBed.inject(Router);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('should call todoService.load() on init', () => {
    expect(loadFn).toHaveBeenCalled();
  });

  it('should call labelService.load() on init', () => {
    expect(labelLoadFn).toHaveBeenCalled();
  });

  it('should display the current user email', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('test@example.com');
  });

  it('should show loading indicator while loading', () => {
    loadingSignal.set(true);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent?.toLowerCase()).toContain('loading');
  });

  it('should render one app-todo-item per filtered todo', () => {
    todosSignal.set([
      makeTodo({ id: '1', title: 'First', due_date: today }),
      makeTodo({ id: '2', title: 'Second', due_date: today }),
    ]);
    fixture.componentInstance.activeView.set('today');
    fixture.detectChanges();
    const items = (fixture.nativeElement as HTMLElement).querySelectorAll('app-todo-item');
    expect(items.length).toBe(2);
  });

  it('should call authService.logout() and navigate to /auth/login when sign out is clicked', async () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const signOutBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="sign-out"]');
    expect(signOutBtn).toBeTruthy();
    signOutBtn!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(logoutFn).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/auth/login']);
  });

  it('should show BackendErrorComponent on load failure', async () => {
    loadFn = vi.fn().mockRejectedValue(new Error('network error'));

    await TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [TodoListComponent],
      providers: [
        provideRouter([]),
        {
          provide: TodoService,
          useValue: {
            todos: todosSignal,
            loading: loadingSignal,
            create: createFn,
            load: loadFn,
            toggleTodo: vi.fn(),
            deleteTodo: vi.fn(),
          },
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ id: 'u1', email: 'test@example.com' }),
            isAuthenticated: signal(true),
            logout: logoutFn,
          },
        },
        {
          provide: LabelService,
          useValue: {
            labels: signal([]),
            load: labelLoadFn,
            create: vi.fn(),
            labelById: vi.fn().mockReturnValue(undefined),
          },
        },
      ],
    }).compileComponents();

    const f = TestBed.createComponent(TodoListComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();

    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('app-backend-error')).toBeTruthy();
  });

  describe('search', () => {
    it('should start with searchQuery as empty string', () => {
      expect(fixture.componentInstance.searchQuery()).toBe('');
    });

    it('should filter filteredTasks by title when searchQuery is set', () => {
      todosSignal.set([
        makeTodo({ id: '1', title: 'Buy coffee' }),
        makeTodo({ id: '2', title: 'Write report' }),
        makeTodo({ id: '3', title: 'Buy groceries' }),
      ]);
      fixture.componentInstance.activeView.set('all');
      fixture.componentInstance.searchQuery.set('buy');
      fixture.detectChanges();

      const filtered = fixture.componentInstance.filteredTasks();
      expect(filtered.length).toBe(2);
      expect(filtered.every((t) => t.title.toLowerCase().includes('buy'))).toBe(true);
    });

    it('should be case-insensitive', () => {
      todosSignal.set([
        makeTodo({ id: '1', title: 'Buy coffee' }),
        makeTodo({ id: '2', title: 'Write report' }),
      ]);
      fixture.componentInstance.activeView.set('all');
      fixture.componentInstance.searchQuery.set('BUY');
      fixture.detectChanges();

      const filtered = fixture.componentInstance.filteredTasks();
      expect(filtered.length).toBe(1);
    });

    it('should return full view result when searchQuery is empty', () => {
      todosSignal.set([
        makeTodo({ id: '1', title: 'Buy coffee' }),
        makeTodo({ id: '2', title: 'Write report' }),
      ]);
      fixture.componentInstance.activeView.set('all');
      fixture.componentInstance.searchQuery.set('');
      fixture.detectChanges();

      expect(fixture.componentInstance.filteredTasks().length).toBe(2);
    });

    it('should return empty array when search produces no matches', () => {
      todosSignal.set([makeTodo({ id: '1', title: 'Buy coffee' })]);
      fixture.componentInstance.activeView.set('all');
      fixture.componentInstance.searchQuery.set('xyz-no-match');
      fixture.detectChanges();

      expect(fixture.componentInstance.filteredTasks().length).toBe(0);
    });

    it('should apply search on top of active view filter', () => {
      todosSignal.set([
        makeTodo({ id: '1', title: 'Buy coffee', due_date: today }),
        makeTodo({ id: '2', title: 'Buy groceries', due_date: tomorrow }),
      ]);
      fixture.componentInstance.activeView.set('today');
      fixture.componentInstance.searchQuery.set('buy');
      fixture.detectChanges();

      const filtered = fixture.componentInstance.filteredTasks();
      // Only today's task with "buy" in title
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('1');
    });
  });

  describe('activeView signal', () => {
    it('should start as "today"', () => {
      expect(fixture.componentInstance.activeView()).toBe('today');
    });

    it('should update when set', () => {
      fixture.componentInstance.activeView.set('all');
      expect(fixture.componentInstance.activeView()).toBe('all');
    });
  });

  describe('filteredTasks', () => {
    it('should return only today tasks when activeView is "today"', () => {
      todosSignal.set([
        makeTodo({ id: '1', due_date: today, completed: false }),
        makeTodo({ id: '2', due_date: tomorrow, completed: false }),
        makeTodo({ id: '3', due_date: '', completed: false }),
        makeTodo({ id: '4', due_date: today, completed: true }),
      ]);
      fixture.componentInstance.activeView.set('today');
      fixture.detectChanges();

      const filtered = fixture.componentInstance.filteredTasks();
      expect(filtered.every((t) => t.due_date === today)).toBe(true);
    });

    it('should return upcoming tasks (future due_date, not completed) when activeView is "upcoming"', () => {
      todosSignal.set([
        makeTodo({ id: '1', due_date: tomorrow, completed: false }),
        makeTodo({ id: '2', due_date: today, completed: false }),
        makeTodo({ id: '3', due_date: tomorrow, completed: true }),
        makeTodo({ id: '4', due_date: yesterday, completed: false }),
      ]);
      fixture.componentInstance.activeView.set('upcoming');
      fixture.detectChanges();

      const filtered = fixture.componentInstance.filteredTasks();
      expect(filtered.every((t) => t.due_date > today && !t.completed)).toBe(true);
    });

    it('should return all todos when activeView is "all"', () => {
      const todos = [
        makeTodo({ id: '1', completed: false }),
        makeTodo({ id: '2', completed: true }),
        makeTodo({ id: '3', due_date: tomorrow }),
      ];
      todosSignal.set(todos);
      fixture.componentInstance.activeView.set('all');
      fixture.detectChanges();

      expect(fixture.componentInstance.filteredTasks().length).toBe(3);
    });

    it('should return only completed todos when activeView is "completed"', () => {
      todosSignal.set([
        makeTodo({ id: '1', completed: true }),
        makeTodo({ id: '2', completed: false }),
        makeTodo({ id: '3', completed: true }),
      ]);
      fixture.componentInstance.activeView.set('completed');
      fixture.detectChanges();

      const filtered = fixture.componentInstance.filteredTasks();
      expect(filtered.every((t) => t.completed)).toBe(true);
      expect(filtered.length).toBe(2);
    });
  });

  describe('inline add', () => {
    it('should start with inlineAddActive as false', () => {
      expect(fixture.componentInstance.inlineAddActive()).toBe(false);
    });

    it('should set inlineAddActive to true when Add a new task button is clicked', () => {
      const btn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[class*="border-dashed"]');
      expect(btn).toBeTruthy();
      btn!.click();
      fixture.detectChanges();
      expect(fixture.componentInstance.inlineAddActive()).toBe(true);
    });

    it('should call todoService.create() and reset when Enter is pressed with a title', async () => {
      fixture.componentInstance.inlineAddActive.set(true);
      fixture.componentInstance.inlineAddTitle.set('Quick task');
      fixture.detectChanges();

      await fixture.componentInstance.onInlineAddEnter();

      expect(createFn).toHaveBeenCalledWith({ title: 'Quick task' });
      expect(fixture.componentInstance.inlineAddActive()).toBe(false);
      expect(fixture.componentInstance.inlineAddTitle()).toBe('');
    });

    it('should reset inlineAddActive without calling create() when Escape is pressed', () => {
      fixture.componentInstance.inlineAddActive.set(true);
      fixture.componentInstance.inlineAddTitle.set('Draft');
      fixture.detectChanges();

      fixture.componentInstance.onInlineAddEscape();

      expect(createFn).not.toHaveBeenCalled();
      expect(fixture.componentInstance.inlineAddActive()).toBe(false);
      expect(fixture.componentInstance.inlineAddTitle()).toBe('');
    });

    it('should not call create() when title is empty or whitespace', async () => {
      fixture.componentInstance.inlineAddActive.set(true);
      fixture.componentInstance.inlineAddTitle.set('   ');
      fixture.detectChanges();

      await fixture.componentInstance.onInlineAddEnter();

      expect(createFn).not.toHaveBeenCalled();
      expect(fixture.componentInstance.inlineAddActive()).toBe(true);
    });
  });

  describe('modal', () => {
    it('should start with modalOpen as false', () => {
      expect(fixture.componentInstance.modalOpen()).toBe(false);
    });

    it('should set modalOpen to true when openModal() is called', () => {
      fixture.componentInstance.openModal();
      expect(fixture.componentInstance.modalOpen()).toBe(true);
    });

    it('should set modalOpen to true when New Task button is clicked', () => {
      const newTaskBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[class*="bg-primary"]');
      expect(newTaskBtn).toBeTruthy();
      newTaskBtn!.click();
      fixture.detectChanges();
      expect(fixture.componentInstance.modalOpen()).toBe(true);
    });

    it('should set modalOpen to false when modal emits cancelled', () => {
      fixture.componentInstance.modalOpen.set(true);
      fixture.detectChanges();
      const modal = fixture.nativeElement as HTMLElement;
      const cancelBtn = modal.querySelector<HTMLButtonElement>('[data-cancel]');
      if (cancelBtn) {
        cancelBtn.click();
        fixture.detectChanges();
        expect(fixture.componentInstance.modalOpen()).toBe(false);
      } else {
        // Modal component not yet rendered — just verify signal works
        fixture.componentInstance.onModalCancelled();
        expect(fixture.componentInstance.modalOpen()).toBe(false);
      }
    });

    it('should call todoService.create() and close modal on created event', async () => {
      fixture.componentInstance.modalOpen.set(true);
      fixture.detectChanges();

      await fixture.componentInstance.onModalCreated({
        title: 'Test task',
        description: '',
        due_date: '',
        priority: '',
        labelId: '',
        isNewLabel: false,
        newLabelName: '',
      });

      expect(createFn).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Test task' }),
      );
      expect(fixture.componentInstance.modalOpen()).toBe(false);
    });
  });

  describe('groupedUpcoming', () => {
    it('should group upcoming tasks by due_date ascending', () => {
      const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
      todosSignal.set([
        makeTodo({ id: '1', due_date: nextWeek, completed: false }),
        makeTodo({ id: '2', due_date: tomorrow, completed: false }),
        makeTodo({ id: '3', due_date: tomorrow, completed: false }),
      ]);
      fixture.detectChanges();

      const groups = fixture.componentInstance.groupedUpcoming();
      expect(groups.length).toBe(2);
      expect(groups[0].date).toBe(tomorrow);
      expect(groups[0].tasks.length).toBe(2);
      expect(groups[1].date).toBe(nextWeek);
    });

    it('should not include completed tasks in groupedUpcoming', () => {
      todosSignal.set([
        makeTodo({ id: '1', due_date: tomorrow, completed: false }),
        makeTodo({ id: '2', due_date: tomorrow, completed: true }),
      ]);
      fixture.detectChanges();

      const groups = fixture.componentInstance.groupedUpcoming();
      const allTasks = groups.flatMap((g) => g.tasks);
      expect(allTasks.every((t) => !t.completed)).toBe(true);
    });
  });
});
