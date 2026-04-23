import { spawn } from 'child_process';
import { platform } from 'os';
import { readGlobalConfig, readProjectPin, resolveApiUrl } from '../lib/config.js';
import { ApiClient, ApiError } from '../lib/api-client.js';
import { logErr, logInfo, printJson, formatApiError, type GlobalFlags } from '../lib/output.js';

export async function openCommand(flags: GlobalFlags, rest: string[]): Promise<number> {
  const slugArg = rest.find((a) => !a.startsWith('-'));
  const pin = readProjectPin();
  const config = readGlobalConfig();
  const apiUrl = resolveApiUrl(flags.apiUrl, pin, config);

  let url: string | null = null;
  const slug = slugArg || pin?.slug;
  if (!slug) {
    logErr('No project specified. Pass a slug or run from a directory with .undraft/project.');
    return 1;
  }

  if (!config?.token) {
    url = `${apiUrl}/project/${slug}`;
  } else {
    try {
      const { project } = await new ApiClient(apiUrl, config.token).getProject(slug);
      url = project.url;
    } catch (err) {
      if (err instanceof ApiError) {
        logErr(formatApiError({ status: err.status, code: err.code, message: err.message, body: err.body }));
        return err.status === 401 ? 2 : 1;
      }
      url = `${apiUrl}/project/${slug}`;
    }
  }

  if (flags.json) {
    printJson({ url });
    return 0;
  }

  logInfo(`Opening ${url}`, flags);
  const cmd = platform() === 'darwin' ? 'open' : platform() === 'win32' ? 'start' : 'xdg-open';
  try {
    spawn(cmd, [url], { stdio: 'ignore', detached: true }).unref();
  } catch {
    process.stdout.write(`${url}\n`);
  }
  return 0;
}
