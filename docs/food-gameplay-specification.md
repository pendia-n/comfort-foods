# Toastworks — Full Gameplay Specification

## Purpose and status

Toastworks is intended to be a small, calm, browser-only cooking game in which the player performs three familiar recipes: cheese–natto scrambled-egg toast, a fruit bowl, and pour-over coffee. It should not be a text form disguised as a game. Each important action should be visible, interactive, and resolved by the player's timing or placement. The player's stop should cause an immediate, persistent change to the ingredients and final food. Scoring should be deterministic and explainable; no AI judge is required.

This document describes the intended player experience and acceptance criteria, not a claim that every item is already implemented. The prototype is still incomplete. Its current code uses some shared moving-lane timing controls in place of full hand/utensil animation, and several recipe actions do not yet calculate the physical outcomes described here. The companion `game-and-tech.md` describes the current architecture and acknowledged gaps.

## Shared interaction and game rules

### Recipe selection and scene ownership

The player can switch among all three foods from the recipe selector. Each recipe has independent saved progress. Switching from fruit to coffee must show the coffee station and coffee ingredients; switching back must restore the fruit bowl and its own saved state. A scene must never combine the progress, controls, or ingredients of two dishes.

Each dish has a clear current-step heading, a concise instruction, a visible target where the target is knowable, and a responsive action control. On a phone, instructions must not cover the essential action buttons, ingredients, recipe navigation, or result controls. Buttons must remain usable even if drag-and-drop is difficult. A restart resets only the chosen dish, with clear warning if it discards progress.

### Stop-timing challenge contract

A challenge should show the relevant food, utensil or container; animate the action at a pace that creates a real timing decision; and let the player stop it directly. Stopping commits one measured outcome. If an action needs several portions, each stop must represent a distinct portion and be clearly numbered. Once committed, an irreversible action cannot be repeated as though the previous attempt never happened. The UI must explain what has been committed and what action comes next.

Targets are guidance for scoring, not secret information. The action can vary with each stop, so successive attempts should not all silently force the target value. If an action can fail, show the failed result and explain whether the player can continue, restart the dish, or use a limited reserve. Avoid controls that appear stopped but leave the recipe waiting for an undocumented second click.

### Persistence and ratings

Progress, measurement values, timers, attempt counts, irreversible actions, spill/waste, and final arrangement should survive a page reload. Timer timestamps should preserve elapsed time rather than resetting when the page reloads. Scores should be deterministic and reviewable. Report **step accuracy** separately from **plating**; show a total and specific recommendations based on the actual weakest measured step. Scores must not imply that an unmeasured criterion was tested.

The requested quiet morning background music should loop. Browser autoplay restrictions may defer playback until the player's first gesture; that should not block cooking.

---

# 1. Cheese, natto and scrambled-egg toast

## Intended finished dish

A slice of toast should visibly support butter spread inside its edges, five cheese pieces cut from one whole rectangular white-cheese brick, natto, and a soft scrambled egg topping, finished with olive oil and served with a camera capture. Ingredient quantities and the order of actions should be visible enough that a player can understand how their cooking choices shaped the result.

## Step 1 — Cut the whole white-cheese brick into five pieces

**Player action:** A whole rectangular white cheese brick begins on the board. A knife sweeps quickly from left to right. The player stops the knife at a cut position; the knife then descends and the brick visibly separates at that exact position. The player makes four separate cuts, resulting in five pieces.

**Challenge and target:** Four distinct stop-timing challenges. Each cut's valid range is constrained to the remaining uncut portion to the right of the previous cut. The target positions divide the remaining length as evenly as possible, but actual cut coordinates are stored and used to compute each piece's width. The moving knife must be fast enough that the stop requires attention.

**Rules and feedback:** Cuts are irreversible. After each one, show the new pieces and a clear “Next cut” action that starts the next cut rather than implying a retry. Do not generate five equal slices regardless of the chosen positions. Persist all four positions and piece widths.

**Successful result:** Four unique cut positions, five visible white pieces whose widths correspond to those positions, with relatively even pieces receiving a better step score.

**Current implementation note:** This timing-and-width mechanic is one of the implemented corrections: the scene starts with one rectangular brick, stores four constrained stop positions, and derives five piece widths. Do not replace it with equal slices or a repeatable same-cut retry.

## Step 2 — Put a measured butter portion in the cold pan

**Player action:** The player adds a small butter portion to an unheated pan. The pan must be visibly cold at this stage.

**Challenge and target:** A stop-timing portion action or a clearly visible cutting action should measure butter mass. The player must control when the butter leaves its wrapper or utensil and enters the pan. The cold-pan choice should remain available as an explicit recipe decision if the player can heat first.

**Successful result:** Butter is visible in the pan before heat is turned on; the amount contributes to the later scramble and step score.

**Failure and feedback:** A missed pan or excess butter is recorded as a spill/waste or quantity deviation, not silently corrected.

## Step 3 — Open natto and add mustard in four portions

**Player action:** Open the natto package so its food surface is visible. A mustard sachet sweeps across the open seam, outside-to-center-to-outside, as the player's action is triggered.

**Challenge and target:** Exactly four separately numbered presses, each accounting for 25% of the sachet. Each press has a stop point along the sweep. Target all mustard inside the package opening and spread it across the exposed natto.

**Successful result:** Four committed quarters, no fifth press, visible mustard on the natto, and all or nearly all of the sachet inside the package. Save each portion and its placement.

**Failure and feedback:** Mustard that misses the opening counts as lost. Do not let the interface report 100% added when only an arbitrary counter changed.

## Step 4 — Stir natto for one minute

**Player action:** Chopsticks stir the natto continuously inside the package. The player observes the stirring and presses **Stop** to choose when it ends.

**Challenge and target:** A visible one-minute timer and moving chopsticks. The player, not a passive timeout, chooses when to stop. The ideal duration is 60 seconds. Preserve elapsed duration across reloads.

**Successful result:** A one-minute stir improves the measured step result. The ingredient should visibly look mixed before it is placed on toast.

**Failure and feedback:** Short or long stirring is allowed but scored against 60 seconds; do not falsely label a shorter stir as complete.

## Step 5 — Crack two usable eggs, with at most three attempts

**Player action:** A hand holds one egg and swings it toward the pan rim. The player stops the swing at impact. The egg cracks into the pan only when the force and strike are usable.

**Challenge and target:** A dynamic swing with a force window. The target is a clean crack: enough impact to open the shell, but not so much that egg spills outside the pan. The player needs two usable eggs for the best result. At most three eggs/attempts are available.

**Rules and feedback:** An unusable crack consumes that egg; it cannot be retried as the same egg. Show remaining eggs and usable/wasted counts. If two usable eggs cannot be produced within the limit, make the resulting lower-quality outcome explicit and provide a deliberate restart option rather than pretending the requirement was met.

**Successful result:** Two usable eggs inside the pan, no uncontrolled spill.

## Step 6 — Choose heat and stir the eggs with butter

**Player action:** The player chooses when to heat the pan and stops/starts stirring with a spoon. The pan and eggs change visibly in response.

**Challenge and target:** Control heat level and stirring rhythm rather than a single text confirmation. Heating should be low. The player decides when to stir, and stir duration/count or a continuous stir input is recorded.

**Successful result:** Gentle heating begins with butter and eggs in the pan; the scramble stays soft and even.

**Failure and feedback:** High heat or insufficient stirring should visibly overcook or unevenly cook the egg and lower the step score. Do not use a button that claims to have stirred when no action was performed.

## Step 7 — Break the yolks

**Player action:** The spoon presses into each intact yolk in the pan. The player chooses when to stop the downward press.

**Challenge and target:** A force/timing stop for breaking the yolks without splashing egg out of the pan. Yolk count and broken state should be visible.

**Successful result:** All yolks broken into the whites, with minimal splash. The player should be able to tell the challenge changed the food.

## Step 8 — Alternate heat and rest

**Player action:** The player alternates heating the pan on the stove and lifting/resting it off the heat. Stirring continues during the recipe as appropriate.

**Challenge and target:** Each heat phase lasts 30 seconds and each rest phase lasts 30 seconds. The player explicitly selects on/off at the correct moments. Persist timestamps so reloading cannot erase or invent elapsed time.

**Successful result:** Complete the requested cycles without skipping their durations. Show elapsed/remaining seconds and pan location/state. Record the number and duration of cycles.

**Failure and feedback:** A phase that is stopped too early affects doneness and score. Do not let a single tap count as a full 30-second phase.

## Step 9 — Add salt at about 90% doneness

**Player action:** At the appropriate doneness point, the player shakes a salt shaker once and stops its motion.

**Challenge and target:** One measured shake, with the moving shaker and live amount. Best result is approximately 2 g. The shaker's motion/strength influences the dose; a hidden constant value is not acceptable.

**Successful result:** Record the dose and add it to the egg visibly. The shake happens near the intended doneness point.

**Failure and feedback:** Under- or over-salting is scored by the measured amount; avoid a retry that silently discards the first shake.

## Step 10 — Finish the scramble to the requested doneness

**Player action:** Continue controlled stirring and heat/rest choices until the egg is about 95% done, then stop the cooking.

**Challenge and target:** Doneness is an observable progression, not a static label. The player controls the final stop. The intended milestone is around 90% before the salt action and roughly 95% to finish.

**Successful result:** Soft, moist scrambled egg remains visible in the pan. Persist the measured final doneness.

## Step 11 — Spread butter twice on the toast and add cheese

**Player action:** Toast begins with a visible bread boundary. A butter knife moves over the toast. The player stops and spreads; repeat for exactly two strokes. Cheese is then placed on top of buttered toast.

**Challenge and target:** Two independent hover/lower/spread timing strokes. Each stroke has a path and coverage. Butter must remain within the toast outline; do not imply that one interaction performed two strokes. Cheese portions should visibly cover the buttered bread and preserve their cuts.

**Successful result:** Two deliberate spreads, minimal butter beyond the crust, sliced cheese pieces visibly on top.

## Step 12 — Put natto on the cheese without spilling

**Player action:** The player tips the natto from its packet or utensil onto the toast.

**Challenge and target:** A controlled pour with a visible moving stream. The player stops so the natto lands on the cheese. Target zero spill beyond the toast.

**Successful result:** Natto rests on the cheese; waste/spill is measured and retained for scoring.

## Step 13 — Add egg, drizzle olive oil and serve

**Player action:** Transfer the scrambled egg onto the natto as the top layer. Drizzle olive oil. Arrange the toast on the serving plate and press the camera button to capture the finished dish.

**Challenge and target:** Controlled egg pour onto the toast, again targeting zero spill. Olive oil is applied as a visible measured drizzle. Final placement should be stable on the plate. The camera control creates a PNG capture only after the final plated view is ready.

**Successful result:** Toast, cheese, natto, egg and oil appear in the requested order; result screen reports step accuracy and plating separately and explains measured losses.

---

# 2. Fruit bowl

## Intended finished dish

A convincing bowl of yogurt topped with five even kiwi slices, blueberries, almond slivers, oat flakes and flaxseed. Each addition should be visible in/on the bowl; items must not look like stray props placed beside or underneath it.

## Step 1 — Scoop 150 g yogurt

**Player action:** A spoon enters the yogurt container and lifts yogurt into the serving bowl. The player chooses when to stop the scoop.

**Challenge and target:** Animated in-and-out scoop; stop timing controls grams. The target is 150 g. The bowl's visible yogurt surface or fill changes with the measured amount.

**Successful result:** Approximately 150 g in the serving bowl; mass is saved and contributes to step score.

**Failure and feedback:** A short/large scoop remains the actual measured amount; never silently snap to 150 g.

## Step 2 — Cut and add five even kiwi slices

**Player action:** A whole kiwi is cut with a knife that moves across it. The player stops once per slice; each stop makes one visible circular kiwi slice.

**Challenge and target:** Exactly five committed slice challenges. Each stop affects slice thickness/position and must be explicitly advanced before the next slice. Best result is five slices with similar thickness.

**Successful result:** Five visibly kiwi-green slices with pale centers and seeds, placed into the yogurt bowl. Five separate actual cut outcomes persist; uneven cuts look uneven.

**Failure and feedback:** Stops outside the target distribution produce visibly uneven slices and reduce the evenness score. No retrying the same slice as though it never happened.

## Step 3 — Add 50 g blueberries

**Player action:** Scoop or pour blueberries into the bowl and stop when the desired amount has landed.

**Challenge and target:** A stop-timing quantity action targeting 50 g. Blueberries visibly move from their staging container into the bowl. The berries should be distinct round blue fruit with a recognizable crown/dimple, not generic beads.

**Successful result:** Approximately 50 g in the bowl. Quantity changes the amount/count in a proportional, plausible way.

## Step 4a — Add 35 g almonds

**Player action:** Pour almond slivers from their staging well into the bowl and stop the pour.

**Challenge and target:** A distinct stop-timing amount challenge targeting 35 g. The interface says almonds are being added and displays the live amount. Stopping commits almonds, and the next action becomes oats without needing an unexplained extra acknowledgement.

**Visual target:** Almonds must look like thin, elongated, tapered tan slivers with a flat face and slight variation in orientation. They must sit on/in the yogurt inside the bowl. They must not render as round brown balls or as a separate saucer in the bowl.

## Step 4b — Add 60 g oats

**Player action:** Pour rolled oats from the oat staging well into the bowl and stop.

**Challenge and target:** A separate, sequential stop-timing challenge targeting 60 g. Stopping commits oats and advances directly to flaxseed. State must not be stuck waiting for a hidden click.

**Visual target:** Pale cream/tan, flat, irregular rolled-oat flakes, overlapping lightly as a topping. Not smooth oval beads, granules or an extra dish.

## Step 5 — Sprinkle 20 g flaxseed

**Player action:** Sprinkle flaxseed over the bowl, stopping the shaking motion.

**Challenge and target:** A quantity-timing challenge targeting 20 g. Seeds should be small, dark, oblong and visibly distributed over the toppings.

**Successful result:** Approximately 20 g; a plausible visible sprinkle, not a large pile of unrelated props.

## Step 6 — Arrange the bowl

**Player action:** Arrange toppings as a balanced composition or choose among clearly described arrangements.

**Challenge and target:** Ideally, direct placement or an arrangement gesture should influence the actual positions. If simplified arrangement presets are used, explain what each preset does and ensure its visible result corresponds to the selected option.

**Successful result:** Ingredients remain inside the bowl; kiwi, berries, slivers, flakes and seeds are visible without obscuring each other completely. Plating score should reflect the actual final arrangement, not only the preset name.

## Step 7 — Serve and review

**Player action:** Serve the bowl. Show the final Three.js result, ingredient measurements, step-accuracy score, plating score, total and a deterministic recommendation.

**Successful result:** A refreshed bowl scene with all six ingredients in their proper place and measurements saved. Switching to coffee or toast afterwards must not alter fruit state.

---

# 3. Pour-over coffee

## Intended finished drink

A V-shaped cone with paper filter holds a level bed of coffee. The player pours measured bloom water, waits 30 seconds, brews 200 ml in a continuous controlled stream without overflow, waits for dripping to stop, removes the filter, and pours coffee into a cup until it looks 80% full. Serve the cup on a plate.

## Step 1 — Pour grounds into the paper filter in four swings

**Player action:** A grounds container swings across the paper filter. The player stops it four separate times. Each swing contributes exactly one quarter of the available grounds.

**Challenge and target:** Four numbered stop-timing swings. Each swing transfers 25% of the total 17 g. The target is to land every portion inside the paper. The receiving amount and any grounds outside the filter are visible.

**Successful result:** Four committed quarters, all 17 g in the filter, no outside waste. A single stop cannot silently finish the whole step.

## Step 2 — Tamp/level the grounds in a spiral

**Player action:** A tamper follows a spiral from the outer edge toward the center. The player stops the pressure at a chosen depth.

**Challenge and target:** Spiral path is visible. Best stop is middle/shallow, leaving the filter intact and the bed even. Too shallow yields an uneven bed; too deep punctures/ruins the paper.

**Successful result:** A level compact bed. If the filter is punctured, show the damage and require a deliberate restart of the coffee recipe; do not quietly allow brewing through it.

## Step 3 — Bloom with 35 ml hot water

**Player action:** The player pours a small amount of hot water onto the coffee bed and stops.

**Challenge and target:** Controlled stream with measured millilitres; target 35 ml. Show the water wetting the full bed. Save measured volume and pour result.

**Successful result:** Approximately 35 ml evenly wets grounds without overfilling the filter.

## Step 4 — Wait 30 seconds

**Player action:** Let the bloom stand for 30 seconds. The player may watch the timer but does not need to hold a button.

**Challenge and target:** A real elapsed-time wait. The continue control remains disabled until 30 seconds pass. A reload preserves the start timestamp and remaining time.

**Successful result:** At least 30 seconds of bloom. A shorter wait is recorded honestly if an explicit skip option exists; it must not be scored as 30 seconds.

## Step 5 — Brew 200 ml in one continuous stream

**Player action:** Begin one continuous pour. Control the kettle's flow rate while moving the stream over the coffee bed. Stop only after 200 ml has been delivered.

**Challenge and target:** This is a sustained control task, not a single start/stop timer. The player must keep a steady rate, fully wet the bed, avoid pouring too fast, and avoid overflow. There should be one continuous session with no reset between arbitrary micro-pours. Track stream rate, total amount and overflow.

**Successful result:** 200 ml collected in the receiving vessel with no spill. Scoring rewards volume accuracy, steady flow and no overflow.

## Step 6 — Let dripping end and remove the filter

**Player action:** Wait for the final coffee to drip into the receiver. The player removes the filter only when dripping is done.

**Challenge and target:** Show coffee dripping visibly; the player chooses when to remove the filter. The target is no remaining drip, with no premature filter removal that discards brew and no unnecessary long wait.

**Successful result:** Brew liquid is in the receiving vessel; the filter is lifted off after drip completion. Record remaining drip/coffee loss if measurable.

## Step 7 — Pour coffee until the cup looks 80% full and serve

**Player action:** Pour coffee from the receiver into the cup. The player stops by judging the visible cup fill—no numeric percentage readout should reveal the answer in advance. Place the cup on the plate.

**Challenge and target:** A responsive visible pour with cup fill increasing continuously. Target visually about 80%. No overflow. Cup and saucer/plate are distinct visible items.

**Successful result:** About 80% full, no spill, cup placed on the plate. Show final coffee, separate preparation accuracy and presentation score, and a deterministic next-time recommendation.

---

## Cross-recipe acceptance checklist

1. Each recipe has the correct scene, ingredients, label, instructions and state after every dish switch, reload and restart.
2. Every intended challenge can be completed from the visible control. Buttons, drag targets and current-step labels agree about what action is expected.
3. A stop affects saved state and visible food; the displayed result is not an unconnected decorative animation.
4. Multi-action tasks show an explicit remaining count and an explicit next step. Completed actions are not silently repeated or undone.
5. Mistakes (waste, spill, unevenness, over/under amount, too-deep tamp) are represented and scored rather than hidden.
6. Mobile controls remain visible and operable; instructions never cover navigation or the primary action.
7. Results show step accuracy separately from plating, a deterministic total, per-step review, and a recommendation grounded in the lowest measured score.
8. Progress survives page reload. Each recipe's data is isolated. Resetting one dish does not erase another dish's progress.
9. The camera capture happens only when the completed plate is visible and downloads a useful image.
10. Technical notes, ZIP and UI call this a prototype until every applicable criterion above is implemented and verified.

## Prototype limitations to retain honestly

The current project is a playable prototype, not a full simulation of these criteria. Several actions use the shared animated stop-timing lane rather than fully modeled hand, utensil and ingredient physics. Toast mustard allocation/sweep, pan interaction, egg impact/spill, continuous stirring, enforced 30-second heat/rest cycles, two separately measured butter strokes, topping spill, and automatic doneness transitions remain incomplete or simplified. Fruit geometry is procedural and ingredient mass is only approximated by geometry count; final arrangement is a small set of presets. Coffee grounds are not yet guaranteed to be four fixed quarters; a failed tamp does not consistently puncture and force a restart; brew flow and 200 ml are estimated rather than continuously controlled; filter dripping/removal is not a complete timed action; cup fill uses an abstract value rather than purely visual judgement. These are implementation tasks for a future pass, not completed claims.
