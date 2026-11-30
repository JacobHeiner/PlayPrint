import { scope } from '../services/auth.js';
import { audiences, backlogAudience, syncBacklogSection } from '../services/profile-sections.js';
import { db, fs } from '../services/profiles.js';
import { v61dialog } from './dom.js';
import { pp633Icon } from './icons.js';
export async function openPrivacy() {
    const uid = scope;
    if (!uid)
        return;
    const dialog = v61dialog('<h3>Privacy</h3>' +
        '<p>Your PlayPrint account saves your reviews, lists, and preferences so they’re available across your devices.</p>' +
        '<p>We don’t sell your personal information or use your PlayPrint activity to target ads. If we add ads, they’ll help cover the cost of developing and running PlayPrint.</p>' +
        '<section aria-label="Profile visibility"><h4>Backlog visibility</h4>' +
        '<div class="pp64tabs pp642feedtabs privacy-tabs" role="group" aria-label="Backlog visibility">' +
        audiences.map((value, i) => '<button type="button" data-backlog-audience="' + value + '" aria-pressed="false" disabled>' +
            pp633Icon(['lock', 'users', 'globe'][i]) + value[0].toUpperCase() + value.slice(1) + '</button>').join('') +
        '</div><p class="muted" role="status">Checking availability…</p></section>' +
        '<form method="dialog"><button type="submit">Close</button></form>');
    dialog.setAttribute('aria-label', 'Privacy');
    const tabs = dialog.querySelector('.privacy-tabs');
    const buttons = [...tabs.querySelectorAll('button')];
    const status = dialog.querySelector('[role="status"]');
    const message = {
        private: 'Only you can see your backlog.',
        friends: 'People you follow who also follow you can see your backlog.',
        public: 'Anyone can see your backlog.',
    };
    const display = (audience, help = message[audience]) => {
        tabs.style.setProperty('--feed-index', String(audiences.indexOf(audience)));
        tabs.classList.add('privacy-ready');
        for (const button of buttons) {
            const chosen = button.dataset.backlogAudience === audience;
            button.disabled = false;
            button.classList.toggle('chosen', chosen);
            button.setAttribute('aria-pressed', String(chosen));
        }
        status.textContent = help;
    };
    try {
        if (!db)
            throw Error('Firestore unavailable');
        let current = await backlogAudience(fs, db, uid);
        if (!dialog.open || scope !== uid)
            return;
        display(current);
        for (const button of buttons)
            button.onclick = async () => {
                const next = button.dataset.backlogAudience;
                if (next === current || scope !== uid)
                    return;
                for (const control of buttons)
                    control.disabled = true;
                status.textContent = 'Saving…';
                try {
                    await syncBacklogSection(fs, db, uid, next);
                    current = next;
                    if (dialog.open)
                        display(current);
                }
                catch {
                    if (dialog.open)
                        display(current, 'Could not save. Check your connection and try again.');
                }
            };
    }
    catch {
        if (dialog.open)
            status.textContent = 'Backlog sharing is unavailable right now.';
    }
}
