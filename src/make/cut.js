// Starting cutting data. Deliberately careful: the machine and set-up are unknown.
// Lengths mm, v m/min, f mm/rev, fz mm/tooth. 'judgement' in src = not taken from a source.

export const MATERIALS = [
  { key: 'al', name: 'Aluminium (6061 and like)', iso: 'N', match: /alumin(?:i?um)|\balum?\b|\b(?:1100|2011|2017|2024|5052|5083|5754|6060|6061|6063|6082|7050|7075)(?:-?[TOH]\d*)?\b|\bmic-?6\b|\bA356\b|\bAl(?:Mg|Si|Cu|Zn)[A-Za-z0-9.]*|\b(?:EN[ -]?)?AW-?\d{4}|\b3\.(?:1325|1355|1645|2315|2381|3211|3535|3547|4365)\b/i },
  { key: 'brass', name: 'Brass', iso: 'N', match: /\bbrass\b|\bC(?:260|272|360|377|385|464)(?:00)?\b|\bCuZn\d+[A-Za-z0-9]*|\bCW(?:508L|603N|614N|617N)\b|\b2\.(?:0321|0360|0401|0402)\b/i },
  { key: 'bronze', name: 'Bronze', iso: 'N', match: /\bbronze\b|\bSAE[ -]?660\b|\bC(?:510|521|544|630|863|905|932|954|955)(?:00)?\b|\bCu(?:Sn|Al)\d+[A-Za-z0-9-]*|\bCW(?:450K|452K|453K|307G)\b|\b2\.(?:0966|1020|1030|1090)\b/i },
  { key: 'steel', name: 'Low/medium carbon steel', iso: 'P', match: /\b(?:mild|low[ -]carbon|plain[ -]carbon|carbon)[ -]steel\b|\b(?:AISI|SAE)?[ -]?(?:1008|1010|1018|1020|1045|1117|1141|1144|1215|12L14)\b|\bA36\b|\bS(?:235|275|355)(?:J[R02])?\b|\bSt ?(?:37|52)(?:-\d)?\b|\b(?:C|CK)(?:15|22|35|45)E?\b|\b1\.(?:0038|0402|0503|0577|0715|0718|1141|1191)\b|\bEN(?:1A|3B?|8D?)\b|\b11SMn(?:Pb)?30\b/i },
  { key: 'alloy', name: 'Alloy steel (about 28-32 HRC)', iso: 'P', match: /\balloy[ -]steel\b|\b(?:AISI|SAE)?[ -]?(?:4130|4140|4142|4340)(?:[ -]?HT(?:SR)?)?\b|\b42CrMo(?:S)?4\b|\b34CrNiMo6\b|\b25CrMo4\b|\b1\.(?:6582|7218|7225|7227)\b|\bEN(?:19|24)T?\b|\b709M40\b|\b817M40\b/i },
  { key: 'stainless', name: 'Stainless steel (304, 316)', iso: 'M', match: /\bstainless(?:[ -]steel)?\b|\b(?:AISI|SAE|SS|SUS)?[ -]?(?:303|304|316|321)(?:L|Ti)?\b|\b1\.(?:4301|4305|4306|4307|4401|4404|4435|4541|4571)\b|\bX\d?CrNi(?:Mo)?[A-Za-z]*\d+[-\d]*|\bA[24]-(?:50|70|80)\b/i },
  { key: 'tool', name: 'Tool steel (annealed)', iso: 'P', match: /\btool[ -]steel\b|\b(?:D2|A2|O1|H13|S7)\b|\b1\.(?:2344|2363|2379|2510)\b|\bX15[35]CrVMo12(?:-1)?\b|\b100MnCrW4\b/i },
  { key: 'iron', name: 'Cast iron (grey, ductile)', iso: 'K', match: /\bcast[ -]iron\b|\b(?:gr[ae]y|ductile|nodular)(?:[ -]cast)?[ -]iron\b|\b(?:EN-)?GJ[LS][ -]?\d{3}[-\d]*|\bGG[ -]?(?:15|20|25|30)\b|\bGGG[ -]?(?:40|50|60|70)\b|\b0\.(?:6020|6025|7040|7050)\b|\b5\.(?:1200|1300|1301|3106|3200)\b|\b(?:65-45-12|80-55-06)\b/i },
  { key: 'ti', name: 'Titanium (Ti-6Al-4V)', iso: 'S', match: /\btitanium\b|\bTi[ -]?6[ -]?(?:Al[ -]?4[ -]?V|4)\b|\bTiAl6V4\b|\b3\.(?:7035|7164|7165)\b/i },
  { key: 'plastic', name: 'Plastic (acetal, nylon, PLA)', iso: 'N', match: /\bacetal\b|\bpolyacetal\b|\bdelrin\b|\bPOM(?:-[CH])?\b|\bnylon\b|\bPA ?(?:6|66|12)\b|\bPLA\b|\btecaform\b|\btecamid\b|\bpolyamide\b/i },
];

// Things that look like a listed material but must not be given its data.
const EXCLUDE = /\b(?:17-4|15-5|13-8)(?:\s?PH)?\b|\b(?:410|416|420|430|431|440[ABC]?|duplex|2205|2507)\b|\bharden(?:ed)?\b|\bhigh[ -]carbon\b|\b(?:glass|carbon)[ -](?:filled|fib(?:er|re))|\bGF ?\d{2}\b/i;
// Most specific first, so "aluminium bronze" is bronze and "stainless steel" is not plain steel.
const ORDER = ['ti', 'bronze', 'brass', 'plastic', 'iron', 'stainless', 'tool', 'alloy', 'steel', 'al'];

export const materialOf = name => {
  if (typeof name !== 'string') return null;
  const s = name.replace(/[\u2010-\u2015]/g, '-');
  if (EXCLUDE.test(s)) return null;
  const hrc = /(\d{2})\s*(?:-\s*(\d{2})\s*)?HRC|HRC\s*(\d{2})/i.exec(s);
  if (hrc && Math.max(...hrc.slice(1).filter(Boolean).map(Number)) >= 40) return null;
  return ORDER.find(k => MATERIALS.find(m => m.key === k).match.test(s)) ?? null;
};

export const SOURCES = {
  ufl: { name: 'University of Florida EML2322L drilling and milling speeds and feeds', url: 'https://web.mae.ufl.edu/designlab/Lab%20Assignments/EML2322L-Drilling%20and%20Milling%20Speeds%20and%20Feeds.pdf' },
  haasEnd: { name: 'Haas HTM end mill speeds and feeds (metric)', url: 'https://haascnc.com/content/dam/haascnc/ecommerce-assets/linedrawings/milling/end_mills/speeds-and-feeds/End%20Mills_03-3136%20to%2003-3155,%20HTM,%20Speeds%20and%20Feeds,%20Metric.pdf' },
  haasDrill: { name: 'Haas general purpose carbide drills (metric)', url: 'https://haascnc.com/content/dam/haascnc/ecommerce-assets/linedrawings/holemaking/carbide_drills/speed-n-feeds/Carbide%20Drills,%20General%20Purpose,%20Speeds%20and%20Feeds,%20Metric.pdf' },
  haasIndex: { name: 'Haas indexable drilling feeds and speeds', url: 'https://haascnc.com/content/dam/haascnc/ecommerce-assets/speeds-and-feeds/Indexable_Drilling_Feeds_Speeds.pdf' },
  haasReam: { name: 'Haas reamers speeds and feeds (metric)', url: 'https://haascnc.com/content/dam/haascnc/ecommerce-assets/linedrawings/holemaking/reamers/speeds---feeds/speeds%20and%20feeds%20metric%2003-3222%20to%2003-3240.pdf' },
  haasTurn: { name: 'Haas turning inserts speeds and feeds', url: 'https://www.haascnc.com/content/dam/haascnc/ecommerce-assets/linedrawings/lathe_tooling/turning_inserts/speeds-n-feeds/Turning%20Inserts,%20Speeds%20and%20Feeds.pdf' },
  haasGroove: { name: 'Haas grooving and parting technical data', url: 'https://www.haascnc.com/content/dam/haascnc/ecommerce-assets/speeds-and-feeds/Grooving%20Speeds%20Feeds%20tech%20data.pdf' },
  bass: { name: 'BASS tap application table', url: 'https://www.bass-tools.com/fileadmin/uploads/02_service/downloads/anwendungstabelle_de_en_fr.pdf' },
  haasFace: { name: 'Haas HAPN shell mill speeds and feeds (metric)', url: 'https://haascnc.com/content/dam/haascnc/ecommerce-assets/linedrawings/milling/milling_inserts/speeds-n-feeds/HAPN%20Shell%20Mills%2002-0996%20to%2002-0998%20for%2001-0639%20to%2001-0642%20_%20Metric.pdf' },
  haasFaceHP: { name: 'Haas HPP shell mill speeds and feeds (metric)', url: 'https://haascnc.com/content/dam/haascnc/ecommerce-assets/linedrawings/milling/milling_inserts/Shell%20Mills,%20HPP,%20Speeds%20and%20Feeds,%20Metric.pdf' },
  haasSpot: { name: 'Haas carbide spot drill speeds and feeds', url: 'https://haascnc.com/content/dam/haascnc/ecommerce-assets/linedrawings/holemaking/spot_drills/speed---feeds/03-2222%20to%2003-2231%20Carbide%20Speeds%20and%20Feeds,%20Landscape%20142%20Deg%20Spot%20Drills.pdf' },
  haasChamfer: { name: 'Haas chamfer mill speeds and feeds (metric)', url: 'https://haascnc.com/content/dam/haascnc/ecommerce-assets/linedrawings/milling/chamfer_end_mills/speeds-and-feeds/(03-1070%20to%2003-1083)%20Metric%20Chamfer%20Mills%20Speed%20and%20Feeds.pdf' },
  iscarThread: { name: 'Iscar threading catalogue, cutting speeds (IC908)', url: 'https://iscar.com/Catalogs/publication-2023/english-1/THREADING-CATALOG-62-ver-3-3431159/flipview-THREADING-CATALOG-62-ver-3-3431159/files/basic-html/page301.html' },
  carmexThread: { name: 'Carmex laydown threading parameters (passes per pitch)', url: 'https://cdn.shopify.com/s/files/1/0612/0733/files/Carmex_Laydown_Threading_Parameters.pdf' },
  helical: { name: 'Helical Solutions Machining Guidebook', url: 'https://web.mae.ufl.edu/designlab/Advanced%20Manufacturing/Helical_Machining_Guidebook.pdf' },
  curbell: { name: 'Curbell / Ensinger, Machining Engineering Plastics', url: 'https://www.curbellplastics.com/wp-content/uploads/2022/11/Machining-Engineering-Plastics.pdf' },
};

const KEYS = ['al', 'brass', 'bronze', 'steel', 'alloy', 'stainless', 'tool', 'iron', 'ti', 'plastic'];
const row = (...n) => Object.fromEntries(KEYS.map((k, i) => [k, n[i]]));
//                      al    brass bronze steel alloy stnls tool  iron  ti    plastic
const V = {
  face:           row(  300,  200,  140,   200,  160,  120,  110,  125,  35,   200),
  end:            row(  180,  150,  70,    75,   55,   45,   35,   65,   25,   150),
  hss:            row(  55,   50,   22,    25,   14,   7,    10,   20,   6,    40),
  carbide:        row(  140,  125,  55,    65,   35,   20,   25,   50,   15,   80),
  ream:           row(  20,   18,   10,    12,   10,   5,    7,    12,   4,    18),
  tap:            row(  15,   15,   8,     12,   9,    4,    5,    9,    3,    10),
  turn:           row(  300,  180,  100,   150,  100,  90,   80,   120,  35,   100),
  groove:         row(  150,  120,  70,    80,   70,   60,   50,   60,   25,   100),
  thread:         row(  150,  120,  60,    90,   70,   60,   50,   70,   25,   90),
};
// Feed at a 10 mm end mill, mm/tooth.
const FZ_END = row(     .06,  .05,  .04,   .04,  .035, .03,  .025, .04,  .025, .08);
const FZ_FACE = row(    .10,  .09,  .09,   .12,  .11,  .08,  .10,  .10,  .05,  .12);
const DRILL_K = row(    1,    1,    .75,   .85,  .7,   .65,  .6,   .9,   .55,  1);
const PECK = row(       1,    1,    .6,    .5,   .4,   .3,   .3,   .8,   .3,   .8);
const AP_END = row(     .5,   .5,   .4,    .4,   .3,   .3,   .25,  .4,   .25,  .5);
const F_TURN = row(     .22,  .18,  .16,   .18,  .16,  .15,  .12,  .2,   .12,  .18);
const AP_TURN = row(    2,    1.5,  1.2,   1.5,  1.2,  1.2,  1,    1.5,  1,    2);
const F_GROOVE = row(   .07,  .06,  .045,  .05,  .04,  .04,  .035, .05,  .03,  .08);

// Published speed ranges, m/min, only where the source named for that operation covers the material.
const RANGE = {
  face: { brass: [140, 360], bronze: [140, 360], steel: [200, 285], alloy: [160, 210], stainless: [120, 160], tool: [110, 150], iron: [125, 370] },
  spot: { al: [110, 165], steel: [65, 75], alloy: [55, 70], stainless: [35, 35], iron: [70, 90] },
  chamfer: { al: [210, 210], steel: [56, 78], alloy: [49, 78], stainless: [43, 43], tool: [49, 78], iron: [56, 56] },
  thread: { al: [110, 260], steel: [80, 200], iron: [60, 135], ti: [20, 90] },
};

// Carbide spot drill: speed, and the low end of the published feed (mm/rev) at SPOT_D.
const SPOT_D = [2, 3, 4, 6, 8, 10];
const SPOT_V = { al: 130, steel: 70, alloy: 55, stainless: 35, iron: 70 };
const SPOT_STEEL = [.02, .041, .051, .071, .079, .089];
const SPOT_F = {
  al: [.041, .061, .079, .099, .119, .15], steel: SPOT_STEEL, stainless: SPOT_STEEL,
  alloy: [.01, .03, .041, .051, .071, .079], iron: [.03, .051, .061, .079, .099, .119],
};

// Chamfer mill: speed, and feed (mm/tooth) at CH_D, the lowest of the published sub-groups.
const CH_D = [3, 6, 10, 12, 16, 20, 25];
const CH_V = { al: 210, steel: 60, alloy: 49, stainless: 43, tool: 49, iron: 56 };
const CH_STEEL = [.01, .02, .036, .046, .058, .074, .094];
const CH_FZ = {
  al: [.02, .043, .069, .076, .107, .135, .168], steel: CH_STEEL, alloy: CH_STEEL,
  stainless: [.01, .018, .025, .048, .048, .074, .091], tool: [.01, .023, .038, .046, .058, .076, .094],
  iron: [.01, .02, .036, .051, .058, .074, .094],
};

// Insert drill: the low end of the published feed (mm/rev) for low-carbon steel, by the size of the insert that the diameter takes. Other materials by DRILL_K: judgement.
const INS_D = [19, 25, 30, 38], INS_F = [.099, .119, .14, .16];

// Straight line between table points; proportional below the first, held above the last.
const lerp = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0] * x / xs[0];
  const i = xs.findIndex(a => a >= x);
  if (i < 0) return ys[ys.length - 1];
  return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
};

// ISO metric coarse pitches [nominal diameter, pitch].
const PITCH = [[1.6, .35], [2, .4], [2.5, .45], [3, .5], [4, .7], [5, .8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75], [14, 2], [18, 2.5], [24, 3], [30, 3.5], [36, 4], [42, 4.5], [48, 5], [56, 5.5], [64, 6]];
export const coarse = d => (PITCH.filter(p => p[0] <= d + 1e-9).pop() ?? PITCH[0])[1];

const eff = d => d <= 20 ? d : 20 + (d - 20) * .2;               // feeds flatten above 20 mm
const size = d => Math.min(1, Math.max(.35, Math.sqrt(d / 40))); // derating for small work/bores
const r = x => +x.toPrecision(3);

const ENDSRC = m => m === 'plastic' ? ['curbell', 'judgement'] : ['ufl', 'haasEnd', 'judgement'];

export function cut(material, kind, { d = 10, z, mat, nose = .4, insert = false } = {}) {
  const m = material;
  if (!KEYS.includes(m) || !(d > 0)) return null;
  const e = eff(d), s = size(d), plastic = m === 'plastic';
  let v, f, fz, ap, ae, src, note, tool = 'carbide', teeth;

  switch (kind) {
    case 'face':
      teeth = z ?? Math.max(2, Math.round(d / 12));
      v = V.face[m]; fz = FZ_FACE[m] * Math.min(1, Math.max(.4, Math.sqrt(d / 50)));
      ap = plastic || m === 'al' ? 1.5 : 1; ae = .6 * d;
      src = m === 'ti' || plastic ? ['judgement'] : m === 'al' ? ['haasFace', 'judgement'] : m === 'iron' ? ['haasFaceHP', 'judgement'] : ['haasFace', 'haasFaceHP', 'judgement']; note = 'Indexable face mill. Check the insert maker\'s minimum feed and maximum depth.';
      break;
    case 'end': case 'finish': case 'chamfer': {
      teeth = z ?? (m === 'al' ? 3 : plastic ? 2 : 4);
      const base = FZ_END[m] * e / 10, small = Math.min(d, 20);
      if (kind === 'end') {
        v = V.end[m]; fz = base; ap = AP_END[m] * small; ae = .4 * d;
        src = ENDSRC(m); note = 'Side roughing. For a full slot reduce the feed and clear the chips.';
      } else if (kind === 'finish') {
        v = V.end[m] * 1.15; fz = base * .7; ap = 1.5 * small; ae = Math.min(.02 * d, .4);
        src = plastic ? ENDSRC(m) : ['ufl', 'haasEnd', 'helical', 'judgement']; note = 'Light side pass. Reduce depth and feed by half for long-reach tools.';
      } else {
        v = V.end[m] * .8; fz = base * .6; ap = Math.min(1, .15 * d); ae = ap;
        src = ['judgement']; note = 'd is the cutting diameter in use, not the shank.';
        if (CH_V[m]) { v = CH_V[m]; fz = lerp(CH_D, CH_FZ[m], d); src = ['haasChamfer', 'judgement']; }
      }
      break;
    }
    case 'spot':
      tool = mat ?? 'hss'; teeth = z ?? 2;
      v = (tool === 'carbide' ? V.carbide : V.hss)[m] * .8;
      f = .01 * e * DRILL_K[m]; ap = Math.min(d / 4, 3); ae = d / 2;
      src = ['judgement']; note = 'Spot only to the size needed for the drill or chamfer.';
      if (tool === 'carbide' && SPOT_V[m]) { v = SPOT_V[m]; f = lerp(SPOT_D, SPOT_F[m], d); src = ['haasSpot', 'judgement']; }
      break;
    case 'drill':
      tool = mat === 'carbide' ? 'carbide' : 'hss'; teeth = z ?? 2;
      v = V[tool][m]; f = .015 * e * DRILL_K[m]; ap = PECK[m] * d; ae = d / 2;
      src = plastic ? ['curbell', 'judgement'] : tool === 'carbide' ? ['ufl', 'haasDrill', 'judgement'] : ['ufl', 'judgement'];
      if (insert) { f = lerp(INS_D, INS_F, d) * DRILL_K[m] / DRILL_K.steel; src = ['ufl', 'haasIndex', 'judgement']; }
      note = 'ap is the peck depth. Shorten pecks in deep holes. Use coolant or air as the material needs.';
      break;
    case 'ream':
      tool = mat ?? 'hss'; teeth = z ?? 6;
      v = V.ream[m]; f = (.015 * e + .03) * (m === 'stainless' || m === 'ti' ? .7 : 1);
      ap = d < 10 ? .08 : d < 25 ? .12 : .18; ae = ap;
      src = plastic || m === 'brass' || m === 'bronze' || m === 'ti' || m === 'tool' ? ['judgement'] : ['haasReam', 'judgement'];
      note = 'ap is the stock left per side. Feed in and out; never run backwards.';
      break;
    case 'tap':
      tool = mat ?? 'hss'; teeth = z ?? 3;
      v = V.tap[m]; f = coarse(d); ap = d; ae = .54 * f;
      src = m === 'tool' || m === 'bronze' || m === 'ti' ? ['judgement'] : ['bass', 'judgement'];
      note = 'Feed equals pitch: ISO coarse assumed, change f for any other thread. ap is a suggested depth.';
      break;
    case 'turn': case 'fturn': case 'bore': {
      teeth = 1;
      v = V.turn[m]; f = F_TURN[m] * s; ap = AP_TURN[m] * s;
      src = plastic ? ['curbell', 'judgement'] : m === 'bronze' ? ['judgement'] : ['haasTurn', 'judgement'];
      note = 'd is the work diameter. Limit spindle speed near the centre and for unbalanced work.';
      if (kind === 'fturn') {
        const rn = nose > 0 ? nose : .4;
        // theoretical Ra (um) = 1000 f^2 / (32 r); aim for about 1.6
        v *= 1.15; f = Math.min(f * .7, Math.sqrt(1.6 * 32 * rn / 1000), .5 * rn); ap = Math.max(.2, Math.min(rn, ap));
        note = 'Feed limited by nose radius (theoretical Ra about 1.6 um or better).';
      } else if (kind === 'bore') {
        v *= .75; f = Math.min(f * .6, .5 * (nose > 0 ? nose : .4)); ap *= .5;
        note = 'd is the bore diameter. Keep overhang short; reduce further if it chatters.';
      }
      ae = ap;
      break;
    }
    case 'groove': case 'part': {
      teeth = 1;
      const part = kind === 'part';
      v = V.groove[m] * (part ? .9 : 1); f = F_GROOVE[m] * s * (part ? .9 : 1);
      ap = part ? d / 2 : 1; ae = d < 10 ? 2 : 3;
      src = plastic || m === 'ti' || m === 'tool' ? ['judgement'] : ['haasGroove', 'judgement'];
      note = part ? 'ae is blade width, ap the radial depth to centre. Reduce feed near the centre.'
        : 'ae is insert width, ap the depth per peck.';
      break;
    }
    case 'thread':
      teeth = 1;
      v = V.thread[m]; f = coarse(d); ap = .1; ae = .61 * f;
      src = RANGE.thread[m] ? ['iscarThread', 'carmexThread', 'judgement'] : ['carmexThread', 'judgement']; note = 'Single point. f is the ISO coarse pitch; ap is depth per pass, ae the total external thread depth.';
      break;
    default:
      return null;
  }

  teeth = z ?? teeth;
  if (f === undefined) f = fz * teeth; else fz = f / teeth;
  // A range belongs to the carbide table only.
  const range = tool === 'carbide' ? RANGE[kind]?.[m] : undefined;
  return { v: r(v), f: r(f), fz: r(fz), ap: r(ap), ae: r(ae), mat: tool, z: teeth, src, note, ...(range && { range: [...range] }) };
}
