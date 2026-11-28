import {Timer, validateSchedule} from './timer.mjs';
const elements = Object.fromEntries(['status', 'segment', 'countdown', 'elapsed', 'total', 'progress', 'start', 'pause', 'reset', 'sound', 'schedule', 'add'].map(id => [id, document.getElementById(id)]));
const key = 'xo-timer-schedule-v1';
let schedule = [{name: 'メイン', minutes: 140}];
let audio = null;
let timer;
let starting = false;
let activeAlarm = null;
let speechTimeout = null;
let alarmGeneration = 0;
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
  minutes.min = '1';
  minutes.max = '1440';
  minutes.step = '1';
  minutes.value = String(segment.minutes);
  minutes.setAttribute('aria-label', '分');
  const remove = document.createElement('button');
  remove.textContent = '削除';
  remove.addEventListener('click', () => {
    if (remove.disabled === false) {
      row.remove();
      applyEdit();
    }
  });
  const state = document.createElement('span');
  state.className = 'entry-state';
  name.addEventListener('change', applyEdit);
  minutes.addEventListener('change', applyEdit);
  row.append(name, minutes, remove, state);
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
function stopAlarm() {
  alarmGeneration++;
  if (activeAlarm !== null) {
    activeAlarm.stop();
    activeAlarm = null;
  }
  if (speechTimeout !== null) {
    clearTimeout(speechTimeout);
    speechTimeout = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
function alarm() {
  if (audio === null || audio.state !== 'running') {
    throw new Error('アラームを再生できません');
  }
  stopAlarm();
  const generation = alarmGeneration;
  const oscillator = audio.createOscillator();
  activeAlarm = oscillator;
  oscillator.onended = () => {
    if (activeAlarm === oscillator) {
      activeAlarm = null;
    }
    oscillator.disconnect();
    gain.disconnect();
    if (generation === alarmGeneration && 'speechSynthesis' in window) {
      const speech = new SpeechSynthesisUtterance('お時間です');
      speech.lang = 'ja-JP';
      speech.onend = () => {
        if (generation === alarmGeneration) {
          clearTimeout(speechTimeout);
          speechTimeout = null;
        }
      };
      speech.onerror = () => report(new Error('音声を再生できません'));
      window.speechSynthesis.speak(speech);
      speechTimeout = setTimeout(() => window.speechSynthesis.cancel(), 8000);
    }
  };
  const gain = audio.createGain();
  oscillator.frequency.value = 660;
  gain.gain.value = 0;
  const start = audio.currentTime;
  for (let i = 0; i < 3; i++) {
    gain.gain.setValueAtTime(0.12, start + i * 0.25);
    gain.gain.setValueAtTime(0, start + i * 0.25 + 0.13);
  }
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(start + 0.75);
}
function render(snapshot) {
  const finished = timer.state === 'finished';
  elements.segment.textContent = finished ? '終了' : timer.schedule[snapshot.index].name;
  elements.countdown.textContent = formatTime(snapshot.remaining);
  elements.elapsed.textContent = formatTime(Math.floor(snapshot.elapsed / 1000) * 1000);
  elements.total.textContent = formatTime(timer.total - snapshot.elapsed);
  elements.progress.value = snapshot.elapsed / timer.total;
  document.querySelector('.clock').style.borderColor = 'hsl(' + (120 * (1 - snapshot.progress)) + ' 80% 55%)';
  elements.start.disabled = starting === true || timer.state === 'running' || finished;
  elements.start.textContent = timer.state === 'paused' ? '再開' : 'スタート';
  elements.pause.disabled = timer.state !== 'running';
  const locked = starting === true || finished;
  elements.reset.disabled = starting;
  elements.add.disabled = locked;
  for (const [index, row] of Array.from(elements.schedule.children).entries()) {
    const completed = timer.state !== 'ready' && index < snapshot.index;
    const current = timer.state !== 'ready' && index === snapshot.index;
    const readOnly = locked || completed || (current && timer.state === 'running');
    row.children[0].disabled = readOnly;
    row.children[1].disabled = readOnly;
    row.children[2].disabled = readOnly || current;
    row.children[3].textContent = completed ? '終了済み' : current ? '進行中' : '予定';
    row.dataset.state = completed ? 'completed' : current ? 'current' : 'future';
  }
  if (snapshot.crossed > 0) {
    try {
      alarm();
    } catch (error) {
      report(error);
    }
  }
}
function applyEdit() {
  try {
    save();
  } catch (error) {
    report(error);
    elements.schedule.replaceChildren();
    for (const segment of timer.schedule) {
      addRow(segment);
    }
    render(timer.tick());
  }
}
function save() {
  const next = Array.from(elements.schedule.children, row => ({name: row.children[0].value.trim(), minutes: Number(row.children[1].value)}));
  validateSchedule(next);
  render(timer.tick());
  const snapshot = timer.replaceSchedule(next);
  elements.status.textContent = '';
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch (error) {
    report(error);
  }
  schedule = next;
  render(snapshot);
}
elements.add.addEventListener('click', () => {
  addRow({name: '新しい区間', minutes: 5});
  applyEdit();
});
elements.start.addEventListener('click', async () => {
  starting = true;
  render(timer.tick());
  try {
    try {
      await enableAudio();
    } catch (error) {
      report(error);
    }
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
  stopAlarm();
  timer.reset();
  elements.schedule.replaceChildren();
  for (const segment of timer.schedule) {
    addRow(segment);
  }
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
