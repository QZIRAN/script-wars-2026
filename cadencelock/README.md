# CadenceLock • Offline typing practice

Use a desktop physical keyboard on localhost or HTTPS with Web Crypto. Press **Start practice**, type a public throwaway phrase such as `sunny beat` and press Enter. Repeat three times, then type it again to compare. Choose 4–32 printable ASCII characters including a non-space. Case matters. An inconsistent phrase resets the three-take sequence.

**Never type passwords or personal information.** This educational exercise only changes a demo badge. It controls no account, resource or real lock. The screenshot uses synthetic intervals.

![Synthetic practice check, with a comparison of expected and actual beats](preview.png)

## Privacy and control

The field is disabled until Start. Only the focused practice field handles keyboard and clipboard events. Blur, Escape and clearing discard the unfinished take. Each submission clears the text and timestamps. Only running averages, a SHA-256 phrase digest and length form the practice profile. The last five numeric scores and their original match outcomes remain in this page session. The display uses paired bars for immediate feedback.

Saving is optional. **Save in this browser** writes only `average`, `length` and `digest` to localStorage under `cadence-practice-v1`. Public phrases can be guessed. Saving is inappropriate for secrets or sensitive data. Clear all removes the profile and in-memory results. When browser storage is inaccessible, practice works in memory and the interface reports if local data could not be removed. No analytics, network APIs, form submission or external assets are used. Content Security Policy blocks connections.

## 1. How do edits stay synchronized?

In `practice.js`, `field.onkeydown` appends one visible printable character and one `performance.now()` timestamp in the same branch. Five letters produce five timestamps. Backspace twice runs `timestamps.pop()` and slices off the last character twice, leaving three of each. Shift is not printable and repeat events return immediately. The capital letter then adds exactly one character and timestamp for a total of four. `gapList` subtracts adjacent times to produce three intervals, with a 1 ms floor. The field edits from the end. Delete or Reset take clears it entirely. Paste, drop and browser edits are blocked in both phases.

## 2. What score does a 300 ms gap receive against 200 ms?

`submitTake` updates the per-position mean after each matching repetition. `similarity` computes each contribution as max(0, 1 − |actual − expected| / expected). The strict example gives 1 − 100 / 200 = **50%**. The overall percentage is the arithmetic mean rounded to one decimal. In relative mode, the actual gaps are multiplied by mean(expected) / mean(actual) first. Uniformly slower typing therefore scores 100% if the rhythm has the same proportions.

`settings` requires a matching phrase and a score at least 100 minus tolerance. At 25% tolerance the threshold is 75%, so 50% is denied. At 50% tolerance it matches. The slider re-evaluates the badge without changing either score or rewriting history. A different phrase always fails.

**Development disclosure**  OpenAI Codex autonomously designed, implemented and tested this project under user direction. All application code runs in native browser APIs. There are no third-party runtime dependencies.
