import { Component, input, output } from '@angular/core';
import { Label } from '../label/label';
import { ActiveView } from './todo';

@Component({
  selector: 'app-sidebar',
  template: `
    <aside class="w-64 border-r border-slate-200 bg-white flex flex-col shrink-0">
      <div class="p-6 flex items-center gap-3">
        <div class="size-10 bg-primary rounded-lg flex items-center justify-center text-white">
          <span class="material-symbols-outlined">rocket_launch</span>
        </div>
        <div>
          <h1 class="font-bold text-lg leading-tight">Focus</h1>
          <p class="text-xs text-slate-500">Task Management</p>
        </div>
      </div>

      <nav class="flex-1 px-4 space-y-1">
        <a
          data-nav
          (click)="viewChange.emit('today')"
          [class.active-nav]="activeView() === 'today'"
          class="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
        >
          <span class="material-symbols-outlined">wb_sunny</span>
          <span class="text-sm font-medium">Today</span>
        </a>
        <a
          data-nav
          (click)="viewChange.emit('upcoming')"
          [class.active-nav]="activeView() === 'upcoming'"
          class="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
        >
          <span class="material-symbols-outlined">calendar_month</span>
          <span class="text-sm font-medium">Upcoming</span>
        </a>
        <a
          data-nav
          (click)="viewChange.emit('all')"
          [class.active-nav]="activeView() === 'all'"
          class="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
        >
          <span class="material-symbols-outlined">list_alt</span>
          <span class="text-sm font-medium">All Tasks</span>
        </a>
        <a
          data-nav
          (click)="viewChange.emit('completed')"
          [class.active-nav]="activeView() === 'completed'"
          class="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
        >
          <span class="material-symbols-outlined">check_circle</span>
          <span class="text-sm font-medium">Completed</span>
        </a>

        @if (labels().length > 0) {
          <div class="pt-8 pb-2 px-3">
            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Projects</p>
          </div>
          @for (label of labels(); track label.id) {
            <a
              data-nav
              class="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <span
                data-label-dot
                class="size-2 rounded-full shrink-0"
                [style.background-color]="label.colour"
              ></span>
              <span class="text-sm font-medium">{{ label.name }}</span>
            </a>
          }
        }
      </nav>
    </aside>
  `,
})
export class SidebarComponent {
  readonly activeView = input.required<ActiveView>();
  readonly labels = input<Label[]>([]);
  readonly viewChange = output<ActiveView>();
}
