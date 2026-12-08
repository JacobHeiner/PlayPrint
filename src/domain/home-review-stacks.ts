import { newest } from './feed-order.js';
import { friendsFirstHomeActivity } from './home-activity.js';
import type { ActivityPost } from './models.js';

export type HomeReviewStack = { available: ActivityPost[]; expanded: ActivityPost[] };
export type HomeReviewLayout = {
  primary: ActivityPost[];
  stacks: ReadonlyMap<string, HomeReviewStack>;
  appended: ActivityPost[];
  hidden: ActivityPost[];
};

/** An account-scoped session projection of the authorized in-memory Home page.
 * Never store copies of posts: every placement is rebuilt from the current inputs. */
export class HomeReviewStacks {
  private viewer: string | null | undefined;
  private readonly primarySeen = new Set<string>();
  private readonly explored = new Set<string>();
  private readonly opened = new Map<string, Set<string>>();
  private readonly available = new Map<string, string[]>();
  private appended: string[] = [];
  private hidden: string[] = [];

  layout(rows: readonly ActivityPost[], viewer: string | null): HomeReviewLayout {
    if (this.viewer !== viewer) {
      this.viewer = viewer;
      this.primarySeen.clear();
      this.explored.clear();
      this.opened.clear();
      this.appended = [];
    }
    const ordered = friendsFirstHomeActivity(rows, viewer);
    const authorized = new Map(ordered.map(row => [row.postId!, row]));
    this.appended = this.appended.filter(id => {
      const row = authorized.get(id);
      return !!row && row.type === 'review' && !row.local && row.authorId !== viewer;
    });
    const appendedIds = new Set(this.appended);
    const heads = new Set<string>();
    const primary: ActivityPost[] = [];
    const stacks = new Map<string, HomeReviewStack>();
    const hidden: ActivityPost[] = [];
    this.available.clear();

    for (const row of ordered) {
      const id = row.postId!, author = row.authorId!;
      if (appendedIds.has(id)) continue;
      if (row.type !== 'review' || row.local || author === viewer || !heads.has(author)) {
        primary.push(row);
        if (row.type === 'review') this.primarySeen.add(id);
        if (row.type === 'review' && !row.local && author !== viewer) heads.add(author);
        continue;
      }

      // A card that was a lead is not new again when a newer review arrives.
      const open = this.opened.get(author);
      const isOpen = open?.has(id);
      if (!isOpen && (this.primarySeen.has(id) || this.explored.has(id))) continue;
      let stack = stacks.get(author);
      if (!stack) stacks.set(author, stack = { available: [], expanded: [] });
      if (isOpen) stack.expanded.push(row);
      else {
        stack.available.push(row);
        hidden.push(row);
      }
    }
    for (const [author, stack] of stacks) {
      if (stack.available.length) this.available.set(author, stack.available.map(row => row.postId!));
    }
    // Drop stale IDs and IDs that moved to a primary placement. Do not
    // reinstate them if the old layout returns after a privacy/data refresh.
    for (const [author] of this.opened) {
      const current = stacks.get(author)?.expanded.map(row => row.postId!);
      if (current?.length) this.opened.set(author, new Set(current));
      else this.opened.delete(author);
    }
    hidden.sort(newest);
    this.hidden = hidden.map(row => row.postId!);
    return { primary, stacks, appended: this.appended.map(id => authorized.get(id)!), hidden };
  }

  open(author: string): boolean {
    const ids = this.available.get(author);
    if (!ids?.length) return false;
    this.opened.set(author, new Set([...(this.opened.get(author) ?? []), ...ids]));
    for (const id of ids) this.explored.add(id);
    const opened = new Set(ids);
    this.hidden = this.hidden.filter(id => !opened.has(id));
    this.available.delete(author);
    return true;
  }

  close(author: string) {
    return this.opened.delete(author);
  }

  collapseAll() {
    this.opened.clear();
  }

  reveal() {
    const ids = this.hidden;
    this.hidden = [];
    this.available.clear();
    for (const id of ids) {
      this.appended.push(id);
      this.explored.add(id);
    }
    return ids.length;
  }
}
