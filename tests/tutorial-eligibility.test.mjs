import assert from 'node:assert/strict';
import test from 'node:test';
import {firstTourEligible,reviewGuideStep} from '../app/domain/tutorial-eligibility.js';
test('welcome tour requires a new account on its first sign-in',()=>{
  const before='Sat, 12 Dec 2026 00:16:59 GMT';
  const after='Sat, 12 Dec 2026 00:17:02 GMT';
  assert.equal(firstTourEligible(after,after),true);
  assert.equal(firstTourEligible(before,before),false);
  assert.equal(firstTourEligible(after,new Date(Date.parse(after)+1000).toUTCString()),false);
  assert.equal(firstTourEligible(undefined,after),false);
});
test('rating stages link to the matching guide without prompting during writing',()=>{
  assert.equal(reviewGuideStep('overall',false),0);
  assert.equal(reviewGuideStep('group',true),1);
  assert.equal(reviewGuideStep('confirm',false),2);
  assert.equal(reviewGuideStep('adjust',false),4);
  assert.equal(reviewGuideStep('summary',false),5);
  assert.equal(reviewGuideStep('writing',false),null);
  assert.equal(reviewGuideStep('calculating',false),null);
});
