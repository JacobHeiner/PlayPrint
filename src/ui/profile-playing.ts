import { gameTitle, pp654Cover } from './game-artwork.js';
import { esc } from './dom.js';

export function profilePlayingShelf(rows: readonly { gameId: string; name?: string }[], empty: string, controls = '') {
  return `<section class="ppProfilePlaying" aria-label="Currently Playing"><header class="ppProfilePlayingHeading"><h3>Currently Playing</h3>${controls}</header>
    ${rows.length ? `<div class="ppProfilePlayingRail" role="region" aria-label="Currently Playing games" tabindex="0">${rows.map(row => {
      const id = esc(row.gameId);
      const name = row.name || row.gameId;
      return `<button type="button" class="ppProfilePlayingTile" data-656game="${id}" data-name="${esc(name)}" aria-label="Open ${esc(name)}">${pp654Cover(row.gameId, name, true)}<span>${gameTitle(row.gameId, name)}</span></button>`;
    }).join('')}</div>` : `<p class="muted ppProfilePlayingEmpty">${esc(empty)}</p>`}</section>`;
}
