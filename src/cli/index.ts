import { Command } from "commander";
import { OmniFocusClient } from "../omnifocus/client.js";
import { isOmniFocusRunning } from "../omnifocus/executor.js";
import { NotRunningError } from "../utils/errors.js";
import { formatError } from "./output.js";
import { mapErrorToExitCode } from "./exit-codes.js";
import { registerAllCommands } from "./commands/index.js";
import { dryRunClient } from "./dry-run.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "../../package.json"), "utf8"));

const realClient = new OmniFocusClient();
export const program = new Command();

const client = new Proxy(realClient, {
  get(target, prop, receiver) {
    const opts = program.opts();
    const effectiveClient = opts.dryRun ? dryRunClient(realClient) : realClient;
    return Reflect.get(effectiveClient, prop, receiver);
  }
});

program
  .name("of")
  .description("OmniFocus CLI-MCP")
  // Commander 12 drops extra positionals silently (unquoted `of add Buy milk`
  // created "Buy"). Fail loudly instead. Set before registerAllCommands below:
  // subcommands copy this setting when they are created.
  .allowExcessArguments(false)
  .version(pkg.version)
  .option("--json", "Emit JSON to stdout")
  .option("--pretty", "Pretty-print JSON output")
  .option("-q, --quiet", "Emit only IDs on success")
  .option("--dry-run", "Show what would happen without making changes")
  .option("--no-preflight", "Skip OmniFocus connection check")
  .option("--schema <version>", "Specify JSON schema version", "1.0");

// Preflight hook
const PREFLIGHT_BYPASS = new Set(["completion", "help"]);

program.hook("preAction", async (thisCommand, actionCommand) => {
  const opts = thisCommand.opts();

  if (opts.preflight === false) return;
  if (PREFLIGHT_BYPASS.has(actionCommand.name())) return;

  try {
    const running = await isOmniFocusRunning();
    if (!running) {
      throw new NotRunningError();
    }
  } catch (err) {
    formatError(err, opts);
    process.exit(mapErrorToExitCode(err));
  }
});

// Register all generated commands
registerAllCommands(program, client);
