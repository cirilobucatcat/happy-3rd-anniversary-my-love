# 08f: Real iPhone pass

Slice 6 of 6 of [08: Year 3 face-on climb](08-year-3-face-on-climb.md). Needs a person with a phone, so it is not something Claude can finish alone.

**What to build:** Nothing new, a check on a real device. Ticket 05 left a real-iPhone pass open, and tickets 07 and 08 added the Sea, a moving camera and 36 pictures. Headless Edge with swiftshader says nothing about frame rate or memory.

- **Frame rate:** scroll the whole story on the iPhone 15 (Safari, and the app the link goes through) and note where it stutters. The things to watch are the Sea shader and the doubled Flyers for the reflection (Year 2), the Cloud count along both routes, the dive and Turn-around Cloud passes, and the Celebration (ticket 09): the Confetti while she spins the Flyers.
- **Memory:** at most 4 photo textures held at once, with the 36 real pictures in, not placeholders. Watch for the page being reloaded by Safari.
- **Feel:** the dive, the Turn-around, the Face-on climb, the Letter and the Celebration. Does the camera swing read as smooth? Are Year 3's pictures on screen long enough? (Each one is in view for only about a quarter of its 0.8 screens, about 1.5 seconds at a relaxed pace; see 08e.) Is the Letter card clear of the Flyers? Does a sideways drag spin the Flyers while an up-or-down swipe still scrolls?
- **Other open items from ticket 05:** the keyboard on the gate, the song and sound button, a timed read-through of the whole story.
- **Fix what it finds.** A cheap fix goes straight in (fewer Clouds, a smaller Sea plane, a lower pixel ratio). Anything bigger becomes its own ticket.

**Blocked by:** 08e: Ending, cleanup and length, and 09: Celebration (so the pass covers the new ending too). Better after the real pictures are in (ticket 06).

**Status:** ready for the phone (2026-12-04). `?debug` now measures what this pass needs (below), and a production build was served on the local network for it. Waiting on the Creator's iPhone; the boxes below stay open until then.

**Needs from the Creator:** the iPhone and a link to a build on it (deploy preview or the local network). Say what you see, or send a screenshot of what `?debug` shows after scrolling the whole story.

## Ready for the pass

`?debug` did not show what this pass asks for: it had a frames-per-second figure smoothed from GSAP's `dt`, and GSAP shortens any gap over half a second to 33 ms, so the worst stalls never showed; and it had no texture counts. It now shows (debug only, nothing she sees):

- frames per second, the frame time and the slowest frame of the last 2 seconds, timed by the wall clock (time with the page hidden is not counted);
- the photo textures held now and the most at once. The photo pool cannot hold more than 4 by its own design (`lib/textures.ts`), so this only shows the pool at work;
- every texture on the graphics card now and the most at once, as three.js counts them. This is the memory check: if it keeps climbing as the story is scrolled back and forth, something is not freed. iPhone Safari does not let a page read its own memory use, so this is the nearest figure;
- for each part of the story reached so far (Intro, How we met, Year 1, the dive, Year 2, the Turn-around, Year 3, the Letter, the Celebration), how many frames took over 25 ms (a missed refresh at 60 Hz) and the slowest. A slow frame counts towards the part it was drawn in, even if the stall lets the scroll reach the next part. The dive is its Cloud pass into Year 2 until the Flyers are level over the Sea; the steep plunge just before it is in Year 1's row. The Turn-around is the pull-up out of the Sea until the Cloud pass into Year 3 clears.

The timing and the parts are `lib/frame-log.ts` (tested); the overlay is `components/DebugOverlay.tsx`. Checked in headless Chrome against the production build at 390 x 844, scrolling the whole story down, back up and down again: every part is named in story order and the overlay fits the width; the photo pool held at most 4; the graphics card held 42 textures at the end of both passes down and 43 back at the top, at most 46, so nothing piles up; and a 1 to 1.2 second stall while the page loads shows in the Intro's row (the old overlay would have counted it as 33 ms). Frame rates in headless Chrome mean nothing (it draws in software); that is why this pass needs the phone.

**How to open it on the phone:** `npm run build`, then serve `out/` on the local network: `npm start` prints a Network address, or, with nothing to download, `python3 -m http.server 3000 --bind 0.0.0.0 --directory out` and the Mac's Wi-Fi address (System Settings, Wi-Fi, Details). With the iPhone on the same Wi-Fi, open `http://<that address>:3000/?debug`. Allow incoming connections if the Mac asks. For the app the link goes through, send the same address to yourself in that app. A Netlify deploy preview also works, and is needed to try it over mobile data.

**How to run it**, in this order, with Low Power Mode off (it holds Safari to 30 frames a second, and then every frame counts as slow):

1. **Frame rate and memory**, with `?debug` (it skips the gate): scroll the whole story at a relaxed pace, all the way into the Celebration, and spin the Flyers there. Then take one screenshot of the overlay. Then scroll back to the top and down again, and take another: the GPU textures should come back to about the same numbers, and a page Safari reloaded starts the table from nothing. Do this in Safari and in the app the link goes through.
2. **Feel**, without `?debug` (the overlay covers the top of the screen): the dive, the Turn-around, the Face-on climb, Year 3's pictures, the Letter card and the Flyers, the Celebration's spin against scrolling.
3. **Ticket 05's leftovers**, with the plain link: the gate and its keyboard, the Sound button (only once the song is in), switching to another app and back, and a timed read-through.

The pictures are still the placeholders: 1200 x 1500 SVGs, so each photo texture is about the size a real 1600 px photo makes and the counts mean the same, but the download and decoding of real JPEGs are not yet tested. Run step 1 again once the real pictures are in.

- [ ] The whole story scrolls on the iPhone 15 without a stall that spoils a moment (the dive, Year 2, the Turn-around, the climb, the Letter, the Celebration).
- [ ] Memory stays steady across the story and Safari does not reload the page.
- [ ] The Turn-around and the Celebration look right by eye on the phone, and spinning the Flyers never gets in the way of scrolling back.
- [ ] Anything found is fixed or written up as a ticket, and this ticket records what was seen.
