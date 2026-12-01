import { esc, root } from './dom.js';
export const pp635log = [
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
            'Once backlog sharing is enabled in Firestore, open Settings â†’ Privacy to choose who can see your backlog.',
            'Backlogs start private. Share with mutual friends or anyone when youâ€™re ready.',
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
            'Read how PlayPrint uses your account information under Settings â†’ Privacy.',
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
            'Reviews youâ€™ve had time to see clear when you leave Home or load new reviews',
            'Incoming reviews still pulse blue twice when the feed scrolls to the top',
        ]],
    ['6.9.12', 'Community feed and blue review highlights', [
            'See each friendâ€™s latest review first, then your own latest review and older reviews from friends',
            'Browse more reviews as you scroll Global and see recent favorites ranked by likes in Popular',
            'Choose when to load new reviews and spot them with a blue highlight that pulses twice and fades as you read',
            'Switch feed tabs with a smooth slide and pick up where you left off',
        ]],
    ['6.9.11', 'A better community feed', [
            'See each friendâ€™s latest review first, then your own latest review and older reviews from friends',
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
            'Recover missing IGÍ:òÚ$z{-®éÜj×eturn;
            refreshBonus(k, b);
            return;
        }
        if (b.dataset.format) {
            let scroll = window.scrollY;
            root.querySelector('#richEditor')?.focus({ preventScroll: true });
            let cmd = b.dataset.format;
            if (cmd === 'createLink') {
                let selection = getSelection();
                if (!selection || selection.isCollapsed) {
                    alert('Select the text you want to link first.');
                    return;
                }
                let range = selection.getRangeAt(0).cloneRange(), url = prompt('Enter URL (https://â€¦)');
                if (!url)
                    return;
                let href = safeLink(url);
                if (!href) {
                    alert('Enter a valid HTTP or HTTPS URL.');
                    return;
                }
                selection.removeAllRanges();
                selection.addRange(range);
                document.execCommand(cmd, false, href);
            }
            else {
                let states = ['bold', 'italic', 'underline'].map((c) => [c, document.queryCommandState(c)]);
                document.execCommand(cmd, false, null);
                if (cmd === 'insertUnorderedList' && getSelection()?.isCollapsed)
                    for (let [c, on] of states)
                        if (document.queryCommandState(c) !== on)
                            document.execCommand(c, false, null);
            }
            window.scrollTo(0, scroll);
            b.classList.add('toolflash');
            setTimeout(() => b.classList.remove('toolflash'), 250);
            refreshTools();
            let ed = root.querySelector('#richEditor');
            reviewSession.d.richNote = cleanRich(ed.innerHTML);
            reviewSession.d.note = ed.innerText;
            saveDraft();
            return;
        }
        if (b.dataset.r !== undefined) {
            let n = +b.dataset.r;
            if (reviewSession.stage === 'group' && !detailView() && reviewSession.d.expanded[reviewSession.g]) {
                if (reviewSession.d.details[reviewSession.g].some((v) => v !== null) &&
                    !confirm('Use a single rating for this category instead? Your detailed ratings will be retained if you expand again.'))
                    return;
                reviewSession.d.expanded[reviewSession.g] = false;
            }
            set(k, n);
            normalize(reviewSession.d);
            reviewSession.warning = false;
            update(rect, n, colors[n], false);
            queueAdvance();
            return;
        }
        if (b.dataset.primaryjump !== undefined) {
            let i = +b.dataset.primaryjump;
            if (reviewSession.stage === 'group' && i !== reviewSession.g) {
                reviewSession.settings = false;
                move(() => visitGroup(i));
            }
            return;
        }
        if (b.dataset.j !== undefined) {
            move(() => (reviewSession.d.cursor[reviewSession.g] = +b.dataset.j));
            return;
        }
        if (b.dataset.remove !== undefined) {
            delete reviewSession.d.awards[b.dataset.remove];
            reviewSession.warning = false;
            sync();
            return;
        }
        if (b.dataset.edit !== undefined) {
            reviewSession.g = +b.dataset.edit;
            reviewSession.stage = 'group';
            sync('enter');
            return;
        }
        if (b.dataset.open !== undefined) {
            reviewSession.d = JSON.parse(JSON.stringify(reviewLibrary.library.find((x) => x.id === b.dataset.open)));
            navigation.page = 'review';
            reviewSession.stage = 'writing';
            reviewSession.settings = false;
            sync();
            return;
        }
        if (b.dataset.delete !== undefined) {
            let id = b.dataset.delete;
            writePref('playprint.deletedReviewIds', [
                ...new Set([...readPref('playprint.deletedReviewIds', []), id]),
            ]);
            reviewLibrary.library = reviewLibrary.library.filter((x) => x.id !== id);
            persist();
            community.scheduleFeedSync?.();
            if (navigation.page === 'reviewdetail')
                navigation.page = 'library';
            render();
            return;
        }
        switch (a) {
            case 'reviewback':
                if (expActive() && !reviewSession.settings) {
                    if (reviewSession.d.ppNewFlow) {
                        reviewSession.stage = 'overall';
                        reviewSession.d.deep = false;
                        reviewSession.d.reviewLayout = 'guided';
                    }
                    else {
                        reviewSession.d.reviewLayout = 'guided';
                        reviewSession.stage = 'overall';
                    }
                    sync();
                    break;
                }
                if (reviewSession.settings) {
                    reviewSession.settings = false;
                    sync();
                    break;
                }
                if (reviewSession.stage === 'writing') {
                    if ((reviewSession.d.ppNewFlow && !reviewSession.d.deep) ||
                        activeKeys(reviewSession.d).some((k) => val(k) === 5)) {
                        reviewSession.stage = 'bonus';
                        sync();
                        break;
                    }
                    reviewSession.stage = reviewSession.d.deep ? 'group' : 'overall';
                    reviewSession.g = 2;
                    sync();
                    break;
                }
                if (reviewSession.stage === 'bonus') {
                    reviewSession.stage = reviewSession.d.deep ? 'group' : 'overall';
                    reviewSession.g = reviewSession.d.deep ? 2 : 0;
                    sync();
                    break;
                }
                if (reviewSession.stage === 'overall') {
                    reviewSession.stage = 'select';
                    sync();
                    break;
                }
                if (reviewSession.stage === 'group' && !detailView() && reviewSession.g === 0) {
                    reviewSession.stage = 'overall';
                    sync();
                    break;
                }
                a = 'back';
            case 'back':
                if (detailView() && reviewSession.d.cursor[reviewSession.g] > 0)
                    move(() => reviewSession.d.cursor[reviewSession.g]--);
                else if (detailView() && reviewSession.d.ppNewFlow) {
                    if (reviewSession.g > 0)
                        move(() => {
                            reviewSession.g--;
                            reviewSession.d.cursor[reviewSession.g] = 5;
                        });
                    else {
                        reviewSession.stage = 'overall';
                        reviewSession.d.deep = false;
                        sync('enter');
                    }
                }
                else if (detailView())
                    collapseMotion(collapseDetail);
                else if (reviewSession.g > 0)
                    move(() => {
                        reviewSession.g--;
                        if (detailView())
                            reviewSession.d.cursor[reviewSession.g] = 5;
                    });
                break;
            case 'backbonus':
                enterBonus();
                if (reviewSession.stage === 'writing') {
                    reviewSession.stage = reviewSession.d.deep ? 'group' : 'overall';
                    reviewSession.g = 0;
                }
                sync('enter');
                break;
            case 'bonusnext':
                reviewSession.stage = 'writing';
                sync('enter');
                window.scrollTo(0, 0);
                break;
            case 'star':
                if (reviewSession.d.awards[k]) {
                    delete reviewSession.d.awards[k];
                    update();
                    return;
                }
                if (bonus(reviewSession.d) >= 2) {
                    reviewSession.warning = true;
                    render();
                    return;
                }
                reviewSession.d.awards[k] = 1;
                update(rect, 16, '#efbb29', true);
                flyStar(rect);
                queueAdvance();
                return;
            case 'na':
                if (reviewSession.stage === 'group' && !detailView() && reviewSession.d.expanded[reviewSession.g]) {
                    if (reviewSession.d.details[reviewSession.g].some((v) => v !== null) &&
                        !confirm('Exclude this category instead? Your detailed ratings will be retained if you expand again.'))
                        return;
                    reviewSession.d.expanded[reviewSession.g] = false;
                }
                set(k, val(k) === 'NA' ? null : 'NA');
                normalize(reviewSession.d);
                update(rect, val(k) === 'NA' ? 5 : 0, '#888', false);
                if (val(k) === 'NA')
                    queueAdvance();
                return;
            case 'dismiss':
                reviewSession.warning = false;
                sync();
                break;
            case 'weights':
                reviewSession.settings = !reviewSession.settings;
                sync();
                break;
            case 'resetweights':
                reviewSession.d.weights = [...reviewSession.profileWeights];
                sync();
                break;
            case 'expandOverall':
                commitOverall(rect, () => {
                    reviewSession.d.deep = true;
                    reviewSession.stage = 'group';
                    reviewSession.g = 0;
                    if (reviewSession.d.ppNewFlow) {
                        reviewSession.d.expanded = [true, true, true];
                        reviewSession.d.collapsed = [false, false, false];
                        reviewSession.d.detailDefault = true;
                        reviewSession.d.reviewLayout = expDefault() ? 'expanded' : 'guided';
                        reviewSession.d.quickBonus = 0;
                    }
                    else if (expDefault())
                        expEnable();
                    normalize(reviewSession.d);
                    sync('main');
                });
                break;
            case 'expand':
                openDetail();
                normalize(reviewSession.d);
                sync('sub');
                break;
            case 'collapse':
                collapseMotion(collapseDetail);
                break;
            case 'nextdetail':
                if (reviewSession.d.cursor[reviewSession.g] < 5)
                    move(() => reviewSession.d.cursor[reviewSession.g]++);
                else if (reviewSession.d.details[reviewSession.g].includes(null)) {
                    reviewSession.d.cursor[reviewSession.g] = reviewSession.d.details[reviewSession.g].indexOf(null);
                    reviewSession.notice = 'Rate or exclude the remaining categories.';
                    sync();
                }
                else
                    next();
                break;
            case 'nextgroup':
                next();
                break;
            case 'finish':
                commitOverall(rect, () => {
                    reviewSession.d.deep = false;
                    enterBonus();
                    sync('enter');
                });
                break;
            case 'editreview':
                reviewSession.stage = reviewSession.d.deep ? 'group' : 'overall';
                reviewSession.g = 0;
                sync('enter');
                break;
            case 'submitreview':
                if (!complete()) {
                    ppMissing(true);
                    return;
                }
                if (!reviewSession.d.name.trim() || score(reviewSession.d) === null)
                    return;
                let match = gameFor(reviewSession.d.name);
                reviewSession.d.name = match?.name || reviewSession.d.name.trim();
                reviewSession.d.gameId = match?.id || 'custom:' + canonical(reviewSession.d.name);
                reviewSession.d.id =
                    reviewSession.d.id || globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random();
                reviewSession.d.saved = reviewLibrary.library.find((x) => x.id === reviewSession.d.id)?.saved || Date.now();
                reviewSession.stage = 'calculating';
                sync('enter');
                window.scrollTo(0, 0);
                {
                    const id = reviewSession.d.id;
                    setTimeout(() => {
                        if (reviewSession.stage !== 'calculating' || reviewSession.d.id !== id)
                            return;
                        reviewSession.stage = 'confirm';
                        sync('enter');
                        tallyCalculatedScore();
                    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 600);
                }
                break;
            case 'acceptscore':
                reviewSession.d.personalAdjustment = 0;
                persistConfirmedReview();
                break;
            case 'adjustscore':
                if (typeof reviewSession.d.personalAdjustment !== 'number')
                    reviewSession.d.personalAdjustment = 0;
                reviewSession.stage = 'adjust';
                sync('enter');
                break;
            case 'resetadjust':
                reviewSession.d.personalAdjustment = 0;
                sync();
                break;
            case 'confirmadjust':
                persistConfirmedReview();
                break;
            case 'donefinal': {
                let id = reviewSession.d.id;
                navigation.page = 'library';
                reviewSession.stage = 'select';
                reviewSession.d = blank();
                reviewLibrary.sort = 'score';
                render();
                arrival(id);
                break;
            }
            case 'draft':
                saveDraft();
                navigation.page = 'profile';
                render();
                break;
            case 'discarddraft':
                if (confirm('Discard this draft?')) {
                    writePref('playprint.draft.v1', null);
                    reviewSession.d = blank();
                    reviewSession.stage = 'select';
                    sync();
                }
                break;
            case 'journal':
                journalState.journalOpen = !journalState.journalOpen;
                b.setAttribute('aria-expanded', String(journalState.journalOpen));
                let host = root.querySelector('#journalHost');
                if (journalState.journalOpen) {
                    host.innerHTML = journalView();
                    host.classList.remove('collapseMotion');
                    host.classList.add('reveal');
                }
                else {
                    host.classList.add('collapseMotion');
                    setTimeout(() => {
                        if (!journalState.journalOpen)
                            host.innerHTML = '';
                        host.classList.remove('collapseMotion', 'reveal');
                    }, 300);
                }
                break;
            case 'journaladd': {
                let t = root.querySelector('#journalText').value.trim();
                if (t) {
                    journalState.journalEntries.push({ gameId: gameKey(reviewSession.d), time: Date.now(), text: t });
                    writePref('playprint.journal.v1', journalState.journalEntries);
                    root.querySelector('#journalHost').innerHTML = journalView();
                }
                break;
            }
            case 'library':
                navigation.page = 'library';
                render();
                break;
            case 'review':
                navigation.page = 'review';
                sync();
                break;
            case 'new':
                writePref('playprint.draft.v1', null);
                reviewSession.d = blank();
                navigation.page = 'review';
                reviewSession.stage = 'select';
                reviewSession.g = 0;
                reviewSession.settings = false;
                reviewSession.warning = false;
                sync();
                break;
        }
    });
    root.addEventListener('input', (e) => {
        const slider = e.target.closest('#personalSlider');
        if (!slider || reviewSession.stage !== 'adjust')
            return;
        const calculated = Math.round(calculatedScore(reviewSession.d) ?? 0);
        const final = Number(slider.value);
        const adjustment = final - calculated;
        reviewSession.d.personalAdjustment = adjustment;
        const output = root.querySelector('#personalFinal');
        const delta = root.querySelector('#personalDelta');
        if (output)
            output.firstChild.textContent = `${final}% `;
        if (delta) {
            delta.textContent = `${adjustment > 0 ? '+' : ''}${adjustment}`;
            delta.classList.toggle('positive', adjustment > 0);
            delta.classList.toggle('negative', adjustment < 0);
        }
        const neutral = root.querySelector('#personalNeutral');
        const segment = root.querySelector('#personalSegment');
        if (neutral)
            neutral.style.width = `${Math.min(final, calculated)}%`;
        if (segment) {
            segment.style.left = `${Math.min(final, calculated)}%`;
            segment.style.width = `${Math.abs(final - calculated)}%`;
        }
    });
}
