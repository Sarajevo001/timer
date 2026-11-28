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
  assert.throws(() => validateSchedule([{name: 'A', minutes: 1.5}]));
  assert.throws(() => validateSchedule([{name: '', minutes: 5}]));
  const timer = new Timer([{name: 'A', minutes: 5}], () => 0);
  assert.throws(() => timer.pause());
});

test('all 28 five-minute boundaries and color progress', () => {
  let now = 0;
  const timer = new Timer(Array.from({length: 28}, (_, i) => ({name: String(i), minutes: 5})), () => now);
  timer.start();
  for (let i = 0; i < 28; i++) {
    now = i * 300000 + 150000;
    assert.equal(timer.tick().progress, 0.5);
    now = (i + 1) * 300000;
    assert.equal(timer.tick().crossed, 1);
    assert.equal(timer.tick().crossed, 0);
  }
  assert.equal(timer.state, 'finished');
});
test('late tick and total limit', () => {
  let now = 0;
  const timer = new Timer([{name: 'A', minutes: 5}, {name: 'B', minutes: 5}], () => now);
  timer.start();
  now = 700000;
  assert.equal(timer.tick().crossed, 2);
  assert.equal(timer.tick().elapsed, 600000);
  assert.throws(() => validateSchedule([{name: 'A', minutes: 1440}, {name: 'B', minutes: 5}]));
});

test('live schedule preserves elapsed and protects completed and running segments', () => {
  let now = 0;
  const a = {name: 'A', minutes: 5};
  const b = {name: 'B', minutes: 10};
  const timer = new Timer([a, b], () => now);
  timer.start();
  now = 360000;
  assert.equal(timer.tick().index, 1);
  assert.throws(() => timer.replaceSchedule([{...a, name: 'X'}, b]));
  assert.throws(() => timer.replaceSchedule([a, {...b, minutes: 15}]));
  assert.equal(timer.replaceSchedule([a, b, {name: 'C', minutes: 5}]).elapsed, 360000);
  timer.pause();
  assert.equal(timer.replaceSchedule([a, {...b, minutes: 15}]).remaining, 840000);
  now += 60000;
  assert.equal(timer.tick().elapsed, 360000);
  timer.start();
  now += 840000;
  assert.equal(timer.tick().elapsed, 1200000);
  assert.equal(timer.state, 'finished');
});

test('one minute precision and invalid values', () => {
  for (const minutes of [1, 7, 13, 140]) {
    validateSchedule([{name: 'A', minutes}]);
  }
  for (const minutes of [0, -1, 1.5, NaN, '7', 'ABC']) {
    assert.throws(() => validateSchedule([{name: 'A', minutes}]));
  }
});

test('paused edit recalculates remaining and resumes without resetting', () => {
  let now = 0;
  const timer = new Timer([{name: 'A', minutes: 7}, {name: 'B', minutes: 13}], () => now);
  timer.start();
  now = 120000;
  timer.pause();
  const snapshot = timer.replaceSchedule([{name: 'A', minutes: 9}, {name: 'B', minutes: 11}]);
  assert.equal(snapshot.elapsed, 120000);
  assert.equal(snapshot.remaining, 420000);
  assert.equal(timer.total - snapshot.elapsed, 1080000);
  timer.replaceSchedule([{name: 'A', minutes: 9}, {name: 'B', minutes: 14}]);
  assert.equal(timer.total - timer.tick().elapsed, 1260000);
  timer.start();
  now += 60000;
  assert.equal(timer.tick().elapsed, 180000);
  assert.equal(timer.state, 'running');
});
