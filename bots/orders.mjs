import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { log } from '../src/dev/log.ts';

const HELP = {
  help: 'this list',
  look: 'trainers in sight and what they have roaming',
  save: 'a summary of the save',
  raid: 'raid WHO [WHAT]: WHO is an alias or address, WHAT a creature id, a species or nothing for any',
  duel: 'duel WHO',
  hatch: 'hatches the first egg that is ready',
  bubble: 'bubble WHAT',
  roam: 'roam WHAT on|off',
  wait: 'wait SECONDS',
  meet: 'meet WHO [SECONDS]: waits until WHO is in sight',
  steal: 'steal on|off',
  defend: 'defend on|off',
  'die-at': 'die-at give|got|claim|open|...: kills the process just before it sends the next one',
  quit: 'leaves cleanly',
};

/** What a test, or a person at another terminal, can tell a trainer to do. */
export class Orders {
  constructor({ store, brain, mesh, leave }) {
    Object.assign(this, { store, brain, mesh, leave });
  }

  async run(line) {
    const [word, ...a] = line.trim().split(/\s+/);
    const { store } = this;
    const view = store.getView();
    const toast = view.toast?.id;
    /** The store answers a refused action with a toast. */
    const done = () => {
      const t = store.getView().toast;
      return t && t.id !== toast && t.tone === 'bad' ? { ok: false, why: t.text } : { ok: true };
    };
    switch (word) {
      case 'help':
        return { ok: true, orders: HELP };
      case 'look':
        return { ok: true, nearby: view.nearby };
      case 'save': {
        const { creatures, roaming, outgoing, hunt, hosted, eggs, berries, snares, heat, alias, me, journal } = view.save;
        return {
          ok: true, alias, me, berries, snares, heat, eggs: eggs.length, roaming,
          creatures: creatures.map(({ chain, ...c }) => ({ ...c, chain: chain.length })),
          outgoing: outgoing.map(o => ({ to: o.to, id: o.creature.id })),
          hunt: hunt && { creatureId: hunt.creatureId, phase: hunt.phase, rounds: hunt.log.length },
          hosted: hosted && { creatureId: hosted.creatureId, thief: hosted.thief },
          battle: view.battle && { kind: view.battle.kind, round: view.battle.state.round, ending: view.battle.state.ending },
          journal: journal.slice(0, 8).map(j => j.text),
        };
      }
      case 'raid': {
        const t = this.#who(a);
        const c = this.#what(t.creatures, a[0]);
        log('ordered to raid', t.alias, c.species, c.id);
        return this.brain.raid(t.address, c.id);
      }
      case 'duel':
        await store.actions.challenge(this.#who(a).address);
        return done();
      case 'hatch': {
        const egg = view.save.eggs.find(e => e.hatchAt <= Date.now());
        if (!egg) return { ok: false, why: 'No egg is ready.' };
        store.actions.hatch(egg.id);
        return done();
      }
      case 'bubble':
        store.actions.bubble(this.#what(view.save.creatures, a[0]).id);
        return done();
      case 'roam':
        store.actions.setRoaming(this.#what(view.save.creatures, a[0]).id, a[1] !== 'off');
        return done();
      case 'wait':
        await sleep(Number(a[0]) * 1000);
        return { ok: true };
      case 'meet': {
        const seconds = /^\d+$/.test(a.at(-1)) ? Number(a.pop()) : 60;
        for (const until = Date.now() + seconds * 1000; ; await sleep(250)) {
          try {
            return { ok: true, trainer: this.#who([...a]) };
          } catch (e) {
            if (Date.now() > until) throw e;
          }
        }
      }
      case 'steal':
      case 'defend':
        this.brain.set({ [word]: a[0] !== 'off' });
        return { ok: true };
      case 'die-at':
        this.mesh.dieAt = a[0] ?? '';
        return { ok: true };
      case 'quit':
        setTimeout(() => this.leave(0), 50);
        return { ok: true };
      default:
        return { ok: false, why: `No such order: ${word}. Try help.` };
    }
  }

  /** Takes the words that name a trainer off `words`: aliases may hold spaces. */
  #who(words) {
    const all = this.store.getView().nearby;
    for (let n = words.length; n > 0; n--) {
      const want = words.slice(0, n).join(' ').toLowerCase();
      const t = all.find(x => x.address === want || x.alias.toLowerCase() === want);
      if (!t) continue;
      words.splice(0, n);
      return t;
    }
    throw new Error(`Nobody called "${words.join(' ')}" is in sight. In sight: ${all.map(t => t.alias).join(', ') || 'no one'}.`);
  }

  #what(creatures, want) {
    const c = want
      ? creatures.find(x => x.id === want) ?? creatures.find(x => x.species === want && !x.starter)
      : creatures.find(x => !x.starter && !x.bubble);
    if (!c) throw new Error(`No ${want ?? 'creature to take'} there.`);
    return c;
  }

  async #answer(line) {
    try {
      return await this.run(line);
    } catch (e) {
      return { ok: false, why: e.message };
    }
  }

  serve(socket) {
    socket.on('error', () => {});
    createInterface({ input: socket }).on('line', async line => {
      if (line.trim()) socket.write(`${JSON.stringify(await this.#answer(line))}\n`);
    });
  }

  /** Stops at the first order that fails. */
  async script(text) {
    for (const line of text.split('\n')) {
      if (!line.trim() || line.startsWith('#')) continue;
      const r = await this.#answer(line);
      log('order', line.trim(), JSON.stringify(r));
      if (!r.ok) return false;
    }
    return true;
  }
}
