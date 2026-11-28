import { initializePreferenceSync } from './services/account-sync.js';
import { initializeAuthState, connectFirebaseAuth } from './services/auth.js';
import { initializeComments } from './services/comments.js';
import { registerSharedCatalog, attachFeedSyncAndDelete } from './services/community-feed.js';
import { initializeFollowGraph, attachSocialSearchAndFollowing, registerFeedAvatars, registerSearchRefresh, } from './services/profiles.js';
import { initializeReactions } from './services/reactions.js';
import { mountAuthScreen, attachAuthActions } from './ui/auth-screen.js';
import { attachGameCommunityActions } from './ui/game-community.js';
import { attachTouchOverscroll } from './ui/gestures.js';
import { attachPublicProfileActions } from './ui/public-profile.js';
async function startSession() {
    mountAuthScreen();
    initializeAuthState();
    initializeFollowGraph();
    attachPublicProfileActions();
    attachSocialSearchAndFollowing();
    registerSharedCatalog();
    registerFeedAvatars();
    attachFeedSyncAndDelete();
    initializeReactions();
    initializeComments();
    registerSearchRefresh();
    attachGameCommunityActions();
    initializePreferenceSync();
    attachAuthActions();
    await connectFirebaseAuth();
}
attachTouchOverscroll();
void startSession();
