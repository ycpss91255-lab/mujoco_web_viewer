import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export async function startRuntime(image, name, env, docker = args => exec('docker', args, { env })) {
  const { stdout } = await docker([
    'create', '--network', 'host', '--name', name, '--label', `owner=${env.VIEWER_E2E_OWNER || 'mujoco_web_viewer'}`,
    '-e', 'MJ_WS_HOST', '-e', 'MJ_WS_PORT', '-e', 'MJ_WS_AUTH_KEY', '-e', 'SERVE_PORT', image,
  ]);
  const id = stdout.trim();
  const remove = () => docker(['rm', '--force', id]);
  try {
    await docker(['start', id]);
  } catch (error) {
    await remove();
    throw error;
  }
  return {
    async close() {
      try {
        const logs = await docker(['logs', id]);
        if (logs.stdout) process.stdout.write(logs.stdout);
        if (logs.stderr) process.stderr.write(logs.stderr);
      } finally {
        await remove();
      }
    },
  };
}
