import type { ActivityPost } from '../domain/models.js';

interface PreferenceStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
}

interface Session {
  uid: string | null;
  guest: boolean;
  defaultName: string;
  tourEligible?: boolean;
  storage?: PreferenceStorage;
}

export const session: Session = { uid: null, guest: false, defaultName: '' };

interface Community {
  followGraph?: { following: Set<string>; followers: Set<string> };
  refreshSearch?(): void;
  refreshFeed?(): void;
  requireAccount?(): void;
  addGame?(name: string, done: () => void): Promise<void>;
  searchSharedGames?(query: string): Promise<void>;
  addingGame?: boolean;
  avatar?(post: ActivityPost): string;
  scheduleFeedSync?(): void;
  openComments?(key: string | null): void;
  reactionState?(key: string | null): { count: number; mine?: string | null } | undefined;
  toggleReaction?(
    key: string | null,
    id: string,
    button: HTMLButtonElement,
    choice?: string | null,
  ): Promise<void>;
  publicProfile?(): string;
}

export const community: Community = {};
