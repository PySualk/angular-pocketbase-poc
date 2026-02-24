onBootstrap((e) => {
  e.next();

  const required = {
    endpoint: $os.getenv('PB_BACKUP_S3_ENDPOINT'),
    bucket: $os.getenv('PB_BACKUP_S3_BUCKET'),
    region: $os.getenv('PB_BACKUP_S3_REGION'),
    accessKey: $os.getenv('PB_BACKUP_S3_ACCESS_KEY'),
    secret: $os.getenv('PB_BACKUP_S3_SECRET'),
  };

  const missing = Object.entries(required)
    .filter(([, v]) => !v)
    .map(([k]) => `PB_BACKUP_S3_${k.replace('accessKey', 'ACCESS_KEY').toUpperCase()}`);

  const settings = e.app.settings();

  if (missing.length > 0) {
    if (missing.length < Object.keys(required).length) {
      // Partial config — warn about each missing var
      for (const name of missing) {
        console.warn(`[configure-backups] missing env var ${name} — backups disabled`);
      }
    }
    settings.backups.s3.enabled = false;
    e.app.save(settings);
    return;
  }

  settings.backups.s3.enabled = true;
  settings.backups.s3.endpoint = required.endpoint;
  settings.backups.s3.bucket = required.bucket;
  settings.backups.s3.region = required.region;
  settings.backups.s3.accessKey = required.accessKey;
  settings.backups.s3.secret = required.secret;
  settings.backups.s3.forcePathStyle = true;

  const cron = $os.getenv('PB_BACKUP_CRON');
  if (cron !== undefined) {
    settings.backups.cron = cron;
  }

  const maxKeep = $os.getenv('PB_BACKUP_CRON_MAX_KEEP');
  if (maxKeep) {
    settings.backups.cronMaxKeep = parseInt(maxKeep, 10);
  }

  e.app.save(settings);
});
