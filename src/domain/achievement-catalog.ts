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
  tiered([1, 'The Critic', 'Review different games.', [1, 5, 10, 25, 50, 100, 250, 500, 1000], [75, 125, 125, 250, 250, 500, 1000, 1000, 2500]]),
  tiered([2, 'Words of Wisdom', 'Publish reviews that include written thoughts.', [1, 10, 25, 50, 100, 250], [75, 125, 250, 250, 500, 1000]]),
  tiered([3, 'Spread the Love', 'React to posts from other players.', [1, 5, 10, 20, 50, 100, 500, 1000, 5000, 10000], [75, 75, 125, 125, 250, 250, 500, 1000, 1000, 2500]]),
  tiered([4, 'Fan Favorite', 'Get reactions from other players on your posts.', [1, 10, 25, 50, 100, 500, 1000, 5000, 10000], [75, 125, 125, 250, 250, 500, 1000, 1000, 2500]]),
  tiered([5, 'Conversation Starter', 'Leave comments on other players’ posts.', [1, 5, 10, 25, 50, 100, 500, 1000], [75, 75, 125, 125, 250, 500, 1000, 2500]]),
  tiered([6, 'Worth Talking About', 'Get comments from other players on your posts.', [1, 10, 25, 50, 100, 500], [75, 125, 125, 250, 500, 1000]]),
  tiered([7, 'Build a Party', 'Make friends on PlayPrint by following each other.', [1, 5, 10, 25, 50, 100, 500, 1000], [75, 125, 125, 250, 500, 1000, 2500, 2500]]),
  tiered([8, 'Familiar Face', 'Gain followers on PlayPrint.', [1, 10, 25, 50, 100, 500, 1000], [75, 125, 125, 250, 500, 1000, 2500]]),
  tiered([9, 'Genre Tourist', 'Review games across different genres.', [2, 5, 10, 15, 20], [75, 125, 250, 500, 1000]]),
  tiered([10, 'Platform Hopper', 'Review games across different platforms.', [2, 5, 10, 15, 20], [75, 125, 250, 500, 1000]]),
  tiered([11, 'Time Traveler', 'Review games released in different decades.', [2, 3, 4, 5, 6], [75, 125, 250, 500, 1000]]),
  tiered([12, 'Indie Spirit', 'Review different indie games.', [1, 10, 25, 50, 100], [75, 125, 250, 500, 1000]]),
  tiered([13, 'Old School', 'Review games released at least 20 years ago.', [1, 5, 10, 25, 50], [75, 125, 250, 500, 1000]]),
  tiered([14, 'Backlog Slayer', 'Finish games from your backlog.', [1, 5, 10, 25, 50, 100, 500], [75, 125, 250, 250, 500, 1000, 2500]]),
  tiered([15, 'The Collector', 'Add different games to your Game Shelf.', [5, 10, 25, 50, 100, 500, 1000], [75, 125, 125, 250, 500, 1000, 2500]]),
  tiered([16, 'Game Over', 'Mark different games as complete.', [1, 10, 25, 50, 100, 500], [75, 125, 250, 500, 1000, 2500]]),
  tiered([17, 'Backlog Beast', 'Add different games to your backlog.', [1, 5, 10, 25, 50, 100], [75, 125, 125, 250, 500, 1000]]),
  tiered([18, 'Dear Diary', 'Write journal entries about your games.', [1, 5, 10, 25, 50, 100, 500], [75, 125, 125, 250, 500, 1000, 2500]]),
  tiered([19, 'Matter of Taste', 'Create and save your own tier lists.', [1, 5, 10, 25, 50], [75, 125, 250, 500, 1000]]),
  single([20, 'Early Worm Gets the Bird', 'Publish a review on a game’s release day.', 250]),
  single([21, 'Flawless', 'Give a game an overall score of exactly 100.', 125]),
  single([22, 'Not My Cup of Tea', 'Give a game an overall grade of D or F.', 75]),
  single([23, 'Against the Grain', 'Score a game at least 30 points above or below the community average.', 250]),
  single([24, 'Hidden Gem', 'Score a game 90 or higher when fewer than 10 players have reviewed it.', 250]),
  single([25, 'Change of Heart', 'Raise or lower an existing review score by at least 20 points.', 125]),
  single([26, 'The Middle Ground', 'Give a game an overall score of exactly 50.', 125]),
  single([27, 'Tough but Fair', 'Review at least 10 games and keep your overall average below 60.', 250]),
  single([28, 'Lightning Fast', 'Finish and review a game within 24 hours of marking it as Playing.', 500]),
  single([29, 'Emotional Rollercoaster', 'Give one category the lowest rating and another the highest in the same review.', 500]),
  single([30, 'Great Minds Think Alike', 'Give a game exactly the same overall score as a friend.', 125]),
  single([31, 'A Friendly Debate', 'Score the same game at least 30 points higher or lower than a friend.', 125]),
  single([32, 'Standing Ovation', 'Get 25 reactions on one review.', 500]),
  single([33, "You're on Fire", 'Publish reviews for five different games in one day.', 250]),
  single([34, 'Comedy Gold', 'Get 10 laughing reactions on one post.', 250]),
  single([35, "Made Someone's Day", 'Get 10 heart reactions on one post.', 250]),
  single([36, "Look Who's Talking", 'Get comments from 10 different people on one post.', 500]),
  single([37, 'Before My Time', 'Review a game released before the year you were born.', 125]),
  single([38, 'Fresh Out of the Oven', 'Publish a review on release day or within the next six days.', 125]),
  single([39, 'A Long Way Around', 'Review games from five different decades.', 250]),
  single([40, 'A Little Bit of Everything', 'Review games across 10 different genres.', 250]),
  single([41, 'Generational Divide', 'Review two games that came out at least 30 years apart.', 250]),
  single([42, 'Family Reunion', 'Review five games from the same series.', 250]),
  single([43, 'Familiar Territory', 'Review 10 games from the same developer.', 250]),
  single([44, 'The Underdog', 'Score a game 80 or higher when the community average is below 60.', 250]),
  single([45, 'Deep Cut', 'Review a game fewer than five other players have reviewed.', 125]),
  single([46, 'A Second Chance', 'Finish a game you once marked as Stopped.', 250]),
  single([47, 'Welcome Back', 'Start playing a game again after pausing it for at least 30 days.', 125]),
  single([49, 'Better Late Than Never', 'Finish a game after it’s spent at least a year in your backlog.', 500]),
  single([50, 'One More Round', 'Finish a game you’ve already completed.', 125]),
  single([51, 'My Faves', 'Fill all eight slots in your All-Time Favorites.', 125]),
  single([52, 'The Novelist', 'Publish a review with at least 1,000 words.', 250]),
  single([53, 'Short and Sweet', 'Publish a review in just one to five words.', 75]),
  single([54, 'The Curator', 'Build a custom collection with at least 25 different games.', 250]),
  single([55, 'Making It Mine', 'Customize your profile avatar and write a bio.', 125]),
  single([56, 'Indecisive', 'Change the status of the same game five times.', 125]),
  single([57, 'Nice Try', 'Try to submit a review before rating every required category.', 75]),
  single([59, 'Just One More', 'Add 10 different games to your backlog in one day.', 125]),
  single([60, "I'll Get to It", 'Keep a game in your backlog for at least six months.', 125]),
  single([61, 'The Backlog Strikes Back', 'Have 100 or more games in your backlog at once.', 250]),
  single([63, 'Before It Was Cool', 'Joined PlayPrint before its official public launch.', 0, 'superSecret']),
  single([64, 'The Founding Few', 'Helped get PlayPrint started as an early member.', 0, 'superSecret']),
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
