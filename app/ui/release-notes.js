import { esc, root } from './dom.js';
export const pp635log = [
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
   …3217 tokens truncated…       'Preserve reaction animations',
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
export function attachReleaseNotes() {
    root.addEventListener('click', (e) => {
        let b = e.target.closest('.pp635version');
        if (!b)
            return;
        let panel = b.parentElement.nextElementSibling;
        if (!panel?.classList.contains('pp635notes'))
            return;
        let open = panel.hidden;
        panel.hidden = !open;
        b.setAttribute('aria-expanded', String(open));
        if (open && !panel.innerHTML) {
            let entry = (v) => `<article><strong>V${esc(v[0])} · ${esc(v[1])}</strong><ul>${v[2].map((t) => `<li>${esc(t)}</li>`).join('')}</ul></article>`;
            panel.innerHTML = `<strong>What's new in V${esc(pp635log[0][0])}</strong><ul>${pp635log[0][2].map((t, i) => `<li>${esc(t)}</li>`).join('')}</ul><details><summary>See full version history</summary>${pp635log.slice(1).map(entry).join('')}</details>`;
        }
    });
}
