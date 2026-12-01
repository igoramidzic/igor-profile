# CLAUDE.md

## Git workflow

Commit and push straight to `main` (`git push origin HEAD:main`). Do not create branches or open pull requests; if the session started on another branch, put your commits on `main` and push that. If the push is rejected because `main` moved, run `git pull --rebase origin main` and push again; never force-push.

Every push to `main` deploys the site (Cloudflare Workers Builds), so run `pnpm build` before pushing changes to site code.

## Layout

This is a pnpm + Turborepo monorepo. The site is in `apps/web` (pages in `apps/web/src/pages`, files in `apps/web/public`), the chat agent's backend is in `packages/backend` (Convex), and `packages/profile` holds the applications list and what the agent knows. `pnpm build` and `pnpm dev` run from the repository root.

The agent's backend does not deploy on push. After changing anything in `packages/backend` or `packages/profile`, run `pnpm deploy:backend` before pushing, so the live agent matches the live site.
