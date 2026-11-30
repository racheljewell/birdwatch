#!/usr/bin/env node

(async () => {
  const path = await import('node:path');
  const { spawn, spawnSync } = await import('node:child_process');
  const projectRoot = path.resolve(__dirname, '..');
  const command = process.argv[2];

  if (!['start', 'stop'].includes(command)) {
    console.log('Usage: birdwatch <start|stop>');
    process.exit(command ? 1 : 0);
  }

  const composeArguments = command === 'start'
    ? ['compose', 'up', '--build', '-d']
    : ['compose', 'down'];
  const result = spawnSync('docker', composeArguments, {
    cwd: projectRoot,
    stdio: 'inherit',
  });

  if (result.error) {
    console.error('Unable to run Docker Compose. Make sure Docker is installed and running.');
    console.error(result.error.message);
    process.exit(1);
  }

  if (result.status === 0 && command === 'start') {
    const url = 'http://localhost:3000';
    const browserCommand = process.platform === 'darwin'
      ? 'open'
      : process.platform === 'win32'
        ? 'cmd'
        : 'xdg-open';
    const browserArguments = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
    const browser = spawn(browserCommand, browserArguments, { detached: true, stdio: 'ignore' });
    browser.on('error', () => {
      console.warn('Birdwatch started, but the browser could not be opened automatically.');
      console.warn('Open ' + url + ' manually.');
    });
    browser.unref();
  }

  process.exit(result.status ?? 1);
})();
