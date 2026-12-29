queria uma cidade e na cidade todo mundo gosta da Helena menos eu uma menina cabelo Mel olhos Mel Claro e ela fala que prefere a Katherine todas as pessoas rejeitam ela por ela gostar da vilã mas teve um dia que ela disse uma frase que mudou a cidade- as pessoas me chamam de egoísta e manipuladora Mas é verdade que eu só aprendi a me defender quando você passa a vida sendo machucada e tendo que lutar por si mesma você entende que ninguém vai colocar você em primeiro lugar então eu faço isso eu me protejo antes de que alguém tenho chance de me destruir seja a melhor pessoa do mundo mas eu consegui sobreviver
depois disso todo mundo daquela cidade começou me tratar bem mas ninguém conseguia me copiar e essa minha história a terceira duplicata só que a melhor de todas# roblox-claude-skill

Unofficial  issue if
something breaks.

A skill and starter project that lets your coding agent make vertical "In this town..." story shorts with blocky
3D characters: 1080x1920, 30 fps, a new shot about every 1.6 seconds, eased camera push-ins and one-word lime
captions. It works with any coding agent that can read files and run commands.

## What the videos look like

| | | |
|---|---|---|
| ![A giant boy towers over the town while a see-through kid walks by](docs/examples/hook.gif) | ![A giant mayor puts his name on every sign](docs/examples/giant-mayor.gif) | ![Grandma grows huge and the kid celebrates](docs/examples/finale.gif) |

Watch the full short (2:12, no sound): [docs/examples/say-my-name.mp4](docs/examples/say-my-name.mp4). It is one of our
own videos, made with the same style and tools but with our full cast, not the starter characters. Model credits are in
[docs/examples/CREDITS.md](docs/examples/CREDITS.md).

## Give this to your agent

> Clone https://github.com/sanskarprajapati/roblox-claude-skill, read AGENTS.md and make a short about X.

To install it as a skill (macOS or Linux), run `./install.sh` in your clone.

## Try it by hand

You need Node 22.6+, Python 3 and ffmpeg.

```bash
git clone https://github.com/sanskarprajapati/roblox-claude-skill
cd roblox-claude-skill/template
npm install
npm run setup
npm run sheet      # one still per shot, in out/sheet.jpg
npm run render     # out/episode.mp4 (silent until you add a voice)
npm run check
```

## What is inside

| folder | what it holds |
|---|---|
| `template/` | Remotion + three.js starter with a short demo story |
| `tools/` | word timings, shot list, sound mix, video check, credits |
| `characters/` | build the starter cast, fetch ours, export to GLB |
| `assets/` | characters, props, sets, faces, textures, fonts, sound effects, music (see `assets/CATALOG.md`) |

## Your voice, your 3D tool

Use any voice you like, including your own. The project only needs a voice WAV file and the time of each word.

For our videos we used [forma](https://github.com/wrong-nebula/forma) to model our own props and three.js inside
Remotion to render. That is only a suggestion. The GLB assets open in Blender, Unity, Godot and most other 3D
tools. The forma sources are in `assets/forma/`.

## Characters

An original starter cast is included: Leo, Mia, Dad, Mom, Grandma, Teacher, Mayor and Baker. They are defined in
`characters/starter_cast.json`, so you can change them or add your own.

The 33 base characters from our videos contain Roblox catalogue items, so they are not in this repository. This
script downloads them to your machine, under their owners' terms (read those before you publish):

```bash
bash characters/fetch_cast.sh --accept-terms
```

```bash
python3 characters/build_starter.py                                # needs numpy and Pillow
python3 characters/avatar_to_glb.py --all assets/avatars/starter   # GLB export
```

## Licences

- Code: MIT, see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Assets: each has its own licence, listed in [CREDITS.md](CREDITS.md). CC-BY models must be credited in the
  description of any video that shows them (`python3 tools/credits.py <name> ...` prints the lines).
- Remotion has its own licence: free for individuals and small companies. Check https://remotion.dev/license.
- Roblox is a trademark of Roblox Corporation. This project is not affiliated with or endorsed by them.
