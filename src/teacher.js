// writing (safe) -> listening (chalk stops: the warning) -> watching -> writing
export class Teacher {
  constructor(pace, rng = Math.random) {
    this.rng = rng;
    this.setPace(pace);
    this.enter('writing');
  }

  setPace(pace) { this.pace = pace; }

  enter(state) {
    this.state = state;
    const { write, warn, watch } = this.pace;
    const between = ([low, high]) => low + (high - low) * this.rng();
    this.left = state === 'writing' ? between(write) : state === 'listening' ? warn : between(watch);
  }

  // Returns the new state on the tick it changes, otherwise null.
  update(dt) {
    this.left -= dt;
    if (this.left > 0) return null;
    if (this.state === 'writing') this.enter('listening');
    else if (this.state === 'listening') this.enter(this.rng() < this.pace.bluff ? 'writing' : 'watching');
    else this.enter('writing');
    return this.state;
  }
}
