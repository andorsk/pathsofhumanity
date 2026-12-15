import json, pathlib
D = pathlib.Path(__file__).parent
s = (D/'src.html').read_text()
rm = (D/'roadmap.json').read_text().replace('<','\\u003c')
r3 = (D/'road3d.js').read_text().replace('export function create','function create')
s = s.replace('__ROAD3D__', r3).replace('__SOUND__', (D/'sound.js').read_text()).replace('__JOURNEY__', (D/'journey.js').read_text()).replace('__ROADMAP__', rm)
(D/'index.html').write_text(s)
print(len(s))
