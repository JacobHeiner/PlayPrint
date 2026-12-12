import { isPlayingRegularlyStatus } from '../domain/currently-playing.js';
import type { PlayingRecord } from '../domain/currently-playing.js';
import { esc } from './dom.js';
import { gameTitle } from './game-artwork.js';
import { pp64mark } from './profile.js';
import { v6cover, v6game } from './tier-lists.js';

export function currentlyPlayingShelf(games: readonly PlayingRecord[], options: { more?: boolean; loading?: boolean; error?: boolean } = {}) {
  return `<section class="ppProfilePlayingShelf" aria-label="Currently Playing">
    <h3><button type="button" class="ppProfilePlayingHeading" data-currently-playing-open>Currently Playing</button></h3>
    ${games.length ? `<div class="ppProfileShelfRail" data-carousel-rail role="region" aria-label="Currently Playing games" tabindex="0">${games.map(item => {
      const name = item.name || v6game(item.gameId).name;
      const status = isPlayingRegularlyStatus(item) ? 'Playing Regularly' : 'Playing';
      return `<button type="button" class="pp64gameTile ppProfilePlayingTile ppProfileShelfItem" data-currently-playing-open aria-label="View Play Activity for ${esc(name)}, ${status}"><span class="pp64gameCover">${v6cover(item.gameId)}</span><span class="pp64gameCaption"><span title="${esc(name)}">${gameTitle(item.gameId, name)}</span></span><span class="pp64gameStatus" aria-hidden="true">${pp64mark(status)}</span></button>`;
    }).join('')}</div>` : options.loading ? '<p class="muted" role="status">Loading currently playing…</p>' :
      options.error ? '' : '<p class="muted">No games currently playing.</p>'}
    ${options.error ? '<p class="muted">Currently Playing is unavailable.</p>' : ''}
    ${options.more || options.error
      ? `<button type="button" class="plain ppProfilePlayingMore" data-currently-playing-more${options.loading ? ' disabled' : ''}>${options.loading ? 'Loading…' : options.error ? 'Try again' : 'Show more'}</button>`
      : ''}
  </section>`;
}
