import { reviewSession } from '../state/review-session.js';
import { tutorialFor } from './tutorial-topics.js';
import { calculatedScore } from '../domain/scoring.js';

export interface GuideTarget {
  title: string;
  copy: string;
  targets: readonly string[];
  entry?: 'home' | 'browse' | 'review' | 'profile';
  ready?: () => boolean;
  finishOnBlur?: boolean;
  prepare?: () => void;
  alternative?: string;
  search?: 'games' | 'users';
  friendsFeed?: boolean;
  unavailable?: string;
  context?: readonly [string, number];
  detail?: () => { game: string; score: string; note: string };
  section?: 'Play Activity' | 'Rankings' | 'Achievements' | 'Settings' | 'Statistics' | 'Playprint' | 'Game Shelf';
}

let initialWeights: string | undefined;
const statusOpen = () => Boolean(document.querySelector('dialog[open] .pp64states'));
const statusLauncher = '.pp642home [data-64=status]';
const reviewStarted = () => !!reviewSession.d.name && reviewSession.stage !== 'select';
export const reviewWalkthrough: readonly GuideTarget[] = [
  { title: 'Find a game', copy: 'Try searching for Ocarina of Time, or choose any game you’ve played. Check the platform and release year to select the right edition.', targets:['#gameresults [data-pickgame]','#gamesearch','#currentname','#richEditor'], entry:'review', ready:reviewStarted },
  { title: 'Category weights', copy: 'Open Weights using the balance scale. More weight gives a category more influence on detailed reviews. Adjust a weight or keep what you already have.', targets:['#imp0','[data-review-weights]','#richEditor'], context:['weights',0], entry:'review', prepare:() => { initialWeights = reviewSession.d.weights.join(','); }, ready:() => reviewSession.d.weights.join(',') !== initialWeights, alternative:'Keep as is' },
  { title: 'Review scoring', copy: 'Rate your overall experience, or choose Dive Deeper for Gameplay, Content, and Presentation. Follow the review’s Continue controls through optional bonus points to Written Review.', targets:['.questionBody .choices','.questionBody','.pp652review [data-a="expandOverall"]','.pp652review .expView','.bonusPage [data-a="bonusnext"]','#richEditor'], entry:'review', ready:() => reviewSession.stage === 'writing', context:['review',0] },
  { title: 'Written review', copy: 'Tell other players what stood out to you, or leave this blank. When you’re done typing, tap outside the editor to continue. Your draft will not be published.', targets:['#richEditor'], entry:'review', ready:() => Boolean(reviewSession.d.note?.trim()), finishOnBlur:true, alternative:'Continue without text', context:['reviewedit',0] },
  { title: 'Review preview', copy: 'Your card brings together the game, rating, and any thoughts you choose to add. This is a draft preview. It won’t publish anything.', targets:['#richEditor'], entry:'review', detail:() => {
    const provisional = calculatedScore(reviewSession.d);
    return { game: reviewSession.d.name, score: provisional === null ? 'Not rated' : provisional.toFixed(1),
      note: (reviewSession.d.note || '').trim().slice(0, 320) };
  } },
  { title: 'Understanding PlayPrint', copy: 'Published reviews build your PlayPrint and influence your personal rankings. Publishing is optional; close this guide to leave your review as a draft or publish through the normal review controls.', targets:['[data-a="draft"]','#richEditor'], entry:'review' },
];

// Selectors identify real controls. Guide text never triggers their actions.
export const guidedTour: readonly GuideTarget[] = [
  { title: 'Friends and Global', copy: 'Try Friends for activity from people you follow. Global shows public reviews from other players.', targets: ['.pp642home .pp642feedtabs','[data-shell=home][aria-current]'], entry: 'home' },
  { title: 'Find other players', copy: 'Open Explore, tap Search, then switch to Users. Open someone’s profile and choose Follow only if you want to.', targets: ['[data-651tab="Users"]','#pp651query'], entry: 'browse', search:'users', context:['friends',0] },
  { title: 'Search for a game', copy: 'In Explore, choose Games and search for a game you recently played.', targets: ['#pp651query'], entry: 'browse', search:'games', context:['explore',0] },
  { title: 'Pick the right edition', copy: 'Compare the release year and platform before opening the result. The original and a remake can have separate reviews and history.', targets: ['#pp651results','#pp651query'], entry: 'browse', search:'games', context:['editions',0] },
  { title: 'Update your status', copy: 'Tap Update Status, choose a game, and open the status editor. Nothing is posted by this guide.', targets: ['.pp64states', statusLauncher], entry: 'home', ready: statusOpen },
  { title: 'Platform and sharing', copy: 'Choose an optional platform. Share to Feed controls whether an eligible status appears on Home. If you opened the editor to practice, select Cancel before continuing. You don’t have to post.', targets: ['[data-status-share-to-feed]', '.pp64states', statusLauncher], entry: 'home', ready: () => !statusOpen() },
  { title: 'Your gaming Journal', copy: 'Go to Profile → Play Activity → Journal to revisit your status history or write a personal note.', targets: ['[data-64="tab"][data-id="Journal"]'], entry: 'profile', section:'Play Activity', context:['journal',0] },
  ...reviewWalkthrough,
  { title: 'Build your rankings', copy: 'A review you submit contributes to your PlayPrint and rankings. Open Profile and select Rankings to see your games in order.', targets: ['.v6customLibrary','.profileScreen h2'], entry: 'profile', section:'Rankings', context:['rankings',0] },
  { title: 'Make PlayPrint yours', copy: 'From Profile, explore tier lists, Game Shelf, Journal, Achievements, and your emblem editor. Come back to the Guide for any of these.', targets: ['.pp64profileHeader','[data-shell="profile"]'], entry: 'profile' },
];

// Topic targets are reviewed against the actual destination screens. A fallback
// stays within the same feature, rather than highlighting unrelated navigation.
type Route = Pick<GuideTarget, 'entry' | 'section' | 'search' | 'targets' | 'friendsFeed' | 'unavailable'>;
const routes: Record<string, readonly Route[]> = {
  home: [{entry:'home', targets:guidedTour[0]!.targets}],
  deck: [{entry:'home', friendsFeed:true, targets:['.ppHomeReviewStack'],
    unavailable:'There isn’t a stack of reviews from a friend on Home yet. The visual guide shows how it works.'}],
  notifications: [{entry:'home', targets:['[data-657bell]']}],
  explore: [{entry:'browse',search:'games',targets:['#pp651query']},{entry:'browse',search:'users',targets:['#pp651query']}],
  friends: [{entry:'browse',search:'users',targets:['#pp651query']}],
  editions: [{entry:'browse',search:'games',targets:['#pp651results','#pp651query']}],
  review: [{entry:'review',targets:reviewWalkthrough[2]!.targets}],
  reviewedit: [{entry:'review',targets:reviewWalkthrough[0]!.targets}],
  weights: [{entry:'profile',section:'Settings',targets:['[data-prefedit]','[data-v625weights]']}],
  status: [{entry:'home',targets:['.pp64states','.pp642home [data-64=status]']},
    {entry:'home',targets:['[data-status-share-to-feed]','.pp64states','.pp642home [data-64=status]']}],
  journal: [{entry:'profile',section:'Play Activity',targets:['[data-64=journalfilter]','[data-64=tab][data-id=Journal]']}],
  achievements: [{entry:'profile',section:'Achievements',targets:['.ppAchievementLevelCard','.ppAchievementCollection']}],
  emblems: [{entry:'profile',targets:['[data-64=profile]']}],
  collections: [{entry:'profile',section:'Game Shelf',targets:['[data-v6=newcol]','.v6pageTitle']}],
  rankings: [{entry:'profile',section:'Rankings',targets:['.v6customLibrary','.profileScreen h2']}],
  stats: [{entry:'profile',section:'Statistics',targets:['.profileScreen h2']}],
  fingerprint: [{entry:'profile',section:'Playprint',targets:['[data-pp63info]','.profileScreen h2']}],
  sharing: [{entry:'profile',targets:['[data-64=qr]']}],
  account: [{entry:'profile',section:'Settings',targets:['[data-privacy-info]']}],
};

export function contextualStep(topic: string, title: string, copy: string, index = 0): GuideTarget {
  const route = routes[topic]?.[index] || routes[topic]?.[0] || {targets: []};
  return { title, copy, context:[topic,index], ...route };
}

export function walkthroughForTopic(id: string): readonly GuideTarget[] {
  if (id === 'welcome') return guidedTour;
  if (id === 'review' || id === 'reviewedit') return reviewWalkthrough;
  return (tutorialFor(id)?.steps || []).map(([title, copy], index) => contextualStep(id, title, copy, index));
}
