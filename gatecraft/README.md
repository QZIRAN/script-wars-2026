# GateCraft

A discrete-time digital circuit workbench. Open `index.html` or serve this directory on localhost. The demo starts with a running pulse adder. Reloaded workspaces open paused.

![Pulse adder with its four-channel logic trace](preview.png)

## Try it

- Pick a component, then click a free grid point. Drag its body to move. Click an output on the right, then an input on the left. An occupied input is replaced. Fan-out and self-feedback are allowed. Click a wire to remove it. Escape cancels.
- Moving a node into a wire's path triggers a detour. `drawLinks` keeps direct routes when clear and otherwise uses a bounded breadth-first search on a finer routing grid. Crossing wires remain independent. Only pin connections affect logic.
- Click the little switch to toggle. Mint indicates 1, gray indicates 0. Each gate and LED has one tick of delay. Clock flips every four ticks. Press Step to pause and advance once. Set the rate from 1 to 32 ticks/s.
- Select a node to inspect its trace in the last channel if it isn't already shown. Delete removes it. Ctrl/Cmd+Z and Ctrl/Cmd+Y travel through up to 80 edit snapshots. Advancing the clock is not an edit.
- Try **SR latch**. Pulse the top switch for two ticks and release. The upper output stays low. Pulse the lower switch for two ticks and release to set it high. Avoid asserting both at once. Releasing both simultaneously can oscillate in this ideal synchronous model.

## 1. What happens in two ticks of the latch?

In `engine.js`, `stepSimulation(graph)` freezes outputs in `old`, reads wires into `inputs` (unconnected pins default to zero), computes `nextStates`, then commits all nodes. Wires reference the source value. No evaluation follows an edge recursively.

Start the SR preset with node 3 (Q) high and node 4 (Q̅) low. Turn Reset on (node 1), leaving Set (node 2) off.

|Tick|inputs.get(3)|inputs.get(4)|nextStates for 3, 4|LEDs 5, 6|
|---|---|---|---|---|
|1|1, 0|1, 0|0, 0|1, 0|
|2|1, 1|0, 0|0, 1|0, 0|

At tick 3 the LEDs read 0, 1. A single buffer with immediate propagation from node 3 to node 4 during evaluation would let node 4 see the new zero in tick 1, prematurely setting it high. Reversing iteration order would change the result.

## 2. Deletion and identity

In the half adder, select XOR (3). `removeNode` in `bench.js` saves an undo snapshot, then filters out that ID and **every** wire whose source or target is 3. This removes 1→3, 2→3 and 3→5. `edit` clears selection, pending wire, preview path, movement and trace data. `render` rebuilds the node and wire groups, signal indicators, counts and scope. The disconnected LED reads zero next tick. `persist` saves the new board. Only the undo snapshot retains the deleted connections.

`validate` rejects duplicate IDs before replacing a board. The placement branch in `action` builds a Set from all current IDs and searches upward from 1 for the first free integer, including after sparse imports.

## File format

JSON v1 stores `version`, preset `index` (4 for custom), `tick`, `hz`, `nodes` and `wires`. Each node has positive integer `id`, `type`, center `x,y` on a 20-unit grid and output bit `value`. Each wire has `from` and `to` node IDs and zero-based destination `pin`. The validator checks bounds, overlap, types, references and single drivers. Imports up to 64 KiB are accepted. Browser storage key `gatecraft.v1` mirrors this format after edits, once per simulated second and on page exit. Export also works without storage. History and trace samples stay in memory.

**Development disclosure**  OpenAI Codex autonomously designed, implemented and tested this project under user direction. All application code runs in native browser APIs. There are no third-party runtime dependencies.

### Counter boundary

The tick display is a twelve-digit cyclic counter from 0 through 999,999,999,999. `stepSimulation` increments modulo `TICK_PERIOD` only after computing the next signals. The period is divisible by eight, so the clock's four-high, four-low pattern crosses zero without a phase jump. No component resets. Every tick remains a valid JSON v1 value, including after a wrap during playback. Only the displayed tick wraps, with a notice in the status strip.
