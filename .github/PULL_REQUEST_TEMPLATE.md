## Summary

<!-- Briefly describe what this PR implements or updates -->

## Branch Flow

- **Source Branch:** `feature/*` | `docs/*` | `fix/*` | `development`
- **Target Branch:** `development` (default integration) | `main` (release)

## Pre-Merge Checklist

- [ ] Branch was cut cleanly off `development` (or merges `development` -> `main` for release)
- [ ] All unstaged agent edits were manually reviewed via `git diff` prior to staging & committing
- [ ] `node scripts/verify-repo.mjs` passes locally with `0` errors
- [ ] If `skills/implement/config.json` is present, `"last_updated"` remains set to `"DEFAULT"`
- [ ] If `skills/implement/SKILL.md` was modified, line count remains `< 220` lines
