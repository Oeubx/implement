# implement

A disciplined post-`/plan` execution skill for AI coding agents. **`implement`** bridges the gap between an **approved implementation plan** and **manual Git review**: it syncs your `development` branch, cuts a clean `feature/*`, `fix/*`, or `docs/*` branch, implements all planned changes **without staging or committing**, verifies compiler/tests/CI checks, auto-fixes its own regressions, and reports back cleanly.

## Workflow: `/plan` -> `/implement` -> Manual Review & Commit

| Step | Owner | What Happens |
| :--- | :--- | :--- |
| 1. Plan | `/plan` | Align on architecture and approve the implementation plan. |
| 2. Execute | `/implement` | Syncs `development` (`develop` / `dev`) via `git pull --ff-only`, branches into `feature/<slug>`, `fix/<slug>`, or `docs/<slug>`, writes all changes **unstaged** (`0` staged, `0` committed), runs compiler/linter/tests and local equivalents of `.github/workflows/*.yml`, auto-fixes regressions it introduced (`AF1..AFN`, max 3 cycles), then reports. |
| 3. Review | You | Inspect `git diff`, stage at your own pace, commit, and merge the branch back into `development`. |

```text
main (production)
 └── development (integration branch, synced via git pull --ff-only)
      ├── feature/<kebab-slug>  ──┐
      ├── fix/<kebab-slug>        ├─► Reviewed & committed by you ──► PR back into development
      └── docs/<kebab-slug>     ──┘
```

Outcomes are either a **Clean Changes & Verification Summary** or an **Error & Fix Recommendation Matrix (`E1..EN`)**.

## Hard Safety Guarantees

- **Zero Staging / Zero Commits:** Never runs `git add`, `git commit`, `git rm`, `git mv`, `git push`, `git merge`, or hidden staging wrappers like `lint-staged`.
- **Safe Branch Resolution:** Supports `development`, `develop`, or `dev`, and pauses to ask before touching `main` if no integration branch exists.
- **Plan Fidelity:** Never silently alters approved `/plan` architecture to mask a failing test; surfaces `E#` options for your decision instead.
- **Bounded Auto-Fix:** At most 3 auto-fix cycles, and only for regressions introduced by the new changes.

## Installation

### Via `skills` CLI
```bash
npx skills add Oeubx/implement --skill implement
```

### Antigravity (Workspace or Global)
- **Workspace (`skills.json`):** Add `{ "entries": [{ "path": "C:/BiboyStuffs/implement/skills" }] }` to `.agents/skills.json`.
- **Workspace (copy/junction):** Place `skills/implement` at `.agents/skills/implement/`.
- **Global skill:** Place `skills/implement` at `~/.gemini/config/skills/implement/`.
- **Plugin bundle:** This repository root contains a `plugin.json` manifest.

See [docs/SETUP.md](./docs/SETUP.md) for step-by-step instructions.

## Quick Usage

- `/implement` *(immediately after approving a `/plan`)*
- `/implement branch:feature/oauth-pkce` *(explicit branch name override)*
- `"apply E1 Option A"` / `"re-verify"` *(act on unresolved error recommendations)*
- `"implement config"` / `"reset implement config"` *(adjust base branch, dirty-tree policy, or CI mirroring)*

See [docs/USAGE.md](./docs/USAGE.md) for walkthroughs.

## Repository Verification

```bash
node scripts/verify-repo.mjs --strict
```

The same verifier runs in [CI](./.github/workflows/ci.yml) for pushes and pull requests targeting `main` and `development`.

## License

[MIT](./LICENSE)
