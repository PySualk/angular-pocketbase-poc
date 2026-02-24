import { TestBed } from '@angular/core/testing';
import { PocketBaseService } from '../pocketbase.service';
import { LabelService } from './label.service';
import { Label } from './label';

const makeLabel = (overrides: Partial<Label> = {}): Label => ({
  id: 'lbl1',
  name: 'Work',
  colour: '#3b82f6',
  created: '2026-02-24T10:00:00.000Z',
  updated: '2026-02-24T10:00:00.000Z',
  ...overrides,
});

const makeCollectionApi = (overrides: Record<string, unknown> = {}) => ({
  getList: vi.fn().mockResolvedValue({ items: [] }),
  create: vi.fn().mockResolvedValue(makeLabel()),
  ...overrides,
});

const makeAuthStore = (userId = 'user1') => ({
  record: { id: userId },
});

describe('LabelService', () => {
  let service: LabelService;
  let collectionSpy: ReturnType<typeof vi.fn>;
  let collectionApi: ReturnType<typeof makeCollectionApi>;
  let authStore: ReturnType<typeof makeAuthStore>;

  beforeEach(() => {
    collectionApi = makeCollectionApi();
    collectionSpy = vi.fn().mockReturnValue(collectionApi);
    authStore = makeAuthStore();

    TestBed.configureTestingModule({
      providers: [
        LabelService,
        {
          provide: PocketBaseService,
          useValue: { client: { collection: collectionSpy, authStore } },
        },
      ],
    });
    service = TestBed.inject(LabelService);
  });

  describe('initial state', () => {
    it('should have empty labels signal on init', () => {
      expect(service.labels()).toEqual([]);
    });
  });

  describe('load()', () => {
    it('should call pb.collection("labels").getList and populate the labels signal', async () => {
      const labels = [makeLabel({ id: 'l1', name: 'Work' }), makeLabel({ id: 'l2', name: 'Personal' })];
      const api = makeCollectionApi({ getList: vi.fn().mockResolvedValue({ items: labels }) });
      collectionSpy.mockReturnValue(api);

      await service.load();

      expect(collectionSpy).toHaveBeenCalledWith('labels');
      expect(service.labels().length).toBe(2);
      expect(service.labels()[0].name).toBe('Work');
    });

    it('should throw on network error', async () => {
      const api = makeCollectionApi({ getList: vi.fn().mockRejectedValue(new Error('network error')) });
      collectionSpy.mockReturnValue(api);

      await expect(service.load()).rejects.toThrow();
    });
  });

  describe('create()', () => {
    it('should call pb.collection("labels").create with name, colour, and owner', async () => {
      const created = makeLabel({ id: 'new1', name: 'Personal', colour: '#10b981' });
      const createFn = vi.fn().mockResolvedValue(created);
      const api = makeCollectionApi({ create: createFn });
      collectionSpy.mockReturnValue(api);

      const result = await service.create('Personal', '#10b981');

      expect(collectionSpy).toHaveBeenCalledWith('labels');
      expect(createFn).toHaveBeenCalledWith({ name: 'Personal', colour: '#10b981', owner: 'user1' });
      expect(result.id).toBe('new1');
    });

    it('should append the new label to the labels signal', async () => {
      const existing = makeLabel({ id: 'l1', name: 'Work' });
      service['_labels'].set([existing]);
      const newLabel = makeLabel({ id: 'l2', name: 'Personal' });
      const api = makeCollectionApi({ create: vi.fn().mockResolvedValue(newLabel) });
      collectionSpy.mockReturnValue(api);

      await service.create('Personal', '#10b981');

      expect(service.labels().length).toBe(2);
      expect(service.labels()[1].id).toBe('l2');
    });
  });

  describe('labelById()', () => {
    it('should return the label with the matching id', () => {
      const label = makeLabel({ id: 'lbl42', name: 'Urgent' });
      service['_labels'].set([label]);

      expect(service.labelById('lbl42')).toEqual(label);
    });

    it('should return undefined when no label matches', () => {
      service['_labels'].set([makeLabel({ id: 'l1' })]);

      expect(service.labelById('nonexistent')).toBeUndefined();
    });
  });
});
