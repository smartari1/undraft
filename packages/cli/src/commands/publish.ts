import { ApiClient, ApiError } from '../lib/api-client.js';
import {
  readGlobalConfig,
  readProjectPin,
  writeProjectPin,
  resolveApiUrl,
} from '../lib/config.js';
import { resolvePayload, toFormData, humanBytes } from '../lib/payload.js';
import {
  printJson,
  printUrl,
  logInfo,
  logErr,
  formatApiError,
  type GlobalFlags,
} from '../lib/output.js';

export type PublishArgs = {
  path?: string;
  slug?: string;
  name?: string;
  title?: string;
};

function parsePublishArgs(argv: string[]): PublishArgs {
  const out: PublishArgs = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--slug') out.slug = argv[++i];
    else if (a === '--name') out.name = argv[++i];
    else if (a === '--title') out.title = argv[++i];
    else if (!a.startsWith('-') || a === '-') out.path = a;
  }
  return out;
}

export async function publishCommand(flags: GlobalFlags, rest: string[]): Promise<number> {
  const args = parsePublishArgs(rest);

  const config = readGlobalConfig();
  if (!config?.token) {
    logErr('✗ Not logged in. Run `undraft login`.');
    return 2;
  }

  const pin = readProjectPin();
  const apiUrl = resolveApiUrl(flags.apiUrl, pin, config);
  const client = new ApiClient(apiUrl, config.token);

  let payload;
  try {
    payload = await resolvePayload(args.path);
  } catch (err) {
    logErr(`✗ ${(err as Error).message}`);
    return 1;
  }

  logInfo(`Packaging ${payload.reportLabel}…`, flags);

  // Slug resolution: --slug > pin > none
  const slugFromPin = !args.slug && pin?.slug;
  const slug = args.slug || slugFromPin || undefined;
  const pushToExisting = !!slugFromPin;

  const form = toFormData(payload, {
    name: args.name,
    slug: args.slug, // pin slugs go through the :slug/versions path, not the body
    title: args.title,
  });

  logInfo(`Uploading to ${apiUrl}…`, flags);

  try {
    const res = await client.publish({
      body: form,
      slug: pushToExisting ? pin!.slug : undefined,
      toExistingSlug: pushToExisting,
    });

    // New project → pin in cwd (unless we just pushed a version to an existing pin)
    if (res.created) {
      try {
        writeProjectPin({ slug: res.slug, projectId: res.projectId, apiUrl });
      } catch {
        // non-fatal — surface via --verbose only
        logInfo(`(could not write .undraft/project — re-runs will create new projects)`, flags);
      }
    }

    if (flags.json) {
      printJson(res);
    } else if (flags.verbose) {
      logInfo(`✓ Published  ${res.url} (v${res.versionNumber})`, flags);
      logInfo(`  Re-publish: undraft publish   (from this directory)`, flags);
      logInfo(`  Stats:      undraft analytics ${res.slug}`, flags);
      printUrl(res.url);
    } else {
      printUrl(res.url);
    }
    return 0;
  } catch (err) {
    if (err instanceof ApiError) {
      logErr(formatApiError({ status: err.status, code: err.code, message: err.message, body: err.body }));
      if (err.status === 401) return 2;
      if (err.code?.startsWith('PLAN_LIMIT')) return 3;
      if (err.code === 'SLUG_CONFLICT') return 4;
      return 1;
    }
    logErr(`✗ ${(err as Error).message}`);
    return 5;
  }
}
