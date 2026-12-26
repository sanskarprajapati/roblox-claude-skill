# Guide for agents

You are making a vertical 3D story short: 1080x1920, 30 fps, about one new shot every 1.6 s, eased push-ins,
one lime caption word at a time. Unofficial project, not affiliated with or endorsed by Roblox.

Follow the steps in order. Commands run from the repository root unless a step says otherwise.

## 1. Set up (once)

Needs Node 22.6 or newer, Python 3, ffmpeg and ffprobe. Building or converting characters also needs
numpy and Pillow.

```bash
cd template && npm install && npm run setup
```

Optional: `bash characters/fetch_cast.sh --accept-terms` downloads the characters used in our videos. They contain
Roblox catalogue items under their owners' terms, so ask the user before running it.

## 2. Ask the user

- The idea, or ask you to pitch three.
- Length. Start with 30 to 60 seconds (about 95 to 190 words).
- Voice: their own recording, or any voice tool they like. Do not pick one for them.
- 3D tool: the included three.js template, or their own. What we used, as a suggestion only:
  [forma](https://github.com/wrong-nebula/forma) (GPL-3.0) for modelling, three.js in Remotion for rendering.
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
[{"text": "Leo has a small one.", "cam": "push", "size": 20, "flash": false, "see": "Leo with one balloon"}]
```

`text` is the next words of the script, none skipped. `cam` is `push`, `pull`, `whip`, `drift`, `pan`, `crane`
or `static`. `size` is the move strength in percent (`"left"` flips a pan, `"down"` a crane). Use `push` for about
two thirds of shots and `flash` on punchlines. Then:

```bash
python3 tools/build_shotlist.py template/episode/words.json template/episode/shots.spec.json -o template/episode/shots.json
```

## 6. Code the shots

One function per shot in `template/src/shots/`, registered by number in `shots/index.ts`. Read `shots/h.ts`
for the helpers and `demo1.ts`, `demo2.ts` for examples, then replace the demo. Set `CAST_AVATARS`,
`CROWD_AVATARS` and `CAPTION_NAMES` in `template/src/config.ts`. Look in `assets/CATALOG.md` for existing models;
add the ones you use to `MODELS` in `template/src/world/kit.ts`.

## 7. Check stills

```bash
cd template
npm run tsc
npm run sheet
```

Open `out/sheet.jpg`. Every shot needs a clear subject, nothing cut off or floating, a readable face, and room
for the caption at 67% height. Fix and repeat. `npm run stills -- --scale 0.5 90 200` renders chosen frames.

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
npm run render
npm run check
```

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
