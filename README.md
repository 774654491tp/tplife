# 上岸日历 · Spring Boot 本地版

使用 Java 17、Spring Boot 3.5.14、Maven 和 H2。今日计划、学习记录、岗位库和全国招录共用原有 React 页面。项目已包含前端构建结果，运行时不依赖 Node.js、Cloudflare、ChatGPT 登录或外部数据库。

## 用 IntelliJ IDEA 启动

1. 在 IDEA 中用 File → Open 打开根目录的 `pom.xml`，选择作为项目打开，等待 Maven 导入完成。
2. 在 Project Structure → Project 中选择 JDK 17。Maven 的 Importer 和 Runner 也选择项目 JDK。
3. 运行右上角的 `LifeApplication` 配置，或打开 [LifeApplication.java](src/main/java/cn/shangan/life/LifeApplication.java)，点击 main 方法旁的绿色运行按钮。工作目录设为项目根目录。
4. 看到 `Started LifeApplication` 后访问 [本地首页](http://127.0.0.1:8080/)。如端口已被占用，在运行配置的 Program arguments 填写 `--server.port=8081` 并改用该端口。

## 登录与账号隔离

- 注册后自动登录。用户名支持 2～32 位中文、字母、数字和下划线，英文字母不区分大小写。密码为 8～128 个字符。点击右上角的「我的账号」修改密码或退出。改密会使该账号的其他会话失效。
- 每个账号独立保存学习计划、记录、个人设置、收藏和导入的备份。全国招录列表共享，只有管理员可以在「我的账号」上传岗位更新。管理员没有读取其他人学习记录的接口。
- 初次部署可通过环境变量 LIFE_ADMIN_PASSWORD 设置独立的管理员初始密码，启动后移除该变量。也可使用工作目录下 data/admin.initial.hash 中的预生成哈希。请勿将初始密码或哈希提交到 Git。第一次使用 admin 登录时须修改密码，后续启动不会重置。未配置时不会创建管理员，账号名和原数据仍保留。
- 旧版 H2 数据库的第 1 条计划记录自动归属管理员。升级前请停服备份。使用 SSH 隧道访问时，浏览器登录与 SSH 连接是两个独立步骤。不要向他人提供服务器的 SSH 密码。

## 数据和岗位更新

- 默认只监听本机回环地址，使用服务端会话鉴权。不要将本地服务暴露到公网。首次启动自动创建 `data/life.mv.db`，重启后保留。备份整个数据库前先停服。
- 本地计划与线上计划各自独立。需要迁移时，在原站的「备考设置」中导出全部记录，打开本地「备考设置」选择 JSON 文件并确认。导入会替换本地计划、学习记录、设置和收藏，建议先导出本地备份。
- 全国招录内置 2026-12-16 的 4 个岗位快照，过期自动隐藏。自动检索需另行配置云端任务。默认本地不联网，刷新列表重新读取本地数据。
- 可选同步方式为提供自己站点的受信 HTTPS 接口 `LIFE_RECRUITMENT_URL`（以 `/api/recruitment` 结尾）及对应的服务凭据 `LIFE_RECRUITMENT_TOKEN`。不要将凭据写进仓库或共享运行配置。启动后及每天北京时间 08:30，程序只读取原站的岗位快照并替换本地全国招录列表。失败保留当前数据，不同步个人计划。时间可在 [application.properties](src/main/resources/application.properties) 中调整。
- 管理员可在「我的账号」选择 JSON 文件更新岗位。提供 summary 和 jobs 数组，单批最多 80 岗。字段参考 [岗位快照](src/main/resources/recruitment-seed.json)。可通过 closed 数组按 key 移除岗位。调用写接口时需要管理员会话、登录响应中的 csrf 值作为 X-Life 请求头，以及 x-recruitment 请求头值 1。

## 命令行与开发

在项目根目录运行 PowerShell。

```powershell
mvn.cmd package
& "$env:JAVA_HOME\bin\java.exe" -jar target\life.jar
```

Java 接口在 `src/main/java/cn/shangan/life`，建表脚本在 `src/main/resources/schema.sql`。前端入口为 `local-ui/main.jsx`，共用 `app/desk.jsx`、`app/recruitment.jsx` 和相关样式。仅修改前端时需要 Node.js。依赖未安装时先执行 `npm ci`，然后执行 `npm run build:local` 重新生成静态资源，并重新构建或重启 IDEA 服务。

运行 `mvn.cmd test` 测试后端，运行 `node --test tests/recruitment.test.mjs` 测试前端筛选逻辑。

---

## 可选的 Sites 版本

部署到自己的私有站点前，将 `.openai/hosting.json` 中的占位符替换为自己的项目 ID。招聘数据写入接口依赖私有访问边界，请勿直接对公网开放。

### 原站部署说明

A clean full-stack starter running on [vinext](https://github.com/cloudflare/vinext), with optional Cloudflare D1 and Drizzle support.

## Prerequisites

- Node.js `>=22.13.0`
- Portable: Windows, macOS, or Linux; no Bash required
- Managed Linux: managed Linux runtime with Bash, `flock`, `curl`, `sha256sum`, and GNU `timeout`
- Git and `tar` (including Windows `tar.exe`) are required for publishing; portable publication does not require Bash

## Sites Lifecycle

The Sites initializer copies the shared starter and selects managed-linux only when `SITES_MANAGED_LINUX_CONTAINER=1`; otherwise it selects portable. It saves the selection only in ignored `.sites-runtime/execution-profile.json`. Both profiles copy/configure first, then use the plugin's separate `install-dependencies.mjs` step to measure installation independently. Edit source under `app/` and follow the Sites skill for installation, preview, builds, and publishing.

Run `node <plugin-root>/scripts/configure-execution-profile.mjs` only when the profile is unknown for the current checkout and environment. Profile changes do not alter tracked source or require reinstalling otherwise-valid dependencies; restart an existing preview to use the new selection. Do not commit or upload `.sites-runtime/`.

This starter does not use `wrangler.jsonc`.

Publish archives outside the source checkout or under its ignored `outputs/` directory. Local `.env*`, `.dev.vars*`, TypeScript build state, and tool runtime directories are ignored; keep the hosting manifest, migrations, and authored scripts in source control.

`install:ci` runs `npm ci` once against the shared lockfile, disables parent-workspace discovery, and includes required dev/optional dependencies despite production/omit settings. Sharp defaults to prebuilt binaries unless explicitly configured otherwise. Do not overlap installers.

- **Portable:** Preserve host HOME, npm cache, registry, proxy, temporary paths, retry/concurrency settings, and lifecycle-script policy. Use `--prefer-offline --no-audit --no-fund`.
- **Managed Linux:** Use the existing project-local HOME/cache/tmp setup and Linux install lock, tarball preflight, and timeout. Restore the image-seeded npm cache only when its lockfile hash matches; retain network fallback. Builds keep their existing timeout. These helpers are not invoked by the portable profile.

`scripts/sites-env.mjs` preserves the caller's HOME, npm cache, proxy, XDG, and temporary-directory configuration while defaulting Wrangler and Miniflare state to the checkout. If npm reports an unwritable cache, select a writable path with `npm_config_cache` for that install. The `dev` and `start` scripts also keep Wrangler logs inside the checkout. Generated `.sites-runtime/` and `.wrangler/` directories are disposable and ignored by Git.

On portable, `npm run dev` uses `vinext dev` with HMR, starting at port 5173. Vinext records the running server in ignored `.vinext/` state, rejects an ordinary duplicate launch, and recovers stale state after a stopped process; exactly simultaneous starts can race. Pass `--port <port>` or `--hostname <host>` after `npm run dev --` when needed; keep portable previews on loopback.

For managed Linux browser QA, follow the Sites skill's managed preview reference. The daemon runs the project's Vite dev script with `--host 0.0.0.0 --port 4173 --strictPort`; use the CLI's returned URL. The ignored local profile survives the daemon's cleared environment.

The portable profile simulates ChatGPT sign-in only for loopback development requests. Visit `/signin-with-chatgpt?return_to=/` to sign in as `local_seedy` (`seedy@sites.test`, display name `Seedy`) and `/signout-with-chatgpt?return_to=/` to sign out. The development cookie preserves that identity across server restarts. Mock auth is disabled in the managed-linux profile and is not included in production builds; hosted authentication remains dispatch-owned.

The Worker uses `vinext/server/fetch-handler`, including Vinext's config-aware image handling. After building, `npm start` runs that Worker locally through Wrangler on `127.0.0.1`, sharing `.wrangler/state` with dev preview and local D1 migrations; it does not deploy the site or simulate sign-in. Use the URL printed by the server. Pass `npm start -- --port <port>` to select a different built-preview port.

Local previews use Miniflare's placeholder `Request.cf` metadata without a network lookup. Set `CLOUDFLARE_CF_FETCH_ENABLED=true` to opt into fetching preview metadata; this setting does not change hosted request metadata.

Local tool usage metrics are disabled by default. Set `WRANGLER_SEND_METRICS=true` to opt in.

## Included Shape

- edit site code under `app/`
- `app/chatgpt-auth.ts` provides optional dispatch-owned ChatGPT sign-in helpers
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `worker/index.ts` is the production Worker entrypoint and preserves request-scoped connector bindings
- `scripts/vite/` contains the maintained Vite integrations and the vendored Sites plugin license
- `scripts/connector-preview/` contains the local connector preview Worker and session helpers
- the remaining `scripts/` files select execution profiles and run installation, development, and builds; the plugin's helpers orchestrate the Sites lifecycle
- `dist/` contains generated deployment output; `.vinext/`, `.wrangler/`, and `.sites-runtime/` contain ignored local tool state
- `db/index.ts` reads the D1 binding from the Cloudflare Worker environment
- `db/schema.ts` starts intentionally empty
- `@cloudflare/workers-types` provides Worker types; `cloudflare-env.d.ts` declares optional `DB`/`BUCKET` bindings—update these declarations if binding names change
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

Signed-in visitors receive both `oai-authenticated-user-id` and `oai-authenticated-user-email`. Private Sites require every visitor to sign in; public Sites may also have anonymous visitors, for whom neither header is present.

The user ID is stable for the same user on the same Site and different across Sites. Use it as the durable user key; use email and name for display or contact purposes.

SIWC-authenticated workspace sites may also receive `oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty `name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by `oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const userId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use the returned `userId` as the stable user key for user-owned records; do not use email as a durable identifier.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send anonymous visitors through Sign in with ChatGPT.
- In a Server Component, start sign-in with `<a href={chatGPTSignInPath(returnTo)} target="_top">`. The auth helper module is server-only; do not import it into a Client Component.
- Do not use `fetch`, XHR, a client-side router, or a framework link that can prefetch the sign-in route. SIWC must start as a top-level navigation.
- Never request the AuthAPI authorization endpoint directly. The dispatch-owned `/signin-with-chatgpt` route must start the SIWC flow.
- Use `chatGPTSignOutPath(returnTo)` for browser sign-out links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the OAuth cookies, and identity header injection. Do not implement app routes for those reserved paths. Routes that do not import and call the helper remain anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the Sites hosting platform's access policy controls for workspace-wide restrictions, or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write actions tied to the current ChatGPT user. Leave public content anonymous.

## Local D1 migrations

For a D1-backed local preview, generate SQL with `npm run db:generate`. Build once through the Sites skill's build entrypoint (or `npm run build` for standalone use) to generate `dist/server/wrangler.json`, rebuilding if bindings change. From the project root, apply each pending migration in order:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_example.sql
```

Replace the filename with the pending migration and `DB` with your D1 binding name if different. Use `.wrangler/state`, not `.wrangler/state/v3`; Wrangler adds the versioned directories. Do not replay migrations already applied locally. This updates only the preview database; publishing applies production migrations separately.

## Diagnostic Commands

- `npm run install:ci`: perform the one locked dependency install
- `npm run dev`: start the Vite/Vinext development server
- `npm run build`: build the deployable Sites artifact
- `npm run start`: preview the built Worker locally with D1/R2 support
- `npm run db:generate`: generate Drizzle migrations after schema changes

When using the Sites plugin, follow its skill instructions for installation, builds, and publishing. These npm commands remain available for standalone use.

The portable build runs Vinext directly without a host `timeout` command. The managed-linux build uses `scripts/build-verified.sh` and its existing `SITES_BUILD_TIMEOUT` setting.

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)
