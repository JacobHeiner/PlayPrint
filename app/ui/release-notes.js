import { esc, root } from './dom.js';
export const pp635log = [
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
    ['6.11.62', 'Reliable Social Achievement Progress', [
            'Keep new reactions and comments connected to social progress when a connection drops or you return later.',
            'Unlock post interaction milestones from the current reactions and commenters on that post.',
        ]],
    ['6.11.61', 'Automatic Social Achievement Progress', [
            'Keep received reactions and comments connected to your social progress as your account syncs.',
            'Keep public achievement displays focused on earned milestones.',
        ]],
    ['6.11.60', 'Legacy Medals and Release Date Achievements', [
            'Earn the hidden legacy medals while their independent availability settings remain open.',
            'Recognize reviews published on a game’s release date and during its following six calendar days.',
        ]],
    ['6.11.59', 'Game Metadata Recovery', [
            'Refresh reviewed game details in small batches so older saved reviews can use newly available achievement metadata.',
            'Skip game records already refreshed and resume remaining lookups on a later app start.',
        ]],
    ['6.11.58', 'Game Metadata Achievement Progress', [
            'Track genre, platform, release-era, indie, franchise, and developer milestones from available game details.',
            'Use release dates conservatively when an exact launch time is unavailable.',
        ]],
    ['6.11.57', 'Social Achievement Progress', [
            'Keep social interactions and community review information more consistent as PlayPrint syncs between accounts.',
            'Preserve review scoring and the existing progression rewards.',
        ]],
    ['6.11.56', 'Personal Achievement Progress', [
            'Track durable personal milestones across your reviews, journal, backlog, play history, collections, and profile customization.',
            'Keep local-day activity and private birth-year eligibility consistent as your account syncs between devices.',
        ]],
    ['6.11.55', 'Achievement Data Integrity Foundation', [
            'Make saved game activity and account progress more consistent when you sign in on another device.',
            'Keep unfinished achievement details private while the collection experience is being prepared.',
        ]],
    ['6.11.54', 'Achievement Collection Refinements', [
            'Find active achievement goals more easily with progress-based ordering and directional filter transitions.',
            'Browse a more compact Medal Gallery and move between every tier you have earned.',
        ]],
    ['6.11.53', 'More Meaningful Player Levels', [
            'Player levels now take longer to advance, with steady progress continuing at every level while all earned XP and achievements are retained.',
        ]],
    ['6.11.52', 'Achievement Medal Entrance Rebuild', [
            'Rebuild individual achievement medal entrances with a smooth turn and growth that settle cleanly into interactive inspection.',
        ]],
    ['6.11.51', 'Achievement Celebration Collection Polish', [
            'Keep individual medals settled after their entrance and add a rising firework-like haptic sequence on supported devices.',
            'Continue now works for grouped celebrations, then sends medals toward the collection while the app is ready to use.',
        ]],
    ['6.11.50', 'Achievement Celebration Visual Corrections', [
            'Keep earned medals still after their entrance and preserve their rounded metal edges when first opened.',
            'Fit grouped medals to the space available in the celebration, with every medal easy to inspect.',
        ]],
    ['6.11.49', 'Achievement Medal Polish', [
            'Settle individual achievement medals into place with a centered, smoothly decelerating turn.',
            'Fit grouped celebration medals to the screen and inspect each one in its own viewer.',
            'Give higher achievement tiers distinct metallic finishes and clearer angle-responsive reflections.',
        ]],
    ['6.11.48', 'Grouped Achievement Celebrations', [
            'Celebrate multiple achievements and tiers together in one adaptive medal collection.',
            'Inspect each earned medal within the group, then collect the group in one motion.',
            'Enjoy a smoother medal entrance and reliable two-sided badge rotation.',
        ]],
    ['6.11.47', 'Individual Achievement Celebrations', [
            'Celebrate individual achievement and tier unlocks with an interactive two-sided metallic medal.',
            'Keep pending celebrations synchronized and acknowledge each one once across devices.',
            'Preview medal materials and individual celebrations in the development preview settings.',
        ]],
    ['6.11.46', 'Metallic Achievement Artwork Refinement', [
            'Blend tier artwork into brushed metal badge faces while preserving the original illustrations and dark details.',
            'Give the engraved PlayPrint reverse a coordinated metallic surface with rotation-responsive reflections.',
        ]],
    ['6.11.45', 'Achievement Gallery Refinements', [
            'Group earned achievement tiers into expandable collections and inspect every collected tier.',
            'Browse earned badges in a five-column Medal Gallery with subtle entrance and metallic reflection effects.',
            'See clearer player level placement and progression around personal and public profile pictures, with a more spacious XP ring.',
        ]],
    ['6.11.43', 'Unified Metallic Achievement Badges', [
            'Give every achievement badge a consistent rounded-square shape with coordinated metallic artwork and a matching engraved reverse.',
        ]],
    ['6.11.42', 'Collectible Achievement Badges', [
            'Inspect earned achievement badges with metallic finishes and interactive front and back views.',
        ]],
    ['6.11.41', 'Player Progress and Achievements', [
            'View player levels and collected achievements from profiles, with progress toward the next milestone.',
        ]],
    ['6.11.40', 'Account Progress Sync', [
            'Keep personal account progress consistent when switching between devices.',
        ]],
    ['6.11.39', 'Game Page and Play Activity Polish', [
            'Keep Play Activity status headings compact while preserving their expandable game grids.',
            'Give game details, score cards, and actions clearer theme-consistent contrast.',
            'Keep empty personal and community scores visually consistent.',
            'Switch Community Reviews without restarting their loading state or reloading reviews.',
        ]],
    ['6.11.38', 'Play Activity and Game Page Refinements', [
            'Browse Play Activity games in compact status carousels that expand into cover grids, with personal status and history controls preserved.',
            'Use matching Activity navigation in personal and public profiles, with public activity opening first.',
            'Align game score cards and show a clear empty state when the community has no reviews.',
            'Center the Friends and All Reviews tabs within Community Reviews.',
        ]],
    ['6.11.37', 'Sharing and Public Profile Refinements', [
            'Use a consistent blue Share button across reviews, tier lists, and PlayPrint sharing controls.',
            'Keep Play Evolution centered with a sliding 1×, 2×, and 4× speed selector.',
            'Browse another player’s backlog and Play Activity through cover grids, and view their complete branded PlayPrint.',
        ]],
    ['6.11.36', 'Profile Sharing Visual Polish', [
            'Refine the profile header controls and create a themed, circular QR profile card with official PlayPrint branding.',
            'Keep the card preview, shared image, and downloaded PNG visually consistent.',
        ]],
    ['6.11.35', 'Shareable Profile Cards', [
            'Create a themed profile card with a scannable QR code, profile details, and sharing and download options.',
            'Open a shared profile link directly in PlayPrint, with existing profile visibility settings still in effect.',
        ]],
    ['6.11.34', 'My PlayPrint Refinements', [
            'Explore a more personal My PlayPrint page with a clear guide to how your reviews shape your artwork.',
            'Play, pause, replay, and adjust evolution speed from compact controls beneath your PlayPrint.',
            'Track completed, upcoming, and future formations in a clearer milestone progression.',
        ]],
    ['6.11.33', 'Tier List Sharing Refinements', [
            'Share tier lists from a floating blue button while viewing, creating, or editing a list.',
            'Save pending changes before preparing a share image, while keeping your editing session open.',
        ]],
    ['6.11.32', 'Branded Game Box Artwork', [
            'See PlayPrint branding on the spine and back of game cases when authentic back cover art is unavailable.',
        ]],
    ['6.11.31', 'Game Box Back View', [
            'Turn the case around to see the neutral back panel instead of a mirrored front cover.',
        ]],
    ['6.11.30', 'Game Box Viewer Controls', [
            'Use Front, Back, and Exit while browsing without signing in.',
        ]],
    ['6.11.29', 'Interactive Game Box Viewer', [
            'Open a physical-style game case from the game cover and rotate it to explore the front, back, spine, and sides.',
            'View a neutral back panel when back cover artwork is unavailable, and return to the game page without losing your place.',
            'See friend avatars centered correctly, and open a friend’s profile directly from their activity popup.',
        ]],
    ['6.11.28', 'Friend Game Activity', [
            'See which friends are playing, paused, recently completed, or stopped playing a game.',
            'Swipe through friend avatars and tap one to see their status and open their profile.',
        ]],
    ['6.11.27', 'Game Page Refinements', [
            'Show a calm gray dash and Not Reviewed label when you have not reviewed a game yet.',
            'Browse game community reviews from Friends or All Reviews, with the existing review interactions and loading behavior.',
            'Add games to GameShelf collections from a clearer collection picker, or create a collection directly from the game page.',
            'Find IGDB and future provider credits together in Settings.',
        ]],
    ['6.11.26', 'Rankings Navigation Cleanup', [
            'Open Rankings on one combined Tier Lists library with the automatic reviewed-games list shown only once.',
            'Open Category Rankings directly from the library and return to the same list page with in-app and device back controls.',
            'Keep list creation controls available only on your own profile and respect other players’ visibility settings.',
        ]],
    ['6.11.25', 'Tier List Editing Polish', [
            'Return an assigned game to Unassigned from its tier reassignment menu while keeping it in the list.',
            'Keep unassigned game drags cover-only and show the full game card when dragging an assigned game.',
        ]],
    ['6.11.24', 'Unified Tier Lists & Rankings', [
            'Browse automatic reviewed game rankings and custom tier lists together, with compact grid and list views.',
            'Switch between Tier Lists and Category Rankings, and choose ranking categories from a clear icon menu.',
            'Share visible reviews and tier lists, and keep long game titles readable in category rankings.',
        ]],
    ['6.11.23', 'Tier List Interaction Polish', [
            'Keep dragged game covers close to their original size throughout a move.',
            'Show Return to Tier List only within the Tier Lists area when an editing session is active.',
            'Use PlayPrint’s familiar pencil icon for changing a game’s tier.',
        ]],
    ['6.11.22', 'Tier List Drag & Drop Polish', [
            'Keep the Add Games action clearly visible in both GameShelf and Tier List Maker, including when it is disabled.',
            'Keep every custom tier list in one library and preserve independent edits without Draft labels or duplicate finish copies.',
            'Move games between tiers, reorder them, and return them to the unassigned area with edge scrolling and clear drop targets.',
        ]],
    ['6.11.21', 'Independent Tier Lists & Autosave', [
            'Create, edit, pause, and resume independent custom tier lists without overwriting unfinished work.',
            'Keep tier list changes saved locally and synchronized with clear saving status, then finish editing without a manual save step.',
            'Keep Add Games and Cancel anchored above navigation while searching long game lists in GameShelf and Tier List Maker.',
        ]],
    ['6.11.20', 'GameShelf & Custom Tier Lists', [
            'Browse GameShelf collections with compact game cover previews and clearer collection actions.',
            'Create custom tier lists from a collection and browse saved lists with previews of their actual tiers and games.',
            'Keep game selection controls visible while browsing, with a live count and clear cancel and add actions.',
        ]],
    ['6.11.19', 'Rankings & GameShelf Polish', [
            'Keep all six tier buttons in one compact row, with equal touch targets and the existing tier colors.',
            'Keep rankings, category lists, and GameShelf collections aligned across your profile and other player profiles.',
            'Fix collection toolbar icon alignment and keep rankings and collection screens within the screen width.',
        ]],
    ['6.11.18', 'Favorites Confirmation Simplified', [
            'Keep the satisfying cover snap and sweeping gleam while removing the dust and particle effects.',
        ]],
    ['6.11.17', 'Favorites Animation Polish', [
            'Make the favorites impact burst clearer and keep the gleam hidden until its smooth sweep begins.',
        ]],
    ['6.11.16', 'Favorites Confirmation Animation', [
            'Snap saved favorites into place with a brief dust burst and a soft gleam across the covers.',
        ]],
    ['6.11.15', 'Loading Screen Refinements', [
            'Show LOADING beneath the cartridge while content is on its way.',
            'Keep the cartridge animation smooth when a loading screen refreshes.',
        ]],
    ['6.11.14', 'Cartridge Loading Animation Timing', [
            'Start the cartridge loading animation just before its final bounce and insertion, while keeping the original animation loop and motion intact.',
        ]],
    ['6.11.13', 'Cartridge Loading Polish', [
            'Keep loading transitions smooth as content appears, and clear the animation as soon as its fade finishes.',
        ]],
    ['6.11.12', 'Cartridge Loading Animation', [
            'See PlayPrint’s cartridge animation while the app, community feeds, profiles, or game reviews are loading without visible content.',
            'Loaded content appears as soon as it is ready, with a brief fade from the animation.',
            'Get a clear connection message and retry option when community or game reviews cannot load.',
        ]],
    ['6.11.11', 'Smarter New Reviews & Spoiler Protection', [
            'Additional review alerts now count only reviews you have not seen, and expanded reviews keep their blue new review highlight until acknowledged.',
            'Mark a written review as containing spoilers to hide it until a viewer chooses to reveal it.',
            'Remember spoiler reviews you have already revealed on this device.',
        ]],
    ['6.11.10', 'Privacy & Visibility Redesign', [
            'Choose Private, Friends, or Public with a single control beside each privacy setting.',
            'See who can view each section at a glance. Changes save as you select them.',
        ]],
    ['6.11.9', 'Favorites Editor Polish', [
            'Swipe over covers to scroll, or hold a cover before moving it to reorder your favorites.',
            'Open the editor and scroll smoothly into view to see all eight slots.',
            'See a brighter burst of particles when you confirm your favorites.',
        ]],
    ['6.11.8', 'All-Time Favorites Redesign', [
            'Showcase up to eight games on your profile, with partial rows centered automatically.',
            'Tap a cover to open its game page. Tap Edit or hold a cover on your profile to edit your lineup.',
            'Add or remove favorites, customize covers, and hold a cover in the editor to drag it into place.',
        ]],
    ['6.11.7', 'Feed Refinements & Game Page Polish', [
            'See new review alerts for the feed you’re viewing, and find more recent reviews from the same author in Global.',
            'Tap a game’s title or cover on a review to open its game page.',
            'See full release dates and tap platform icons to identify where you can play.',
            'Tap Personal Score to open your review or Community Score to see score history.',
        ]],
    ['6.11.6', 'Recent Review Discovery', [
            'See when a friend has more recent reviews and reveal them right below their newest review.',
            'Keep your Friends feed focused by showing only your newest review.',
        ]],
    ['6.11.5', 'Review Details Refinement', [
            'Keep reactions and comments visible while the Category Breakdown is collapsed by default on review details.',
            'Expand or collapse category scores smoothly whenever you want to see the full breakdown.',
        ]],
    ['6.11.4', 'Native Back Navigation', [
            'Use your device’s back gesture or browser back button to navigate through PlayPrint.',
            'Return to previous screens and dismiss open panels more naturally.',
        ]],
    ['6.11.3', 'Review Screen Refinements', [
            'Center the calculated score and Personal Adjustment screens for easier navigation.',
            'Show red or green slider indicators as you lower or raise your adjusted score.',
            'Return to the calculated score screen from Personal Adjustment without losing your category ratings.',
        ]],
    ['6.11.2', 'Stability and Design Restoration', [
            'Restore the approved personal profile layout and remove the duplicate Currently Playing section.',
            'Load visitor reviews, play activity history, rankings, and shared collections only when their section is opened. Fetch only the latest play status for the profile header, reuse section results, deduplicate in-flight requests, and provide retry controls when a request fails.',
            'Repair visitor section retry actions and keep rankings loading states tied to the sections being retrieved.',
            'Keep review details free of the score pie chart and preserve rounded scores, category values, and Personal Adjustment breakdowns.',
            'Restore the compact review sort icon and make tier list and ranking layouts fit narrow screens.',
        ]],
    ['6.11.1', 'Profile and Sharing Refinements', [
            'Restore Tier Lists inside the combined Rankings screen and keep the original personal profile navigation.',
            'Open visitor Rankings in the colored tier list view, explore saved custom lists, and switch to All Time or Category Rankings when permitted.',
            'Use compact visitor review history with complete review details, scores, Personal Adjustment, awards, and social actions.',
            'Default sections without a saved visibility choice to Public, keep existing saved choices, and explain private or friends only sections clearly.',
            'Show complete game titles in expanded reviews and game pages while keeping compact cards ellipsized, and color the adjustment slider by direction.',
            'Deploy the included Firestore rules before using the updated sharing and visibility behavior.',
        ]],
    ['6.11', 'Your Games, Your Score', [
            'Set a Personal Adjustment after the score calculation. Category ratings and weights remain unchanged, and the final score drives overall rankings and community scores.',
            'Review details show the calculated score, adjustment, final score, and a matching score chart.',
            'Personal and public profile headers, favorites, currently playing cards, rankings, and colored shared tier lists use the same profile styling and game links.',
            'Game titles stay on one line in cards and scale responsively in review and game detail headings.',
            'Deploy the included Firestore rules before publishing adjusted reviews.',
        ]],
    ['6.10.3', 'Profile Sharing', [
            'Choose Private, Friends, or Public separately for Backlog, saved Tier Lists, Game Shelf, Reviews, and Play Activity when the updated Firestore rules are enabled.',
            'Keep existing reviews and activity public until you decide to change them. Reviews shared with Friends or kept Private stay out of public rankings and community scores.',
        ]],
    ['6.10.2', 'Backlog Visibility', [
            'Once backlog sharing is enabled in Firestore, open Settings → Privacy to choose who can see your backlog.',
            'Backlogs start private. Share with mutual friends or anyone when you’re ready.',
        ]],
    ['6.10.1', 'Find Scroll Polish', [
            'Explore and Find results sit closer to the Games and Users switcher.',
            'Find results scroll underneath the sticky controls without showing through around them.',
        ]],
    ['6.10', 'Find and Sort Polish', [
            'The Popular sort button shows the active sort icon, and its picker has a centered, theme colored Close button.',
            'Find uses a smaller Games and Users switcher with the same sliding selection as Home.',
        ]],
    ['6.9.27', 'Find and Popular Reviews', [
            'Explore sits at the top of Games, with centered Games and Users tabs and search controls that stay visible as you scroll.',
            'Popular ranks public reviews by reactions on Home and game pages. On Home, you can also sort recent reviews by category.',
            'Read how PlayPrint uses your account information under Settings → Privacy.',
        ]],
    ['6.9.26', 'Game Search and Community Scores', [
            'Find recognizable games faster with short searches, and see exact titles first as you type.',
            'Find distinct editions like Mario Kart 8 Deluxe alongside the original game.',
            'Game pages combine published reviews into one community score and score history, alongside your personal score and a community review count.',
        ]],
    ['6.9.25', 'Database Reliability', [
            'Activity sync skips unchanged posts and checks cloud-saved changes before publishing.',
            'Reactions and comment counts load as you scroll. Feeds and shared game search reuse recent results.',
            'New review alerts work without the rankings service.',
        ]],
    ['6.9.24', 'Review Breakdown and Friends Feed', [
            'See category weights on their own line and use the category breakdown in expanded feed reviews.',
            'Your personal review details show the reaction summary, and your Friends feed cards still let you react.',
            'Your reviews appear by date among the remaining Friends feed posts, labeled You posted a review.',
        ]],
    ['6.9.23', 'Review Details and Comment Previews', [
            'See reactions and comments for each review as you browse your own review history.',
            'See category weights alongside points earned in your review breakdown.',
            'Open comments from the preview card on an expanded review, with the count and rotating comment previews together.',
        ]],
    ['6.9.22', 'See Who Reacted', [
            'Tap the reaction breakdown on an expanded review to see who reacted and which emoji they used, even as a guest.',
            'Your review list shows total reactions and comments. Expand a review to see more.',
        ]],
    ['6.9.21', 'Comment Composer Alignment', [
            'The avatar and send button align with the comment field and stay in place as the field grows upward.',
        ]],
    ['6.9.20', 'Clearer Comment Send Button', [
            'The send icon is easier to see in light mode and stays visible while the comment field is empty.',
        ]],
    ['6.9.19', 'Send Feedback', [
            'Tap Feedback next to the notification bell to send a bug report, suggestion, or general comment.',
        ]],
    ['6.9.18', 'Feedback Form Preparation', [
            'Prepared an in-app feedback form with section selection and retry. The Feedback button will appear after email delivery is verified.',
        ]],
    ['6.9.17', 'Redesigned Comments', [
            'Read comments in a compact sheet and tap an avatar or username to open a profile',
            'Reply in threads that expand on demand, and edit or delete your own comments and replies',
            'Write with a growing composer that saves unfinished drafts on this device',
            'Browse newest comments first and load more when you need them',
        ]],
    ['6.9.16', 'Smarter Game Recommendations', [
            'Find personalized recommendations that learn from your reviews',
            'Discover a mix of recognizable favorites and lesser-known games, including games without PlayPrint reviews',
            'See why a game was suggested when it closely matches something you enjoyed',
            'Start a review from a centered game picker with your recent play activity',
        ]],
    ['6.9.15', 'Explore Redesign', [
            'Open five animated Explore pages from Find and browse more games as you scroll',
            'See category scores and statistics on each game card',
            'Find Hidden Gems with strong community scores and low IGDB rating counts',
        ]],
    ['6.9.14', 'Backlog Redesign', [
            'Browse compact backlog cards and refreshed covers in profile favorites',
            'Hold and drag the handle to reorder games in My Priority',
            'See play status at a glance and find relevant actions on each card',
            'Switch sorting with the new selector',
        ]],
    ['6.9.13', 'New review highlights stay visible', [
            'Blue highlights stay while you scroll or switch feed tabs',
            'Reviews you’ve had time to see clear when you leave Home or load new reviews',
            'Incoming reviews still pulse blue twice when the feed scrolls to the top',
        ]],
    ['6.9.12', 'Community feed and blue review highlights', [
            'See each friend’s latest review first, then your own latest review and older reviews from friends',
            'Browse more reviews as you scroll Global and see recent favorites ranked by likes in Popular',
            'Choose when to load new reviews and spot them with a blue highlight that pulses twice and fades as you read',
            'Switch feed tabs with a smooth slide and pick up where you left off',
        ]],
    ['6.9.11', 'A better community feed', [
            'See each friend’s latest review first, then your own latest review and older reviews from friends',
            'Browse more reviews as you scroll Global and see recent favorites ranked by likes in Popular',
            'Choose when to load new reviews and spot them with a blue highlight that fades as you read',
            'Switch feed tabs with a smooth slide and pick up where you left off',
        ]],
    ['6.9.10', 'Automatic game metadata recovery', [
            'Restore missing titles, covers, and game details using saved IGDB IDs',
            'Share recovered game details across signed-in devices',
        ]],
    ['6.9.9', 'Reliable application updates', ['Reorganized source and generated application files to keep future updates consistent', 'Added automated build and synchronization checks', 'Preserved existing reviews, scoring and discovery features']],
    ['6.9.8', 'Find and game discovery', ['Find replaces Search in navigation', 'Explore five community discovery categories', 'Live catalog search and four column cover grids in Game Shelf and Rankings']],
    ['6.9.7', 'Cleaner search relevance', ['Hide recognizable promotional browser minigames from broad searches', 'Prioritize standalone releases while preserving legitimate browser and arcade games', 'Keep exact title searches available']],
    ['6.9.6', 'Smarter game search', ['Match Roman numerals and regular numbers in game titles', 'Search by title and platform together', 'Preserve official release filters']],
    ['6.9.5', 'Official game search', ['Require recognized release classifications for search results', 'Filter previously cached unofficial or unclassified games without deleting reviews', 'Keep official originals, remakes and remasters']],
    ['6.9.4', 'Smooth navigation', ['Sliding selection highlight across the bottom navigation', 'Directional page transitions with reduced motion support']],
    ['6.9.3', 'More relevant game results', ['Exclude randomizers, fan adaptations and unofficial demos', 'Filter regional edition markers and nonstandard database categories', 'Keep legitimate original games, remakes and remasters']],
    ['6.9.2', 'Cleaner game search', ['Hide ports, expansions, fan projects and other nonstandard release types', 'Reduce duplicate titles while keeping official remakes and remasters', 'Preserve existing reviews and fuzzy search']],
    ['6.9.1', 'Reliable application updates', ['Version display and release notes stay in sync', 'Updated application files use release-specific URLs', 'Game search improvements from V6.9.0 remain included']],
    ['6.9.0', 'Smarter game search', ['Search tolerates common typos and abbreviations', 'Local and live results are combined and ranked', 'Local results remain available when live search fails']],
    [
        '6.8.9',
        'Public player profiles',
        [
            'Public profiles use the familiar personal profile layout',
            'Browse public reviews, rankings, artwork and activity without editing access',
            'Profile pictures open in a tap-to-close viewer; unpublished sections remain unavailable',
        ],
    ],
    [
        '6.8.8',
        'Animated profile status titles',
        [
            'Long game titles scroll within the existing profile status row',
            'Status icon and action stay fixed while the title moves',
            'Short titles remain still and reduced motion preferences are respected',
        ],
    ],
    [
        '6.8.7',
        'Refined home review cards',
        [
            'Larger cover artwork on community review cards',
            'Tighter spacing and slightly smaller game titles',
            'Review text and artwork align more naturally',
        ],
    ],
    [
        '6.8.6',
        'New community post highlights',
        [
            'Recent unseen posts glow blue across home feed tabs',
            'Highlights fade after viewing or scrolling past',
            'Viewed status stays on your device with no extra database usage',
        ],
    ],
    [
        '6.8.5',
        'Shared profile pictures and icons',
        [
            'Public activity and review avatars load from the account profile',
            'Profile pictures are compressed to fit Firebase limits',
            'Existing profile pictures are republished on sign in',
        ],
    ],
    [
        '6.8.4',
        'Firebase infrastructure',
        [
            'Protected database foundation for future public libraries, rankings and player statistics',
            'Reserved verified achievements and official community statistics for trusted backend operations',
            'No new personal information is published by this update',
        ],
    ],
    [
        '6.8.3',
        'Compact public review header',
        [
            'Smaller reviewer avatar, artwork and score tile',
            'Aligned two-line game title and tighter header spacing',
        ],
    ],
    [
        '6.8.2',
        'Public review details redesign',
        [
            'Personal review layout reused for public reviews',
            'Written review, reactions and comment carousel above category breakdown',
            'Weighted category wheel for reviews with contribution data',
        ],
    ],
    [
        '6.8.1',
        'Account wide tutorial progress',
        [
            'Remember acknowledged tips across devices',
            'Merge previously seen tips without losing progress',
            'Keep the existing Always show introductory tips setting',
        ],
    ],
    [
        '6.8.0',
        'Private account cloud storage',
        [
            'Load account data from Firebase at sign in',
            'Migrate existing local preferences and records',
            'Preserve local backups and detect conflicting cloud writes',
        ],
    ],
    [
        '6.7.11',
        'Guest comment access',
        [
            'Allow guests to open public comment threads and expanded reviews',
            'Keep posting, editing and deleting restricted to signed in users',
        ],
    ],
    [
        '6.7.10',
        'Shared community comments',
        [
            'Live comment counts and previews',
            'Public comment threads with profile identities',
            'Post, edit and delete your own comments',
        ],
    ],
    [
        '6.7.9',
        'Review reactions and comment previews',
        [
            'Reaction counts in expanded reviews and history',
            'Cycling local comment previews',
            'Keep compact feed unchanged',
        ],
    ],
    [
        '6.7.8',
        'Reaction gesture stability',
        [
            'Prevent browser scrolling from interrupting held reactions',
            'Keep picker open until release',
            'Preserve reaction animations',
        ],
    ],
    [
        '6.7.7',
        'Animated reactions',
        [
            'Hold and slide to select six reactions',
            'Animated selection and optional vibration',
            'Change or remove your reaction',
        ],
    ],
    [
        '6.7.6',
        'Deletion queue repair',
        [
            'Check community posts before deleting',
            'Clear completed deletion requests',
            'Preserve genuine synchronization errors',
        ],
    ],
    [
        '6.7.5',
        'Community sync diagnostics',
        ['Identify rejected posts and operations', 'Report scoring breakdown rejection details'],
    ],
    [
        '6.7.4',
        'Community publishing repair',
        [
            'Publish newest reviews first',
            'Independent post uploads and retry feedback',
            'Recover previously unpublished activity',
        ],
    ],
    [
        '6.7.3',
        'Own post reaction repair',
        ['Sync missing local posts before reacting', 'Show specific reaction error codes'],
    ],
    [
        '6.7.2',
        'Community reaction synchronization',
        [
            'Shared Like counts on community posts',
            'Firebase reaction storage across devices',
            'Foundation for the upcoming emoji picker',
        ],
    ],
    [
        '6.7.1',
        'Tier controls and update tracking',
        [
            'Larger Create New Tier button matching Update Status',
            'Back to Top arrow stays near the bottom without overlapping tier controls',
            'Updated version information and welcome notification',
        ],
    ],
    [
        '6.7.0',
        'Gaming Fingerprint statistics',
        [
            'Personal genre and game quality statistics',
            'Play history and review metrics',
            'Shared preference data with sample adjusted recommendations',
        ],
    ],
    [
        '6.6.9',
        'Discovery and review search',
        [
            'Shared search styling and horizontal game rails',
            'Review suggestions from play and review history',
            'Genre based discovery from ratings and favorites',
        ],
    ],
    [
        '6.6.8',
        'Compact feed and favorite controls',
        [
            'Dedicated review page with expanded scores',
            'Compact content driven feed layout',
            'Favorite view and edit controls with visual game search',
        ],
    ],
    [
        '6.6.7',
        'Review panels and avatar cleanup',
        [
            'Compact review cards with right aligned covers',
            'Expandable review sheet and score breakdowns',
            'Remove avatar outlines',
        ],
    ],
    [
        '6.6.6',
        'Cover artwork recovery',
        [
            'Shared cover artwork across game views and rankings',
            'Recover missing IGDB covers automatically',
            'Cover artwork in saved reviews and tier exports',
        ],
    ],
    [
        '6.6.5',
        'Game profiles and compact reviews',
        ['Game metadata and square scores', 'Community score history', 'Compact interactive review cards'],
    ],
    [
        '6.6.4',
        'Review cleanup and profile polish',
        [
            'Delete your own community reviews',
            'Synchronize review deletions',
            'Thinner avatar rings and reordered game actions',
        ],
    ],
    [
        '6.6.3',
        'Welcome to PlayPrint',
        ['Animated first launch introduction', 'Focused scoring preference setup', 'Home opens by default'],
    ],
    [
        '6.6.2',
        'Game identity and discovery',
        ['Distinct IGDB releases', 'Game discovery and action buttons', 'Elastic scrolling and artwork polish'],
    ],
    [
        '6.6.1',
        'Smarter game search',
        [
            'Compact cover and metadata results',
            'Loading feedback and consistent search',
            'Filtered official releases via IGDB',
        ],
    ],
    [
        '6.6.0',
        'Live game search',
        [
            'Dedicated Firebase project',
            'IGDB live search and cover artwork',
            'Live search in review, favorites, backlog and Games',
        ],
    ],
    [
        '6.5.8',
        'Interface refinements',
        [
            'Smaller feed avatars and flat score boxes',
            'Compact Dev version pill',
            'Expandable icon color selectors and 130 colors',
            'Floating icon editor actions',
            'Restored automatic update popup',
        ],
    ],
    [
        '6.5.7',
        'Notification center and interaction polish',
        [
            'Bell and follower notifications',
            'Larger like burst and comment animation',
            'Compact cards and editor selection indicators',
        ],
    ],
    [
        '6.5.6',
        'Feed cards and backlog',
        [
            'Compact review cards and expanded reading',
            'Backlog controls and four status buttons',
            'Review score and wording polish',
        ],
    ],
    [
        '6.5.5',
        'Feed motion and app icon',
        ['Animated feed tabs and card momentum', 'More padding around the home screen icon'],
    ],
    [
        '6.5.4',
        'Game profiles and branding',
        [
            'Game cover search and dedicated profiles',
            'Four favorites and cleaner profile',
            'Refined logo and web app icons',
        ],
    ],
    ['6.5.3', 'Game metadata', ['RAWG metadata in Search and Review', 'Secure scheduled metadata refresh']],
    [
        '6.5.2',
        'Community and interface',
        [
            'Global feed and shared game catalog',
            'Centered popups and review cards',
            'Avatar editor and muted palette',
        ],
    ],
    ['6.5.1', 'User discovery', ['Search registered users and follow accounts', 'Log Out moved to Settings']],
    [
        '6.5.0',
        'Accounts and authentication',
        [
            'Firebase sign in and guest browsing',
            'Persistent sessions and profile logout',
            'Account separated local data',
        ],
    ],
    ['6.4.8', 'Journal button patch', ['Fixed floating journal button positioning']],
    ['6.4.7', 'Shimmer patch', ['Fixed floating button shimmer clipping']],
    ['6.4.6', 'Pin animation and card contrast', ['Animated journal pins', 'Theme-aware card backgrounds']],
    [
        '6.4.5',
        'Journal and avatar polish',
        [
            'Image and icon editors',
            'Journal colors, titles and pinned games',
            'Shared status notes, likes and comments',
        ],
    ],
    [
        '6.4.4',
        'Avatar and journal refinement',
        ['Expanded avatar editor', 'Activity cards and contextual buttons', 'Journal book and list views'],
    ],
    [
        '6.4.3',
        'Feed and profile navigation',
        [
            'Inline feed announcements and floating status button',
            'Profile bio and timely status',
            'Open exact reviews from the feed',
        ],
    ],
    [
        '6.4.2',
        'Interface and touch polish',
        ['Pinch zoom and avatar feedback', 'Community-first feed and activity navigation', 'GameShelf cleanup'],
    ],
    [
        '6.4.1',
        'Activity and avatar polish',
        ['Subtle status indicators', 'Edit and delete activity', 'Crop and draw on profile images'],
    ],
    [
        '6.4',
        'Profile and Play Activity',
        ['Custom profiles and avatars', 'Play statuses, history and journals', 'Personal home feed'],
    ],
    [
        '6.3.11',
        'Review Chart Polish',
        ['Review charts show unearned points in gray', 'Clearer Quick Review score button'],
    ],
    [
        '6.3.10',
        'Final Review Polish',
        [
            'Quick bonus counter and star animations',
            'Review selection, exit confirmation and share contrast',
            'Updated PlayPrint milestone names',
        ],
    ],
    [
        '6.3.9',
        'Review flow refinement',
        [
            'Quick and Detailed review choices',
            'Quick review bonus points and missing score navigation',
            'Completion screen image sharing',
        ],
    ],
    [
        '6.3.8',
        'Botanical Evolution',
        [
            'Outside to inside floral development',
            'Distinct petal families and luminous center',
            'Continuous review driven enrichment',
        ],
    ],
    [
        '6.3.7',
        'Floral artwork refinement',
        [
            'More defined floral geometry',
            'Richer colors and luminous particle clusters',
            'Distinct overlapping milestone layers',
        ],
    ],
    ['6.3.6', 'Artwork rendering fix', ['Restored PlayPrint artwork rendering']],
    [
        '6.3.5',
        'Evolution and version history',
        [
            'Continuous additive PlayPrint playback',
            'More visible waves and luminous particles',
            'Version dropdown and centered scroll arrow',
        ],
    ],
    [
        '6.3.4',
        'Visual polish',
        ['Profile spacing', 'Underwater motion and simpler fingerprint', 'Removed fullscreen'],
    ],
    ['6.3.3', 'Interface refinements', ['Review details and icons', 'Unified sharing and playback controls']],
    [
        '6.3.2',
        'Artwork and review redesign',
        [
            'Mathematical artwork and responsive layouts',
            'Review history and category breakdown',
            'Draft deletion',
        ],
    ],
    ['6.3.1', 'Interface corrections', ['Tier Maker controls and sharing', 'Theme contrast']],
    ['6.3', 'Living PlayPrint', ['Personal artwork DNA and milestone evolution']],
    [
        '6.2.7',
        'Review navigation',
        ['Automatic guided navigation and missing scores', 'Review editor and tips'],
    ],
    ['6.2.6', 'Sharing', ['Tier list image preview and sharing']],
    ['6.2.5', 'Drafts and preferences', ['Tier list drafts and scoring preferences']],
    ['6.2.4', 'Tier Maker', ['Dedicated editor and introductory tips']],
    ['6.2.3', 'Review layouts', ['Guided and Expanded review modes']],
    ['6.2.2', 'Tier navigation', ['Sticky header refinements']],
    ['6.2.1', 'Tier headers', ['Sticky tier header adjustments']],
    ['6.2', 'Rankings polish', ['Drag and drop and responsive shelves']],
    ['6.1', 'Ranking system', ['Custom tiers and collections']],
    ['6.0', 'Profile expansion', ['Profile navigation and game library']],
    ['5.x', 'Review foundation', ['Weighted scoring, categories and bonus points']],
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
            panel.innerHTML = `<strong>What's new in V${esc(pp635log[0][0])}</strong><ul>${pp635log[0][2].map((t) => `<li>${esc(t)}</li>`).join('')}</ul><details><summary>See full version history</summary>${pp635log.slice(1).map(entry).join('')}</details>`;
        }
    });
}
