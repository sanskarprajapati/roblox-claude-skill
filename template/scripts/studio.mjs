// A preview player in your own browser: npm run studio, then open the printed address. Ctrl+C stops it.
import { bundle, serve } from "./stage.mjs";
const { url } = await serve(await bundle());
console.log(`open ${url}?play=1&scale=0.5   (restart after changing code)`);
