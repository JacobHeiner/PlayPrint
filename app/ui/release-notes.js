import { esc, root } from './dom.js';
export const pp635log = [
    ['7.4.11', 'A more compact Home feed', [
            'The loading indicator is smaller and centered beneath the feed.',
            'Stacked reviews and status updates sit closer together, with less empty space around the dots.',
            'Swipe the last review to nudge the card aside and start revealing the red ribbon when there are more reviews to see.',
        ]],
    ['7.4.10', 'Smoother loading and faster card swipes', [
            'The original controller reconnects to its console while Home loads. The animation stays in the feed, not the navigation bar.',
            'Home loads the next batch as you scroll. Keep your place and browse the Friends Are Playing shelf without a visible scrollbar.',
            'Quick swipes move faster through stacked cards. Swipe again or change direction without waiting for the previous shuffle to finish.',
        ]],
    ['7.4.9', 'Smoother browsing on Home', [
            'Friends Are Playing now groups friends by game. Open the heading or pull the red tab to see more.',
            'Review stacks open with their recent cards ready. Tap a dot to slide to a card, or pull for more reviews when they’re available.',
            'Home quietly retries temporary connection trouble. Swipes recover if interrupted.',
            'The PlayPrint Guide is easier to resume. Guided steps advance when you use the highlighted control.',
        ]],
    ['7.4.8', 'A clearer way to learn PlayPrint', [
            'Find Help & Tutorials in Settings. Browse example screens or choose Walk me through it for hands-on guidance.',
            'Replay the welcome any time. The guided review follows your progress, and publishing stays your choice.',
        ]],
    ['7.4.7', 'Keep reading reviews from a friend', [
            'When a friend has more reviews, a red pull tab appears after the fifth card. Pull it left or activate it to pick up at the next review.',
            'Go back to Home to find the same stack where you left it.',
        ]],
    ['7.4.6', 'Pick up where you left off on Home', [
            'Returning to Home keeps your feed, selected card, and Friends Are Playing scroll position.',
            'Header controls wrap on narrow screens instead of sliding out of view.',
        ]],
    ['7.4.5', 'More control over your emblem', [
            'Fine-tune the selected shape with Move, adjust the border thickness, or remove saved emblems you no longer want.',
            'Browse shapes in one compact grid. Existing emblems keep their original artwork.',
        ]],
    ['7.4.4', 'Fan out your Home card stacks', [
            'Tap a dot to jump straight to a review or status update.',
            'Hold or drag across the dots to fan out the stack and browse its cards. Swipe the cards as before to shuffle one at a time.',
        ]],
    ['7.4.3', 'See more people on Home', [
            'Friends and Global make room for more players before showing more from the same person.',
            'Home shows up to five reviews and five status updates per person. Their full activity is still available from their profile.',
        ]],
    ['7.4.2', 'Browse the PlayPrint Guide as a guest', [
            'You can open the Guide and try its walkthroughs before creating an account.',
        ]],
    ['7.4.1', 'Clearer password reset', [
            'Password reset shows the same confirmation whether or not an account is found. Connection errors still give you a way to retry.',
        ]],
    ['7.4.0', 'Meet the PlayPrint Guide', [
            'See example profiles, reviews, rankings, and journals before exploring on your own.',
            'Take an optional walkthrough or replay a topic anytime from the question-mark button.',
            'Look for the balance scale to find review weighting controls.',
        ]],
    ['7.3.0', 'Find more reviews on Home', [
            'Switch between Friends and Global to find recent reviews from people you don’t already follow.',
            'Home loads activity in smaller batches and quietly retries temporary connection problems.',
            'Playing, completed, paused and dropped updates are easier to tell apart at a glance.',
        ]],
    ['7.2.0', 'Design your PlayPrint emblem', [
            'Arrange up to four shapes on one canvas. Drag, pinch, resize, rotate and layer them right on the preview.',
            'Browse 36 matching outline and filled shapes. Existing emblems keep their original artwork.',
            'Color controls now show the selected color at a glance, with pure black, pure white and custom colors available.',
        ]],
    ['7.1.25', 'A tidier Home feed', [
            'Reviews and status updates from each friend now have separate swipeable stacks.',
            'Home normally shows a week of activity. When you return after a longer break, it includes activity since your last visit.',
            'Friends Are Playing still shows what friends are playing now, even if they started weeks ago.',
        ]],
    ['7.1.24', 'Clearer editing confirmations', [
            'Review, rating, and collection confirmations now use PlayPrint dialogs with clear actions and a keyboard-friendly Cancel button.',
            'Cancel or press Escape to go back without applying the change.',
        ]],
    ['7.1.23', 'More comfortable browsing on wide screens', [
            'Home, profiles, the Journal, game details and Settings stay at a comfortable reading width.',
            'Explore shows more game covers side by side, and Discover Players uses two columns on wider screens. On very small screens the header can wrap so all of its controls stay visible.',
        ]],
    ['7.1.22', 'Easier carousel browsing', [
            'Drag covers with a mouse, use the wheel over a carousel, or use its arrow controls on wider screens.',
            'Touch and horizontal trackpad scrolling still work as before. At either end of a carousel, the wheel scrolls the page again.',
        ]],
    ['7.1.21', 'A better fit for wider screens', [
            'On wider screens, navigation moves to the left and Search is always at the top.',
            'On smaller screens, navigation stays at the bottom. Resizing keeps your current screen and draft open.',
        ]],
    ['7.1.20', 'Tips right where you need them', [
            'New players can take a quick optional tour before setting up their review preferences.',
            'Open small help shortcuts on Home, in the review editor, and around your profile. They won’t interrupt you with popups.',
        ]],
    ['7.1.19', 'Help & Tutorials', [
            'Find short guides to review scoring, the Journal, emblems, and more in Settings.',
            'Replay topics, track your progress, or turn off helpful tips.',
        ]],
    ['7.1.18', 'Discover Players in Search', [
            'Open the Users tab without typing to find suggested players and follow them right from Search.',
            'Type a username to search as before. Game search and recent game searches stay the same.',
        ]],
    ['7.1.17', 'Layer your profile emblem', [
            'Add an optional second icon, choose its color and style, and swap which layer sits in front.',
            'Resize, rotate, or move each icon. Drag in the preview or use the position sliders.',
        ]],
    ['7.1.16', 'A new default emblem', [
            'New profiles start with a white ghost and white border on purple.',
            'When editing an emblem with no saved border, the editor suggests a matching color.',
        ]],
    ['7.1.15', 'More ways to personalize your emblem', [
            'Choose from 36 emblem icons, each in an outline and filled style.',
            'Keep your preview in sight as you edit, and choose whether to show the border.',
        ]],
    ['7.1.14', 'Simpler profile editing', [
            'Edit your photo and emblem separately, and switch between them without starting over.',
            'Emblem borders now show the color you choose. The profile editor no longer asks for a birth year.',
        ]],
    ['7.1.13', 'Private Journal bookmarks', [
            'Bookmark written entries and play updates, then use the Bookmarked filter to find them again.',
            'The pencil at the top of each card opens its editing options.',
        ]],
    ['7.1.12', 'Journal and color picker polish', [
            'Journal cards put the title first, with a smaller date and time below.',
            'Written entries show the color you chose. Each row of color swatches stays on one line, with brighter options under More.',
        ]],
    ['7.1.11', 'A cleaner Journal', [
            'See written entries and play updates together in a compact Journal list, with softer card colors.',
            'Play updates show your platform in their heading when you chose one.',
            'Review links and some confirmation dialogs now match PlayPrint’s theme.',
        ]],
    ['7.1.10', 'A shared color picker', [
            'Choose muted presets or mix a custom color in the Journal, Icon Editor, and Appearance settings.',
            'Updated controls have clearer keyboard focus and subtle hover feedback.',
        ]],
    ['7.1.9', 'Less repeat loading on game pages', [
            'Game pages can share overlapping loads of the same reviews without changing what you see.',
        ]],
    ['7.1.8', 'Lighter startup and Journal', [
            'PlayPrint prepares the profile share card separately so it doesn’t hold up opening the app.',
            'The Journal does less work to show games and entry counts in long histories.',
        ]],
    ['7.1.7', 'Less work to load Home', [
            'Home can fetch reviews from several friends together, with the same order and visibility.',
        ]],
    ['7.1.6', 'Less background work', [
            'PlayPrint skips repeat background checks when you switch back to the app.',
            'Home does less work to show your latest review, especially if you’ve written a lot of reviews.',
        ]],
    ['7.1.5', 'Shuffle reviews both ways', [
            'Swipe left for the next review or swipe right to pull the previous review back to the front.',
            'Stacks take up less room in the Home feed, with tighter spacing around the dots.',
        ]],
    ['7.1.4', 'More compact game descriptions', [
            'About the Game previews up to four lines, with a narrower, centered Read more button.',
        ]],
    ['7.1.3', 'Tidier game information', [
            'Platform icons get smaller on games with lots of platforms so details stay aligned with the cover.',
            'About the Game starts with a short preview. Tap Read more or Read less to slide the rest open or closed.',
        ]],
    ['7.1.2', 'See regularly played games', [
            'Home and profile shelves now include Playing Regularly games, marked with the purple repeat icon.',
            'Currently Playing games still come first. Regularly played games don’t become Primary or get pinned automatically.',
        ]],
    ['7.1.1', 'Cleaner review card shuffles', [
            'The card you swipe now lifts over the review above it before sliding back behind its stack.',
            'Rounded review cards show clean edges while shuffling, without a square background behind them.',
        ]],
    ['7.1.0', 'A better record of what you play', [
            'See game details, your status, scores, and key actions in a more compact layout.',
            'Mark games you return to as Playing Regularly. Each status update goes into your Journal, even if it stays off Home.',
            'Open Play Activity to My Games, tap a cover to update its status, and unpin a Journal shortcut without changing what you’re playing.',
            'Optionally report hours in a review or when you finish or drop a game. Where enough players have posted hours publicly, the game page shows average time played.',
        ]],
    ['7.0.0', 'Welcome to PlayPrint V7', [
            'Unlock achievements, earn XP and level up as you build your PlayPrint.',
            'Swipe either way to cycle through stacked reviews from the same friend, or tap to unfold the stack.',
            'Showcase your favorites and what you’re currently playing, and share your profile with a QR code.',
            'Choose where you played when writing a review or updating your play status.',
            'Discover games in a cleaner Explore, revisit recent searches, and find recommendations based on what you enjoy.',
        ]],
    ['6.12.37', 'Better game recommendations', [
            'Recommendations lean on your favorites and highly rated games, with more weight on similar gameplay and related series.',
            'Games you’ve reviewed, completed, dropped, or added to your Backlog no longer appear as new recommendations.',
            'If there isn’t enough to personalize yet, Explore shows general picks instead.',
        ]],
    ['6.12.36', 'Recent searches in Explore', [
            'Open Search to see your recent Games or Users searches, then tap one to run it again.',
            'Remove individual searches or clear a tab’s history. Your history stays on this device.',
        ]],
    ['6.12.35', 'A more focused Explore', [
            'Browse popular games, discovery categories, and recommendations in a more compact layout.',
            'Popular Reviews and Global Reviews are hidden on Explore. Reviews are still available on Home, game pages, and profiles.',
        ]],
    ['6.12.34', 'Track where you played', [
            'Choose an optional platform when you write a review or log a play update. It appears on your review, shared update, or Journal entry.',
            'PlayPrint remembers your last choice for each game edition. You can change or clear it any time.',
        ]],
    ['6.12.33', 'Smoother review stacks', [
            'Stacked reviews unfold and tuck away a little more slowly, so you can see each card move.',
        ]],
    ['6.12.32', 'More ways to discover friends’ reviews', [
            'Home shows each friend’s latest review first. Tap the edges beneath a review to deal out their other recent cards.',
            'At the end of Home, pull up or tap to reveal any reviews you haven’t opened yet, without jumping back up the feed.',
        ]],
    ['6.12.31', 'One startup animation', [
            'The startup cartridge stays centered as PlayPrint opens. Home no longer restarts the full-size animation while its feed finishes loading.',
        ]],
    ['6.12.30', 'More room on profiles', [
            'Profiles show more on the first screen, with tighter space around stats, favorites, and Currently Playing. Game covers and navigation buttons stay the same size.',
        ]],
    ['6.12.29', 'A steadier Home refresh controller', [
            'Quick straight pulls now keep the controller centered. A slow diagonal pull can still move it slightly before the cable snaps free.',
        ]],
    ['6.12.28', 'Ocarina of Time remake reviews', [
            'Existing Ocarina of Time reviews that were missing their edition now open the Nintendo Switch 2 remake. Review scores, comments, and reactions are unchanged.',
        ]],
    ['6.12.27', 'Steadier loading on Home and Explore', [
            'The Friends Are Playing and Popular shelves keep their place while game covers load, so the content below does not jump down.',
        ]],
    ['6.12.26', 'More Reliable Currently Playing', [
            'Mark a game as Playing again even if an old Playing entry is still in your Journal.',
            'Older Playing labels that can’t be verified no longer appear as current. Journal history and existing posts stay intact.',
            'Playing updates without a note still update your activity without making a separate Home post.',
        ]],
    ['6.12.25', 'Achievement Progress Safeguard', [
            'Improved game matching in Explore and on game pages without changing which reviews count toward achievements.',
        ]],
    ['6.12.24', 'More Reliable Game Covers and Discovery', [
            'Verified copies of the same game now appear together in Explore instead of taking up multiple spots.',
            'Game covers and release details can fill in without a reload. Originals, remakes, and other editions still stay separate.',
        ]],
    ['6.12.23', 'More Responsive Home Refresh', [
            'Pull Home to reveal a smaller controller. The feed follows your finger and gradually resists as the cable stretches.',
            'Feel one subtle click on supported devices when the cable disconnects. The green check appears only after a successful refresh.',
        ]],
    ['6.12.22', 'Balanced Profile Sharing Card', [
            'Profile sharing cards have more even spacing above the logo and below the stats, in the preview and saved image.',
        ]],
    ['6.12.21', 'A Smaller Explore Sort Menu', [
            'Tap the rounded sort button in Popular Reviews to choose Most Reactions or Highest Overall Score.',
        ]],
    ['6.12.20', 'Friends Are Playing Reliability', [
            'See currently playing games from friends when their activity is available, with the same covers and links.',
            'If the shelf can’t load, try again without losing the rest of your feed.',
            'Older activity that can’t be verified won’t bring removed games back.',
        ]],
    ['6.12.19', 'Smoother Browsing and Cover Loading', [
            'Return to Home and Explore without starting their initial loads over.',
            'Explore can prepare discovery shelves while the app opens and now distinguishes unavailable results from empty shelves.',
            'Game covers show a soft loading shimmer and keep their place as the image arrives.',
        ]],
    ['6.12.18', 'Home and Explore Refinements', [
            'See friends’ activity before your own on Home, without an extra Friends button.',
            'Swipe through Friends Are Playing with game covers and no Show More button.',
            'Browse tighter Explore shelves with improved cover loading.',
            'Pull the Home feed down to reveal the controller, then watch the cards slide back after refresh.',
        ]],
    ['6.12.17', 'Clearer Search with the Keyboard Open', [
            'Keep the Games and Users tabs clear of the search bar when the keyboard shifts the visible screen.',
        ]],
    ['6.12.16', 'Explore Search Polish', [
            'Keep the search bar aligned as the keyboard opens and return focus to Search when you go back.',
        ]],
    ['6.12.15', 'Explore Games and Reviews', [
            'Open Explore to see popular games, games your friends are into, and suggestions based on your tastes.',
            'Find Popular Reviews and Global Reviews together in Explore, with the same review cards and interactions.',
            'Search for games or players from the floating search bar, then return to where you left off.',
        ]],
    ['6.12.14', 'Friends Are Playing and Home Refresh', [
            'See what friends are playing on Home, grouped by game.',
            'Star a Primary Game in Play Activity to show it first on your profile.',
            'Pull down on Home to refresh the feed with a retro console animation.',
        ]],
    ['6.12.13', 'Share Play Updates', [
            'Choose whether a new play status appears in the Friends feed. Unchecking Share to Feed still saves it to Play Activity and Journal.',
            'See friends’ shared play updates and reviews together on Home, newest first.',
            'React to and comment on shared play updates, and open those interactions from notifications.',
        ]],
    ['6.12.12', 'Smoother Loading and Friend Activity', [
            'Start PlayPrint with one loading sequence, with a retry option when a connection stalls.',
            'See the PlayPrint logo on loading cartridges and a small indicator when more feed items are loading.',
            'Load Friend Activity sooner and see evenly spaced In Progress and Completed tabs.',
        ]],
    ['6.12.11', 'Profile Navigation and Carousels', [
            'Find the same profile sections in a new order.',
            'Swipe through up to eight All-Time Favorites without changing how you edit them.',
            'See games that are currently being played and open the player’s Play Activity from the carousel.',
            'Deleting a play status also removes its shared copy.',
        ]],
    ['6.12.10', 'Interface Polish', [
            'See a larger PlayPrint logo and the correct achievement count on your profile sharing card.',
            'Open Achievements to In Progress, with Completed one tap away.',
            'Dismiss the review type picker with Never Mind or the back gesture.',
            'See a brief summary of new reactions, comments, and followers by the notification bell.',
        ]],
    ['6.12.8', 'Clearer Achievement Descriptions', [
            'See what earns each achievement and how many you need for the next medal.',
        ]],
    ['6.12.7', 'Smoother Notification Dismissal', [
            'Swipe a notification off the panel, or tap Dismiss to fade it out as the list slides up.',
        ]],
    ['6.12.6', 'Notification and DevNotes Improvements', [
            'See what is new at the bell and open the related review or profile from a notification.',
            'Dismiss notifications one at a time or clear the entire list without changing the original activity.',
            'Open DevNotes without losing your place on the page.',
        ]],
    ['6.12.5', 'Find the Right Game Edition', [
            'Find games with edition terms, release years, platform names, and alternate titles.',
            'Rank editions by the details you searched for while keeping other matches available.',
        ]],
    ['6.12.4', 'Keep Game Editions Separate', [
            'Keep reviews attached to the exact game edition you selected, even when another edition has the same title.',
            'Keep game details and artwork tied to the correct edition.',
        ]],
    ['6.12.3', 'Game Artwork Recovery Fix', [
            'Recover missing covers for older saved games even when an earlier search attempt had failed.',
        ]],
    ['6.12.2', 'Game Artwork Reliability', [
            'Find game covers more reliably, including for Lethal Company and Boomerang Fu.',
            'Keep refreshed covers consistent across saved game details and the places they appear.',
        ]],
    ['6.12.1', 'A New Home for PlayPrint', [
            'PlayPrint is now officially available at playprint.app, with profile sharing links updated for the new address.',
            'Improve game details and artwork recovery when saved records are incomplete or an image stops loading.',
        ]],
    ['6.12.0', 'Achievement System Preview', [
            'Explore all achievements, player levels, XP, and collectible medals during public prelaunch testing.',
        ]],
];
export const pp635welcome = {
    '7.0.0': {
        title: 'Welcome to PlayPrint V7',
        message: [
            'Unlock achievements, earn XP and level up as you build your PlayPrint. Swipe through stacked reviews from friends right on Home.',
            'Showcase your favorites and what you’re playing, and add an optional platform to reviews and play updates.',
            'Find more games with a cleaner Explore, recent searches and recommendations shaped by what you play.',
            'Thanks for being part of PlayPrint. Tell us what’s working and what could be better.',
        ],
    },
    '6.12.0': {
        title: 'Achievement System Preview',
        message: [
            'Achievements, player levels, XP and collectible medals are now available for prelaunch testing!',
            "We're preparing for the official PlayPrint V7 release. During this testing period, some achievement behavior may receive adjustments and improvements.",
            'Please report any unexpected behavior through the feedback feature.',
        ],
    },
};
export function attachReleaseNotes() {
    root.addEventListener('click', (e) => {
        let b = e.target.closest('.pp635version');
        if (!b)
            return;
        const header = b.parentElement;
        if (!header)
            return;
        let panel = header.querySelector(':scope > .pp635notes');
        if (!panel) {
            const adjacent = header.nextElementSibling;
            if (!adjacent?.classList.contains('pp635notes'))
                return;
            panel = adjacent;
            // Keep the disclosure out of document flow so it cannot move the
            // page or change its scroll anchor when the full history expands.
            header.classList.add('pp635notesAnchor');
            header.append(panel);
        }
        const open = panel.hidden;
        panel.hidden = !open;
        b.setAttribute('aria-expanded', String(open));
        if (open && !panel.innerHTML) {
            let entry = (v) => `<article><strong>V${esc(v[0])} · ${esc(v[1])}</strong><ul>${v[2].map((t) => `<li>${esc(t)}</li>`).join('')}</ul></article>`;
            panel.innerHTML = `<strong>What's new in V${esc(pp635log[0][0])}</strong><ul>${pp635log[0][2].map((t) => `<li>${esc(t)}</li>`).join('')}</ul><details><summary>See full version history</summary>${pp635log.slice(1).map(entry).join('')}<div data-release-archive></div></details>`;
            const archive = panel.querySelector('[data-release-archive]');
            const details = archive?.parentElement;
            let loading = false;
            details?.addEventListener('toggle', async () => {
                if (!details.open || !archive || loading)
                    return;
                loading = true;
                try {
                    const { olderReleaseNotes } = await import('./release-notes-archive.js');
                    archive.innerHTML = olderReleaseNotes.map(entry).join('');
                }
                catch {
                    archive.textContent = 'Older versions unavailable. Close and reopen the history to retry.';
                    loading = false;
                }
            });
        }
    });
}
