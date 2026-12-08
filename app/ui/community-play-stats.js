import { maxPlayHours } from '../domain/playtime.js';
import { minimumReportedPlaytimePlayers } from '../domain/reported-playtime.js';
import { esc, v61dialog } from './dom.js';
import { pp64svg } from './icons.js';
const clock = () => pp64svg('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2');
/** The live surface shows one statistic; no completion or inactivity inference. */
export function paintAverageTimePlayed(mount, stats) {
    mount.replaceChildren();
    mount.hidden = true;
    if (!stats || !Number.isSafeInteger(stats.count) || stats.count < minimumReportedPlaytimePlayers || !Number.isFinite(stats.hours) || stats.hours <= 0 || stats.hours > maxPlayHours)
        return;
    const button = mount.ownerDocument.createElement('button');
    button.className = 'plain ppCommunityPlaytime';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    const figure = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(stats.hours);
    button.innerHTML = clock() + '<span>Average time played</span><strong>' + esc(figure) +
        ' h</strong><span aria-hidden="true">›</span>';
    button.onclick = () => {
        const dialog = v61dialog('<h3>Average time played</h3><p><strong>' + esc(figure) + ' h</strong></p><p>Based on ' +
            esc(stats.count) + ' players’ latest public hours for this edition, whether or not they finished it.</p>' +
            '<button type="button" data-playstats-close>Close</button>');
        dialog.classList.add('ppPlayStatsDialog');
        dialog.querySelector('[data-playstats-close]')?.addEventListener('click', () => dialog.close());
    };
    mount.append(button);
    mount.hidden = false;
}
