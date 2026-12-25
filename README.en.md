# Xiangqi Notation Studio

> A desktop tool for **Chinese chess (Xiangqi) notation authoring, review, and branch study**.
> Supports standard notations, a multi-branch memory tree, node annotations, and JSON / PGN / plain-text import & export.

[中文](./README.md)

![Application interface screenshot](./docs/interface.png)

---

## Feature Overview

> Interface guide: the top toolbar handles main-line export and memory tree import/export; the left side holds the board (with zoom and turn info); the right side stacks the notation style switcher, the move list (with undo/redo), and the memory tree (with annotations and expand/collapse).

### 1. Full Chinese chess rules engine

- All piece movements: chariot, horse, cannon, elephant, advisor, general, pawn
- Constraints such as blocking the horse's leg, blocking the elephant's eye, cannon requiring a screen, advisors and elephants staying in their own palace, elephants not crossing the river
- **Flying general**: the two generals may never face each other on an open file
- Capturing the enemy general directly is forbidden
- Full legality check before a move is applied: valid movement + not exposing your own general + no facing generals

### 2. Four notation styles, switchable in real time

| Style | Example | Notes |
|---|---|---|
| Chinese notation | `炮二平五`、`马八进七`、`前车进三` | Follows Xiangqi convention: red uses Chinese numerals, black uses Arabic numerals |
| ICCS | `H2E2`、`G0E2` | Red in uppercase, black in lowercase |
| Western | `RH2E2`、`Ng0e2` | Red in uppercase, black in lowercase |
| Coordinate | `炮8,1→5,1`、`马1,10→2,8` | Row/column coordinates with capture marker |

Switching a style instantly regenerates the entire record, including every branch in the memory tree. Exporting PGN / notation text follows the current style, and filenames are tagged with the style (`cn`/`iccs`/`en`/`coord`). Import automatically recognizes Chinese/ICCS/Western/Coordinate formats.

### 3. Memory tree (branch study)

- Playing a different move in the same position automatically creates a **parallel branch**; existing branches are never overwritten
- The tree is organized as root → fork point → branch tips, one branch per row
- Fork points are marked with `⑂ N 条分支`; the move list shows the same `⑂` indicator
- **Expand / Collapse all** as a single toggle button that switches label based on current state
- Click any row to jump directly to that position
- Fixed-height panel: scrolls vertically when content overflows, and horizontally when it exceeds the width; the panel grows with the window height (including OS fullscreen)

### 4. Node annotations (checkpoints)

- Add an annotation to the current position in one click; **edit** and **delete** at any time
- Re-annotating the same position updates the existing record instead of creating a duplicate
- Annotations are bound to memory tree nodes and travel with branches through export

### 5. Automatic game-over detection

| Result | Condition |
|---|---|
| Red wins / Black wins — Checkmate | The checked side has no legal reply |
| Red wins / Black wins — Stalemate | The side to move is not in check but has no legal move (a loss under Xiangqi rules) |
| Draw — No attacking pieces left | All chariots, horses, cannons and pawns have been captured |
| Draw — 60 rounds without a capture | 120 consecutive plies without a capture |
| Draw — Threefold repetition | The same position (including side to move) occurs 3 times |

On game over the board shows a result overlay, and the outcome is written into exported files.

### 6. Record import & export

| Format | Direction | Notes |
|---|---|---|
| JSON | Export / Import | Preserves every node, the branch structure, annotations, notation style and current position; export filenames are tagged with the style (`cn`/`iccs`/`en`/`coord`) |
| PGN | Export | Standard tag headers plus notation body, following the current notation style |
| Notation text | Export / Import | Plain-text record; supports Chinese/ICCS/Western/Coordinate formats with automatic recognition on import |

- Exporting PGN / notation text contains only the main line; exporting the memory tree JSON contains all branches and annotations
- Importing Chinese notation works by **enumerating legal moves to infer coordinates**, correctly handling forward/back/sideways moves, captures, front/back disambiguation, and same-file ambiguity
- Backwards compatible with legacy linear-record JSON

### 7. Extras

- **Autosave**: the record and annotations are written to `localStorage` and restored on next launch
- **Unsaved changes prompt**: closing or resetting the board shows different confirmations depending on whether there are unsaved moves
- **Sound effects**: synthesized sounds for move, capture, and check; audio context is unlocked on first interaction
- **Board zoom**: 50 % – 200 %; click the percentage to reset to 100 %
- **Adaptive height**: the record and memory tree panels grow with the window height (including OS fullscreen)
- **Undo / redo**: step backward and forward; buttons are hand gestures 👈 / 👉 and widened to avoid wrapping
- **Click-to-jump**: click any move in the record to jump to that position
- **Responsive layout**: narrow screens (iPad portrait / phone) switch to a stacked layout
- **PWA support**: installable to the iPad / phone home screen and usable offline (Service Worker cache)
- **Cross-platform**: Electron desktop app for macOS (native arm64 on Apple Silicon), Windows and Linux

---

## Getting Started

### Install dependencies

```bash
npm install
```

> If the Electron binary download is slow, use a mirror:
> ```bash
> ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/" npm install
> ```

### Development

```bash
npm run dev
```

- Main process (Electron): `npm run dev:main`
- Renderer (Vite + React): `npm run dev:renderer`, then open <http://localhost:5173>

### Build

```bash
npm run build          # Compile the main process (tsc) and renderer (vite build)
```

### Package the desktop app

```bash
npm run package:mac    # macOS (dmg + zip, arm64 and x64)
npm run package:win    # Windows (nsis + portable)
npm run package:linux  # Linux (AppImage)
```

Artifacts are written to `release/`.

> Packaging behind a restricted network:
> ```bash
> ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/" \
> ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/" \
> npx electron-builder --mac --arm64
> ```

### Run as a web app (PWA)

```bash
npm run serve:web      # Build, then serve at http://localhost:4173
```

---

## Usage

### Playing moves

1. Click one of your pieces to select it; all legal destinations are marked (green dots for quiet moves, red rings for captures)
2. Click a destination to move; click the same piece again to deselect it
3. Illegal moves are rejected by the rules engine and the board stays unchanged

### Studying branches

1. Play a move different from the existing one in a position, and a new parallel branch appears in the memory tree
2. Click any row in the memory tree to jump to that branch's position
3. Use **Expand all / Collapse all** to survey the tree structure
4. Click **Annotate** on a key position to write down your idea

---

## Tech Stack

- **Electron 30** — cross-platform desktop shell
- **React 18** + **TypeScript 5** — UI and typing
- **Vite 5** — renderer build
- **electron-builder** — application packaging
- No backend and no network requests; all data stays local

---

## Project Structure

```
src/
├── main.ts                  # Electron main process: window creation, renderer loading
├── preload.ts               # Preload script
├── core/
│   ├── types.ts             # Type definitions (pieces, moves, annotations)
│   ├── board.ts             # Initial board layout
│   ├── rules.ts             # Rules engine: move legality, check, checkmate
│   ├── status.ts            # Game-over detection: checkmate, stalemate, draw
│   ├── notation.ts          # Notation generation for four styles + Chinese notation parser
│   ├── tree.ts              # Memory tree construction, branch traversal, annotation hierarchy
│   ├── sound.ts             # Synthesized sound effects (move/capture/check)
│   ├── useGame.ts           # Game state management hook
│   └── components/
│       ├── ChessBoard.tsx   # Board rendering and interaction
│       ├── PieceGlyph.tsx   # Piece rendering
│       ├── MoveList.tsx     # Move record list
│       └── TreeView.tsx     # Memory tree panel
└── renderer/                # Renderer entry, static assets and PWA manifest
```

---

## Interactions

| Action | How |
|---|---|
| Select / move | Left click |
| Deselect | Click the same piece again |
| Jump to a position | Click any row in the move list or memory tree |
| Undo / redo | 👈 / 👉 buttons next to the record |
| Reset zoom | Click the percentage in the board toolbar |
| Fullscreen | Use the OS window fullscreen (macOS green button / double-click title bar, Windows F11) |

---

## License

[MIT](./LICENSE)
