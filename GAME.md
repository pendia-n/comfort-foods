# Comfort Foods

The Balagan kitchen at https://comfor-eat.balagan.live/ has three recipes: natto egg toast, a kiwi-and-yogurt bowl, and pour-over coffee. The account can start each recipe three times per UTC day. A score above 90 earns five tokens once for that attempt. The Worker owns the recipe, measurement, score and daily counters. Local development can exercise the kitchen with a development Balagan binding.

Use pnpm to install the pinned dependencies, then run `pnpm build` before `wrangler dev` or `wrangler deploy`. The live Worker uses the existing Balagan authentication and wallet service bindings.
