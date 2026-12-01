"""按公开调色表重新生成自有几何头像，不读取客户端资源。"""

import base64
import hashlib
import json
import math
from pathlib import Path

root = Path(__file__).resolve().parents[1]
assets = root / 'assets/native-agents'
metadata = json.loads((assets / 'source.json').read_text())
inline = []
for item in metadata['palette']:
    index = item['index']
    count = 3 + index % 5
    entry = {}
    for theme in ('light', 'dark'):
        color = item[theme]['color']
        satellites = ''.join(
            f'<circle cx="{8 + 5 * math.cos(n * 2 * math.pi / count):.2f}" '
            f'cy="{8 + 5 * math.sin(n * 2 * math.pi / count):.2f}" r="1.35"/>'
            for n in range(count)
        )
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" '
               f'width="16" height="16" fill="{color}">'
               f'<circle cx="8" cy="8" r="2.8"/>{satellites}</svg>\n').encode()
        (assets / item[theme]['file']).write_bytes(svg)
        item[theme]['sha256'] = hashlib.sha256(svg).hexdigest()
        entry[theme] = 'data:image/svg+xml;base64,' + base64.b64encode(svg).decode()
        entry[theme + 'Color'] = color
    inline.append(entry)
metadata.update(author='garyli24', license='MIT', generator='scripts/generate-avatars.py')
(assets / 'source.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + '\n')
(root / 'ui/nativeAvatars.json').write_text(json.dumps(inline, ensure_ascii=False, separators=(',', ':')) + '\n')
print('已生成 28 组自有几何头像及内联资源。')
