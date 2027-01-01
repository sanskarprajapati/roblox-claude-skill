/** deterministic 0..1 noise (never use Math.random in a render) */
export const rnd = (i: number) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
