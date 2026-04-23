import { readGlobalConfig, deleteGlobalConfig } from '../lib/config.js';
import { printJson, logInfo, type GlobalFlags } from '../lib/output.js';

export async function logoutCommand(flags: GlobalFlags): Promise<number> {
  const existing = readGlobalConfig();
  deleteGlobalConfig();
  if (flags.json) {
    printJson({ status: 'ok' });
  } else if (existing?.email) {
    logInfo(`✓ Logged out (${existing.email})`, flags);
  } else {
    logInfo(`✓ Logged out`, flags);
  }
  return 0;
}
