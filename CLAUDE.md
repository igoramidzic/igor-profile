# CLAUDE.md

## Git workflow

Commit and push straight to `main` (`git push origin HEAD:main`). Do not create branches or open pull requests; if the session started on another branch, put your commits on `main` and push that. If the push is rejected because `main` moved, run `git pull --rebase origin main` and push again; never force-push.

Every push to `main` deploys the site (Cloudflare Workers Builds), so run `pnpm build` before pushing changes to site code.
