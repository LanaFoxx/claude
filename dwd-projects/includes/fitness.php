<?php
/**
 * Dream Desk · Fitness: Michael's plan from January 1 (meals, workouts, groceries), the phase he's in
 * (cutting or building), grocery checks and the workouts he ticked off.
 */
defined( 'ABSPATH' ) || exit;

/** The plan itself: meals (cut / build), three workouts, the weekly grocery list and the rules. */
function dwdfit_plan() {
	return array(
		'start'   => '2027-01-01',
		'first'   => '2027-01-04', // Mon/Wed/Fri schedule runs from here
		'intro'   => '2027-01-17', // first two weeks: two sets each
		'summary' => 'Lift three days a week, eat about 150 g of protein a day, and use the cutting portions until your waist is where you want it. Then keep the same meals and add food to support muscle growth.',
		'meals'   => array(
			array( 'id' => 'b', 'name' => 'Breakfast', 'cut' => '2 eggs, ½ cup liquid egg whites and 1 oz cheddar, scrambled, with ½ cup dry oats, cooked. About 37 g protein.', 'build' => 'Same breakfast, plus another ¼ cup dry oats.', 'add' => '+ ¼ cup dry oats' ),
			array( 'id' => 'l', 'name' => 'Lunch', 'cut' => '1 whole-wheat tortilla, 1 cup black beans, 1 oz cheese, salsa and ½ cup plain Greek yogurt. On chicken lunch days, add the extra breast with rice. About 38 g protein.', 'build' => 'Same lunch.', 'add' => '' ),
			array( 'id' => 'd', 'name' => 'Dinner', 'cut' => 'Tonight’s dinner from the calendar: about 6 oz raw fish, 8 oz raw beef or one chicken breast, 1 cup cooked rice and 1–2 cups vegetables. About 42 g protein.', 'build' => 'Same dinner, with 1½ cups cooked rice.', 'add' => '1½ cups rice instead of 1' ),
			array( 'id' => 's', 'name' => 'Snack', 'cut' => '1 cup plain Greek yogurt, ½ cup cottage cheese and berries. About 34 g protein. Add ½ cup shelled edamame (+9 g) if dinner ran small.', 'build' => 'Same snack.', 'add' => '' ),
		),
		// The 2027 diet plan PDF and its January orders, shown on Fitness > Diet.
		'doc'    => DWDP_URL . 'assets/diet-plan-2027.pdf',
		'orders' => array(
			array( 'name' => 'BN Acres beef', 'price' => '~$34.40', 'tel' => '336-238-3939', 'where' => '1043 Turner Rd, Lexington · ask for Maxine or Jeff', 'what' => '2 lb ground sirloin ($7.40/lb) and about 2 lb stir-fry strips ($9.80/lb) in small packs. Eight 8 oz portions for taco bowls and hibachi. Pickup by appointment.', 'when' => 'Call by Dec 14 · pick up Dec 28–31' ),
			array( 'name' => 'Alaska Gold Standard Variety Pack', 'price' => '$175.00', 'tel' => '844-833-0120', 'where' => 'Free standard shipping to NC · 2–10 days', 'what' => '12 fish dinners: six coho, two halibut, two black cod and two rotating whitefish. Pick a delivery day you’re home. The $148.75 subscription saves $26.25 a box if you like the mix.', 'when' => 'Order by Dec 14', 'url' => 'https://www.alaskagold.com/' ),
			array( 'name' => 'Joyce Farms Poulet Rouge chicken (optional)', 'price' => '$89.99', 'tel' => '336-766-9900', 'where' => 'Local pickup · 4787 Kinnamon Rd, Winston-Salem · allow two days', 'what' => 'Eight packs of two boneless, skinless heritage breasts (4–6 oz each). Confirm the G.A.P. Step 4 label and ask about transport and processing.', 'when' => 'Order by Dec 16 · pick up Dec 28–31', 'url' => 'https://www.joyce-farms.com/' ),
		),
		'backups' => array(
			array( 'Granite Ridge Farms', '336-409-8910', '1210 Farmington Rd, Mocksville · grass-fed and grass-finished. Ask if a third party audits animal care.' ),
			array( 'D&M Farms on Calahaln', '336-978-6110', '1039 Calahaln Rd, Mocksville · ask Jessica. 80/20 ground $10/lb, sirloin steak $16/lb.' ),
			array( 'Whole Foods Market', '336-722-9233', '41 Miller St, Winston-Salem · Baldwin Family Farms beef with the Animal Welfare Approved seal.' ),
		),
		'packs' => array(
			array( 'Fish', 'One portion per dinner. If the whitefish is one large rockfish pack, cook it Jan 17 and freeze the second serving for Jan 31.' ),
			array( 'Beef', '8 oz raw per meal. Cook a 1 lb pack at once, split it, and freeze the cooked second half for the same night next week.' ),
			array( 'Chicken', 'Cook one pack Jan 1 and chill half for Jan 3. Jan 4–24, cook both breasts each chicken night and save one for lunch. Jan 27, cook both and freeze one for Jan 30.' ),
			array( 'No chicken?', 'On chicken nights, scramble 2 eggs with 1 cup shelled edamame, rice and vegetables. Make bean burritos for the six lunches.' ),
		),
		// Dinner calendar from the 2027 diet plan: Jan 1–3 are fixed, then a 28-day cycle from Mon, Jan 4 that repeats every four weeks.
		'dinner_start' => '2027-01-04',
		'dinner_fixed' => array( '2027-01-01' => 'lemon_chicken', '2027-01-02' => 'burrito', '2027-01-03' => 'fried_rice' ),
		'dinner_rot' => array( 'blackened_coho', 'taco_bowl', 'garlic_chicken', 'lemon_halibut', 'hibachi_beef', 'fajita_bowl', 'baked_coho', 'blackened_coho', 'taco_bowl', 'garlic_chicken', 'ginger_cod', 'hibachi_beef', 'fajita_bowl', 'whitefish', 'blackened_coho', 'taco_bowl', 'garlic_chicken', 'lemon_halibut', 'hibachi_beef', 'fajita_bowl', 'baked_coho', 'blackened_coho', 'taco_bowl', 'garlic_chicken', 'ginger_cod', 'hibachi_beef', 'fajita_bowl', 'whitefish' ),
		'dinner_list' => array(
			'lemon_chicken' => array( 'name' => 'Lemon chicken, rice and broccoli', 'short' => 'Lemon-garlic seared chicken breasts, rice, broccoli', 'min' => '25', 'mac' => '~560 cal · 50 g protein', 'ing' => array( '1 pack Poulet Rouge breasts (2 breasts, 4–6 oz each)', '1 lemon (zest and juice)', '1 clove garlic, minced', '1 tsp olive oil', '1 cup cooked rice', '1–2 cups broccoli', 'Salt and pepper' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Pat both breasts dry and season with salt, pepper and lemon zest.', 'Heat the oil in a skillet over medium-high. Cook 5–6 minutes per side until 165°F inside.', 'Add the garlic and lemon juice for the last minute and spoon it over.', 'Steam or roast the broccoli.', 'Eat one breast now. Chill the other in a shallow container for Jan 3 fried rice.' ), 'url' => '' ),
			'burrito' => array( 'name' => 'Bean & egg burrito', 'short' => 'Scrambled eggs and black beans in a whole-wheat tortilla', 'min' => '15', 'mac' => '~600 cal · 36 g protein', 'ing' => array( '2 eggs', '½ cup liquid egg whites', '¾ cup black beans or lard-free refried beans', '1 oz cheddar', '1 large whole-wheat tortilla', 'Salsa', '½ cup peppers and onions' ), 'steps' => array( 'Warm the beans in a small pot or the microwave.', 'Soften the peppers and onions in a nonstick pan with a few drops of oil.', 'Add the eggs and egg whites and scramble until just set.', 'Warm the tortilla, layer beans, eggs and cheese, and roll it up.', 'Serve with salsa on the side.' ), 'url' => '' ),
			'fried_rice' => array( 'name' => 'Chicken fried rice', 'short' => 'Leftover lemon chicken, egg, veggies and cold rice', 'min' => '15', 'mac' => '~600 cal · 50 g protein', 'ing' => array( '1 cooked breast from Jan 1, diced', '1 egg', '1 cup cold cooked rice', '1 cup stir-fry vegetables (peppers, onion, edamame)', '1 tsp olive oil', '1 tbsp soy sauce', '1 clove garlic, ½ tsp ginger' ), 'steps' => array( 'Heat the oil in a large skillet over high.', 'Stir-fry the vegetables, garlic and ginger 3–4 minutes.', 'Push to the side, scramble the egg, then add the rice and press it flat to crisp 2 minutes.', 'Add the chicken and soy sauce and toss until steaming hot (165°F).' ), 'url' => '' ),
			'blackened_coho' => array( 'name' => 'Blackened coho', 'short' => 'Cajun-crusted coho, rice, asparagus', 'min' => '20', 'mac' => '~520 cal · 42 g protein', 'ing' => array( '1 coho portion (about 6 oz raw), thawed in the fridge out of its pouch', '2 tsp sugar-free blackening spice', '1 tsp olive oil', '1 cup cooked rice', '1–2 cups asparagus or broccoli', 'Lemon wedge' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Roast the asparagus at 425°F for 10–12 minutes.', 'Pat the fish dry and press the spice onto the flesh side.', 'Heat the oil in a skillet over medium-high. Cook spice side down 3–4 minutes until dark.', 'Flip and cook 2–4 minutes more, to 145°F.', 'Plate with rice and vegetables and squeeze lemon over the top.' ), 'url' => 'https://downshiftology.com/recipes/blackened-salmon/' ),
			'baked_coho' => array( 'name' => 'Baked coho', 'short' => 'Lemon-garlic baked coho, rice, broccoli', 'min' => '20', 'mac' => '~510 cal · 42 g protein', 'ing' => array( '1 coho portion (about 6 oz raw), thawed', '1 tsp olive oil', '1 clove garlic, minced', '½ lemon, sliced', '1 cup cooked rice', '1–2 cups broccoli', 'Salt and pepper' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Heat the oven to 400°F.', 'Set the fish on a lined sheet pan with the broccoli. Rub with oil, garlic, salt and pepper and top with lemon slices.', 'Bake 12–15 minutes, until the fish flakes at 145°F.', 'Serve with the rice.' ), 'url' => '' ),
			'lemon_halibut' => array( 'name' => 'Lemon halibut', 'short' => 'Pan-seared halibut with lemon, rice, green veg', 'min' => '20', 'mac' => '~480 cal · 40 g protein', 'ing' => array( '1 halibut portion, thawed', '1 tsp olive oil', '½ lemon', '1 clove garlic', '1 cup cooked rice', '1–2 cups asparagus or broccoli', 'Salt and pepper' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Pat the halibut very dry and season with salt and pepper.', 'Sear in the oil over medium-high 4 minutes, flip and cook 3–4 more to 145°F.', 'Add garlic and lemon juice to the pan for the last 30 seconds and spoon over.', 'Serve with rice and vegetables.' ), 'url' => '' ),
			'ginger_cod' => array( 'name' => 'Ginger black cod', 'short' => 'Soy-ginger glazed black cod, rice, edamame', 'min' => '20', 'mac' => '~620 cal · 38 g protein', 'ing' => array( '1 black cod portion, thawed', '1 tbsp soy sauce', '1 tsp grated ginger', '1 clove garlic', '1 cup cooked rice', '1 cup broccoli plus ½ cup shelled edamame' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Stir the soy, ginger and garlic together and brush over the fish. Rest 10 minutes.', 'Bake at 400°F for 10–12 minutes, to 145°F. Black cod is rich and forgiving.', 'Steam the broccoli and edamame.', 'Serve over the rice with any pan juices.' ), 'url' => '' ),
			'whitefish' => array( 'name' => 'Roasted whitefish', 'short' => 'Simple roasted rockfish or whitefish, rice, veg', 'min' => '20', 'mac' => '~450 cal · 38 g protein', 'ing' => array( '1 whitefish serving (if it’s one large rockfish pack, cook it all Jan 17 and freeze half for Jan 31)', '1 tsp olive oil', 'Lemon, garlic, paprika', '1 cup cooked rice', '1–2 cups vegetables' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Heat the oven to 425°F.', 'Rub the fish with oil, garlic, paprika, salt and pepper and lay it on a lined pan with the vegetables.', 'Roast 10–12 minutes, to 145°F.', 'Finish with lemon. Serve with rice.' ), 'url' => '' ),
			'taco_bowl' => array( 'name' => 'Beef taco bowl', 'short' => 'Seasoned ground sirloin, rice, beans, peppers, salsa', 'min' => '20', 'mac' => '~720 cal · 52 g protein', 'ing' => array( '8 oz raw ground sirloin (half a 1 lb pack)', '1 tbsp taco seasoning or cumin, chili powder, garlic', '1 cup cooked rice', '½ cup black beans', '1 cup peppers and onions', 'Salsa, ½ cup plain Greek yogurt as sour cream' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Brown the whole 1 lb pack in a skillet, breaking it up, to 160°F. Drain.', 'Add the seasoning and a splash of water and simmer 2 minutes.', 'Sauté the peppers and onions.', 'Bowl it: rice, beans, half the beef, veg, salsa and yogurt.', 'Cool the other half and freeze it for next week’s taco bowl.' ), 'url' => '' ),
			'hibachi_beef' => array( 'name' => 'Hibachi beef', 'short' => 'Garlic-soy stir-fry beef strips, veggies, rice', 'min' => '25', 'mac' => '~700 cal · 54 g protein', 'ing' => array( '8 oz raw beef stir-fry strips (half a 1 lb pack)', '1 cup zucchini, mushrooms and onion', '1 tsp olive oil', '1 tbsp soy sauce', '1 clove garlic', '1 cup cooked rice', 'Yum yum sauce: 2 tbsp Greek yogurt, 1 tsp sriracha, pinch of garlic powder' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Mix the yum yum sauce and chill it.', 'Sear the vegetables in half the oil over high 5 minutes. Move to a plate.', 'Sear the whole 1 lb of beef in the rest of the oil 2–3 minutes. Add garlic and soy.', 'Return the vegetables and toss 1 minute.', 'Serve half over rice with the sauce on the side. Cool and freeze the other half for next week.' ), 'url' => 'https://tastesbetterfromscratch.com/hibachi-chicken' ),
			'garlic_chicken' => array( 'name' => 'Garlic chicken', 'short' => 'Garlic-herb chicken breast, rice, broccoli', 'min' => '25', 'mac' => '~520 cal · 45 g protein', 'ing' => array( '2 Poulet Rouge breasts (cook both, save one for lunch)', '2 cloves garlic, minced', '1 tsp olive oil', 'Italian herbs, salt, pepper', '1 cup cooked rice', '1–2 cups broccoli' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Season both breasts with herbs, salt and pepper.', 'Sear in the oil over medium-high 5–6 minutes per side to 165°F.', 'Add the garlic in the last minute.', 'Eat one with rice and broccoli. Chill the other for tomorrow’s lunch (on Jan 27, freeze it for Jan 30).' ), 'url' => '' ),
			'fajita_bowl' => array( 'name' => 'Chicken fajita bowl', 'short' => 'Fajita-spiced chicken, peppers, onions, rice, beans', 'min' => '25', 'mac' => '~620 cal · 50 g protein', 'ing' => array( '2 Poulet Rouge breasts (cook both, save one for lunch)', '1 tbsp fajita seasoning (chili, cumin, garlic, paprika)', '1½ cups sliced peppers and onions', '1 tsp olive oil', '1 cup cooked rice', '½ cup black beans', 'Salsa, lime' ), 'steps' => array( 'Start 1 cup rice, or reheat 1 cup from the Sunday/Wednesday batch.', 'Slice the breasts into strips and toss with the seasoning.', 'Sear the peppers and onions in half the oil over high 5 minutes. Move to a plate.', 'Cook the chicken in the rest of the oil 5–7 minutes to 165°F.', 'Bowl it with rice, beans, veg and salsa. Chill the second portion for lunch.' ), 'url' => '' ),
		),
		'dinners' => 'January: 12 fish, 8 beef and 10 chicken dinners plus one burrito. Every plate gets 1 cup cooked rice and 1–2 cups vegetables, sauce on the side. Reorder fish on Jan 21 when 4–5 portions remain.',
		'cutnote' => 'About 2,000–2,200 calories and 150 g protein a day. Count any extra oil or hibachi sauce. Waist shrinking? Keep the portions. No change in waist or 7-day average weight after three consistent weeks? Take out 100–150 calories a day: extra oil, sauce, or a smaller rice portion first.',
		'buildnote' => 'The oats and extra rice add about 250 calories a day. If your weight is steady and your lifts keep improving, stay there. No need to force a bulk.',
		// Planet Fitness machines (Smith machine and selectorized machines; no cables). Third item: a setup tip.
		'workouts' => array(
			array( 'day' => 1, 'dow' => 'Monday', 'name' => 'Upper + Glutes', 'ex' => array(
				array( 'Smith machine hip thrust', '3×8–12', 'Back on a bench, pad on the bar across your hips.', 'Glute machine' ),
				array( 'Chest press machine', '3×8–12', 'Handles at mid-chest height.' ),
				array( 'Lat pulldown machine', '3×8–12', 'Pull the bar to your upper chest, elbows down.' ),
				array( 'Lateral raise machine', '3×12–15', 'Pads on the outside of your elbows. Raise to shoulder height, leading with your elbows.', 'Dumbbell lateral raise' ),
				array( 'Biceps curl machine', '3×10–15', 'Elbows lined up with the machine’s pivot.' ),
				array( 'Triceps press machine', '3×10–15', 'Seated dip machine: elbows close to your sides, press down until your arms are straight.' ),
			) ),
			array( 'day' => 3, 'dow' => 'Wednesday', 'name' => 'Legs + Back', 'ex' => array(
				array( 'Smith machine Romanian deadlift', '3×8–10', 'Soft knees, push your hips back until you feel your hamstrings.' ),
				array( 'Smith machine split squat', '2×8–12 per leg', 'Long stance, front heel planted.' ),
				array( 'Seated row machine', '3×8–12', 'Chest on the pad, squeeze your shoulder blades.' ),
				array( 'Shoulder press machine', '2×8–12', 'Handles start around chin height.' ),
				array( 'Biceps curl machine', '2×10–15', 'Elbows lined up with the machine’s pivot.' ),
				array( 'Triceps extension machine', '2×10–15', 'Elbows on the pad, straighten your arms all the way.' ),
				array( 'Ab crunch machine', '2×10–15', 'Curl your ribs toward your hips, don’t pull with your arms.' ),
			) ),
			array( 'day' => 5, 'dow' => 'Friday', 'name' => 'Legs + Arms', 'ex' => array(
				array( 'Leg press', '3×10–15', 'Feet high and wide on the platform for more glutes.' ),
				array( 'Hip abductor machine', '2×12–20', 'Lean forward slightly for more glute.' ),
				array( 'Smith machine incline press', '3×8–12', 'Incline bench under the Smith bar.', 'Incline press machine' ),
				array( 'Lat pulldown machine (close grip)', '2×8–12', 'Use the V-handle if there is one.' ),
				array( 'Lateral raise machine', '2×12–15', 'Pads on the outside of your elbows. Raise to shoulder height, leading with your elbows.', 'Dumbbell lateral raise' ),
				array( 'Biceps curl machine', '3×10–15', 'Elbows lined up with the machine’s pivot.' ),
				array( 'Triceps press machine', '3×10–15', 'Seated dip machine: elbows close to your sides, press down until your arms are straight.' ),
				array( 'Captain’s chair knee raise', '2×10–15', 'Slow on the way down.', 'Ab crunch machine' ),
			) ),
		),
		'rules'   => array(
			'Fri, Jan 1: do Upper + Glutes (the Monday workout). The normal schedule starts Mon, Jan 4.',
			'First two weeks: two sets per exercise, ending each set with about three clean reps left.',
			'After that, use the sets listed and end each set with 1–2 good reps left. Hit the top of the rep range on every set? Add a little weight.',
			'Most non-lifting days: a 25–30 minute walk.',
		),
		'groceries' => array(
			array( 'Protein and dairy', array( '14 eggs', '28 fl oz liquid egg whites', '12–14 oz cheddar (or a cheese you like)', 'About 3 large 32 oz tubs plain Greek yogurt', '32 oz cottage cheese' ) ),
			array( 'Beans and grains', array( '6–7 cups cooked black beans or lard-free refried beans', '5–7 large whole-wheat tortillas', '3 cups dry rice', '3½ cups dry oats' ) ),
			array( 'Produce', array( '7–10 cups broccoli and asparagus', '7–11 cups peppers, onions and other stir-fry vegetables', '2 cups shelled edamame', 'Berries', '7 pieces of fruit', 'Lemons, garlic, ginger' ) ),
			array( 'Pantry', array( 'Olive oil', 'Salsa', 'Soy sauce', 'Sugar-free blackening spice' ) ),
		),
		// Can't do lunch (or breakfast)? Each swap lands near the same protein. Calories are approximate; check your labels.
		'shakes'  => array(
			array( 'Lean shake (cutting)', '2 scoops whey blended with 1 cup skim milk and ice. An apple on the side.', '~56 g protein · ~425 cal' ),
			array( 'Shaker bottle on the go', '2 scoops whey with water in a shaker bottle. A banana and 1 oz almonds on the side.', '~54 g protein · ~510 cal' ),
			array( 'Blender shake', '1½ scoops whey, 1 cup skim milk, ½ cup Greek yogurt, 1 banana, 1 tbsp peanut butter.', '~55 g protein · ~550 cal' ),
			array( 'Oat shake (building)', '1½ scoops whey, 1 cup skim milk, ½ cup dry oats, 1 tbsp peanut butter, ice.', '~53 g protein · ~515 cal' ),
		),
		// Simple, well-seasoned meals that fit the plan: chicken breast or salmon, rice, veggies; eggs for breakfast.
		// [ name, what makes it good, minutes, recipe URL, plan tip, estimated calories and protein at plan portions ]
		'ideas'   => array(
			array( 'Salmon dinners', array(
				array( 'Blackened salmon', 'Smoky Cajun-style spice crust, pan-seared', '15', 'https://downshiftology.com/recipes/blackened-salmon/', 'Your plan’s main dinner. Serve with asparagus and 1 cup rice.', '~680 cal · 51 g protein' ),
				array( 'Honey garlic salmon', 'Five ingredients: soy, honey, garlic, vinegar', '15', 'https://www.recipetineats.com/honey-garlic-salmon/', 'Go light on the honey glaze while cutting.', '~750 cal · 52 g protein' ),
				array( 'One-pan salmon and asparagus', 'Lemon-garlic herb butter, all on one sheet pan', '25', 'https://natashaskitchen.com/one-pan-salmon-and-asparagus/', 'Use about 1 tsp of the butter per fillet while cutting.', '~675 cal · 51 g protein' ),
				array( 'Teriyaki salmon bowl', 'Sweet-savory glaze over rice with cucumber and greens', '25', 'https://theforkedspoon.com/teriyaki-salmon-bowl-recipe/', 'Skip the avocado and mayo while cutting; 1 cup rice.', '~700 cal · 51 g protein' ),
			) ),
			array( 'Chicken dinners', array(
				array( 'Hibachi chicken and veggies', 'Garlic-butter soy sear with zucchini, mushrooms and onion', '35', 'https://tastesbetterfromscratch.com/hibachi-chicken', 'Your plan’s other dinner. Make yum yum sauce with Greek yogurt instead of mayo.', '~620 cal · 59 g protein' ),
				array( 'Easy lemon pepper chicken', 'Crisp lemon-pepper crust, pan-seared', '20', 'https://www.budgetbytes.com/easy-lemon-pepper-chicken', 'Great with rice and broccoli.', '~610 cal · 59 g protein' ),
				array( 'Cajun chicken', 'Bold Cajun rub, seared then butter-basted', '30', 'https://www.jessicagavin.com/cajun-chicken/', 'Count the basting butter, or skip it while cutting.', '~590 cal · 59 g protein' ),
				array( 'Sheet pan chicken fajitas', 'Chili-cumin chicken with peppers and onions', '30', 'https://www.wellplated.com/sheet-pan-chicken-fajitas', 'Serve over rice as a bowl instead of tortillas.', '~585 cal · 59 g protein' ),
				array( 'Greek chicken rice bowls', 'Lemon, garlic and oregano chicken; made for meal prep', '40', 'https://www.skinnytaste.com/greek-chicken-meal-prep-rice-bowls', 'Use Greek yogurt tzatziki; easy to batch for 4 lunches.', '~670 cal · 66 g protein' ),
				array( 'Chicken fried rice', 'One pan with egg, veggies and soy', '30', 'https://www.wellplated.com/chicken-fried-rice/', 'Good use of leftover rice; keep oil to about 1 tsp per serving.', '~650 cal · 64 g protein' ),
			) ),
			array( 'Egg breakfasts', array(
				array( 'Veggie omelet', 'Spinach, peppers, mushrooms and onion', '10', 'https://feelgoodfoodie.net/recipe/veggie-omelet', 'Use your 3 eggs + ¾ cup egg whites and the 1 oz cheddar.', '~500 cal · 47 g protein' ),
				array( 'Egg muffins', 'Make 12 on Sunday, reheat all week', '30', 'https://www.loveandlemons.com/egg-muffins/', 'Add egg whites to the mix to hit your protein.', '3 muffins: ~230 cal · 16 g protein' ),
			) ),
		),
		'shakenote' => 'Protein powder only. Use these when you can’t make the burrito. While cutting, pick the lean shake or the shaker bottle; while building, the blender or oat shake. Numbers assume about 24 g protein and 120 calories per scoop, so check your tub.',
		// Progress checkpoints (Michael's plan for Dec 2027: smaller waist, bigger arms and glutes).
		'goal'    => 'By December 2027: a noticeably smaller waist, and bigger arms and glutes.',
		'checks'  => array(
			array( 'id' => 'base', 'date' => '2027-01-01', 'title' => 'Day one: weigh in, measure your waist, take photos', 'detail' => 'Front, side and back photos in the same spot and light. This is what everything gets compared to.' ),
			array( 'id' => 'm1', 'date' => '2027-02-01', 'title' => 'One-month check-in + photos', 'detail' => 'Getting most of your three workouts in? Is your waist starting to trend down? If neither your waist nor your average weight has moved after three consistent weeks, trim 100–150 calories a day.' ),
			array( 'id' => 'apr', 'date' => '2027-04-01', 'title' => '3-month check-in on your routine + photos', 'detail' => 'How are your workouts, meditation and diet holding up? Compare photos and waist to January. Keep lifting while you cut. Happy with your waist? Switch to Building (add the oats and extra rice) and see where your weight settles. You don’t have to wait until April if you’re happy sooner.' ),
			array( 'id' => 'mid', 'date' => '2027-07-01', 'title' => '6-month check-in on your routine + photos', 'detail' => 'Halfway through the year of showing up for yourself. Are your lifts going up? Hip thrusts, curls and triceps should be stronger than in January while your waist stays roughly where you want it.' ),
			array( 'id' => 'oct', 'date' => '2027-10-01', 'title' => '9-month check-in on your routine + photos', 'detail' => 'Workouts, meditation and diet: what is working, what slipped, and what to tighten up for the last three months. Compare photos to January and July.' ),
			array( 'id' => 'dec', 'date' => '2027-12-01', 'title' => 'December 2027 + photos: compare to day one', 'detail' => 'Waist, photos and your strength numbers against January.' ),
			array( 'id' => 'y1', 'date' => '2028-01-01', 'title' => 'One year of showing up for yourself: the 12-month check-in', 'detail' => 'You were curious what would happen if you consistently showed up for yourself for an entire year. Look at the photos, the numbers and the habits side by side with day one, and write down what changed.' ),
		),
		'photos'  => 'Take photos on the 1st of every month. They show changes the scale won’t.',
		'mindset' => 'Three days you can keep doing beats a perfect plan. A two-workout week doesn’t reset anything, and there’s no need to add a fourth day just to make it feel more serious.',
		'prep'    => 'Sunday and Wednesday: batch rice and chop vegetables. Chill leftovers in shallow containers within 2 hours and use in 3–4 days or freeze. Take fish out of its vacuum pouch before thawing in the fridge. Cook fish to 145°F, ground beef to 160°F, chicken and reheated leftovers to 165°F.',
	);
}


/** The workout on a date: the start day is the Monday workout, then Mon/Wed/Fri from 'first'. Null on other days. */
function dwdfit_workout_on( $d ) {
	$P = dwdfit_plan();
	if ( $d < $P['start'] ) {
		return null;
	}
	if ( $d === $P['start'] ) {
		return $P['workouts'][0];
	}
	if ( $d < ( $P['first'] ?? gmdate( 'Y-m-d', strtotime( $P['start'] . ' +3 days' ) ) ) ) {
		return null;
	}
	$wd = (int) gmdate( 'w', strtotime( $d . ' 12:00:00' ) );
	foreach ( $P['workouts'] as $w ) {
		if ( $w['day'] === $wd ) {
			return $w;
		}
	}
	return null;
}

/** The to-do id for a workout date: fit20270104. */
function dwdfit_tid( $d ) {
	return 'fit' . str_replace( '-', '', $d );
}

/**
 * Keep the next three weeks of workouts on the personal to-do list (once per day). A workout to-do Michael
 * deleted is never put back.
 */
function dwdfit_sync_todos( $force = false ) {
	if ( ! function_exists( 'dwdpe_clean' ) ) {
		return;
	}
	$today = wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) );
	if ( ! $force && get_option( 'dwdfit_gen14' ) === $today ) {
		return;
	}
	update_option( 'dwdfit_gen14', $today, false );
	$P    = dwdfit_plan();
	$made = (array) get_option( 'dwdfit_made', array() );
	$all  = get_option( 'dwdpe_data', array() );
	if ( ! is_array( $all ) ) {
		return;
	}
	$all['todos'] = (array) ( $all['todos'] ?? array() );
	$ids          = array_column( $all['todos'], 'id' );
	$from         = $today;
	$changed      = false;
	// Workouts and check-ins for the next six weeks (future ones aren't counted in the to-do badge).
	foreach ( $all['todos'] as $i => $tt ) {
		if ( preg_match( '/^fit(\d{4})(\d{2})(\d{2})$/', (string) ( $tt['id'] ?? '' ), $m ) && empty( $tt['done'] ) && $m[1] . '-' . $m[2] . '-' . $m[3] > gmdate( 'Y-m-d', strtotime( $today . ' +42 days' ) ) ) {
			unset( $all['todos'][ $i ] );
			$made    = array_values( array_diff( $made, array( $tt['id'] ) ) );
			$changed = true;
		}
	}
	$all['todos'] = array_values( $all['todos'] );
	$ids          = array_column( $all['todos'], 'id' );
	for ( $i = 0; $i < 43; $i++ ) {
		$d = gmdate( 'Y-m-d', strtotime( $from . ' +' . $i . ' days' ) );
		$w = dwdfit_workout_on( $d );
		if ( ! $w ) {
			continue;
		}
		$id = dwdfit_tid( $d );
		$nm = 'Workout: ' . $w['name'] . ( $d === $P['start'] ? ' (day one!)' : '' );
		if ( in_array( $id, $ids, true ) ) { // already on the list: keep its name current
			foreach ( $all['todos'] as $j => $tt ) {
				if ( ( $tt['id'] ?? '' ) === $id && empty( $tt['done'] ) && ( $tt['text'] ?? '' ) !== $nm ) {
					$all['todos'][ $j ]['text'] = $nm;
					$changed                    = true;
				}
			}
			continue;
		}
		if ( in_array( $id, $made, true ) ) {
			continue;
		}
		$names          = array_map( function ( $e ) { return $e[0]; }, array_slice( $w['ex'], 0, 3 ) );
		$all['todos'][] = dwdpe_clean( 'todos', array(
			'id'     => $id,
			'text'   => 'Workout: ' . $w['name'] . ( $d === $P['start'] ? ' (day one!)' : '' ),
			'note'   => implode( ', ', $names ) . '…',
			'due'    => $d,
			'done'   => false,
			'tag'    => 'health',
			'source' => 'Fitness',
			'dirty'  => false,
		) );
		$made[]  = $id;
		$changed = true;
	}
	// Weekly reminders: [ id prefix, ISO weekday (1 = Mon), title, note, tag, last date ('' = forever), optional anchor date = every 2 weeks from it ]. Each lands a few days ahead.
	$weekly = array(
		array( 'qtw', 1, 'Show up for yourself this week', '“I’m curious to see what happens when I consistently show up for myself for an entire year.”', 'health', '2027-12-31' ),
		array( 'mwr', 7, 'Fill out your meditation review', 'Every other Sunday, on the Mindfulness page: a few words on where you are with the last two weeks of sessions, how they went, and anything you want to share.', 'health', '', '2027-01-03' ), // every 2 weeks, counted from Sun Jan 3, 2027
		array( 'flw', 3, 'Check the weather and schedule flight training', 'Look at the forecast for the coming days and book your next flight lesson.', 'important', '' ),
		array( 'jck', 5, 'Journal Check-In', 'Friday morning: journal, plus your Radical Acceptance check-in (reading progress and what you’ve learned).', 'health', '' ),
		array( 'dpk', 7, 'Take the dogs to the dog park', 'Once a week, any day this week. Due Sunday.', 'home', '' ), // lands Monday, due Sunday: a full week before it's overdue
	);
	foreach ( $weekly as $wk ) {
		for ( $i = 0; $i < 7; $i++ ) {
			$d = gmdate( 'Y-m-d', strtotime( $today . ' +' . $i . ' days' ) );
			if ( (string) $wk[1] !== gmdate( 'N', strtotime( $d ) ) || ( $wk[5] && $d > $wk[5] ) || ( ! empty( $wk[6] ) && 0 !== ( (int) round( ( strtotime( $d ) - strtotime( $wk[6] ) ) / WEEK_IN_SECONDS ) ) % 2 ) ) {
				continue;
			}
			$id = $wk[0] . str_replace( '-', '', $d );
			if ( in_array( $id, $made, true ) || in_array( $id, $ids, true ) ) {
				continue;
			}
			$all['todos'][] = dwdpe_clean( 'todos', array( 'id' => $id, 'text' => $wk[2], 'note' => $wk[3], 'due' => $d, 'done' => false, 'tag' => $wk[4], 'dirty' => false ) );
			$made[]         = $id;
			$changed        = true;
		}
	}
	// Monthly reminders: [ id prefix, day of month, title, note, tag ]. The next one is always on the list, forever.
	$monthly = array(
		array( 'mfp', 15, 'Give Murphy his flea and tick pill', 'Monthly, on the 15th (last given Dec 15, 2026).', 'home' ),
	);
	foreach ( $monthly as $mo ) {
		for ( $i = 0; $i < 32; $i++ ) {
			$d = gmdate( 'Y-m-d', strtotime( $today . ' +' . $i . ' days' ) );
			if ( (int) gmdate( 'j', strtotime( $d ) ) !== (int) $mo[1] || $d <= '2026-12-15' ) {
				continue;
			}
			$id = $mo[0] . str_replace( '-', '', $d );
			if ( in_array( $id, $made, true ) || in_array( $id, $ids, true ) ) {
				continue;
			}
			$all['todos'][] = dwdpe_clean( 'todos', array( 'id' => $id, 'text' => $mo[2], 'note' => $mo[3], 'due' => $d, 'done' => false, 'tag' => $mo[4], 'dirty' => false ) );
			$made[]         = $id;
			$changed        = true;
		}
	}
	foreach ( dwdfit_checks() as $c ) {
		$id = 'fitp' . $c['id'];
		if ( $c['date'] < $today || $c['date'] > gmdate( 'Y-m-d', strtotime( $today . ' +42 days' ) ) || in_array( $id, $made, true ) || in_array( $id, $ids, true ) ) {
			continue;
		}
		$all['todos'][] = dwdpe_clean( 'todos', array( 'id' => $id, 'text' => $c['title'], 'note' => $c['detail'], 'due' => $c['date'], 'done' => false, 'tag' => 'health', 'source' => 'Fitness', 'dirty' => false ) );
		$made[]         = $id;
		$changed        = true;
	}
	if ( $changed ) {
		update_option( 'dwdpe_data', $all, false );
		update_option( 'dwdfit_made', array_slice( $made, -300 ), false );
	}
}
add_action( 'init', function () {
	if ( current_user_can( 'manage_options' ) ) {
		dwdfit_sync_todos();
	}
}, 40 );

/** Ticked off on the to-do list or on the Fitness page: both stay in step. */
function dwdfit_set_done( $d, $on ) {
	$all = get_option( 'dwdpe_data', array() );
	$id  = dwdfit_tid( $d );
	foreach ( (array) ( $all['todos'] ?? array() ) as $i => $t ) {
		if ( ( $t['id'] ?? '' ) === $id ) {
			$all['todos'][ $i ]['done']    = (bool) $on;
			$all['todos'][ $i ]['done_at'] = $on ? current_time( 'mysql' ) : '';
			update_option( 'dwdpe_data', $all, false );
		}
	}
}

/** Workout dates that are done: ticked here, or the to-do ticked on the list. */
function dwdfit_done_map() {
	$s    = (array) get_option( 'dwdfit_state', array() );
	$done = (array) ( $s['done'] ?? array() );
	$all  = get_option( 'dwdpe_data', array() );
	foreach ( (array) ( $all['todos'] ?? array() ) as $t ) {
		if ( preg_match( '/^fit(\d{4})(\d{2})(\d{2})$/', (string) ( $t['id'] ?? '' ), $m ) ) {
			$k = $m[1] . '-' . $m[2] . '-' . $m[3];
			if ( ! empty( $t['done'] ) ) {
				$done[ $k ] = 1;
			} else {
				unset( $done[ $k ] );
			}
		}
	}
	return $done;
}


/** Progress items: the checkpoints plus a photo day on the 1st of each month through Dec 2027. */
function dwdfit_checks() {
	$P   = dwdfit_plan();
	$out = $P['checks'];
	$have = array_column( $out, 'date' );
	for ( $m = 2; $m <= 12; $m++ ) {
		$d = sprintf( '2027-%02d-01', $m );
		if ( in_array( $d, $have, true ) ) {
			continue; // that checkpoint already includes the photos
		}
		$out[] = array( 'id' => 'ph' . $m, 'date' => $d, 'title' => 'Monthly photos, weight and waist', 'detail' => 'Same spot, same light, same time of day.', 'photo' => 1 );
	}
	usort( $out, function ( $a, $b ) { return strcmp( $a['date'], $b['date'] ); } );
	return $out;
}
/** Checked off here, or the matching to-do ticked on the list. */
function dwdfit_chk_map() {
	$s   = (array) get_option( 'dwdfit_state', array() );
	$c   = (array) ( $s['chk'] ?? array() );
	$all = get_option( 'dwdpe_data', array() );
	foreach ( (array) ( $all['todos'] ?? array() ) as $t ) {
		if ( preg_match( '/^fitp([a-z0-9]+)$/', (string) ( $t['id'] ?? '' ), $m ) ) {
			if ( ! empty( $t['done'] ) ) {
				$c[ $m[1] ] = 1;
			} else {
				unset( $c[ $m[1] ] );
			}
		}
	}
	return $c;
}

function dwdfit_state() {
	$s = get_option( 'dwdfit_state', array() );
	$s = is_array( $s ) ? $s : array();
	return array(
		'phase' => ( $s['phase'] ?? 'cut' ) === 'build' ? 'build' : 'cut',
		'groc'  => (object) ( is_array( $s['groc'] ?? null ) ? $s['groc'] : array() ),
		'done'  => (object) dwdfit_done_map(),
		'log'   => (object) ( is_array( get_option( 'dwdfit_log' ) ) ? get_option( 'dwdfit_log' ) : array() ),
		'chk'   => (object) dwdfit_chk_map(),
		'checkin' => (object) ( is_array( $s['checkin'] ?? null ) ? $s['checkin'] : array() ),
		'body'  => (object) ( is_array( $s['body'] ?? null ) ? $s['body'] : array() ),
		'setup' => (object) ( is_array( $s['setup'] ?? null ) ? $s['setup'] : array() ),
		'recap' => (object) ( is_array( $s['recap'] ?? null ) ? $s['recap'] : array() ),
	);
}

add_action( 'rest_api_init', function () {
	$can  = function () { return current_user_can( 'manage_options' ); };
	$resp = function () { dwdfit_sync_todos(); return array( 'plan' => dwdfit_plan(), 'checks' => dwdfit_checks(), 'state' => dwdfit_state(), 'today' => wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) ) ); };
	register_rest_route( 'dwd/v1', '/crm/fitness', array(
		array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => $resp ),
		// One change at a time: phase, a grocery check, clear all grocery checks, or a workout done/undone.
		array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) use ( $resp ) {
			$s  = (array) get_option( 'dwdfit_state', array() );
			$s0 = $s; // write the state only if this request changed it (a log save must not overwrite a grocery tick)
			$p = (array) $r->get_json_params();
			if ( isset( $p['phase'] ) ) {
				$s['phase'] = 'build' === $p['phase'] ? 'build' : 'cut';
			}
			if ( isset( $p['groc'] ) ) {
				$k = substr( sanitize_key( (string) $p['groc'] ), 0, 40 );
				$g = (array) ( $s['groc'] ?? array() );
				if ( ! empty( $p['on'] ) ) {
					$g[ $k ] = 1;
				} else {
					unset( $g[ $k ] );
				}
				$s['groc'] = $g;
			}
			if ( ! empty( $p['grocClear'] ) ) {
				$s['groc'] = array();
			}
			if ( isset( $p['done'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $p['done'] ) ) {
				$d = (array) ( $s['done'] ?? array() );
				if ( ! empty( $p['on'] ) ) {
					$d[ $p['done'] ] = 1;
				} else {
					unset( $d[ $p['done'] ] );
				}
				ksort( $d );
				$s['done'] = array_slice( $d, -400, null, true );
				dwdfit_set_done( $p['done'], ! empty( $p['on'] ) );
			}
			// How the workout went, written when it's marked done: { 'YYYY-MM-DD': text }.
			if ( isset( $p['recap'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $p['recap'] ) ) {
				$rc = (array) ( $s['recap'] ?? array() );
				$tx = mb_substr( sanitize_textarea_field( (string) ( $p['t'] ?? '' ) ), 0, 3000 );
				if ( '' === trim( $tx ) ) {
					unset( $rc[ $p['recap'] ] );
				} else {
					$rc[ $p['recap'] ] = $tx;
				}
				ksort( $rc );
				$s['recap'] = array_slice( $rc, -400, null, true );
			}
			// A setup note per exercise (seat, pin, attachment) that stays with the machine.
			if ( isset( $p['setup'] ) ) {
				$sk = substr( preg_replace( '/[^a-z0-9-]/', '', strtolower( (string) $p['setup'] ) ), 0, 60 );
				$tx = mb_substr( sanitize_text_field( (string) ( $p['t'] ?? '' ) ), 0, 200 );
				$su = (array) ( $s['setup'] ?? array() );
				if ( '' !== $sk ) {
					if ( '' === $tx ) {
						unset( $su[ $sk ] );
					} else {
						$su[ $sk ] = $tx;
					}
				}
				$s['setup'] = $su;
			}
			// A check-in: weight, waist, notes and photo ids for one checkpoint. Saving it also logs a weigh-in
			// for that date and ticks the checkpoint (and its to-do).
			if ( isset( $p['checkin'] ) ) {
				$cid  = substr( sanitize_key( (string) $p['checkin'] ), 0, 20 );
				$date = preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) ( $p['date'] ?? '' ) ) ? $p['date'] : wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) );
				$wt   = '' === (string) ( $p['wt'] ?? '' ) ? '' : round( (float) $p['wt'], 1 );
				$ws   = '' === (string) ( $p['ws'] ?? '' ) ? '' : round( (float) $p['ws'], 2 );
				$ph   = array_values( array_filter( array_map( function ( $x ) { return preg_match( '/^[a-f0-9]{24}$/', (string) $x ) ? (string) $x : ''; }, (array) ( $p['photos'] ?? array() ) ) ) );
				$ci   = (array) ( $s['checkin'] ?? array() );
				$ci[ $cid ] = array( 'date' => $date, 'wt' => $wt, 'ws' => $ws, 'note' => mb_substr( sanitize_textarea_field( (string) ( $p['note'] ?? '' ) ), 0, 2000 ), 'photos' => array_slice( $ph, 0, 12 ) );
				$s['checkin'] = $ci;
				if ( '' !== $wt || '' !== $ws ) {
					$b          = (array) ( $s['body'] ?? array() );
					$b[ $date ] = array( $wt, $ws );
					ksort( $b );
					$s['body'] = $b;
				}
				$p['chk'] = $cid;
				$p['on']  = 1;
			}
			if ( isset( $p['chk'] ) ) {
				$k = substr( sanitize_key( (string) $p['chk'] ), 0, 20 );
				$c = (array) ( $s['chk'] ?? array() );
				if ( ! empty( $p['on'] ) ) {
					$c[ $k ] = 1;
				} else {
					unset( $c[ $k ] );
				}
				$s['chk'] = $c;
				$all      = get_option( 'dwdpe_data', array() );
				foreach ( (array) ( $all['todos'] ?? array() ) as $i => $tt ) {
					if ( ( $tt['id'] ?? '' ) === 'fitp' . $k ) {
						$all['todos'][ $i ]['done']    = ! empty( $p['on'] );
						$all['todos'][ $i ]['done_at'] = ! empty( $p['on'] ) ? current_time( 'mysql' ) : '';
						update_option( 'dwdpe_data', $all, false );
					}
				}
			}
			// A weigh-in: weight (lb) and waist (in) for a date. Both empty removes it.
			if ( isset( $p['body'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $p['body'] ) ) {
				$b  = (array) ( $s['body'] ?? array() );
				$wt = '' === (string) ( $p['wt'] ?? '' ) ? '' : round( (float) $p['wt'], 1 );
				$ws = '' === (string) ( $p['ws'] ?? '' ) ? '' : round( (float) $p['ws'], 2 );
				if ( '' === $wt && '' === $ws ) {
					unset( $b[ $p['body'] ] );
				} else {
					$b[ $p['body'] ] = array( $wt, $ws );
				}
				ksort( $b );
				$s['body'] = $b;
			}
			// One exercise on one day: the sets (weight × reps) and a note.
			if ( isset( $p['log'], $p['ex'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $p['log'] ) ) {
				$L   = (array) get_option( 'dwdfit_log', array() );
				$k   = substr( preg_replace( '/[^a-z0-9-]/', '', strtolower( (string) ( $p['k'] ?? '' ) ) ), 0, 60 ); // the browser's fitKey()
				if ( '' === $k ) {
					$k = substr( sanitize_title( (string) $p['ex'] ), 0, 60 );
				}
				$set = array();
				foreach ( array_slice( (array) ( $p['s'] ?? array() ), 0, 8 ) as $x ) {
					$x     = (array) $x;
					$set[] = array( '' === (string) ( $x[0] ?? '' ) ? '' : round( (float) $x[0], 1 ), '' === (string) ( $x[1] ?? '' ) ? '' : (int) $x[1] );
				}
				$note = mb_substr( sanitize_textarea_field( (string) ( $p['n'] ?? '' ) ), 0, 1000 );
				$has  = '' !== $note || count( array_filter( $set, function ( $x ) { return '' !== $x[0] || '' !== $x[1]; } ) );
				if ( $has ) {
					$L[ $p['log'] ][ $k ] = array( 's' => $set, 'n' => $note );
				} else {
					unset( $L[ $p['log'] ][ $k ] );
					if ( empty( $L[ $p['log'] ] ) ) {
						unset( $L[ $p['log'] ] );
					}
				}
				ksort( $L );
				update_option( 'dwdfit_log', $L, false );
			}
			if ( $s !== $s0 ) {
				update_option( 'dwdfit_state', $s, false );
			}
			return $resp();
		} ),
	) );
} );

/* ---- Progress photos: private files, shown only to a signed-in admin ---- */
function dwdfit_photo_dir() {
	// Outside the public web folder when the host allows it (the web server never serves these directly).
	$out = dirname( untrailingslashit( ABSPATH ) ) . '/dwd-private';
	if ( ( is_dir( $out ) || @wp_mkdir_p( $out ) ) && is_writable( $out ) ) { // phpcs:ignore WordPress.PHP.NoSilencedErrors
		$dir = $out . '/fitness';
		if ( ! is_dir( $dir ) ) {
			wp_mkdir_p( $dir );
		}
		return $dir;
	}
	$u   = wp_upload_dir();
	$dir = trailingslashit( $u['basedir'] ) . 'dwd-private/fitness';
	if ( ! is_dir( $dir ) ) {
		wp_mkdir_p( $dir );
	}
	$root = dirname( $dir );
	if ( ! file_exists( $root . '/.htaccess' ) ) {
		file_put_contents( $root . '/.htaccess', "Require all denied\nDeny from all\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	}
	if ( ! file_exists( $root . '/index.php' ) ) {
		file_put_contents( $root . '/index.php', "<?php // Silence.\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	}
	return $dir;
}
add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/crm/fitness-photo', array(
		'methods'             => 'POST',
		'permission_callback' => function () { return current_user_can( 'manage_options' ); },
		'callback'            => function ( $r ) {
			$f = $r->get_file_params()['f'] ?? null;
			if ( ! $f || ! empty( $f['error'] ) || ! is_uploaded_file( $f['tmp_name'] ) ) {
				return new WP_Error( 'dwdfit_photo', 'The photo didn’t upload. Try again.', array( 'status' => 400 ) );
			}
			$info = @getimagesize( $f['tmp_name'] ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
			if ( ! $info || ! in_array( $info[2], array( IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP ), true ) ) {
				return new WP_Error( 'dwdfit_photo', 'Use a JPG, PNG or WebP photo.', array( 'status' => 400 ) );
			}
			$id   = bin2hex( random_bytes( 12 ) );
			$dest = dwdfit_photo_dir() . '/' . $id . '.jpg';
			$ed   = wp_get_image_editor( $f['tmp_name'] );
			if ( is_wp_error( $ed ) ) {
				return $ed;
			}
			$ed->resize( 1600, 1600, false );
			$ed->set_quality( 82 );
			$saved = $ed->save( $dest, 'image/jpeg' );
			if ( is_wp_error( $saved ) ) {
				return $saved;
			}
			return array( 'id' => $id );
		},
	) );
} );
add_action( 'rest_api_init', function () {
	// Remove a photo file that was uploaded but isn't kept (removed from the form before saving).
	register_rest_route( 'dwd/v1', '/crm/fitness-photo/(?P<id>[a-f0-9]{24})', array(
		'methods'             => 'DELETE',
		'permission_callback' => function () { return current_user_can( 'manage_options' ); },
		'callback'            => function ( $r ) {
			$id = (string) $r['id'];
			foreach ( (array) ( get_option( 'dwdfit_state', array() )['checkin'] ?? array() ) as $ci ) {
				if ( in_array( $id, (array) ( $ci['photos'] ?? array() ), true ) ) {
					return array( 'kept' => true ); // still part of a saved check-in
				}
			}
			$f = dwdfit_photo_dir() . '/' . $id . '.jpg';
			if ( file_exists( $f ) ) {
				wp_delete_file( $f );
			}
			return array( 'deleted' => true );
		},
	) );
} );
add_action( 'init', function () {
	if ( ! preg_match( '#^/dwd-fit-photo/([a-f0-9]{24})\.jpg$#', strtok( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), '?' ), $m ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		return;
	}
	if ( ! current_user_can( 'manage_options' ) ) {
		status_header( 403 );
		exit;
	}
	$f = dwdfit_photo_dir() . '/' . $m[1] . '.jpg';
	if ( ! file_exists( $f ) ) {
		status_header( 404 );
		exit;
	}
	header( 'Content-Type: image/jpeg' );
	header( 'Cache-Control: private, max-age=31536000' );
	header( 'Content-Length: ' . filesize( $f ) );
	readfile( $f ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	exit;
}, 1 );
