import {Timer, validateSchedule} from './timer.mjs';
const elements = Object.fromEntries(['status', 'segment', 'countdown', 'total', 'progress', 'start', 'pause', 'reset', 'sound', 'schedule', 'add', 'save'].map(id => [id, document.getElementById(id)]));
const key = 'xo-timer-schedule-v1';
let schedule = [{name: 'メイン', minutes: 140}];
let audio = null;
let timer;
let starting = false;
let activeAlarm = null;
function report(error) {
  elements.status.textContent = error.message;
}
try {
  const stored = localStorage.getItem(key);
  if (stored !== null) {
    const parsed = JSON.parse(stored);
    validateSchedule(parsed);
    schedule = parsed;
  }
} catch (error) {
  report(error);
}
timer = new Timer(schedule, () => performance.now());
function addRow(segment) {
  const row = document.createElement('div');
  row.className = 'entry';
  const name = document.createElement('input');
  name.value = segment.name;
  name.maxLength = 100;
  name.setAttribute('aria-label', '区間名');
  const minutes = document.createElement('input');
  minutes.type = 'number';
  minutes.min = '5';
  minutes.max = '1440';
  minutes.step = '5';
  minutes.value = String(segment.minutes);
  minutes.setAttribute('aria-label', '分');
  const remove = document.createElement('button');
  remove.textContent = '削除';
  remove.addEventListener('click', () => row.remove());
  row.append(name, minutes, remove);
  elements.schedule.append(row);
}
for (const segment of schedule) {
  addRow(segment);
}
function formatTime(ms) {
  const seconds = Math.ceil(ms / 1000);
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
async function enableAudio() {
  if (audio === null) {
    audio = new AudioContext();
  }
  await audio.resume();
}
function alarm() {
  if (audio === null || audio.state !== 'running') {
    throw new Error('アラームを再生できません');
  }
  if (activeAlarm !== null) {
    activeAlarm.stop();
  }
  const oscillator = audio.createOscillator();
  activeAlarm = oscillator;
  oscillator.onended = () => {
    if (activeAlarm === oscillator) {
      activeAlarm = null;
    }
    oscillator.disconnect();
    gain.disconnect();
  };
  const gain = audio.createGain();
  oscillator.frequency.value = 660;
  gain.gain.value = 0.12;
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 2);
}
function render(snapshot) {
  const finished = timer.state === 'finished';
  elements.segment.textContent = finished ? '終了' : timer.schedule[snapshot.index].name;
  elements.countdown.textContent = formatTime(snapshot.remaining);
  elements.total.textContent = formatTime(timer.total - snapshot.elapsed);
  elements.progress.value = snapshot.elapsed / timer.total;
  document.querySelector('.clock').style.borderColor = 'hsl(' + (120 * (1 - snapshot.progress)) + ' 80% 55%)';
  elements.start.disabled = starting === true || timer.state === 'running' || finished;
  elements.start.textContent = timer.state === 'paused' ? '再開' : 'スタート';
  elements.pause.disabled = timer.state !== 'running';
  const locked = starting === true || timer.state !== 'ready';
  elements.reset.disabled = starting;
  elements.add.disabled = locked;
  elements.save.disabled = locked;
  for (const control of elements.schedule.querySelectorAll('input, button')) {
    control.disabled = locked;
  }
  if (snapshot.crossed > 0) {
    alarm();
  }
}
function save() {
  const next = Array.from(elements.schedule.children, row => ({name: row.children[0].value.trim(), minutes: Number(row.children[1].value)}));
  validateSchedule(next);
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch (error) {
    report(error);
  }
  schedule = next;
  timer = new Timer(schedule, () => performance.now());
}
elements.add.addEventListener('click', () => addRow({name: '', minutes: 5}));
elements.save.addEventListener('click', () => {
  try {
    save();
    render(timer.tick());
    elements.status.textContent = '保存しました';
  } catch (error) {
    report(error);
  }
});
elements.start.addEventListener('click', async () => {
  starting = true;
  render(timer.tick());
  try {
    if (timer.state === 'ready') {
      save();
    }
    await enableAudio();
    timer.start();
  } catch (error) {
    report(error);
  } finally {
    starting = false;
    render(timer.tick());
  }
});
elements.pause.addEventListener('click', () => {
  try {
    render(timer.pause());
  } catch (error) {
    report(error);
  }
});
elements.reset.addEventListener('click', () => {
  if (activeAlarm !== null) {
    activeAlarm.stop();
    activeAlarm = null;
  }
  timer.reset();
  render(timer.tick());
});
elements.sound.addEventListener('click', async () => {
  try {
    await enableAudio();
    alarm();
  } catch (error) {
    report(error);
  }
});
setInterval(() => {
  if (timer.state === 'running') {
    try {
      render(timer.tick());
    } catch (error) {
      report(error);
    }
  }
}, 100);
render(timer.tick());
