# Machining Studio

Free browser CAM by Harsh Patel. Accuracy first, client-side only. Separate from Part Studio.

This is a **test bench**: it has not been proven on any machine. Everything runs on the device. There is no server, no account and no tracking.

## What it does

**Check a program** reads a Fanuc-type lathe or mill program, cuts the part on screen and lists what needs a look:

- fast moves through metal, and tools that run into the chuck or jaws
- stop messages that name the wrong tool for a size
- offsets, tap feeds, cycles, decimal points and thread depths that look wrong
- each finished diameter, with the tool that cuts it last
- how far each tool must stand out of its holder to clear the part, and holders that would touch it
- every code it cannot follow, by name, so that a clean result does not hide a gap

It handles two-spindle lathes, driven tools and an indexed A axis, with collet chucks, turning holders and boring bars drawn as simple shapes.

**Compare with a 3D model.** Open the finished part as a STEP file. The page finds by itself how the model lies in the machine, then measures every face of it against the exact path of the tools: on size, metal left on, cut too deep, out of place, or not cut. A STEP file can also be the raw piece, such as a casting or a forging.

You can open your own files. They stay in the page's memory and are not stored or sent.

**Plan a part** plans two made-up parts, writes their programs for Fanuc, Haas and LinuxCNC, and reads them back with a separate checker. It also has a library of 1,039 machines.

## Run it

It is plain HTML and JavaScript with no build step. Browsers do not load modules from a double-clicked file, so serve the folder:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Tests

```
npm test             # engine: planted faults and slips, jaw distances, holders, single codes, and the 3D models
npm install          # only for the page tests
npx playwright install chromium
npm run test:page    # the page at four sizes, with files opened by hand
```

`tests/real-interpreter*.mjs` compare the reader with LinuxCNC's own interpreter, move by move. They need LinuxCNC.

## Where things are

| Folder | What is in it |
|---|---|
| `src/film/` | Check a program: `read.js`, `lathe.js`, `mill.js` read the text, `simlathe.js`, `simmill.js` cut the metal, `hold.js` is the chuck and jaws, `holders.js` is what holds the tool, `known.js` names the codes that are not followed, `model.js` places and measures the 3D model, `model-text.js` puts that into words, `findings.js` lists what to look at, `view.js` draws, `page.js` is the page |
| `src/plan-*.js`, `post-*.js`, `check-*.js` | Plan a part: plan, write the program, read it back. The checkers share no code with the other two |
| `src/machines.js`, `src/codes.js` | Machine figures and builder codes, with the page each came from. A missing figure means not known, not "no limit" |
| `tests/` | The tests above |
| `samples/` | The two made-up parts as STEP files, finished and raw. They end in `.txt` because some hosts refuse `.step`. `tools/make-models.py` draws them from their sizes, not from the programs |
| `lib/`, `fonts/` | three.js r128 (MIT), occt-import-js 0.0.23 with Open CASCADE (LGPL 2.1, loaded only when a model is opened), Barlow and Red Hat Mono (OFL), with their licences |

## What it cannot see

- The values in the control: tool lengths, wear offsets, work zeros, parameters. It uses the sizes given on the page.
- Turret, tailstock, guarding and vises. Holders are generic shapes from basic sizes, not any maker's model.
- Jumps (IF, GOTO, WHILE) and programs that are called but not in the file. Programs below the main one in the same file are followed.
- Tilted planes, polar and cylinder modes on a lathe, and moves of the second spindle. They are named when they occur.
- With a 3D model, it compares shape only. Tolerances, threads and finish are not in the model.
- What a machine builder's own M-codes do.

A clean result is not proof that a program is safe to run. Prove it out at the machine as usual.

## House rule

All parts and programs in this repo are made up. No company's drawings, programs or data belong here, in the examples or in the tests.

Not connected to or endorsed by any CAD, CAM or machine company.
