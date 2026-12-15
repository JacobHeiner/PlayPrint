export interface GuideTarget {
  title: string;
  copy: string;
  targets: readonly string[];
  entry?: 'home' | 'browse' | 'review' | 'profile';
  section?: 'Play Activity' | 'Rankings' | 'Achievements' | 'Settings' | 'Statistics' | 'Playprint' | 'Game Shelf';
}

// Selectors identify real controls. Guide text never triggers their actions.
export const guidedTour: readonly GuideTarget[] = [
  { title: 'Friends and Global', copy: 'Try Friends for activity from people you follow. Global shows public reviews from other players.', targets: ['.pp642feedtabs'], entry: 'home' },
  { title: 'Find other players', copy: 'Open Explore, tap Search, then switch to Users. Open someone’s profile and choose Follow only if you want to.', targets: ['[data-651tab="Users"]','[data-explore-search-open]','[data-shell="browse"]'], entry: 'browse' },
  { title: 'Search for a game', copy: 'In Explore, choose Games and search for a game you recently played.', targets: ['[data-explore-search-field]:not([hidden]) input','[data-explore-search-open]','[data-shell="browse"]'], entry: 'browse' },
  { title: 'Pick the right edition', copy: 'Compare the release year and platform before opening the result. The original and a remake can have separate reviews and history.', targets: ['[data-explore-search-results]','[data-explore-search-open]'], entry: 'browse' },
  { title: 'Update your status', copy: 'On a game page, select Status and choose what you’re doing with that game. Nothing is posted by this guide.', targets: ['[data-64="status"]'], entry: 'home' },
  { title: 'Platform and sharing', copy: 'Choose an optional platform. Share to Feed controls whether an eligible status appears on Home. Check your visibility before posting.', targets: ['[data-status-share-to-feed]','.pp64dialog'], entry: 'home' },
  { title: 'Your gaming Journal', copy: 'Go to Profile → Play Activity → Journal to revisit your status history or write a personal note.', targets: ['[data-64="tab"][data-id="Journal"]','[data-section="Play Activity"]','[data-shell="profile"]'], entry: 'profile' },
  { title: 'Start a review', copy: 'Open Review and choose a game you’ve completed. You can try the editor without submitting a review.', targets: ['[data-shell="review"]'], entry: 'review' },
  { title: 'Understand the score', copy: 'Rate your overall experience or Dive Deeper into Gameplay, Content, and Presentation. More weight gives a category more influence; Not relevant excludes that rating.', targets: ['.ppPersonalScore','.expView','.pp652review .panel'], entry: 'review' },
  { title: 'Change category weights', copy: 'Look for the balance scale to open Scoring Preferences. Try adjusting one category and see what changes.', targets: ['[data-review-weights]','[data-a="weights"]','.expControls'], entry: 'review' },
  { title: 'Build your rankings', copy: 'A review you submit contributes to your PlayPrint and rankings. Open Profile and select Rankings to see your games in order.', targets: ['[data-section="Rankings"]','[data-shell="profile"]'], entry: 'profile' },
  { title: 'Make PlayPrint yours', copy: 'From Profile, explore tier lists, Game Shelf, Journal, Achievements, and your emblem editor. Come back to the Guide for any of these.', targets: ['.pp64profileHeader','[data-shell="profile"]'], entry: 'profile' },
];

const routes: Record<string, GuideTarget['entry']> = {
  home:'home', deck:'home', notifications:'home', explore:'browse',
  review:'review', reviewedit:'review', friends:'browse', editions:'browse', weights:'review', status:'home', journal:'profile', achievements:'profile',
  emblems:'profile', collections:'profile', rankings:'profile', stats:'profile', fingerprint:'profile',
  sharing:'profile', account:'profile',
};
const anchors: Record<string, readonly string[]> = {
  home:guidedTour[0]!.targets, deck:['.ppHomeReviewStack','#pp652feed'],
  notifications:['[data-657bell]'], explore:guidedTour[2]!.targets,
  review:guidedTour[8]!.targets, reviewedit:guidedTour[7]!.targets, friends:guidedTour[1]!.targets, editions:guidedTour[3]!.targets, weights:guidedTour[9]!.targets, status:guidedTour[4]!.targets, journal:guidedTour[6]!.targets,
  achievements:['[data-section="Achievements"]'], emblems:['.pp64profileHeader'],
  collections:['[data-v6="newcol"]','[data-section="Game Shelf"]'], rankings:guidedTour[10]!.targets,
  stats:['[data-section="Statistics"]','.profileview h2'], fingerprint:['[data-section="Playprint"]'],
  sharing:['[data-section="Rankings"]'], account:['[data-section="Settings"]'],
};

const sections: Record<string, GuideTarget['section']> = {
  journal:'Play Activity', achievements:'Achievements', collections:'Game Shelf', rankings:'Rankings',
  stats:'Statistics', fingerprint:'Playprint', account:'Settings',
};

export function contextualStep(topic: string, title: string, copy: string): GuideTarget {
  return { title, copy, targets: anchors[topic] || [], entry: routes[topic], section: sections[topic] };
}
