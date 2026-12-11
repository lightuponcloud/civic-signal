// Method and limits: what is computed, how projections are tested, what is checked by code, and what this site cannot tell you.
import { h, ul } from '../dom.js';

export function render() {
  return h('div', null,
    h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'Method and limits'), h('p', { class: 'lead' }, 'How the measures are computed, how projections are tested, and what this site cannot tell you.')),
    h('section', { class: 'panel', 'aria-labelledby': 'm1' }, h('h2', { id: 'm1' }, 'The measures'),
      ul([
        'Data: GDELT daily event files. Events are coded by machine from news reports, with no human review of individual events. Counts reflect media attention as well as behavior.',
        'A country\u2019s weekly move toward another country is the average friendliness (Goldstein score, from -10 hostile to +10 friendly) of the events it directs at that country. A positive average counts as cooperation.',
        'Second chances: of the weeks when a country and a partner were both in conflict, the share followed by cooperation from the country. Breaks the peace: of the weeks when both were cooperating, the share followed by hostility from the country.',
        'Walks the talk: the share of a country\u2019s cooperative events that were material (aid, trade, deals, joint action) rather than verbal (statements, appeals, meetings).',
        'Tit-for-tat reflex and steadiness: from a regression of this week\u2019s behavior toward a partner on last week\u2019s own behavior (steadiness) and last week\u2019s partner behavior (reflex), with partner effects removed.',
        'Every measure is a trailing 52-week figure, recomputed every 13 weeks, by the same code for every country. Definitions are fixed in the repository before results are read; any change is a visible commit.',
        'Weeks with missing data (feed outages) are excluded and flagged. They are never filled in.'])),
    h('section', { class: 'panel', 'aria-labelledby': 'm2' }, h('h2', { id: 'm2' }, 'Projections'),
      ul(['Each projection either assumes no change or pulls the value part of the way back toward its own long-run average, whichever had the smaller error when tested on past data (rolling origin: only data available at the time was used).',
        'The shaded ranges are the empirical errors of the same model in those tests (80% and 95%). They are not a promise: wars, treaties and elections can move a measure outside them.',
        'The skill figure compares the model with the plain "nothing changes" forecast. A small figure means the future is hard to predict from the past, and we say so.'])),
    h('section', { class: 'panel', 'aria-labelledby': 'm3' }, h('h2', { id: 'm3' }, 'Reports and documented events'),
      ul(['Recent reports are found by language models: a local model overnight, or Gemini queried by a maintainer for a date range. Code then retrieves each page. A report is shown only if its quoted sentence appears word for word on the page, names both countries and supports the one-line summary. No person reviews them. They show what an outlet or an official said happened and are not verdicts.',
        'Documented events are shown only if every quoted sentence appears word for word in a document we retrieved. When a publisher blocks automated access we read an archived copy and say so. Secondary sources are labeled and never used alone.',
        'Pages that block automated readers are skipped. We do not get around access controls.'])),
    h('section', { class: 'panel', 'aria-labelledby': 'm4' }, h('h2', { id: 'm4' }, 'Organizations'),
      ul(['For each member, we compare friendliness toward fellow members with friendliness toward everyone else, and average over members (the "insider premium"). This holds a country\u2019s general style constant.',
        'For countries that joined during the period we compare the change toward new fellow members with the change toward others. Few countries joined, so most ranges include zero.',
        'These are associations, not proof of cause: countries choose their partners and organizations.'])),
    h('section', { class: 'panel', 'aria-labelledby': 'm4b' }, h('h2', { id: 'm4b' }, 'What-if scenarios'),
      ul(['For each pair of countries we count, week by week, whether each side was cooperative (average friendliness above zero) or not, and how often a side was cooperative the next week after each of the four things that could have happened the week before. That gives each side four reaction numbers.',
        'The model replays the next 52 weeks 1,500 times from where the pair is now. A side playing its measured reaction draws its numbers from what the data support, so the ranges include how little data some reactions rest on. A side playing a named strategy (tit-for-tat, forgiving, never forgiving) follows that rule exactly.',
        'It assumes the other side keeps reacting as it has. It is a scenario model of media-coded behavior, not a forecast, and it says nothing about intent or about who is right. The page also shows how well the fitted model reproduces the record it learned from, and a cross-check that learns from a different period.',
        'Game Lab is separate: it teaches the strategies with invented numbers and is never used as evidence.'])),
    h('section', { class: 'panel callout-coverage', 'aria-labelledby': 'm5' }, h('h2', { id: 'm5' }, 'What this site cannot do'),
      ul(['It cannot tell why a country acted or whether the action was justified. Scores describe behavior, not intent or legitimacy.',
        'It cannot guarantee that anyone will not deceive the public, and it does not replace independent reporting.',
        'It does not measure the shadow of the future yet.',
        'The scoreboard treats every country by the same rules, so a low score is not an accusation. Compare a country with the world and with its own past.'])),
    h('section', { class: 'panel', 'aria-labelledby': 'm6' }, h('h2', { id: 'm6' }, 'Corrections'), h('p', null, 'Found an error? Open an issue in the project repository with the page, what you believe is wrong, and a source.')));
}
