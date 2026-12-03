import {drawPose, drawPart} from './pose-preview.js';
const content = document.getElementById('reviewContent');
const assets = await Promise.all(['male','female'].map(async gender => {
  const response = await fetch(`registry/${gender}-v2.asset.json`);
  if (!response.ok) throw new Error(`Cannot load ${gender} character`);
  return {gender,asset:await response.json()};
}));
let generation = 0;
function options() {
  const background=document.getElementById('reviewBackground').value;
  return {debug:document.getElementById('debugJoints').checked,background:background==='transparent' ? null : background};
}
async function render() {
  const version=++generation;
  document.body.dataset.ready='false';
  content.replaceChildren();
  try {
    for (const {gender,asset} of assets) {
      if (!['all',gender].includes(document.getElementById('reviewGender').value)) continue;
      const section=document.createElement('section');
      section.dataset.gender=gender;
      const title=document.createElement('h2');title.textContent=asset.name;
      const grid=document.createElement('div');grid.className='pose-grid';section.append(title,grid);content.append(section);
      for (const [poseId,pose] of Object.entries(asset.poseAssemblies)) {
        const figure=document.createElement('figure');figure.className='pose-card';
        const button=document.createElement('button');button.setAttribute('aria-label',`${gender==='male'?'男主':'女主'}${pose.name}大图`);
        const canvas=document.createElement('canvas');
        canvas.dataset.pose=poseId;
        canvas.dataset.gender=gender;
        button.append(canvas);button.onclick=async()=>{await drawPose(document.getElementById('zoomCanvas'),asset,poseId,options());document.getElementById('poseZoom').showModal();};
        const caption=document.createElement('figcaption');caption.className='pose-caption';
        const name=document.createElement('strong');name.textContent=pose.name;
        const state=document.createElement('span');state.textContent='实际装配 · 待美术审阅';caption.append(name,state);figure.append(button,caption);grid.append(figure);
        await drawPose(canvas,asset,poseId,options());
        if(version!==generation)return;
      }
      const details=document.createElement('details');
      const summary=document.createElement('summary');summary.textContent='检查关节延伸与独立手型';details.append(summary);
      const studies=document.createElement('div');studies.className='part-grid';details.append(studies);section.append(details);
      const partNames={'upper-arm-extended':'上臂延伸','forearm-extended':'前臂延伸','thigh-extended':'大腿延伸','calf-extended':'小腿延伸','shoulder-overlap':'肩部覆盖片','hand-relaxed':'放松手','hand-open':'张手','hand-grip':'握持后掌','grip-thumb':'前侧拇指','grip-fingers':'前侧手指'};
      for(const [partId,name] of Object.entries(partNames)) {
        const figure=document.createElement('figure');const canvas=document.createElement('canvas');
        const caption=document.createElement('figcaption');caption.textContent=name;figure.append(canvas,caption);studies.append(figure);
        await drawPart(canvas,asset.layers.find(part=>part.id===partId),options().debug);
      }
    }
    document.body.dataset.ready='true';
  } catch(error) {
    const element=document.getElementById('reviewError');element.hidden=false;element.textContent=error.message;
  }
}
for(const id of ['reviewGender','debugJoints','reviewBackground'])document.getElementById(id).addEventListener('change',render);
document.querySelector('#poseZoom .close').onclick=()=>document.getElementById('poseZoom').close();
await render();
