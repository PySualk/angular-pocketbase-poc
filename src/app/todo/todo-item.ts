import { Component, inject, input, computed } from '@angular/core';
import { TodoService } from './todo.service';
import { Todo } from './todo';
import { Label } from '../label/label';

const PRIORITY_CLASSES: Record<'low' | 'medium' | 'high', string> = {
  high: 'bg-red-100 text-red-600',
  medium: 'bg-orange-100 text-orange-600',
  low: 'bg-blue-100 text-blue-600',
};

@Component({
  selector: 'app-todo-item',
  template: `
    <div
      class="group flex items-center gap-4 p-4 bg-white border border-slate-200 rounded-xl hover:shadow-sm transition-shadow"
      [attr.data-todo-id]="todo().id"
    >
      <div class="shrink-0">
        <button
          type="button"
          (click)="onToggle()"
          class="size-6 rounded-full border-2 border-slate-300 flex items-center justify-center hover:border-primary transition-colors"
          [class.bg-primary]="todo().completed"
          [class.border-primary]="todo().completed"
          [attr.aria-label]="'Mark ' + todo().title + ' as ' + (todo().completed ? 'incomplete' : 'complete')"
        >
          @if (todo().completed) {
            <span class="material-symbols-outlined text-white text-xs">check</span>
          }
        </button>
      </div>

      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <h3
            data-title
            class="text-sm font-medium"
            [class.line-through]="todo().completed"
            [class.text-gray-400]="todo().completed"
          >{{ todo().title }}</h3>
          @if (todo().priority) {
            <span
              data-priority-badge
              class="px-2 py-0.5 rounded text-[10px] font-bold uppercase"
              [class]="priorityClasses()"
            >{{ todo().priority }}</span>
          }
        </div>

        <div class="flex items-center gap-3 mt-1 flex-wrap">
          @if (todo().due_date) {
            <div
              class="flex items-center gap-1 text-xs"
              [class.text-red-500]="isOverdue()"
              [class.text-slate-400]="!isOverdue()"
            >
              @if (isOverdue()) {
                <span data-overdue class="material-symbols-outlined text-xs">warning</span>
              }
              <span class="material-symbols-outlined text-xs">calendar_today</span>
              <span>{{ formattedDate() }}</span>
            </div>
          }
          @if (label()) {
            <div data-label-tag class="flex items-center gap-1">
              <span
                class="material-symbols-outlined text-xs"
                [style.color]="label()!.colour"
              >label</span>
              <span class="text-xs font-medium" [style.color]="label()!.colour">{{ label()!.name }}</span>
            </div>
          }
        </div>
      </div>

      <button
        data-delete
        type="button"
        (click)="onDelete()"
        class="rounded px-2 py-1 text-sm text-slate-400 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-all"
        aria-label="Delete todo"
      >
        <span class="material-symbols-outlined text-sm">delete</span>
      </button>
    </div>
  `,
})
export class TodoItemComponent {
  readonly todo = input.required<Todo>();
  readonly label = input<Label | null>(null);

  private readonly todoService = inject(TodoService);

  private get todayString(): string {
    return new Date().toISOString().split('T')[0];
  }

  readonly isOverdue = computed(
    () => !!this.todo().due_date && this.todo().due_date < this.todayString && !this.todo().completed,
  );

  readonly priorityClasses = computed(() => {
    const p = this.todo().priority;
    return p ? PRIORITY_CLASSES[p] : '';
  });

  readonly formattedDate = computed(() => {
    const d = this.todo().due_date;
    if (!d) return '';
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
      new Date(d + 'T12:00:00'),
    );
  });

  onToggle(): void {
    this.todoService.toggleTodo(this.todo().id, !this.todo().completed);
  }

  onDelete(): void {
    this.todoService.deleteTodo(this.todo().id);
  }
}
