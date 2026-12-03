"""Rebuild the small semantic index and file integrity records."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parents[1]

def main():
    index = []
    for path in sorted((ROOT / 'registry').glob('*.asset.json')):
        asset = json.loads(path.read_text())
        for file in asset['files']:
            file['sha256'] = hashlib.sha256((ROOT / file['path']).read_bytes()).hexdigest()
        path.write_text(json.dumps(asset, ensure_ascii=False, indent=2) + '\n')
        index.append({**{key: asset[key] for key in ('id', 'name', 'category', 'tags', 'preview', 'status')}, 'manifest': path.relative_to(ROOT).as_posix()})
    (ROOT / 'registry/index.json').write_text(json.dumps({'protocolVersion': '0.1.0', 'assets': index}, ensure_ascii=False, indent=2) + '\n')
    print(f'Indexed {len(index)} assets')

if __name__ == '__main__':
    main()
