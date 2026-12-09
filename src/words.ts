// Board handles are two letters and a number, like an arcade cabinet: "TQ 47".
// Picked by the game, never typed, so there are no names and no rude words.
const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O: they read as 1 and 0
export const FIRST = L.split('');
export const SECOND = L.split('');
export const handleOf = (a: number, b: number, n: number) => `${FIRST[a]}${SECOND[b]} ${n}`;
