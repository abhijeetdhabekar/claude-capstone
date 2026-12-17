// Claude Code PreToolUse hook: blocks access to secret files and secret environment variables.
// Do not add actual credential values to this script.
const fs = require("node:fs");

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: reason
    }
  }));
}

const B = String.raw`(?:^|[\s"'\`=:/\\])`;
const E = String.raw`(?=$|[\s"'\`/\\*])`;
const SECRET_PATH_PATTERNS = [
  new RegExp(`${B}\\.env(?:\\.[\\w.-]+)?${E}`, "i"),
  new RegExp(`${B}\\.npmrc${E}`, "i"),
  new RegExp(`${B}\\.pypirc${E}`, "i"),
  new RegExp(`${B}\\.netrc${E}`, "i"),
  new RegExp(`${B}credentials?\\.(?:json|ya?ml|xml|txt)${E}`, "i"),
  new RegExp(`${B}secrets?\\.(?:json|ya?ml|xml|txt)${E}`, "i"),
  new RegExp(`${B}(?:id_rsa|id_ed25519|id_ecdsa)(?:\\.pub)?${E}`, "i"),
  new RegExp(`${B}[^\\\\/\\s"'\`]+\\.pem${E}`, "i"),
  new RegExp(`${B}[^\\\\/\\s"'\`]+\\.(?:p12|pfx|key)${E}`, "i"),
  new RegExp(`${B}\\.aws[\\\\/]credentials${E}`, "i"),
  new RegExp(`${B}\\.ssh[\\\\/](?!known_hosts|authorized_keys)[^\\\\/\\s"'\`]+`, "i"),
  new RegExp(`${B}\\.azure[\\\\/][^\\\\/\\s"'\`]+`, "i"),
  new RegExp(`${B}\\.docker[\\\\/]config\\.json${E}`, "i")
];

// Template files hold placeholders only and are meant to be committed.
const TEMPLATE_FILE = /\.env\.(?:example|sample|template)\b/gi;

// Matches a reference to a secret-named variable ($NAME, ${NAME}, $env:NAME, %NAME%, process.env.NAME),
// not the bare word, so commit messages or prose mentioning "token" are not blocked.
const NAME = String.raw`[A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|CLIENT_SECRET)[A-Z0-9_]*`;
const SECRET_ENV_REFERENCE = new RegExp(
  String.raw`(?:\$\{?(?:env:)?|%|process\.env\.|os\.environ\[?['"]?)${NAME}`,
  "i"
);

const ENV_DUMP_PATTERNS = [
  /\bprintenv\b/i,
  /(?:^|[;&|]\s*)env(?:\s|$)/i,
  /\bGet-ChildItem\s+Env:/i,
  /\bGet-Item\s+Env:/i,
  /\bgci\s+Env:/i
];

const SHELL_TOOLS = ["bash", "powershell"];

// Only fields that identify a target are checked, so file contents and search
// patterns that merely mention ".env" are not treated as access to it.
const TARGET_FIELDS = {
  read: ["file_path"],
  edit: ["file_path"],
  write: ["file_path"],
  notebookedit: ["notebook_path"],
  grep: ["path", "glob"],
  glob: ["path", "pattern"],
  bash: ["command"],
  powershell: ["command"]
};

try {
  const rawInput = fs.readFileSync(0, "utf8");
  if (!rawInput.trim()) throw new Error("Hook received empty input.");

  const event = JSON.parse(rawInput);
  const toolName = String(event.tool_name || "").toLowerCase();
  if (!toolName) throw new Error("Missing tool_name in hook event.");

  const fields = TARGET_FIELDS[toolName];
  if (!fields) {
    process.exit(0);
  }

  const input = event.tool_input || {};
  const targets = fields
    .map(field => input[field])
    .filter(value => typeof value === "string")
    .join("\n")
    .replace(TEMPLATE_FILE, "");

  if (SHELL_TOOLS.includes(toolName)) {
    if (ENV_DUMP_PATTERNS.some(pattern => pattern.test(targets))) {
      deny("Blocked: exposing process environment variables is not permitted.");
      process.exit(0);
    }
    if (SECRET_ENV_REFERENCE.test(targets)) {
      deny("Blocked: accessing secret environment variables is not permitted.");
      process.exit(0);
    }
  }

  if (SECRET_PATH_PATTERNS.some(pattern => pattern.test(targets))) {
    deny("Blocked: access to protected secret files is not permitted.");
    process.exit(0);
  }

  process.exit(0);
} catch (error) {
  // Fail closed if the security check cannot be completed.
  deny("Blocked: secret protection hook could not validate this tool request.");
}
