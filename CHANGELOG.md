# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).
Until 1.0.0 the API may change between minor versions.

## [0.5.0] - 2026-12-01

A minor version because one type changes for those who use the lower-level API (see "Changed"). Nothing changes
if you use `McpApp`. The builder is unchanged: it is released again only to keep the two versions together.

Library:

- **Host context checked field by field, all of them.** `deviceCapabilities` (`touch`, `hover`) and `styles.css`
  (`fonts`) were declared in `McpHostContext` but not checked: a malformed value was kept. Now it is dropped like
  any other invalid field. A test puts a wrong value in every field of the type, one at a time.
- **Changed, only if you call `McpBridge.connect()` or `isInitializeResult` yourself:** both now give an
  `McpUncheckedInitializeResult`, where `hostContext` is a plain object, because the fields of the context were
  never checked at that point and the type no longer promises them. `result.hostContext.theme` is now `unknown`
  instead of a theme: pass the context through `sanitizeHostContext` first, which keeps the valid fields and tells
  you which ones it dropped.

  ```ts
  const result = await bridge.connect(); // or: if (isInitializeResult(raw)) { ... }
  // before: result.hostContext.theme (typed, but not checked)
  const { context, dropped } = sanitizeHostContext(result.hostContext)!;
  context.theme; // 'light' | 'dark' | undefined, checked
  ```

  Nothing changes if you use `McpApp` (`hostContext()`, `theme()`, `displayMode()`...): it already did this.

- `McpBridge.connect()` now checks the answer of the host: if it is not an initialize result (protocol version,
  host info, capabilities, a context object) it rejects with an `McpError` and does not send `initialized`.
  Before, only `McpApp` made this check.
- **Removed: the type `McpInitializeResult`.** It described the initialize result with a checked `hostContext`,
  which nothing in the library produces any more: `connect()` and `isInitializeResult` give the unchecked type,
  and `McpApp` keeps the checked context in `hostContext()`. Use `McpUncheckedInitializeResult`, with
  `McpHostContext` for the context after `sanitizeHostContext`.
- When the host answers `ui/initialize` with something that is not an initialize result, `events` (with
  `log: true`) keeps what the host sent, next to the error message.
- `structuredContentAs`: when no data comes out, the reason is written in `events` (with `log: true`) instead of
  leaving an empty view with no explanation: "tool result without structuredContent" when the tool sent none,
  "structuredContent refused by your guard" when your guard said no.
- The package carries the list of versions, each linked to its notes on GitHub, instead of the whole changelog.

Documentation:

- **Working with the model, extended:** where the state lives (on the server, never in the app; no secrets in the
  app), what the model reads (`content` for the model, `structuredContent` for the app, embedded resources turned
  into text, short tool descriptions), and who starts the model's turn (the user: fast work in the app, the model
  now and then). With what was measured in Claude for Android; the skill has the same rules.
- **New page: Bring an existing Angular app.** What to do to move an app you already have into a chat host
  (`ng add`, the provider, the server), what keeps working as it is, and what changes inside a host: routes, the
  start of the app, images in templates, remote resources and API calls, width and theme, web workers.
- **New page: A2UI inside an MCP App.** The counter of the A2UI `a2ui-in-mcpapps` sample, drawn by
  `@a2ui/angular` inside an app made with `ngx-mcp-apps` and the builder, checked in Claude for Android: when to use
  A2UI, the A2UI messages in `structuredContent`, the theme adapted to a narrow frame.

## [0.4.0] - 2026-11-28

`ngx-mcp-apps` now covers every message that the view side of MCP Apps (2026-01-26) defines.
`ngx-mcp-apps-builder` has no change: its version moves with the library.

### Added

- **`onTeardown(handler)`.** The host asks before it removes the app (`ui/resource-teardown`) and waits for the
  answer: the handlers run first, so the app can save its state. A handler that fails is logged and does not stop
  the others. Returns a function that removes the handler.
- **`toolCancelReason`**, the reason the host gives when it cancels the tool call (for example "user action"),
  cleared together with `toolCancelled` by the next call.
- **`readServerResource(uri)` and `listServerResources(cursor?)`**, to read the resources of the MCP server through
  the host (`resources/read`, `resources/list`). Their results are checked like every other answer.
- **`downloadFile(contents)`**, to ask the host to save files for the user (`ui/download-file`); `false` if the host
  refuses or the user cancels.
- **`sendLog(level, data, logger?)`**, a log message for the host (`notifications/message`).
- **`availableDisplayModes` in `provideMcpApp`**: the display modes the app supports, declared to the host in the
  handshake (`appCapabilities`).
- Types: `toolInfo` in the host context (the tool call that opened the app, checked by the guard), the `sandbox`,
  `sampling` and `experimental` host capabilities, `McpReadResourceResult`, `McpListResourcesResult`,
  `McpDownloadContent`, `McpLogLevel`.

### Changed

- **Fewer renders on host context changes.** `theme`, `displayMode` and `availableDisplayModes` are now signals of
  their own, set only when their value changes. A `host-context-changed` that only resizes the frame no longer
  schedules a render of every view that reads the theme. In a measured turn (50 streamed arguments, a result, 30
  context changes) the app went from 84 to 56 renders. Same values, same API.
- The library is about 14 KB minified and about 5 KB gzipped (it was about 13 KB and under 5 KB).
- **A shorter README**, on the usual pattern: what it is, badges, the quick start, the packages, links to the
  documentation, development. The detailed sections (API, configuration, security, compatibility, limits) moved to
  the documentation site, where they are now kept.
- The README of the builder starts with install and usage, and ends with the functions it exports.
- **Site:** in English and Italian (`/it/`), with a language switch, `hreflang`, a sitemap, canonical addresses,
  social previews, structured data (schema.org) and a questions section on the home. Every page ends with links to
  the previous and the next page, long pages list their sections ("On this page"), and the text is set in Geist and
  Geist Mono.
- **Repository layout:** `projects/` holds only the two packages; the documentation site, its templates and its
  example applications live in `docs/` (`docs/build.mjs` builds it). The README GIF is served by the site.

## [0.3.0] - 2026-11-27

### Added

- **Lazy loading no longer fails the build.** The builder merges lazy chunks (lazy routes, `@defer` blocks, dynamic
  `import()`) and the shared chunks of code splitting into the single file, with the esbuild that `@angular/build`
  installs. The code works as written; everything is loaded with the app, so the saving of lazy loading is lost.
  A web worker still fails the build.
- `findSplit` and `bundleModules` are exported, with the `merged` option of `inlineHtml`, for those who use the
  functions of the builder directly.

### Changed

- `writeSingleFile` is now asynchronous: it returns a promise of the summary.

The library itself is unchanged: it is released with the same version as the builder.

## [0.2.1] - 2026-11-27

### Added

- **`ng add ngx-mcp-apps-builder`**: one command installs the builder and the library and switches the `build`
  target of the application to the builder, with the `singleFile` option (`dist/<project>.html` by default).
  Options: `--project`, `--single-file`, `--skip-library`.

  Checked on a new application of each major, from Angular 18 to 22: `ng add`, then `ng build`.

### Fixed

- Installing the builder in an application of Angular 18 or 19 failed with a peer dependency conflict: those
  applications have `@angular/build` only through `@angular-devkit/build-angular`. The peer dependency is now
  optional and `ng add` lists `@angular/build` in the application, with the version it already uses.

The library itself is unchanged: it is released with the same version as the builder.

## [0.2.0] - 2026-11-27

### Added

- **`ngx-mcp-apps-builder`**, a new package: an Angular CLI builder (`ngx-mcp-apps-builder:application`) that runs
  Angular's official application builder and, with the `singleFile` option, writes the app as one self-contained
  HTML file. The build fails if the app needs lazy-loaded chunks.
  - Fonts and images that the CSS references with `url(...)` are embedded as `data:` URLs: global styles, `<style>`
    elements of `index.html` and component styles. A referenced file that is missing from the build output fails the build.
  - Critical CSS inlining is turned off when `singleFile` is set, so that those files are embedded once.
  - Warnings list what the single file does not contain: remote URLs (they need the domains declared in the CSP of the
    UI resource), files that the application code names (for example an `<img src>` of a template) and local
    references of the static `index.html`.
  - The error for extra JavaScript files tells dynamic imports (lazy loading), statically imported shared chunks and
    web worker scripts apart.

### Changed

- **Wider Angular support.** The library now works with Angular 18, 19, 20, 21 and 22
  (`@angular/core` `>=18.0.0 <23.0.0`); it required Angular 22.3 before. The builder supports the same versions
  (`@angular/build` `>=18.0.0 <23.0.0`, `@angular-devkit/architect` `>=0.1800.0 <0.2300.0`). Each major was checked
  with a new application: a production build with the builder, then the page opened in a browser.
- README rewritten around a quick start, with a compatibility table for both packages.

## [0.1.2] - 2026-11-26

### Changed

- The package now links to its source repository (`repository`, `homepage`, `bugs`).
- Releases are built and staged on npm by GitHub Actions with trusted publishing, when a pull request is merged into `main`.
- Source formatted with Prettier. No change to the behaviour of the published code.

## [0.1.1] - 2026-11-26

### Changed

- README: the size is stated on its own (about 13 KB minified, under 5 KB gzipped), without comparisons with other packages.
- Tests regrouped as one spec file per source file. No change to the published code.

## [0.1.0] - 2026-11-25

First public release.

### Added

- **`McpApp` service**: an Angular MCP App exposed as signals.
  - Connection: `status`, `connected`; the handshake starts on first injection and falls back to `standalone` outside a host.
  - Tool data: `toolInput`, `toolInputPartial`, `toolResult`, `structuredContent`, `toolCancelled`.
  - Host: `hostContext`, `hostCapabilities`, `theme`, `displayMode`, `availableDisplayModes`, `canFullscreen`.
  - Actions: `callServerTool`, `updateModelContext`, `sendMessage`, `requestDisplayMode`, `toggleFullscreen`,
    `openLink`, `requestTeardown`.
  - `pollServerTool(name, { intervalMs, args, guard, injector })`: a signal that follows a server tool, so the model can
    keep updating an app that is already open.
  - `structuredContentAs(guard)`: the opening tool result, checked and typed.
  - `events`: optional log of the last 50 protocol events.
- **`provideMcpApp(config)`** with `name`, `version`, `autoResize`, `connectTimeout`, `requestTimeout`, `log`,
  `allowedOrigins` and `port`.
- **`McpBridge`**: a framework-agnostic implementation of the view side of MCP Apps (protocol `2026-01-26`):
  JSON-RPC 2.0 over `postMessage`, the `ui/initialize` handshake, answers to `ping` and `ui/resource-teardown`,
  custom request and notification handlers, request timeouts and auto-resize.
- **`parentWindowPort({ allowedOrigins })`** and the `McpPort` interface for custom transports.
- **Runtime type guards** for protocol messages (`isCallToolResult`, `isHostContext`, `isInitializeResult`, ...),
  `sanitizeHostContext`, and the `McpGuard<T>` type and `isObject` helper for user data.
- Protocol types and the `Methods` and `PROTOCOL_VERSION` constants.

### Security and robustness

- Messages are accepted only from the parent window; anything that is not JSON-RPC 2.0 is ignored.
- Invalid notifications are dropped and logged; invalid results reject with `McpError`.
- The handshake is forward compatible: host capabilities are passed through, and a host context field with an
  unexpected value is dropped on its own instead of refusing the connection.
- Error objects from the host are not trusted: a malformed one becomes a clean `McpError`.
- A request fails at once if the message cannot be posted, and is rejected after `close()`.
- A notification handler that throws is reported and does not break the message listener.
- A request from the host always gets an answer, also when the handler result cannot be sent.
- Log entries are capped at 1000 characters and survive circular data.
- The polling interval has a minimum of 100 ms.
- No runtime dependencies; no `eval`, no `innerHTML`.

### Tests

- 38 tests, including a compatibility suite that connects the library to the official `AppBridge` host from
  `@modelcontextprotocol/ext-apps`.

[0.1.0]: https://www.npmjs.com/package/ngx-mcp-apps/v/0.1.0
