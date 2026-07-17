#!/usr/bin/env node
// Windows doesn't propagate Ctrl+C down a process tree the way POSIX does, and
// npm always shells the "dev" script out through cmd.exe, so `next dev` and its
// Turbopack worker processes can survive after you stop the top-level command.
// This wrapper force-kills the whole tree on exit so nothing lingers on the port.
const { spawn, execSync } = require('child_process');

const isWindows = process.platform === 'win32';
const cmd = process.argv.slice(2).join(' ') || 'next dev';

const child = spawn(cmd, {
  stdio: 'inherit',
  shell: true,
  detached: !isWindows,
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (isWindows) {
    try { execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' }); } catch {}
  } else {
    try { process.kill(-child.pid, 'SIGTERM'); } catch {}
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
child.on('exit', (code) => process.exit(code ?? 0));
