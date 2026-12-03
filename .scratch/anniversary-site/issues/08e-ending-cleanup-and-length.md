# 08e: Ending, cleanup and length

Slice 5 of 6 of [08: Year 3 face-on climb](08-year-3-face-on-climb.md).

**What to build:** Finish the story. Check the ending end to end, remove everything only the old Turn-around and ticket 07's Year 3 stand-in used, and bring the pacing checks back to their tight bounds.

- **Ending:** the Flyers slow to a stop face on below the Letter card, and the Letter section (card, greeting, body, Closing line, hold) works exactly as before. Walk it with `?p=` on a phone and a laptop, including a long Letter.
- **Cleanup:** search for what is now unused and remove it, including its tests. Likely places: the Sea leg's rest-at-the-end code and `restAt` handling in `lib/sea-route.ts`, the "for now" comments in `lib/timeline.ts` (`FLY_BY_CHAPTERS`, `SCREENS`, `turnAround`) and `lib/camera-rig.ts`, anything in `lib/scene.ts` that kept the Chase camera to the end, and any `Schedule` or `Timeline` field nothing reads. Run typecheck and look for unused exports.
- **Length:** `?debug` shows about 54 screens and about 5.8 minutes at the relaxed pace (0.7 Intro, 8.0 titles, 3.6 How we met, 14.4 Year 1, 9.6 Year 2, 9.6 Year 3, about 7.8 Letter).
- **Pacing tests:** the "steady pace" check in `lib/route.test.ts` goes back to a whole-path bound of 2.2 (ticket 06 loosened it to 4.5), and the pacing test in `lib/timeline.test.ts` goes back to about 5.8 minutes with the per-section budget above.
- **Plain list and reduced motion** still carry the whole story: 3, 12, 12 and 12 Memories with Month labels, and the Letter.
- **Docs:** `spec.md`, `ARCHITECTURE.md` and the ticket 07 "Left for later" note say what is now true; parent ticket 08 is marked done.

**Blocked by:** 08a, 08b, 08c and 08d.

**Status:** done (2026-12-03). Checked in headless Chrome (SwiftShader) against the production build at 390 x 844 (emulated touch) and 1440 x 900: the ending frame by frame, the whole story every 1.4 screens, Year 3 every 0.05 to 0.2 screens, a Letter four times the placeholder's length, and the plain list under reduced motion. The real iPhone is 08f.

**Needs from the Creator:** nothing.

- [x] The Flyers stop face on below the Letter card and the Letter and Closing line work exactly as before, on a phone (portrait) and a laptop. _(The card never overlaps them, with the placeholder Letter or one four times as long, which slides up inside the card with the newest line in view. The Closing line is in the Celebration now (ticket 09).)_
- [x] There is no Turn-around just before the Letter any more, and no dead code from it or from ticket 07's Year 3 stand-in remains.
- [x] `?debug` shows about 54 screens and about 5.8 minutes. _(It shows 55.3 screens and about 5:59: ticket 09, built first, added the Sign-off and the Celebration. See below.)_
- [x] The "steady pace" check in `lib/route.test.ts` has a whole-path bound of 2.2 and passes; the pacing test in `lib/timeline.test.ts` is back to about 5.8 minutes and passes. _(About 6 minutes with the Celebration, and now section by section. See below.)_
- [x] The plain list and reduced motion still carry the whole story. _(3, 12, 12 and 12 Memories with their Captions and Month labels, the Letter with its Sign-off, then the Closing line above the still picture; no canvas.)_
- [x] The whole story, scrolled start to finish on a phone (portrait) and a laptop, has no jump, no horizontal scroll and no empty stretch. _(The page is never wider than the screen at any frame. One finding about Year 3 is under "Found on the way".)_
- [x] Typecheck, production build and the full test suite pass.

## Decisions made while building

- **The whole-path pace bound of 2.2 compares each stretch with the others seen the same way.** Ticket 06's check compared every stretch in one unit, because then the whole route was side-on and fitted to the screen. Since ADR 0002 it has two kinds of part. Up to the dive the camera is fixed: How we met and Year 1 fly about 0.4 to 1.0 Flyer heights a screen, and pace is how fast the Flyers cross the screen. From the dive on the camera follows them: Year 2, the Turn-around and Year 3 fly 10 to 12.5, and pace is how fast the world streams past. One bound across both cannot hold without undoing ADR 0002, and it would not mean anything. So the check (now on the joined route, `routeForAspect`, on all five screen shapes) holds How we met against Year 1, and Year 2, the Turn-around and Year 3 against each other, each within 2.2. The stretches run on from one to the next, a Year from the heart of one Cloud pass to the next as in ticket 06's check, so only the slow-down under the Letter is left out. The dive's second half opens Year 2's stretch: the camera switches inside that Cloud, and on its own that half flies about 2.75 times Year 1's pace, so it belongs to neither way of seeing alone. The measured worst ratios are 1.70 (a square window) and 1.25. Ticket 07's narrower version (bound 4, How we met and Year 1 only) is replaced by it. A climb flown 2.5 times too fast fails it (2.9).
- **Length after ticket 09.** This ticket's 54 screens and 5.8 minutes were written before the Celebration was built ahead of it. The budget is now Intro 0.7, titles 8.0, How we met 3.6, Year 1 14.4, Year 2 9.6, Year 3 9.6, the Letter section about 7.1 (the Closing line and its hold left it, the Sign-off joined it), and the Celebration 2.9. That is 55.9 screens and 6.1 minutes for the 110-word default Letter, and 55.3 screens and 5:59 in `?debug` with the 92-word placeholder. The pacing test keeps ticket 09's 355 to 375 seconds and now also checks every part of the page against that budget (with the 110-word default Letter, so a real Letter of another length does not break it). A Pop-out Memory 0.1 screens longer fails it.
- **What was removed:**
  - `Timeline.skyFlyBys` and `Timeline.intro`: nothing but tests read them. The tests now pick Year 3's pictures by `FlyBy.over`, which is what the scene uses, and check the Intro through the first spacer.
  - The Sea-leg test that the route "comes to rest by the end of the scroll", left over from ticket 07's stand-in, when the Sea leg came to rest. The climb leg's test covers the rest now.
  - Two exports nothing ever called: `onLayout` (`lib/scroll.ts`, unused since ticket 03) and `audioContext` (`lib/audio.ts`).
  - A stale "for ticket 08b" test comment and an unused test variable.
  - 08a had already removed the Sea leg's rest and `restAt` handling, `timeline.turnAround` and `SCREENS.turnAroundFrom`/`To`. 08a to 08d had already removed the "for now" comments.
  - Every `Schedule` field is read by the route.
- **Kept on purpose:** the camera rig and the route still work without a third Cloud pass (no Turn-around: the camera stays behind the Flyers and there is no climb leg). It is the same fallback the dive pass has for a very short story, the content always has one, and a test uses it to show that Year 2 is flown the same with or without the climb.

## Found on the way

- **Year 3's pictures are on screen only briefly.** The face-on camera rises with the Flyers, so a picture still ahead of them hangs above the top of the frame and comes in from the top only a little before they are alongside it. It is clear for an instant and then fades as it drops towards their heads (`FLY_BY_SKY`). Swept every 0.05 screens on both shapes, each picture is in view for about 0.2 of its 0.8 screens, about 1.5 seconds at a relaxed pace. The 0.55 screens between pictures show the climb, Clouds streaming past and the stars, so nothing stands still and I did not count it as an empty stretch. But it is much briefer than Year 2, where a picture is nearly always in view, and the Month label writes on mostly off screen. Making it longer would change 08a's and 08d's design, for example by slowing the climb beside each picture as the Sea leg does, or by framing more of the sky above the Flyers. That is the Creator's call, so it is noted in 08f's feel check and not changed here.
- `ARCHITECTURE.md` said Microsoft Edge is installed; it is not (Chrome is, which ticket 09 also used). Fixed there and in the spec.
