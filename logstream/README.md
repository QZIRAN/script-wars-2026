# LogStream 50K

Open `index.html` or serve this directory with a static server. A local simulation starts immediately. Pause freezes ingestion. Filter by severity, press / to search, then use Enter and Shift+Enter to cycle through matches. Click any row for its complete text. Jump to latest reattaches the view to the tail.

![Live local event stream with a virtual viewport](preview.png)

## Source and retention

The public brief references a starter named `generator.js`. I found no download link in the public brief and the site's root file returned HTTP 404. This directory contains an **original local substitute** matching the stated workload. Compatibility with an unpublished starter has not been verified. The adapter exposes `initial()` (50,000 historical events), `start(callback)` (one event every 40 ms in an active foreground tab) and `pause()`. The active clock uses performance.now() deltas. Each 40 ms of accumulated time earns one event. Late callbacks emit at most five per batch. Pause, hidden pages, freeze and gaps longer than one second discard any backlog. Resume starts a fresh 40 ms interval. Events have id, UTC time, level, service and message. The sparkline groups the latest 1,500 events into 60 bins of 25, equivalent to 60 seconds of active streaming.

The total counts all events received. Filtered count covers retained events only. At 250,001 events, the oldest 10,000 are discarded and indexes rebuilt. `append` uses record IDs to preserve the visible anchor and selected result when retained. This bounds memory and spacer height. Pause stops the generator, while browsing history only detaches the viewport.

## 1. How does the renderer stay within 60 rows?

`app.js` creates exactly 60 reusable row objects once. `schedule` coalesces changes with requestAnimationFrame. `paint` reads scroll position, sets the spacer to filtered length × 34 px and attaches at most min(length, 60, ceil(view height / 34) + 6) rows. The viewport is capped at 54 rows in CSS even when zoomed out. Overscan starts three rows above the first visible index when possible. The pool moves by start × 34 px. `drawRow` skips unchanged record and query pairs. `field` inserts text nodes and mark elements, so incoming markup stays plain text.

## 2. How do following and filtered jumps work?

The wheel handler detaches on upward input. Native scrolling compares the current coordinate with `lastTop`. After a programmatic write, `paint` records the actual clamped value immediately, so the later scroll event has no delta. A lower position seen before the event also detaches in `paint`. Reaching the bottom by scrolling down or pressing Jump restores following.

`indexRecord` checks severity first and records match positions in the filtered `visible` array. Search spans the displayed fields and highlights literal case-insensitive matches. `go` wraps the cursor, reads `i = hits[cursor]`, then targets row i minus half a viewport of whole rows, multiplied by 34 px and clamped to the scroll range. The selected row's ID provides the highlight independently of its position in the pool.

**Development disclosure**  OpenAI Codex autonomously designed, implemented and tested this project under user direction. All application code runs in native browser APIs. There are no third-party runtime dependencies.
