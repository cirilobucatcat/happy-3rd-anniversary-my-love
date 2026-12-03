# 09: Celebration

**What to build:** A new last moment after the Letter. As she keeps scrolling, the Letter card lifts away and the Flyers rise into one last Cloud. When it thins away the Sky is gone: the Flyers hover full size and standing upright against a plain light-blush backdrop, the Closing line ("Happy 3rd Year Anniversary, my love.") writes itself on at the top, and Confetti bursts out. She can drag to spin the Flyers round, and they turn slowly by themselves while she is not touching them. Scrolling back reverses all of it and brings the Letter back.

Agreed with the Creator on 2026-12-03. The terms (Celebration, Confetti, Sign-off, Closing line) are defined in `GLOSSARY.md`.

- **The Letter ends with a Sign-off, and the Closing line leaves the card.** The card is now the greeting, the body, then the **Sign-off**, a short handwritten line in the Creator's words (placeholder "Yours, always,") that writes itself on after the body, like the greeting (about 0.6 screens). In `content/memories.ts`, `LETTER.closing` becomes `LETTER.signOff`, and the Closing line moves out of `LETTER` into its own value (for example `CLOSING_LINE`) with the new wording "Happy 3rd Year Anniversary, my love.". In `lib/letter.ts` and `components/Letter.tsx`, `closing` becomes `signOff` in `LetterSpans`, `LetterView`, `letterView` and the measuring for `liftFor` (greeting, lines, Sign-off). A long Letter still slides up inside the card.
- **Card away and the last Cloud pass (scroll-driven, rewinds).** After the Sign-off, the card lifts off the top of the screen (0.6 screens), then the Flyers rise into a Cloud that fills the screen (1.0 screen). As at every Cloud pass, everything changes while they are veiled:
  - The Sky's DOM layers, the stars and the Clouds give way to the backdrop.
  - The camera switches to a new **Celebration mode** in `lib/camera-rig.ts`, still a pure `cameraAt(progress)`. It frames the whole couple, head to shoes, in the middle of the screen below the Closing line, on a phone (portrait) and a laptop.
  - The trail and Stardust fade out as the Flyers enter the Cloud.
  - The Flyers come out facing her (front view).
- **Standing upright.** The lean is one 30° tilt on the whole pair. In `couple.glb` it is the `flying_pose` node (a single rotation about z, with both people built standing under it). In the built-in couple it is `LEAN` in `lib/flyers.ts`. Undo it inside the Cloud, and do it for both models, because the built-in couple is the fallback when the `.glb` fails. A future `.glb` without a `flying_pose` node is shown as loaded. Her hair and skirt still stream back, which reads as a breeze, and their legs are swept back a little, which is why they hover.
- **The backdrop.** Plain light blush: a smooth fade from pale pink at the bottom to soft rose at the top, with a soft round shadow under the Flyers. No Clouds, stars or Sea. The black handwriting must read clearly on it.
- **Hover.** The Flyers bob slowly and gently above the shadow, by a few percent of their height over a few seconds a cycle. This moves with time, not scroll. The shadow can soften a little as they rise.
- **The Closing line.** It writes itself on (Write-on) at the top, large, in two lines ("Happy 3rd Year Anniversary," / "my love."), over 0.9 screens, then a 0.4-screen hold ends the page. These are the Closing line's spans moved over from the Letter. It must never overlap the Flyers.
- **Confetti** (new, separate from Stardust, perhaps `lib/confetti.ts`):
  - **Look:** paper pieces that tumble and flutter, plus a few small hearts, in hot pink, coral, gold and black. There is no cream, which would vanish against the backdrop.
  - **Burst and fall:** one big burst from both sides the moment the Closing line finishes writing, then a gentle fall that never ends while she stays.
  - **Depth:** it sits in the 3D scene around the Flyers, some pieces in front and some behind, and does not turn when she spins them.
  - **Time-driven:** it moves by time, like Stardust's twinkle. Scrolling back fades it out, and coming forward past the Closing line bursts it again.
  - **Weight:** keep it light for an iPhone, for example one instanced mesh of about 150 pieces.
- **Spin:**
  - **Turntable:** dragging left or right (finger or mouse) spins the Flyers about an upright line through their middle. The spin has a little momentum that dies out. There is no zoom and no tilting up or down.
  - **Idle turn:** about 3 seconds after she lets go, they ease into a slow turn of their own, about one turn per 20 to 25 seconds.
  - **Scrolling:** vertical swipes must still scroll the page, because that is how she scrolls back. The drag surface takes horizontal drags only (`touch-action: pan-y`) and exists only in the Celebration. Everywhere else the Sky layer still takes no pointer input.
  - **Scrolling back:** the angle shown eases back to facing her as she scrolls back into the Cloud. For example, multiply her angle by a weight that goes from 1 to 0 across the pass, so the scroll-driven part stays a pure function of progress.
  - **Keyboard:** the left and right arrow keys spin them too (assumed default, not confirmed with the Creator).
- **Spin hint.** A small, quiet "drag to spin us ↔" under the Flyers appears after the Confetti burst. It fades the first time she drags and does not come back while the tab is open.
- **HUD.** The Day counter and the Progress cue fade out as the card lifts away. The Sound button stays.
- **Plain list (no WebGL or Reduce Motion).** After the Letter (now with its Sign-off), it shows the Closing line in large handwriting above a still picture of the Flyers standing upright, with alt text such as "The two of us". There is no Confetti and nothing spins.
  - A script makes the picture once from `couple.glb`. For example, `scripts/make-celebration-still.mjs` renders the upright couple in headless Edge and writes `public/celebration/flyers.png`.
  - Re-run the script whenever `couple.glb` changes, and document it in the README.
- **Length.**
  - **Letter section:** about 7.1 screens, down from 7.8. That is rest and card 2.0, greeting 0.6, body about 3.9 for the placeholder Letter, and Sign-off 0.6.
  - **Celebration:** 2.9 screens (card away 0.6, Cloud 1.0, Closing line 0.9, hold 0.4).
  - **Whole page:** about 56.2 screens, about 6.1 minutes at the relaxed pace. The grilling settled on about 55.6 screens and 6.0 minutes, which left out the Sign-off's 0.6 screens.
  - Update `SCREENS` in `lib/timeline.ts`, the pacing test and what `?debug` reports.
- **Docs.** In the README:
  - `?p=1` now shows the end of the Celebration, not the Letter's last line.
  - `LETTER` has `signOff`, and the Closing line is its own value.
  - Describe the still-picture script.

  `spec.md` already describes the Celebration as planned. Mark it built and correct anything that changed while building.

**Blocked by:** 08e: Ending, cleanup and length. 08f (real iPhone pass) comes after this ticket, so it covers the Celebration too.

**Status:** done (2026-12-03), built ahead of 08e at the Creator's request (08e is now done too). The Sign-off is the placeholder "Yours, always," until the Creator sends the real one. Checked in headless Chrome against the production build at 390 x 844 (emulated touch) and 1440 x 900, with `couple.glb` and with the built-in couple; the real iPhone check is 08f.

Built as: the last Cloud is a screen-wide veil drawn over everything, and the backdrop, the Celebration camera and the upright pose switch at its heart while it covers the screen. The camera is level, in front of the Flyers, and frames the whole couple whichever way she spins them, so on a phone their width decides their size (about a third of the screen's height). With the placeholder Letter (92 words) the page is 55.3 screens and 6.0 minutes, not the 56.2 and 6.1 planned (those assumed a 110-word Letter); the pacing test allows 355 to 375 seconds.

**Needs from the Creator:** the real wording of the Sign-off (the placeholder is "Yours, always,"). Nothing else. It uses the `couple.glb` already in `public/models/`.

- [x] The Letter card ends with the Sign-off, which writes itself on after the body. The Closing line is no longer on the card, and a long Letter still slides up so the newest line stays in view.
- [x] Scrolling on, the card lifts away and the Flyers rise into a Cloud. When it clears they hover full size and upright, facing her, against the light-blush backdrop, with the Sky, stars, Clouds, trail and Stardust gone and no visible jump, on a phone (portrait) and a laptop.
- [x] The Closing line writes itself on at the top in two lines and never overlaps the Flyers, on a phone and a laptop.
- [x] The Confetti bursts from both sides once the Closing line is written, then keeps falling gently. Pieces are in front of and behind the Flyers, do not turn when the Flyers spin, and use hot pink, coral, gold and black, with a few hearts.
- [x] A horizontal drag (finger or mouse) spins the Flyers with a little momentum, and a vertical swipe still scrolls the page. There is no zoom. After she lets go they ease into a slow turn of their own. (Touch checked with emulated touch only; a real finger is 08f.)
- [x] The spin hint shows after the burst and is gone after her first drag.
- [x] The Day counter and the Progress cue fade out, and the Sound button stays.
- [x] Scrolling back, the Flyers turn back to face her, the Confetti fades, the Cloud closes, and the Letter returns with its Sign-off. Coming forward again plays it all again, burst included.
- [x] It works with the built-in couple as well. Check by moving `couple.glb` aside.
- [x] The plain list shows the Closing line above the still picture after the Letter, with no Confetti and nothing spinning.
- [x] `?debug` shows about 56.2 screens and about 6.1 minutes, and the pacing test in `lib/timeline.test.ts` matches. (55.3 screens and 6.0 minutes with the 92-word placeholder Letter; see above.)
- [x] Tests cover the new seams:
  - the timeline spans (Sign-off, card away, the last Cloud pass, Closing line, hold)
  - the Celebration camera, with the whole couple in view below the Closing line on both screen shapes
  - the upright pose for both models
  - the spin weight reaching 0 when she scrolls back into the Cloud
  - the Confetti burst and its fade on scrolling back
  - the plain list's order
- [x] Typecheck, production build and the full test suite pass. The README is updated.
