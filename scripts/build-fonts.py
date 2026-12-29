"""Rebuild assets/fonts/GetawayWide-*.ttf from the Mona Sans variable font.
Usage: pip install fonttools && python scripts/build-fonts.py path/to/MonaSans[wdth,wght].ttf"""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

WIDTH = 125  # Expanded
for w, style in [(400, 'Regular'), (500, 'Medium'), (600, 'SemiBold'), (700, 'Bold')]:
    f = TTFont(sys.argv[1])
    inst = instantiateVariableFont(f, {'wdth': WIDTH, 'wght': w}, updateFontNames=False)
    ps, fam = f'GetawayWide-{style}', 'Getaway Wide'
    name = inst['name']
    for rec in list(name.names):
        if rec.nameID in (1, 2, 3, 4, 6, 16, 17, 21, 22, 25):
            name.removeNames(nameID=rec.nameID)
    for nid, val in [(1, fam if style == 'Regular' else f'{fam} {style}'), (2, 'Regular'), (3, f'{ps};1.0'),
                     (4, f'{fam} {style}'), (6, ps), (16, fam), (17, style)]:
        name.setName(val, nid, 3, 1, 0x409)
    inst['OS/2'].usWeightClass = w
    inst['OS/2'].usWidthClass = 7
    inst.save(f'assets/fonts/{ps}.ttf')
