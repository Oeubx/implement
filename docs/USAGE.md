# Skill Usage Manual

How to use `implement` after approving a `/plan`.

## 1. Standard Walkthrough (`/plan` -> `/implement`)

1. **Plan:** Run `/plan Add rate-limiting middleware to public auth routes`, review the implementation plan, and approve it.
2. **First run:** Run `/implement`.
   - On a fresh project (`last_updated: "DEFAULT"`), a one-time prompt confirms the integration base branch, dirty working-tree policy, and CI mirroring.
   - Reply `"keep defaults"`. The choices are saved to `.agents/implement.config.json` with a local timestamp (`YYYY-MM-DD HH:mm:ss ±HH:mm`).
3. **Branch & implement:** The agent checks out `development`, runs `git pull --ff-only`, creates the working branch (for example `feature/auth-rate-limiting`), and writes every planned change **without** `git add` or `git commit`.
4. **Verify & report:** The agent runs the compiler/typecheck, linter, tests, and local equivalents of `.github/workflows/*.yml`. Regressions it introduced are fixed automatically (`AF1..AFN`); the run ends by asserting `git diff --cached --name-only` is empty.

## 2. Configuration

Config resolves in two tiers:

1. `<project-root>/.agents/implement.config.json` (per-project, highest priority, git-ignored)
2. `<skill-dir>/config.json` (shipped defaults, always `"last_updated": "DEFAULT"`)

| Command | Effect |
| :--- | :--- |
| `"implement config"` | Re-open the preference prompt and refresh `last_updated`. |
| `"set implement dirty policy to stash-and-pop"` | Update a single setting. |
| `"reset implement config"` | Restore `"last_updated": "DEFAULT"` (re-triggers onboarding). |

Dirty working-tree policies: `ask` (default), `stash-and-pop`, `abort`.

## 3. Branch Classification

| Prefix | Used for |
| :--- | :--- |
| `feature/<slug>` | New features, endpoints, modules, enhancements. |
| `fix/<slug>` | Bug fixes, regressions, broken builds or tests. |
| `docs/<slug>` | Documentation-only work. |

Slugs are 2–5 lowercase hyphenated words, at most 40 characters. `feat`, `refactor`, and `chore` are accepted only as explicit overrides.

## 4. Reading the Report

- **Outcome A, Clean Verification:** branch name, git state (0 staged, 0 committed), changes table, verification table, and an `AF#` auto-fix log if any fixes were applied.
- **Outcome B, Paused with Errors:** completed work plus an `E1..EN` table with category (plan conflict, pre-existing failure, environment blocker, exhausted retries) and 1–2 recommended fixes each.

## 5. Follow-Up Commands

| Command | Effect |
| :--- | :--- |
| `"apply E1 Option A"` / `"apply E1, E2"` | Apply recommendations (unstaged) and re-verify. |
| `"re-verify"` | Re-run all checks after a manual fix (for example, adding an `.env` value). |
| `"revert unstaged"` | Discard unstaged edits on the branch (asks for confirmation). |
| `/implement fix/login-redirect-loop` | Force a specific branch name. |
| `/implement --no-pull` | Skip the remote pull once (offline mode). |

## 6. After `implement` Finishes

Review `git diff`, stage and commit at your own pace, push, and open a pull request into `development`.

Back to [README](../README.md) or see the [Setup Guide](./SETUP.md).
