<div align="center">
  <img src="./public/draft-logo.png" alt="Draft Logo" width="220" />
  <h1>Draft — Spatial Multiplayer Coding &amp; STEM IDE</h1>
  <p><strong>Zero-setup, offline-first multiplayer coding lab for students, study groups, and classrooms.</strong></p>
  <p>Built for <strong>Cosmo Hacks 2026</strong> · Theme: <em>Tech for Student &amp; Community Life</em></p>
</div>

---

## Why Draft?

Students, study groups, and classrooms face the same friction every day:
- Installing Python, Node.js, and virtual environments takes half the class period (and breaks on school Chromebooks).
- Sharing code for peer debugging means pasting screenshots or fighting Git merge conflicts.
- Campus and dorm Wi-Fi drops mid-session and wipes unsaved work.

**Draft** turns the browser into a **Figma UI3 × VS Code Web hybrid IDE** with zero logins and local-first execution: share one link, drop executable **Python**, **JavaScript**, **Visualizer**, and **Markdown Study Note** frames onto an infinite canvas, wire them together like a live data pipeline, and run everything locally with WebAssembly.

---

## Core Spatial IDE Features

- **Figma UI3 × VS Code Web Shell**: Neutral dark workbench (`#141414` / `#181818` / `#1e1e1e` / `#0d99ff`), transparent cropped **Draft** logo, `38px` titlebar with central Command Center (`Ctrl+K`), `48px` Activity Bar, floating canvas toolbar (`Select V`, `Hand H`, hold `Space` to pan), and `22px` status bar.
- **Hierarchical VS Code File Explorer & Breadcrumbs**: Real workspace folder tree (`pipelines/`, `views/`, `README.md`) with colored folder icons, `1px` vertical indent guides, VS Code file-type icons, live **Outline** symbol extraction (`def`, `function`, `const`, headings), docked **Connections** list, and in-editor breadcrumb strips (`pipelines › gpa_engine.py`).
- **Monaco Editor Inside Every Frame + Focus Split-Editor**: Full VS Code editing experience (with `.nokey` so `Space` and editing keys always stay in the editor), `Ctrl+Enter` run shortcuts, duplicate/height toggles, and a 2-pane **Focus Split-Editor** showing upstream JSON input beside live console/chart output.
- **In-Browser Python (Pyodide WASM) + `micropip` Package Manager**: Run real Python 3 inside the browser and install pure-Python PyPI wheels (`sympy`, `numpy`, `pytz`, etc.) straight from the sidebar.
- **Sandboxed JavaScript Web Workers**: Isolated worker execution with 5-second infinite-loop timeout protection.
- **Live SVG Visual Output Nodes (`__visual`)**: Render interactive **bar charts**, **trajectory line plots**, and **auto-grader tables** directly inside canvas frames and the Focus Split-Editor.
- **Integrated Bottom Panel (`OUTPUT` · `DATA INSPECTOR` · `DEBUG CONSOLE`)**:
  - **Output**: Timestamped execution stream across all frames, packages, and system events (click any frame tag to jump to it on the canvas).
  - **Data Inspector**: Structured JSON cards showing exact payloads flowing across wires.
  - **Debug Console (REPL)**: Evaluate live JavaScript or Python expressions with `↑`/`↓` command history.
- **Multi-Language Support (10 Frame Types)**: Write and run **Python** (Pyodide WASM + `micropip`), **JavaScript** (Web Workers), **HTML / CSS** (live bundled **Web View**), **C / C++** (GCC 13.2), **C#** (Mono 6.12), **Java** (OpenJDK 21), **Visualizer** SVG views, and **Markdown** notes.
- **Live Web View (`WebPreviewPanel`)**: Automatically bundles workspace `HTML`, `CSS`, and `JS` frames into a sandboxed live `<iframe srcDoc>` preview (isolated without `allow-same-origin`) with Desktop/Tablet/Mobile viewport toggles, reload, Open in New Tab, and live console forwarding to `OUTPUT`.
- **Direct GitHub Source Control (Fork · Pull · Atomic Push)**: Native `GitBranch` Activity Bar tab supporting public repo Pull (zero token), GitHub PAT authentication (`localStorage` only), **Direct Fork & Open**, branch switching, live `M` / `A` / `D` tracking with inline diffs, and atomic multi-file commits via GitHub's Git Data API (with optional `.draft-canvas.json` layout sync).
- **Cipr Spatial AI Agent (Gemini 3.8 Flash / 3.5 Flash-Lite via `@google/genai`)**:
  - **3 Context Scopes**: **`File`** (active frame + immediate upstream input), **`Pipeline`** (entire wire-connected chain), and **`Canvas`** (full workspace graph).
  - **2 Permission Modes**: **`Agent`** (applies structured JSON `UPDATE_NODE_CODE`, `CREATE_NODE`, and `CONNECT_NODES` actions live into Yjs with 1-click **Undo**) and **`Hint`** (read-only Socratic study tutor that blocks code rewrites and drops `HINT_*.md` notes).
  - **Dual API Key Support**: Built-in `/api/agent` proxy (`server/ciprAgent.mjs` + Vercel Serverless `api/agent.mjs` reading `GEMINI_API_KEY`) plus **Bring Your Own Key (BYOK)** stored strictly in browser `localStorage`.
  - Inline **`Fix with Cipr`** and **`Study Hint`** buttons directly inside runtime error drawers.
- **Real-Time P2P Multiplayer & Built-In Signaling Relay (`Yjs`)**:
  - Built-in `/yjs-signaling` WebSocket relay attached directly to Vite dev & preview servers (`server/yjsSignaling.mjs`), plus a standalone `npm run signaling` server (`server/signaling.mjs`).
  - **Share & Collaborate** dialog with live signaling status, invite link, 1-click **Open Peer Tab**, **Same Wi-Fi / LAN Join Link** (`/api/network-info`), room code switcher, and customizable display names/cursor colors.
  - Backed by `y-indexeddb` so edits persist offline, with a 900ms peer-sync window on join to prevent overwriting a live host's room.
  - Portable `.draft.json` workspace export and import.

---

## 1-Click Student Templates (Cosmo Hacks Showcase)

1. **Student GPA & Aid Pipeline** — `pipelines/gpa_engine.py` computes weighted GPA → `pipelines/merit_aid.js` evaluates merit-aid tier → `views/grade_chart.view.js` renders a live semester grade bar chart.
2. **Two-Sum Test Runner** — `PROMPT.md` + `solutions/two_sum.py` test runner → `views/test_suite.view.js` renders a PASS/FAIL test-suite table.
3. **Projectile Kinematics Lab** — `sim/kinematics.py` computes `(x, y)` trajectory points → `views/trajectory.view.js` renders an SVG curve plot with max height, range, and flight time.
4. **Empty Workspace** — Clean `src/scratch.js` starter frame.

---

## Architecture

| Layer | Technology | Role |
| :--- | :--- | :--- |
| Spatial Canvas & IDE Shell | React 19, TypeScript, `@xyflow/react` v13, Tailwind CSS v4 | Infinite canvas, Activity Bar, File Tree, Floating Toolbar, Bottom Panel |
| Code Editor | Monaco Editor (`@monaco-editor/react`) | Syntax highlighting, breadcrumbs, `Ctrl+Enter` run, Focus Split-Editor |
| Python Runtime | Pyodide (WASM) + `micropip` | Zero-server Python execution & PyPI package installation |
| JS & Visualizer Runtime | Sandboxed Web Workers + React SVG | Isolated JS execution (5s timeout) & XSS-safe charts/plots/tables |
| Compiled Languages | `/api/compile` (`server/compilerProxy.mjs` + `api/compile.mjs`) | Real GCC 13 C/C++, OpenJDK 21 Java, and Mono 6.12 C# execution via Wandbox |
| Live Web View | Sandboxed `<iframe srcDoc>` bundler (`webBundler.ts`) | Real-time HTML + CSS + JS preview with viewport switcher & console bridge |
| Source Control | GitHub REST & Git Data API (`githubClient.ts`) | Direct Fork, Pull, Branch Switch, inline diffs & atomic multi-file Push |
| AI Spatial Agent | **Cipr** — `@google/genai` (Gemini 3.8 Flash / 3.5 Flash-Lite) + `/api/agent` + BYOK | Scoped context (`File` / `Pipeline` / `Canvas`), `Agent` vs `Hint` modes, structured Yjs actions |
| Multiplayer & Offline | Yjs CRDT + `y-webrtc` + `y-indexeddb` + `ws` | Built-in `/yjs-signaling` relay, P2P live cursors & local-first offline persistence |

---

## Freemium Sustainability Model

- **Student & Study Group ($0 forever)**: Full Spatial IDE, Python/JS execution, live visualizers, P2P multiplayer, offline-first storage, and `.draft.json` export/import.
- **Classroom Pro ($12 / classroom / month — Schools, Tutors & Bootcamps)**: Teacher Live View (monitor 30+ canvases), cloud workspace backups & version replay, AI study hints inside frames, assignment grading rubrics, and private school domains.

---

## Local Development

```bash
npm install
npm run dev
```

*(Includes the built-in `/yjs-signaling` WebSocket relay and LAN origin endpoint `/api/network-info`.)*

Standalone signaling server (optional):

```bash
npm run signaling
```

Build for production:

```bash
npm run build
```

### Vercel Deployment (Web + Serverless API)

Import this repo into Vercel (`vercel.json` is pre-configured to rewrite `/api/agent/status` and SPA routes). Add these Environment Variables:

| Variable | Purpose |
| :--- | :--- |
| `GEMINI_API_KEY` | Optional server-side key for **Cipr AI** (students can still use BYOK in the UI) |
| `VITE_SIGNALING_URL` | Production WebSocket relay URL from deploying `server/signaling.mjs` on Render/Railway/Fly (`wss://...`) |
| `VITE_API_BASE_URL` | Leave empty on Vercel; set to your deployed Vercel URL when packaging standalone mobile clients |

### Windows Desktop App (`.exe`)

Draft ships as a native Windows app powered by **Electron** with an embedded local HTTP/WebSocket server (`127.0.0.1:41730`), so **local + LAN multiplayer** and offline IndexedDB persistence work out of the box:

```bash
npm run electron:dev   # Build & launch desktop window locally
npm run dist:win       # Output NSIS installer + Portable .exe into release/
```

### Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+K` / `Cmd+K` | Open Command Center (Quick Pick) |
| `Ctrl+I` / `Cmd+I` | Toggle **Cipr** Spatial AI Agent pane |
| `Ctrl+Enter` (in editor) | Run active frame |
| `Ctrl+Shift+Enter` | Run full wired pipeline |
| `V` | Select & Move tool |
| `H` | Hand Pan tool |
| Hold `Space` (on canvas) | Temporary Hand Pan tool |
| `Ctrl+B` | Toggle Left Sidebar |
| ``Ctrl+` `` | Toggle Bottom Output / Inspector / Debug Console Panel |

---

## 2-Minute Cosmo Hacks Demo Script

1. **0:00 – 0:30 (Multiplayer Setup):** Open Draft, click **Share** to show `Signaling Connected` and the invite/LAN links, open a second browser tab — show live peer cursors and instant code sync with zero login.
2. **0:30 – 1:15 (Visual STEM Pipeline):** Click **Run** in the floating toolbar on *Student GPA & Aid Pipeline* — show `gpa_engine.py` (WASM) → `merit_aid.js` → live SVG bar chart + `DATA INSPECTOR` JSON output, then open the Focus Split-Editor and edit a grade.
3. **1:15 – 1:45 (IDE Power & Offline-First):** Evaluate an expression in **DEBUG CONSOLE**, explore symbols in **OUTLINE**, open **`Ctrl+K`**, toggle offline mode to prove `y-indexeddb` local-first editing, then reconnect for automatic sync.
4. **1:45 – 2:00 (Impact & Sustainability):** Highlight *Projectile Kinematics Lab* / *Two-Sum Test Runner*, `.draft.json` portability, and the **Student Free / Classroom Pro** model.
