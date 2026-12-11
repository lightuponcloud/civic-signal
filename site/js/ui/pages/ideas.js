// The ideas behind the scoreboard, as a small tree: a question, seven ideas, and where each one shows up on this site.
import { h } from '../dom.js';

const BRANCHES = [
  { id: 'trap', title: 'The trap', tag: 'Why cooperation is hard',
    plain: 'Two sides each do better by turning on the other, yet both end up worse off than if they had cooperated. Arms races and climate talks have this shape: each step is sensible alone and the result is bad for everyone.',
    where: [['Play the trap yourself', '#/game-lab']], read: 'Nash, J. (1950). Equilibrium points in n-person games. Proceedings of the National Academy of Sciences, 36(1), 48-49.' },
  { id: 'future', title: 'The future matters', tag: 'The shadow of the future',
    plain: 'If the same two sides will meet again, today\u2019s betrayal can be punished tomorrow, and trust can pay. The longer the shadow of the future, the more cooperation survives. When a leader is about to leave office, or a deal is about to expire, the shadow shortens.',
    where: [['Slide the chance of meeting again', '#/game-lab'], ['Not yet measured here', '#/world']], read: 'Axelrod, R. (1984). The Evolution of Cooperation. Basic Books.' },
  { id: 'habits', title: 'Four habits that win', tag: 'What the tournaments found',
    plain: 'In computer tournaments run by Robert Axelrod, the winner was the simplest entry, tit-for-tat. The best strategies were nice (never the first to turn hostile), forgiving (quick to cooperate again), provocable (they answer hostility at once) and clear (easy to read). Each habit has a score on this site.',
    where: [['Breaks the peace (nice)', '#/world?kpi=breaks_peace'], ['Second chances (forgiving)', '#/world?kpi=second_chances'], ['Tit-for-tat reflex (provocable)', '#/world?kpi=reciprocity'], ['Steadiness (clear)', '#/world?kpi=steadiness']], read: 'Axelrod, R. (1984). The Evolution of Cooperation. Basic Books.' },
  { id: 'noise', title: 'Mistakes and echoes', tag: 'Why a little forgiveness helps',
    plain: 'Real signals get misread. Two strict tit-for-tat players can fall into an endless echo of revenge after one slip. Strategies that forgive a fraction of slights recover from mistakes and do better in noisy worlds.',
    where: [['Turn on mistakes in the Game Lab', '#/game-lab'], ['Second chances by country', '#/world?kpi=second_chances']], read: 'Nowak, M. and Sigmund, K. (1992). Tit for tat in heterogeneous populations. Nature, 355, 250-253.' },
  { id: 'deeds', title: 'Deeds, not words', tag: 'Why talk is cheap',
    plain: 'Promises cost nothing; actions cost something, so only actions can build trust. In the First World War trenches, enemy units that fired predictably and visibly held back kept a fragile peace going for months. We therefore separate cooperative words from cooperative deeds.',
    where: [['Walks the talk by country', '#/world?kpi=walk_the_talk']], read: 'Ashworth, T. (1980). Trench Warfare 1914-1918: The Live and Let Live System. Macmillan.' },
  { id: 'clusters', title: 'Small groups can start it', tag: 'How cooperation spreads',
    plain: 'A small cluster of reciprocators who deal mostly with each other can do better than a crowd of defectors and slowly take over. Alliances and unions are such clusters, so we ask whether members really treat each other better than outsiders.',
    where: [['Compare organizations', '#/organizations']], read: 'Axelrod, R. and Hamilton, W. D. (1981). The evolution of cooperation. Science, 211(4489), 1390-1396.' },
  { id: 'reputation', title: 'Everyone is watching', tag: 'Reputation scales trust',
    plain: 'When others can see who keeps faith and who does not, cooperating with strangers becomes safe. A public, rules-the-same-for-everyone scoreboard is a way to give reputation to countries too.',
    where: [['The scoreboard', '#/world']], read: 'Nowak, M. and Sigmund, K. (1998). Evolution of indirect reciprocity by image scoring. Nature, 393, 573-577.' },
];

export function render() {
  const nodes = BRANCHES.map((b, i) => {
    const bodyId = `idea-${b.id}`;
    const body = h('div', { class: 'idea-body', id: bodyId, hidden: i !== 0 },
      h('p', null, b.plain),
      h('p', { class: 'idea-where' }, h('strong', null, 'On this site: '), b.where.flatMap(([label, href], k) => [k ? ' \u00B7 ' : null, h('a', { href }, label)])),
      h('p', { class: 'muted small' }, h('strong', null, 'Read: '), b.read));
    const btn = h('button', { class: 'idea-head', type: 'button', 'aria-expanded': String(i === 0), 'aria-controls': bodyId,
      onclick: (e) => { const open = e.currentTarget.getAttribute('aria-expanded') === 'true'; e.currentTarget.setAttribute('aria-expanded', String(!open)); body.hidden = open; } },
      h('span', { class: 'idea-num', 'aria-hidden': 'true' }, String(i + 1)), h('span', { class: 'idea-title' }, b.title), h('span', { class: 'idea-tag' }, b.tag), h('span', { class: 'idea-caret', 'aria-hidden': 'true' }));
    return h('li', { class: 'idea' }, btn, body);
  });
  const all = (open) => () => document.querySelectorAll('.idea').forEach((li) => { li.querySelector('.idea-head').setAttribute('aria-expanded', String(open)); li.querySelector('.idea-body').hidden = !open; });
  return h('div', { class: 'ideas' },
    h('header', { class: 'page-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'The ideas behind the scoreboard'),
      h('p', { class: 'lead' }, 'Seven findings from the study of cooperation, in plain words, each linked to the part of this site that measures it.')),
    h('div', { class: 'idea-root panel' }, h('p', { class: 'eyebrow' }, 'The question'), h('p', { class: 'big-quote' }, 'If it pays to ', h('span', null, 'turn on the other side'), ', why is there any peace at all?'),
      h('div', { class: 'cta-row' }, h('button', { class: 'btn btn-ghost', type: 'button', onclick: all(true) }, 'Open all'), h('button', { class: 'btn btn-ghost', type: 'button', onclick: all(false) }, 'Close all'))),
    h('ol', { class: 'idea-tree' }, nodes),
    h('p', { class: 'muted small' }, 'This is a summary of published research, not a claim that any country follows a strategy. The scores on this site describe what countries did, not why.'));
}
