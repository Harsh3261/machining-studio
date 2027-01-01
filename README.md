# Machining Studio

Free browser CAM by Harsh Patel. Accuracy first, client-side only. Separate from Part Studio.

This is a **test bench**: it has not been proven on any machine. Everything runs on the device. There is no server, no account and no tracking.

## What it does

**Check a program** reads a Fanuc-type lathe or mill program, cuts the part on screen and lists what needs a look:

- fast moves through metal, and tools that run into the chuck or jaws
- stop messages that name the wrong tool for a size, and offsets that belong to another tool
- threads, taps, drills, feeds and speeds that break a rule of the trade, each with its sum
- how far each tool must stand out of its holder to clear the part, and holders that would touch it
- a steady rest or a tailstock that a tool runs into, and a steady rest that sits on a thread, a step or the raw bar
- every code it cannot follow and every value it had to assume, by name, so that a clean result does not hide a gap

It follows jumps, loops, `#` values and called programs, two-spindle lathes, driven tools, milling with G12.1 and G7.1, taps, slot cutters, thread mills, and a table that turns about A or B. Tap the part to read a size and see which tool cut it. Each point can be settled with a reason.

**A part from Part Studio.** Part Studio, at the same web address, can send a part over with one press. It lays the part down in the browser's own store and opens this page with `#part=<id>`. This page picks it up, shows the shape, name, number, material and size, and lists its holes, threads and sizes with limits. Once a program is opened, every face is measured, the limits are held against the finished sizes, and every threaded hole is looked for in the program: a STEP file alone cannot say that a thread is missing. When the part is changed or sent again in Part Studio, the page says so. Speeds and feeds are never filled in.

**Make a program.** From the finished part, sent from Part Studio or opened as a STEP file, it writes a first draft for a lathe or a 3-axis mill: two set-ups, a tool list with starting speeds and feeds, a holder for each tool and how far it has to stand out, and the G-code for Fanuc type and Haas controls. A casting can be the raw piece, and a bar that already has the finished diameter is left alone. The checker that reads other people's programs then reads this one, cuts it and measures every face. What it does not make is listed: holes from the side, sloped and curved faces on a mill, and on a lathe everything that is not round. Bolt holes, flats and slots of a turned part come as a second job on a mill, which starts from the piece that the lathe leaves. The code is in `src/make/`. Outlines are worked out with Clipper2 (Boost licence, `lib/clipper2-LICENSE.txt`).

**Tools.** A library of common cutters with a drawing, what each is for, how to hold it and where to start with speed and feed; recipes for common features, with how to measure them; and a list of the tools you have, which the mill planner then uses. It is written from common shop practice and is in `src/shop/`.

**Hold it against paper.** Each of these is optional and stays on the device:

| Given | What comes back |
|---|---|
| The last version that ran well | Every line that differs, sorted by kind, and the finished sizes that moved |
| The drawing sizes with their limits | Whether the program aims inside them, which tool and offset makes each one, and the change to make from a measured size |
| The tool list from the setup sheet | Tools that are missing, left over, or of another kind, size, angle or insert number |
| Offsets and `#` values saved from the control | Empty or copied lengths, wrong radius or tip number, large wear. Wear and radius are used in the cut |
| A machine from the library | Speed, travel and turning size held against the published figures |

From these it makes a release sheet with a fingerprint of the program, a draft setup sheet with the first stop of each tool, and a time for each tool.

**Compare with a 3D model.** Open the finished part as a STEP file. The page finds by itself how the model lies in the machine, then measures every face of it against the exact path of the tools: on size, metal left on, cut too deep, out of place, or not cut. A STEP file can also be the raw piece, such as a casting or a forging.

You can open your own files. They stay in the page's memory and are not stored or sent.

**Plan a part** plans two made-up parts, writes their programs for Fanuc, Haas and LinuxCNC, and reads them back with a separate checker. It also has a library of 1,214 machines, a guide of 214 tools, holders and accessories, and tables of hydraulic ports and of what holds long parts.

## Run it

It is plain HTML and JavaScript with no build step. Browsers do not load modules from a double-clicked file, so serve the folder:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

On its own web address it also opens without a connection. After any change, run `npm run release` so that devices fetch the new version.

## Tests

```
npm test             # engine: planted faults and slips, jumps, rules, papers, offsets, holders, single codes, and the 3D models
npm install          # only for the page tests
npx playwright install chromium
npm run test:page    # the page at four sizes, with files opened by hand, and without a connection
```

`tests/real-interpreter*.mjs` compare the reader with LinuxCNC's own interpreter, move by move. They need LinuxCNC.

## Where things are

| Folder | What is in it |
|---|---|
| `src/film/` | Check a program: `macro.js` runs the program the way a control does, `read.js`, `lathe.js`, `mill.js` read the text, `simlathe.js`, `simmill.js` cut the metal, `hold.js` is the chuck and jaws, `holders.js` is what holds the tool, `known.js` names the codes that are not followed, `model.js` places and measures the 3D model, `model-text.js` puts that into words, `findings.js` lists what to look at with `rules.js`, `changes.js`, `toollist.js`, `offsets.js`, `clock.js` and `extra.js`, `view.js` and `flat.js` draw, `page.js` and `papers.js` are the page |
| `src/plan-*.js`, `post-*.js`, `check-*.js` | Plan a part: plan, write the program, read it back. The checkers share no code with the other two |
| `src/machines.js`, `src/codes.js` | Machine figures and builder codes, with the page each came from. A missing figure means not known, not "no limit" |
| `src/film/sent.js`, `sent-page.js` | A part from Part Studio: reads the store (database `studio-handover`, table `parts`), checks every word and number in it, and shows it. It never writes to that store |
| `tests/` | The tests above. `parcels.mjs` holds two made-up parts in the form that Part Studio sends |
| `samples/` | The two made-up parts as STEP files, finished and raw. They end in `.txt` because some hosts refuse `.step`. `tools/make-models.py` draws them from their sizes, not from the programs |
| `lib/`, `fonts/` | three.js r128 (MIT), occt-import-js 0.0.23 with Open CASCADE (LGPL 2.1, loaded only when a model is opened), Barlow and Red Hat Mono (OFL), with their licences |

## What it cannot see

- Tool lengths and work zeros as they really stand on the machine. It uses the sizes given on the page, and only checks saved offsets for being empty, copied or odd.
- The layout of offset files on every control. It reads published forms of G10 and `#` lines and plain lists, and counts the lines it does not understand.
- Turret, guarding and vises. Holders, the steady rest and the tailstock are generic shapes from basic sizes, not any maker's model.
- Two turrets cutting at the same moment. Wait codes are compared and put on one clock, but the cuts are drawn one after the other.
- Tilted planes and tilting heads, a table that turns two ways, and moves of the second spindle. They are named when they occur.
- With a 3D model, it compares shape only. Tolerances, threads and finish are not in the model.
- What a machine builder's own M-codes do, unless you write it in.
- A part that was sent in another browser. On an iPhone, a page on the Home Screen has a store of its own: use a STEP file there.

A clean result is not proof that a program is safe to run. Prove it out at the machine as usual.

## House rule

All parts and programs in this repo are made up. No company's drawings, programs or data belong here, in the examples or in the tests.

Not connected to or endorsed by any CAD, CAM or machine company.
