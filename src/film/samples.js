// Two parts invented for this app, with programs written by hand. Not anyone's product, and not proven on a machine.
const HUB1 = `%
O1001 (DRIVE HUB, MADE-UP SAMPLE, SIDE 1)
(MAIN SPINDLE. INCH)
(BLANK 3.500 DIA X 2.62 LONG)
(JAWS START 1.980 BEHIND Z0)
G20
G50 S2500
M1

(ROUGH FACE AND HUB)
N1 (80 DEG ROUGH TURN)
G28 U0 W0
T0101
G96 S600 M3
G0 X3.7 Z0.01 M8
G1 X-0.06 F0.012
G0 X3.6 Z0.1
G71 U0.1 R0.03
G71 P101 Q102 U0.02 W0.004 F0.012
N101 G0 X1.84
G1 Z0 F0.006
G1 X2.0 Z-0.08
G1 Z-1.75 ,R0.06
G1 X3.4
N102 G1 X3.6 W-0.1
G28 U0 W0 M9
M1

(DRILL THROUGH)
N2 (15/16" INSERT DRILL)
T0202
G97 S1200 M3
G0 X0 Z0.2 M8
G1 Z-2.7 F0.005
G0 Z0.2
G28 U0 W0 M9
M1

(ROUGH AND FINISH BORE)
N4 (3/4" BORING BAR 80 DEG)
T0404
G96 S500 M3
G0 X0.9 Z0.1 M8
G71 U0.06 R0.02
G71 P201 Q202 U-0.02 W0.004 F0.008
N201 G0 X1.435
G1 Z0 F0.005
G1 X1.375 Z-0.03
G1 Z-0.5
G1 X1.06
G1 X1.0 Z-0.53
G1 Z-2.6
N202 G0 X0.9
G41 G0 X0.9 Z0.1
G70 P201 Q202
G40 G0 Z0.2
G28 U0 W0 M9
M1

(FINISH FACE AND HUB)
N3 (55 DEG FINISH TURN)
T0303
G96 S800 M3
G0 X2.2 Z0.1 M8
G1 Z0 F0.006
G1 X1.3
G0 X2.2 Z0.1
G42 G0 X2.1 Z0.1
G70 P101 Q102
G40 G0 X3.8 Z0.2
G28 U0 W0 M9
M1

(THREAD RELIEF)
N5 (0.125" GROOVING TOOL)
T0505
G96 S400 M3
G0 X2.3 Z-0.875 M8
G1 X1.86 F0.004
G0 X2.3
G0 X3.8 Z0.2
G28 U0 W0 M9
M1

(2.000-12 THREAD)
N6 (60 DEG THREADING TOOL)
T0606
G97 S700 M3
G0 X2.2 Z0.25 M8
G76 P020060 Q0030 R0010
G76 X1.8978 Z-0.8 P0511 Q0120 F0.08333
G28 U0 W0 M9
M5
M1

M0 (CHECK BEFORE TRANSFER)
(T0404: 1.374/1.376)
(T0404: 0.999/1.001)
(T0303: 1.999/2.001)
M30
%`;
const HUB2 = `%
O1002 (DRIVE HUB, MADE-UP SAMPLE, SIDE 2)
(SUB-SPINDLE. THE PART LIES TOWARD Z PLUS. INCH)
(JAWS START 0.950 BEHIND Z0)
G20
G50 S2500
M1

(ROUGH FACE AND FLANGE)
N1 (80 DEG ROUGH TURN)
G28 U0 W0
T0101
G96 S600 M3
G0 X3.7 Z-0.01 M8
G1 X0.8 F0.012
G0 X3.6 Z-0.1
G71 U0.06 R0.03
G71 P301 Q302 U0.02 W-0.004 F0.012
N301 G0 X3.05
G1 Z0 F0.006
G1 X3.25 Z0.1
N302 G1 Z0.78
G28 U0 W0 M9
M1

(FINISH FACE AND FLANGE)
N3 (55 DEG FINISH TURN)
T0303
G96 S800 M3
G0 X3.4 Z-0.1 M8
G1 Z0 F0.006
G1 X0.9
G0 Z-0.1
G41 G0 X3.4 Z-0.1
G70 P301 Q302
G40 G0 X3.8 Z-0.2
G28 U0 W0 M9
M1

(SEAL GROOVE)
N5 (0.125" FACE GROOVE TOOL)
T0505
G96 S300 M3
G0 X2.6 Z-0.1 M8
G1 Z0.1 F0.003
G0 Z-0.1
G0 X2.45
G1 Z0.1
G1 X2.6
G0 Z-0.1
G28 U0 W0 M9
M5
M1

(SIX BOLT HOLES)
N7 (0.266" DRIVEN DRILL)
T0707
M88 (C AXIS ON)
G97 S2500 M3
G0 X2.875 Z-0.2 C30.0 M8
G83 Z0.85 R0.15 Q1000 F0.004
C90.0
C150.0
C210.0
C270.0
C330.0
G80
G0 Z-0.2
G28 U0 W0 M9
M1

(TWO DRIVE SLOTS)
N9 (3/8" DRIVEN END MILL)
T0909
G97 S2800 M3
G0 X4.2 Z-0.2 C0 M8
G0 Z0.2
G1 X3.04 F0.004
G1 X4.2 F0.02
C180.0
G1 X3.04 F0.004
G1 X4.2 F0.02
G0 Z-0.2
G28 U0 W0 M9
M89 (C AXIS OFF)
M5
M1

M0 (CHECK BEFORE UNLOADING)
(T0303: 3.249/3.251)
(T0505: 2.599/2.601)
(CHANGE TOOL 5 TIP)
M30
%`;
const face = (a, n) => `G0 A${a}.0
G0 X-1.2 Y-0.65
G0 Z0.1
G1 Z0 F40.
G1 X4.3 F24.
G0 Z0.1
G0 Y0.65
G1 Z0 F40.
G1 X-1.2 F24.
G0 Z4.0`;
const BLOCK = `%
O2001 (VALVE BLOCK, MADE-UP SAMPLE)
(BAR 2.625 SQUARE, A AXIS CHUCK ON THE RIGHT. INCH)
(G54 Z0 IS 1.250 ABOVE THE A AXIS)
(G55 Z0 IS 1.768 ABOVE THE A AXIS)
(JAWS START AT X5.5)
G20 G17 G40 G49 G80 G90
G91 G28 Z0
G90

(FACE FOUR SIDES)
T1 M6
G0 G54 X-1.2 Y-0.65
S1500 M3
G43 H1 Z4.0 M8 (2.0" FACE MILL)
${[0, 90, 180, 270].map(face).join('\n')}
G91 G28 Z0 M9
G90
M1

(POCKET, SLOT, COUNTERBORES, EDGE FLAT)
T2 M6
G0 G54 X1.5 Y0
S3000 M3
G43 H2 Z4.0 M8 (1/2" END MILL)
G0 A0.
G0 Z0.1
G1 Z-0.35 F6.
G1 G41 D2 X1.5 Y-0.45 F15.
G1 X2.0
G3 X2.3 Y-0.15 R0.3
G1 Y0.15
G3 X2.0 Y0.45 R0.3
G1 X1.0
G3 X0.7 Y0.15 R0.3
G1 Y-0.15
G3 X1.0 Y-0.45 R0.3
G1 X1.5
G1 G40 Y0
G0 Z4.0
G0 A90.
G0 X1.4 Y0
G0 Z0.1
G1 Z-0.2 F6.
G1 X1.7 F15.
G3 X1.7 Y0 I-0.3 J0
G1 X1.4
G0 Z4.0
G0 A180.
G0 X0.75 Y0
G0 Z0.1
G1 Z-0.15 F6.
G1 X3.25 F15.
G1 Z-0.3 F6.
G1 X0.75 F15.
G0 Z4.0
G0 A270.
G0 X2.6 Y0
G0 Z0.1
G1 Z-0.2 F6.
G1 X2.9 F15.
G3 X2.9 Y0 I-0.3 J0
G1 X2.6
G0 Z4.0
G0 G55 A45.
G0 X1.0 Y0
G0 Z0.1
G1 Z-0.3 F6.
G1 X3.0 F15.
G0 Z4.0
G91 G28 Z0 M9
G90
M1

(TWO PORTS)
T6 M6
G0 G54 A90. X1.4 Y0
S1000 M3
G43 H6 Z4.0 M8 (3/4" DRILL)
G98 G83 X1.4 Y0 Z-1.4 R0.1 Q0.25 F6.
G80
G0 A270.
G98 G83 X2.6 Y0 Z-1.4 R0.1 Q0.25 F6.
G80
G91 G28 Z0 M9
G90
M1

(CROSS HOLES FROM THE EDGE)
T7 M6
G0 G55 A45. X1.6 Y0
S1800 M3
G43 H7 Z4.0 M8 (3/8" DRILL)
G98 G83 X1.6 Y0 Z-1.9 R0.1 Q0.2 F7.
X2.4
G80
G91 G28 Z0 M9
G90
M1

(FOUR BOLT HOLES)
T3 M6
G0 G54 A0. X0.35 Y-0.9
S2500 M3
G43 H3 Z4.0 M8 (3/8" SPOT DRILL)
G98 G81 X0.35 Y-0.9 Z-0.14 R0.1 F8.
Y0.9
X3.4
Y-0.9
G80
G91 G28 Z0 M9
G90
M1
T4 M6
G0 G54 A0. X0.35 Y-0.9
S2800 M3
G43 H4 Z4.0 M8 (0.201" DRILL)
G98 G83 X0.35 Y-0.9 Z-0.8 R0.1 Q0.15 F9.
Y0.9
X3.4
Y-0.9
G80
G91 G28 Z0 M9
G90
M1
T5 M6
G0 G54 A0. X0.35 Y-0.9
S600 M3
G43 H5 Z4.0 M8 (1/4-20 TAP)
G98 G84 X0.35 Y-0.9 Z-0.55 R0.2 F30.
Y0.9
X3.4
Y-0.9
G80
G91 G28 Z0 M9
G90
M1
M30
%`;
const I = 25.4;
export const SAMPLES = {
  lathe: { id: 'lathe', kind: 'lathe', name: 'Drive hub', what: 'Two-spindle lathe', programs: [{ text: HUB1, side: -1, title: 'Side 1' }, { text: HUB2, side: 1, title: 'Side 2' }], blank: { d: 3.5 * I, z0: -2.56 * I, z1: 0.06 * I }, len: 2.5 * I, unit: 'in',
    hold: [{ on: true, face: 1.98 * I, len: 1.25 * I, h: 1.1 * I, d: 203, hole: 66, jaws: 3 }, { on: true, face: 0.95 * I, len: 0.6 * I, h: 1.2 * I, d: 203, hole: 66, jaws: 3 }],
    tools: { '0:1': { kind: 'turn', angle: 80, nose: 0.79375 }, '0:2': { kind: 'drill', d: 15 / 16 * I, cone: 180 }, '0:3': { kind: 'turn', angle: 55, nose: 0.79375 }, '0:4': { kind: 'bore', angle: 80, nose: 0.39688 }, '0:5': { kind: 'groove', w: 3.175, nose: 0.2, ref: 'chuck' }, '0:6': { kind: 'thread' }, '1:1': { kind: 'turn', angle: 80, nose: 0.79375 }, '1:3': { kind: 'turn', angle: 55, nose: 0.79375 }, '1:5': { kind: 'face', w: 3.175, nose: 0.2, ref: 'out' }, '1:7': { kind: 'ldrill', d: 0.266 * I }, '1:9': { kind: 'end', d: 0.375 * I } } },
  mill: { id: 'mill', kind: 'mill', name: 'Valve block', what: 'Mill with a turning axis', programs: [{ text: BLOCK, title: 'Program' }], blank: { shape: 'block', w: 2.625 * I, h: 2.625 * I, d: 2.625 * I, x0: -0.06 * I, x1: 6.5 * I }, zeros: { 54: 1.25 * I, 55: 1.768 * I }, unit: 'in',
    hold: [{ on: true, face: 5.5 * I, len: 1.4 * I, h: 0.95 * I, d: 203, hole: 50, jaws: 4 }],
    tools: { 1: { kind: 'face', d: 2 * I }, 2: { kind: 'end', d: 0.5 * I }, 3: { kind: 'spot', d: 0.375 * I, cone: 90 }, 4: { kind: 'drill', d: 0.201 * I, cone: 140 }, 5: { kind: 'tap', d: 0.25 * I }, 6: { kind: 'drill', d: 0.75 * I, cone: 140 }, 7: { kind: 'drill', d: 0.375 * I, cone: 140 } } },
};
// one slip each. [name, program, text to find, text to put, which one of the finds]
export const SLIPS = {
  lathe: [
    ['The drill goes home from inside the hole', 0, 'G1 Z-2.7 F0.005\nG0 Z0.2', 'G1 Z-2.7 F0.005'], ['The stop message names the wrong tool', 0, '(T0404: 1.374/1.376)', '(T0202: 1.374/1.376)'], ['A tool uses another tool\'s offset', 0, 'T0505', 'T0506'], ['A decimal point is missing', 0, 'G1 X1.86 F0.004', 'G1 X186 F0.004'],
    ['The two thread depths are swapped', 0, 'Q0030 R0010\nG76 X1.8978 Z-0.8 P0511 Q0120', 'Q0120 R0010\nG76 X1.8978 Z-0.8 P0511 Q0030'], ['No limit on the spindle speed', 0, 'G50 S2500\n', ''], ['Nose radius offset left on', 0, 'G40 G0 X3.8 Z0.2', 'G0 X3.8 Z0.2'], ['A fast move goes into the face', 1, 'G0 X2.6 Z-0.1 M8', 'G0 X2.6 Z0.1 M8'],
    ['The spindle turns with the end mill in the slot', 1, 'G1 X3.04 F0.004\nG1 X4.2 F0.02\nC180.0', 'G1 X3.04 F0.004\nC180.0'], ['The cut runs on into the jaws', 1, 'N302 G1 Z0.78', 'N302 G1 Z1.78'], ['An insert message names a tool that is not there', 1, '(CHANGE TOOL 5 TIP)', '(CHANGE TOOL 8 TIP)'],
    ['Two digits are swapped in the bolt circle', 1, 'G0 X2.875 Z-0.2 C30.0', 'G0 X2.785 Z-0.2 C30.0', 'model'],
  ],
  mill: [
    ['The A axis turns with the tool still in the pocket', 0, 'G1 G40 Y0\nG0 Z4.0', 'G1 G40 Y0'], ['A tool uses another tool\'s length', 0, 'G43 H4', 'G43 H3'], ['M80 typed for G80', 0, 'X2.4\nG80', 'X2.4\nM80'], ['The tap feed does not match the thread', 0, 'Z-0.55 R0.2 F30.', 'Z-0.55 R0.2 F24.'],
    ['The wrong work zero is used on the edge', 0, 'G0 G55 A45.\nG0 X1.0 Y0', 'G0 G54 A45.\nG0 X1.0 Y0'], ['A decimal point is missing', 0, 'G1 Z-0.35 F6.', 'G1 Z-35 F6.'], ['A drill is not started', 0, 'S1800 M3', 'S1800'], ['A fast move is typed where a feed belongs', 0, 'G1 X3.25 F15.', 'G0 X3.25'], ['The tool moves over without lifting', 0, 'G1 X1.4\nG0 Z4.0\nG0 A180.\nG0 X0.75 Y0', 'G1 X1.4\nG0 X0.75 Y0\nG0 Z4.0\nG0 A180.'], ['The radius offset of another tool', 0, 'G41 D2', 'G41 D3'], ['The face mill runs into the chuck', 0, 'G1 X4.3 F24.', 'G1 X5.3 F24.'],
    ['Two digits are swapped in the pocket depth', 0, 'G1 Z-0.35 F6.', 'G1 Z-0.53 F6.', 'model'],
  ],
};
export function slip(sample, i) { const [, p, a, b] = SLIPS[sample.kind][i], P = sample.programs.map(q => ({ ...q })), t = P[p].text, at = t.indexOf(a); if (at < 0) throw Error('slip ' + i); P[p].text = t.slice(0, at) + b + t.slice(at + a.length); let k = 0; while (a[k] === b[k] && k < a.length) k++; return { programs: P, run: p, line: t.slice(0, at + k).split('\n').length }; }

// made-up papers that go with the made-up parts: drawing sizes, an older version, a tool list, offsets
const swap = (t, L) => L.reduce((a, [x, y]) => { if (!a.includes(x)) throw Error(x); return a.replace(x, y); }, t);
export const PAPERS = {
  lathe: {
    sizes: '3.250 +.001 -.001 flange\n1.999/2.001 hub\n1.374/1.376 bore\n1.000 +.001 -.001 bore\n2.598/2.602 seal groove\n2.500 length +/-.005\n1.750 length +/-.005',
    old: P => [swap(HUB1, [['U0.02 W0.004 F0.012\nN101', 'U0.02 W0.004 F0.010\nN101'], ['G1 X2.0 Z-0.08', 'G1 X2.002 Z-0.08'], ['(2.000-12 THREAD)', '(2-12 THREAD)']]), swap(HUB2, [['C330.0\n', ''], ['G97 S2800 M3', 'G97 S2400 M3']])].slice(0, P.length),
    tools: 'SIDE 1\nT1  80 DEG ROUGH TURN, 1/32 NOSE\nT2  15/16" INSERT DRILL\nT3  55 DEG FINISH TURN, 1/32 NOSE\nT4  3/4" BORING BAR 80 DEG\nT5  0.125" GROOVING TOOL\nT6  60 DEG THREADING TOOL\nSIDE 2\nT1  80 DEG ROUGH TURN\nT3  55 DEG FINISH TURN\nT5  0.125" FACE GROOVE TOOL\nT7  0.266" DRILL, DRIVEN\nT9  3/8" END MILL, DRIVEN',
    offsets: () => ['%\nG10 P1 X0.0010 Z0. R0.0312 Q3\nG10 P2 X0. Z0. R0. Q0\nG10 P3 X0. Z0.0005 R0.0312 Q3\nG10 P4 X0. Z0. R0.0156 Q2\nG10 P5 X0. Z0. R0. Q0\nG10 P6 X0. Z0. R0. Q0\n%', '%\nG10 P1 X0. Z0. R0.0312 Q4\nG10 P3 X0. Z0. R0.0312 Q4\nG10 P5 X0. Z0. R0. Q0\nG10 P7 X0. Z0. R0. Q0\nG10 P9 X0. Z0. R0. Q0\n%'],
  },
  mill: {
    sizes: '0.750 bore\n0.375 +.005 -.002\n0.800 deep +.03 -.0',
    old: () => [swap(BLOCK, [['G1 Z-0.35 F6.', 'G1 Z-0.34 F6.'], ['S2800 M3', 'S2500 M3'], ['G43 H7 Z4.0 M8', 'G43 H7 Z4.0'], ['(FOUR BOLT HOLES)', '(BOLT HOLES)']])],
    tools: 'T1  2.0" FACE MILL\nT2  1/2" END MILL\nT3  3/8" SPOT DRILL\nT4  0.201" DRILL\nT5  1/4-20 TAP\nT6  3/4" DRILL\nT7  3/8" DRILL',
    offsets: 'No  Length  Wear  Radius  Wear\n1  4.1200  0  1.0000  0\n2  5.2310  0  0.2500  0\n3  4.8800  0  0  0\n4  6.0150  0  0  0\n5  5.7520  0  0  0\n6  7.3040  0  0  0\n7  6.6420  0  0  0',
  },
};
