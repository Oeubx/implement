#!/usr/bin/env node
/**
 * Repository, Documentation & Skill Verification Suite for `implement`.
 *
 * Usage:
 *   node scripts/verify-repo.mjs [--stage=1|2|3|auto] [--strict] [--check-unstaged]
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), "..");

const args = new Set(process.argv.slice(2));
const stageArg = process.argv.find((a) => a.startsWith("--stage="));
const requestedStage = stageArg ? stageArg.split("=")[1] : "auto";
const strictMode = args.has("--strict") || requestedStage === "3";
const checkUnstaged = args.has("--check-unstaged");

const errors = [];
const checksPassed = [];

function pass(label) {
  checksPassed.push(label);
}

function fail(label, detail) {
  errors.push({ label, detail });
}

function rel(absPath) {
  return path.relative(REPO_ROOT, absPath).replace(/\\/g, "/");
}

function exists(relPath) {
  return fs.existsSync(path.join(REPO_ROOT, relPath));
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), "utf8");
}

function walkFiles(dirAbs, predicate, acc = []) {
  if (!fs.existsSync(dirAbs)) return acc;
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, predicate, acc);
    } else if (predicate(full)) {
      acc.push(full);
    }
  }
  return acc;
}

/**
 * Strip fenced code blocks using CommonMark fence length/character rules,
 * returning { cleanLines, unclosedFence }.
 */
function analyzeMarkdownFences(content) {
  const lines = content.split(/\r?\n/);
  const nonCodeLines = [];
  let openChar = null;
  let openLen = 0;
  let openLine = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!openChar) {
      const m = line.match(/^\s*(`{3,}|~{3,})/);
      if (m) {
        openChar = m[1][0];
        openLen = m[1].length;
        openLine = i + 1;
        continue;
      }
      nonCodeLines.push({ lineNumber: i + 1, text: line });
    } else {
      const closeRe = new RegExp(`^\\s*${openChar}{${openLen},}\\s*$`);
      if (closeRe.test(line)) {
        openChar = null;
        openLen = 0;
        openLine = 0;
      }
    }
  }

  return {
    totalLines: lines.length,
    nonCodeLines,
    unclosedFence: openChar ? { char: openChar, len: openLen, line: openLine } : null,
  };
}

function verifyMarkdownFile(relPath, { allowPendingSkillLinks = false } = {}) {
  const absPath = path.join(REPO_ROOT, relPath);
  const content = readUtf8(relPath);
  if (!content.trim()) {
    fail(`Markdown non-empty: ${relPath}`, "File is empty.");
    return;
  }

  const { nonCodeLines, unclosedFence } = analyzeMarkdownFences(content);
  if (unclosedFence) {
    fail(
      `Markdown code fences: ${relPath}`,
      `Unclosed code fence (${unclosedFence.char.repeat(unclosedFence.len)}) opened at line ${unclosedFence.line}.`
    );
  } else {
    pass(`Markdown code fences balanced: ${relPath}`);
  }

  const linkRegex = /!?\[[^\]]*\]\(([^)]+)\)/g;
  let linkCount = 0;
  for (const { lineNumber, text } of nonCodeLines) {
    // Strip inline code spans before scanning links so examples inside backticks are ignored
    const stripped = text.replace(/`+[^`]*`+/g, "");
    let match;
    while ((match = linkRegex.exec(stripped)) !== null) {
      const rawTarget = match[1].trim().replace(/^<|>$/g, "").split(/\s+/)[0];
      if (
        !rawTarget ||
        rawTarget.startsWith("#") ||
        /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawTarget)
      ) {
        continue;
      }
      const targetWithoutAnchor = rawTarget.split("#")[0];
      if (!targetWithoutAnchor) continue;

      const resolved = path.resolve(path.dirname(absPath), targetWithoutAnchor);
      const resolvedRel = rel(resolved);
      if (
        allowPendingSkillLinks &&
        resolvedRel.startsWith("skills/implement") &&
        !exists("skills/implement")
      ) {
        continue;
      }
      if (!fs.existsSync(resolved)) {
        fail(
          `Markdown relative link: ${relPath}:${lineNumber}`,
          `Broken relative link "${rawTarget}" (expected "${resolvedRel}").`
        );
      } else {
        linkCount++;
      }
    }
  }
  pass(`Markdown links verified (${linkCount} local link(s)): ${relPath}`);
}

// ---------------------------------------------------------------------------
// 1. Stage 1 Checks: Repository Controls, Schemas & CI Configuration
// ---------------------------------------------------------------------------

const requiredStage1Files = [
  ".gitignore",
  ".gitattributes",
  ".editorconfig",
  "LICENSE",
  "plugin.json",
  ".agents/skills.json",
  ".github/workflows/ci.yml",
  ".github/PULL_REQUEST_TEMPLATE.md",
  ".github/CODEOWNERS",
  "scripts/verify-repo.mjs",
];

for (const f of requiredStage1Files) {
  if (!exists(f)) {
    fail(`Stage 1 file exists: ${f}`, `Missing required repository control file "${f}".`);
  } else if (!readUtf8(f).trim()) {
    fail(`Stage 1 file non-empty: ${f}`, `File "${f}" is empty.`);
  } else {
    pass(`Stage 1 file present: ${f}`);
  }
}

// Parse all JSON files in the repository
const jsonFiles = walkFiles(REPO_ROOT, (p) => p.endsWith(".json"));
for (const jf of jsonFiles) {
  const r = rel(jf);
  try {
    JSON.parse(fs.readFileSync(jf, "utf8"));
    pass(`Valid JSON syntax: ${r}`);
  } catch (err) {
    fail(`Valid JSON syntax: ${r}`, err.message);
  }
}

// Validate plugin.json against Antigravity plugin schema
if (exists("plugin.json")) {
  try {
    const plugin = JSON.parse(readUtf8("plugin.json"));
    const allowedKeys = new Set([
      "name",
      "displayName",
      "description",
      "version",
      "author",
      "homepage",
      "repository",
      "logo",
      "suggestedPrompts",
      "disabled",
    ]);
    const unknownKeys = Object.keys(plugin).filter((k) => !allowedKeys.has(k));
    if (unknownKeys.length > 0) {
      fail(
        "Antigravity plugin.json schema",
        `Unknown top-level keys (silently discarded by loader): ${unknownKeys.join(", ")}`
      );
    }
    if (typeof plugin.name !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(plugin.name)) {
      fail("plugin.json name", `"name" must be lowercase kebab-case, got "${plugin.name}".`);
    }
    if (typeof plugin.description !== "string" || plugin.description.trim().length < 20) {
      fail("plugin.json description", `"description" must be a descriptive sentence.`);
    }
    if (plugin.suggestedPrompts !== undefined) {
      if (
        !Array.isArray(plugin.suggestedPrompts) ||
        plugin.suggestedPrompts.length > 3 ||
        plugin.suggestedPrompts.some((p) => typeof p !== "string" || !p.trim())
      ) {
        fail(
          "plugin.json suggestedPrompts",
          `"suggestedPrompts" must be an array of 1 to 3 non-empty strings.`
        );
      }
    }
    if (plugin.logo !== undefined) {
      if (
        typeof plugin.logo !== "string" ||
        /^https?:\/\//i.test(plugin.logo) ||
        path.isAbsolute(plugin.logo) ||
        !exists(plugin.logo)
      ) {
        fail(
          "plugin.json logo",
          `"logo" must be an existing relative file path inside the plugin repository.`
        );
      }
    }
    pass("Antigravity plugin.json schema audit");
  } catch {
    // Syntax error already logged above
  }
}

// Validate .agents/skills.json
if (exists(".agents/skills.json")) {
  try {
    const skillsCfg = JSON.parse(readUtf8(".agents/skills.json"));
    const hasSkillsEntry =
      Array.isArray(skillsCfg.entries) &&
      skillsCfg.entries.some((e) => e && e.path === "skills");
    if (!hasSkillsEntry) {
      fail(
        ".agents/skills.json entries",
        `Expected { "entries": [{ "path": "skills" }] } in .agents/skills.json.`
      );
    } else {
      pass(".agents/skills.json schema audit");
    }
  } catch {
    // Syntax error already logged
  }
}

// Validate .gitignore protects .agents/implement.config.json
if (exists(".gitignore")) {
  const gitignore = readUtf8(".gitignore");
  if (!gitignore.includes(".agents/implement.config.json")) {
    fail(
      ".gitignore runtime override guard",
      `".gitignore" must ignore ".agents/implement.config.json" so local timestamps never leak.`
    );
  } else {
    pass(".gitignore protects .agents/implement.config.json");
  }
}

// Validate .github/workflows/ci.yml essentials
if (exists(".github/workflows/ci.yml")) {
  const ciYml = readUtf8(".github/workflows/ci.yml");
  const hasBranches = /branches:\s*\[.*main.*development.*\]/.test(ciYml) ||
    (ciYml.includes("main") && ciYml.includes("development"));
  const runsVerifier = ciYml.includes("node scripts/verify-repo.mjs");
  if (!hasBranches || !runsVerifier) {
    fail(
      ".github/workflows/ci.yml audit",
      "CI workflow must trigger on main & development and execute `node scripts/verify-repo.mjs`."
    );
  } else {
    pass(".github/workflows/ci.yml workflow audit");
  }
}

if (exists(".github/PULL_REQUEST_TEMPLATE.md")) {
  verifyMarkdownFile(".github/PULL_REQUEST_TEMPLATE.md");
}

// ---------------------------------------------------------------------------
// 2. Stage 2 Checks: Repository Documentation
// ---------------------------------------------------------------------------

const runStage2 =
  strictMode ||
  requestedStage === "2" ||
  (requestedStage === "auto" && exists("docs"));

if (runStage2) {
  const requiredDocFiles = ["README.md", "docs/SETUP.md", "docs/USAGE.md"];
  for (const df of requiredDocFiles) {
    if (!exists(df)) {
      fail(`Stage 2 doc exists: ${df}`, `Missing required documentation file "${df}".`);
    } else {
      if (df === "README.md") {
        const readmeLines = readUtf8(df).split(/\r?\n/).length;
        if (readmeLines < 30) {
          fail(
            "README.md completeness",
            `README.md has only ${readmeLines} line(s); expected complete repository documentation (>= 30 lines).`
          );
        } else {
          pass(`README.md completeness (${readmeLines} lines)`);
        }
      }
      verifyMarkdownFile(df, { allowPendingSkillLinks: !strictMode && requestedStage === "2" });
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Stage 3 Checks: `implement` Skill & Progressive-Disclosure References
// ---------------------------------------------------------------------------

const runStage3 =
  strictMode || (requestedStage === "auto" && exists("skills/implement"));

if (runStage3) {
  const configPath = "skills/implement/config.json";
  const skillPath = "skills/implement/SKILL.md";
  const referenceFiles = [
    "skills/implement/references/git-branching-protocol.md",
    "skills/implement/references/ci-and-stack-verifiers.md",
    "skills/implement/references/autofix-and-error-taxonomy.md",
    "skills/implement/references/report-templates.md",
  ];

  // 3a. config.json maintainer & branching invariants
  if (!exists(configPath)) {
    fail(`Stage 3 file exists: ${configPath}`, `Missing "${configPath}".`);
  } else {
    try {
      const cfg = JSON.parse(readUtf8(configPath));
      if (cfg.last_updated !== "DEFAULT") {
        fail(
          "Maintainer config invariant",
          `${configPath} must keep "last_updated": "DEFAULT" (found "${cfg.last_updated}").`
        );
      } else {
        pass(`${configPath} keeps "last_updated": "DEFAULT"`);
      }

      if (
        !Array.isArray(cfg.base_branch_priority) ||
        cfg.base_branch_priority[0] !== "development"
      ) {
        fail(
          "config.json base_branch_priority",
          `"base_branch_priority" must start with "development".`
        );
      } else {
        pass("config.json base_branch_priority starts with development");
      }

      for (const requiredPrefix of ["feature", "fix", "docs"]) {
        if (
          !Array.isArray(cfg.allowed_branch_prefixes) ||
          !cfg.allowed_branch_prefixes.includes(requiredPrefix)
        ) {
          fail(
            "config.json allowed_branch_prefixes",
            `"allowed_branch_prefixes" must include "${requiredPrefix}".`
          );
        }
        if (
          !cfg.default_branch_prefixes ||
          cfg.default_branch_prefixes[requiredPrefix] !== requiredPrefix
        ) {
          fail(
            "config.json default_branch_prefixes",
            `"default_branch_prefixes.${requiredPrefix}" must equal "${requiredPrefix}".`
          );
        }
      }
      pass("config.json branch prefixes (feature/, fix/, docs/) verified");

      if (
        !cfg.dirty_working_tree_policy ||
        !Array.isArray(cfg.dirty_working_tree_policy.options) ||
        !cfg.dirty_working_tree_policy.options.includes(cfg.dirty_working_tree_policy.selected)
      ) {
        fail(
          "config.json dirty_working_tree_policy",
          `"dirty_working_tree_policy.selected" must be one of its declared options.`
        );
      }
      if (
        !cfg.verification ||
        typeof cfg.verification.mirror_github_actions_ci !== "boolean" ||
        typeof cfg.verification.max_autofix_cycles !== "number"
      ) {
        fail(
          "config.json verification settings",
          `"verification" must define boolean "mirror_github_actions_ci" and numeric "max_autofix_cycles".`
        );
      }
    } catch {
      // JSON syntax error already reported
    }
  }

  // 3b. SKILL.md frontmatter, line budget (< 220 lines), phases, and reference links
  if (!exists(skillPath)) {
    fail(`Stage 3 file exists: ${skillPath}`, `Missing "${skillPath}".`);
  } else {
    const skillRaw = readUtf8(skillPath);
    const skillLines = skillRaw.replace(/\n$/, "").split(/\r?\n/).length;
    if (skillLines >= 220) {
      fail(
        "SKILL.md progressive-disclosure budget",
        `${skillPath} has ${skillLines} lines; must be strictly < 220 lines.`
      );
    } else {
      pass(`SKILL.md line budget respected (${skillLines} / 219 max lines)`);
    }

    const fmMatch = skillRaw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!fmMatch) {
      fail("SKILL.md YAML frontmatter", `${skillPath} must start with a YAML frontmatter block.`);
    } else {
      const fm = fmMatch[1];
      if (!/^name:\s*implement\s*$/m.test(fm)) {
        fail("SKILL.md frontmatter name", `Frontmatter must declare "name: implement".`);
      }
      if (!/^description:\s*\S+/m.test(fm)) {
        fail("SKILL.md frontmatter description", `Frontmatter must declare a non-empty "description".`);
      }
      pass("SKILL.md YAML frontmatter valid");
    }

    for (const phaseHeading of ["Phase 0", "Phase 1", "Phase 2", "Phase 3", "Phase 4", "Phase 5"]) {
      if (!skillRaw.includes(phaseHeading)) {
        fail("SKILL.md phase coverage", `${skillPath} is missing "${phaseHeading}".`);
      }
    }
    pass("SKILL.md Phases 0–5 present");

    for (const refFile of referenceFiles) {
      const base = path.basename(refFile);
      if (!skillRaw.includes(`./references/${base}`)) {
        fail(
          "SKILL.md progressive-disclosure link",
          `${skillPath} must link to "./references/${base}".`
        );
      }
    }
    pass("SKILL.md links all 4 progressive-disclosure reference modules");

    verifyMarkdownFile(skillPath);
  }

  // 3c. Reference modules completeness & Markdown integrity
  for (const rf of referenceFiles) {
    if (!exists(rf)) {
      fail(`Reference module exists: ${rf}`, `Missing "${rf}".`);
    } else {
      const lineCount = readUtf8(rf).split(/\r?\n/).length;
      if (lineCount < 25) {
        fail(`Reference module depth: ${rf}`, `Expected substantive spec (>= 25 lines), got ${lineCount}.`);
      } else {
        pass(`Reference module depth (${lineCount} lines): ${rf}`);
      }
      verifyMarkdownFile(rf);
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Optional Local Zero-Stage Git Index Assertion (--check-unstaged)
// ---------------------------------------------------------------------------

if (checkUnstaged) {
  try {
    const staged = execFileSync("git", ["diff", "--cached", "--name-only"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    }).trim();
    if (staged.length > 0) {
      fail(
        "Zero-Stage Git Index Lock",
        `Staged files detected in Git index (forbidden):\n${staged}`
      );
    } else {
      pass("Zero-Stage Git Index Lock (0 staged files)");
    }
  } catch (err) {
    fail("Zero-Stage Git Index Lock", `Unable to inspect git index: ${err.message}`);
  }
}

// ---------------------------------------------------------------------------
// Summary Output
// ---------------------------------------------------------------------------

console.log(
  `[verify-repo] Mode: stage=${requestedStage}${strictMode ? " (strict)" : ""}${
    checkUnstaged ? " + check-unstaged" : ""
  }`
);
console.log(`[verify-repo] Passed checks: ${checksPassed.length}`);

if (errors.length > 0) {
  console.error(`[verify-repo] FAILED with ${errors.length} error(s):`);
  for (const [idx, e] of errors.entries()) {
    console.error(`  ${idx + 1}. [${e.label}] ${e.detail}`);
  }
  process.exit(1);
}

console.log("[verify-repo] RESULT: PASS (0 errors)");
