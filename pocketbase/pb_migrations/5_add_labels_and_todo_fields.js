migrate(
  (app) => {
    const usersId = app.findCollectionByNameOrId('users').id;

    const labels = new Collection({
      name: 'labels',
      type: 'base',
      fields: [
        { type: 'text', name: 'name', required: true, max: 50 },
        { type: 'text', name: 'colour', required: true },
        {
          type: 'relation',
          name: 'owner',
          required: true,
          collectionId: usersId,
          maxSelect: 1,
          cascadeDelete: true,
        },
      ],
    });
    labels.listRule = 'owner = @request.auth.id';
    labels.viewRule = 'owner = @request.auth.id';
    labels.createRule = '@request.auth.id != ""';
    labels.updateRule = 'owner = @request.auth.id';
    labels.deleteRule = 'owner = @request.auth.id';
    app.save(labels);

    const todos = app.findCollectionByNameOrId('todos');
    const labelsId = app.findCollectionByNameOrId('labels').id;

    todos.fields.add(new TextField({ name: 'description', required: false, max: 2000 }));
    // Format: YYYY-MM-DD. Not using PocketBase date type to avoid timezone complications for date-only comparison.
    todos.fields.add(new TextField({ name: 'due_date', required: false }));
    todos.fields.add(new SelectField({ name: 'priority', required: false, maxSelect: 1, values: ['low', 'medium', 'high'] }));
    todos.fields.add(new RelationField({
      name: 'label',
      required: false,
      collectionId: labelsId,
      maxSelect: 1,
      cascadeDelete: false,
    }));

    app.save(todos);
  },
  (app) => {
    const todos = app.findCollectionByNameOrId('todos');
    todos.fields.removeByName('description');
    todos.fields.removeByName('due_date');
    todos.fields.removeByName('priority');
    todos.fields.removeByName('label');
    app.save(todos);

    const labels = app.findCollectionByNameOrId('labels');
    app.delete(labels);
  },
);
