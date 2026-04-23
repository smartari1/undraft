import { ApiClient, ApiError } from '../lib/api-client.js';
import { readGlobalConfig, resolveApiUrl } from '../lib/config.js';
import { printJson, logErr, formatApiError, type GlobalFlags } from '../lib/output.js';

export async function listCommand(flags: GlobalFlags): Promise<number> {
  const config = readGlobalConfig();
  if (!config?.token) {
    logErr('✗ Not logged in. Run `undraft login`.');
    return 2;
  }
  const apiUrl = resolveApiUrl(flags.apiUrl, null, config);
  const client = new ApiClient(apiUrl, config.token);

  try {
    const { projects } = await client.listProjects();
    if (flags.json) {
      printJson({ projects });
      return 0;
    }
    if (projects.length === 0) {
      process.stderr.write('No projects yet. Try: undraft publish <file-or-dir>\n');
      return 0;
    }
    const nameWidth = Math.max(...projects.map((p) => p.name.length), 4);
    const slugWidth = Math.max(...projects.map((p) => p.slug.length), 4);
    for (const p of projects) {
      const line = `${p.name.padEnd(nameWidth)}  ${p.slug.padEnd(slugWidth)}  ${p.url}\n`;
      process.stdout.write(line);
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
