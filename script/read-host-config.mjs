import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

try {
  const config = parse(readFileSync(process.argv[2], 'utf8'));
  if (config?.public_ip !== undefined) {
    throw new Error('Place public_ip under network in host.yaml');
  }
  const host = config?.network?.public_ip;
  if (host !== undefined && (typeof host !== 'string' || /[^A-Za-z0-9.-]/.test(host))) {
    throw new Error('Invalid network.public_ip in host.yaml');
  }
  process.stdout.write(host ?? '');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
