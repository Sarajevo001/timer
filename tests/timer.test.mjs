import test from 'node:test';
import assert from 'node:assert/strict';
import {Timer, validateSchedule} from '../src/public/timer.mjs';
test('140 minutes, boundaries, pause, resume and reset', () => {
  let now = 0;
  const timer = new Timer([{name: 'A', minutes: 5}, {name: 'B', minutes: 135}], () => now);
  timer.start();
  now = 300000;
  assert.equal(timer.tick().crossed, 1);
  assert.equal(timer.tick().index, 1);
  assert.equal(timer.tick().crossed, 0);
  timer.pause();
  now += 60000;
  assert.equal(timer.tick().elapsed, 300000);
  timer.start();
  now += 8100000;
  assert.equal(timer.tick().crossed, 1);
  assert.equal(timer.state, 'finished');
  timer.reset();
  assert.equal(timer.tick().elapsed, 0);
});
test('invalid input and transition', () => {
  assert.throws(() => validateSchedule([]));
  assert.throws(() => validateSchedule([{name: 'A', minutes: 6}]));
  assert.throws(() => validateSchedule([{name: '', minutes: 5}]));
  const timer = new Timer([{name: 'A', minutes: 5}], () => 0);
  assert.throws(() => timer.pause());
});
