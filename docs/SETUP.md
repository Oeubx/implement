# Repository Setup & Distribution Guide

Maintainer guide for working on the `implement` repository and importing the skill into other projects.

## 1. Repository Layout

```text
implement/
├── README.md
├── LICENSE
├── .gitignore / .gitattributes / .editorconfig
├── plugin.json                    # Antigravity plugin manifest
├── .agents/skills.json            # Local workspace skill discovery (entries: skills)
├── .github/
│   ├── workflows/ci.yml           # Runs scripts/verify-repo.mjs
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── CODEOWNERS
├── scripts/verify-repo.mjs        # Zero-dependency verifier (local + CI)
├── docs/
│   ├── SETUP.md
│   └── USAGE.md
└── skills/implement/
    ├── SKILL.md                   # Main runbook (< 220 lines)
    ├── config.json                # Shipped defaults ("last_updated": "DEFAULT")
    └── references/
        ├── git-branching-protocol.md
        ├── ci-and-stack-verifiers.md
        ├── autofix-and-error-taxonomy.md
        └── report-templates.md
```

## 2. Branching Governance

| Branch | Purpose |
| :--- | :--- |
| `main` | Production / release. Receives merges from `development` only. |
| `development` | Integration branch. All working branches are cut from here. |
| `feature/<slug>` | New functionality. |
| `fix/<slug>` | Bug fixes. |
| `docs/<slug>` | Documentation-only changes. |

Open pull requests into `development`; release by merging `development` into `main`. CI must pass on both.

> **Maintainer Rule:** Always keep `skills/implement/config.json` committed with `"last_updated": "DEFAULT"` so every project importing the skill runs the one-time Phase 0 confirmation. Local overrides are written to `<project>/.agents/implement.config.json`, which is git-ignored.

## 3. Local Verification

Requires Node.js 20+.

```bash
node scripts/verify-repo.mjs                 # auto-detect stage (same as CI)
node scripts/verify-repo.mjs --strict        # require repo + docs + skill
node scripts/verify-repo.mjs --check-unstaged  # also assert nothing is staged
```

## 4. Importing Into Other Projects

1. **Declarative (`.agents/skills.json`, no copying):**
   ```json
   {
     "entries": [
       { "path": "C:/BiboyStuffs/implement/skills" }
     ]
   }
   ```
2. **Directory junction (live-synced, Windows PowerShell):**
   ```powershell
   New-Item -ItemType Directory -Force -Path "<target-project>\.agents\skills"
   New-Item -ItemType Junction -Path "<target-project>\.agents\skills\implement" -Target "C:\BiboyStuffs\implement\skills\implement"
   ```
   On macOS/Linux use `ln -s /path/to/implement/skills/implement <target-project>/.agents/skills/implement`.
3. **Machine-global Antigravity install:** copy `skills/implement` into `~/.gemini/config/skills/implement`, or add `C:/BiboyStuffs/implement/skills` to `~/.gemini/config/skills.json`.
4. **GitHub + `skills` CLI:**
   ```bash
   npx skills add Oeubx/implement --skill implement
   ```

## 5. Publishing

Push `main` and `development` to `https://github.com/Oeubx/implement`. The `plugin.json` at the repository root describes the plugin bundle; keep only supported top-level fields (the verifier enforces this).

Back to [README](../README.md) or continue to the [Usage Manual](./USAGE.md).
