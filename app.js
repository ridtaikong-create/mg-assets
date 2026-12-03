import {drawPose} from './pose-preview.js';
const $ = id => document.getElementById(id);
const images = new Map();
const manifests = new Map();
async function loadImage(path) {
  if (!images.has(path)) images.set(path, new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`图片无法加载 ${path}`));
    image.src = path;
  }));
  return images.get(path);
}
async function manifest(entry) {
  if (!manifests.has(entry.id)) manifests.set(entry.id, fetch(entry.manifest).then(r => {
    if (!r.ok) throw new Error(`描述文件无法加载 ${entry.id}`);
    return r.json();
  }));
  return manifests.get(entry.id);
}
function cropDraw(ctx, image, rect, x, y, width, height) {
  ctx.drawImage(image, ...(rect || [0, 0, image.width, image.height]), x, y, width, height);
}
async function thumbnail(canvas, preview) {
  const image = await loadImage(preview.path);
  const rect = preview.sourceRect || [0, 0, image.width, image.height];
  const scale = Math.min(canvas.width / rect[2], canvas.height / rect[3]);
  const width = rect[2] * scale, height = rect[3] * scale;
  cropDraw(canvas.getContext('2d'), image, rect, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
}
const statusNames = {'experimental':'实验资产','art-review':'待美术审阅','withdrawn':'旧版已停用','reference-only':'拆件参考'};
const labels = {all:'全部素材',characters:'人物',scenes:'场景',environment:'环境',furniture:'家具',props:'道具',actions:'动作'};
let expression = 'calm';
let poseId = 'stand';
let entries = [], category = 'all', selected = null, rotation = 0, showAnchors = false, playing = false, frame = 0;
function filteredEntries() {
  const term = $('search').value.trim().toLowerCase();
  return entries.filter(e => (category === 'all' || e.category === category) && [e.name,e.id,...e.tags].join(' ').toLowerCase().includes(term));
}
async function renderGallery() {
  const shown = filteredEntries().sort((a,b) => Number(b.status === 'art-review') - Number(a.status === 'art-review'));
  $('gallery').replaceChildren(); $('empty').hidden = shown.length > 0;
  for (const entry of shown) {
    const card = document.createElement('button'); card.className = 'card';
    const canvas = document.createElement('canvas'); canvas.width = 600; canvas.height = 380;
    const name = document.createElement('h3'); name.textContent = entry.name;
    const meta = document.createElement('p'); meta.textContent = `${labels[entry.category]} · ${statusNames[entry.status] || entry.status} · ${entry.tags.slice(0,2).join(' / ')}`;
    card.append(canvas,name,meta); card.onclick = () => openDetail(entry);
    $('gallery').append(card);
    thumbnail(canvas,entry.preview).catch(error => { meta.textContent = error.message; });
  }
}
function worldPositions(asset) {
  const result = new Map();
  function resolve(layer) {
    if (result.has(layer.id)) return result.get(layer.id);
    const angle = layer.id === 'forearm-r' ? rotation * Math.PI / 180 : 0;
    let x = layer.position[0], y = layer.position[1], parentAngle = 0;
    if (layer.parent) {
      const parent = resolve(asset.layers.find(l => l.id === layer.parent));
      const cos = Math.cos(parent.angle), sin = Math.sin(parent.angle);
      [x,y] = [parent.x+x*cos-y*sin,parent.y+x*sin+y*cos]; parentAngle = parent.angle;
    }
    const value = {x,y,angle:parentAngle+angle}; result.set(layer.id,value); return value;
  }
  asset.layers.forEach(resolve); return result;
}
async function drawDetail() {
  const asset = selected;
  if (!asset) return;
  const canvas = $('assetCanvas'); canvas.width = asset.dimensions[0]; canvas.height = asset.dimensions[1];
  const ctx = canvas.getContext('2d');
  if (asset.poseAssemblies) { await drawPose(canvas,asset,poseId); return; }
  if (!asset.animation) { await thumbnail(canvas, asset.preview); return; }
  const image = await loadImage(asset.layers[0].path);
  if (selected !== asset) return;
  const positions = worldPositions(asset);
  for (const layer of [...asset.layers].sort((a,b) => a.z-b.z)) {
    const pose = positions.get(layer.id); const scale = layer.scale;
    ctx.save(); ctx.translate(pose.x,pose.y); ctx.rotate(pose.angle);
    ctx.scale(layer.mirrored ? -scale : scale,scale);
    const rect = layer.id === 'head' && asset.expressions ? asset.expressions[expression].sourceRect : layer.sourceRect;
    cropDraw(ctx,image,rect,-layer.pivot[0],-layer.pivot[1],rect[2],rect[3]); ctx.restore();
    if (showAnchors) { ctx.beginPath(); ctx.arc(pose.x,pose.y,5,0,Math.PI*2);ctx.fillStyle='#b24f3c';ctx.fill();ctx.fillText(layer.id,pose.x+10,pose.y); }
  }
}
async function openDetail(entry) {
  try {
    selected = await manifest(entry); poseId = 'stand'; expression = 'calm'; showAnchors = false; rotation = 0; playing = false; cancelAnimationFrame(frame);
    $('assetId').textContent = entry.id; $('assetName').textContent = entry.name;
    $('assetMeta').textContent = `${selected.view} · ${selected.dimensions.join(' × ')} px · ${selected.format}`;
    $('assetInfo').textContent = JSON.stringify({states:selected.states,anchors:selected.anchors,limitations:selected.limitations,license:selected.license},null,2);
    $('manifestLink').href = entry.manifest;
    $('assetControls').replaceChildren();
    if (selected.animation) {
      $('assetControls').innerHTML = '<label>前臂关节角度 <input id="angle" type="range" min="-50" max="30" value="0"></label><label><input id="anchors" type="checkbox"> 显示关节</label><button id="animate">播放关节试动</button>';
      $('angle').oninput = e => { rotation = Number(e.target.value); drawDetail(); };
      $('anchors').onchange = e => { showAnchors = e.target.checked; drawDetail(); };
      $('animate').onclick = () => {
        playing = !playing; $('animate').textContent = playing ? '暂停' : '播放关节试动';
        if (!playing) {cancelAnimationFrame(frame);return;}
        const start = performance.now();
        function tick(now) { if (!playing) return; rotation = -11 + 11*Math.cos((now-start)/2400*Math.PI*2);drawDetail();frame = requestAnimationFrame(tick); }
        frame = requestAnimationFrame(tick);
      };
    }
    if (selected.poseAssemblies) {
      const label = document.createElement('label'); label.textContent = '实际装配姿态';
      const select = document.createElement('select');
      for (const [key,pose] of Object.entries(selected.poseAssemblies)) {
        const option = document.createElement('option');option.value=key;option.textContent=pose.name;select.append(option);
      }
      select.onchange=()=>{poseId=select.value;drawDetail();};label.append(select);$('assetControls').append(label);
      const link=document.createElement('a');link.href='rig-review.html';link.textContent='查看男女主十二张装配画面 ↗';$('assetControls').append(link);
    }
    if (selected.expressions) {
      const label = document.createElement('label'); label.textContent = '表情';
      const select = document.createElement('select'); select.id = 'expression';
      for (const [key, variant] of Object.entries(selected.expressions)) {
        const option = document.createElement('option'); option.value = key; option.textContent = variant.name; select.append(option);
      }
      select.onchange = () => { expression = select.value; drawDetail(); };
      label.append(select); $('assetControls').append(label);
    }
    if (selected.category === 'characters' && !selected.animation && !selected.poseAssemblies) {
      const label = document.createElement('label'); label.textContent = '检查独立图层';
      const select = document.createElement('select');
      for (const [value, text] of [['all','完整部件图集'], ...selected.layers.map(l => [l.id,l.id])]) {
        const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option);
      }
      select.onchange = async () => {
        const canvas = $('assetCanvas'); canvas.width = 600; canvas.height = 800;
        const layer = selected.layers.find(l => l.id === select.value);
        await thumbnail(canvas, layer ? {path:layer.path,sourceRect:layer.sourceRect} : selected.preview);
      };
      label.append(select); $('assetControls').append(label);
    }
    await drawDetail(); if (!$('detail').open) $('detail').showModal();
  } catch(error) { $('empty').hidden = false; $('empty').textContent = error.message; }
}
$('detail').querySelector('.close').onclick = () => $('detail').close();
$('detail').addEventListener('close', () => { playing = false; cancelAnimationFrame(frame); });
async function composition() {
  const [background,atlas,light] = await Promise.all([loadImage('assets/scenes/park.png'),loadImage('assets/characters/male-atlas.png'),loadImage('assets/environment/sunlight.svg')]);
  const ctx = $('composition').getContext('2d'); ctx.clearRect(0,0,1672,941); ctx.save();
  if ($('crop').value === 'center') {ctx.scale(1.5,1.5);ctx.translate(-280,-250);}
  ctx.drawImage(background,0,0,1672,941);
  if ($('bench').checked) cropDraw(ctx,atlas,[768,512,384,512],Number($('position').value),400,430,573);
  ctx.globalAlpha = Number($('light').value)/100;ctx.drawImage(light,0,0,1672,941);ctx.restore();
}
for (const id of ['bench','position','light','crop']) $(id).addEventListener('input', () => composition().catch(console.error));
$('search').addEventListener('input', renderGallery);
try {
  const response = await fetch('registry/index.json'); if (!response.ok) throw new Error('无法读取索引，请通过 HTTP 服务打开图鉴');
  entries = (await response.json()).assets;
  for (const [key,label] of Object.entries(labels)) {
    const button = document.createElement('button'); button.textContent = label; button.className = key === category ? 'active' : '';
    button.onclick = () => { category = key; [...$('filters').children].forEach(b => b.classList.remove('active'));button.classList.add('active');renderGallery(); };
    $('filters').append(button);
  }
  await renderGallery(); await composition();
} catch(error) { $('empty').hidden = false; $('empty').textContent = error.message; }
