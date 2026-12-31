# Machining Studio

Free browser CAM by Harsh Patel. Accuracy first, client-side only. Separate from Part Studio.

This is a **test bench**: it has not been proven on any machine. Everything runs on the device. There is no server, no account and no tracking.

## What it does

**Check a program** reads a Fanuc-type lathe or mill program, cuts the part on screen and lists what needs a look:

- fast moves through metal, and tools that run into the chuck or jaws
- stop messages that name the wrong tool for a size
- offsets, tap feeds, cycles, decimal points and thread depths that look wrong
- each finished diameter, with the tool that cuts it last

It handles two-spindle lathes, driven tools and an indexed A axis. You can open your own file. It stays in the page's memory and is not stored or sent.

**Plan a part** plans two made-up parts, writes their programs for Fanuc, Haas and LinuxCNC, and reads them back with a separate checker. It also has a library of 1,039 machines.

## Run it

It is plain HTML and JavaScript with no build step. Browsers do not load modules from a double-clicked file, so serve the folder:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Tests

```
npm test             # engine: 40 planted faults and 22 planted slips, and the jaw distances
npm install          # only for the page tests
npx playwright install chromium
npm run test:page    # the page at four sizes
```

`tests/real-interpreter*.mjs` compare the reader with LinuxCNC's own interpreter, move by move. They need LinuxCNC.

## Where things are

| Folder | What is in it |
|---|---|
| `src/film/` | Check a program: `read.js`, `lathe.js`, `mill.js` read the text, `simlathe.js`, `simmill.js` cut the metal, `hold.js` is the chuck and jaws, `findings.js` lists what to look at, `view.js` draws, `page.js` is the page |
| `src/plan-*.js`, `post-*.js`, `check-*.js` | Plan a part: plan, write the program, read it back. The checkers share no code with the other two |
| `src/machines.js`, `src/codes.js` | Machine figures and builder codes, with the page each came from. A missing figure means not known, not "no limit" |
| `tests/` | The tests above |
| `lib/`, `fonts/` | three.js r128 (MIT), Barlow and Red Hat Mono (OFL), with their licences |

## What it cannot see

- Turret, tailstock, guarding, vises and real tool holders. Holders are simple guesses.
- Jumps (IF, GOTO, WHILE) and programs that are called but not in the file.
- What a machine builder's own M-codes do.

A clean result is not proof that a program is safe to run. Prove it out at the machine as usual.

## House rule

All parts and programs in this repo are made up. No company's drawings, programs or data belong here, in the examples or in the tests.

Not connected to or endorsed by any CAD, CAM or machine company.
