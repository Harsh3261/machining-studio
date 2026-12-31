# Draws the app's icon: the half section of a turned part, mirrored about its centre line, in the colours of the app. Run from the main folder.
from PIL import Image, ImageDraw
def draw(n, pad):
    k = 4; S = n * k; im = Image.new('RGB', (S, S), '#0c1210'); d = ImageDraw.Draw(im); u = (S - 2 * pad * S) / 100; o = pad * S
    P = lambda L: [(o + x * u, o + y * u) for x, y in L]
    for m in (1, -1):
        Y = lambda r: 50 - m * r
        d.polygon(P([(8, Y(14)), (8, Y(42)), (12, Y(46)), (36, Y(46)), (36, Y(28)), (66, Y(28)), (66, Y(24)), (72, Y(24)), (72, Y(28)), (88, Y(28)), (92, Y(24)), (92, Y(20)), (70, Y(20)), (70, Y(14))]), fill='#eee7d8' if m > 0 else '#8d9a93')
    x = 2
    while x < 98:
        d.line(P([(x, 50), (min(98, x + 14), 50)]), fill='#f0a35c', width=int(1.6 * u)); d.line(P([(x + 17, 50), (min(98, x + 20), 50)]), fill='#f0a35c', width=int(1.6 * u)) if x + 20 < 98 else None; x += 23
    return im.resize((n, n), Image.LANCZOS)
for n, name, pad in ((192, 'icon-192.png', .12), (512, 'icon-512.png', .12), (512, 'icon-mask.png', .2), (180, 'icon-180.png', .13)): draw(n, pad).save('icons/' + name, optimize=True)
