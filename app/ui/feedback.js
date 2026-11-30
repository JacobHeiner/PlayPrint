import { navigation } from '../state/navigation.js';
import { root, v61dialog } from './dom.js';
import { pp635log } from './release-notes.js';
// Set the public Formspree URL after confirming a test reaches the configured inbox.
const feedbackEndpoint = 'https://formspree.io/f/myewqzwe';
const sections = ['Home', 'Find', 'Review', 'Profile', 'Backlog', 'Other'];
const routeSections = {
    home: 'Home',
    browse: 'Find',
    explore: 'Find',
    review: 'Review',
    profile: 'Profile',
    publicprofile: 'Profile',
    library: 'Profile',
    section: 'Profile',
    reviewdetail: 'Profile',
};
export const feedbackButton = feedbackEndpoint
    ? '<button type="button" class="feedbackButton" data-feedback>Feedback</button>'
    : '';
export function attachFeedbackHandler() {
    root.addEventListener('click', (event) => {
        if (!feedbackEndpoint || !event.target.closest('[data-feedback]'))
            return;
        openFeedback(feedbackEndpoint);
    });
}
function openFeedback(endpoint) {
    const { page, section } = navigation;
    const currentScreen = page === 'section' && section ? `${page}/${section}` : page;
    const initialSection = page === 'section' && section === 'Backlog'
        ? 'Backlog'
        : routeSections[page] ?? 'Other';
    const dialog = v61dialog(`
    <h3 id="feedbackTitle">Send feedback</h3>
    <form>
      <label for="feedbackSection">App section</label>
      <select id="feedbackSection" name="section">
        ${sections.map((option) => `<option>${option}</option>`).join('')}
      </select>
      <label for="feedbackComment">Comment</label>
      <textarea id="feedbackComment" name="comment" required rows="5"></textarea>
      <div class="row">
        <button type="submit" class="primary">Submit</button>
        <button type="button" data-close>Close</button>
      </div>
    </form>
    <p role="status"></p>
  `);
    dialog.classList.add('feedbackDialog');
    dialog.setAttribute('aria-labelledby', 'feedbackTitle');
    const form = dialog.querySelector('form');
    const appSection = dialog.querySelector('select');
    const comment = dialog.querySelector('textarea');
    const submit = dialog.querySelector('button[type="submit"]');
    const close = dialog.querySelector('[data-close]');
    const status = dialog.querySelector('[role="status"]');
    appSection.value = initialSection;
    close.onclick = () => dialog.close();
    dialog.addEventListener('cancel', (event) => {
        if (submit.disabled && !form.hidden)
            event.preventDefault();
    });
    comment.addEventListener('input', () => comment.setCustomValidity(''));
    form.onsubmit = async (event) => {
        event.preventDefault();
        if (submit.disabled)
            return;
        const message = comment.value.trim();
        if (!message) {
            comment.setCustomValidity('Enter a comment before submitting.');
            comment.reportValidity();
            return;
        }
        const selectedSection = appSection.value;
        submit.disabled = close.disabled = appSection.disabled = comment.disabled = true;
        status.textContent = 'Sending…';
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    section: selectedSection,
                    comment: message,
                    screen: currentScreen,
                    version: pp635log[0][0],
                    subject: `PlayPrint feedback: ${selectedSection}`,
                }),
                signal: AbortSignal.timeout(15000),
            });
            if (!response.ok)
                throw new Error('Feedback submission failed');
            form.hidden = true;
            dialog.append(close);
            status.textContent = 'Thanks for your feedback!';
        }
        catch {
            status.textContent = 'Could not send feedback. Please try again.';
        }
        finally {
            submit.disabled = close.disabled = appSection.disabled = comment.disabled = false;
            if (form.hidden)
                close.focus();
        }
    };
}
