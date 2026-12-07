const state = { n: 0 };
export function bump() { state.n++; return state.n; }
export const box = state;
