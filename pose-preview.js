// Local asset inspection. Renderer capabilities remain tracked in the handoff document.
const imageCache = new Map();
const renderVersions = new WeakMap();

function imageFor(path) {
  if (!imageCache.has(path)) {
    imageCache.set(path, new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Unable to load ${path}`));
      image.src = path;
    }));
  }
  return imageCache.get(path);
}

export async function drawPose(canvas, asset, poseId = 'stand', options = {}) {
  const pose = asset.poseAssemblies[poseId];
  if (!pose) throw new Error(`Unknown pose ${poseId}`);

  const version = (renderVersions.get(canvas) || 0) + 1;
  renderVersions.set(canvas, version);
  const parts = new Map(asset.layers.map(part => [part.id, part]));
  const paths = [...new Set(pose.layers.map(layer => parts.get(layer.partId).path))];
  const loaded = await Promise.all(paths.map(async path => [path, await imageFor(path)]));
  if (renderVersions.get(canvas) !== version) return pose;
  const images = new Map(loaded);

  canvas.width = asset.dimensions[0];
  canvas.height = asset.dimensions[1];
  const ctx = canvas.getContext('2d');
  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  for (const layer of [...pose.layers].sort((a, b) => a.z - b.z)) {
    const part = parts.get(layer.partId);
    const [x, y, width, height] = layer.rect;
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    ctx.rotate((layer.rotation || 0) * Math.PI / 180);
    ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
    ctx.drawImage(images.get(part.path), ...part.sourceRect, -width / 2, -height / 2, width, height);
    ctx.restore();
    if (options.debug) {
      ctx.strokeStyle = '#8c544988';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, width, height);
    }
  }

  if (options.debug && pose.joints) {
    ctx.fillStyle = '#ad4d36';
    ctx.font = '13px sans-serif';
    for (const [name, point] of Object.entries(pose.joints)) {
      ctx.beginPath();
      ctx.arc(...point, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(name, point[0] + 8, point[1]);
    }
  }
  return pose;
}

export async function drawPart(canvas, part, debug = false) {
  const image = await imageFor(part.path);
  const [, , width, height] = part.sourceRect;
  canvas.width = 320;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  const scale = Math.min(280 / width, 320 / height);
  ctx.translate((320 - width * scale) / 2, (360 - height * scale) / 2);
  ctx.scale(scale, scale);
  ctx.drawImage(image, ...part.sourceRect, 0, 0, width, height);
  if (debug) {
    for (const zone of part.jointZones || []) {
      ctx.strokeStyle = '#ad4d36';
      ctx.lineWidth = 2 / scale;
      ctx.setLineDash([5 / scale, 5 / scale]);
      ctx.beginPath();
      ctx.arc(...zone.center, zone.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
