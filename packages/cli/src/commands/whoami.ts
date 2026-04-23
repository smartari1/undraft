import { ApiClient, ApiError } from '../lib/api-client.js';
import { readGlobalConfig, resolveApiUrl } from '../lib/config.js';
import { printJson, logInfo, logErr, formatApiError, type GlobalFlags } from '../lib/output.js';

export async function whoamiCommand(flags: GlobalFlags): Promise<number> {
  const config = readGlobalConfig();
  if (!config?.token) {
    logErr('✗ Not logged in. Run `undraft login`.');
    return 2;
  }
  const apiUrl = resolveApiUrl(flags.apiUrl, null, config);
  const client = new ApiClient(apiUrl, config.token);

  try {
    const me = await client.whoami();
    if (flags.json) {
      printJson(me);
    } else {
      logInfo(`${me.email} (${me.plan})`, flags);
      if (!flags.verbose) process.stdout.write(`${me.email}\n`);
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
