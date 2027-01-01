// Tables for the Tools page. Ports: from our own Part Studio, where every value has two sources (SAE J1926-1, ISO 6149-1, ISO 1179-1). Lengths in mm.
// name, thread, diameter of the seat at the face, depth of the seat, its angle a side (0: none), spot face, full thread down to, tap drill down to
export const PORTS = [
  ["SAE -2", "5/16-24", 9.0932, 1.8796, 12, 17.0688, 9.906, 11.8872],
  ["SAE -3", "3/8-24", 10.6934, 1.8796, 12, 19.05, 9.906, 11.8872],
  ["SAE -4", "7/16-20", 12.3698, 2.3622, 12, 21.0312, 11.5316, 13.8938],
  ["SAE -5", "1/2-20", 13.97, 2.3622, 12, 23.0124, 11.5316, 13.8938],
  ["SAE -6", "9/16-18", 15.6464, 2.4638, 12, 24.6126, 12.7, 15.4686],
  ["SAE -8", "3/4-16", 20.5994, 2.54, 15, 30.1752, 14.2748, 17.4752],
  ["SAE -10", "7/8-14", 23.9268, 2.54, 15, 34.1376, 16.6624, 19.8374],
  ["SAE -12", "1-1/16-12", 29.1592, 3.302, 15, 41.275, 19.05, 23.0124],
  ["SAE -14", "1-3/16-12", 32.3342, 3.302, 15, 44.831, 19.05, 23.0124],
  ["SAE -16", "1-5/16-12", 35.5092, 3.302, 15, 48.514, 19.05, 23.0124],
  ["SAE -20", "1-5/8-12", 43.5102, 3.3528, 15, 57.658, 19.05, 23.0124],
  ["SAE -24", "1-7/8-12", 49.8348, 3.3528, 15, 65.024, 19.05, 23.0124],
  ["SAE -32", "2-1/2-12", 65.7098, 3.3528, 15, 88.392, 19.05, 23.0124],
  ["ISO 6149 M8×1", "M8x1", 9.1, 1.6, 12, 17, 10, 11.5],
  ["ISO 6149 M10×1", "M10x1", 11.1, 1.6, 12, 20, 10, 11.5],
  ["ISO 6149 M12×1.5", "M12x1.5", 13.8, 2.4, 15, 23, 11.5, 14],
  ["ISO 6149 M14×1.5", "M14x1.5", 15.8, 2.4, 15, 25, 11.5, 14],
  ["ISO 6149 M16×1.5", "M16x1.5", 17.8, 2.4, 15, 28, 13, 15.5],
  ["ISO 6149 M18×1.5", "M18x1.5", 19.8, 2.4, 15, 30, 14.5, 17],
  ["ISO 6149 M22×1.5", "M22x1.5", 23.8, 2.4, 15, 33, 15.5, 18],
  ["ISO 6149 M27×2", "M27x2", 29.4, 3.1, 15, 40, 19, 22],
  ["ISO 6149 M30×2", "M30x2", 32.4, 3.1, 15, 44, 19, 22],
  ["ISO 6149 M33×2", "M33x2", 35.4, 3.1, 15, 49, 19, 22],
  ["ISO 6149 M42×2", "M42x2", 44.4, 3.1, 15, 58, 19.5, 22.5],
  ["ISO 6149 M48×2", "M48x2", 50.4, 3.1, 15, 63, 22, 25],
  ["ISO 1179 G 1/8", "G1/8", 9.8, 1, 0, 15, 8.5, 10.5],
  ["ISO 1179 G 1/4", "G1/4", 13.2, 1.5, 0, 20, 12.5, 15.5],
  ["ISO 1179 G 3/8", "G3/8", 16.7, 2, 0, 23, 12.5, 15.5],
  ["ISO 1179 G 1/2", "G1/2", 21, 2.5, 0, 28, 15, 19],
  ["ISO 1179 G 3/4", "G3/4", 26.5, 2.5, 0, 33, 16.5, 20.5],
  ["ISO 1179 G 1", "G1", 33.3, 2.5, 0, 41, 19, 24],
  ["ISO 1179 G 1 1/4", "G1-1/4", 42, 2.5, 0, 51, 21.5, 26.5],
  ["ISO 1179 G 1 1/2", "G1-1/2", 47.9, 2.5, 0, 56, 22.5, 27.5]
];
// How to read an insert and a holder code. Letters as in ISO 1832 and ISO 5608
export const CODES = [
  { code: 'CNMG 120408', say: 'A turning insert, metric. The same one in inch is CNMG 432.', parts: [['C', 'Shape: C 80°, D 55°, V 35°, W 80° with three corners, S 90°, T 60°, R round'], ['N', 'Clearance under the edge: N 0°, B 5°, C 7°, P 11°'], ['M', 'Tolerance: M normal, G ground closer'], ['G', 'Hole and chip breaker: G both sides, M one side, A hole only, T and W hole for a screw'], ['12', 'Length of the cutting edge, about 12 mm. In inch: 4 is a circle of 4/8 inch inside the insert'], ['04', 'Thickness: 03 is 3.18 mm, T3 3.97, 04 4.76, 06 6.35. In inch: 3 is 3/16'], ['08', 'Nose radius: 04 is 0.4 mm, 08 0.8, 12 1.2. In inch: 2 is 2/64, so 1/32 inch']] },
  { code: 'PCLNR 2525M12', say: 'A holder for the outside.', parts: [['P', 'How the insert is held: P lever in the hole, D or M clamp from above, S screw'], ['C', 'Shape of the insert, as above'], ['L', 'Way of the edge: L 95°, J 93°, B 75°, S 45°, V 72.5° both ways'], ['N', 'Clearance of the insert, as above'], ['R', 'Right hand cuts toward the chuck, L left hand, N both'], ['25 25', 'Height and width of the shank in mm'], ['M', 'Length: H 100 mm, K 125, M 150, P 170'], ['12', 'Edge length of the insert']] },
  { code: 'A25R-SCLCR09', say: 'A boring bar.', parts: [['A', 'Bar: S steel, A steel with coolant through it, C or E carbide'], ['25', 'Diameter of the bar in mm'], ['R', 'Length: K 125 mm, M 150, Q 180, R 200, S 250, T 300'], ['S C L C R', 'As on a holder: screw, 80°, 95°, clearance 7°, right hand'], ['09', 'Edge length of the insert']] },
  { code: '16 ER 1.5 ISO', say: 'A threading insert.', parts: [['16', 'Edge length. 11 is small, 16 common, 22 for coarse threads'], ['E', 'E outside, I inside'], ['R', 'Right hand insert, L left hand'], ['1.5 ISO', 'Full profile for one pitch. AG60 or A60 is for a range of pitches and leaves the crest as it is']] },
];
// Which holder and when to go longer
export const REACH = [['Up to 3 times the tool diameter', 'Any sound holder. Keep the tool as short as the cut allows.'], ['3 to 5 times', 'Still a normal long tool. Lighter cuts, and a holder that runs true.'], ['More than 5 times, or a wall beside the hole', 'Bring the holder closer instead of a longer tool: a slim shrink fit or ER extension, or a long slim holder.'], ['More than 8 times', 'A stepped set-up: thick at the spindle, one step down near the tip, carbide or damped. Ask the tool maker.'], ['Boring bars', 'Steel bar up to about 4 times its diameter, carbide about 6, damped 7 to 10. Clamp 3 to 4 diameters.'], ['Each joint', 'Costs a little stiffness and runout. One long holder is better than a holder with two extensions.']];
// Long parts on a lathe: what holds them, which diameters steady rests take, and which lathes list one. Read from the pages named; the order of work is workshop practice
export const LONG = {
  rule: [['Up to 3 times its diameter out of the chuck', 'The chuck alone.'], ['3 to 6 times', 'A tailstock with a centre in the free end.'], ['6 to 12 times', 'A steady rest as well, close behind the cuts. To work on the end itself it takes the place of the tailstock.'], ['More than 12 times', 'Two steady rests, or one that follows the tool.']],
  order: ['Hold the bar short, face the end and drill a centre hole.', 'Pull it out and bring in the tailstock.', 'Turn a round, smooth seat for the rollers, and check that it runs true.', 'Close the steady rest on the seat with the spindle stopped.', 'Take the tailstock away if the end is to be faced or bored.'],
  take: [['SCHUNK THL plus 100', 7, 66], ['SRG 1', 20, 35], ['SRG 2', 30, 60], ['SRG 2.1', 12, 60], ['SRG 4', 43, 85], ['SLU-3Z', 16, 152], ['SLU-3.1Z', 20, 165], ['SLU-4Z', 30, 245], ['SLU-5Z', 45, 310], ['By hand, on a Puma 4100', 25, 200], ['By hand, on a Puma 5100', 35, 330]],
  lathes: [['Puma 4100', 'Option, by hand or hydraulic'], ['Puma 5100', 'Option, by hand or hydraulic'], ['Puma 600, 700, 800', 'Option, by hand or hydraulic'], ['Puma DNT2100, DNT2600', 'Option'], ['Okuma LB3000 EX III, LB4000 EX III', 'Option, fixed rollers or self-centring'], ['Haas ST-20L to ST-55', 'Option: the mount and the hydraulics. The steady rest itself is bought apart'], ['Hyundai Wia L300, L400', 'Option, hydraulic']],
  from: [['CADEM', 'https://cadem.com/?p=2146'], ['SCHUNK', 'https://schunk.com/au/en/workpiece-clamping-technology/lathe-chucks/steady-rests/thl-plus/thl-plus-100-m-b/p/000000000000825114'], ['Puma 4100 and 5100', 'https://images.machineryhouse.com.au/products/I8003/PDF/PUMA%204100_5100%20series.pdf'], ['Okuma', 'https://www.okuma.com/files/documents/LB-EX-III-Series.pdf'], ['Haas', 'https://www.haascnc.com/productivity/workholding/srp-2.html'], ['Hyundai Wia', 'https://media.nagel-gruppe.de/assets/839/l300-series-eng-v1.2.pdf']],
};
