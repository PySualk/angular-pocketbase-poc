import { Component, input, output, signal, computed, HostListener } from '@angular/core';
import { Label } from '../label/label';

export interface TaskCreateFields {
  title: string;
  description: string;
  due_date: string;
  priority: '' | 'low' | 'medium' | 'high';
  labelId: string;
  isNewLabel: boolean;
  newLabelName: string;
}

@Component({
  selector: 'app-task-modal',
  template: `
    <div class="fixed inset-0 z-10 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-white w-full max-w-[640px] rounded-xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 class="text-xl font-bold text-slate-900">Create New Task</h2>
          <button data-cancel (click)="cancelled.emit()" class="text-slate-400 hover:text-slate-600">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          <!-- Title -->
          <div class="space-y-2">
            <label class="text-sm font-semibold text-slate-700">Task Title</label>
            <input
              type="text"
              [value]="title()"
              (input)="title.set($any($event.target).value); validationError.set('')"
              placeholder="What needs to be done?"
              class="w-full text-lg px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
            />
            @if (validationError()) {
              <p class="text-sm text-red-600" role="alert">{{ validationError() }}</p>
            }
          </div>

          <!-- Description -->
          <div class="space-y-2">
            <label class="text-sm font-semibold text-slate-700">Description</label>
            <textarea
              [value]="description()"
              (input)="description.set($any($event.target).value)"
              placeholder="Add more details about this task..."
              rows="3"
              class="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none resize-none"
            ></textarea>
          </div>

          <!-- Date + Priority grid -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- Due Date -->
            <div class="space-y-2">
              <label class="text-sm font-semibold text-slate-700">Due Date</label>
              <input
                type="date"
                [value]="dueDate()"
                (input)="dueDate.set($any($event.target).value)"
                class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              />
            </div>

            <!-- Priority -->
            <div class="space-y-2">
              <label class="text-sm font-semibold text-slate-700">Priority</label>
              <div class="flex p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  data-priority="low"
                  (click)="priority.set('low')"
                  [class.bg-white]="priority() === 'low'"
                  [class.shadow-sm]="priority() === 'low'"
                  [class.text-primary]="priority() === 'low'"
                  class="flex-1 py-2 text-sm font-medium rounded-lg transition-all"
                >Low</button>
                <button
                  type="button"
                  data-priority="medium"
                  (click)="priority.set('medium')"
                  [class.bg-white]="priority() === 'medium'"
                  [class.shadow-sm]="priority() === 'medium'"
                  [class.text-primary]="priority() === 'medium'"
                  class="flex-1 py-2 text-sm font-medium rounded-lg transition-all"
                >Medium</button>
                <button
                  type="button"
                  data-priority="high"
                  (click)="priority.set('high')"
                  [class.bg-white]="priority() === 'high'"
                  [class.shadow-sm]="priority() === 'high'"
                  [class.text-primary]="priority() === 'high'"
                  class="flex-1 py-2 text-sm font-medium rounded-lg transition-all"
                >High</button>
              </div>
            </div>
          </div>

          <!-- Label -->
          <div class="space-y-2">
            <label class="text-sm font-semibold text-slate-700">Project Label</label>
            <input
              data-label-input
              type="text"
              [value]="labelQuery()"
              (input)="labelQuery.set($any($event.target).value)"
              placeholder="Type a label name..."
              list="label-suggestions"
              class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
            />
            <datalist id="label-suggestions">
              @for (label of labels(); track label.id) {
                <option [value]="label.name"></option>
              }
            </datalist>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-6 py-5 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
          <button
            data-cancel
            type="button"
            (click)="cancelled.emit()"
            class="px-5 py-2.5 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
          >Cancel</button>
          <button
            data-submit
            type="button"
            (click)="onSubmit()"
            class="px-6 py-2.5 rounded-lg text-sm font-semibold bg-primary text-white hover:bg-primary/90 transition-all flex items-center gap-2"
          >
            <span class="material-symbols-outlined text-[18px]">add_task</span>
            Create Task
          </button>
        </div>
      </div>
    </div>
  `,
})
export class TaskModalComponent {
  readonly labels = input<Label[]>([]);
  readonly created = output<TaskCreateFields>();
  readonly cancelled = output<void>();

  readonly title = signal('');
  readonly description = signal('');
  readonly dueDate = signal('');
  readonly priority = signal<'' | 'low' | 'medium' | 'high'>('');
  readonly labelQuery = signal('');
  readonly validationError = signal('');

  private readonly matchedLabel = computed(() =>
    this.labels().find(
      (l) => l.name.toLowerCase() === this.labelQuery().toLowerCase().trim(),
    ),
  );

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cancelled.emit();
  }

  onSubmit(): void {
    const trimmedTitle = this.title().trim();
    if (!trimmedTitle) {
      this.validationError.set('Title is required.');
      return;
    }

    const matched = this.matchedLabel();
    const labelQuery = this.labelQuery().trim();

    this.created.emit({
      title: trimmedTitle,
      description: this.description(),
      due_date: this.dueDate(),
      priority: this.priority(),
      labelId: matched ? matched.id : '',
      isNewLabel: !matched && labelQuery.length > 0,
      newLabelName: !matched ? labelQuery : '',
    });
  }
}
