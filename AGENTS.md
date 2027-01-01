# Guide for agents

You are making a vertical 3D story short: 1080x1920, 30 fps, one gliding camera, actions that land on
the spoken word, no visible hard cuts, one lime caption word at a time. Unofficial project, not affiliated with or endorsed by Roblox.

Follow the steps in order. Commands run from the repository root unless a step says otherwise.

## 1. Set up (once)

Needs Node 22.6 or newer, Google Chrome, Python 3, ffmpeg and ffprobe. Building or converting characters also needs
numpy and Pillow.

```bash
cd template && npm install && npm run setup
```

**Get the real cast.** Our videos use detailed characters with real hair and clothes. They contain Roblox catalogue
items under their owners' terms, so they are not in this repository. Tell the user this is what the videos in the README
look like, ask if they accept those terms, and only then run:

```bash
bash characters/fetch_cast.sh --accept-terms
```

Without it everything still works, with a plain starter cast. `CAST_AVATARS` picks the full cast when it is there.

## 2. Ask the user

- The idea, or ask you to pitch three.
- Length. Start with 30 to 60 seconds (about 95 to 190 words).
- Voice: their own recording, or any voice tool they like. Do not pick one for them.
- 3D tool: the included three.js template, or their own. What we used, as a suggestion only:
  [forma](https://github.com/wrong-nebula/forma) (GPL-3.0) for modelling, three.js for the scenes, filmed live in Chrome.
  The GLB files in `assets/glb/` open in other 3D tools.

## 3. Write the script

Write an original story. Never copy another creator's script, names or gags.

- Open with one rule in one breath ("In this town, every secret becomes a balloon.").
- Then: one extreme example with exact numbers, the narrator, a few town jokes, a big event that escalates,
  a discovery, and an ending that was already visible in shot 1.
- About 3.2 words per second, sentences of 6 or 7 words, one picture per sentence.

Save it to `template/episode/script.txt` and get the user's approval before building anything.

## 4. Get words.json

With a voice recording, convert the tool's word timings to `template/episode/words.json`:
`[{"w":"In","t0":0.04,"t1":0.21}, ...]`. No pause longer than 0.4 s.

For a silent draft, estimate them, and replace them once the voice exists:

```bash
python3 tools/estimate_words.py template/episode/script.txt -o template/episode/words.json
```

## 5. Write the shot list

`template/episode/shots.spec.json` has one entry per shot:

```json
[{"text": "Leo has a small one. He ate the last cookie.", "join": "whip", "see": "Leo, smug; the cookie comes up on its word"}]
```

`text` is the next words of the script, none skipped. `see` is what the viewer sees and what moves. `join` is how the
shot begins:

| join | use it for |
|---|---|
| `whip` | another place or person: the camera swings away and lands on the new shot |
| `melt` | the same place, or the same subject in a new world: both shots dissolve while both cameras move |
| `cut` | a punchline. Rare |

```bash
python3 tools/build_shotlist.py template/episode/words.json template/episode/shots.spec.json -o template/episode/shots.json
```

Shots last 1.2 to 12 s, about 3 to 5 s on average. For the older style with a hard cut every 1.6 s add `--style cuts`;
there `cam` is `push`, `pull`, `whip`, `drift`, `pan`, `crane` or `static` and `size` is its strength in percent.

## 6. Code the shots

Read [docs/filming.md](docs/filming.md) first. It explains the camera, the timing and the light.

One function per shot in `template/src/shots/`, registered by number in `shots/index.ts`. Read `shots/h.ts`
for the helpers and `demo.ts` for examples, then replace the demo. Film in the real places (`c.place`) with recorded
movement (`act`). Do not build streets or rooms from boxes: fetch a real place or prop first. Set `CAST_AVATARS`,
`CROWD_AVATARS` and `CAPTION_NAMES` in `template/src/config.ts`. Look in `assets/CATALOG.md` for existing models;
add the ones you use to `MODELS` in `template/src/world/kit.ts`.

- The older built town still works, for a toy-like look. Without `c.place` you film there. Pick a backdrop by x: the red school (x -35 to 35), open lawn and a green hill (45 to 125), houses (-45 to
  -125). Change it between shots, so the video does not sit in front of one house.
- Inside, `c.room("hall")` is a school corridor and `c.room("home")` a living room (`template/src/world/rooms.ts`).
- The classroom model (`sets/school`) has no back wall: build one if the camera looks that way.
- Houses and trees between the camera and its subject are hidden for the whole shot. Set `c.clearView = false` when
  something has to sit on one of them.

## 7. Check stills

```bash
cd template
npm run tsc
npm run sheet                      # out/sheet.jpg: the middle of every shot
npm run strip -- 130 160 --step 3  # out/strip.jpg: many frames in a row, for movement and joins
```

Look at both. Every shot needs a clear subject, nothing cut off or floating, a readable face, and nothing important
behind the caption at 67% height. Look at every join, and at every action on its word. Fix and repeat.
`npm run stills -- --scale 1 --passes 12 90 200` makes chosen frames at full quality, and `npm run studio` is a preview player.

## 8. Mix the sound (skip for a silent draft)

```bash
python3 tools/mix.py voice.wav --music assets/music/bouncy_bed_c120.mp3 --sfx template/episode/sfx.json -o template/public/audio/master.wav
```

`sfx.json` is a list like `[{"t": 1.2, "file": "ui_pop_0.wav", "gain_db": -6}]`. Delete an old `master.wav`
before making a silent draft of a new story.

## 9. Render and check

Run one render at a time.

```bash
cd template
npm run render -- --scale 0.5 --passes 6   # quick rough version
npm run render                             # full quality
npm run check
```

It films in parts of 8 seconds and keeps finished ones, so an interrupted render goes on where it stopped. Any change
to the code, the episode or the assets films everything again.

Look at the video itself too. Passing the check does not mean it looks good.

## 10. Credits

List the models the video used and print the lines for the description:

```bash
python3 tools/credits.py bench_yellow mailbox
```

CC-BY models must be credited in the video description.

## Cost

Use a small, fast model for file work, word timings, shot specs, repetitive shot code, checks and credits.
Use a stronger model only for story and look decisions. If you can start sub-agents, give each one clear job.
