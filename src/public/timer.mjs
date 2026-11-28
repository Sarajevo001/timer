export function validateSchedule(schedule) {
  if (Array.isArray(schedule) === false || schedule.length === 0) {
    throw new Error('区間を設定してください');
  }
  for (const segment of schedule) {
    if (segment === null || typeof segment !== 'object' || typeof segment.name !== 'string' || segment.name.trim().length === 0 || segment.name.length > 100 || Number.isSafeInteger(segment.minutes) === false || segment.minutes < 5 || segment.minutes % 5 !== 0 || segment.minutes > 1440) {
      throw new Error('区間名と5分単位の時間を設定してください');
    }
  }
  if (schedule.reduce((sum, segment) => sum + segment.minutes, 0) > 1440) {
    throw new Error('合計は1440分以内にしてください');
  }
}
export class Timer {
  constructor(schedule, clock) {
    validateSchedule(schedule);
    this.schedule = schedule.map(segment => Object.freeze({...segment}));
    this.clock = clock;
    this.total = this.schedule.reduce((sum, segment) => sum + segment.minutes * 60000, 0);
    this.reset();
  }
  replaceSchedule(next) {
    validateSchedule(next);
    const snapshot = this.tick();
    if (this.state === 'finished') {
      throw new Error('終了後はリセットしてください');
    }
    const locked = this.state === 'ready' ? 0 : snapshot.index + (this.state === 'running' ? 1 : 0);
    for (let i = 0; i < locked; i++) {
      if (next[i] === undefined || next[i].name !== this.schedule[i].name || next[i].minutes !== this.schedule[i].minutes) {
        throw new Error('編集できない区間が変更されています');
      }
    }
    if (this.state === 'paused') {
      if (next[snapshot.index] === undefined) {
        throw new Error('進行中の区間は削除できません');
      }
      const end = next.slice(0, snapshot.index + 1).reduce((sum, segment) => sum + segment.minutes * 60000, 0);
      if (end <= snapshot.elapsed) {
        throw new Error('進行中の区間は経過時間より長くしてください');
      }
    }
    this.schedule = next.map(segment => Object.freeze({...segment}));
    this.total = this.schedule.reduce((sum, segment) => sum + segment.minutes * 60000, 0);
    const updated = this.tick();
    updated.crossed += snapshot.crossed;
    return updated;
  }
  reset() {
    this.state = 'ready';
    this.elapsed = 0;
    this.started = 0;
    this.completed = 0;
  }
  start() {
    if (this.state !== 'ready' && this.state !== 'paused') {
      throw new Error('開始できない状態です');
    }
    this.started = this.clock();
    this.state = 'running';
  }
  pause() {
    if (this.state !== 'running') {
      throw new Error('停止できない状態です');
    }
    const snapshot = this.tick();
    if (this.state === 'running') {
      this.elapsed = snapshot.elapsed;
      this.state = 'paused';
    }
    return snapshot;
  }
  tick() {
    const elapsed = Math.min(this.total, this.elapsed + (this.state === 'running' ? Math.max(0, this.clock() - this.started) : 0));
    let boundary = 0;
    let index = 0;
    for (const segment of this.schedule) {
      boundary += segment.minutes * 60000;
      if (elapsed < boundary) {
        break;
      }
      index++;
    }
    const crossed = index - this.completed;
    this.completed = index;
    if (elapsed === this.total) {
      this.elapsed = elapsed;
      this.state = 'finished';
      return {elapsed, index, remaining: 0, progress: 1, crossed};
    }
    const duration = this.schedule[index].minutes * 60000;
    return {elapsed, index, remaining: boundary - elapsed, progress: 1 - (boundary - elapsed) / duration, crossed};
  }
}
