import { createInterface } from 'readline';
import { ApiClient, ApiError } from '../lib/api-client.js';
import {
  readGlobalConfig,
  readProjectPin,
  deleteProjectPin,
  resolveApiUrl,
} from '../lib/config.js';
import { printJson, logInfo, logErr, formatApiError, type GlobalFlags } from '../lib/output.js';

async function confirm(question: string): Promise<boolean> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    rl.question(`${question} `, (answer) => {
      rl.close();
      resolve(/^y(es)?$/i.test(answer.trim()));
    });
  });
}

export async function deleteCommand(flags: GlobalFlags, rest: string[]): Promise<number> {
  const slug = rest.find((a) => !a.startsWith('-'));
  if (!slug) {
    logErr('Usage: undraft delete <slug> [--yes]');
    return 1;
  }

  const config = readGlobalConfig();
  if (!config?.token) {
    logErr('✗ Not logged in. Run `undraft login`.');
    return 2;
  }

  const apiUrl = resolveApiUrl(flags.apiUrl, null, config);
  const client = new ApiClient(apiUrl, config.token);

  if (!flags.yes) {
    const ok = await confirm(`Delete project "${slug}"? Type "y" to confirm:`);
    if (!ok) {
      logInfo('Cancelled.', flags);
      return 0;
    }
  }

  try {
    await client.deleteProject(slug);
    const pin = readProjectPin();
    if (pin?.slug === slug) deleteProjectPin();

    if (flags.json) {
      printJson({ ok: true, slug });
    } else {
      logInfo(`✓ Deleted ${slug}`, flags);
    }
    return 0;
  } catch (err) {
    if (err instanceof ApiError) {
      logErr(formatApiError({ status: err.status, code: err.code, message: err.message, body: err.body }));
      return err.status === 401 ? 2 : 1;
    }
    logErr(`✗ ${(err as Error).message}`);
    return 5;
  }
}
