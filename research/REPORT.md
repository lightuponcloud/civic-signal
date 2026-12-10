# What GDELT says about cooperation between states, 2013-2026

Data: GDELT 1.0 daily Event files, 2013-04-01 to 2026-12-08 (4,976 daily files, 43 GB; 24 days GDELT never published: 2014-01-23..25, 2014-03-19, 2022-11-10, 2023-03-23, 2025-06-14..07-01). 13.75 million directed country-pair-day rows, 223 country codes. Machine-coded news events, so all results describe the **media record of state-to-state behaviour**, not intent or ground truth. Method and assumptions: `README.md`. Numbers: `results/summary.json` (all 3,023 dyads with enough events) and `results_panel300/summary.json` (fixed set of the 300 most active dyads, so the mix of pairs cannot drive yearly changes).

## Findings

1. **The world is not drifting steadily toward or away from cooperation.** Cooperative events are 74-77% of all coded interstate events in every year (chart 01). Mutual cooperation in dyad-weeks stays near 68-74%.
2. **Mutual conflict is at its highest in the fixed panel in 2026 (14.4% of dyad-weeks, year to 8 Dec) and 2024 was second (13.8%)** (chart 06). The range for 2013-2023 was 10.1-12.5%. 2025 fell back to 11.2%, so this is two spikes, not a trend. In the broader all-dyad sample the same two years are also high (2026: 10.8%, the series maximum) and escape from mutual conflict is lowest in 2026 (62.6%) and 2024 (63.3%) against 67-71% before. In the fixed panel the escape rate is not unusual (49.7% in 2026 vs 48.7-59.7% earlier), so the "less forgiving" reading holds only for the broad sample.
3. **Tit-for-tat is present but weak.** Controlling for a country's own previous week, the other side's previous-week behaviour moves this week's behaviour by only 0.03-0.04 Goldstein points per point (all dyads) or 0.04-0.08 (panel), significantly above zero in every year, with no trend. States react to each other, but mostly continue what they were already doing (own-persistence 0.06-0.15).
4. **Quarterly outcomes mean-revert; trends do not extrapolate.** Out-of-sample (38 forecast quarters, expanding window), a model that pulls a dyad's last quarter toward its own long-run mean beats "next quarter = last quarter" by 14% (all dyads) / 9% (panel) in mean absolute error. Extrapolating the last change is worse (momentum coefficient -0.44 / -0.36: changes partly reverse). Any "deterioration" scenario should therefore carry a reversion term, unless the underlying structure changes. Skill figures are measured against this noisy media series, not against real events.

## Do Axelrod's properties predict later outcomes? (properties 2013-04..2020-02, outcome 2020-02..2026-12; Spearman rho, 95% bootstrap interval)

| Property | all dyads (n~2,200) | panel (n=300) | After controlling for the pair's earlier outcome |
|---|---|---|---|
| forgiveness (escape from mutual conflict) | +0.40 [0.33, 0.47] | +0.48 [0.33, 0.61] | -0.07 / -0.05: disappears |
| first-defection rate | -0.57 [-0.60, -0.53] | -0.64 [-0.72, -0.56] | +0.14 / 0.00: disappears |
| reciprocity beta | -0.12 [-0.16, -0.07] | -0.15 [-0.26, -0.02] | -0.03 / -0.05: none |
| clarity (own persistence) | -0.14 [-0.18, -0.09] | -0.34 [-0.43, -0.23] | 0.00 / -0.13 |
| shadow proxy (still active next week) | -0.39 [-0.42, -0.35] | -0.23 [-0.34, -0.12] | -0.19 / -0.03 |

Reading: pairs that were forgiving and rarely left mutual cooperation did have better outcomes later, which fits the theory. But that advantage is already contained in how well they were doing before; the properties add no predictive power beyond history. Reciprocity did **not** pay in this data. The shadow-of-the-future proxy points the wrong way and is confounded with media volume (the correlation vanishes once log volume is controlled, partial rho -0.03): pairs that are always in the news are mostly high-conflict pairs. This proxy does not measure the shadow of the future and should not be used as an index. A better proxy needs treaty and institutional data (scheduled reviews, ratified agreements), which GDELT events do not contain.

## Watchlist (latest 26 weeks vs own history, mean joint Goldstein; z = standard deviations from the pair's own 2013-2026 history)

Lowest: Russia-Ukraine -2.05 (z -1.03; in mutual conflict 92% of weeks), Iran-Israel -1.91 (100%), India-Pakistan -0.75 (69%), Iran-US -0.16 (38%), EU-Russia -0.24 (z -1.11; 46%). No watchlist pair is more than 1.2 standard deviations from its own history, so none stands out as an anomaly. Highest-cooperation pairs include China-Russia 2.20, Japan-South Korea 2.29, EU-Ukraine 2.13. Full table in `summary.json` under `watchlist`.

## Limits

- GDELT coding noise, changing source mix and changing event volume (13.6M events in 2016 vs 6.7M in 2021) affect levels; the fixed-panel run is the guard against composition effects, not against coding bias.
- A "move" is the mean Goldstein score of a week's events; a positive mean counts as cooperation. Other choices would change levels.
- Same-window correlations are partly circular (states and outcome come from the same scores), so only the first-half-to-second-half results are used above. Descriptive same-window values are in `summary.json`.
- Many tests were run on the same data; treat intervals as indicative. Correlation is not causation. 2026 is a partial year.
