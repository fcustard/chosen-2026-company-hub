const primary = [
  ['schedule.html', 'My Calls'], ['show-day.html', 'Show Day'], ['scripts.html', 'Scripts'], ['music.html', 'Music'],
  ['production.html', 'Production'], ['search.html', 'Search']
];
const more = [
  ['lines.html', 'Lines'], ['practice.html', 'Practice'], ['this-week.html', 'This Week'], ['director-notes.html', 'Director’s Notes'], ['tech-week.html', 'Final Dress &amp; Show Day'], ['schedule.html?view=all', 'Full Schedule'],
  ['resources.html', 'Resources'], ['company.html', 'Company'],
  ['getting-started.html', 'Start Here / Help']
];
export function primaryNavigation(current = '') {
  const links = items => items.map(([href, label]) => `<a href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const isMore = more.some(([href]) => href === current);
  return `<nav id="nav" aria-label="Primary">${links(primary)}<details class="navMore"><summary${isMore ? ' class="navMoreCurrent"' : ''}>More</summary><div class="navMoreMenu">${links(more)}</div></details></nav>`;
}
