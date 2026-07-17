#!/usr/bin/env node
// Safety net for `npm run dev` leaving orphaned Next.js/Turbopack processes on
// Windows. Finds whatever is listening on the dev port and force-kills its
// whole process tree, regardless of how it ended up detached.
const { execSync } = require('child_process');

const port = process.argv[2] || '3000';
const isWindows = process.platform === 'win32';

if (isWindows) {
  let out = '';
  try {
    out = execSync(`netstat -ano | findstr :${port}`).toString();
  } catch {
    console.log(`Nothing listening on port ${port}.`);
    process.exit(0);
  }
  const pids = new Set(
    out
      .split('\n')
      .map((line) => line.trim().split(/\s+/).pop())
      .filter((pid) => pid && /^\d+$/.test(pid))
  );
  if (pids.size === 0) {
    console.log(`Nothing listening on port ${port}.`);
    process.exit(0);
  }
  for (const pid of pids) {
    try {
      execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' });
      console.log(`Killed process tree for PID ${pid} (port ${port}).`);
    } catch {}
  }
} else {
  try {
    execSync(`lsof -ti tcp:${port} | xargs -r kill -9`, { stdio: 'ignore' });
    console.log(`Killed whatever was on port ${port}.`);
  } catch {
    console.log(`Nothing listening on port ${port}.`);
  }
}
