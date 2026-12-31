# Draws the two made-up parts as 3D models (STEP) from the sizes they are meant to have, not from the programs.
# They lie in other directions than on the machine, so that finding their place is tested too. Needs: pip install cadquery-ocp
import math, sys, os
from OCP.gp import gp_Pnt, gp_Dir, gp_Ax2, gp_Ax1, gp_Trsf, gp_Vec
from OCP.BRepPrimAPI import BRepPrimAPI_MakeCylinder, BRepPrimAPI_MakeBox, BRepPrimAPI_MakeRevol, BRepPrimAPI_MakeCone, BRepPrimAPI_MakePrism
from OCP.BRepAlgoAPI import BRepAlgoAPI_Cut, BRepAlgoAPI_Fuse
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakePolygon, BRepBuilderAPI_MakeFace, BRepBuilderAPI_Transform, BRepBuilderAPI_MakeEdge, BRepBuilderAPI_MakeWire
from OCP.GC import GC_MakeArcOfCircle
from OCP.STEPControl import STEPControl_Writer, STEPControl_AsIs
from OCP.Interface import Interface_Static
I = 25.4; out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'samples')
cyl = lambda x, y, z, d, r, h: BRepPrimAPI_MakeCylinder(gp_Ax2(gp_Pnt(x*I, y*I, z*I), gp_Dir(*d)), r*I, h*I).Shape()
cone = lambda x, y, z, d, r1, r2, h: BRepPrimAPI_MakeCone(gp_Ax2(gp_Pnt(x*I, y*I, z*I), gp_Dir(*d)), r1*I, r2*I, h*I).Shape()
box = lambda x0, y0, z0, x1, y1, z1: BRepPrimAPI_MakeBox(gp_Pnt(x0*I, y0*I, z0*I), gp_Pnt(x1*I, y1*I, z1*I)).Shape()
cut = lambda a, b: BRepAlgoAPI_Cut(a, b).Shape()
def turned(P, arcs={}):  # profile of (radius, z), turned about Z
    w = BRepBuilderAPI_MakeWire(); n = len(P); pt = lambda p: gp_Pnt(p[0]*I, 0, p[1]*I)
    for i in range(n):
        a, b = P[i], P[(i+1) % n]
        w.Add(BRepBuilderAPI_MakeEdge(GC_MakeArcOfCircle(pt(a), pt(arcs[i]), pt(b)).Value()).Edge() if i in arcs else BRepBuilderAPI_MakeEdge(pt(a), pt(b)).Edge())
    return BRepPrimAPI_MakeRevol(BRepBuilderAPI_MakeFace(w.Wire()).Face(), gp_Ax1(gp_Pnt(0, 0, 0), gp_Dir(0, 0, 1))).Shape()
def move(s, *steps):
    for t in steps: s = BRepBuilderAPI_Transform(s, t, True).Shape()
    return s
def spin(d, deg): t = gp_Trsf(); t.SetRotation(gp_Ax1(gp_Pnt(0, 0, 0), gp_Dir(*d)), math.radians(deg)); return t
def shift(x, y, z): t = gp_Trsf(); t.SetTranslation(gp_Vec(x*I, y*I, z*I)); return t
def save(s, name, unit):
    Interface_Static.SetCVal_s('write.step.unit', unit); w = STEPControl_Writer(); w.Transfer(s, STEPControl_AsIs); w.Write(os.path.join(out, name)); os.replace(os.path.join(out, name), os.path.join(out, name + '.txt'))  # .txt, since some hosts refuse .step

def hub():  # first end at z 0, part toward z minus. Sizes in inches
    q = .06 * (1 - math.sqrt(.5))
    P = [(.7175, 0), (.92, 0), (1, -.08), (1, -.75), (.93, -.75), (.93, -.875), (1, -.875), (1, -1.69), (1.06, -1.75), (1.625, -1.75), (1.625, -2.4), (1.525, -2.5), (1.3, -2.5), (1.3, -2.4), (1.1, -2.4), (1.1, -2.5), (.5, -2.5), (.5, -.53), (.53, -.5), (.6875, -.5), (.6875, -.03)]
    s = turned(P, {7: (1 + q, -1.75 + q)})
    for k in range(6):
        a = math.radians(30 + 60*k); s = cut(s, cyl(1.4375*math.cos(a), 1.4375*math.sin(a), -2.6, (0, 0, 1), .133, 1))
    for f in (1, -1): s = cut(s, cyl(f*1.52, 0, -2.6, (0, 0, 1), .1875, .3)); s = cut(s, box(min(f*1.52, f*2), -.1875, -2.6, max(f*1.52, f*2), .1875, -2.3))
    return s
def block():  # along x from 0 to 3.75, axis in the middle
    s = box(0, -1.25, -1.25, 3.75, 1.25, 1.25)
    def at(a, tool):  # the tool looks down on the side that the A axis turns up
        return move(tool, spin((1, 0, 0), a))
    def slot(x0, x1, top, deep, d=.5):
        z = top - deep; b = box(x0, -d/2, z, x1, d/2, 3); return [b, cyl(x0, 0, z, (0, 0, 1), d/2, 3 - z), cyl(x1, 0, z, (0, 0, 1), d/2, 3 - z)]
    def drill(x, y, d, deep, top, tip=140):
        h = d/2/math.tan(math.radians(tip/2)); z = top - deep; return [cone(x, y, z, (0, 0, 1), 0, d/2, h), cyl(x, y, z + h, (0, 0, 1), d/2, 3)]
    T = [(0, box(.7, -.15, .9, 2.3, .15, 3)), (0, box(1, -.45, .9, 2, .45, 3))] + [(0, cyl(x, y, .9, (0, 0, 1), .3, 3)) for x in (1, 2) for y in (-.15, .15)]
    for x in (.35, 3.4):
        for y in (-.9, .9): T += [(0, t) for t in drill(x, y, .201, .8, 1.25)] + [(0, cone(x, y, 1.25 - .14, (0, 0, 1), 0, .14, .14))]
    for a, x in ((90, 1.4), (270, 2.6)): T += [(a, cyl(x, 0, 1.05, (0, 0, 1), .55, 3))] + [(a, t) for t in drill(x, 0, .75, 1.4, 1.25)]
    T += [(180, t) for t in slot(.75, 3.25, 1.25, .3)] + [(45, t) for t in slot(1, 3, 1.768, .3)]
    for x in (1.6, 2.4): T += [(45, t) for t in drill(x, 0, .375, 1.9, 1.768)]
    for a, t in T: s = cut(s, at(a, t))
    return s
def forging():  # the raw piece for the hub, a little larger all round, with a hole already in it. Same place in space as the finished hub
    return turned([(.375, .08), (1.12, .08), (1.12, -1.66), (1.75, -1.66), (1.75, -2.56), (.375, -2.56)])
def sawn():  # the raw piece for the block: a bar with one step already milled
    return cut(box(-.06, -1.3125, -1.3125, 6.5, 1.3125, 1.3125), box(-1, -2, 1.27, 4, 2, 3))
os.makedirs(out, exist_ok=True)
save(move(hub(), spin((0, 0, 1), 17), spin((1, 0, 0), 90), shift(1, 2, .5)), 'drive-hub.step', 'INCH')
save(move(block(), spin((0, 0, 1), 90), shift(3, -1, 2)), 'valve-block.step', 'MM')
save(move(forging(), spin((0, 0, 1), 17), spin((1, 0, 0), 90), shift(1, 2, .5)), 'drive-hub-raw.step', 'INCH')
save(move(sawn(), spin((0, 0, 1), 90), shift(3, -1, 2)), 'valve-block-raw.step', 'MM')
print('written to', out)
