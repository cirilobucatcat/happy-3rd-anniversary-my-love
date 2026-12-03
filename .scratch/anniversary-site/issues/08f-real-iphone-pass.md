# 08f: Real iPhone pass

Slice 6 of 6 of [08: Year 3 face-on climb](08-year-3-face-on-climb.md). Needs a person with a phone, so it is not something Claude can finish alone.

**What to build:** Nothing new, a check on a real device. Ticket 05 left a real-iPhone pass open, and tickets 07 and 08 added the Sea, a moving camera and 36 pictures. Headless Edge with swiftshader says nothing about frame rate or memory.

- **Frame rate:** scroll the whole story on the iPhone 15 (Safari, and the app the link goes through) and note where it stutters. The things to watch are the Sea shader and the doubled Flyers for the reflection (Year 2), the Cloud count along both routes, the dive and Turn-around Cloud passes, and the Celebration (ticket 09): the Confetti while she spins the Flyers.
- **Memory:** at most 4 photo textures held at once, with the 36 real pictures in, not placeholders. Watch for the page being reloaded by Safari.
- **Feel:** the dive, the Turn-around, the Face-on climb, the Letter and the Celebration. Does the camera swing read as smooth? Are Year 3's pictures on screen long enough? (Each one is in view for only about a quarter of its 0.8 screens, about 1.5 seconds at a relaxed pace; see 08e.) Is the Letter card clear of the Flyers? Does a sideways drag spin the Flyers while an up-or-down swipe still scrolls?
- **Other open items from ticket 05:** the keyboard on the gate, the song and sound button, a timed read-through of the whole story.
- **Fix what it finds.** A cheap fix goes straight in (fewer Clouds, a smaller Sea plane, a lower pixel ratio). Anything bigger becomes its own ticket.

**Blocked by:** 08e: Ending, cleanup and length, and 09: Celebration (so the pass covers the new ending too). Better after the real pictures are in (ticket 06).

**Status:** not started

**Needs from the Creator:** the iPhone and a link to a build on it (deploy preview or the local network). Say what you see, or paste what `?debug` shows (frame time and ticker count).

- [ ] The whole story scrolls on the iPhone 15 without a stall that spoils a moment (the dive, Year 2, the Turn-around, the climb, the Letter, the Celebration).
- [ ] Memory stays steady across the story and Safari does not reload the page.
- [ ] The Turn-around and the Celebration look right by eye on the phone, and spinning the Flyers never gets in the way of scrolling back.
- [ ] Anything found is fixed or written up as a ticket, and this ticket records what was seen.
