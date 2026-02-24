import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { TodoService } from './todo.service';
import { LabelService } from '../label/label.service';
import { TodoItemComponent } from './todo-item';
import { SidebarComponent } from './sidebar';
import { TaskModalComponent, TaskCreateFields } from './task-modal';
import { BackendErrorComponent } from '../error/backend-error';
import { AuthService } from '../auth/auth.service';
import { ActiveView, Todo } from './todo';

interface UpcomingGroup {
  date: string;
  label: string;
  tasks: Todo[];
}

@Component({
  selector: 'app-todo-list',
  imports: [TodoItemComponent, SidebarComponent, TaskModalComponent, BackendErrorComponent],
  template: `
    @if (hasError()) {
      <app-backend-error />
    } @else {
      @if (modalOpen()) {
        <app-task-modal
          [labels]="labelService.labels()"
          (cancelled)="onModalCancelled()"
          (created)="onModalCreated($event)"
        />
      }
      <div class="flex h-screen overflow-hidden">
        <app-sidebar
          [activeView]="activeView()"
          [labels]="labelService.labels()"
          (viewChange)="activeView.set($event)"
        />

        <main class="flex-1 flex flex-col min-w-0 overflow-hidden">
          <!-- Header -->
          <header class="h-16 border-b border-slate-200 bg-white px-8 flex items-center justify-between shrink-0">
            <div class="flex-1 max-w-xl">
              <div class="relative">
                <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                <input
                  type="text"
                  [value]="searchQuery()"
                  (input)="searchQuery.set($any($event.target).value)"
                  placeholder="Search tasks..."
                  class="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-lg focus:ring-2 focus:ring-primary/20 text-sm placeholder-slate-500"
                />
              </div>
            </div>
            <div class="flex items-center gap-4">
              <span class="text-sm text-slate-500">{{ authService.currentUser()?.['email'] }}</span>
              <button
                data-testid="sign-out"
                (click)="onSignOut()"
                class="rounded bg-slate-100 px-3 py-1.5 text-sm hover:bg-slate-200"
              >
                Sign out
              </button>
              <button
                data-testid="new-task-btn"
                (click)="openModal()"
                class="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg font-semibold text-sm flex items-center gap-2"
              >
                <span class="material-symbols-outlined text-sm">add</span>
                New Task
              </button>
            </div>
          </header>

          <!-- Content -->
          <div class="flex-1 overflow-y-auto bg-background-light p-8">
            <div class="max-w-4xl mx-auto">
              @if (todoService.loading()) {
                <p class="text-slate-500">Loading...</p>
              } @else {
                <!-- View heading -->
                <div class="mb-8">
                  <h2 class="text-3xl font-extrabold tracking-tight">{{ viewHeading() }}</h2>
                </div>

                <!-- Task list -->
                @if (activeView() === 'upcoming') {
                  @for (group of groupedUpcoming(); track group.date) {
                    <div class="mb-8">
                      <p class="text-[10px] font-bold uppercase text-slate-400 mb-2">{{ group.label }}</p>
                      <div class="space-y-3">
                        @for (todo of group.tasks; track todo.id) {
                          <app-todo-item [todo]="todo" [label]="labelService.labelById(todo.label) ?? null" />
                        }
                      </div>
                    </div>
                  }
                  @if (groupedUpcoming().length === 0) {
                    <p class="text-slate-400">No upcoming tasks.</p>
                  }
                } @else {
                  <div class="space-y-3">
                    @for (todo of filteredTasks(); track todo.id) {
                      <app-todo-item [todo]="todo" [label]="labelService.labelById(todo.label) ?? null" />
                    }
                  </div>
                  @if (filteredTasks().length === 0) {
                    <p class="text-slate-400">No tasks here.</p>
                  }
                }

                <!-- Inline add -->
                @if (inlineAddActive()) {
                  <input
                    #inlineInput
                    type="text"
                    [value]="inlineAddTitle()"
                    (input)="inlineAddTitle.set($any($event.target).value)"
                    (keydown.enter)="onInlineAddEnter()"
                    (keydown.escape)="onInlineAddEscape()"
                    placeholder="Task title..."
                    class="mt-3 w-full p-4 border-2 border-primary rounded-xl text-sm focus:outline-none"
                    autofocus
                  />
                } @else {
                  <button
                    (click)="inlineAddActive.set(true)"
                    class="mt-3 w-full flex items-center gap-3 p-4 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 hover:border-primary/50 hover:text-primary transition-all"
                  >
                    <span class="material-symbols-outlined">add_circle</span>
                    <span class="text-sm font-medium">Add a new task</span>
                  </button>
                }
              }
            </div>
          </div>
        </main>
      </div>
    }
  `,
})
export class TodoListComponent implements OnInit {
  readonly todoService = inject(TodoService);
  readonly labelService = inject(LabelService);
  readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly activeView = signal<ActiveView>('today');
  readonly searchQuery = signal('');
  readonly hasError = signal(false);
  readonly modalOpen = signal(false);
  readonly inlineAddActive = signal(false);
  readonly inlineAddTitle = signal('');

  private get todayString(): string {
    return new Date().toISOString().split('T')[0];
  }

  private get tomorrowString(): string {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }

  readonly filteredTasks = computed(() => {
    const todos = this.todoService.todos();
    const view = this.activeView();
    const today = this.todayString;
    const query = this.searchQuery().toLowerCase();

    let result: Todo[];
    if (view === 'today') {
      result = todos.filter((t) => t.due_date === today);
    } else if (view === 'upcoming') {
      result = todos.filter((t) => t.due_date > today && !t.completed);
    } else if (view === 'completed') {
      result = todos.filter((t) => t.completed);
    } else {
      result = todos;
    }

    if (query) {
      result = result.filter((t) => t.title.toLowerCase().includes(query));
    }
    return result;
  });

  readonly groupedUpcoming = computed((): UpcomingGroup[] => {
    const today = this.todayString;
    const tomorrow = this.tomorrowString;
    const upcoming = this.todoService.todos().filter((t) => t.due_date > today && !t.completed);
    upcoming.sort((a, b) => a.due_date.localeCompare(b.due_date));

    const groups: UpcomingGroup[] = [];
    for (const todo of upcoming) {
      let group = groups.find((g) => g.date === todo.due_date);
      if (!group) {
        const label = todo.due_date === tomorrow
          ? 'Tomorrow'
          : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
              new Date(todo.due_date + 'T12:00:00'),
            );
        group = { date: todo.due_date, label, tasks: [] };
        groups.push(group);
      }
      group.tasks.push(todo);
    }
    return groups;
  });

  readonly viewHeading = computed(() => {
    const views: Record<ActiveView, string> = {
      today: 'Today',
      upcoming: 'Upcoming',
      all: 'All Tasks',
      completed: 'Completed',
    };
    return views[this.activeView()];
  });

  async ngOnInit(): Promise<void> {
    try {
      await this.todoService.load();
      await this.labelService.load();
    } catch {
      this.hasError.set(true);
    }
  }

  private readonly palette = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
  private paletteIndex = 0;

  openModal(): void {
    this.modalOpen.set(true);
  }

  onModalCancelled(): void {
    this.modalOpen.set(false);
  }

  async onModalCreated(fields: TaskCreateFields): Promise<void> {
    let labelId = fields.labelId;
    if (fields.isNewLabel && fields.newLabelName) {
      const colour = this.nextPaletteColour();
      const newLabel = await this.labelService.create(fields.newLabelName, colour);
      labelId = newLabel.id;
    }
    await this.todoService.create({
      title: fields.title,
      description: fields.description,
      due_date: fields.due_date,
      priority: fields.priority,
      label: labelId,
    });
    this.modalOpen.set(false);
  }

  private nextPaletteColour(): string {
    const colour = this.palette[this.paletteIndex % this.palette.length];
    this.paletteIndex++;
    return colour;
  }

  async onInlineAddEnter(): Promise<void> {
    const title = this.inlineAddTitle().trim();
    if (!title) return;
    await this.todoService.create({ title });
    this.inlineAddTitle.set('');
    this.inlineAddActive.set(false);
  }

  onInlineAddEscape(): void {
    this.inlineAddTitle.set('');
    this.inlineAddActive.set(false);
  }

  onSignOut(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }
}
