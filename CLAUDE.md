# CLAUDE.md

## Git workflow

Commit and push straight to `main` (`git push origin HEAD:main`). Do not create branches or open pull requests; if the session started on another branch, put your commits on `main` and push that. If the push is rejected because `main` moved, run `git pull --rebase origin main` and push again; never force-push.

Every push to `main` deploys the site (Cloudflare Workers Builds), so run `pnpm build` before pushing changes to site code.

## Layout

This is a pnpm + Turborepo monorepo. The site is in `apps/web` (pages in `apps/web/src/pages`, files in `apps/web/public`), the chat agent's backend is in `packages/backend` (Convex), and `packages/profile` holds the applications list and what the agent knows. `pnpm build` and `pnpm dev` run from the repository root.

The agent's backend deploys on push too: Cloudflare's build has `CONVEX_DEPLOY_KEY`, so `scripts/build.mjs` deploys Convex first and then builds the site against it. If that deploy fails, the build stops and the live site is left as it was. `pnpm deploy:backend` still works for deploying the backend on its own.

`packages/profile/src/applications.ts` is the public copy of the tracker in the vault repo (`~/code/vault/Personal/job-applications.md`, rules in its `AGENTS.md`). Change an application's status in both, committing each in its own repo.

Every page gets the chat popup automatically (`apps/web/integrations/chat-widget.mjs`); never add it to a page by hand. Adding or removing a company page changes `packages/profile/src/pages.generated.ts` the next time `pnpm build` or `pnpm dev` runs. Commit that file with the page and run `pnpm deploy:backend`; until the backend is deployed, the popup on the new page works but answers without that page's context.
