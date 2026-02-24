export interface Todo {
  id: string;
  title: string;
  completed: boolean;
  description: string;
  due_date: string;
  priority: '' | 'low' | 'medium' | 'high';
  label: string;
  created: string;
  updated: string;
}

export type ActiveView = 'today' | 'upcoming' | 'all' | 'completed';
