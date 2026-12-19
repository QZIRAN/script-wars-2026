# PortalTab • Twin courts

Serve this folder on localhost or HTTPS. Use the same URL, browser profile and zoom in **two separate visible windows** on one screen. Place them side by side, or stack one above the other for the optional vertical mode. The **Open peer window** button can open the second one. If popups are blocked, open the URL manually. Resize the windows if necessary. The HUD first identifies a peer, then shows an arrow when the facing edges line up. The cyan segment is the usable crossing area.

Drag anywhere on the ball's court in the desired direction and release. Longer drags produce higher speeds. **Reset ball** gives the local court ownership and resets both counters. Separating the windows restores the walls. Closing one leaves a playable solo court.

![Ball heading toward a connected right edge](preview.png)

## 1. Which values cross the channel?

`bounds()` in `physics.js` estimates the browser border as half the outer/inner width difference. The content origin is screenX plus that border, and screenY plus the outer/inner height difference minus the bottom border. Both windows advertise their rectangles on resize and every 180 ms. `aperture` uses the overlap of the two content heights. The outer edges must be between 36 px of overlap and 110 px of separation. A ball that cannot fit inside the overlapping area bounces.

`post` adds kind, id and birth to every BroadcastChannel message. `transfer` sends a cross message with destination ID `to`, revision, trips, direction (1 right, −1 left), horizontal overshoot `over`, unconsumed frame time `remaining`, `vertical`, `screenX`, `screenY`, vx and vy. Distances use CSS pixels and velocities use pixels per second.

The sender adds its content origin to the local ball y. In `receive`, the receiver subtracts its own origin. If B starts 72 px below A, y = 300 on A becomes 228 on B. The x coordinate is the overshoot at the left entrance or width minus overshoot at the right entrance. The radius clamp guards against resizing in flight. Velocity components are copied unchanged. For stacked windows, `transposeBox` lets the same collision routine work along the vertical axis. The receiver subtracts its own content x origin from screenX and enters from the top or bottom.

## 2. What prevents duplicate transfers?

`simulate` advances only an owned ball. `advance` splits delta time into steps of at most 1/240 s. On the first center-plane crossing it returns immediately. `transfer` captures the outgoing state and **sets ball to null before posting**. Further frames have nothing to advance. The intended peer accepts only a newer (revision, writer ID) pair. It consumes the unused part of that frame once. On discovery both sides elect the older court with a UUID tie-break. A reset also advances the revision.

Animation uses requestAnimationFrame. When a visible popup receives no frames for 48 ms, a timer can drive the same monotonic simulation clock. The maximum catch-up is 200 ms. A bye message ends a session, and a missing heartbeat triggers recovery after 1,350 ms plus up to one check interval. `stop` cancels timers and animation and closes the channel on unload or pagehide.

This edition targets two windows. Browser frame dimensions are estimates. Different zoom factors, monitor scaling or hidden windows may disturb alignment and scheduling.

**Development disclosure**  OpenAI Codex autonomously designed, implemented and tested this project under user direction. All application code runs in native browser APIs. There are no third-party runtime dependencies.
