# Test guesses

Ken, 3 Dec 2026: "keep a text file with your GUESS on whether tests were needed, and then the ACTUAL on whether there was a failed test. if you didn't run any tests, because you thought none were needed, fine. the actual is '?', and if later testing finds a problem fill it in."

One line per change, newest last.
- **Guess:** whether tests were needed.
- **Actual:**
  - **fail** if a test found a problem the change caused (what it was);
  - **pass** if tests ran and found nothing;
  - **?** if none ran. Fill it in if later testing finds a problem.

The point is calibration: if small changes keep coming out "?" and never turn into a later failure, test them less. Where a test catches a real failure, that kind of change needs one.

| Date | Change | Who | Guess | Actual |
|---|---|---|---|---|
| 3 Dec | Day 24 → 48 min (`DayMinutes`) | me | no | pass (the sun box ran; only its own 24-minute expectation needed updating) |
| 3 Dec | Dropdown labels: loggia/balcony wording, crypt 16 and 23 | me | no | ? |
| 3 Dec | District chance: themeChance × area curve | worker | no | pass (150/150) |
| 3 Dec | Dropdown: crypt 11 → crypt 771, cave 16 dropped | me | no | ? |
| 3 Dec | Hall loggias and balconies | worker | yes | fail (colonnade columns under a balcony's edge; fixed) |
| 3 Dec | Migration step 2, hall pieces | worker | yes | fail (cave 14: a 1.5-block rise at a ledge stair; halls below 0 broke room walls; fixed) |
| 3 Dec | Migration step 3, districts | worker | yes | fail (147/150 at first: slabs on turning stairs, a dais raising a stair's head; fixed) |
| 3 Dec | Entry room's blue teleporter | worker | yes | fail (cistern 3: the river took the wall beside the spawn; fixed) |
| 3 Dec | Rename Blueprint → Massive | worker | yes | pass |
| 3 Dec | Last area keeps ticking | worker | yes | fail (blocks changed in the left area dirtied the current area's chunks; fixed) |
