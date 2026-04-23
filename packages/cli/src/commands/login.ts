import { spawn } from 'child_process';
import { platform } from 'os';
import { requestDeviceCode, pollDeviceToken } from '../lib/api-client.js';
import { readGlobalConfig, writeGlobalConfig, resolveApiUrl } from '../lib/config.js';
import { logInfo, logErr, printJson, type GlobalFlags } from '../lib/output.js';

export async function loginCommand(flags: GlobalFlags, rest: string[]): Promise<number> {
  const noBrowser = rest.includes('--no-browser');
  const apiUrl = resolveApiUrl(flags.apiUrl, null, readGlobalConfig());

  const existing = readGlobalConfig();
  if (existing?.token && !rest.includes('--force')) {
    logInfo(`Already logged in${existing.email ? ` as ${existing.email}` : ''}. Use --force to re-auth.`, flags);
    if (flags.json) printJson({ status: 'already_logged_in', email: existing.email });
    return 0;
  }

  let code;
  try {
    code = await requestDeviceCode(apiUrl);
  } catch (err: any) {
    logErr(`✗ Could not reach ${apiUrl}: ${err.message}`);
    return 5;
  }

  if (flags.json) {
    printJson({
      status: 'awaiting_authorization',
      user_code: code.user_code,
      verification_uri: code.verification_uri,
      verification_uri_complete: code.verification_uri_complete,
    });
  } else {
    logInfo(``, flags);
    logInfo(`  Visit: ${code.verification_uri_complete}`, flags);
    logInfo(`  Code:  ${code.user_code}`, flags);
    logInfo(``, flags);
    logInfo(`Waiting for authorization...`, flags);
  }

  if (!noBrowser && !flags.json) {
    openBrowser(code.verification_uri_complete);
  }

  const deadline = Date.now() + code.expires_in * 1000;
  let interval = Math.max(1, code.interval) * 1000;

  while (Date.now() < deadline) {
    await sleep(interval);
    const result = await pollDeviceToken(apiUrl, code.device_code);
    if (result.token) {
      const whoami = await fetchWhoami(apiUrl, result.token);
      writeGlobalConfig({
        token: result.token,
        email: whoami?.email,
        apiUrl,
      });
      if (flags.json) {
        printJson({ status: 'ok', email: whoami?.email });
      } else {
        logInfo(`✓ Logged in${whoami?.email ? ` as ${whoami.email}` : ''}`, flags);
      }
      return 0;
    }
    if (result.error === 'slow_down') {
      interval = Math.min(interval * 2, 10_000);
      continue;
    }
    if (result.error === 'authorization_pending') {
      continue;
    }
    if (result.error === 'expired_token') {
      logErr(`✗ Code expired. Run \`undraft login\` again.`);
      return 2;
    }
    // Unknown error — keep polling briefly; hard-fail only on expired.
  }

  logErr(`✗ Timed out waiting for authorization.`);
  return 2;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWhoami(apiUrl: string, token: string): Promise<{ email: string } | null> {
  try {
    const res = await fetch(`${apiUrl}/api/v1/whoami`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

function openBrowser(url: string): void {
  const cmd = platform() === 'darwin' ? 'open' : platform() === 'win32' ? 'start' : 'xdg-open';
  try {
    spawn(cmd, [url], { stdio: 'ignore', detached: true }).unref();
  } catch {
    // Silently ignore — user can click the link we already printed.
  }
}
