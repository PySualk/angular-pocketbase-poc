# Containers: PocketBase + Mailpit
docker_compose('docker-compose.yml')

# Rebuild PocketBase image when migrations, Dockerfile, or entrypoint change
docker_build(
    'angular-pocketbase-poc_pocketbase',
    context='./pocketbase',
    dockerfile='./pocketbase/Dockerfile',
)

# Angular dev server — ng serve handles its own hot reload for src/
# Only watch config files here; restarting ng serve for src/ changes is handled internally
local_resource(
    'angular',
    serve_cmd='npm start',
    deps=[
        'angular.json',
        'tsconfig.json',
        'tsconfig.app.json',
        '.postcssrc.json',
        'package.json',
    ],
    links=[link('http://localhost:4200', 'Angular App')],
    labels=['frontend'],
)

# Annotate docker-compose resources with labels and quick-links
dc_resource('pocketbase', labels=['backend'], links=[
    link('http://localhost:8080/_/', 'PocketBase Admin'),
])
dc_resource('mailpit', labels=['backend'], links=[
    link('http://localhost:8025', 'Mailpit UI'),
])
dc_resource('rustfs', labels=['backend'], links=[
    link('http://localhost:9001/rustfs/console/index.html', 'RustFS Console'),
    link('http://localhost:9000', 'RustFS S3 API'),
])
dc_resource('rustfs-init', labels=['backend'])
