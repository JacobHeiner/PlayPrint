export type AchievementVisibility = 'visible' | 'mysterious' | 'hidden' | 'superSecret';
export type BadgeShape = 'roundedSquare';
export type BadgeMetal = 'tiered' | 'gold' | 'blue' | 'roseCopper' | 'platinum' | 'bronze' | 'silver' | 'roseGold' | 'titaniumBlue' | 'emerald' | 'amethyst' | 'obsidian' | 'iridescent';
export type RetroactiveSupport = 'full' | 'partial' | 'unsupported' | 'pending';

export interface AchievementMilestone {
  count: number;
  xp: number;
  difficulty: '75XP' | '125XP' | '250XP' | '500XP' | '1000XP' | '2500XP';
}

export interface AchievementDefinition {
  id: string;
  number: number;
  artworkPath: string;
  name: string;
  requirement: string;
  progressKey: string;
  visibility: AchievementVisibility;
  hint?: string;
  difficulty: AchievementMilestone['difficulty'] | 'legacy';
  xp: number;
  milestones?: readonly AchievementMilestone[];
  retroactiveSupport: RetroactiveSupport;
  rarityEligible: boolean;
  legacyEligibility?: 'beforePublicLaunchConfig' | 'foundingFewConfig';
  badgeShape: BadgeShape;
  badgeMetal: BadgeMetal;
  legacy: boolean;
}

const difficulty = (xp: number): AchievementMilestone['difficulty'] => `${xp}XP` as AchievementMilestone['difficulty'];

function badge(number: number): Pick<AchievementDefinition, 'badgeShape' | 'badgeMetal'> {
  const badgeMetal: BadgeMetal = number <= 19 ? 'tiered'
    : number <= 36 ? 'gold'
      : number <= 51 ? 'blue'
        : number <= 61 ? 'roseCopper' : 'platinum';
  return { badgeShape: 'roundedSquare', badgeMetal };
}

type TierInput = [number, string, string, readonly number[], readonly number[]];
type SingleInput = [number, string, string, number, AchievementVisibility?];

function tiered([number, name, requirement, counts, rewards]: TierInput): AchievementDefinition {
  return {
    id: `achievement-${number}`,
    number,
    artworkPath: `assets/achievements/${String(number).padStart(3, '0')}.png`,
    name,
    requirement,
    progressKey: `achievement-${number}`,
    visibility: 'visible',
    difficulty: difficulty(rewards[0]),
    xp: 0,
    milestones: counts.map((count, index) => ({ count, xp: rewards[index], difficulty: difficulty(rewards[index]) })),
    retroactiveSupport: retroactiveStatus(number),
    rarityEligible: true,
    ...badge(number),
    legacy: false,
  };
}

const retroactiveFull = new Set([1, 2, 21, 22, 26, 27, 29, 51, 52, 53, 54, 55, 61]);
const retroactivePartial = new Set([4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 23, 24, 25, 28, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 49, 50, 56, 59, 60, 63, 64]);
const retroactiveUnsupported = new Set([3, 5, 57]);
function retroactiveStatus(number: number): RetroactiveSupport {
  if (retroactiveFull.has(number)) return 'full';
  if (retroactivePartial.has(number)) return 'partial';
  if (retroactiveUnsupported.has(number)) return 'unsupported';
  return 'pending';
}

function single([number, name, requirement, xp, visibility = 'hidden']: SingleInput): AchievementDefinition {
  const legacy = number === 63 || number === 64;
  return {
    id: `achievement-${number}`,
    number,
    artworkPath: `assets/achievements/${String(number).padStart(3, '0')}.png`,
    name,
    requirement,
    progressKey: `achievement-${number}`,
    visibility: legacy ? 'superSecret' : visibility,
    difficulty: legacy ? 'legacy' : difficulty(xp),
    xp: legacy ? 0 : xp,
    retroactiveSupport: retroactiveStatus(number),
    rarityEligible: !legacy,
    ...(number === 63 ? { legacyEligibility: 'beforePublicLaunchConfig' as const } : {}),
    ...(number === 64 ? { legacyEligibility: 'foundingFewConfig' as const } : {}),
    ...badge(number),
    legacy,
  };
}

/** Approved V7 achievement definitions. IDs never depend on artwork contents. */
export const achievementCatalog: readonly AchievementDefinition[] = [
  tiered([1, 'The Critic', 'Review unique games.', [1, 5, 10, 25, 50, 100, 250, 500, 1000], [75, 125, 125, 250, 250, 500, 1000, 1000, 2500]]),
  tiered([2, 'Words of Wisdom', 'Publish written reviews.', [1, 10, 25, 50, 100, 250], [75, 125, 250, 250, 500, 1000]]),
  tiered([3, 'Spread the Love', 'React to unique posts.', [1, 5, 10, 20, 50, 100, 500, 1000, 5000, 10000], [75, 75, 125, 125, 250, 250, 500, 1000, 1000, 2500]]),
  tiered([4, 'Fan Favorite', 'Receive unique reactions.', [1, 10, 25, 50, 100, 500, 1000, 5000, 10000], [75, 125, 125, 250, 250, 500, 1000, 1000, 2500]]),
  tiered([5, 'Conversation Starter', 'Publish qualifying comments.', [1, 5, 10, 25, 50, 100, 500, 1000], [75, 75, 125, 125, 250, 500, 1000, 2500]]),
  tiered([6, 'Worth Talking About', 'Receive qualifying comments.', [1, 10, 25, 50, 100, 500], [75, 125, 125, 250, 500, 1000]]),
  tiered([7, 'Build a Party', 'Add unique friends.', [1, 5, 10, 25, 50, 100, 500, 1000], [75, 125, 125, 250, 500, 1000, 2500, 2500]]),
  tiered([8, 'Familiar Face', 'Receive unique followers.', [1, 10, 25, 50, 100, 500, 1000], [75, 125, 125, 250, 500, 1000, 2500]]),
  tiered([9, 'Genre Tourist', 'Review games across different genres.', [2, 5, 10, 15, 20], [75, 125, 250, 500, 1000]]),
  tiered([10, 'Platform Hopper', 'Review games across different gaming platforms.', [2, 5, 10, 15, 20], [75, 125, 250, 500, 1000]]),
  tiered([11, 'Time Traveler', 'Review games from different release decades.', [2, 3, 4, 5, 6], [75, 125, 250, 500, 1000]]),
  tiered([12, 'Indie Spirit', 'Review unique indie games.', [1, 10, 25, 50, 100], [75, 125, 250, 500, 1000]]),
  tiered([13, 'Old School', 'Review unique games released at least 20 years ago.', [1, 5, 10, 25, 50], [75, 125, 250, 500, 1000]]),
  tiered([14, 'Backlog Slayer', 'Complete unique games previously added to the backlog.', [1, 5, 10, 25, 50, 100, 500], [75, 125, 250, 250, 500, 1000, 2500]]),
  tiered([15, 'The Collector', 'Add unique games to GameShelf.', [5, 10, 25, 50, 100, 500, 1000], [75, 125, 125, 250, 500, 1000, 2500]]),
  tiered([16, 'Game Over', 'Mark unique games as completed.', [1, 10, 25, 50, 100, 500], [75, 125, 250, 500, 1000, 2500]]),
  tiered([17, 'Backlog Beast', 'Add unique games to the backlog.', [1, 5, 10, 25, 50, 100], [75, 125, 125, 250, 500, 1000]]),
  tiered([18, 'Dear Diary', 'Publish qualifying journal entries.', [1, 5, 10, 25, 50, 100, 500], [75, 125, 125, 250, 500, 1000, 2500]]),
  tiered([19, 'Matter of Taste', 'Create and save unique custom tier lists.', [1, 5, 10, 25, 50], [75, 125, 250, 500, 1000]]),
  single([20, 'Early Worm Gets the Bird', 'Publish a review on the game’s official release date.', 250]),
  single([21, 'Flawless', 'Give a game a perfect overall score of 100.', 125]),
  single([22, 'Not My Cup of Tea', 'Review a game that receives a D or F under the existing PlayPrint grading system.', 75]),
  single([23, 'Against the Grain', 'Give a game an overall score at least 30 points different from the community average.', 250]),
  single([24, 'Hidden Gem', 'Give a game with fewer than 10 community reviews an overall score of at least 90.', 250]),
  single([25, 'Change of Heart', 'Change an existing review score by at least 20 points.', 125]),
  single([26, 'The Middle Ground', 'Give a game an overall score of exactly 50.', 125]),
  single([27, 'Tough but Fair', 'Review 10 games with an average personal score below 60.', 250]),
  single([28, 'Lightning Fast', 'Complete and review a game within 24 hours of marking it as playing.', 500]),
  single([29, 'Emotional Rollercoaster', 'Give individual categories within one review both the highest and lowest possible category scores.', 500]),
  single([30, 'Great Minds Think Alike', 'Give the same game the exact same overall score as a friend. Both qualifying friends receive the achievement. There is no time limit between reviews.', 125]),
  single([31, 'A Friendly Debate', 'Give the same game an overall score at least 30 points different from a friend. Both qualifying friends receive the achievement.', 125]),
  single([32, 'Standing Ovation', 'Receive 25 reactions on a single review.', 500]),
  single([33, "You're on Fire", 'Publish reviews for five unique games in one day.', 250]),
  single([34, 'Comedy Gold', 'Receive 10 laughing reactions on a single post.', 250]),
  single([35, "Made Someone's Day", 'Receive 10 heart reactions on a single post.', 250]),
  single([36, "Look Who's Talking", 'Receive comments from 10 unique commenters on a single post.', 500]),
  single([37, 'Before My Time', "Review a game released before the user's birth year. Birth year is optional and private.", 125]),
  single([38, 'Fresh Out of the Oven', 'Publish a review on the game’s release date or within the following six calendar days.', 125]),
  single([39, 'A Long Way Around', 'Review games from five different decades.', 250]),
  single([40, 'A Little Bit of Everything', 'Review games across ten different genres.', 250]),
  single([41, 'Generational Divide', 'Review two games released at least 30 years apart.', 250]),
  single([42, 'Family Reunion', 'Review five games from the same franchise.', 250]),
  single([43, 'Familiar Territory', 'Review ten games from the same developer.', 250]),
  single([44, 'The Underdog', 'Give a game with a community score below 60 a personal score of at least 80.', 250]),
  single([45, 'Deep Cut', "Review a game with fewer than five other PlayPrint reviews. Exclude the user's own review from the count.", 125]),
  single([46, 'A Second Chance', 'Return to a game previously marked as stopped and complete it.', 250]),
  single([47, 'Welcome Back', 'Resume playing a game after it has been paused for at least 30 days.', 125]),
  single([49, 'Better Late Than Never', 'Complete a game that has been in the backlog for at least one year.', 500]),
  single([50, 'One More Round', 'Complete a game again after previously completing it. Do not award additional base completion XP.', 125]),
  single([51, 'My Faves', 'Fill every slot in the All Time Favorites collection.', 125]),
  single([52, 'The Novelist', 'Publish a written review containing at least 1000 words.', 250]),
  single([53, 'Short and Sweet', 'Publish a written review containing between one and five words.', 75]),
  single([54, 'The Curator', 'Create a custom collection containing at least 25 unique games.', 250]),
  single([55, 'Making It Mine', 'Customize the profile picture and bio.', 125]),
  single([56, 'Indecisive', "Change the same game's play status five times.", 125]),
  single([57, 'Nice Try', 'Attempt to submit a review without completing required scoring categories. Preserve existing review validation.', 75]),
  single([59, 'Just One More', 'Add 10 unique games to the backlog in one day.', 125]),
  single([60, "I'll Get to It", 'Leave a game in the backlog for at least six months.', 125]),
  single([61, 'The Backlog Strikes Back', 'Have at least 100 games in the backlog simultaneously.', 250]),
  single([63, 'Before It Was Cool', 'Available to existing and newly registered users while its award configuration is enabled. The creator will disable new awards when PlayPrint officially launches publicly.', 0, 'superSecret']),
  single([64, 'The Founding Few', 'Available to existing and newly registered users while its award configuration is enabled. Approximately 50 recipients is the intended target; the creator will manually disable new awards when reached.', 0, 'superSecret']),
];

export const achievementsById = new Map(achievementCatalog.map(item => [item.id, item]));
export const achievementsByProgressKey = new Map(achievementCatalog.map(item => [item.progressKey, item]));
export const tieredAchievementCount = achievementCatalog.filter(item => item.milestones).length;
export const nonlegacyAchievementCount = achievementCatalog.filter(item => !item.legacy).length;

export const collectionBonusMilestones = [
  { families: 10, xp: 250 },
  { families: 20, xp: 500 },
  { families: 30, xp: 1000 },
  { families: 40, xp: 2500 },
  { families: 50, xp: 5000 },
  { families: 59, xp: 10000 },
] as const;
