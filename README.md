# Dispatch AI

A Windows desktop app for handing a brief to a team of AI agents and watching them work:
planner, builder, code reviewer, visual reviewer.

React Native (Windows) for the UI, a C++ TurboModule for the native parts (window chrome,
Windows Credential Manager, screen capture). This is a rebuild - no v1 source code is reused.

## Requirements

- Node.js 22.11 or later
- Visual Studio 2022 with Desktop development with C++, Universal Windows Platform development,
  and a Windows 10/11 SDK
- .NET SDK and NuGet
- PowerShell 7 (`pwsh.exe`), which the React Native Windows CLI requires

## Run

```powershell
npm install
npm start
```

In a second terminal, run the Windows target:

```powershell
npm run windows
```

The app icons are generated from the SVG brand mark with:

```powershell
npm run assets:build
```

## Verify

```powershell
npm ci
npm run verify
```

`npm run verify` is the one gate. It runs five checks in order and stops at the first failure:

- `tsc --noEmit` - type checks every `.ts` and `.tsx` file.
- `npm run codegen:check` - regenerates the TurboModule spec headers from the TypeScript specs and
  fails if the committed C++ headers differ, so the native module and its TypeScript contract
  cannot drift apart unnoticed.
- `eslint . --max-warnings=0` - a warning fails the run.
- `jest --ci` - the suite in `__tests__`, in CI mode.
- `npm run test:windows` - the same suite against the React Native Windows runtime preset.

`npm run typecheck` runs the type check alone. `npm run codegen` rewrites the spec headers;
`npm run codegen:check` only reports.

CI runs `npm ci` and `npm run verify` on `windows-latest`, plus a second job that builds the
native app with the spec regenerated (`/p:RunCodegenWindows=true`). The project pins MSVC
toolset `v145`; when a runner does not have it, that job writes the reason into the run summary
instead of skipping quietly.

To build the native app locally with the same pinned toolset:

```powershell
msbuild windows\DispatchNative.sln /restore /m:1 /nodeReuse:false /p:Configuration=Debug `
  /p:Platform=x64 /p:WindowsTargetPlatformVersion=10.0.26100.0 /p:RunCodegenWindows=true `
  /p:CodegenCommand=npm /p:CodegenCommandArgs="run codegen" /p:PlatformToolset=v145
```

## What works

Last reviewed 2026-11-13. Everything below was observed in a running build.

- **Window.** Frameless: no caption bar, no window buttons, rounded corners, content starts at
  the top edge. Set in `windows/DispatchNative/DispatchNative.cpp` and re-applied when the
  presenter changes, so it survives a resize.
- **Shell.** Logo sidebar with Work / Team / Library groups and a bottom status strip, no top
  bar. Every screen opens and renders: Home, Dashboard, Dispatch, Design studio, Computer use,
  Conversation, Runs, Results, Task board, Teams, Agents, Review findings, Artifacts, Usage,
  Workflows, Capabilities, Advanced settings.
- **Provider wiring.** The provider profile holds an OpenAI-compatible endpoint and model. The
  key is written only through the Windows Credential Manager TurboModule, never into the repo or
  Async Storage. With a key configured the status strip reports "Provider configured", and a
  direct request to the configured endpoint returned HTTP 200.
- **Credentials per agent.** Workspace and per-agent keys are separate Credential Manager
  targets, so four agents can each run on a different key.
- **Agents.** Four wired roles (Planner, Builder, Code reviewer, Visual reviewer), each with its
  own model, endpoint override, key, folder, idle task, rank, tool permissions and memory. Card
  and editor both render.
- **Design studio.** Attach a screenshot, describe the change, send it to Dispatch. The
  screenshot travels with the brief and appears in the plan. No presets, no recipes, no canvas.
- **Machine verification.** `npm run verify` passes: typecheck, TurboModule codegen check,
  zero-warning ESLint, and the Jest suite in both the default and Windows configurations.

## What is not proven yet

- **A full coordinated run.** A brief has not been carried through planner -> builder ->
  reviewer -> completed in a running build. Plan review, approval, parallel agents, handoffs,
  code proposals, image artifacts, visual review, cancellation and history all have unit and
  rendering coverage, and the surrounding wiring (endpoint, keys, models, project folder) is
  verified - but the live path with a real model has not been observed completing.
- **Computer use.** The capture/vision loop is implemented and contract-tested; a live
  frame-to-action loop with a real model has not been observed.
- **Live review quality.** Reviewers, revision limits and human gating are exercised in tests;
  the quality of a real model's plan or review has not been judged.

## Known defects

1. **Accessibility activation does not work on buttons.** Assistive technology and automation
   that invoke a control's default action (`DoDefaultAction`) do not press it; only a physical
   pointer click or a keyboard activation does. Screen readers and scripted UI testing cannot
   drive the app. This is the highest-priority defect in the codebase.
2. **`Ctrl+1..9` is inconsistent.** The sidebar shortcuts fire when a nav item has focus and are
   ignored from some screens, for example Agents.
3. **Tab focus walking is unstable.** Focus sometimes cycles and sometimes stops with nothing
   focused, so keyboard-only use is not dependable on its own.
4. **Sidebar items below the fold.** The nav list scrolls, and scrolled rows report accessibility
   bounds offset from where they are drawn, so scripted clicks on lower items can land on the
   wrong row. Tab + Enter selects them correctly.

## Keys and secrets

Provider keys live in Windows Credential Manager under `Dispatch AI provider:<slotId>`. They are
not in this repository, not in Async Storage, and not in build output. What is stored locally in
Async Storage (`%LOCALAPPDATA%\Dispatch AI\AsyncStorage.db`) is non-secret: endpoint, model IDs,
roles, review preferences, run history, project folder.

Before any release, confirm the tree is still clean:

```powershell
git grep -I -n -E "nvapi-|sk-[A-Za-z0-9]{20}|ghp_|github_pat_|xox[bpa]-|AIza|PRIVATE KEY"
```

A hit is either a placeholder in a test or a leak. The only deliberate matches are the
redaction tests in `__tests__/`, which use fake values.

## Layout

| Path | What it is |
|------|------------|
| `src/` | App code. |
| `windows/` | C++ TurboModule, app project, packaging project. |
| `__tests__/` | Jest suite. |
| `scripts/` | Asset generation (`npm run assets:build`). |
| `PRODUCT.md` | Product scope. |
| `GATES.md` | Verification gates. |

## License

See [LICENSE](./LICENSE).
