import type { ActivityPost } from '../domain/models.js';
import { session } from '../services/runtime.js';
import { esc } from './dom.js';

type SpoilerReview = { id?: string | null } & Partial<Pick<ActivityPost, 'authorId' | 'postId'>>;

let loadedKey = '';
let revealed = new Set<string>();
const reviewContent = new Map<string, string>();

function currentKey() {
  return 'playprint.spoilerRevealed.v1.' + (session.uid || 'guest');
}

function loadRevealed() {
  const key = currentKey();
  if (key === loadedKey) return;
  loadedKey = key;
  revealed = new Set();
  reviewContent.clear();
  try {
    const values: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(values)) {
      for (const value of values) if (typeof value === 'string') revealed.add(value);
    }
  } catch {}
}

export function spoilerReviewKey(review: SpoilerReview) {
  if (review.authorId && review.postId) {
    try {
      const decoded = decodeURIComponent(review.postId);
      if (decoded.startsWith(review.authorId + ':review:')) return decoded;
    } catch {}
    return review.authorId + ':post:' + review.postId;
  }
  return (session.uid || 'guest') + ':review:' + String(review.id || 'unknown');
}

export function spoilerWasRevealed(id: string) {
  loadRevealed();
  return revealed.has(id);
}

export function protectedReviewContent(id: string, containsSpoilers: boolean, content: string) {
  if (!containsSpoilers || !content.replace(/<[^>]*>/g, '').trim()) return content;
  loadRevealed();
  if (revealed.has(id)) return content;
  reviewContent.set(id, content);
  return '<button type="button" class="spoilerPanel" data-spoiler-reveal="' + esc(id) + '" aria-label="Reveal review that may contain spoilers">' +
    '<span class="spoilerEmoji" aria-hidden="true">🤫</span><strong>This review may contain spoilers</strong><small>Tap to reveal</small></button>';
}

export function revealSpoiler(id: string) {
  loadRevealed();
  revealed.add(id);
  try {
    localStorage.setItem(loadedKey, JSON.stringify([...revealed]));
  } catch {}
  return reviewContent.get(id) ?? null;
}
