import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { CLI_METADATA } from "./cli-metadata.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.join(__dirname, "../../");

/**
 * Pure generator: { relativePath -> fileContent } for the reference docs.
 * Used by both emitReference (writes) and the drift check.
 */
export function generateReferenceFiles(): Record<string, string> {
  return {
    "cli-reference.md": generateHumanReference(),
    "cli-reference-llm.md": generateLLMReference(),
  };
}

export function emitReference() {
  const outputDir = PROJECT_ROOT;

  const humanRef = generateHumanReference();
  const llmRef = generateLLMReference();

  const humanPath = path.join(outputDir, "cli-reference.md");
  const llmPath = path.join(outputDir, "cli-reference-llm.md");

  // Write files, being careful not to let writing one overwrite the other if they are aliased
  // We use realpath to check if they point to the same location
  let humanRealPath = "";
  let llmRealPath = "";
  try { humanRealPath = fs.realpathSync(humanPath); } catch (e) {}
  try { llmRealPath = fs.realpathSync(llmPath); } catch (e) {}

  if (humanRealPath && humanRealPath === llmRealPath) {
    console.warn("Note: cli-reference.md and cli-reference-llm.md are aliases. Writing human reference to both.");
    fs.writeFileSync(humanRealPath, humanRef);
  } else {
    fs.writeFileSync(humanPath, humanRef);
    fs.writeFileSync(llmPath, llmRef);
  }
  
  console.log(`Reference docs emitted to ${outputDir}`);
}

const DATES_SECTION = `## Dates

Every date flag accepts these forms. Anything else is an error (exit 64) and nothing is created or changed, also with \`--dry-run\`.

| Form | Example | Meaning |
|------|---------|---------|
| Keyword | \`today\`, \`tomorrow\`, \`yesterday\`, \`next week\` | \`next week\` is seven days from today |
| Weekday | \`friday\`, \`fri\`, \`next friday\` | The first such day after today; \`next friday\` means the same as \`friday\` |
| Offset | \`+3d\`, \`-2w\`, \`+1m\`, \`-1y\` | Days, weeks, months or years from today |
| Date | \`2026-10-01\` | That day in local time |
| Timestamp | \`2026-10-01T09:30\`, \`"2026-10-01 09:30"\`, \`2026-10-01T09:30:00-07:00\` | Local time unless an offset or \`Z\` is given |

A date given without a time of day takes one from the flag:

| Flag | Time |
|------|------|
| \`--due\`, \`--defer\`, \`--planned\` | The default time OmniFocus uses for that field, read from your OmniFocus settings (factory defaults: due 5 p.m., defer midnight, planned 9 a.m.) |
| \`--due-before\` | End of that day |
| \`--due-after\` | Start of that day |
| \`--on\` | Noon, or the current time if the day is today |
| \`--at\` | End of that day; an offset such as \`+2d\` keeps the current time of day |

`;

function generateHumanReference(): string {
  let content = "---\ntitle: OmniFocus CLI-MCP Reference\n---\n\n# OmniFocus CLI-MCP Reference\n\n";
  content += "Auto-generated from CLI metadata.\n\n";
  content += DATES_SECTION;

  for (const [methodName, meta] of Object.entries(CLI_METADATA)) {
    if (meta.skip || !meta.commands) continue;

    for (const cmd of meta.commands) {
      content += `### \`of ${cmd.name}\`\n\n`;
      content += `${cmd.description}\n\n`;

      if (cmd.aliases) {
        content += `**Aliases:** ${cmd.aliases.map(a => `\`${a}\``).join(", ")}\n\n`;
      }

      if (cmd.positional) {
        content += "**Arguments:**\n\n";
        for (const pos of cmd.positional) {
          content += `- \`${pos.name}\` (${pos.type}): ${pos.description}\n`;
        }
        content += "\n";
      }

      if (cmd.flags) {
        content += "**Options:**\n\n";
        for (const flag of cmd.flags) {
          content += `- \`--${flag.long}\`${flag.short ? `, \`-${flag.short}\`` : ""} (${flag.type}): ${flag.description}\n`;
        }
        content += "\n";
      }

      if (cmd.examples) {
        content += "**Examples:**\n\n";
        for (const ex of cmd.examples) {
          content += "```bash\n" + ex + "\n```\n\n";
        }
      }
    }
  }

  content += SUPPORT_FOOTER;
  return content;
}

const SUPPORT_FOOTER = `---

## Support

If this project helps you manage OmniFocus from your terminal or build cool agents, consider buying me a coffee! It helps keep the updates coming.

<a href="https://paypal.me/2b3/5">
  <img src="https://img.shields.io/badge/Donate-PayPal-blue.svg" alt="Donate with PayPal" />
</a>

**[https://paypal.me/2b3/5](https://paypal.me/2b3/5)**

---

## License

MIT License - Created by [Ian Shen](https://github.com/2b3pro).
`;

function generateLLMReference(): string {
  // LLM variant is token-optimized
  let content = "---\ntitle: OmniFocus CLI-MCP LLM Reference\nformat: compact\n---\n\n# of CLI-MCP (OmniFocus 4 macOS)\n\n";
  content += "## Global Opts\n`--json` `--pretty` `-q/--quiet` `--dry-run` `--no-preflight` `-l/--limit N`\n\n";
  content += "## Dates\n`today` `tomorrow` `yesterday` `next week` `friday`/`fri` `+3d` `-2w` `+1m` `YYYY-MM-DD` `YYYY-MM-DDTHH:MM`\n";
  content += "No time given: due/defer/planned take your OmniFocus default time for that field; `--due-before` runs to the end of the day, `--due-after` starts it; `--on` is noon (now if today). A weekday is the first such day after today. Any other form is an error (exit 64), also with `--dry-run`.\n\n---\n\n";

  for (const [methodName, meta] of Object.entries(CLI_METADATA)) {
    if (meta.skip || !meta.commands) continue;

    for (const cmd of meta.commands) {
      content += `### \`of ${cmd.name}\`\n`;
      if (cmd.aliases) content += `ALIAS: ${cmd.aliases.map(a => `\`${a}\``).join(", ")}\n`;
      if (cmd.positional) {
        content += `ARGS: ${cmd.positional.map(p => `${p.name}${p.required ? "!" : ""}`).join(", ")}\n`;
      }
      if (cmd.flags) {
        content += `FLAGS: ${cmd.flags.map(f => `--${f.long}${f.short ? `|-${f.short}` : ""}`).join(", ")}\n`;
      }
      content += "\n";
    }
  }

  return content;
}
