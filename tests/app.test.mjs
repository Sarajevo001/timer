import test from 'node:test';
import assert from 'node:assert/strict';

test('UI edits persist, recalculate and resume', async () => {
  class Element {
    constructor() {
      this.children = [];
      this.dataset = {};
      this.style = {};
      this.events = {};
      this.value = '';
      this.disabled = false;
    }
    setAttribute() {}
    append(...children) {
      this.children.push(...children);
      for (const child of children) {
        child.parent = this;
      }
    }
    replaceChildren() {
      this.children = [];
    }
    remove() {
      this.parent.children = this.parent.children.filter(child => child !== this);
    }
    addEventListener(name, callback) {
      this.events[name] = callback;
    }
    async fire(name) {
      await this.events[name]();
    }
  }
  const elements = new Map();
  const storage = new Map();
  globalThis.document = {
    getElementById(id) {
      if (elements.has(id) === false) {
        elements.set(id, new Element());
      }
      return elements.get(id);
    },
    createElement() {
      return new Element();
    },
    querySelector() {
      return new Element();
    }
  };
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value)
  };
  globalThis.AudioContext = class {
    async resume() {}
  };
  const originalInterval = globalThis.setInterval;
  globalThis.setInterval = () => 0;
  try {
    await import('../src/public/app.mjs');
    const rows = elements.get('schedule');
    const total = elements.get('total');
    rows.children[0].children[1].value = '7';
    await rows.children[0].children[1].fire('change');
    assert.equal(total.textContent, '07:00');
    assert.equal(JSON.parse(storage.get('xo-timer-schedule-v1'))[0].minutes, 7);
    rows.children[0].children[1].value = '1.5';
    await rows.children[0].children[1].fire('change');
    assert.equal(rows.children[0].children[1].value, '7');
    await elements.get('start').fire('click');
    assert.equal(rows.children[0].children[1].disabled, true);
    await elements.get('pause').fire('click');
    assert.equal(rows.children[0].children[1].disabled, false);
    rows.children[0].children[1].value = '9';
    await rows.children[0].children[1].fire('change');
    assert.equal(total.textContent, '09:00');
    await elements.get('start').fire('click');
    assert.equal(elements.get('pause').disabled, false);
    await elements.get('add').fire('click');
    assert.equal(rows.children.length, 2);
    assert.equal(JSON.parse(storage.get('xo-timer-schedule-v1')).length, 2);
  } finally {
    globalThis.setInterval = originalInterval;
  }
});
