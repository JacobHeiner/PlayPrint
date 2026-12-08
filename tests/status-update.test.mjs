import assert from 'node:assert/strict';
import test from 'node:test';
import { planStatusUpdate, statusFeedChoice } from '../app/domain/status-update.js';

test('legacy Playing labels can renew without awarding a second activity transition', () => {
  for (const status of ['Playing', 'Currently Playing', ' currently   playing ']) {
    const previous = { status };
    assert.deepEqual(planStatusUpdate('Playing', previous), { save:true, achievementTransition:false, renewPlaying:true });
    assert.deepEqual(planStatusUpdate('Playing', previous, false, true), { save:false, achievementTransition:false, renewPlaying:false });
  }
  assert.deepEqual(planStatusUpdate('Playing', { status:'Paused' }), { save:true, achievementTransition:true, renewPlaying:false });
  assert.deepEqual(planStatusUpdate('Completed', { status:'Completed' }), { save:false, achievementTransition:false, renewPlaying:false });
  assert.deepEqual(planStatusUpdate('Playing', { status:'Playing' }, true), { save:true, achievementTransition:false, renewPlaying:false });
});

test('only opt-in Playing with a real note can appear on Home; all other status choices are unchanged', () => {
  assert.equal(statusFeedChoice('Playing','  \t ',true), false);
  assert.equal(statusFeedChoice('Playing',' note ',true), true);
  assert.equal(statusFeedChoice('Playing','note',false), false);
  assert.equal(statusFeedChoice('Playing','note',undefined), undefined);
  for (const status of ['Completed', 'Paused', 'Dropped']) assert.equal(statusFeedChoice(status,'',true), true);
});
