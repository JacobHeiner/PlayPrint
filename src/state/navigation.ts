import type { Game, Page } from '../domain/models.js';

interface Navigation {
  page: Page;
  selectedReview: string | null;
  section: string;
  pp654Game: Game | null;
  pp654Origin: Page | null;
  pp654Scroll: number;
  pp654Tab: string;
  pp654ReviewReturn: boolean;
  routeKey: string;
}

export const navigation: Navigation = {
  page: 'home',
  selectedReview: null,
  section: '',
  pp654Game: null,
  pp654Origin: 'browse',
  pp654Scroll: 0,
  pp654Tab: 'Friends',
  pp654ReviewReturn: false,
  routeKey: '',
};
