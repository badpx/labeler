# AGENTS.md

Guidance for agentic coding assistants (Claude, Copilot, etc.) working in this repository.

---

## Project Overview

A zero-dependency, browser-based image annotation tool. Users load images from a local directory, draw points/rectangles/quadrilaterals on them, add descriptions, and export annotations to JSON.

Tech stack: vanilla ES6+ JavaScript, HTML5 Canvas, CSS3. No build step, no framework, no package manager.

---

## Running the Application

```bash
# Start local HTTP server
python3 -m http.server 8080

# Open in browser
open http://localhost:8080
```

There is no build step. Scripts are loaded via `<script>` tags in `index.html`.

---

## Testing

There is **no automated test suite**. All testing is manual through the browser. There is no `npm test`, no test runner, and no test files.

To verify a change:
1. Start the dev server (`python3 -m http.server 8080`).
2. Open `http://localhost:8080` in Chrome 86+, Edge 86+, Firefox 85+, or Safari 14.1+.
3. Exercise the affected feature manually.

---

## Linting & Formatting

There is **no linter or formatter configured** (no ESLint, Prettier, or similar). Follow code style by convention — see the Style Guidelines section below.

---

## Architecture

```
index.html              # Entry point; loads scripts in dependency order
css/style.css           # All styling; CSS custom properties for theming
js/
  canvas.js             # CanvasManager  — rendering, coordinate transforms, zoom/pan
  annotation.js         # AnnotationManager — annotation CRUD, JSON export/import
  tools.js              # BaseTool + PointTool, RectTool, QuadTool
  selectTool.js         # SelectTool — selection, drag, nudge, resize
  keyboard.js           # KeyboardManager — global shortcut registration
  app.js                # LabelApp — main controller, wires everything together
```

Script load order in `index.html` matters: `canvas.js → annotation.js → tools.js → selectTool.js → keyboard.js → app.js`.

### Key Classes

| Class | File | Responsibility |
|---|---|---|
| `LabelApp` | `app.js` | Application controller, DOM wiring, file/directory handling |
| `CanvasManager` | `canvas.js` | Canvas rendering, screen↔image coordinate conversion |
| `AnnotationManager` | `annotation.js` | Annotation CRUD, validation, JSON export/import |
| `BaseTool` | `tools.js` | Abstract tool base; subclass and override event hooks |
| `PointTool` | `tools.js` | Single-click point annotation |
| `RectTool` | `tools.js` | Click-drag rectangle annotation |
| `QuadTool` | `tools.js` | Four-click quadrilateral annotation |
| `SelectTool` | `selectTool.js` | Select, move, resize, nudge existing annotations |
| `KeyboardManager` | `keyboard.js` | Register/dispatch keyboard shortcuts |

---

## Coordinate Systems

Annotations are always stored in **image-space pixels** (origin at top-left of image). `CanvasManager` converts between screen coordinates and image coordinates:

- `screenToImageCoord(x, y)` — use when reading mouse events
- `imageToCanvasCoord(x, y)` — use when rendering

Never store canvas/screen coordinates in annotation data.

---

## Annotation Data Model

```js
{
  id: "uuid-string",
  type: "point" | "rect" | "quad",  // NOT 'polygon'
  points: [{ x, y }, ...],          // image-space pixels
  description: "string"
}
```

Export format: `{ "image-filename.jpg": [ ...annotations ] }`

---

## Code Style Guidelines

### Language

- Write **all inline comments, JSDoc descriptions, and `console.*` messages in Chinese**, consistent with the existing codebase.
- User-facing strings (alerts, UI text) are also in Chinese.

### Modules

- **No ES module syntax** (`import`/`export`). All code runs as browser globals.
- Add a CommonJS compatibility guard at the bottom of every new file:
  ```js
  if (typeof module !== 'undefined' && module.exports) {
      module.exports = ClassName;
  }
  ```

### Formatting

- **4-space indentation** — never tabs.
- **Single quotes** for all string literals.
- **Semicolons** always.
- Opening brace on the **same line** as the statement (`if (...) {`, not next line).
- Use **blank lines** to separate logical sections within a method.
- Use section header comments for major logical divisions:
  ```js
  // ==================== 事件处理 ====================
  ```

### Naming

| Entity | Convention | Example |
|---|---|---|
| Classes | PascalCase | `AnnotationManager` |
| Methods / functions | camelCase | `loadCurrentImage` |
| DOM event handlers | `handle*` prefix | `handleMouseDown` |
| Tool event hooks | `on*` prefix | `onClick`, `onMouseMove` |
| Boolean state fields | `is*` prefix | `isDrawing`, `isDragging` |
| DOM element cache | stored in `this.elements` object | `this.elements.canvas` |
| DOM IDs | camelCase | `selectDirBtn` |
| CSS classes | kebab-case | `tool-btn`, `annotation-item` |

### JSDoc

Use JSDoc on **every public method**:

```js
/**
 * 将屏幕坐标转换为图片坐标
 * @param {number} screenX - 屏幕X坐标
 * @param {number} screenY - 屏幕Y坐标
 * @returns {{x: number, y: number}} 图片坐标
 */
screenToImageCoord(screenX, screenY) { ... }
```

Types use standard JSDoc notation: `{string}`, `{number}`, `{boolean}`, `{Array}`, `{Object}`, `{Function}`, `{Event}`, `{Promise}`.

### Class Pattern

- `constructor()` declares and initializes **all** instance variables explicitly.
- Call `super()` in subclass constructors.
- Tool subclasses implement `activate()` / `deactivate()` lifecycle methods.
- Perform deep copies with `JSON.parse(JSON.stringify(...))`.

### Async / Error Handling

- Use `async/await` for all file operations.
- Wrap async methods in `try/catch/finally`.
- Log with `console.error(...)` and show to user with `alert(...)`.
- Use early-return guard clauses for preconditions:
  ```js
  if (!this.currentImage) return false;
  ```
- Throw `new Error('message')` in the data layer.
- Check for `AbortError` when using File System Access API.

### DOM / UI

- Cache DOM elements once in a `cacheElements()` method, stored in `this.elements`.
- Generate dynamic HTML with template literals + `Array.map().join('')`, then set via `innerHTML`.
- Sanitize any user-provided text before injecting into HTML using `escapeHtml()` (sets `textContent`, reads back `innerHTML`).
- Use global CSS custom properties for colors — never hardcode hex values in JS.

### Coupling Convention

- Tools communicate with the application by calling `window.app.*` methods directly. This is intentional.

---

## Adding a New Tool

1. Create a class extending `BaseTool` in `js/tools.js` (or a new file).
2. Implement: `activate()`, `deactivate()`, `onClick()`, `onMouseMove()`, `onMouseDown()`, `onMouseUp()`.
3. Add a button to `index.html` with `data-tool="toolname"`.
4. Register in `app.js` `initTools()`.
5. Add keyboard shortcut in `initKeyboard()`.
6. Add name/icon mappings in `updateStatusBar()` and `updateAnnotationList()`.

---

## Debugging Canvas Issues

- Check coordinate conversion: `CanvasManager.screenToImageCoord()` and `imageToCanvasCoord()`.
- Ensure `render()` is called after every state change.
- Inspect `tempPoints` / `tempRect` for in-progress (uncommitted) drawings.
- Zoom/pan state lives in `CanvasManager`: `this.scale`, `this.userScale`, `this.panX`, `this.panY`.

---

## Files to Read First

- `DESIGN.md` — full feature requirements, architecture overview, data structures
- `js/app.js` — LabelApp class, initialization flow, event wiring
- `js/annotation.js` — AnnotationManager, canonical data structures
- `js/canvas.js` — rendering pipeline, coordinate math
- `js/tools.js` — tool base class and drawing tool implementations
- `js/selectTool.js` — complex selection/editing interactions
