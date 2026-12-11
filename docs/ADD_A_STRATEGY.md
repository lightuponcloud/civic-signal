# Add a strategy to the Game Lab

The Game Lab asks one question: *which strategy takes over a population when the world changes?* Anyone can add a strategy and see whether it survives the worlds defined in SCENARIOS (no second meeting, a referee, accidents, bad intelligence, courts in a foggy world, an alliance, long and stable). The Game Lab page draws the accidents world; the others are checked by the tests.

It is **simulation only**. A strategy is a teaching rule, not a claim about any real country, politician or organisation. Never present a Game Lab result as evidence about real people.

## The short way: give this prompt to an AI assistant

```
You are helping me add a new strategy to the Game Lab of Civic Signal (https://github.com/lightuponcloud/civic-signal), a plain JavaScript project with no build step.

My idea: <describe your strategy in one or two sentences: what it does in the first round, how it reacts to what the other side did, to accidents and to being misread, and which real-world behaviour it stands for>.

Do this:
1. Read docs/ADD_A_STRATEGY.md and site/js/game/engine.js.
2. In site/js/game/engine.js add an entry to STRATEGIES (id, short, blurb, family, color, icon, label, description, simplification) and a matching case in decide(strategyId, history, params, rng). history is an array of { mine, theirPerceived } with values 'C' or 'D'; return 'C' or 'D'. Be deterministic apart from rng().
3. Add a test to tests/game.test.js: the strategy follows its own rules in a short match, and runScenario still gives the winners listed in SCENARIOS. If my strategy honestly changes a winner, update that scenario's "expected" and say so.
4. Run tools/run-tests.ps1 (Windows) or tools/run-tests.sh. Everything must pass.
5. Open a pull request on GitHub (https://github.com/lightuponcloud/civic-signal) with the idea in plain words, the real-world behaviour it stands for, and the share it reaches in each of the worlds listed in SCENARIOS.

Rules: simulation only, never present it as evidence about a real country or person; no accusations; no network calls; no external libraries.
```

## What a strategy looks like

Everything lives in `site/js/game/engine.js`.

| Field | Meaning |
| --- | --- |
| `id` | lowercase with underscores, unique |
| `label`, `short` | long and short display names |
| `blurb` | one plain sentence for tooltips |
| `family` | `reciprocator` (starts nice, answers in kind), `pushover`, `aggressor` or `erratic`; the Game Lab reports shares by family |
| `color`, `icon` | a hex colour and an SVG path in a 24x24 box |
| `description`, `simplification` | what it does exactly, and what it leaves out of real life |

and a `case` in `decide(strategyId, history, params, rng)`:

```js
case 'my_strategy': {
  const last = history[history.length - 1];   // { mine: 'C'|'D', theirPerceived: 'C'|'D' } or undefined in round 1
  if (!last) return 'C';
  return last.theirPerceived;                 // here: plain tit-for-tat
}
```

`theirPerceived` is what your strategy *believes* the other side did, which can differ from what really happened when signals are misread.

## How it is judged

`runScenario(scenario)` plays every strategy against every strategy for 1,000 rounds (2 where nobody expects to meet again), 24 times, then runs a population contest: each generation a strategy grows in proportion to how well it scores against the current mix, with 1% newcomers. A good contribution either wins a world honestly, or explains something real: why it survives where others fail.

## Checks before you open the pull request

- `tools/run-tests.ps1` (Windows) or `tools/run-tests.sh` passes.
- No network calls, external libraries or secrets.
- Wording is about *strategies*, never accusations about real actors.
