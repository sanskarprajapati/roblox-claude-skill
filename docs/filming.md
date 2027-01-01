# How the films are made

Five ideas carry the result.

1. **The words drive everything.** Things are seen just before they are named, and the action happens on the word.
2. **Real places, cartoon people.** The background is a 360-degree photograph of a real place, and it lights the scene.
   Only the characters are blocky. Do not model a street or a room from scratch.
3. **Recorded movement.** People move with motion capture, not with sine waves. Things that hop obey gravity.
4. **Light once, film live.** In the built town, how much sky reaches every point is worked out one time (`public/light`).
5. **One moving camera.** Shots are long flights, and they turn into each other instead of cutting.

## Time

A shot is a function of time only. One film frame is the average of 12 passes at slightly different moments, lens
positions and sun positions. That gives motion blur, depth of field, soft shadows and smooth edges together, and it
only works if the same time always gives the same picture. Never use `Math.random`, `Date` or a value that adds up.

```ts
const told = c.since("balloon");                        // seconds since the word, negative before it
if (told > 0) balloonsOn(c, dad, "pop", 1, 2, 2.9, ease(told / 0.35));
```

- `c.said("popped")` seconds into the shot, `c.since("popped")` seconds after it.
- `"popped#2"` the second time it is said in this shot, `"popped-6"` six frames before it.
- Never type a time that depends on the voice. A new recording then retimes the film by itself.
- Start a movement early enough to land on the word: a hand that must be up on "cookie" starts 0.5 s before.

## Places

```ts
c.place("town", 0, 20);                     // names are in src/places.ts; the photograph was taken from x 0, z 20
c.place("sunset", 0, 16, { turn: -25 });    // the same street, turned, with an evening sky
```

- Ready: `town`, `shops`, `pink`, `sunset`, `midnight`, `sunrise`, `garden`, `kitchen`, `home`, `school`, `corridor`, `bedroom`, `balcony`.
- More: pick a name at https://polyhaven.com/hdris (all CC0), run `uv run tools/fetch_places.py <name>`, add a line to
  `src/places.ts`. Add `--sky` for outdoor places where something giant has to stand behind the houses.
- **Stay near the lens point.** The photograph looks right from where it was taken. Keep the camera within about 12 units
  of it and the characters 8 to 20 units in front. Farther away the walls bend.
- **Turn to open floor.** A car or a bed that stands close to the lens in the photograph gets smeared over the ground.
  Try `turn` in steps of 20 and look at stills.
- Things standing far away (beyond `reach`) appear behind the houses when the place has a sky cut-out.

Real props come from https://polyhaven.com/models: `uv run tools/fetch_models.py <name>`, add the name to `REAL` in
`src/world/kit.ts`, then `real(c, "dining_table", [0, 0, 4])`. They have real sizes: 1 metre is 2.86 units (`METRE`).

## Movement

```ts
c.who("mia", 0, 2 + c.lt * 2, { pose: act("walk", { speed: 2 }) });            // speed = how fast she really moves
c.who("leo", 0, 6, { pose: on(c.since("home"), act("surprised")) });           // waits, then reacts on the word
c.who("mom", 2, 0, { pose: act("laugh", { seat: 1.34 }) });                    // sits on a real chair
c.who("dad", 0, 4, { pose: then(act("wait"), (a) => { a.j("Head").rotation.y += 0.4; }) });   // plus a small change
```

- The clips are listed in `assets/motion/clips.txt`. Loops: `walk`, `walk_happy`, `walk_scared`, `sneak`, `march`, `run`.
  Others: `wait`, `idle`, `wave`, `shrug`, `surprised`, `happy`, `laugh`, `cry`, `scared`, `sad`, `eat`, `talk`, `cheer`.
- Give every walking person the `speed` they travel at, or the feet slide.
- Give neighbours another `from`, or they move like twins.
- `big: 1.3` exaggerates, `chest: 0.3` keeps a waiting person upright.
- Faces matter more than anything: turn the head back to the camera before the line ends.
- Vegetables and other small creatures: `veg()` and `army()` in `src/shots/veg.ts`. With `go` they travel by hopping.

## Camera

`c.glide()` is one flight through several framings. The first and last are pinned to the ends of the shot:

```ts
c.glide([
  ["leo",    [6, 6.4, 23],    [0, 5.9, 5], 40],   // when, eye, look, field of view
  ["cookie", [-1, 4.2, 19.5], [0, 5.2, 6], 38],
  [c.dur,    [-3.5, 3.6, 18], [0, 5, 6],   37],
]);
```

- **Get low.** Start most flights at y 1.5 to 3, looking slightly up. That puts bright sky behind the head and makes
  people look big. From eye height and straight ahead the picture goes flat.
- **Stand to the side.** Begin 20 to 30 degrees off the front and swing round. Two shots in a row from the front look
  like a slide show.
- **Fill the frame.** One person should be 60 to 100% of the picture height. Go wide only to show size or a crowd.
- **Change the size of every shot**: a giant from below, over someone's shoulder, a crowd from above, one object close up.
- Give every flight a reason: move in on a secret, back to show the size of something, around a person to the thing behind.
- Two to four framings per shot. Keep neighbours close, or the camera rushes.
- One flight through several shots in the same place: give each of them the same list with `c.fly([[second, eye, look, fov], ...])`.
  The cuts between them cannot be seen.
- For a simple shot use `c.move(eye, look, fov)` with `"cam": "glide"`: a slow arc while moving closer. `size` is the
  angle in degrees.
- `c.dof(point, blur)` sets the sharp point. 2-4 for wide shots, 6-9 for close ones.
- `c.quake(0.2)` shakes, for impacts only.

## Light

`c.light("day" | "morning" | "evening" | "night")`. The stage adds the rest to every normal three.js material: stored
sky light on the town, soft shade under everything that moves, sun through the leaves.

- `c.span` is half the size of the area with sun shadows. Raise it, with `c.fogFar`, when the camera flies far back.
- `c.exposure` brightens the whole picture, `c.bloom` adds glow around bright things.
- `c.punch` is colour strength: 0.14 is the bright look of our videos, 0 is natural.
- New objects need `castShadow = true` to make shade.

## Joins

Film the join itself: `npm run strip -- <frame - 12> <frame + 12> --step 2`.

- A melt works when direction, speed and brightness match on both sides. If it looks like a double exposure, use a whip.
- A whip hides almost anything. Don't put two within a second.
- A town change, a dark sky or a new object should happen inside a shot, not at a join.

## When it looks wrong

| You see | Try |
|---|---|
| The floor looks smeared | Another `turn`, or move the camera closer to the lens point |
| Feet slide | Pass `speed`, the real speed of the character |
| A room looks yellow or blue | Change `tint` in `src/places.ts` |
| Small plain faces and clothes | The full cast is missing, see AGENTS.md step 1 |
| Crowded or brown background | Lower the camera so sky fills the top half, or move to another backdrop |
| The caption covers a face | Look at a lower point, so the face moves up |
| Something floats | It casts no shadow, or it stands above the ground |
| A giant looks normal | Put people or a house next to it, and lower the camera |
| Flat picture | Move the camera to the side of the light, or use a longer lens from further off |
| Stripes in fast movement | More passes: `npm run render -- --passes 20` |
| Shadows cut off at a line | Raise `c.span` |
