import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wheelDestination,carouselDragDirection } from '../app/domain/carousel-geometry.js';

const wheel=(dy,options={})=>({deltaX:0,deltaY:dy,deltaMode:0,...options});
test('vertical wheel can move available carousel space but releases page scroll at both edges',()=>{
 assert.equal(wheelDestination(0,300,900,wheel(-40)),null);
 assert.equal(wheelDestination(2,300,900,wheel(-40)),null,'snap padding counts as the edge');
 assert.equal(wheelDestination(599,300,900,wheel(40)),null);
 assert.equal(wheelDestination(0,300,900,wheel(40)),40);
 assert.equal(wheelDestination(560,300,900,wheel(400)),600);
 assert.equal(wheelDestination(100,400,401,wheel(50)),null);
 assert.equal(wheelDestination(25,300,900,wheel(2,{deltaMode:1})),57);
 assert.equal(wheelDestination(25,300,900,wheel(1,{deltaMode:2})),325);
});

test('native horizontal gestures, shift-wheel and zoom are left alone',()=>{
 for(const event of [wheel(40,{deltaX:1}),wheel(40,{shiftKey:true}),wheel(40,{ctrlKey:true}),wheel(0)])
   assert.equal(wheelDestination(25,300,900,event),null);
});

test('drag threshold ignores taps and distinguishes vertical movement',()=>{
 assert.equal(carouselDragDirection(8,1),'wait');
 assert.equal(carouselDragDirection(-12,5),'horizontal');
 assert.equal(carouselDragDirection(-4,15),'vertical');
 const home=readFileSync(new URL('../src/ui/feed.ts',import.meta.url),'utf8');
 const edit=readFileSync(new URL('../src/ui/favorites.ts',import.meta.url),'utf8');
 assert.doesNotMatch(home,/data-carousel-rail/);
 assert.doesNotMatch(edit.slice(edit.indexOf('function gridMarkup'),edit.indexOf('function browseMarkup')),/data-carousel-rail/);
});
