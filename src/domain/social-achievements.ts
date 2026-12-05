import type { AchievementActivitySignal } from './achievement-engine.js';
import type { ActivityPost } from './models.js';

export interface SocialReactionEvidence {
  actorId: string;
  reaction: string;
}

export interface SocialCommentEvidence {
  id: string;
  authorId: string;
  text: string;
  deleted?: boolean;
}

function key(value: string) {
  return encodeURIComponent(value);
}

export function outgoingReactionSignal(
  actorId: string,
  postId: string,
  postOwnerId: string | undefined,
  occurredAt: number,
): AchievementActivitySignal | null {
  if (!actorId || !postId || !postOwnerId || actorId === postOwnerId) return null;
  return {
    // Keep the established activity ID stable so old outgoing reaction receipts remain authoritative.
    id: `reacted-post:${postId}`,
    occurredAt,
    progress: { 'achievement-3': 1 },
    groupId: `reaction:${postId}`,
    details: { postId },
  };
}

export function outgoingCommentSignal(
  actorId: string,
  postId: string,
  postOwnerId: string | undefined,
  comment: SocialCommentEvidence,
  occurredAt: number,
): AchievementActivitySignal | null {
  if (!actorId || !postId || !postOwnerId || actorId === postOwnerId || comment.authorId !== actorId ||
      comment.deleted || !comment.text.trim()) return null;
  return {
    id: `published-comment:${key(postId)}:${key(comment.id)}`,
    occurredAt,
    progress: { 'achievement-5': 1 },
    groupId: `comment:${key(comment.id)}`,
    details: { postId, commentId: comment.id },
  };
}

export function incomingReactionSignals(
  ownerId: string,
  postId: string,
  postType: string,
  reactions: readonly SocialReactionEvidence[],
  occurredAt: number,
  retroactive = false,
): AchievementActivitySignal[] {
  if (!ownerId || !postId) return [];
  const unique = new Map<string, string>();
  for (const row of reactions) {
    if (!row.actorId || row.actorId === ownerId || !['like', 'applause', 'funny', 'mindblown', 'love', 'fire'].includes(row.reaction)) continue;
    unique.set(row.actorId, row.reaction);
  }
  const signals: AchievementActivitySignal[] = [...unique].map(([actorId]) => ({
    id: `received-reaction:${key(postId)}:${key(actorId)}`,
    occurredAt,
    progress: { 'achievement-4': 1 },
    retroactive,
    groupId: retroactive ? 'retroactive:migration:v2' : `received-reaction:${key(postId)}:${key(actorId)}`,
    details: { postId, actorId },
  }));
  const reviewReactions = postType === 'review' ? unique.size : 0;
  const funny = [...unique.values()].filter(value => value === 'funny').length;
  const love = [...unique.values()].filter(value => value === 'love').length;
  const unlock: string[] = [];
  if (reviewReactions >= 25) unlock.push('achievement-32');
  if (funny >= 10) unlock.push('achievement-34');
  if (love >= 10) unlock.push('achievement-35');
  if (unlock.length) signals.push({
    id: `received-reaction-threshold:${key(postId)}:${unlock.sort().join(',')}`,
    occurredAt,
    unlock,
    retroactive,
    groupId: retroactive ? 'retroactive:migration:v2' : `received-reaction-threshold:${key(postId)}`,
    details: { postId, reviewReactions, funny, love },
  });
  return signals;
}

export function incomingCommentSignals(
  ownerId: string,
  postId: string,
  comments: readonly SocialCommentEvidence[],
  occurredAt: number,
  retroactive = false,
): AchievementActivitySignal[] {
  if (!ownerId || !postId) return [];
  const qualifying = new Map<string, SocialCommentEvidence>();
  for (const comment of comments) {
    if (!comment.id || !comment.authorId || comment.authorId === ownerId || comment.deleted || !comment.text.trim()) continue;
    qualifying.set(comment.id, comment);
  }
  const signals: AchievementActivitySignal[] = [...qualifying.values()].map(comment => ({
    id: `received-comment:${key(postId)}:${key(comment.id)}`,
    occurredAt,
    progress: { 'achievement-6': 1 },
    retroactive,
    groupId: retroactive ? 'retroactive:migration:v2' : `received-comment:${key(postId)}:${key(comment.id)}`,
    details: { postId, commentId: comment.id, authorId: comment.authorId },
  }));
  const commenters = new Set([...qualifying.values()].map(comment => comment.authorId));
  if (commenters.size >= 10) signals.push({
    id: `received-commenters-threshold:${key(postId)}:10`,
    occurredAt,
    unlock: ['achievement-36'],
    retroactive,
    groupId: retroactive ? 'retroactive:migration:v2' : `received-commenters:${key(postId)}`,
    details: { postId, uniqueCommenters: commenters.size },
  });
  return signals;
}

export function friendshipSignal(ownerId: string, friendId: string, occurredAt: number, retroactive = false): AchievementActivitySignal | null {
  if (!ownerId || !friendId || ownerId === friendId) return null;
  return {
    id: `friend:${key(friendId)}`,
    occurredAt,
    progress: { 'achievement-7': 1 },
    retroactive,
    groupId: retroactive ? 'retroactive:migration:v2' : `friend:${key(friendId)}`,
    details: { friendId },
  };
}

export function followerSignal(ownerId: string, followerId: string, occurredAt: number, retroactive = false): AchievementActivitySignal | null {
  if (!ownerId || !followerId || ownerId === followerId) return null;
  return {
    id: `follower:${key(followerId)}`,
    occurredAt,
    progress: { 'achievement-8': 1 },
    retroactive,
    groupId: retroactive ? 'retroactive:migration:v2' : `follower:${key(followerId)}`,
    details: { followerId },
  };
}

export function friendReviewComparisonSignal(
  ownerId: string,
  friendId: string,
  gameId: string,
  ownReviewId: string,
  ownScore: number,
  friendScore: number,
  mutual: boolean,
  occurredAt: number,
  retroactive = false,
): AchievementActivitySignal | null {
  if (!mutual || !ownerId || !friendId || ownerId === friendId || !gameId || !ownReviewId ||
      !Number.isFinite(ownScore) || !Number.isFinite(friendScore)) return null;
  const unlock: string[] = [];
  if (ownScore === friendScore) unlock.push('achievement-30');
  if (Math.abs(ownScore - friendScore) >= 30) unlock.push('achievement-31');
  if (!unlock.length) return null;
  return {
    id: `friend-review-comparison:${key(friendId)}:${key(gameId)}:${unlock.slice().sort().join(',')}`,
    occurredAt,
    unlock,
    retroactive,
    groupId: retroactive ? 'retroactive:migration:v2' : `friend-review-comparison:${key(friendId)}:${key(gameId)}`,
    details: { friendId, gameId, ownReviewId, ownScore, friendScore },
  };
}

export function communityReviewStatistics(posts: readonly ActivityPost[], ownerId: string) {
  const reviewRows = new Map<string, ActivityPost>();
  for (const post of posts) {
    if (post.type !== 'review' || !post.authorId || !Number.isFinite(post.score) || post.score! < 0 || post.score! > 102) continue;
    const postIdentity = post.postId || `${post.authorId}:${post.time}:${post.score}`;
    reviewRows.set(postIdentity, post);
  }
  // Keep the existing Game Page average, which includes every published review.
  // Review-count eligibility counts each author once, even when the average includes repeats.
  const scores = [...reviewRows.values()].map(post => post.score!);
  const authors = new Set([...reviewRows.values()].map(post => post.authorId));
  return {
    count: authors.size,
    otherCount: [...authors].filter(uid => uid !== ownerId).length,
    average: scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : undefined,
  };
}

export function communityReviewAchievementSignal(
  ownerId: string,
  reviewId: string,
  gameId: string,
  personalScore: number,
  posts: readonly ActivityPost[] | null,
  occurredAt: number,
  retroactive = false,
): AchievementActivitySignal | null {
  if (!ownerId || !reviewId || !gameId || !Number.isFinite(personalScore) || posts === null) return null;
  const stats = communityReviewStatistics(posts, ownerId);
  const unlock: string[] = [];
  if (stats.average !== undefined && Math.abs(personalScore - stats.average) >= 30) unlock.push('achievement-23');
  if (personalScore >= 90 && stats.count < 10) unlock.push('achievement-24');
  if (stats.average !== undefined && stats.average < 60 && personalScore >= 80) unlock.push('achievement-44');
  if (stats.otherCount < 5) unlock.push('achievement-45');
  if (!unlock.length) return null;
  return {
    id: `community-review:${key(reviewId)}:${unlock.slice().sort().join(',')}`,
    occurredAt,
    unlock,
    retroactive,
    groupId: retroactive ? 'retroactive:migration:v2' : `community-review:${key(reviewId)}`,
    details: { gameId, reviewId, communityReviewCount: stats.count, otherReviewCount: stats.otherCount, communityAverage: stats.average },
  };
}
