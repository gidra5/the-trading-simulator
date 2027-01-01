# Career playtests

## 2027-01-01 · Milestone 55 · Career progression and publishing

I compared Open City seed 17 on `f4d216f` with the production build for this milestone. The Career screen now has Skills, Tree and Institute. The graph and catalogue contain 100 skills across ten branches, down from 101. Research has seven skills and the Institute still has 27 subjects. A new export contains eight Academy fields, down from nine. Both runs completed without page errors.

The [career walkthrough](../scripts/play-career-journey.mjs) followed two invitations through a partnership, a cash payment and a paid work honor. The [Institute walkthrough](../scripts/play-academy.mjs) checked that a library shift with Apprenticeships earned 8 points before the partnership and 16 afterwards. Both handbooks cost 40 points. The five-stage study plan survived a checkpoint and completed while the founder was in After hours.

## 2026-12-29 · Milestone 54 · Home improvements, Career focus and histogram keyboard access

I compared production builds of `14f43a2` and Milestone 54 in Chromium 148 using Open City seed 17. I followed Next move to a townhouse after 24 shifts. For Training I started on mastered Enterprise with Research eligible for specialization.

| Check                                                            | Before | After |
| ---------------------------------------------------------------- | -----: | ----: |
| Improvement choices visible on arrival in After hours             |      0 |     5 |
| Clicks to choose an improvement after arrival                     |      2 |     1 |
| Specialization shortcuts at 59 / 60 points                        |  1 / 1 | 0 / 1 |
| Clicks from Skills through Training to the ready career           |      2 |     1 |
| Ready career pips at 59 / 60 points                               |  0 / 0 | 0 / 1 |
| Clicks to learn from Institute, Training or the default Tree      |      2 |     1 |
| Career layouts with exactly one enabled gold action               |  27/45 | 45/45 |
| Same check with the work record forced off                        |    3/5 |   5/5 |
| Collapsed histogram buttons accepting focus                       |    2/2 |   0/2 |
| Open histogram buttons reachable by keyboard and clickable        |    2/2 |   2/2 |

I checked Skills, Training, Institute and Tree with both a completed and a learnable skill selected in Tree. Neither build showed a disabled gold action or a glowing secondary. Unlocking Institute and Training already starts the work record, so I forced `started()` to return false in the test browser for five extra desktop checks. Shift+Tab now skips the collapsed histogram.

Both builds had zero console or page errors and 0 px maximum horizontal overflow across 81 layouts per build. I checked Household, Training at both balances, Skills, both Tree selections, Institute and the closed and open histogram in en-US, uk-UA and ru-RU at 1440 × 900, 390 × 844 and 320 × 568. The ready pip was vertically centered in all nine layouts.

## 2026-12-29 · Milestone 53 · Institute and Workshop focus, Exchange forms and checkbox outlines

I compared production builds of `7abcbce` and Milestone 53 in Chromium 148 using Open City seed 17. I opened Graph with Refrigeration learned and 36 points for Apprenticeships. In the Workshop I finished a flour batch, then planned preserves without timber.

| Check                                                         | Before | After |
| ------------------------------------------------------------- | -----: | ----: |
| Gold seminar buttons while a scholarship waited                |      1 |     0 |
| Extra clicks to reach affordable research in Graph             |      1 |     0 |
| Enabled gold study buttons on opening Graph                    |      0 |     1 |
| Gold recipes with a completed / blocked plan                   |  0 / 0 | 1 / 1 |
| Enter submitted an order, a schedule and a price alert         |    0/3 |   3/3 |
| Order types submitted by Enter (Market, Limit, Ladder)         |    0/3 |   3/3 |
| Floating share receipts on Exchange submit (Enter and click)   |    1/2 |   2/2 |
| Invalid entries submitted                                     |    0/5 |   0/5 |
| Bank and Market Hall options with nested outlines after Tab    |    2/2 |   0/2 |
| Options with a single 2 px outline after Tab                   |    0/2 |   2/2 |

The barter receipt matched the original quote of 7 units of food for 1 unit of tools. Each build had zero console or page errors and 0 px maximum horizontal overflow across 99 layouts. I checked the Institute list and graph, both Workshop plans, all three order types, Schedule, Price Alerts, Invest and Market Hall in en-US, uk-UA and ru-RU at 1440 × 900, 390 × 844 and 320 × 568.

## 2026-12-29 · Milestone 52 · Controlled selects, keyboard focus and chart labels

I compared production builds of `ffdc0e3` and Milestone 52 in Chromium 148 using Open City seed 17. I switched the game language inside an en-US browser and set one Chronicle revenue sample to 12,500 so both axis labels needed compact formatting.

| Check                                                        | Before | After |
| ------------------------------------------------------------ | -----: | ----: |
| Exact select values after flip, preset, order edit and reset  |    4/4 |   4/4 |
| Visible 2 px outlines after Tab on Checkbox and Range         |    0/2 |   2/2 |
| Search combobox, listbox and selected option attributes       |    0/6 |   6/6 |
| Ukrainian and Russian Chronicle axes matching game language   |    0/2 |   2/2 |

The reported select mismatch did not reproduce. For the baseline reset I exposed the existing UI kit sample setter in the test browser. The new reset button and the patent selector both showed the expected values, including the empty choice when switching boroughs. Search kept one active option during hover and arrow navigation and cleared the reference for no matches.

Each build had zero console or page errors and 0 px maximum horizontal overflow. I checked Trade Desk, Find an action, Settings with Chronicle and `/ui-kit` at 1440 × 900, 390 × 844 and 320 × 568 in en-US, uk-UA and ru-RU browser contexts (36 layouts). I repeated the 24 Ukrainian and Russian layouts in an en-US browser. The baseline kit stayed in English. The new kit loaded the saved game language.

## 2026-12-29 · Milestone 51 · Save integrity, rewind and recovery

I compared `c4ff218` with Milestone 51 in single-worker Vitest and local Chromium production builds. I paused Open City on seed 17 and activated Riverside in the fixture because firms normally open on cycle one. Closing a future and publishing a sealed report in cycle zero now survive a reload together without a damage warning.

| Check                                                            | Before    | After   |
| ---------------------------------------------------------------- | --------: | ------: |
| Cycle-zero saves accepted separately                              | 0/2       | 2/2     |
| Invalid host snapshots accepted with a 25-character name          | 1         | 0       |
| District snapshots replaced by toggling missing order 999         | 1         | 0       |
| Future frames left after two / three arrivals during confirmation | 1 / 2     | 0 / 0   |
| Cash after rewinding from $123.45                                 | $117.2775 | $117.28 |
| Cash after recovery from $123.45 in solo and multiplayer          | $111.105  | $111.10 |
| Recovery and disconnected guest dialogs with one enabled primary  | 0/2       | 2/2     |
| Rest countdown one second past the deadline                       | −1 s      | 0 s     |
| Inert Collapse region immediately after closing                   | 0/1       | 1/1     |

Recovery showed the urgent gold button. A button inside the closing region accepted focus before and refused it after. Both builds had zero console or page errors and 0 px maximum horizontal overflow across 27 layouts each. I checked recovery, the away dialog and `/ui-kit` at 1440 × 900, 390 × 844 and 320 × 568 in en-US, uk-UA and ru-RU browser contexts. The kit uses English sample text in every locale.

## 2026-12-29 · Milestone 50 · One primary action across all 13 tabs

I compared production builds of `eb608c3` and Milestone 50 in headless Chromium on local Vite preview ports 46120 and 46121. I used the same solo saves and a simulated two-founder room on seed 17. I counted visible gold buttons across the entire workspace, including the sidebar. Each row gives the count per case. Low Calm means 20%.

| Screen and competing actions                                                     | Cases | Before | After | Gold action after             |
| -------------------------------------------------------------------------------- | ----: | -----: | ----: | ----------------------------- |
| Career with two ready skills and both course cards visible                       |     1 |      4 |     1 | Learn Piece rates             |
| Institute with an expanded seminar and 60 study points                           |     1 |      1 |     1 | Study Machining for 48 points |
| Career with a ready skill, queued lunch order or expanded Institute and low Calm |     3 |      2 |     1 | Take a break                  |
| After hours with Food and Calm at 50% and a ready skill                          |     1 |      2 |     1 | Learn                         |
| After hours with low Calm                                                        |     1 |      1 |     1 | Take a break on the need row  |
| Neighbors with a letter, tender or direct trade and low Calm                     |     3 |      2 |     1 | Take a break                  |
| Multiplayer offer, counteroffer or new posting and low Calm                      |     3 |      2 |     1 | Take a break                  |
| Same two forms after Calm returned to 90%                                        |     2 |      1 |     1 | Send bid or Offer supply      |
| Invest with a deposit, sales note, listing, sealed file or hearing and low Calm  |     5 |      1 |     1 | Take a break                  |
| Invest with $0 cash and low Calm                                                 |     1 |      0 |     1 | Take a break                  |
| Exchange with a deposit, order or recurring buy and low Calm                     |     3 |      2 |     1 | Take a break                  |
| Settings with Save or Copy code and low Calm                                     |     2 |      2 |     1 | Take a break                  |
| Exchange and Settings with a ready skill and no urgent focus card                |     2 |      1 |     1 | Deposit or Save               |

All 28 cases ended with one enabled gold button and no glowing secondary buttons. The baseline Institute already hid the research highlight when a seminar was ready. The gold action moved from Share Agronomy to Study, then returned to the seminar after spending the points. On Invest the urgent focus button was gold in 0 of 6 cases before and 6 of 6 after.

Maximum horizontal overflow was 0 px in both builds across 54 layouts each. I checked the page, workspace, main panel, sidebar and focus card on Career, After hours, Neighbors, Invest, Exchange and Settings with low Calm in English, Ukrainian and Russian at 1440 × 900, 390 × 844 and 320 × 568.

`node scripts/play-tab-focus.mjs dist` checks all 13 tabs, the second ready skill’s one-click action, the inspected skill, the research-to-seminar handoff and recovery with no cash.

## 2026-12-29 · Milestone 49 · Goods, Company and guest actions

I compared production builds of `65ef326` and Milestone 49 in headless Chromium on local Vite preview ports 4549 and 4550. Both builds received the same two-founder room on seed 17. I counted visible gold buttons across the entire workspace, including the focus card, and checked which button stayed enabled.

| Competing actions                                        | Before | After | Gold action after  |
| -------------------------------------------------------- | -----: | ----: | ------------------ |
| Wholesale surge sale and low Calm                        |      2 |     1 | Take a break       |
| Route editor and low Calm                                |      2 |     1 | Take a break       |
| Wholesale surge sale and a bid ready to accept           |      2 |     1 | Open the auction   |
| Wholesale surge sale while bidding must continue         |      2 |     1 | Sell               |
| Unaffordable strike settlement and a bid ready to accept |      2 |     1 | Find striking crew |
| Affordable strike settlement and a bid ready to accept   |      2 |     1 | Settle strike      |
| Unaffordable strike settlement and low Calm              |      2 |     1 | Take a break       |
| Featured consignment and low Calm                        |      2 |     1 | Take a break       |
| Accept bid and low Calm                                  |      2 |     1 | Take a break       |
| Barter and low Calm                                      |      2 |     1 | Take a break       |
| Trade desk spot order and low Calm                       |      2 |     1 | Take a break       |
| Company registration and low Calm                        |      2 |     1 | Take a break       |
| Contract crew and low Calm                               |      2 |     1 | Take a break       |
| Project supply and low Calm                              |      2 |     1 | Take a break       |

All 14 cases left one enabled gold button and no glowing secondary buttons. I checked Goods with a surge and a live auction, Contract crew and the active metro project in English, Ukrainian and Russian at 1440 × 900, 390 × 844 and 320 × 568. Maximum horizontal overflow was 0 px across all 27 layouts in each build.

### Exchange

| Measurement                                                | Before | After |
| ---------------------------------------------------------- | -----: | ----: |
| Untouched deposit after city cash fell from $15 to $5      |    $10 |    $5 |
| Enabled gold Deposit buttons marked ready after that drop  |      0 |     1 |
| Manually entered $11 after cash fell to $4                 |    $11 |   $11 |
| Amount after choosing Cash · Max at $15 and dropping to $3 |    $15 |    $3 |
| Suggested deposit when cash rose from $0 to $5             |     $5 |    $5 |
| Schedule sell target with no shares                        |      0 |  0.01 |

The same input stayed mounted during the cash drop. Switching Schedule from buy to sell with no shares now says “Reduce the target or free up shares.” The old zero target triggered the generic warning about invalid quantities.

### Direct multiplayer

I held two guest receipts and delivered them separately. The first receipt previously resolved zero actions. It now resolves one and leaves one timer pending. An unrelated host tick leaves the guest snapshot unchanged until the second receipt arrives. After both receipts, no action timers remain and the guest is still connected at 11 seconds.

Disconnecting or closing the channel previously released one of two waiting actions. Both paths now release both actions and clear both timers. I also simulated a full WebRTC send buffer. The channel closed, both promises resolved and neither timer remained.

### Verification

With Node 26.3.1, `pnpm check`, `pnpm build`, Prettier on the changed code, `git diff --check` and all 34 targeted tests passed. Hints, First Shift, Home Tenders, Journey Balance, Localized City, Editions and City Focus passed sequentially. Localized City exceeded its 10-second page-load limit on the first run and passed on retry with the same limit.

The full single-worker Vitest run passed 785 of 793 tests. Eight tests timed out across learning pace, scenario journeys, market calibration, People’s Charter and order-book reconstruction. All 31 tests in those five files passed on a separate run with the same time limits.

## 2026-12-29 · Milestone 48 · City navigation and action priority

I compared production builds of `09ba86f` and Milestone 48 in headless Chromium using Vite preview on local ports. Both runs used Open City on seed 17 with the clock paused. I counted visible gold buttons across the entire City workspace and checked that the remaining button was enabled.

| City state or action                                                       |          Before |         After |
| -------------------------------------------------------------------------- | --------------: | ------------: |
| Home in Foundry                                                            | Riverside · 276 | Foundry · 852 |
| Return to the center in Foundry                                            | Riverside · 276 | Foundry · 852 |
| Enter on the minimap in Foundry                                            | Riverside · 276 | Foundry · 852 |
| Distinct vacancies reached in two clicks with a one-tile pan between them  |          1 of 2 |        2 of 2 |
| Camera jumps after submitting X = 9999999 with browser validation bypassed |               1 |             0 |
| Gold buttons with a selected strike and ready freight                      |               2 |             1 |
| Gold buttons with 100% wear and ready freight                              |               2 |             1 |
| Gold buttons with a vacant workshop and ready freight                      |               2 |             1 |
| Gold buttons with Local hiring available in the workshop and focus card    |               2 |             1 |
| Gold buttons with a ready blueprint and ready freight                      |               2 |             1 |
| Gold buttons with 100% wear and a ready landmark                           |               2 |             1 |

All three reset controls restored 1× zoom. Find a problem visited lot 275 twice before the fix. It now visits 275, advances to 277 after the pan to 276, then wraps to 275.

Chromium's native range check blocked the invalid `requestSubmit()` in both builds. With `noValidate` set, the old camera jumped to (−25, −25) on out-of-range input and to (0, 11) on an empty coordinate. The updated Directory kept the view unchanged and stayed open for correction across out-of-range, fractional (`1.5`), and blank coordinates, then accepted a subsequent valid lookup. Multiplayer `PartnerSite` contract links also coordinate with `FocusCard` and `EconomySidebar` so City keeps at most one gold primary button.

The focus card kept Learn while the workshop offered Local hiring. After I learned it, the card highlighted Settle strike until I selected the striking workshop. Settling the strike then highlighted Maintain. Clearing the draft restored Deliver, selecting empty land restored the landmark, and switching to Goods and back cleared the workshop selection.

I also tested a city with no cash, tools or spare workers. Build, Settle strike, Maintain and Hire were disabled. Deliver remained the only gold button in each case.

### Layout and verification

I checked City with a workshop selected, the Workers layer open and the Directory displayed at 1440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. The page, construction bar, Directory and sidebar had 0 px of horizontal overflow in both builds. Four of the nine Map layers panels scrolled horizontally before the fix. All nine now fit, including the legend and Find a problem button.

| Horizontal overflow inside Map layers | Before | After |
| ------------------------------------- | -----: | ----: |
| Ukrainian at 1440 × 900               |  68 px |  0 px |
| Ukrainian at 320 × 568                |  54 px |  0 px |
| Russian at 1440 × 900                 |  64 px |  0 px |
| Russian at 320 × 568                  |  50 px |  0 px |

With Node 26.3.1, `pnpm check`, the production build, Prettier on the changed code, `git diff --check` and all 27 targeted Vitest tests passed. The new City gameplay check passed. Home also centered Uptown at 1428 and Heights at 2004. The UI kit map loaded and handled Home without console or page errors.

Hints, First Shift, Home Tenders, Journey Balance, Localized City and Editions passed sequentially.

The full single-worker Vitest run passed 785 of 789 tests. Market calibration, order-book reconstruction and two People’s Charter tests exceeded their time limits. All 17 tests in those three files passed on a separate run with the same limits.

## 2026-12-29 · Milestone 47 · Exchange tickets, recurring budgets and city announcements

I compared production builds of `700fbb3` and Milestone 47 in headless Chromium on local Vite ports 4492 and 4493. Both builds received the same two-founder room on seed 17. I counted enabled gold buttons, requests to the local room fixture and visible trade journal entries.

| What I counted                                                        | Before |  After |
| --------------------------------------------------------------------- | -----: | -----: |
| Gold Place Order buttons for an immediate-or-cancel buy with no match |      1 |      0 |
| Orders sent for that ticket                                           |      1 |      0 |
| Journal entries added by that ticket                                  |      2 |      0 |
| Gold Place Order buttons when 4.6878 of 10 shares could fill          |      1 |      1 |
| Ready gold Deposit buttons after cash rose from $0 to $5              |      0 |      1 |
| Out-of-range transfers enabled with enough cash                       | 2 of 2 | 0 of 2 |
| Invalid seeds with a gold start button                                | 4 of 6 | 0 of 6 |
| Join requests for a non-hex code after pressing Enter                 |      0 |      0 |
| Join requests for the same code after calling `form.requestSubmit()`  |      1 |      0 |
| Incorrect welcome messages when the other founder annexed Ironworks   |      1 |      0 |
| Maximum horizontal overflow across 54 layouts                         |   0 px |   0 px |

At a $0.001 limit, the warning stayed visible and Place Order became a disabled secondary button. Even re-enabling it in the browser sent no order. The journal previously recorded both submission and cancellation. Raising the limit to $1.01 allowed a partial fill.

The first $5 payment changed the suggested deposit from $10 to $5. I then typed $11 and raised cash to $6. The ticket kept my edit. With enough cash, the ticket accepted both transfer limits (`1e-8` and `1e9`) and rejected `1e-9` and `1000000001`. Switching Schedule from buy to sell with no shares changed the lot from 1 to 0.01. After I typed 17, switching back to buy restored 1.

With a 1% fee, two buys of 0.67 and 1.99 shares at $1 exhausted a $2.6866 budget. The old snapshot recorded `2.6866000000000003`, one floating-point step over budget. The completed plan now saves `2.6866` and passes `validRecurring`. I also injected the larger value into buy and sell progress bars. Both rendered a value equal to their maximum.

Chromium blocked native Enter on the disabled Join button in both builds. Direct form submission exposed the old length-only check. Both builds normalized a valid lowercase code with spaces and a hyphen and sent one join request. During annexation, the local founder stayed in Riverside. The toast changed from “Welcome to Riverside” to “Welcome to Ironworks”.

### Verification

| Check                | Result                                                                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup                | Empty input, spaces, `-5`, `1.5`, `abc` and `4294967296` disabled the start button. The button stayed gold for `0`, `42`, `4294967295` and daily Rail Rush.                              |
| Price Alerts         | CityNews skipped the price check and left the saved alert armed before training. The next qualifying quote after training triggered it. Settings already enforced the skill requirement. |
| Chromium layouts     | Title setup and the Market, Limit, IOC, Ladder and Schedule tickets fit at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian.                                       |
| Targeted Vitest      | All 64 tests passed across seven files with one worker.                                                                                                                                  |
| Partners             | The partners build and all 23 room checks passed.                                                                                                                                        |
| Build and formatting | Node 26.3.1 passed `pnpm check`, the web build, Prettier on the changed code and `git diff --check`.                                                                                     |
| Gameplay             | Hints, First Shift, Home Tenders, Journey Balance, Localized City and Editions passed sequentially. Localized City passed on retry after the first page load exceeded 10 seconds.        |
| Full Vitest run      | 779 of 788 tests passed on the first run. All 31 tests in the five affected files passed on retry with the same limits.                                                                  |

Eight tests exceeded their time limits and market calibration took 5.18 ms per tick against a 5 ms limit. Both runs used one worker and a 60-second default timeout. I ran the five files again after the browser checks finished.

## 2026-12-29 · Milestone 46 · Joint venture refunds and the Contracts board

I compared production builds of `c1a774d` and Milestone 46 on seed 17. I replayed departures in the bundled room engine. For the board checks, I served identical two-founder snapshots from a local test fixture to Chromium on local Vite ports 4482 and 4483. I counted visible gold buttons on the Neighbors page.

| What I counted                                                                                    |   Before |   After |
| ------------------------------------------------------------------------------------------------- | -------: | ------: |
| Remaining founder’s pledge lost when the author left with $7.75 in industry                       |      $40 |      $0 |
| Whole dollars refunded on departure from that pool                                                |       $0 |      $7 |
| Successful cancellations after industry recovered to the live stake, across both departure orders |   0 of 2 |  2 of 2 |
| Identical counterbids accepted on retry                                                           |        1 |       0 |
| IDs consumed by that retry                                                                        |        1 |       0 |
| Invalid postings with a gold submit button                                                        | 10 of 11 | 0 of 11 |
| Invalid counteroffers with a gold submit button                                                   |   6 of 6 |  0 of 6 |
| Gold Send bid buttons for an unchanged bid                                                        |        1 |       0 |
| Quotes showing `$NaN` after injecting a nonnumeric price                                          |        1 |       0 |
| Gold actions while countering the second offer with no local action ready                         |        2 |       1 |
| Gold actions with a defaulted or cleared invoice, stocked tender or affordable letter, per case   |        2 |       1 |
| Gold actions with a defaulted invoice and the post form open                                      |        2 |       1 |
| Gold actions with a defaulted invoice while switching between two counteroffers                   |        4 |       1 |
| Pledge buttons with $7 left to fund                                                               |        0 |       1 |
| Enabled cancellation buttons with $60 in industry and $80 owed                                    |        1 |       0 |
| Maximum horizontal overflow across 27 layouts                                                     |     0 px |    0 px |

The author pledged $60 and the other founder pledged $40 toward a $120 canal. With $7.75 left in industry, either departure returned $7 and left $93 funded. When the author left, the remaining founder kept the $40 pledge and took over. Two more pledges charged $20 and $7. In separate runs I restored industry to just the outstanding $40 or $60 and canceled. The remaining founder recovered the entire stake in each run.

I tried empty, zero, fractional and excessive quantities, plus empty, zero, negative, excessive and sub-cent prices and a wage below the legal minimum. I also injected text into the price field. Clearing a number field already showed $0.00 in the baseline. All eleven invalid postings now show $0.00 and disable submission. An unchanged bid stays open for editing.

### Verification

| Check                | Result                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Room engine          | All 23 checks passed, including settlement after departure, seat removal, completion and cancellation.                                                                                      |
| Chromium layouts     | Offers, posting and counterbidding fit at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. The Gazette, invoice, tender and letter stayed mounted in all 27 layouts. |
| Targeted Vitest      | All 52 tests passed across Contracts, language parity, attention and economy integrity.                                                                                                     |
| Validation layouts   | All 15 additional layouts with a duplicate bid or a localized price warning also measured 0 px of overflow.                                                                                 |
| Gameplay             | Hints, First Shift, Home Tenders, Journey Balance, Localized City and Editions passed sequentially. Hints and Localized City passed on retry after timeouts.                                |
| Two-player trade     | Partners rejected a fractional quantity, an empty bid and a repeated bid in the browser. The buyer then accepted the original $0.25 price.                                                  |
| Build and formatting | Node 26.3.1 passed `pnpm check`, both builds, Prettier on the changed code and `git diff --check`.                                                                                          |
| Full Vitest run      | 776 of 784 tests passed on the first run. All 55 tests in the six affected files passed on a separate single-worker run.                                                                    |

The full run caught two currency-symbol mismatches and a test that still expected a departing author to erase the venture. I corrected the translations and updated that test to check that a replacement player gets no bonus. Four simulations exceeded their 30-second limits and market calibration measured 5.78 ms per tick against a 5 ms limit. The retry passed with those limits intact. Both runs used a 60-second default timeout. Two additional tests in the venture file exceeded the five-second default during a separate targeted run.

Switching tabs or removing the offer closed the counteroffer. The invoice or the next eligible offer regained the highlight. At $6 cash, the board allowed a request for 240 units at $6 each and blocked it at $6.01. The $7 pledge required exactly $7 in cash. Cancellation became available at $80 in industry, covering the two current founders even with a stale $33 pledge on file.

## 2026-12-29 · Milestone 45 · Crafting priorities, accurate receipts and freight deadlines

I compared production builds of `0bad3df` and Milestone 45 in Chromium on local Vite ports 4472 and 4473. I used paused saves on seed 17 at cycle 8. I counted visible gold buttons across the workspace, including the sidebar.

| What I counted                                                        | Before | After |
| --------------------------------------------------------------------- | -----: | ----: |
| Gold actions in Gathering at 25% Calm                                 |      2 |     1 |
| Gold actions with Learn ready in Gathering or Workshop, per view      |      2 |     1 |
| Gold actions with Learn and a release, batch plan or guild order      |      2 |     1 |
| Gold actions in each crafting view with a strike and three orders     |      5 |     1 |
| Gold Deliver buttons on Freight with three stocked orders             |      3 |     1 |
| Gold actions on Freight with those orders and Learn ready             |      4 |     1 |
| Gold actions on Freight with three stocked orders and a strike        |      4 |     1 |
| Gold actions on Works with a funded tower and Deliver or Learn        |      2 |     1 |
| Gold actions on Works during a strike, per available project          |      2 |     1 |
| Gold actions on Goods during a surge with two compact orders          |      3 |     1 |
| Gold actions on Crafting, Company and Neighbors, each with two orders |      3 |     1 |
| Enabled compact Deliver buttons per view                              |      2 |     2 |
| False inline receipts from three blocked actions                      |      3 |     0 |
| Maximum horizontal overflow across 27 layouts                         |   0 px |  0 px |

At 25% Calm, Take a break gained urgent styling and Grow food stayed available. With a lesson ready, Learn took priority over gathering, making flour, launching or archiving a release, making the next batch and delivering a guild order.

Freight listed an untimed order first, then orders due in 12 and 36 seconds. Next move and the gold Deliver button now agree on West Side Yards, the 12-second order. Its glow was urgent. After dispatch, Pier 19 gained a ready glow. The list stayed in town order. I sent both remaining loads from Neighbors with one click each. Works and Wire hid the manifests and offered Deliver through Next move.

During a strike, the $8 settlement was the only gold action in Gathering, Workshop, Freight and Works. On Works, the tower, the shortcut to Ironworks, Send materials, megaproject funding and Enact all yielded to the settlement. Once I paid, the highlight moved to Deliver, Send materials, Fund stage 1 or Enact, depending on the save.

I re-enabled disabled buttons in Chromium to simulate stale clicks. An empty allotment, a $0 wholesale balance and 1% Calm previously produced a zero-unit harvest, a $3 sale and eight study points in the inline messages. All three stayed silent after the change. The successful controls still reported 1.47 Food gathered, $3 for one Food sold, eight study points for reading and gains of 10 Health and 15 Calm from a walk.

### Verification

- Crafting, City → Freight and After hours each fit at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. The document, workspace, main panel and sidebar all measured 0 px of horizontal overflow.
- First Shift, Hints, Mobile Navigation, Home Tenders, Localized City, Journey and Editions passed sequentially against `dist/`. Editions used port 4475. First Shift now checks the opening Grow food button. Journey covers a ready lesson on both crafting views, tired recovery, all three blocked actions, compact delivery and the switch from urgent to ready freight.
- All 91 targeted tests passed across six files with one Vitest worker. The new freight test checks that unavailable trucks are skipped, untimed orders come last and the displayed order stays unchanged.
- The full single-worker run passed 780 of 781 tests with a 60-second default timeout. Order book reconstruction took 44.7 seconds and exceeded its own 30-second limit. All three tests in that file passed when run alone with the original limit. Reconstruction took 20.2 seconds on retry.
- Node 26.3.1 passed `pnpm check`, both production builds, Prettier on the changed source and test files and `git diff --check`.
- After independent review, hoisted `engineeringBench` in `GamePage.tsx` and narrowed `FocusCard`'s `break` suppression to `!engineeringBench()` so tired players on Engineering trade stations still get an urgent `Take a break` CTA while `Fabrication`/`Editions`/`ProjectPlan` yield, matched `LearningProgress`'s `quiet` guard on `Crafting` to `gates.city() || record.started() || Stress < 35` to prevent dual primaries during urgent non-Calm needs or challenges, replaced `Infinity - Infinity` with `Number.MAX_SAFE_INTEGER` in `readyFreight`, and re-verified `pnpm check`, Vitest, `pnpm build`, and sequential Playwright suites.

## 2026-12-29 · Milestone 44 · Stalled apprentices, craft and trade receipts, and empty kitchens

I compared production builds of `5046d14` and Milestone 44 in Chromium on local Vite ports 4462 and 4463. I used paused saves on seed 17 at cycle 8. I counted visible gold action buttons across the workspace, including the sidebar. No freight contracts were ready in these saves. A separate baseline check with cargo ready also showed a gold Deliver button for each shipment. I measured the stalled line as soon as I opened Workshop, before scrolling.

| What I counted                                                 |   Before |  After |
| -------------------------------------------------------------- | -------: | -----: |
| English viewports showing the stalled line and Stop line       |   0 of 3 | 3 of 3 |
| Banner top at 1,440 × 900                                      | 1,054 px | 361 px |
| Banner top at 390 × 844                                        | 1,887 px | 167 px |
| Banner top at 320 × 568                                        | 1,910 px | 154 px |
| Gold actions with a launchable release expanded                |        2 |      1 |
| Gold actions with that release and an open batch plan          |        2 |      1 |
| Gold actions with a closed release and an open batch plan      |        1 |      1 |
| Gold actions while editing an export route during a surge      |        2 |      1 |
| Gold actions after opening a second route editor               |        3 |      1 |
| Urgent gold actions at 25% Food with an empty kitchen          |        0 |      1 |
| False sale receipts with a $0 wholesale balance                |   3 of 3 | 0 of 3 |
| Maximum horizontal overflow across 27 layouts                  |     0 px |   0 px |

At 320 × 568 in English, Stop line ended at 286 px and the footer began at 479 px. The stalled apprentice appeared above the station picker. On desktop the line appeared just before the recipes. I stopped the bread line from the banner.

In the Workshop, Make stayed gold with the release desk collapsed. Opening it with six loaves highlighted Release for the four-loaf window offer and the six-loaf press offer. Choosing the eight-loaf radio offer returned the highlight to Make. With no money for the press offer, Make also stayed gold. Opening a batch plan highlighted Make next. Archive release already had priority over both a batch plan and a deliverable guild order in the baseline.

In Wholesale, switching goods left one editor with two inputs. Apply and Cancel each returned the highlight to the surge sale. To simulate a click after funds ran out, I transferred the wholesale balance to the bank and re-enabled the disabled sale controls in Chromium. Selling timber or flour through Wholesale and selling flour directly from the Workshop used to report payment despite unchanged stock. All three now stay silent.

In After hours I set the Food meter to 25% and the other vitals to 90%. The kitchen had no Food, bread or preserves. Eat stayed disabled. Open Crafting became the only urgent gold action. Its glow changed to ready at 35% and disappeared at 70%. With Sleep at 50%, Sleep took priority. With one Food in stock, Eat took priority.

### Verification

- Workshop, Wholesale and After hours each fit at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. The entire Stop line button was visible in all nine Workshop layouts with both scroll positions at zero.
- A blocked batch and an unfunded guild delivery stopped producing receipts. A successful batch reported two units of flour at 92% quality. Selling five units paid $40. Fitting work overalls produced a receipt only when a pair was available.
- First Shift, Hints, Mobile Navigation, Home Tenders, Localized City, Journey and Editions passed sequentially against `dist/`. Editions used port 4464 and now checks which action has priority before launch, while planning and after the release closes.
- All 90 targeted Vitest tests passed across six files with one worker. The full single-worker run passed 777 of 780 tests. Three simulations timed out. People's Charter passed in 23.5 seconds on retry with its original 30-second limit. Exchange Tower and the ten-product Editions simulation exceeded five seconds twice. All 18 tests in those two files passed with a 30-second command-line timeout. The slow cases took 21.9 and 5.6 seconds.
- Node 26.3.1 passed `pnpm check`, both production builds, Prettier on the changed source and test files and `git diff --check`.
- After independent review, scoped `.kitchen-shortfall button:not(.button-primary)` in `career.css` so promoted After hours survival buttons keep dark text on gold contrast, added `onCleanup` to `Route` in `Goods.tsx` to clear `editingRoute` on unmount, separated `ready` from `primary` in `Editions.tsx`, guarded redundant `onOpenChange` calls in `Collapse.tsx`, and re-verified `pnpm check`, Vitest, `pnpm build`, and sequential Playwright suites (`editions`, `hints`, `mobile`, `home-tenders`, `localized-city`, `journey`).

## 2026-12-29 · Milestone 43 · Floating receipts for one-shot rewards and account changes

I compared production builds of `e950cee` and Milestone 43 in Chromium on local Vite ports 4452 and 4453. I used the same paused save at cycle 24 on seed 17. I counted a receipt only if it was still visible two animation frames after the click. For the seven actions that spend one resource to gain another, I checked both sides of the exchange.

| What I counted                                      |    Before |      After |
| --------------------------------------------------- | --------: | ---------: |
| One-shot actions showing a receipt per layout       |    0 of 8 |     8 of 8 |
| Spending actions showing a gain and cost per layout |    0 of 7 |     7 of 7 |
| Spending actions showing only the cost per layout   |    4 of 7 |     0 of 7 |
| Spending actions with no receipt per layout         |    3 of 7 |     0 of 7 |
| Visible receipts across all nine layouts            | 36 of 135 | 135 of 135 |
| Maximum horizontal document overflow                |      0 px |       0 px |

All eight buttons left the DOM during the click. I delivered freight, collected the Night Line check, took the cash invitation, collected a cleared invoice, finished a supply tender, accepted a live auction bid, answered a civic event and settled a strike from Next move. The tender receipt showed +$46.00, −4 Food and +1 Trust. The cash invitation still showed +$180.00 when the shorter Work panel moved its scroll position back to the top.

A gift of two tools earned 1 trust. A $1 refill added 8 water. Invest showed $50 entering savings and 1 share acquired for $124. On the Exchange, a $10 deposit credited brokerage cash and a $0.01 debit bought 0.01 shares. Lobbying spent 2 influence and raised net support by 6 percentage points.

### Verification

- All 135 actions showed a receipt within the viewport at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. Each layout covered all 15 actions. Receipts survived all 40 automatic scroll adjustments caused by the changing content.
- Six rapid purchases and sales across two companies produced six separate receipts in each layout. None overlapped or extended past a viewport edge. Gains were mint green and costs were peach. Tab changes, scrolling 32 px and resizing left zero stale receipts.
- On the 390 px Ukrainian screen, two receipts expired before the last frame sample. I replayed the burst and checked the animation at 0, 110, 440 and 1,240 ms in one browser task. All six fit at every sample. On that phone and the English desktop, an initially hidden control produced no receipt, while a control that collapsed during the click kept its receipt at the original position.
- I also collected Night Line relief (+$5, +25% Food and +15% Calm), delivered freight from Next move, issued a $30 city bond and bought 0.001 shares for $0.001004 from brokerage cash.
- First Shift, Hints, Mobile Navigation, Home Tenders, Localized City and Journey passed sequentially against `dist/`. Home Tenders now checks the $43.70 payout after profit sharing, the stock and trust changes, tab cleanup and the water refill.
- All 88 targeted tests passed across six files with one Vitest worker. These included fractional Exchange fills down to 0.001 shares, sub-cent brokerage cash, treasury deposits and spending, zero-sum changes in support, and translation key parity.
- The full single-worker run passed 776 of 778 tests. Market calibration exceeded its 90 s limit and order book reconstruction exceeded 30 s. All 11 calibration tests passed on retry, with the slow case taking 77.4 s. Reconstruction took 31.0 s on the first retry, then all three tests in that file passed alone with the same limits. The slow case took 26.6 s.
- Node 26.3.1 passed `pnpm check`, both production builds, Prettier on the changed source and test files and `git diff --check`.
- After independent review, ignored term-start `council.stand` baseline resets in `receiptChanges`, ordered rapid receipt stacking strictly upward above the anchor before spilling below, guarded empty clears/observer disconnects and tracked nested scroll ancestors in `ActionReceipt`, added regression tests for `council.stand`, margin debt and sub-cent fills, and re-verified `pnpm check`, Vitest, `pnpm build`, and sequential Playwright suites.

## 2026-12-29 · Milestone 42 · Work and Invest priorities, honors and countdowns

I compared production builds of `8ae2b0a` and Milestone 42 in Chromium on local Vite ports 4442 and 4443. I used the same paused saves on seed 17 at cycle 8 and counted visible gold action buttons across the main view and sidebar.

| What I counted                                                          | Before | After |
| ----------------------------------------------------------------------- | -----: | ----: |
| Work with one honor collected, two ready, a letter and 60 study points  |      3 |     1 |
| Work with one honor collected, one ready and no letter                  |      2 |     1 |
| Work with an available lesson, a letter and two honors ready            |      5 |     1 |
| Work with Night Line relief and a check both available                  |      4 |     1 |
| Invest with a funded listing and an empty savings account               |      2 |     1 |
| Invest with the bank $0.50 short, a deposit available and a sales note  |      3 |     1 |
| Negative cycle counts across 11 overdue cases                           |      8 |     0 |
| Overdue option and savings progress values above their maximum          |      2 |     0 |
| Maximum horizontal overflow across 36 layouts                           |   1 px |  0 px |

On Work, Become a partner stayed gold while an Enterprise letter waited. Switching to Paid work replaced the letter shortcut with a specialty offer. Each selection used to show three gold actions. Answering the letter now highlights Collect honor for Enterprise, then Savings, then the specialty after both claims. With study points below the cost, the last claim returns the highlight to the best shift. Retirement stayed secondary throughout.

On Invest, the bank held $99.50 against a $100 offering. The listing stayed disabled until the $0.50 deposit reached the bank. I confirmed the offering and the sales note became primary. With a sealed disclosure and no savings, the highlight moved from reporting to the board to the public offering, then to the deposit.

I set due dates three cycles in the past. Six Invest labels, the Account futures position and a stale City wire policy each went from −3 to 0. I injected the stale policy after loading because save validation rejects expired effects. The ballot lock, next Night Line edition and bargaining countdown already disappeared when expired. All three still showed positive time when active. The option and savings progress attributes went from 5/2 and 15/12 to 2/2 and 12/12. Both started at zero when I extended the due dates beyond their normal terms.

### Verification

- Work, Invest, Account and Career measured 0 px of overflow at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. Long balance labels now wrap in the space available on Invest.
- Selecting a second pending letter on Career highlighted Read and reply and opened the right invitation on Work. Count the votes stayed primary during a City Hall election. With a shipment ready, Work highlighted Deliver and Invest highlighted the funded listing.
- The apprenticeship payment gained a ready glow. The queued payment stayed primary when the same course was open, and Learn stayed disabled until payment.
- I also checked the remaining countdown expressions in the UI and clamped the multiplayer venture timer. Relief, academy sessions, workshop shifts and freight arrivals already guard their displayed counts.
- First Shift, Journey, Hints, Mobile Navigation, Home Tenders and Localized City passed sequentially against `dist/`. The opening wage job kept one gold shift button and no time card, honor or career focus panels before the first shift.
- The 15 targeted Vitest files covered 207 tests with one worker. One option settlement case exceeded five seconds. All ten tests in that file passed on an unchanged rerun.
- The full single-worker run passed 766 of 768 tests with a 60-second default timeout. People's Charter and order book reconstruction exceeded their own 30-second limits. All six tests in those two files passed unchanged on retry, with the two cases taking 16.8 and 13.8 seconds.
- Node 26.3.1 passed `pnpm check`, both production builds, Prettier on the changed source and test files and `git diff --check`.
- After independent review, fixed all five remaining primary-button edge cases (`LearningProgress` quiet prop on `Crafting` + `.practice-row` button selector, `TimeCard` scoped to `work`/`skills`/`government`, shared `featuredResearch()` and `councilPrimary()` helpers in `attention.ts` for `Academy`/`Career`/`City Hall`/`FocusCard`, `.apprentice` vs `.ready-skills` and `New scholarship` priority, and `NightLine` auto-expanding with a ready badge when relief aid is available), clamped `untilTide()` in `EconomyBody`, and re-verified `pnpm check`, targeted Vitest suites, `pnpm build`, and sequential Playwright suites.

## 2026-12-29 · Milestone 41 · Cash settlement and multiplayer command replays

I compared `85bb84d` with Milestone 41. The seven cash cases covered the Night Line check and relief grant, taxes and shareholder payments, a workshop sale, a commission, a paid release and building salvage. I counted each case once, even when a failed transfer affected both stock and the ledger.

| What I counted                                                      | Before |  After |
| ------------------------------------------------------------------- | -----: | -----: |
| Cash cases with a lost payout, unpaid purchase or incorrect ledger  | 7 of 7 | 0 of 7 |
| Edition clearances and freight dispatches completed without payment | 2 of 2 | 0 of 2 |
| Duplicate commands accepted across the initial 12 actions           |     12 |      0 |
| Additional no-op commands accepted in the registry audit            |      7 |      0 |
| Chapters that could close for $0 when the bank was short            | 9 of 9 | 0 of 9 |
| Disabled secondary Collect buttons with a localized wait note       | 0 of 9 | 9 of 9 |
| Maximum horizontal overflow within The Night Line                   |   3 px |   0 px |

The bank was a dollar short for each Night Line action in the simulation. Restoring that dollar paid the $6 prize or the $5 grant exactly once. With $17 in the wallet, an $18 charge used to record $6 in taxes and $12 in shareholder payments. Both totals now wait for collection. Removing a $32 farm with $7.75 left in industry paid $7 instead of $0 and left the remaining 75 cents in industry.

The workshop already checked balances before a sale, commission or ad purchase. I also forced the transfer itself to fail after those checks. The old build recorded $36 for six loaves and $84 for the kitchen order without receiving the money. It also reserved six loaves for an unpaid ad. Each retry now settles once, with the original stock intact until payment. The same check protected the last edition visit and a $55 freight order.

The host accepted the first change and declined the replay for savings renewal, household supplies, stand prices, craft retail, freight lines, order priority, removing and discarding plans, stock caps, export routes, bookmarks and research plans. The audit also caught an unchanged shift, an identical ticket edit, construction with an empty plan and four skill queue commands that left the order unchanged.

### Verification

- I used the same paused save at cycle 8 on seed 17 in Chromium on port 4431. With $5.50 in the bank, the baseline closed the chapter for $0 on all nine attempts. In the revised build, depositing $0.50 through Invest removed the wait note, lit up Collect and paid the full $6 in every run.
- All 18 views before and after the deposit measured 0 px of overflow and zero disabled gold buttons at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. The English heading now wraps at 320 px.
- The simulation tests confirmed that the Work badge and Focus Compass wait for funding and that the council only counts collected taxes. I also rejected ten transfers for crew bookings, automation, tuition, deposits, construction and public works. All ten left state and stock intact and succeeded on retry.
- All 19 multiplayer room tests passed. Four founders reconciled every cycle across 762 cycles on seed 17 and 783 cycles on seed 1729, completing all four landmarks and three fairs in both campaigns.
- All 287 targeted tests passed across 26 files with one Vitest worker. The full single-worker run passed 765 of 767 tests. Market calibration and order book reconstruction timed out. All 14 tests in those two files passed on a separate run, with the two cases taking 32.6 s and 21.1 s under their original 90 s and 30 s limits.
- Hints, Mobile Navigation, Home Tenders, Localized City and Journey passed sequentially against `dist/`.
- Node 26.3.1 passed `pnpm check`, both production builds, Prettier on the changed source and test files, and `git diff --check`.
- After independent review, kept selecting the current route target from reporting an invalid destination, capped the displayed salvage price to available industry cash, exited Trade Desk edit mode cleanly on untouched same-cycle edits, moved `night.bankWait` into the three `story.ts` translation dictionaries, aligned `signOff` with `canSignOff`, added next-cycle/paused `desk.place` regression tests, and re-verified `pnpm check`, targeted Vitest suites, `pnpm build:partners`, all 19 room tests, `pnpm build`, and Playwright checks.

## 2026-12-28 · Milestone 40 · Late-game Focus Compass and career guidance

I compared production builds of `8fe8688` and Milestone 40 in Chromium on port 4421. I used the same paused saves on seed 17 at cycle 8 and counted clicks from Work at 1,440 × 900.

| What I counted                                                        |   Before |    After |
| --------------------------------------------------------------------- | -------: | -------: |
| Settle an $8 workshop strike with Labor trained and enough cash       | 3 clicks |  1 click |
| Reach Send available supplies with Company last open on Contract crew | 2 clicks |  1 click |
| Late-game situations identified by the Next move card                 |  0 of 10 | 10 of 10 |

The old strike route was Goods → Residents → Settle strike. Residents opens on Households. The new button settled the strike directly, deducted $8 and cleared the warning. Households kept a single urgent settlement button in the Union panel. With insufficient cash, Find striking crew selected the workshop from Work and again from within City.

The project shortcut opened Company → Staff & projects with the delivery button enabled. Sending the cargo took one additional click in both builds. The shortcut also worked from Contract crew and disappeared on Staff & projects.

The baseline showed the Exchange Tower guide in all ten situations. The revised card identified a strike, a defaulted invoice, available project cargo, regional relief, a completed Night Line assignment, an unclaimed honor, a stocked tender, a vote count, a closed edition and an available home improvement. I also checked a cleared invoice, a project with two cycles left and no supplies, and both strike actions.

### Verification

- All 126 card layout checks measured 0 px of horizontal overflow at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. These included the long strike instructions, settlement and inspection buttons, and the Workshop trades honor.
- The edition shortcut opened the Workshop with Archive release ready. Archiving the closed edition brought back the form for the next release.
- Management found the remaining agent at two crew slots and the remaining engineer at three. A completed Exchange Tower returned no next floor even with the usual honor check bypassed.
- All 64 targeted tests passed with one Vitest worker, including all 18 existing advisor cases. The new cases checked competing priorities, creditor and chair permissions, solo Night Line eligibility, project funding and the one-unit tender threshold.
- The full single-worker run passed 751 of 754 tests. Exchange Tower production, edition sales and order book reconstruction timed out. All 21 tests in those three files passed unchanged on a separate single-worker run with a 60 s default timeout. Order book reconstruction kept its explicit 30 s limit.
- All six Chromium suites passed sequentially against `dist/` — Hints, Mobile Navigation, Home Tenders, Localized City, Journey and Localized Career.
- Node 26.3.1 passed `pnpm check`, the production build, Prettier on all changed source and test files, and `git diff --check`.
- After independent review, lifted the selected City plot signal into `GamePage` so `FocusCard` suppresses duplicate `Settle strike` and already-selected `Find striking crew` actions while that striking workshop is open, gated neighbor advisor goals on `Neighbors` so `Fairs` never routes to a locked tab, and re-verified `pnpm check`, all 64 targeted Vitest tests, `pnpm build`, and Hints, Mobile Navigation, Home Tenders and Localized City suites.

## 2026-12-28 · Milestone 39 · Disabled buttons, Neighbors and multiplayer offers

I compared production builds of `ae8d004` and Milestone 39 in Chromium. I used paused saves on seed 17 at cycle 8 and mocked the multiplayer and feedback responses locally. I checked 24 states at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian.

| What I counted                                                                       | Before | After |
| ------------------------------------------------------------------------------------ | -----: | ----: |
| Buttons with a fixed primary variant and a disabled condition in `src/`              |     17 |     0 |
| Disabled gold buttons across 14 cases per language and viewport                      |     14 |     0 |
| Gold actions with an actionable invoice, stocked tender and letter                   |      3 |     1 |
| Enabled gold actions with timber to sell but no tools to give or food for the tender |      0 |     1 |
| Gold actions on the board with eight open offers                                     |      9 |     1 |
| Gold actions on a board with two bids, two replies and Post an offer                 |      5 |     1 |
| Maximum overflow of the English edition channel labels at 320 px                     |   7 px |  0 px |

All 14 actions stayed disabled in each of the nine combinations. The gold styling disappeared in all 126 checks.

- No food for the tender, no tools for the gift, no cash for a $36 blueprint or a $24 radio release, and a negative auto-export reserve.
- Blank company and successor names, blank host names in both lobby modes, an empty feedback draft and a city seed of 4294967296.
- Insufficient stock to post or fill an order and an empty Gazette note.

### Verification

- With four timber and no tools, Sell Timber × 2 was the only highlighted action. File a claim was urgent on default and Collect $18 was ready on clearance. Filing or collecting moved the highlight to Deliver stock. Sending the last four units of food moved it to Give Tools × 2. Partner Exchange stayed secondary.
- When another player held the invoice, the tender kept its ready glow. The board skipped my offer without bids and highlighted only the first bid on my next offer. Opening a valid counteroffer promoted its submit button. Post an offer became primary in History and when my unanswered offer was the only one left.
- The $204 bid on Wholesale showed ready attention with four cycles left and none with six. Both the blueprint and the radio release showed ready attention when funded.
- All 216 layout checks measured 0 px of horizontal overflow in the revised build. The release channel buttons now wrap when their labels need more room.
- At all three widths in English, a pending import made Save secondary. An apprentice with fewer than 30 units of food saw a disabled secondary delivery button. The seed limit check confirmed that 4294967295 was accepted and 4294967296 lost its gold gradient.
- In a local direct lobby at 1,440 × 900, Invite guest was gold while available and lost the gradient as soon as the browser started preparing an invitation. Together with Save and the apprenticeship check, this covered all 17 buttons from the source audit.
- All six Chromium suites passed sequentially against `dist/` — Hints, Mobile Navigation, Home Tenders, Localized City, Journey and Editions. Editions used a disposable Vite preview on port 4420.
- Under Node 26.3.1, `pnpm check`, the production build, Prettier on the changed source files, `git diff --check` and all 41 targeted tests passed. Vitest used one worker. A multiline grep and a JSX audit found no remaining fixed primary buttons with a disabled prop.

## 2026-12-28 · Milestone 38 · City Works, City Hall, Market Hall, Exchange and Net Worth

I compared production builds of `424e68c` and Milestone 38 in Chromium. I used the same paused saves on seed 17 at cycle 8. I checked the seven disabled actions at 1,440 × 900 and started each Account Profile route from Work.

| Action or state                                                                 |    Before |    After |
| ------------------------------------------------------------------------------- | --------: | -------: |
| Disabled gold buttons across the seven cases                                    |         7 |        0 |
| Open Account Profile at 390 × 844 using All before and Net Worth after          |    2 taps |    1 tap |
| Open Account Profile at 1,440 × 900 using the header before and Net Worth after |   1 click |  1 click |
| Gold actions with a live $204 bid and an available barter                       |         2 |        1 |
| Time shown for a deliberation two cycles overdue                                | −2 cycles | 0 cycles |

The seven actions were Enact, Fund stage 1, a pledged minimum wage bill with no favor, Trade goods without food, Deposit with a zero amount, Place Order with a zero size and Start recurring buys with a zero limit. All seven stayed disabled. The invalid deposit also lost its ready pulse.

The header icon already opened Account Profile in one click on desktop and mobile. The new footer shortcut saves a tap compared with All → Account Profile. With Investment unlocked and Trading still locked, Net Worth opened Invest in one tap.

### Verification

- City Works highlighted Build, the Ironworks shortcut and Send materials in turn. With no landmark ready, the selected wonder took priority. Switching to an unaffordable wonder or funding the last affordable stage returned the highlight to Enact.
- City Hall showed Choose a pledge before a term and after counting votes. Choosing a ticket changed the badge to a hearing notice. Accept the settlement showed urgent attention. The affordable pledge, Count the votes and Take $204 now showed ready attention.
- The overdue deliberation’s progress value fell from 5 to 3 out of 3. With five cycles left, progress was 0 out of 3. Grants and public services showed one remaining cycle while active. Both builds hid expired countdowns.
- A live auction and a featured consignment each kept an available Trade goods action secondary. Accepting the bid with no featured lot available made Trade goods primary. Exchange highlighted Deposit for an empty account and the valid order or schedule after funding.
- All 87 layout checks showed 0 px horizontal overflow across the footer, City Works, City Hall, Market Hall and Exchange at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. On the first pass, the four order types exceeded the space available at 320 px by 33 px in Ukrainian and 84 px in Russian. Letting them wrap also fixed 54 px of overflow in the Russian desktop sidebar and 37 px at 390 px.
- The footer measured 36 px high on desktop and 32 px on both phones. At 390 px the vitals kept their percentages beneath the icons. At 320 px they used icons with accessible labels. Net Worth opened Account Profile in one click in all nine combinations of viewport and language.
- All six Chromium suites passed sequentially against `dist/` — Hints, Mobile Navigation, Home Tenders, Localized City, Journey and Trade Desk. Trade Desk used a disposable Vite preview on port 4419.
- Under Node 26.3.1, `pnpm check`, the production build, Prettier on the changed code, `git diff --check` and all 41 targeted tests passed. Vitest used one worker. The City Hall tests covered an unclaimed chair, a non-chair observer and the return to the ballot after an election.

## 2026-12-28 · Milestone 37 · City directory, landmarks, strikes and trade orders

I compared production builds of `93e171b` and Milestone 37 in Chromium. I used the same paused Open City saves on seed 17 at cycle 8. The baseline and revised builds started each route at 1,440 × 900.

| Starting state                                                                                |    Before |   After |
| --------------------------------------------------------------------------------------------- | --------: | ------: |
| Disabled gold buttons across three borough claims, Break ground, Exchange Tower and Trade now |         6 |       0 |
| Riverside Landmarks → Ironworks with three tools ready for Grand Terminal                     |  2 clicks | 1 click |
| Union Hall → settle an $8 strike by following the highlighted buttons                         |  2 clicks | 1 click |
| Union Hall → select Settle strike directly                                                    |   1 click | 1 click |
| Households strike alerts visible from Balances                                                |         0 |       1 |
| Time shown for an order that expired two cycles ago                                           |     −12 s |     0 s |
| Initial lifetime when editing that order                                                      | −2 cycles | 1 cycle |

The old map route took City directory and Center here. Changing boroughs automatically opened Landmarks, so counting the initial Landmarks click from City gives three clicks before and two after. The new shortcut named Ironworks and Grand Terminal, moved the map to cell 852 and showed Send materials. Delivering the tools cleared the checkmark. When Uptown was also affordable, the directory kept its ready indicator for the claim.

The old highlighted strike route went through Find striking crew. With Labor and $8 available, the new primary action settled the strike immediately and cleared the Households alert. With an empty wallet, Find striking crew remained primary.

### Verification

- All 117 Chromium layout checks showed 0 px horizontal overflow. I checked the map trigger and directory, Landmarks and its cross-borough shortcut, local construction, Households, Union Hall, Balances, the trade ticket and order editor, and Find an action at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. On the first 320 px pass, both Slavic coordinate labels overflowed by 16 px and the Russian progress row by 74 px. Moving Go to below the coordinates and allowing the balance to wrap fixed both.
- In the 320 px Goods view, Find an action listed four commands with duplicate short labels, including “Trade desk Trade.” After excluding decorative text, all four showed just their full names. The directory announced both available actions when a claim and construction were ready together, without changing its visible label.
- All six Chromium suites passed sequentially against `dist/` — Trade Desk on port 4418, Hints, Mobile, Home Tenders, Localized City and Journey. The old Trade Desk setup waited for a retired $5 Trading lesson. I used the existing training fixture on the exported founder and kept City locked. The test now checks the Account Profile command before and after the trading unlock, a single Trade desk label on mobile, the disabled ticket and the overdue order after import.
- Under Node 26.3.1, `pnpm check`, the production build, all 40 targeted tests with one Vitest worker and `git diff --check` passed. Prettier passed on the changed code and this entry. It flagged ten tables in the original playtest log, which I left intact.

## 2026-12-28 · Milestone 36 · Subview alerts and municipal deliveries

I compared production builds of `31225ac` and Milestone 36 in Chromium. I used the same paused Open City save on seed 17 at 1,440 × 900. One snapshot had 3 of 48 project supplies in stock and another had all 48. Both had $0 in the freight fund.

| Action or state                                                                        |   Before |   After |
| -------------------------------------------------------------------------------------- | -------: | ------: |
| Click the scholarship notice on the first Career screen, then open Institute if needed | 2 clicks | 1 click |
| Go straight to Institute from that screen                                              |  1 click | 1 click |
| Sub-tabs with relevant alerts across Career, Company, Crafting and Goods               |   0 of 7 |  7 of 7 |
| Collapsed alerts for Seminars and Price alerts                                         |   0 of 2 |  2 of 2 |
| Highlighted Academy actions with two handbooks ready and points for research           |        3 |       1 |
| Disabled primary actions for Add alert and Hire with no available workers              |        2 |       0 |
| Highlighted Hire actions at a paused sawmill                                           |        1 |       0 |
| Supplies delivered in one click with only three tools in stock                         |        0 |       3 |

The old scholarship notice ignored the first click. The new button opens the three choices directly. Career showed one skill to learn, one specialty to choose and three Institute actions. Those three actions were one scholarship decision and two ready seminars. After I chose a perk and shared both handbooks, the research highlight returned.

Company showed separate alerts for a free crew slot and a shipment. With all 48 units ready but no money for the $850 reward and $180 deposit, the shipment button stayed disabled and explained the delay. Only the crew badge remained. Workshop counted one closed edition and one stalled apprentice. Market Hall changed from notice to ready when the bid could be accepted.

At a broken sawmill on strike, the only highlighted action changed from Hire to Settle strike. Settling made Maintain the next urgent action.

### Verification

- A shipment with no matching whole units and a final delivery $1 short both returned `false` without changing the district, stock or circulation. Funding the last dollar paid $1,030 once, with total money held exactly equal to money issued.
- All 171 Chromium layout checks had 0 px horizontal overflow. I checked 19 states at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian. These included the four sub-tab groups, open and closed Seminars and Price alerts, Household, the UI kit badge, both shipment states, both auction states and the workshop controls. The first 320 px pass exposed 13 px of overflow in English and 10 px in Ukrainian on the seminar header. Allowing its title to wrap fixed both.
- All six Chromium suites passed sequentially against `dist/` — `hints`, `mobile`, `home-tenders`, `localized-city`, `journey` and `industries`. The last used Vite preview on port 4417. The first localized-city run exceeded the 10 s wait for an 18 s simulation skip and passed unchanged on retry.
- Under Node 26.3.1 the typecheck, production build, partners build, all 19 room checks and all 36 targeted tests passed. The standard suite passed all 738 tests across 78 files with one Vitest worker and a 60 s default timeout. Prettier passed on the changed source and test files, and `git diff --check` passed.

## 2026-12-28 · Milestone 35 · Late-game alerts, primary actions and return routes

I compared production builds of `4f8e5b0` and Milestone 35 in Chromium at 390 × 844. Both runs used the same paused Open City save on seed 17. I counted visible primary buttons in the main panel, excluding navigation and the sidebar.

| Starting state                                        | Before             | After               |
| ----------------------------------------------------- | ------------------ | ------------------- |
| Company with three affordable contracts               | 3 crew assignments | 1 rush assignment   |
| Work with an unread letter                            | 1 shift            | 1 partnership offer |
| Workshop with a closed edition and materials in stock | 1 recipe           | 1 Archive release   |

After accepting the partnership or archiving the release, the shift or recipe regained its highlight. With two crew slots, the first booking highlighted the next most profitable available job. Filling the last slot cleared the highlight.

| Return route                              | Before | After |
| ----------------------------------------- | -----: | ----: |
| Goods → Company, back to Staff & projects | 2 taps | 1 tap |
| Account Profile → Exchange                | 2 taps | 1 tap |
| Account Profile → Invest                  | 2 taps | 1 tap |

For both Account routes I opened the profile from Career with the destination scrolled off the tab strip. The previous route used All and then the destination. A tab already in view still takes one tap. Company also kept Staff & projects across a visit to City.

### Verification

- The urgent hearing shortcut opened Invest ahead of an unread letter. Settling returned $16 and cleared the warning. Publishing a sealed report paid $3.
- A rush courier job took priority over higher fees. The delivery button showed ready at 24 seconds, urgent at 18 and no glow after the last available supplies left.
- Imported overdue crew and Night Line assignments both showed 0 seconds. Crew progress stopped at 12 of 12. A secured Night Line assignment highlighted Collect and paid $15.
- Household stayed collapsed with a ready indicator at 24 shifts. Its title text was unchanged. Choosing the garden cleared the indicator.
- All 72 layout checks had 0 px horizontal overflow. I checked Contract crew, Staff & projects, Account Profile, closed and open Household, a closed edition, an unread letter and a disclosure hearing at 1,440 × 900, 390 × 844 and 320 × 568 in English, Ukrainian and Russian.
- All six Chromium suites passed sequentially against `dist/` — `hints`, `mobile`, `home-tenders`, `localized-city`, `journey` and `editions`. The last ran through Vite preview on port 4416.
- Under Node 26.3.1, the typecheck, production build and all 35 targeted attention, next-goal and language tests passed.
- Prettier flagged ten tables in earlier reports. I preserved those entries and checked the new section separately.

## 2026-12-28 · Milestone 34 · Complementary routes and solo bot collaboration in Neighbors

I compared direct trade with Keel & Co. Remedies against wholesale on First Avenue, seed 17, at cycle 1 with zero deliveries. Only Riverside was open. The founder had Engineering to allow wholesale Medicine purchases. I gave the firm five Medicine and varied its trust from 0 to 4, with no festival, charter or Agent. The demand surge was for Timber. I restored the same inventory before each trade and measured the wallet change for all five units, including the price change after each wholesale unit.

| Trust | Buy 5 Medicine directly | Wholesale cost |  Saved | Supply 5 Food directly | Wholesale proceeds | Extra earned |
| ----: | ----------------------: | -------------: | -----: | ---------------------: | -----------------: | -----------: |
|     0 |                     $85 |         $89.10 |  $4.10 |                    $15 |             $14.64 |        $0.36 |
|     1 |                     $80 |         $89.10 |  $9.10 |                    $15 |             $15.08 |       −$0.08 |
|     2 |                     $75 |         $89.10 | $14.10 |                    $15 |             $15.52 |       −$0.52 |
|     3 |                     $75 |         $89.10 | $14.10 |                    $20 |             $15.95 |        $4.05 |
|     4 |                     $70 |         $89.10 | $19.10 |                    $20 |             $16.40 |        $3.60 |

At trust 4 the direct purchase saved 21.4% and the supply deal paid 22.0% more. Whole-dollar rounding can favor wholesale. At trust 2 the firm still paid $3 per Food while the first wholesale bid had risen to $3.18.

### Verification

- Across 1,600 quotes, every purchase cost more than the wholesale bid and every supply payment stayed below the wholesale ask. The checks combined four firms, both sides, five trust levels, five demand surges and all eight combinations of Merchant, Agent and the completed Central Reserve Vault.
- Starting with 11 Food, auto-supply sent 2, 2, 1 and 0 over four cycles. In a two-founder room both founders supplied the same firm. Cancelling one agreement stopped only that founder’s shipments.
- In Chromium I learned Neighbors before the first delivery. After one cycle the badge and letter appeared together. Passing cleared the badge and highlighted Supply when the firm had no stock. With five Medicine on hand, the firm sold all five for $85. The next click supplied five Food for $15. Switching the automatic direction kept just one order per firm.
- All 45 layout checks had 0 px horizontal overflow in English, Ukrainian and Russian. I checked the first letter, stocked firm and completed trades at 1,440 × 900, 390 × 844 and 320 × 568, plus the other three firms at both phone sizes. The two exchange cards sat side by side on desktop and stacked on phones.
- All five Playwright suites passed sequentially against `dist/` — `hints`, `mobile`, `localized-city`, `journey` and `home-tenders`. The 108-second time skip outlasted the home-tenders suite’s 12 s timeout, so I raised it to 60 s and updated the navigation and wage checks. The founder sold the five extra Food earned by Habits directly to Riverside, delivered six of nine Food to the tender, then completed it for $43.70 after profit sharing.
- Under Node 26.3.1, the typecheck, production build, partners build and all 19 room checks passed. All 40 targeted tests passed. The standard suite passed 726 of 728 on the first run with one Vitest worker and a 60 s default timeout. Order book reconstruction and People’s Charter exceeded their explicit 30 s limits under load. Both files passed unchanged on a separate single-worker run. The separate cancellation sampling report also passed.
- I added an empty `partnerOrders` object to the local Riverside example save. The save validator requires that field and rejects unknown boroughs and trade directions.

## 2026-12-28 · Milestone 33 · One next move and its payoff

I compared production builds of `6ebf766` and Milestone 33 in Chromium at 1,440 × 900 and 390 × 844. I started each task from a paused save with the same qualifications, supplies and offers in each build. Counts include tab changes and action buttons. They exclude loading the save, scrolling and checking the result.

| Task and starting tab                 | Milestone 32 route         | Before | After |
| ------------------------------------- | -------------------------- | -----: | ----: |
| Learn Freight shifts from After hours | Career → Learn             |      2 |     1 |
| Restore Calm from Work                | After hours → Take a break |      2 |     1 |
| Dispatch a ready order from Work      | City → Deliver             |      2 |     1 |
| View the top bid from Work            | Goods → Market Hall        |      2 |     1 |
| **Total per viewport**                |                            |  **8** | **4** |

The four tasks took 50% fewer clicks at both sizes. Freight shifts appeared on Work, Calm rose from 30% to 58%, and the delivery added the advertised $55 to cash. Market Hall opened on the $211 bid and left acceptance to the player. The shortcut disappeared on arrival.

At 320 × 568 the opening Work screen still had 20 words, a 388 px workspace and an empty sidebar. The first shift button ended 170 px from the top of the workspace. After hours and Career retained their 409 px and 1,339 px workspace heights. All three screens had 0 px horizontal overflow. Mobile navigation kept a minimum 50 px touch target at 320, 375, 390 and 430 px.

### Verification

- Across 36 mobile checks (six card states, three languages, 320 and 390 px), the card and its contents had 0 px horizontal and vertical overflow. Task and motivation each occupied one or two lines. The skill payoff appeared in the desktop progress strip and stayed hidden on phones.
- Chromium followed a specialty shortcut to Freight, switched back from City wire, then opened Landmarks in Ironworks for Grand Terminal. Pausing an unstaffed sawmill removed the hiring banner. Restarting it restored the vacancy.
- Both viewports showed a single highlighted affordable subject without a research plan, a highlighted ready seminar, and no disabled primary listing button. The apprenticeship shortcut opened the right skill once the seed kit was affordable.
- All eight Playwright suites passed sequentially against `dist/` — `hints`, `mobile`, `localized-career`, `localized-city`, `skill-planner`, `journey`, `bakery` and `skill-visibility`. The planner covered 101 skills each in English, Ukrainian and Russian.
- `pnpm check`, `pnpm build`, Prettier and `git diff --check` passed under Node 26.3.1. All 40 targeted tests and all 718 tests across 76 files passed with one Vitest worker. I finished the suite in batches after interruptions. Order book reconstruction and editions passed on retry with their original limits. The Exchange Tower simulation exceeded its 5 s limit under load and passed in 5.46 s with a 30 s command-line timeout for the district file.

## 2026-12-28 · Milestone 32 · Fewer controls and shorter trade flows

Goods dropped from 32 trade buttons to 16. The three lot presets and the shorter sidebar brought the number of buttons in the desktop viewport down from 71 to 50. On a phone, the Goods workspace was 1,104 px shorter (49%).

| Tab       | Desktop buttons in view | Desktop buttons rendered | Phone workspace height (px) |
| --------- | ----------------------: | -----------------------: | --------------------------: |
| Goods     |                 71 → 50 |                  72 → 50 |               2,235 → 1,131 |
| Invest    |                 42 → 34 |                  55 → 46 |                 1,449 → 660 |
| Crafting  |                 52 → 44 |                  53 → 44 |                 1,616 → 835 |
| Neighbors |                 39 → 31 |                  40 → 31 |                 1,431 → 660 |
| Company   |                 37 → 29 |                  38 → 29 |                 1,249 → 660 |
| City      |                 59 → 62 |                  60 → 63 |               1,539 → 1,561 |

I compared production builds of `5cca5c9` and Milestone 32 in Chromium with English text, reduced motion and a fresh Open City on seed 17. I paused immediately after founding and opened each tab at its initial scroll position. Desktop counts at 1,440 × 900 include navigation, radio buttons and disabled buttons. “In view” counts buttons with a nonzero intersection with the viewport after clipping. “Rendered” includes buttons reachable by scrolling. Phone heights at 390 × 844 are `.workspace.scrollHeight`. All six workspaces fit horizontally in both builds.

The new City filters cost three buttons and 22 px on the phone. All 16 plans remain visible by default. One tap narrows the list to seven production plans, including Windmill and Power Substation, or nine City & Rail plans, including Road. On other tabs the sidebar keeps dispatchable and urgent orders visible. In this starting state none of the three orders qualified.

### Verification

With the lot set to five, a single click sold the three remaining units of Timber, filled the last three Food storage spaces or bought the two Tools left at wholesale. The compact sidebar showed one ready order and one urgent order while hiding a third unready order. Dispatching from Goods announced both Freight depot and Cold Vault.

- `pnpm check`, `pnpm build`, Prettier and `git diff --check` passed under Node 26.3.1.
- All 21 targeted tests and all 699 tests across 75 files passed with one Vitest worker. After an interruption, I ran the remaining files in batches. The two tests that had exceeded 30 seconds passed separately with their original limits.
- All eight Playwright suites passed sequentially against `dist/` — `hints`, `mobile`, `localized-career`, `localized-city`, `skill-planner`, `journey`, `bakery` and `skill-visibility`. The planner covered 101 skills in each language. Long Ukrainian and Russian blueprint names fit their buttons at 320 and 390 px.

## 2026-12-28 · Milestone 31 · Tactile controls, attention badges and 1-click actions

Measured on the fresh production build (`dist/`) across desktop (`1440 × 900`) and phone (`390 × 844`, `320 × 568`) viewports in English, Ukrainian and Russian.

### Impact measurements

| Metric | Before (M30) | After (M31) |
|---|---:|---:|
| Clicks to learn an available skill from `Work` or `Crafting` | 2 (strip → Career → Learn) | **1** (direct `Learn` button on progress strip) |
| Clicks to take a break when Calm < 35% on `Crafting` | 2 (Open After hours → Take a break) | **1** (direct `Take a break` button in warning banner) |
| Concurrent floating receipts during rapid clicks | 1 (replaced previous) | **Up to 6** (stacked with horizontal jitter) |
| Style recalculations over 120 rapid clicks (receipt layout batching) | 850 | **251** (−70.5%) |
| `StockBar` icon-to-quantity gap in `.stock-many` mode | Split across 2 full columns | **5 px** centered pair above good label |
| First Avenue `play-hints` at `320 × 568` (`Work` / `After hours` / `Career`) | 388 / 409 / 1,339 px (0 overflow) | **388 / 409 / 1,339 px (0 overflow)** |

### Verification summary

- **Typecheck & unit suite**: `pnpm check` passed; all **699/699** Vitest tests across 75 files passed (including 8 new `tests/attention.test.ts` cases and 11 `tests/career-journey.test.ts` cases).
- **Playwright gameplay suites (`dist/`)**: `test:hints`, `test:mobile`, `test:localized-career`, `test:localized-city`, `test:skill-planner` (all 101 skills in `en`/`uk`/`ru`), and `test:journey` all passed with zero errors and zero horizontal/vertical overflow.
- **Visual checks**: Verified gold Art Deco primary bevels and legible dark cost text on promoted `After hours` recovery buttons, `AttentionPip` indicators across desktop tabs, mobile bottom bar, `All` sheet and footer vitals, `.bank-seal` clearance (`116 px`), and tab-aware `CareerFocus` defaults (`City Hall` → `Public office`, `Work` → `Paid work`).

## 2026-12-25 · Milestone 25 · Skills earned through specific actions

The [94-skill catalog](game-design.md#complete-skill-catalog) now uses 28 counters. The first livelihood is a free choice. Later skills check completed actions, prerequisites and, for the other livelihood, an explicit purchase or delivery. Learning preserves progress toward related goals. Academy study points pay for research, publishing and specialization.

### Opening pace

The [seed 42 simulation](../tests/learning-pace.test.ts) plays each route from an empty wallet. Times below are seconds since the previous unlock, including decisions, tab changes and progress checks.

| Route and skill | Requirement | 4 taps/s | 4.5 taps/s | 5 taps/s | Focused 5 taps/s |
|---|---|---:|---:|---:|---:|
| Worker · Standing shift | 180 paid shifts | 125 | 120 | 116 | 50 |
| Worker · Wholesale | 30 single Food sales | 94 | 93 | 92 | 24 |
| Worker · Enterprise | 8 wholesale deals totaling at least $100 | 108 | 108 | 107 | 25 |
| Grower · Forestry | 40 hand batches | 105 | 103 | 102 | 32 |
| Grower · Smithing | 35 timber batches | 119 | 118 | 117 | 30 |
| Grower · Paid work | Hand over 30 Food | 183 | 181 | 180 | 40 |

At 4.5 taps per second the six unlocks averaged 120.5 seconds. The worker averaged 107 seconds and the grower 134. The delivery took longest because the grower sold surplus food and used breaks to restore Calm. A player who keeps the harvest can deliver sooner.

The profiles estimate how players might spend their time. The regular profile allows 20 seconds to read, 12 to decide, 3 per navigation and 6 per progress check. The focused run uses 3, 2, 1 and 1 seconds respectively. The worker checks every 25 shifts and every five street sales, then places five-unit orders. The grower makes up to ten batches per burst and sells five Food between early harvests. Solo breaks advance 12 simulation seconds. No skill requires these reading or navigation delays.

### Checks for accidental progression

- [Isolation and plans](../tests/progression-scheduling.test.ts) · 10,000 shifts alone qualify the worker for Freight shifts, Standing shift and Library desk. 10,000 hand batches alone qualify a grower for Forestry, Herbal remedies and Batch work. Neither total pays for the other livelihood. Every goal expands into a plan ordered by prerequisites.
- [Successful actions](../tests/learning-guards.test.ts) · The street sale that opens Wholesale earns no wholesale turnover. Unfilled orders, duplicate book publications, repeated free building placement and rejected recipes add nothing. Both the number and dollar value of deals matter.
- [Opening paths](../tests/learning-pace.test.ts) · A worker can earn 8 Food in 32 paper shifts, eat, walk three times, read six times and spend 48 study points on Machine tools while paused. A grower can reach Workshop with 40 harvests, 35 timber batches and 8 tool batches within the initial 48-unit storage limit.
- [Mobile planner](../scripts/play-skill-planner.mjs) · The nine-skill Futures plan lists Wholesale once. The checklist shows both 24 exchange fills and 4 local stock deals, and the next step opens the missing prerequisite. The same requirements appear in English, Ukrainian and Russian. At 320 px wide the strip opens Freight shifts after six paper deliveries and keeps it visible when it becomes available at 120.
- [Localized openings](../scripts/play-localized-career.mjs) · A worker can sell food, queue Gathering, save $160 and confirm the kit purchase. The grower can harvest, sell and eat. The walkthrough also covers letter replies and switching languages with the career view open at phone widths.

## 2026-12-25 · Milestone 24 · Finding the missing skill requirement

The [planner walkthrough](../scripts/play-skill-planner.mjs) starts with six paper shifts. At 320 × 568, the player searches for Standing shift and Futures in English, Ukrainian and Russian. On the first path, we deliberately meet the activity goal before the LP requirement. The [city walkthrough](../scripts/start-city.mjs) reverses the order.

| Skill | What the player sees | What the next step does |
|---|---|---|
| Standing shift | Six of six shifts checked off, 0/1 LP and 174 more practice needed | Opens Work. After 174 more shifts the point is checked off and Learn is enabled. |
| Futures | Options and Advanced orders missing, 0/6 trades and 0/1 LP. The full route costs 9 LP. | Points to Wholesale, the first unlearned prerequisite. The same nine unique entries appear in the queue. |
| Enterprise | The LP is banked. Up next lists a single remaining action, buying or selling goods, at 0/1. | Opens Goods. Selling one Food completes the queued skill and unlocks City immediately. |

The full checklist appears on demand. The collapsed list retains missing requirements. This costs vertical space. At 320 × 568 the English Career page with one paid shift went from 1,114 to 1,346 px tall, with the first queue button at the same position, 395 px below the workspace top. Work remains 388 px tall. Descriptions, reward rates and follow-on skills stay out of collapsed rows.

## 2026-12-25 · Milestone 23 · Learning from completed work

The [opening simulation](../tests/learning-pace.test.ts) plays six purchases with the actual game rules on First Avenue, seed 42. Each path starts after the free choice. The city runs during decisions, navigation and tapping. The model estimates player attention. We have no measurements from human players.

| Path | Next skill | 4 taps/s | 4.5 taps/s | 5 taps/s | Focused at 5 taps/s |
|---|---|---:|---:|---:|---:|
| Paid work | Wholesale | 125 s | 120 s | 116 s | 50 s |
| Paid work | Enterprise | 137 s | 132 s | 128 s | 53 s |
| Paid work | Road building | 144 s | 139 s | 136 s | 49 s |
| Gathering | Forestry | 124 s | 122 s | 121 s | 37 s |
| Gathering | Self-care | 160 s | 158 s | 157 s | 40 s |
| Gathering | Paid work | 115 s | 113 s | 111 s | 37 s |

Each cell measures seconds since the previous unlock, rounded to the nearest second. The first six purchases average about **131 seconds** at 4.5 taps per second. The focused run averages **44 seconds**. The slowest purchase is Self-care because the grower needs frequent trips to recover Calm before learning the cheaper crafting rate. The same six skills can take longer with other plans, especially if a queued objective lacks materials.

**Assumptions.** Allow 20 seconds to read the next skill, 12 to choose it, 3 to switch views or controls and 6 to check results between bursts. The focused profile uses 3, 2, 1 and 1 seconds respectively. All estimates live in the test. The game checks completed actions and prerequisites, with no delay for reading, clicking or time since the last unlock.

- The worker delivers papers in groups of up to 25. At 4.5 taps per second the first 180 shifts take 40 seconds of tapping. The player spends another 38 seconds on the skill choice and two tab changes, plus 42 seconds on seven checks. They sell one Food while learning Enterprise and choose a site for a free garden while learning Road building.
- The grower harvests up to ten times, then sells up to five single units of Food. They take a break when Calm is too low to craft. A solo break advances the world 12 seconds. The wall-time estimate charges the trip to After hours and back plus a check. It excludes device-dependent fast-forward time.

**Reward checks.** A point costs 180 practice. Every completed shift gives 1, each handcraft gives 3 and each filled goods order gives 2. A new building gives 30, dispatching a shipment gives 45 and completing a technology gives 60. See the [full rate table](../src/progression/data.ts). The [queue tests](../tests/progression-scheduling.test.ts) check carryover, a blocked goal, multi-point rewards and every skill from either opening. Five minutes with no productive activity leaves a worker at 179/180. One paid shift then unlocks Standing shift. On duty the next 120 seconds produce 20 completed shifts and 20 practice.

**Player controls.** In build `ac6791e`, the [standalone walkthrough](../scripts/play-first-shift.mjs) reached Paid work with 47 harvests and 20 sales, kept the extra practice unit and learned Standing shift after another 179 shifts. [The city run](../scripts/play-journey-balance.mjs) reached the charter through a sale, a free building, two shipments and 58 more shifts. Neither route needed a clock tick to spend a point.

At 320 × 568 the Work screen fits in the same 388 px as Milestone 22. Its word count fell from 16 to 14. Career went from 112 words and 1,129 px to 108 words and 1,114 px. Neither view overflowed horizontally. English, Ukrainian and Russian each exposed all 94 skills in the planner, with nine unique entries in the Futures plan.

**Scope.** These figures cover the opening. The remaining branches have different dependencies and resource costs. The tests verify their reachability and accounting, without estimating a time for every later skill.

## 2026-12-25 · Milestone 22 · Keeping the next action in view

We repeated the [phone walkthrough](../scripts/play-hints.mjs) in Chromium at 320 × 568 CSS pixels with English text and touch emulation. The baseline was milestone 21. Counts include words and numbers in the workspace's rendered text, including content below the fold and native select options reported by Chromium. A count is a measure of how much text the screen contains, not the number of words visible at once.

| First Avenue screen | Previous count | New count | Previous height | New height |
|---|---:|---:|---:|---:|
| First choice | 16 | 16 | 517 px | 517 px |
| Work | 50 | 16 | 848 px | 388 px |
| After hours | 71 | 29 | 1,140 px | 409 px |
| Career | 207 | 112 | 2,360 px | 1,129 px |
| Settings | 223 | 70 | 2,719 px | 1,305 px |

The opening Work screen fits in the 388 px workspace. The first shift button ends 169 px below the top, compared with 203 px before. Pay, practice count, time to the next point and the alternate trade are available immediately. The first shift reveals the time card. Before that shift there is no empty wage record, invitation tracker or honors list.

The skill list shows Queue and the number of new entries on a longer route. Expanding an ineligible skill reveals the disabled Learn button, cost and requirements. Direct links open the target row. Settings keeps empty reports out of the way. We tested the checkpoint hint, crest requirements and the multiplayer lobby from a solo save, including dismissal back to Settings.

The planner walkthrough checked all 94 skills in English, Ukrainian and Russian. Queueing Futures added nine unique entries in every language. In both Ukrainian and Russian, the first shift left 219 px below the button on a 320 px phone. The localized career walkthrough returned to the queued skill with its description open. The city walkthrough checked shifts, freight, charters, landmarks, blueprints and batch margins at 390 and 1,440 px.

## 2026-12-25 · Milestone 21 · Reading help on demand

The [hints walkthrough](../scripts/play-hints.mjs) opened First Avenue in Chromium with English text, touch input and a 320 × 568 CSS pixel viewport. We repeated the same steps on milestone 20 and the new build. The counts include every run of letters or digits in the workspace, including content below the fold. They exclude the header, footer, navigation and unopened explanations. Heights are the workspace's full scroll height. These are emulated phone measurements.

| Screen | Previous count | New count | Previous height | New height |
|---|---:|---:|---:|---:|
| First choice | 78 | 16 | 517 px | 517 px |
| Work | 150 | 50 | 1,270 px | 848 px |
| After hours | 197 | 71 | 1,733 px | 1,140 px |
| Career | 401 | 207 | 4,019 px | 2,360 px |
| Settings | 311 | 223 | 3,010 px | 2,719 px |

Both starting offers fit without scrolling. On Work, the bottom of **Take a shift** moved from 354 to 203 px below the top of the workspace. Its $1.10 pay stayed on the button. A tap beside **Deliver papers** revealed the food bonus. All five screens fit horizontally.

The walkthrough opened help with a tap and with Enter. It checked the dialog's full accessible description, 44 px touch targets, focus containment, the close button, Escape, tapping outside and returning to the same position. Opening help inside **All** left the tab picker in place. Solo learning held steady while the job hint was open and advanced again after dismissal. The skill list expanded and collapsed in place.

In English, Ukrainian and Russian, [the planner check](../scripts/play-skill-planner.mjs) opened the translated Futures description, collapsed it and queued the same nine skills. The search and filters had 95 px to spare above the bottom of the workspace. In Ukrainian and Russian the first shift, harvest and sale cleared that edge by 185, 174 and 125 px respectively. A Ukrainian price alert overflowed by 6 px in landscape on the first pass. Keeping the quote button with its hint and allowing that pair to wrap cleared the overflow on both languages at 320, 390, 844 and 1,440 px.

## 2026-12-25 · Milestone 20 · Learning a second trade

A First Avenue founder chooses Paid work or Gathering before the clock runs. We used the [opening replay](../tests/learning-pace.test.ts) to check both routes from seed 42. A lesson needs six successful actions and starts at five minutes of awake game time. Times below include the city, market, work and needs updates in two-second simulation steps.

| Route | At 5 minutes | At 10 minutes | Later |
|---|---|---|---|
| Worker | Six paper shifts paid $6.60 and 1 Food. Standing shift unlocked at 300 seconds, still locked at 298. | Automatic duty brought the shift count to 56 and unlocked Self-care. | Clocking out and taking a walk contributed to the next lesson. |
| Grower | Six harvests left 82 Calm and earned Forestry. | Six more harvests earned Self-care. | Exhaustion interrupted the third lesson. A 12-second break restored enough Calm to finish. Paid work unlocked at 15 minutes with the wallet still empty. |

The [scheduler test](../tests/progression-scheduling.test.ts) delayed practice for the first point by 90 seconds. The first three lessons took 390, 255 and 323 seconds. By lesson ten the time was within one second of the five-minute target. Separate tests held the interval between four and six minutes, blocked passive point farming and restored progress partway through a lesson. The 7 h 45 min full-tree estimate is arithmetic for 93 on-time unlocks. We checked the dependency order from both starts with supplied experience counters. We did not play a whole career to all 94 skills in real time.

### Planning across branches

The [planner walkthrough](../scripts/play-skill-planner.mjs) checked 94 distinct skills in each language. A search for Futures produced nine queue entries, with Wholesale shared between Savings and Spot trading. Moving Standing shift up made it first. Removing Wholesale also removed the blocked paths and kept the independent shift. The focused skill stayed visible when moving between the queue, graph and prerequisites.

The [worker walkthrough](../scripts/play-opening.mjs) reached City by planning Enterprise before Wholesale was available. Two rounds of paper shifts and a one-unit sale led to a Market garden and the first freight dispatch. An early hint promised $55 when the active order paid $61. The hint now refers to the listed reward. The city also distinguishes freight permits from construction skills and offers a route to plan City charters. The [longer journey](../scripts/play-journey-balance.mjs) used that shortcut after delivery two and earned a charter around minute 15. The exported save listed Paid work, Wholesale, Enterprise and City charters in that order. We then qualified the test save for Power network and Community clinics to check later construction prices, workshop margins and landmarks after import.

### Small screens and languages

Chromium touch emulation measured CSS pixels with the production build. These checks cover English, Ukrainian and Russian in the planner, plus the [localized openings](../scripts/play-localized-career.mjs) in Ukrainian and Russian. We used emulated viewports, without physical handsets or a software keyboard.

- At 320 × 568 the planner filters initially extended 12 px below the workspace. Compacting the header left 31 px clear in all three languages.
- The 44 px paper-shift button cleared the lower edge by 19 px in Ukrainian and 34 px in Russian. At 568 × 320 it cleared the edge by 38 px in both languages.
- At 320 × 568 the first harvest and sale buttons were both 44 px tall. The lower edges cleared the workspace by 87 and 38 px respectively.
- Switching languages and resuming kept the founder’s career choices. The [navigation walkthrough](../scripts/play-mobile-navigation.mjs) retained pinned tabs and scroll position across phone and desktop layouts.

### What review changed

Staffing changes no longer earn practice through repeated toggles. A genuine crew booking counts once. Assigning an apprentice to make dressings now checks the textile skill needed for yarn, even when the warehouse has yarn. The starting finance qualification in People’s Charter previously activated rival businesses early enough to let the city reach its target without intervention. In this challenge a founder must now establish trade relations or make deliveries to trigger that early growth.

## 2026-12-25 · Milestone 19 · Reaching the next action on a phone

We replayed the opening, Merchant Freeport and an established city in Chromium with touch emulation. Measurements use CSS pixels. Device safe areas, font metrics and the on-screen keyboard can change the available space.

### First payday

On a 320 × 568 phone the job board started below the arrival illustration. The bottom of **Take a shift** fell 125 px below the workspace in English, 172 px in Ukrainian and 144 px in Russian. The revised 44 px button fits with 29, 26 and 29 px to spare respectively. The [career walkthrough](../scripts/play-localized-career.mjs) taps the same point four times. After shift three unlocks automatic duty, the fourth tap still pays the founder and leaves duty off.

### Switching tasks

In the Riverside example save, the wallet and five goods took 83 px at 320 × 568 and 88 px at 390 × 844. The compact strip takes 44 px at both sizes. Tapping the icons shows the same five quantities with labels, capacity and demand. The nine-entry **All** sheet previously required 106 px of scrolling at 320 × 568 in Ukrainian and Russian. It now fits without scrolling. The [navigation walkthrough](../scripts/play-mobile-navigation.mjs) also checks that Account and Settings stay reachable beside Career after scrolling to the last tab.

### Goods and trading

In Merchant Freeport with seed 17 at 320 × 680, the [Goods](../scripts/play-localized-city.mjs) selector shrank from 108 to 52 px. The visible portion of the wholesale price board grew from 24 to 236 px in Ukrainian and from 21 to 215 px in Russian. With five views unlocked in Riverside, the selector shrank from 148 to 52 px. The test visits Logistics from the bottom of the order editor and opens a sale history from Wholesale.

With an open position at 320 × 568, the buy and sell controls started over 900 px below the visible workspace. The [Exchange walkthrough](../scripts/play-localized-exchange.mjs) reaches the ticket in one tap, returns to the chart and checks that the direction and draft size survived. At 844 × 390, opening a position used to leave 10 px of plot in Ukrainian and none in Russian. The revised plot retains 140 px in both languages.

## 2026-12-25 · Milestones 17 and 18 · Phone navigation and languages

In Merchant Freeport, players had to reach over the map to change screens. Seven destinations took three rows at 320 px and two at 390 px. The [touch walkthrough](../scripts/play-mobile-navigation.mjs) measures the workspace at an 844 px viewport height in Chromium, with the same scenario and clock paused.

| Viewport width | Previous workspace height | New workspace height | Extra space |
|---|---:|---:|---:|
| 320 px | 599 px | 664 px | 65 px |
| 390 px | 639 px | 664 px | 25 px |

The new header takes 50 px. Each tab is 50 px tall and its center is 28 px from the bottom in the tested viewports. The run pinned Career, reopened the city, switched between Work and the Trade desk, returned to the previous scroll position and switched to desktop controls at 1440 px. The walkthrough uses touch emulation. Real devices can add safe area padding.

The [language walkthrough](../scripts/play-localization.mjs) starts with an unsupported browser locale and opens all six scenario choices in Russian and Ukrainian. A founder takes three shifts in Ukrainian and creates a checkpoint, then changes to Russian and English without starting over. It also checks browser preferences, storage denial and an unavailable web translation. The standalone HTML includes both packs. The web build downloads each on demand, about 78 kB compressed per language. The [catalog test](../tests/game-languages.test.ts) checks all 3,117 entries in each against English, including template arguments, currency signs and percentages.

- [Work and Career](../scripts/play-localized-career.mjs) cover the first license, invitation and skill graph at 320 and 390 px, including a live language change.
- [City and Goods](../scripts/play-localized-city.mjs) cover 52 combinations of game state, language and phone width. The tests include selected dropdown text, budget figures, inventory and the order editor.
- [Exchange and Account](../scripts/play-localized-exchange.mjs) cover 18 combinations at 320, 390 and 1440 px. Opening a position used to leave 0–9 px of chart height on the two phones. The same view now has about 246 px. The run also types decimal commas in transfers, orders, alerts and chart controls.

We measured the cost of formatting dollar amounts before reusing a formatter. Each Chromium run formatted 3,000 positive and negative values with the same currency options. Median times over three runs were 525 ms versus 8.8 ms in English, 202 ms versus 3.7 ms in Ukrainian and 550 ms versus 3.1 ms in Russian. This isolated test measures number formatting on a shared host. It does not measure frame rate.

## 2026-12-25 · Milestone 16 · Following several careers

The [career walkthrough](../scripts/play-career-journey.mjs) began with ten paper shifts and the Handwork license. After 24 library shifts and a Personal development license, the founder let orientation expire with two letters waiting. The Work shortcut focused the selected offer. Switching to Local 27 and accepting a partnership opened Training, where the founder spent 60 points on Journeyman.

At 390 px the founder took Ruby’s Diner’s $35 payment, switched back to Handwork and completed 166 more shifts to reach 200. Collecting the honor and learning Science opened a route to the Institute. The time card and workplace fit the phone width. Run `pnpm test:career-journey` against the built game on port 4182.

The [journey tests](../tests/career-journey.test.ts) cover every licensed destination, reserved brokerage funds, recurring orders, employment contracts, receiving another invitation while training, winning a challenge with the Institute open, changing seats and returning to solo. The existing eight career walkthroughs and the City Hall campaign also passed.

## 2026-12-23 · Recovering a guest's connection

On the public `9395c1b` build, one guest encountered a connection error on Resume after trading with the host. A second run passed in both Chromium and Firefox. To exercise that failure reliably, the [two-profile browser test](../scripts/play-partners.mjs) now interrupts an accepted wage request and returns a temporary service error on the first attempt to resume. On `ca80e29` both recovered with no further clicks. The server recorded exactly twelve shifts, the guest retained the sawmill and the host's solo map still had a vacant lot next door.

The client retries a read or a payment with a receipt token once. It leaves world creation, membership changes and deletions to the player. The [royalty and freight sequence](../scripts/play-contracts.mjs) passed again on the same build.

## 2026-12-23 · A train to a second pharmacy

In build `9395c1b` the [two-profile browser test](../scripts/play-contracts.mjs) continued from the $36 handbook sale. Cam built a pharmacy at (−367, −373). On a 390-pixel phone display, the offer for Nora’s garden explained why the connection was unavailable. Once Cam learned Machine tools and Rail signals, the same offer enabled the contract. The shipment list showed the trip to the terminal, then the train and time remaining. Three food arrived at the new pharmacy for $6.

The [contract tests](../tests/contracts.test.ts) also sent a truck over a third founder’s street and shipped five food to (491023, −451213). The train kept its two terminal stops and original delivery time when the seller left. After the final truck arrived, the buyer had paid exactly $12.50.

## 2026-12-23 · Solo honors and inheritance on the RC6 public preview

The ninth career, [Entrepreneurship](../scripts/play-metropolis.mjs), ran from the first paper shift through all four landmarks and the transfer of the family business on `6258178`. The founder completed 48 sites, housed 158 tenants, delivered 451 orders and won three gold medals. Rose inherited the license and $350. The family album showed all four landmarks and three medals. The run took 14 minutes 25 seconds with the built-in clock controls. The victory screen showed 154 minutes 49 seconds of city time.

The [career journeys](../scripts/play-lifetimes.mjs) and [election run](../scripts/play-government.mjs) used fresh Chromium profiles on `6258178`. All eight founders collected their honor, reloaded a checkpoint and passed their license and $50 to Rose. In City Hall, the official recovered from an election loss, won three elections, signed two labor agreements and settled public debt. The game restored both an unfinished hearing and an active agreement.

| Career | Wallet at honor collection |
| --- | ---: |
| Trading | $1.50 |
| Investment | $189.90 |
| Management | $1,126.50 |
| Science | $91.65 |
| Personal development | $0.50 |
| Engineering | $5,542.50 |
| Handwork | $761.06 |

## 2026-12-23 · Founders share a city and keep separate careers on RC6

The [company board run](../scripts/play-contracts.mjs) used build `6258178` with two Chromium profiles and a temporary server. Nora hired Cam for two sawmill batches at Cam's counteroffer of $1.85 each. Cam's pharmacy received the first truck from Nora's garden and made medicine. The $18 supply agreement delivered nine food, including a paid shipment that was still on the road when the contract ended. The jobs and freight panels fit a 390-pixel screen.

Both founders then learned Science. Nora published Apprenticeships and Cam bought it from Neighbors on the phone layout. Cam learned the technology, Cam's balance dropped by $36 and Nora's rose by $36. The ledger recorded a separate royalty receipt. In the [reconnection test](../scripts/play-partners.mjs), the first wage reply was deliberately dropped after settlement. The guest retried and finished twelve clicks with exactly twelve shifts.

The [four-founder runs](../server/partners/campaign.check.mjs) used the same simulation as the hosted service and exercised game commands without a browser. Each run finished four landmarks, three public works and three fairs. Cash held matched the money issued after every cycle.

| Seed | Final cycle | Freight orders delivered | Units made | Sales to households |
| --- | ---: | ---: | ---: | ---: |
| 17 | 724 | 45 | 54,545 | 1,083 |
| 1729 | 747 | 45 | 55,936 | 1,113 |

On the earlier RC6 preview `5998831`, eight independent browser profiles reached the first milestone for each non-government career. A ninth won office, checked receipts, issued $40 once, funded both services and allocated four places before reloading at phone width. Additional browser runs checked the opening shifts, six families shopping, crop renewal, wages, action search and a saved city.

## 2026-12-23 · A job and a supply line between two founders

The [company board playthrough](../scripts/play-contracts.mjs) opened two independent Chromium profiles on the static preview (`index-wvWlTjrK.js`) with a disposable SQLite server. Nora and Cam earned their first licenses, opened neighboring businesses and fulfilled a freight order each using normal game commands. On the board, Nora offered $1.70 per sawmill batch. Cam bid $1.85 and Nora accepted. Cam's regular jobs disappeared while employed and returned after resignation.

Cam ordered 18 food at $2 apiece for a pharmacy. Nora connected her garden to it. Food traveled in a truck, reached the input bin and went into the pharmacy's first batch. Two sawmill batches paid Cam $3.70. The founders stopped both contracts after nine food had shipped for $18. The paid freight arrived, both receipts remained visible and the board fit a 390-pixel viewport. Chromium reported no page errors.

After the run, the Work card gained the employer's location and agreed terms. The board keeps unchanged choices in place during synchronization and uses singular wording for one cycle. The workshop inspector includes incoming paid freight and a shortcut to the board.

## 2026-12-23 · Local harvests and crew pay on RC5

In the [parcel playthrough](../scripts/play-sources.mjs), Chromium opened the static RC5 build (`index-CyRt8OaJ.js`) on seed 17. A level-three garden drew its crop reserve down from 68 to 41 in four cycles. The neighboring mill hired at $1.00 and switched to $1.40 per batch. Tending the garden spent two of 32 food and one of four timber. It left the standing crop unchanged and doubled the next three harvests. Both gauges appeared on the land survey. The controls fit a 390-pixel viewport, and a checkpoint restored the crop count, harvest bonus and pay agreement. Keyboard navigation between vacant, hired and owner-run lots showed the appropriate controls each time.

All 35 tests covering [parcels and wages](../tests/sources.test.ts), logistics, the metropolis, saves and circulation passed. The two four-seat simulations completed all public works, three fairs and four landmarks with 45 deliveries each. Seed 17 reached Empire Spire at cycle 723 and seed 1729 at cycle 756.

## 2026-12-23 · Entrepreneurship completes the nine RC4 lifetimes

The [metropolis run](../scripts/play-metropolis.mjs) started with a new worker on the same static RC4 preview. Alex earned Entrepreneurship, developed 48 sites across four boroughs and completed all four landmarks. The victory screen reported 158 tenants, 602 deliveries and three gold medals. Rose inherited the license and $350. The family album retained Alex’s results. Chromium reported no page errors.

The first attempt filled storage before the Empire Spire’s local production requirement. The revised run kept the depots shipping until the final stage, then set bulk reserves. It reached the $32,000 stage on turn 54, began sending supplies by turn 57 and completed the Spire on turn 72. The whole run took 13 minutes 27 seconds for 144 minutes of city time. These results cover the static RC4 build before the new circulation rules.

## 2026-12-23 · Solo succession on the RC4 preview

The [lifetime tests](../scripts/play-lifetimes.mjs) used fresh Chromium profiles on the static 1.0.0-rc.4 preview (`index-BbA4YQXY.js`). All seven founders earned their honors, saved, reloaded and passed their license and $50 to Rose. Wallets at collection were Trading $1.50, Investment $190.90, Management $1,126.50, Science $91.65, Personal development $0.50, Engineering $5,747.50 and Handwork $762.56. Science first stopped on an outdated label. The corrected test verified +4, +8 and +16 study points per library shift, five published handbooks and $70 in royalties.

The [government test](../scripts/play-government.mjs) recovered from a defeat, won three elections, completed two labor agreements, settled debt and restored both a hearing and a signed agreement. Rose inherited the government license and $50. City Hall remained playable without opening the city builder.

## 2026-12-23 · A founder’s railway, studies and home

In a fresh profile, the [Night Line playthrough](../scripts/play-story.mjs) reached the end of orientation before its first assignment appeared. The founder missed a railroad deadline while crafting, took a $5 relief grant and finished a neighborhood job. A checkpoint restored the next contract at four of sixteen shifts. Automatic work finished it from After hours. On a 390-pixel screen the last local shipment opened the midnight market and the family album recorded the ending.

The [Institute playthrough](../scripts/play-academy.mjs) opened three subjects and then revealed all 27. The founder answered a letter, chose Editor over Archivist and published a second handbook for 20 study points. An automatic five-stage research plan survived a checkpoint after Rail signals. Three more two-minute intervals in After hours completed Industrial robotics. Both playthroughs ran in Chromium against the local production preview.

The [household playthrough](../scripts/play-household.mjs) ran against the development server. The first 30 shifts passed without a housing prompt during orientation. The founder moved into a $7 room, earned an extra $0.35 for eight shifts, then returned to ordinary pay when the tank ran dry. A refill, a library vest and an apartment move survived a save and reload. Sixteen library shifts on automatic duty earned a choice of improvements. On a 390-pixel screen the well let eight water cover sixteen shifts. Two more shifts left fourteen supplied.

The five targeted suites passed 54 tests. They cover invitations across all nine careers, mutually exclusive specialties, teaching a local manufacturer, research and household save validation, plus the economic effects of the railway charter, supplies and home projects.

## 2026-12-23 · Nine paths and the shared world

The continuous-city playtests repeated the seven non-government, non-builder careers in fresh browser profiles. Each founder earned the honor, saved and reloaded, then passed $50 and a license to Rose. Trading finished at $1.50, Investment at $193.45, Management at $1,126.50, Science at $91.65, Personal development at $0.50, Engineering at $5,434.50 and Handwork at $762.56. These are observed balances at collection, not payouts guaranteed by the game.

[Government](../scripts/play-government.mjs) recovered from a defeat, won three elections, passed two labor agreements, settled public debt, reloaded a hearing and an agreement, and passed the honor on through the family. [First Avenue](../scripts/play-first-shift.mjs) also supported a no-wage opening in which the founder grew food, ate and recovered with timber.

The original full Entrepreneurship browser run below reached the fourth landmark and handed the family business to Rose. The continuous version subsequently passed a fresh browser campaign to Exchange Tower, separate cross-border and rail journeys, and the [18 simulated campaigns](full-campaign.md). These separate runs do not constitute a second uninterrupted browser playthrough to Empire Spire.

## 2026-12-23 · Household supplies

The [workshop playtest](../scripts/play-workshop.mjs) ran in Chromium against the integrated development server. Open City started with no household shelf. After baking eight loaves, I specialized in baking, took library shifts and researched refrigeration, sanitation and chemistry. Four rounds of handcrafting and two minutes of city time lowered the founder’s needs. I opened a jar of preserves, ate one loaf, washed up and used a first aid kit. Each action raised the expected meter and removed one item. The shelf fit a 390-pixel phone screen, and I sold the seven remaining loaves.

The fabrication and needs suites passed all 17 tests, including quality scaling, recovery limits and protection against using or selling a finished item twice.

## 2026-12-23 · Four landmarks through family succession

A fresh Chromium profile completed [the metropolis playthrough](../scripts/play-metropolis.mjs). Alex Ellis worked from $0, learned Entrepreneurship, staffed 48 sites across four districts, completed civic projects, funded all 12 landmark floors and won three World’s Fair gold medals. The family album records 406 deliveries, four landmarks, three golds and $411.40 in wages. Rose’s Work screen showed ten shifts and the Entrepreneurship license. The new wallet held $350.

Two additional decisions used ordinary player controls during the live run. I increased export reserves in Goods to accumulate supplies for Empire Spire and selected Work to check the heir’s license. Both actions are now included in the script. The run started on the four-district development build before the continuous map and the new crafting tabs. The script now uses global lot numbers for that map. The full founder-to-heir campaign has not been repeated on it.

On a separate build with the new tabs, [the opening playthrough](../scripts/play-first-shift.mjs) reached a meal and recovered from low calm at zero wages. The [workshop test](../scripts/play-workshop.mjs) turned purchased grain into flour and eight loaves, specialized in baking, sold the lot and inspected a locked rail recipe. Personal development and Engineering both reached Rose again, with $0.50 and $5,645.50 respectively at collection.

## 2026-12-23 · Clock and futures replays

Fresh Chromium runs repeated the careers affected by the time skip boundary. Management finished 24 jobs and passed on $50 with $1,126.50 in the founder’s wallet. Engineering sold all 12 inventions, including early settlements, and reached Rose with a founder balance of $5,335.50. Trading and Science both repeated their previous results.

Investment completed an early long exit and a short expiry alongside the original bank activities. Seven renewals paid $15 per term, followed by a $65 redemption. The founder had $191.45 when collecting the honor. The saved checkpoint reloaded and Rose inherited the license and $50.

[The metropolis playthrough](../scripts/play-metropolis.mjs) starts on First Avenue and exercises all four landmarks through player controls. On the first run, Exchange Tower, the Entrepreneurship honor, all three World’s Fair gold medals and Grand Terminal were verified. The remaining boroughs are still in progress.

## 2026-12-23 · First Avenue through inheritance

[The lifetime playtest](../scripts/play-lifetimes.mjs) starts each career with a blank Chromium profile, works ten shifts, buys a single license, answers the career letter, collects the honor, makes a checkpoint and reloads it. Each successful run then verifies that Rose begins generation two with ten shifts credited, the chosen license, $50 and a record of the founder’s honor. All seven paths below reached that point. These runs used the browser controls and the game’s time skip. No starting funds, progress or stock were injected.

| Career               | Activity completed                                                                                   | Founder’s wallet at collection |
| -------------------- | ---------------------------------------------------------------------------------------------------- | -----------------------------: |
| Trading              | Two immediate losing round trips, fee partnership, Journaling, eight profitable exits                |                          $1.50 |
| Investment           | Certificate, sales note, call, put, repeated interest payments, redemption, share purchase and sale  |                        $178.90 |
| Management           | All three contract types, two additional crews, 24 completed jobs, one payroll cycle and termination |                      $1,126.50 |
| Science              | Five published handbooks and a $70 royalty payment                                                   |                         $91.65 |
| Personal development | Park, library, meals, crafting, sleep and 96 healthy waking cycles                                   |                          $0.50 |
| Engineering          | Twelve auctions across all three products, three limited editions, advertising and early acceptance  |                      $5,571.50 |
| Handwork             | Three occupations, union partnership, all three courses and 200 paid shifts                          |                        $761.06 |

The amounts are observed wallet balances. Investments and broker accounts can hold additional funds. Timing, prices and yields can change the totals between runs.

The playthroughs exposed several issues. An opening quote can take time to appear after the protected start. A flat round trip could advance the Trading honor despite losing money. The bank omitted share-sale profits from settled income. The institute quoted the wrong study rate after a bonus. A fractional food batch could leave the meal action disabled without an explanation. The fixes add guidance at the relevant controls, calculate net gains and show the actual requirements.

Runs were split across development builds. On an intermediate build, a requested skip occasionally ended a fraction of a millisecond before a cycle boundary. That left a crew, auction or option waiting for the next cycle. The clock correction was applied in `1ec072b`. This entry records the seven successful runs and does not certify a packaged release. Futures were added after the initial Investment playthrough.

Run `node scripts/play-lifetimes.mjs http://127.0.0.1:4182/game` against a running preview. Append one or more career names to focus a run. Browser captures are written under `test-results/capital-city/lifetimes/`.
