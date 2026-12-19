# PixelReplay

Open `index.html` directly or on a local static server. A new canvas starts blank. Load the original Orbit cat sample to try Replay immediately. Pick a color, click or drag to paint, or move with arrow keys and press Space. Erase, fill adjacent pixels of the same color, toggle grid lines, or download a 512 × 512 transparent PNG.

![Orbit cat painted on the 16 by 16 DOM canvas](preview.png)

## 1. What does a five-cell drag store?

`begin` starts one Map named `active.edits`. A horizontal stroke across the first five blank pixels with the default pencil makes a single array on `undoStack`:

```js
[
  {i:0, before:null, after:'#633fd3'},
  {i:1, before:null, after:'#633fd3'},
  {i:2, before:null, after:'#633fd3'},
  {i:3, before:null, after:'#633fd3'},
  {i:4, before:null, after:'#633fd3'}
]
```

`i` is row × 16 + column, starting at zero. `change` checks Map membership before writing, so another visit cannot replace the original color. Unchanged pixels are omitted. `paint` interpolates skipped cells. Pointer capture, cancellation, lost capture and blur end the gesture even outside the board. All drawing listeners are on the grid. `end` feeds the ordered Map values to `commit`, which resets redo only when something changed.

`travel` moves a stroke between stacks and writes its before or after values. Ctrl/Cmd+Z undoes, Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z redoes. The whole fill or clear operation can be undone once. Local storage key `pixelreplay-v1` holds the 256 colors and both stacks. `restore` validates their transitions on a separate array, including the redo branch, before restoring them.

## 2. What does replay read?

`replay.onclick` snapshots the current branch with `undoStack.flat()`, leaving redo and the saved pixels unchanged. It blanks the DOM only. `animate` spends elapsed-time credit in chronological order, reading the speed selector every frame. Switching to 2× or 4× affects the remaining actions immediately. Clear and other edit controls are disabled. `clearBoard` and the input handlers also check playback state. Stop restores the exact static artwork through `finish`. Refreshing midway likewise restores the committed version. Only PNG export uses an offscreen canvas.

**Development disclosure**  OpenAI Codex autonomously designed, implemented and tested this project under user direction. All application code runs in native browser APIs. There are no third-party runtime dependencies.
