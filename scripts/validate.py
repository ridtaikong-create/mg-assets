"""Validate relative paths, hashes, IDs, layers, anchors and index freshness."""
from pathlib import Path
import hashlib
import json
import math
import struct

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
            source = safe_file(layer['path'])
            if 'sourceRect' in layer:
                rect = layer['sourceRect']
                check(len(rect) == 4 and all(math.isfinite(v) for v in rect), 'Invalid source rectangle')
                x, y, width, height = rect
                check(x >= 0 and y >= 0 and width > 0 and height > 0, 'Invalid source bounds')
                if source.suffix.lower() == '.png':
                    with source.open('rb') as image_file:
                        header = image_file.read(24)
                    check(header[:8] == b'\x89PNG\r\n\x1a\n', 'Invalid PNG header')
                    image_width, image_height = struct.unpack('>II', header[16:24])
                    check(x + width <= image_width and y + height <= image_height, 'Source rectangle outside image')
            check(layer.get('parent') in [None, *layer_ids], 'Invalid parent')
            ancestors = set()
            current = layer
            while current.get('parent'):
                check(current['id'] not in ancestors, 'Layer cycle')
                ancestors.add(current['id'])
                current = next(l for l in asset['layers'] if l['id'] == current['parent'])
        for pose_id, pose in asset.get('poseAssemblies', {}).items():
            pose_ids = [layer['id'] for layer in pose['layers']]
            check(len(pose_ids) == len(set(pose_ids)), f'Duplicate instance in {pose_id}')
            phones = [layer for layer in pose['layers'] if layer.get('instanceId') == 'phone-1']
            check(len(phones) == (1 if pose_id == 'phone' else 0), f'Phone ownership in {pose_id}')
            for layer in pose['layers']:
                check(layer['partId'] in layer_ids, f'Unknown pose part {layer["partId"]}')
                check(len(layer['rect']) == 4 and all(math.isfinite(v) for v in layer['rect']), 'Invalid pose rectangle')
                check(layer['rect'][2] > 0 and layer['rect'][3] > 0, 'Invalid pose size')
            if phones:
                check(phones[0]['owner'] in pose_ids, 'Missing phone owner')
                owner = next(layer for layer in pose['layers'] if layer['id'] == phones[0]['owner'])
                check(owner['z'] < phones[0]['z'], 'Phone must be in front of rear palm')
                for overlay in ['thumb','fingers']:
                    front = next((layer for layer in pose['layers'] if layer['id'] == overlay), None)
                    check(front is not None and front['z'] > phones[0]['z'], 'Missing front finger occlusion')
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
