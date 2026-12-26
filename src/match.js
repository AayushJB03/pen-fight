// Turn, round and match rules. Best of three; no graphics or physics in here.
import { other } from './sim.js';

export class Match {
  constructor(target = 2) {
    this.target = target;
    this.score = { me: 0, rival: 0 };
    this.starter = this.turn = 'me';
    this.winner = null;
    this.opening = true; // the next flick is the round's first
  }

  #award(who) {
    this.score[who]++;
    this.starter = other(this.starter); // take turns going first
    if (this.score[who] >= this.target) this.winner = who;
    return { type: this.winner ? 'match' : 'round', winner: who };
  }

  flicked(off) {
    this.opening = false;
    if (off.me && off.rival) return { type: 'replay' };
    if (off.me || off.rival) return this.#award(off.me ? 'rival' : 'me');
    return this.skip();
  }

  caught(who) { return this.#award(other(who)); }

  // Running out of time passes the turn but doesn't use up the gentle opening flick.
  skip() {
    this.turn = other(this.turn);
    return { type: 'next' };
  }

  startRound() {
    this.turn = this.starter;
    this.opening = true;
  }
}
