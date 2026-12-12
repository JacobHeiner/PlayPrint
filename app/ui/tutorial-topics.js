export const tutorialTopics = [
    {
        id: 'welcome', title: 'Welcome to PlayPrint', group: 'Getting started', steps: [
            ['Find your next game', 'Open Explore to browse games or search for a specific title. Switch to Users to find people to follow.'],
            ['Make it yours', 'Review a game to start building your rankings. Track what you’re playing, save favorites, and give your profile an emblem.'],
            ['Keep up with friends', 'Home puts people you follow first. Share an update when you want it in the feed, or keep your play history in the Journal.'],
        ],
    },
    {
        id: 'home', title: 'Making Home yours', group: 'Getting started', steps: [
            ['Find the people you want to see', 'Use Explore → Search → Users to follow friends. Home brings their reviews and shared play updates together.'],
            ['Catch up at your pace', 'Tap a review to read it. Swipe a stack to browse one friend’s reviews, or expand it to see more. Pull down at the top to refresh the feed.'],
        ],
    },
    {
        id: 'review', title: 'How review scores work', group: 'Reviews', steps: [
            ['Start with your overall experience', 'Rate the game from 0 to 5. A quick review multiplies that rating by 20 for its base score. Any bonus points you award count toward the calculated score.'],
            ['Give detailed categories more or less weight', 'Dive Deeper lets you rate Gameplay, Content, and Presentation. Higher weights give a category more influence. If all three are set to zero, they count equally. Use Scoring Preferences for just this review or set your defaults in Settings.'],
            ['How the detailed score is calculated', 'A category’s weight is shared across its six parts when you expand it. PlayPrint divides the weighted points you earned by the applicable weights, then scales the result to 100. “Not relevant / No opinion” excludes that rating, not a zero. You can award up to two bonus points.'],
            ['Use the detail that fits the game', 'Rate a category as a whole or open its individual parts. In the detailed layout, rate or exclude each question before continuing. Adding a written review is optional.'],
            ['Keep the score or adjust it', 'At Your Calculated Score, accept the score or choose Adjust My Score. The slider lets you pick a whole-number final score from 0 to 100 without changing the category ratings. Accepting without an adjustment rounds the calculated score and caps it at 100.'],
            ['Find it again in Rankings', 'The final score is your overall rating and is used in Rankings. The review still shows the calculated score and personal adjustment separately. A custom tier list is organized by you.'],
        ],
    },
    {
        id: 'status', title: 'Play statuses and platforms', group: 'Your profile', steps: [
            ['Log where you are in a game', 'Choose Status on a game page to log where you are. Add your platform if you want. Playing Regularly is useful for games you come back to, without making them your Primary Game.'],
            ['Decide what goes into the feed', 'Share to Feed controls whether the update appears on Home. Play Activity keeps your status history; the visibility of shared activity is managed under Privacy in Settings.'],
        ],
    },
    {
        id: 'journal', title: 'Using the Journal', group: 'Your profile', steps: [
            ['Keep the notes that matter', 'Open Profile → Play Activity → Journal. Written notes and play history share the same chronological list. Use the pencil on an entry for its editing options.'],
            ['Color, bookmarks, and privacy', 'Choose a preset or custom color on a written entry. Bookmark either kind of entry to find it again with the Bookmarked filter. Bookmarks are private. Share to Feed and activity visibility are separate controls.'],
        ],
    },
    {
        id: 'deck', title: 'Browsing review stacks', group: 'Getting started', steps: [
            ['Go forward or back', 'Swipe left on a stack to see the next review from that person, or swipe right for the previous one. The dots show where you are in the stack.'],
            ['Read one review or open the stack', 'Tap the front review to open it. Tap the stack edges to expand it. At the end of Home, pull up or use the button to reveal more unseen reviews when there are any.'],
        ],
    },
    {
        id: 'achievements', title: 'Achievements and XP', group: 'Your profile', steps: [
            ['See what you’ve earned', 'Open Achievements from your profile to see unlocked badges and check your progress. An achievement’s description tells you what counts toward it.'],
            ['Build your PlayPrint', 'Reviews and other eligible activity earn XP and help you level up. Your level appears beside your profile identity.'],
        ],
    },
    {
        id: 'emblems', title: 'Photos and emblems', group: 'Your profile', steps: [
            ['Pick a photo or build an emblem', 'Tap your avatar on Profile, then choose Edit Photo or Edit Emblem. You can switch back to your saved photo without cropping it again.'],
            ['Create a layered emblem', 'Choose an outline or filled icon, then optionally add a second layer. Use the sliders or drag in the preview to position the selected layer. Swap Order changes which one is in front. Save Profile to apply it.'],
        ],
    },
    {
        id: 'explore', title: 'Finding games and players', group: 'Getting started', steps: [
            ['Browse or search', 'Use Explore to browse popular and recommended games. Tap the search bar for a specific game or edition. Recent game searches are available in the Games tab.'],
            ['Discover other players', 'Switch to Users. With no query you can browse Discover Players. Type a username to search directly, even for someone you already follow.'],
        ],
    },
    {
        id: 'collections', title: 'Backlog, Game Shelf, and tier lists', group: 'Your profile', steps: [
            ['Keep a list of games to try', 'From a game page, use Backlog to save it for later. Open Backlog from Profile to organize games you want to play.'],
            ['Make your own collection', 'Use Game Shelf for themed collections. Open Rankings to compare your reviewed games or build a custom tier list.'],
        ],
    },
    {
        id: 'stats', title: 'Reading your statistics', group: 'Your profile', steps: [
            ['Look for patterns in your reviews', 'Open Statistics from Profile to explore what you play and which parts of games you tend to rate highly.'],
            ['Manage what people can see', 'You can change who sees your statistics in Settings → Privacy.'],
        ],
    },
    {
        id: 'fingerprint', title: 'Your PlayPrint', group: 'Your profile', steps: [
            ['A fingerprint of your gaming taste', 'My PlayPrint is a visual fingerprint shaped by your reviews, scores, and gaming preferences.'],
            ['See it change over time', 'Review more games to see your PlayPrint evolve. Find it on your profile.'],
        ],
    },
    {
        id: 'notifications', title: 'Notifications', group: 'Getting started', steps: [
            ['See what happened', 'Tap the bell to open your notifications. You can catch up on social activity and follow someone back when that action appears.'],
            ['Keep the list useful', 'Dismiss a notification when you’re done with it, or use Clear All in the list. Dismissing a notice doesn’t undo the interaction.'],
        ],
    },
];
export function tutorialFor(id) {
    return tutorialTopics.find(topic => topic.id === id);
}
