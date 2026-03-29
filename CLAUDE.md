# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

这是一个基于Web的图片打标工具，支持在图片上进行点、矩形、四边形标注，并添加描述信息。

## Development Commands

### Running the Development Server

```bash
# Start local HTTP server
python3 -m http.server 8080

# Then open in browser
open http://localhost:8080
```

### Testing

This is a pure frontend application with no test suite. Manual testing is done through the browser interface.

## Architecture Overview

### Project Structure

```
├── index.html          # Main entry point
├── css/
│   └── style.css       # All styling
├── js/
│   ├── app.js          # Main application logic
│   ├── canvas.js       # Canvas rendering management
│   ├── annotation.js   # Annotation data management
│   ├── tools.js        # Drawing tools (Point, Rect, Quad)
│   ├── selectTool.js   # Selection and editing tool
│   └── keyboard.js     # Keyboard shortcut handling
└── DESIGN.md           # Design documentation
```

### Key Architectural Patterns

1. **Class-based Architecture**: All major components are ES6 classes
   - `LabelApp`: Main application controller
   - `CanvasManager`: Handles canvas rendering and coordinate transformations
   - `AnnotationManager`: Manages annotation data (add, delete, export)
   - Base `Tool` class with implementations: `PointTool`, `RectTool`, `QuadTool`, `SelectTool`

2. **Event-driven UI**: User interactions flow through:
   - HTML event listeners in `app.js`
   - Delegated to active Tool's event handlers (onClick, onMouseDown, etc.)
   - Canvas re-rendering triggered by state changes

3. **State Management**: No framework - direct state in class instances:
   - `annotationManager.annotations` Map stores all annotations
   - `currentImage` tracks active image
   - `selectedAnnotationId` for selection state
   - Tools maintain their own drawing state (e.g., `isDrawing`, `points`)

### Important Implementation Details

- **Coordinate Systems**: All annotations store coordinates in image space (pixels). CanvasManager handles screen-to-image coordinate conversion.

- **Annotation Types**: Type field values are `'point'`, `'rect'`, `'quad'`. Note: internally still called 'polygon' in some legacy data structures.

- **Keyboard Shortcuts**: Registered via KeyboardManager. Important: arrow keys are used for nudging selected annotations when selection tool is active, NOT for switching images (use PageUp/PageDown).

- **Data Export**: Exports to JSON with format `{ "imageName.jpg": [annotationArray] }`

## Common Development Tasks

### Adding a New Tool

1. Create tool class extending `BaseTool` in `js/tools.js` or new file
2. Implement: `activate()`, `deactivate()`, `onClick()`, `onMouseMove()`, `onMouseUp()`
3. Add tool button to `index.html` with `data-tool="toolname"`
4. Register in `app.js` `initTools()` method
5. Add keyboard shortcut in `initKeyboard()`
6. Add tool name/icon mappings in `updateStatusBar()` and `updateAnnotationList()`

### Debugging Canvas Issues

- Check coordinate conversion: `CanvasManager.screenToImageCoord()` and `imageToCanvasCoord()`
- Verify `render()` is called after state changes
- Look for `tempPoints`, `tempRect` for incomplete drawings

### Modifying Annotation Structure

If changing the annotation data model:
1. Update `annotation.js` - `addAnnotation()`, validation logic
2. Update `canvas.js` - `drawAnnotation()` rendering
3. Update `selectTool.js` - selection/hit detection if needed
4. Consider JSON export/import compatibility

## Files to Read for Understanding

- **Start here**: `DESIGN.md` - comprehensive design documentation
- **Entry point**: `js/app.js` - LabelApp class, initialization flow
- **Data layer**: `js/annotation.js` - AnnotationManager, data structures
- **Rendering**: `js/canvas.js` - CanvasManager, drawing logic
- **Tools**: `js/tools.js` - Tool classes, user interaction patterns
- **Selection**: `js/selectTool.js` - Complex editing interactions