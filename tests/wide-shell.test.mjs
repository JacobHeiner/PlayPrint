import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {paintedBottomDock} from '../app/domain/dock-geometry.js';

test('only a painted horizontal bottom dock obscures the feed or offsets compact search',()=>{
  const compact={width:390,height:66,top:778,bottom:844};
  assert.equal(paintedBottomDock(compact,844),compact);
  assert.equal(paintedBottomDock({width:178,height:217,top:24,bottom:241},844),null);
  assert.equal(paintedBottomDock({width:390,height:0,top:844,bottom:844},844),null);
  assert.equal(paintedBottomDock(undefined,844),null);
});

test('wide layout style is versioned, reuses Explore, and does not add resize routing',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const handler=readFileSync(new URL('../src/ui/review-events.ts',import.meta.url),'utf8');
  const css=readFileSync(new URL('../styles/wide-shell.css',import.meta.url),'utf8');
  const version=html.match(/<title>PlayPrint V([0-9.]+)<\/title>/)?.[1];
  assert.ok(version && html.includes('wide-shell.css?v='+version));
  assert.match(handler,/wideSearch\) setExploreSearchRoute\(true\)/);
  assert.match(css,/@media \(min-width: 1024px\)/);
  assert.doesNotMatch(css,/\.(?:ppDeck|ppHomePull)/);
});
