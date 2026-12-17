import type { Favorite } from './favorites.js';

export type Page =
  | 'home'
  | 'friendsplaying'
  | 'browse'
  | 'explore'
  | 'review'
  | 'library'
  | 'profile'
  | 'section'
  | 'reviewdetail'
  | 'feedreview'
  | 'gameprofile'
  | 'writtenfull'
  | 'writtenlist'
  | 'publicprofile';
export type ReviewStage = 'select' | 'overall' | 'group' | 'bonus' | 'writing' | 'calculating' | 'confirm' | 'adjust' | 'summary';
export type ReviewSort = 'name' | 'recent' | 'oldest' | 'low' | 'high' | 'score';
export type Rating = number | 'NA' | null;

export interface ReviewDraft {
  id: string | null;
  name: string;
  gameId?: string;
  platform?: string | null;
  reportedHours?: number;
  reportedHoursAt?: number;
  postedReviewHoursTenths?: number | null;
  postedReviewHoursAt?: number;
  saved?: number;
  /** Captured at first publication and retained across edits and timezone changes. */
  publishedLocalDate?: string;
  publishedTimeZone?: string;
  time?: number;
  overall: number | null;
  deep: boolean;
  weights: number[];
  direct: Rating[];
  details: Rating[][];
  awards: Record<string, number | boolean>;
  cursor: number[];
  expanded: boolean[];
  collapsed?: boolean[];
  detailDefault?: boolean;
  note: string;
  richNote?: string;
  containsSpoilers?: boolean;
  reviewLayout?: 'guided' | 'expanded' | null;
  ppNewFlow?: boolean;
  quickBonus?: number;
  calculatedScore?: number;
  personalAdjustment?: number;
  finalScore?: number;
}

export type SavedReview = ReviewDraft & { id: string; saved: number };
export interface ScoreLeaf {
  i: number;
  j: number;
  w: number;
  v: Rating;
  estimate: Rating;
}
export interface ScorePart {
  j: number;
  max: number;
  earned: number;
  actual: Rating;
  estimate: number | null;
}
export interface ScoreGroup {
  max: number;
  earned: number;
  rate: number | null;
  known: boolean;
  parts: ScorePart[];
}
export interface ScoreResult {
  base: number | null;
  score: number | null;
  groups: ScoreGroup[];
}

export interface GameMetadata {
  image?: string;
  /** Client timestamp used to keep a newer confirmed cover through offline catalog merges. */
  artworkUpdatedAt?: number;
  genres?: string[];
  themes?: string[];
  gameModes?: string[];
  perspectives?: string[];
  franchises?: string[];
  /** Explicit IGDB franchise relationships only, excluding collections. */
  franchiseDetails?: { id?: number; name: string }[];
  developers?: (string | undefined)[];
  developerDetails?: { id?: number; name: string }[];
  label?: string;
  platforms?: string[];
  platformDetails?: { id?: number; name: string }[];
  genreDetails?: { id?: number; name: string }[];
  released?: string;
  /** IGDB first_release_date is a calendar date, not a confirmed release time. */
  releaseDatePrecision?: 'year' | 'month' | 'date' | 'timestamp';
  /** Present only when a source supplies a verified time, not a midnight date encoding. */
  releaseTimestamp?: number;
  /** Only set to indie when an explicit Indie genre is present. Absence means unknown. */
  indieClassification?: 'indie' | 'notIndie';
  metadataSchemaVersion?: number;
  slug?: string;
  url?: string;
  rating?: number;
  summary?: string;
  /** Alternate catalog titles used only for discovery, never as persistent identity. */
  alternativeNames?: string[];
  igdbRatingCount?: number;
  igdbRating?: number;
  /** Optional recommendation-only evidence from an exact provider record. */
  similarGameIds?: string[];
  recommendationThemes?: string[];
  mechanics?: string[];
  [field: string]: unknown;
}
export interface Game {
  id: string;
  name: string;
  meta?: GameMetadata;
  cover?: string;
  // Saved identities recovered outside the normal title-based catalog.
  exactOnly?: boolean;
  createdAt?: number;
  createdBy?: string;
}
export interface JournalEntry {
  id?: string;
  gameId: string;
  platform?: string | null;
  time: number;
  title?: string;
  text?: string;
  note?: string;
  containsSpoilers?: boolean;
  richNote?: string;
  rich?: string;
  color?: string;
  image?: string;
}
export interface EmblemLayer {
  icon: number;
  color: string;
  scale: number;
  rotation: number;
  x: number;
  y: number;
}

export interface PlayerProfile {
  name: string;
  icon: number;
  color: string;
  bio?: string;
  image?: string;
  iconColor?: string;
  ringColor?: string;
  emblemLayers?: EmblemLayer[];
  emblemRecoveredImage?: string;
  emblemBorderThickness?: number;
  emblemCleared?: boolean;
  emblemSavedRingColor?: string; // Private: remembered color when the public ring is hidden.
  online?: boolean;
  savedImage?: string;
}
export interface PublicPlayerProfile {
  displayName?: string;
  icon?: number;
  color?: string;
  bio?: string;
  avatarUrl?: string;
  reviewCount?: number;
  reviewSummary?: { name: string; score: number }[];
  artwork?: string;
  favorites?: (Favorite | null)[];
  iconColor?: string;
  ringColor?: string;
  visibility?: Partial<Record<'reviews' | 'activity' | 'backlog' | 'tierLists' | 'gameShelf' | 'statistics' | 'achievements', 'private' | 'friends' | 'public'>>;
}
export interface ActivityPost extends PublicPlayerProfile {
  reviewHoursTenths?: number | null;
  reviewHoursUpdatedAt?: number;
  statusHoursTenths?: number | null;
  statusHoursUpdatedAt?: number;
  id?: string;
  postId?: string;
  feedLikes?: number;
  type: string;
  platform?: string | null;
  feedShared?: boolean;
  authorId?: string;
  name?: string;
  gameId: string;
  deep?: boolean;
  richNote?: string;
  breakdown?: SharedBreakdown;
  action?: string;
  gameName?: string;
  time: number;
  local?: boolean;
  score?: number | null;
  calculatedScore?: number | null;
  personalAdjustment?: number;
  finalScore?: number | null;
  note?: string;
  rating?: Rating;
  status?: string;
  image?: string;
  points?: number[];
  bonus?: number;
}

export interface ActivityEvent extends JournalEntry {
  statusHours?: number;
  postedStatusHoursTenths?: number | null;
  postedStatusHoursAt?: number;
  editedAt?: number;
  name: string;
  status: string;
  action?: string;
  rating?: number;
  feedShared?: boolean;
}

export interface TierCollection {
  id: string;
  name: string;
  games: string[];
}

export interface TierList {
  id: string;
  name: string;
  tiers: Record<string, string[]>;
  pool: string[];
  cover?: string;
  /** Keeps migrated, previously private unfinished lists out of profile sharing. */
  _legacyPrivate?: boolean;
}

export interface TierRow {
  id: string;
  score: number | null;
}

export interface PreferenceDraft {
  d: ReviewDraft;
  stage: ReviewStage;
  g: number;
}

export interface SharedBreakdown {
  overall: number | null;
  groups: { rate: number | null; earned: number; weight?: number; direct: Rating; items: Rating[] }[];
  bonus: number;
  awards?: string[];
  calculatedScore?: number | null;
  personalAdjustment?: number;
  finalScore?: number | null;
}
