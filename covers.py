# Makes the small covers in covers/, for lids in data.js that don't have one yet.
# They are shown on the map and in trips, and elsewhere until the full cover loads.
# Run after adding lids (needs Pillow): python covers.py
import io
import json
import pathlib
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

ROOT = pathlib.Path(__file__).parent
OUT = ROOT / 'covers'
SIZE = 128


def make(url):
    # Same name as the original, so a changed cover gets a new file
    target = OUT / (url.rsplit('/', 1)[1].rsplit('.', 1)[0] + '.webp')
    if target.exists():
        return None
    for attempt in range(4):
        try:
            data = urllib.request.urlopen(url, timeout=20).read()
            image = Image.open(io.BytesIO(data)).convert('RGBA').resize((SIZE, SIZE), Image.LANCZOS)
            image.save(target, quality=70, method=6)
            return None
        except OSError as error:
            problem = f'{url}: {error}'
            time.sleep(2 * attempt + 1)
    return problem


OUT.mkdir(exist_ok=True)
text = (ROOT / 'data.js').read_text(encoding='utf8')
lids = json.loads(text[text.index('['):text.rindex(']') + 1])
with ThreadPoolExecutor(5) as pool:
    problems = [p for p in pool.map(make, {lid['image'] for lid in lids}) if p]
print(len(list(OUT.glob('*.webp'))), 'small covers;', len(problems), 'failed')
print('\n'.join(problems))
