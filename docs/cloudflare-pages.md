# Cloudflare Pages deployment guide

This fork is configured for Cloudflare Pages with static assets in `dist/` and Pages Functions in the repository-root `functions/` directory. Cloudflare’s current Git integration guide recommends Workers Builds for new Git-connected applications, but this repository already uses Pages-specific Functions and `pages_build_output_dir`; the steps below follow the user-selected Pages architecture. Reconsider the platform choice before a larger migration. [1] [5]

## Before creating the project

The current working branch is `stage1-remove-retired-features`, but it has uncommitted local changes and has not been pushed to GitHub. Cloudflare cannot build this sandbox-only branch. Commit and push the intended deployment branch to `metroroland-a11y/stackedit` first, or authorize repository access and arrange a push. Do not select `master` expecting it to contain these modernization changes.

The full `npm run build` command is not yet deploy-ready. The application webpack phase emitted assets but its process did not exit, so the command never completed its chained style step. The separate style build passed, but Cloudflare determines build success from the build command’s exit code. Wait until the full command exits cleanly before triggering the first deploy. [2]

## Create the Pages project

In the Cloudflare dashboard, open **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**. Choose GitHub, authorize/install the Cloudflare Workers & Pages GitHub App for the account that owns `metroroland-a11y/stackedit`, and grant access to only that repository where possible. Select the repository and continue to build setup. A Git-connected Pages project deploys pushes automatically; Cloudflare also requires the production branch to have been pushed before it can appear in the branch selector. Git integration is the appropriate option for continuous deployment, but Cloudflare says it cannot later be switched to Direct Upload. [1]

Use a project name such as `stackedit` if available; it matches the current `wrangler.toml` name. Select `stage1-remove-retired-features` as the **Production branch** after that branch exists on GitHub. Other pushed branches can be configured as previews. Set the root directory to `/` (the repository root). Choose the Vue preset or configure the build manually with **Build command** `npm run build` and **Build output directory** `dist`. Cloudflare’s Vue preset uses those same values. [1] [2]

Set `NODE_VERSION=22.23.4` under **Settings** → **Variables and Secrets** for both Production and Preview. That is the Node version used for the current lint/build checks and meets the repository’s declared Node `>=20.19.0` requirement. Cloudflare Pages supports pinning Node with this variable or with a `.nvmrc`/`.node-version` file. [3]

The repository already has `wrangler.toml` with `name = "stackedit"`, `compatibility_date = "2026-12-08"`, and `pages_build_output_dir = "./dist"`. Cloudflare maps files under the root `functions/` directory to request routes, so no separate Functions upload step is required. The Wrangler file is the configuration source of truth for the fields it contains; avoid running `wrangler pages download config` unless you intend to replace the existing file with dashboard-generated configuration. [4] [5]

**Do not select Save and Deploy until the full build command exits cleanly.** If you create the project before then, the first build is expected to fail or time out rather than publish a verified deployment.

## Set runtime variables and OAuth secret

After the project exists, open **Settings** → **Variables and Secrets** and configure production values. Cloudflare makes Pages variables available at build time and to Pages Functions at runtime; select **Encrypt** for the GitHub secret. Configure Preview values separately if previews need these integrations. [2] [6]

Set `GITHUB_CLIENT_ID` as a plain variable and `GITHUB_CLIENT_SECRET` as an encrypted secret. The Function requires both for token exchange; the secret is only read server-side. Set these public provider values only for integrations you intend to enable: `DROPBOX_APP_KEY`, `DROPBOX_APP_KEY_FULL`, `GOOGLE_CLIENT_ID`, `GOOGLE_API_KEY`, and `WORDPRESS_CLIENT_ID`. Do not put secrets in Git, `wrangler.toml`, frontend build variables, or chat.

For the GitHub OAuth App, register the deployed hostname’s callback URL exactly as `https://<project-name>.pages.dev/oauth2/callback`. GitHub allows up to 10 callback URLs, so a stable branch-preview hostname can be added separately. Avoid wildcard matching unless there is a specific need; GitHub warns that it broadens the allowed callback destinations. [7] [8]

There is an additional OAuth compatibility issue to resolve before long-term live use. GitHub says newly registered OAuth Apps on GitHub.com will support only expiring user access tokens starting January 5, 2027. This fork’s current exchange Function returns only the access token and has no refresh-token flow. Apps registered before that date may still allow expiration to be disabled, but that should be treated only as a temporary bridge; implement refresh-token support before relying on a newly registered app that issues expiring tokens. [7]

## Verify a deployment

After the build command exits cleanly and Pages reports a successful deploy, check the site root, `/conf`, and `/sitemap.xml`. Confirm `/conf` contains only public provider configuration and never the GitHub secret. Then run a browser sign-in with the configured GitHub OAuth App; mocked tests alone do not prove live OAuth. The endpoint `/oauth2/githubToken` exchanges the code through the Pages Function, and `/oauth2/callback` serves the callback page.

The repository’s sitemap still contains canonical URLs for `stackedit.io`; update these to the production domain before launch. Review landing-page policy/community links for the chosen fork deployment as well.

## Local test coverage

Run `npm run test:worker` with Node 20 or newer to test the Pages Function routes and shared OAuth/config helpers with a mocked GitHub token endpoint. The current suite has 13 passing deterministic tests. It does not perform a real browser sign-in or contact GitHub’s token endpoint. The legacy Travis configuration still targets Node 12 and does not run this suite.

## References

[1]: https://developers.cloudflare.com/pages/get-started/git-integration/ "Cloudflare Pages Git integration guide"
[2]: https://developers.cloudflare.com/pages/configuration/build-configuration/ "Cloudflare Pages build configuration"
[3]: https://developers.cloudflare.com/pages/configuration/build-image/ "Cloudflare Pages build image and Node version overrides"
[4]: https://developers.cloudflare.com/pages/functions/routing/ "Cloudflare Pages Functions routing"
[5]: https://developers.cloudflare.com/pages/functions/wrangler-configuration/ "Cloudflare Pages Wrangler configuration"
[6]: https://developers.cloudflare.com/pages/functions/bindings/ "Cloudflare Pages Functions variables and secrets"
[7]: https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app "Creating a GitHub OAuth App"
[8]: https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps "Authorizing GitHub OAuth Apps"
