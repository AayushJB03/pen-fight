// The classmates you face, in order, and how each one plays.
// aimError/powerError: how shaky they are. careless: chance they ignore the chalk stopping.
// favourite: the power they lean towards (null = whatever works best).
export const RIVALS = [
  { name: 'Chintu', pen: 'ball', line: 'Is this how you hold it?', aimError: 0.4, powerError: 0.28, careless: 0.25, favourite: 0.45,
    pace: { write: [4, 7], warn: 1.2, watch: [1.3, 1.9], bluff: 0 } },
  { name: 'Pinky', pen: 'ball', line: 'Teacher? What teacher?', aimError: 0.15, powerError: 0.15, careless: 0.85, favourite: null,
    pace: { write: [2.6, 6], warn: 0.95, watch: [1.3, 2.1], bluff: 0.1 } },
  { name: 'Golu', pen: 'marker', line: 'Full power or nothing!', aimError: 0.12, powerError: 0.11, careless: 0.4, favourite: 0.8,
    pace: { write: [2.2, 5.5], warn: 0.85, watch: [1.4, 2.2], bluff: 0.2 } },
  { name: 'Meera', pen: 'metal', line: 'I calculated the angle.', aimError: 0.1, powerError: 0.11, careless: 0.03, favourite: null,
    pace: { write: [1.8, 5], warn: 0.75, watch: [1.4, 2.3], bluff: 0.25 } },
  { name: 'Rocky Bhaiya', pen: 'metal', line: 'Nobody beats the last bench.', aimError: 0.05, powerError: 0.06, careless: 0.08, favourite: null,
    pace: { write: [1.5, 4.5], warn: 0.65, watch: [1.4, 2.4], bluff: 0.3 } },
];

export const TWO_PLAYER_PACE = { write: [2.5, 6], warn: 0.9, watch: [1.3, 2.1], bluff: 0.15 };
