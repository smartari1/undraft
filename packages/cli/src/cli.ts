import { loginCommand } from './commands/login.js';
import { logoutCommand } from './commands/logout.js';
import { whoamiCommand } from './commands/whoami.js';
import { publishCommand } from './commands/publish.js';
import { listCommand } from './commands/list.js';
import { deleteCommand } from './commands/delete.js';
import { openCommand } from './commands/open.js';
import type { GlobalFlags } from './lib/output.js';

const PKG_VERSION = '0.0.1';

const HELP = `undraft — publish HTML and SPAs to shareable undraft.page URLs.

USAGE
  undraft <command> [options]

COMMANDS
  login                   Authorize this terminal (device-code flow, one-time)
  logout                  Clear local credentials
  whoami                  Show the signed-in account

  publish [path]          Publish a file, directory, zip, or stdin. Returns a URL.
                          Re-running in the same directory pushes a new version.
  list                    List your projects
  delete <slug>           Delete a project (prompts unless --yes)
  open [slug]             Open a project's URL in the browser
GLOBAL OPTIONS
  --json                  Machine-readable output on stdout
  --verbose               Human-readable progress to stderr
  --api-url <url>         Override the API base URL (also: UNDRAFT_API_URL)
  --yes                   Skip confirmation prompts
  --help                  Show this help
  --version               Show CLI version

PUBLISH OPTIONS
  --slug <slug>           Use (or create) a specific slug
  --name <name>           Project display name (only used when creating)
  --title <title>         Version title

EXAMPLES
  echo "<h1>hi</h1>" | undraft publish
  undraft publish ./site/
  undraft publish ./build.zip
  undraft publish            # republish the project pinned in this directory
  undraft list
`;

function parseGlobalFlags(argv: string[]): { flags: GlobalFlags; rest: string[] } {
  const flags: GlobalFlags = {
    json: false,
    verbose: false,
    yes: false,
    help: false,
    version: false,
  };
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') flags.json = true;
    else if (a === '--verbose' || a === '-v') flags.verbose = true;
    else if (a === '--yes' || a === '-y') flags.yes = true;
    else if (a === '--help' || a === '-h') flags.help = true;
    else if (a === '--version' || a === '-V') flags.version = true;
    else if (a === '--api-url') flags.apiUrl = argv[++i];
    else rest.push(a);
  }
  return { flags, rest };
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const { flags, rest } = parseGlobalFlags(argv);

  if (flags.version) {
    process.stdout.write(`${PKG_VERSION}\n`);
    return 0;
  }
  if (flags.help || rest.length === 0) {
    process.stdout.write(HELP);
    return 0;
  }

  const [cmd, ...commandArgs] = rest;

  switch (cmd) {
    case 'login':    return loginCommand(flags, commandArgs);
    case 'logout':   return logoutCommand(flags);
    case 'whoami':   return whoamiCommand(flags);
    case 'publish':  return publishCommand(flags, commandArgs);
    case 'list':     return listCommand(flags);
    case 'delete':   return deleteCommand(flags, commandArgs);
    case 'open':     return openCommand(flags, commandArgs);
    case 'help':     process.stdout.write(HELP); return 0;
    default:
      process.stderr.write(`Unknown command: ${cmd}\nRun \`undraft --help\` for usage.\n`);
      return 1;
  }
}

main().then((code) => process.exit(code)).catch((err) => {
  process.stderr.write(`✗ ${err?.message || String(err)}\n`);
  process.exit(1);
});
