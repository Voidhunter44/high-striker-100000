// Anonymous board handles are picked from these lists, never typed.
// "TIN GOOSE 44". No free text means no names and no rude words.
export const FIRST = ['TIN', 'BRASS', 'DUSTY', 'LOUD', 'SOUR', 'WOBBLY', 'PAPER', 'PICKLED', 'SALTY', 'RUSTY', 'MUSTARD', 'VELVET', 'CRACKED', 'SPARE', 'LUCKY', 'SOGGY', 'BOILED', 'CRISP', 'GRAND', 'SLEEPY', 'HOLLOW', 'COPPER', 'FUZZY', 'SPOTTED'];
export const SECOND = ['GOOSE', 'KETTLE', 'WALRUS', 'BISCUIT', 'TROMBONE', 'PIGEON', 'LANTERN', 'TURNIP', 'ACORN', 'BADGER', 'PARASOL', 'MAGPIE', 'CUSHION', 'WHISTLE', 'HADDOCK', 'TEAPOT', 'MITTEN', 'NEWT', 'BUCKET', 'OTTER', 'CABBAGE', 'FIDDLE', 'MUFFIN', 'HERON'];
export const handleOf = (a: number, b: number, n: number) => `${FIRST[a]} ${SECOND[b]} ${n}`;
