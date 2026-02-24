import { Injectable, inject, signal } from '@angular/core';
import { PocketBaseService } from '../pocketbase.service';
import { Label } from './label';

@Injectable({ providedIn: 'root' })
export class LabelService {
  private readonly pb = inject(PocketBaseService).client;
  readonly _labels = signal<Label[]>([]);
  readonly labels = this._labels.asReadonly();

  async load(): Promise<void> {
    const result = await this.pb.collection('labels').getList(1, 200, {});
    this._labels.set(result.items as unknown as Label[]);
  }

  async create(name: string, colour: string): Promise<Label> {
    const label = await this.pb
      .collection('labels')
      .create({ name, colour, owner: this.pb.authStore.record!.id }) as unknown as Label;
    this._labels.update((labels) => [...labels, label]);
    return label;
  }

  labelById(id: string): Label | undefined {
    return this.labels().find((l) => l.id === id);
  }
}
