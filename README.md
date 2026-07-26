# Lintel — AI Design Review Copilot

Lintel catches silent engineering design failures before a robotics team
fabricates. It is built around an **Engineering Review Board**, not a set of
independent AI agents — the distinction matters, and this document is
deliberately precise about it.

## The Engineering Review Board

The review is organized into four engineering perspectives:

- **Mechanical Review** — weight vs. your stated engineering target
- **Electrical Review** — motor current draw vs. battery rating
- **Budget Review** — estimated cost vs. budget limit
- **Compliance Review** — weight vs. the hard competition class limit

> **Note on naming:** an earlier instruction asked for these four to be named
> Mechanical, Electrical, Compliance, and *Optimization* Review. The product
> does not currently implement an "Optimization" check — the fourth
> deterministic check is Budget, and Compliance is a separate, fifth
> dimension already covered above. If "Optimization Review" was meant to
> replace or rename Budget, that's a one-line change — flag it and it's done.
> This README describes what's actually implemented today, not a planned
> rename.

These are **not four separate AI calls, and not four independent agents.**
They are four rules in a single deterministic rule engine (see the `rules`
array in `index.html`), each scored directly from the numbers you enter — no
model is involved in producing a Mechanical, Electrical, Budget, or
Compliance finding. Calling this a "Review Board" describes four analytical
perspectives on one computed result, the way a single engineer might review
a design from four angles — not four collaborating processes.

## How a finding is produced

1. **Deterministic engineering rules.** Each rule owns its category, its
   scoring weight, and a formula that compares your inputs against a limit
   (e.g. total current draw vs. battery rating). Adding a new check means
   adding a rule object, not rewriting logic.
2. **Computed findings.** Rules that fall outside their limit produce a
   finding: a title, an evidence trace (the exact numbers and comparison,
   shown step by step), and a recommendation — all derived arithmetic, no
   model involved.
3. **Optional AI reasoning layer.** A single live call to the Gemini API
   (server-side, via `review.js`) takes the already-computed findings and
   writes a narrated read of them — explaining tradeoffs in plain language.
   It is explicitly instructed not to invent measurements and to treat every
   number it's given as a known fact, not something to re-derive. If the
   call fails, isn't configured, or the API key is missing, the UI falls
   back to rule-based reasoning text and labels it honestly either way —
   there's no state where the product silently shows fabricated output.

This is the one accurate way to describe the AI's role to a judge: **it
narrates a computed result, it does not compute the result.**

## The Gemini integration

- **Model:** `gemini-3.5-flash` — the current generally-available (GA) Flash
  model as of July 2026, verified against Google's official Gemini API
  changelog. The previous model in this codebase, `gemini-2.5-flash`, is
  from an older generation; `gemini-3.5-flash` is what Google's own
  `gemini-flash-latest` alias now points to.
- **API key handling:** the key lives in a Vercel environment variable
  (`GEMINI_API_KEY`) and is read only inside the serverless function
  (`review.js`). It is never sent to, or accessible from, the browser.
- **Fallback behavior:** unchanged. If the call fails for any reason (missing
  key, network error, malformed response), the client falls back to the
  same rule-based reasoning text used elsewhere in the product, and the UI
  does not claim AI involvement it didn't get.
- Model IDs on the Gemini API are deprecated on a rolling basis. If this
  starts returning 404s or "model not found," check
  https://ai.google.dev/gemini-api/docs/changelog for the current name —
  it's a one-line change in `review.js`.

## Deliberately not built, and why

- **Failure-history knowledge base / "resilience score"** — would need real
  historical failure or supply-chain data that doesn't exist yet. Faking a
  "similar failure, 87% match" without real data is the same fake-precision
  problem as an unearned confidence score.
- **Real datasheet component picker / torque physics engine** — needs
  accurate specs under time pressure; a wrong computed number is worse than
  no number.
- **Compliance certificate** — implies a certification Lintel doesn't
  actually perform. Framed instead as a design review report.
- **Value-engineering BOM optimizer, digital twin, collaboration/export** —
  real product directions, out of scope for the current build.
- **A "confidence: 87%" line on the decision report** — deliberately absent.
  That number isn't computed from anything, so it doesn't appear.

## Files

- `index.html` — the full frontend: rule engine, UI, review/compare/decision
  views, and the client-side call to `/api/review`.
- `review.js` — Vercel serverless function that proxies the Gemini API call.
