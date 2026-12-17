import test from 'node:test';
import assert from 'node:assert/strict';
import { attachEmblemGestures, emblemGestureDelta } from '../app/ui/emblem-gestures.js';

const layer = { icon: 0, color: '#ffffff', scale: 100, rotation: 350, x: 10, y: -5 };
const pt = (x, y) => ({x,y});

test('movement uses normalized coordinates without changing scale or rotation', () => {
  assert.deepEqual(emblemGestureDelta('move', layer, pt(30, 30), pt(25, 43)), {x:5,y:8});
});

test('corner drag sets a single radial scale and rotation wraps around the shape center', () => {
  assert.deepEqual(emblemGestureDelta('resize', layer, pt(70,45), pt(60,25)), {scale:200});
  assert.deepEqual(emblemGestureDelta('rotate', layer, pt(70,45), pt(60,55)), {rotation:80});
  assert.deepEqual(emblemGestureDelta('rotate', layer, pt(70,45), pt(60,45)), {});
});

test('pinch resizes regardless of finger angle or common movement', () => {
  assert.deepEqual(emblemGestureDelta('pinch', layer, pt(10,10), pt(30,30), pt(20,10), pt(30,50)), {scale:200});
});

test('controller selects hit shapes, suppresses accidental taps, captures pinch, and ends cancelled gestures', () => {
  const handlers = new Map(), held = new Set();
  const root = {
    style:{touchAction:'pan-y'},
    getBoundingClientRect:()=>({left:20,top:30,width:200,height:200}),
    addEventListener:(name,func)=>handlers.set(name,func),
    removeEventListener:name=>handlers.delete(name),
    setPointerCapture:id=>held.add(id), hasPointerCapture:id=>held.has(id),
    releasePointerCapture:id=>held.delete(id),
  };
  let selected = null, draft = {...layer};
  const detach = attachEmblemGestures(root, {
    current:()=>selected === null ? null : {index:selected,layer:draft},
    select:index=>{selected=index},
    change:(index,delta)=>{assert.equal(index,selected);draft={...draft,...delta}},
  });
  function send(type,id,x,y,hit=null,touch=true) {
    handlers.get(type)({pointerId:id,button:0,pointerType:touch?'touch':'mouse',clientX:x,clientY:y,
      target:{closest:selector=>selector==='[data-emblem-hit]' && hit!==null ? {getAttribute:()=>String(hit)} : null},
      preventDefault(){}});
  }
  assert.equal(root.style.touchAction,'none');
  send('pointerdown',1,60,70,2);
  assert.equal(selected,2);
  send('pointermove',1,61,70);
  assert.equal(draft.x,10);
  send('pointermove',1,80,70);
  assert.equal(draft.x,20);
  send('pointerdown',2,100,70,1);
  assert.equal(selected,2);
  send('pointermove',2,120,70);
  assert.equal(draft.scale,200);
  assert.equal(draft.rotation,350);
  send('pointercancel',2,120,70);
  send('pointermove',1,135,70);
  assert.equal(draft.x,20);
  send('pointerup',1,135,70);
  send("pointerdown",4,60,70,1,false);
  assert.equal(selected,2);
  send("pointermove",4,80,70);
  assert.equal(draft.x,30);
  send("pointerup",4,80,70);
  send('pointerdown',3,25,35);
  assert.equal(selected,null);
  detach();
  assert.equal(handlers.size,0);
  assert.equal(root.style.touchAction,'pan-y');
});
