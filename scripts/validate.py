"""Validate relative paths, hashes, IDs, layers, anchors and index freshness."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parents[1]

def check(condition, message):
    if not condition:
        raise ValueError(message)

def safe_file(value):
    path = Path(value)
    check(not path.is_absolute() and '..' not in path.parts, f'Unsafe path {value}')
    check((ROOT / path).is_file(), f'Missing file {value}')
    return ROOT / path

def main():
    assets = [json.loads(p.read_text()) for p in sorted((ROOT / 'registry').glob('*.asset.json'))]
    ids = [a['id'] for a in assets]
    check(len(ids) == len(set(ids)) and len(ids) > 0, 'Empty or duplicate IDs')
    for asset in assets:
        for field in ('id', 'name', 'category', 'format', 'tags', 'view', 'dimensions', 'layers', 'anchors', 'states', 'compatibleAssets', 'source', 'license', 'files', 'preview', 'version', 'status'):
            check(field in asset, f"{asset['id']} missing {field}")
        check(all(v > 0 for v in asset['dimensions']), 'Invalid dimensions')
        recorded_paths = {file['path'] for file in asset['files']}
        check(asset['preview']['path'] in recorded_paths, 'Preview missing integrity record')
        check(all(layer['path'] in recorded_paths for layer in asset['layers']), 'Layer missing integrity record')
        layer_ids = [layer['id'] for layer in asset['layers']]
        check(len(layer_ids) == len(set(layer_ids)), 'Duplicate layer')
        for layer in asset['layers']:
            safe_file(layer['path'])
            check(layer.get('parent') in [None, *layer_ids], 'Invalid parent')
            ancestors = set()
            current = layer
            while current.get('parent'):
                check(current['id'] not in ancestors, 'Layer cycle')
                ancestors.add(current['id'])
                current = next(l for l in asset['layers'] if l['id'] == current['parent'])
        for anchor in asset['anchors']:
            check(anchor.get('layer') in [None, *layer_ids], 'Invalid anchor layer')
            check(len(anchor['position']) == 2, 'Invalid anchor coordinate')
        for file in asset['files']:
            check(hashlib.sha256(safe_file(file['path']).read_bytes()).hexdigest() == file['sha256'], f"Hash mismatch {file['path']}")
        safe_file(asset['preview']['path'])
        check(set(asset['compatibleAssets']) <= set(ids), 'Unknown compatible asset')
    index = json.loads((ROOT / 'registry/index.json').read_text())['assets']
    check({a['id'] for a in index} == set(ids), 'Stale index')
    for entry in index:
        manifest = json.loads(safe_file(entry['manifest']).read_text())
        check(all(entry[k] == manifest[k] for k in ('id','name','category','tags','preview','status')), 'Stale index metadata')
    print(f'PASS — {len(assets)} manifests, file hashes, references and semantic index')

if __name__ == '__main__':
    main()
