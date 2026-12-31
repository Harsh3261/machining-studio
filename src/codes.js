// Made by tools/build-data.py. Builder codes that were read from a source; shown for information only, never written into a program.
export const CODES = [
{
"match": "^DN Solutions .*PUMA (?!V)",
"lathe": true,
"name": "DN Solutions PUMA",
"note": "From DN's own programming manual, for PUMA lathes made from about 2009. Options and machines differ. Confirm every one in the manual of the machine itself.",
"source": "https://www.scribd.com/document/453931259/puma-live",
"rows": [
[
"M10",
"Parts catcher advance"
],
[
"M11",
"Parts catcher retract"
],
[
"M19",
"Main spindle orientation (M19 P11); with the control option, positioning to 0.1 deg by S word"
],
[
"M28",
"Polygon turning mode on"
],
[
"M29",
"Rigid tapping (main, live-tool or sub-spindle rotation)"
],
[
"M34",
"C1 axis (main) off (sources disagree)"
],
[
"M35",
"C1 axis (main) on (sources disagree)"
],
[
"M36",
"Steady rest base unclamp"
],
[
"M37",
"Steady rest base clamp"
],
[
"M38",
"Steady rest right (1) clamp"
],
[
"M39",
"Steady rest right (1) unclamp"
],
[
"M58",
"Steady rest left (2) clamp"
],
[
"M59",
"Steady rest left (2) unclamp"
],
[
"M66",
"Left (main) chuck low pressure"
],
[
"M67",
"Left (main) chuck high pressure"
],
[
"M68",
"Main chuck clamp"
],
[
"M69",
"Main chuck unclamp"
],
[
"M70",
"Dual-pressure tailstock: quill advance at low pressure"
],
[
"M78",
"Tailstock quill advance"
],
[
"M79",
"Tailstock quill retract"
],
[
"M89",
"Main spindle / C axis high-pressure clamp; on PUMA 160G, spindle lock in 5 deg steps"
],
[
"M90",
"Main spindle / C axis unclamp"
],
[
"M108",
"Sub-spindle through-coolant on (sources disagree)"
],
[
"M109",
"Sub-spindle through-coolant off (sources disagree)"
],
[
"M116",
"Part eject"
],
[
"M119",
"Sub-spindle orientation (M119 P13); positioning by S word to 0.1 deg"
]
]
},
{
"match": "^Haas",
"lathe": true,
"name": "Haas",
"note": "From an older Haas lathe card. Not confirmed for the present control. Confirm every one in the manual of the machine itself.",
"source": "https://web.mae.ufl.edu/designlab/TA/Manuals/Haas%20Lathe%20G&M%20Code%20Card.pdf",
"rows": [
[
"M10",
"Chuck clamp"
],
[
"M11",
"Chuck unclamp"
],
[
"M14",
"Main spindle clamp"
],
[
"M15",
"Main spindle unclamp"
],
[
"M19",
"Orient spindle"
],
[
"M21",
"Tailstock advance"
],
[
"M22",
"Tailstock retract"
],
[
"M36",
"Parts catcher on"
],
[
"M37",
"Parts catcher off"
],
[
"M85",
"Automatic door OPEN"
],
[
"M86",
"Automatic door close"
],
[
"M119",
"Sub-spindle orient"
],
[
"M133",
"Live tool forward"
],
[
"M134",
"Live tool reverse"
],
[
"M135",
"Live tool stop"
],
[
"M143",
"Sub-spindle forward"
],
[
"M144",
"Sub-spindle reverse"
],
[
"M145",
"Sub-spindle stop"
],
[
"M154",
"C axis engage"
],
[
"M155",
"C axis disengage"
]
]
},
{
"match": "^Mazak.*integrex",
"lathe": true,
"name": "Mazak INTEGREX",
"note": "From an INTEGREX manual only. On these machines M3 turns the milling spindle, not the chuck. Confirm every one in the manual of the machine itself.",
"source": "https://manualmachine.com/yamazakimazak/integrexi/22079995-programming-manual",
"rows": [
[
"M03",
"Milling spindle forward"
],
[
"M04",
"Milling spindle reverse"
],
[
"M05",
"Milling spindle stop"
],
[
"M51",
"Milling-spindle through-coolant on"
],
[
"M163",
"Milling-spindle through-coolant off"
],
[
"M200",
"Spindle 1 C axis connect (milling mode)"
],
[
"M202",
"Spindle 1 C axis disconnect (turning mode)"
],
[
"M203",
"Spindle 1 forward"
],
[
"M204",
"Spindle 1 reverse"
],
[
"M205",
"Spindle 1 stop"
],
[
"M206",
"Spindle 1 chuck open"
],
[
"M207",
"Spindle 1 chuck close"
],
[
"M210",
"Spindle 1 C axis clamp"
],
[
"M211",
"Spindle 1 C axis brake"
],
[
"M212",
"Spindle 1 C axis unclamp"
],
[
"M300",
"Spindle 2 C axis connect (sources disagree)"
],
[
"M302",
"Spindle 2 C axis disconnect"
],
[
"M303",
"Spindle 2 forward"
],
[
"M304",
"Spindle 2 reverse"
],
[
"M305",
"Spindle 2 stop"
],
[
"M306",
"Spindle 2 chuck open"
],
[
"M307",
"Spindle 2 chuck close"
],
[
"M310",
"Spindle 2 C axis clamp"
],
[
"M311",
"Spindle 2 C axis brake"
],
[
"M312",
"Spindle 2 C axis unclamp"
],
[
"M511",
"Synchronised turning, spindle 1 master"
]
]
},
{
"match": "^Okuma (?!.*MULTUS)",
"lathe": true,
"name": "Okuma",
"note": "From a P200L manual. Not confirmed for later controls. Confirm every one in the manual of the machine itself.",
"source": "https://www.hartwiginc.com/wp-content/uploads/2020/07/M-Code-List_Okuma.pdf",
"rows": [
[
"M12",
"Live tool (M-tool) stop"
],
[
"M13",
"Live tool CW"
],
[
"M14",
"Live tool CCW"
],
[
"M15",
"C axis positioning, positive direction"
],
[
"M16",
"C axis positioning, negative direction"
],
[
"M19",
"Spindle orientation"
],
[
"M55",
"Tailstock spindle retract"
],
[
"M56",
"Tailstock spindle advance"
],
[
"M58",
"Chuck pressure low"
],
[
"M59",
"Chuck pressure high"
],
[
"M76",
"Parts catcher retract"
],
[
"M77",
"Parts catcher advance"
],
[
"M83",
"Chuck clamp"
],
[
"M84",
"Chuck unclamp"
],
[
"M90",
"Front door / cover close"
],
[
"M91",
"Front door / cover OPEN"
],
[
"M96",
"Sub-spindle parts catcher retract"
],
[
"M97",
"Sub-spindle parts catcher advance"
],
[
"M98",
"Tailstock thrust low"
],
[
"M99",
"Tailstock thrust high"
],
[
"M128",
"Tailstock swing retract"
],
[
"M129",
"Tailstock swing advance"
],
[
"M146",
"C axis unclamp"
],
[
"M147",
"C axis clamp"
],
[
"M150",
"Synchronised rotation off"
],
[
"M151",
"Synchronised rotation on"
]
]
}
].map(c => ({ ...c, match: new RegExp(c.match, "i") }));
