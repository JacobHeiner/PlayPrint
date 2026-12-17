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
            ['Go forward or back', 'Swipe left on a stack to see the next review from that person, or swipe right for the previous one. Tap a dot to jump to that card, or hold and drag along the dots to fan out the stack.'],
            ['Read one review or open the stack', 'Tap the front review to open it. Tap the stack edges to expand it. If a red tab appears after the fifth review, pull it left to keep reading in that person’s review library.'],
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
            ['Create a layered emblem', 'Choose an outline or filled icon and add up to four shapes. Drag, resize, and rotate the selected shape in the preview. Use the layer controls to reorder it. Select Use Emblem, then save your profile.'],
            ['Fine-tune a shape', 'Open Move for small adjustments to position, size, or rotation. Reset restores the selected shape’s position and transform. The X closes the controls without undoing edits.'],
        ],
    },
    {
        id: 'explore', title: 'Finding games and players', group: 'Getting started', steps: [
            ['Browse or search', 'Use Explore to browse popular and recommended games. Tap the search bar for a specific game or edition. Recent game searches are available in the Games tab.'],
            ['Discover other players', 'Switch to Users. With no query you can browse Discover Players. Type a username to search directly, even for someone you already follow.'],
        ],
    },
    {
        id: 'collections', title: 'Managing the Game Shelf and Backlog', group: 'Your profile', steps: [
            ['Keep a list of games to try', 'From a game page, use Backlog to save it for later. Open Backlog from Profile to organize games you want to play.'],
            ['Make your own collection', 'Use Game Shelf for themed collections. Create a collection, name it, and add games you want to keep together.'],
        ],
    },
    {
        id: 'rankings', title: 'Creating rankings and tier lists', group: 'Your profile', steps: [
            ['See your reviewed games in order', 'Open Rankings from Profile. Your saved review scores determine your automatic tier list.'],
            ['Build a custom tier list', 'Choose Create Tier List to arrange games yourself. Custom tiers do not change your review scores.'],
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
            ['See it change over time', 'New reviews shape your PlayPrint. As you reach review milestones, it develops new petals and patterns. Find it on your profile.'],
        ],
    },
    {
        id: 'friends', title: 'Finding and following friends', group: 'Getting started', steps: [
            ['Look up another player', 'Open Explore → Search → Users. Open the player’s profile to see their public activity. Follow a player only if you want their updates in Friends.'],
        ],
    },
    {
        id: 'editions', title: 'Identifying game editions', group: 'Getting started', steps: [
            ['Check a game before using it', 'Search with the game name, release year, or platform. Open the edition you played so your activity and review apply to that specific release.'],
        ],
    },
    {
        id: 'reviewedit', title: 'Writing and editing reviews', group: 'Reviews', steps: [
            ['Write about a game you played', 'Open Review to choose a game and start a draft. Use the edit action on a review you’ve saved to revise it. You do not need to publish to try the editor.'],
        ],
    },
    {
        id: 'weights', title: 'Adjusting review weights', group: 'Reviews', steps: [
            ['Look for the balance scale', 'Open Scoring Preferences in Settings for your default weights. Use the balance scale inside a review to change weights for that game only. Category ratings stay separate from weights.'],
        ],
    },
    {
        id: 'sharing', title: 'Sharing your PlayPrint', group: 'Your profile', steps: [
            ['Choose what to share', 'Use the Share action on an eligible profile or ranking. Check its audience before sending it. The guide never shares anything for you.'],
        ],
    },
    {
        id: 'account', title: 'Account settings and privacy', group: 'Your profile', steps: [
            ['Manage account visibility', 'Open Profile and Settings. Use Privacy to review who can see your activity and collections.'],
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
