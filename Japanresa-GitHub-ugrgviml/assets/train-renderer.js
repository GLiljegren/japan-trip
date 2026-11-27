/* Renders the original GLB geometry without fetching files, including on file://. */
(() => {
  function decode(encoded) {
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Invalid train GLB');
  const jsonLength = view.getUint32(12, true);
  const model = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)));
  const binaryOffset = 20 + jsonLength + 8;
  function attribute(index) {
    const accessor = model.accessors[index], buffer = model.bufferViews[accessor.bufferView];
    if (accessor.componentType !== 5126 || accessor.type !== 'VEC3') throw new Error('Unsupported train geometry');
    return new Float32Array(bytes.buffer, binaryOffset + (buffer.byteOffset || 0) + (accessor.byteOffset || 0), accessor.count * 3);
  }
  const faces = [];
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  model.meshes.forEach(mesh => mesh.primitives.forEach(primitive => {
    const positions = attribute(primitive.attributes.POSITION), normals = attribute(primitive.attributes.NORMAL);
    const color = model.materials[primitive.material].pbrMetallicRoughness.baseColorFactor.slice(0, 3);
    for (let i = 0; i < positions.length; i += 9) {
      const vertices = [0, 3, 6].map(offset => Array.from(positions.subarray(i + offset, i + offset + 3)));
      vertices.forEach(([x,y]) => { xmin = Math.min(xmin,x); xmax = Math.max(xmax,x); ymin = Math.min(ymin,y); ymax = Math.max(ymax,y); });
      faces.push({ vertices, normal: Array.from(normals.subarray(i, i + 3)), color });
    }
  }));
  return {faces,centerX:(xmin+xmax)/2,centerY:(ymin+ymax)/2,width:xmax-xmin};
  }
  // Hull and superstructure share the projection and lighting used by the other vehicles.
  function ferryModel() {
    const faces = [];
    // Paint stacked convex tiers from keel to funnel. Each visible wall is one
    // polygon, so a long deck cannot reorder across the cabin as yaw changes.
    function surface(vertices, color) {
      const [a,b,c] = vertices;
      const u=b.map((n,i)=>n-a[i]), v=c.map((n,i)=>n-a[i]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const length=Math.hypot(...n);
      faces.push({vertices,normal:n.map(x=>x/length),color});
    }
    function tier(lower, upper, color) {
      for (let i=0;i<lower.length;i++) {
        const j=(i+1)%lower.length;
        surface([lower[j],lower[i],upper[i],upper[j]],color);
      }
      surface([...upper].reverse(),color);
    }
    function deck(start,end,width,height) {
      return [[start,height,0],[start+.7,height,-width],[end,height,-width],[end,height,width],[start+.7,height,width]];
    }
    tier(deck(-2.8,2.7,.64,0),deck(-3,2.8,.88,.46),[.62,.19,.16]);
    tier(deck(-3,2.8,.88,.46),deck(-3,2.8,.88,.65),[.95,.9,.78]);
    tier(deck(-2.15,2,.70,.65),deck(-2,2,.70,.98),[.98,.96,.88]);
    tier(deck(-2,2,.70,.98),deck(-2,2,.70,1.16),[.14,.30,.34]);
    tier(deck(-2,2,.70,1.16),deck(-1.95,2,.72,1.26),[.96,.91,.78]);
    tier(deck(.50,1.55,.26,1.26),deck(.60,1.55,.24,1.72),[.82,.29,.18]);
    return {faces,centerX:0,centerY:.8,width:6};
  }
  // Twin flat-front commuter cars with an enamel green band and silver roofs.
  function commuterTrain() {
    const faces=[];
    const steel=[.80,.83,.78], roof=[.63,.69,.66], glass=[.17,.33,.38];
    const dark=[.23,.29,.28], green=[.19,.51,.40], cream=[.97,.90,.69];
    function face(vertices,normal,color) {faces.push({vertices,normal,color});}
    function box(x1,x2,y1,y2,z1,z2,color) {
      face([[x1,y2,z1],[x2,y2,z1],[x2,y2,z2],[x1,y2,z2]],[0,1,0],color);
      for(const z of [z1,z2]) face([[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z]],[0,0,z===z1?-1:1],color);
      for(const x of [x1,x2]) face([[x,y1,z1],[x,y1,z2],[x,y2,z2],[x,y2,z1]],[x===x1?-1:1,0,0],color);
    }
    for(const x of [-3,.09]) {
      const end=x+2.91;
      box(x+.16,end-.16,0,.18,-.48,.48,dark);
      for(const side of [-1,1]) {
        const z=side*.57;
        function panel(a,b,lo,hi,color) {face([[a,lo,z],[b,lo,z],[b,hi,z],[a,hi,z]],[0,0,side],color);}
        panel(x,end,.16,.42,steel);panel(x,end,.42,.55,green);panel(x,end,.55,.63,cream);
        for(let i=0;i<5;i++) {
          const a=x+i*.582;
          panel(a,a+.09,.63,1.09,steel);panel(a+.09,a+.51,.63,1.09,glass);panel(a+.51,a+.582,.63,1.09,steel);
        }
      }
      for(const endX of [x,end]) {
        const normal=[endX===x?-1:1,0,0];
        for(const [lo,hi,color] of [[.16,.43,steel],[.43,.62,green],[.62,1.09,glass]])
          face([[endX,lo,-.57],[endX,lo,.57],[endX,hi,.57],[endX,hi,-.57]],normal,color);
      }
      box(x,end,1.09,1.19,-.57,.57,roof);
      box(x+.76,end-.76,1.19,1.30,-.32,.32,steel);
    }
    return {faces,centerX:0,centerY:.65,width:6};
  }
  const models={train:commuterTrain(),shinkansen:decode(window.JAPAN_TRAIN_GLB),
    ferry:ferryModel(),bus:decode(window.JAPAN_BUS_GLB),flight:decode(window.JAPAN_AIRPLANE_GLB)};
  const canvas = document.getElementById('train-canvas');
  const branch=document.getElementById('flight-branch'), branchCanvas=branch.querySelector('canvas');
  const train = document.getElementById('train-marker'), scene = document.querySelector('.scene');
  const pitch = 1.04, sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
  let lastAngle = -Math.PI / 2;
  const transferImages=[document.createElement('canvas'),document.createElement('canvas')];
  function render(angle,state,target=canvas,marker=train) {
    const ctx=target.getContext('2d'), ferry=state.kind==='ferry';
    const {faces,centerX,centerY,width}=models[state.kind]||models.train;
    const size = marker.clientWidth, padding = 48, bufferSize = size + padding*2, ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (target.width !== Math.round(bufferSize * ratio) || target.style.width !== bufferSize+'px') {
      target.width=target.height=Math.round(bufferSize*ratio);
      target.style.width=target.style.height=bufferSize+'px';
      target.style.margin=-padding+'px';
    }
    ctx.setTransform(ratio,0,0,ratio,0,0); ctx.clearRect(0,0,bufferSize,bufferSize);ctx.translate(padding,padding);
    if(state.scale<.000001)return {x:0,y:0};
    const flying=state.kind==='flight',displayScale=state.scale*(state.magnify || 1)*(state.kind==='bus'?.7225:flying?.9:1),altitude=flying?(state.altitude ?? 30)*state.scale:0;
    // Canvas Y points down: the projected -X nose has direction (-cos(yaw), sin(yaw)*sinPitch).
    const yaw = Math.atan2(Math.sin(angle) / sinPitch, -Math.cos(angle)), c = Math.cos(yaw), s = Math.sin(yaw), scale = size * .80 / width;
    function rotate([x,y,z]) { return [c*x+s*z, y, -s*x+c*z]; }
    const polygons = [];
    for (const face of faces) {
      let [nx,ny,nz] = rotate(face.normal);
      if ((ferry || state.kind==='train') && ny*sinPitch+nz*cosPitch <= 0) continue;
      const vertices = face.vertices.map(([x,y,z]) => {
        const [rx,ry,rz] = rotate([x-centerX,y-centerY,z]);
        return [size/2+rx*scale,size/2-(ry*cosPitch-rz*sinPitch)*scale,ry*sinPitch+rz*cosPitch];
      });
      if (ny*sinPitch+nz*cosPitch < 0) { nx=-nx; ny=-ny; nz=-nz; }
      const lighting = .62 + .38 * Math.max(0, nx * -.28 + ny * .86 + nz * .42);
      polygons.push({ vertices, depth: vertices.reduce((sum,p)=>sum+p[2],0)/3, color: 'rgb('+face.color.map(v=>Math.round(Math.min(1,v*lighting)*255)).join(',')+')' });
    }
    if (!ferry) polygons.sort((a,b)=>a.depth-b.depth);
    ctx.save();ctx.translate(size/2,size/2+9);ctx.rotate(angle);ctx.fillStyle='rgba(15,42,37,'+((flying?.10:.16)*state.scale*(1-state.jump/60))+')';ctx.beginPath();ctx.ellipse(0,0,size*.38*displayScale,size*(flying?.11:.065)*displayScale,0,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(size/2,size/2-state.jump-altitude);ctx.scale(displayScale,displayScale);ctx.translate(-size/2,-size/2);
    polygons.forEach(face=>{ctx.beginPath();face.vertices.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=ctx.strokeStyle=face.color;ctx.lineWidth=.35;ctx.fill();ctx.stroke();});
    ctx.restore();
    // Project the near-side sill with the same yaw, scale and lift as the vehicle.
    const entrance={bus:[-.34,.15],flight:[-.25,.052],train:[-.17,.095],shinkansen:[-.27,.068],ferry:[.18,.14]}[state.kind];
    if(!entrance) return null;
    const [along,side]=entrance;
    const [rx,ry,rz]=rotate([width*along,-width*.04,width*side*(c>=0?1:-1)]);
    return {x:rx*scale*displayScale,y:(rz*sinPitch-ry*cosPitch)*scale*displayScale-state.jump-altitude};
  }
  window.positionJapanTrain = (point, tangent, matrix,state={kind:'train',scale:1,jump:0}) => {
    if (!matrix) return;
    const bounds = scene.getBoundingClientRect(), x = matrix.a*point.x+matrix.c*point.y+matrix.e-bounds.left, y = matrix.b*point.x+matrix.d*point.y+matrix.f-bounds.top;
    train.style.left=x+'px';train.style.top=y+'px';
    const dx=matrix.a*tangent.x+matrix.c*tangent.y,dy=matrix.b*tangent.x+matrix.d*tangent.y;
    if (Math.hypot(dx,dy)>.0001) lastAngle=Math.atan2(dy,dx);
    train.dataset.vehicle=state.kind;
    train.setAttribute('aria-label',state.kind==='ferry'?'Färjan följer sjövägen':state.kind==='bus'?'Bussen följer resrutten':state.kind==='flight'?'Flygplanet följer resrutten ovanför kartan':state.kind==='shinkansen'?'Shinkansen följer resrutten':'Lokaltåget följer resrutten');
    const doors={};
    if(state.swap!=null) {
      const blend=JapanJourneyTimeline.ease(state.swap);
      render(lastAngle,{...state,scale:0});
      const ctx=canvas.getContext('2d');
      ctx.save();ctx.setTransform(1,0,0,1,0,0);
      for(const [i,kind] of ['train','shinkansen'].entries()) {
        render(lastAngle,{...state,kind},transferImages[i]);
        ctx.globalAlpha=i?blend:1-blend;
        ctx.drawImage(transferImages[i],0,0);
      }
      ctx.restore();
    } else doors.main=render(lastAngle,state);
    const second=state.branch;
    branch.hidden=!second || second.opacity<=0;
    const couple=document.getElementById('osaka-passengers');
    couple.hidden=!second || state.boarding;
    function keepBadgeInView(badge,center) {
      const half=badge.offsetWidth/2+6;
      const safeX=Math.max(half,Math.min(bounds.width-half,center));
      badge.style.left='calc(50% + '+(safeX-center)+'px)';
    }
    if(second && !couple.hidden) keepBadgeInView(couple,x);
    if(!branch.hidden) {
      const {point:other,tangent:heading,gateOffset}=second;
      const bx=matrix.a*other.x+matrix.c*other.y+matrix.e-bounds.left-65*gateOffset;
      const by=matrix.b*other.x+matrix.d*other.y+matrix.f-bounds.top+42*gateOffset;
      branch.style.setProperty('--cabin-height',((state.altitude ?? 30)*.91)+'px');
      branch.style.left=bx+'px';branch.style.top=by+'px';
      const edge=Math.min(bx,by,bounds.width-bx,bounds.height-by);
      branch.style.opacity=String(second.opacity*JapanJourneyTimeline.ease((edge+12)/50));
      keepBadgeInView(branch.querySelector('.flight-label'),bx);
      const angle=Math.atan2(matrix.b*heading.x+matrix.d*heading.y,matrix.a*heading.x+matrix.c*heading.y);
      const sill=render(angle,{kind:'flight',scale:.91,jump:0,altitude:state.altitude,magnify:state.magnify},branchCanvas,branch);
      const markerScale=train.getBoundingClientRect().width/train.clientWidth;
      doors.mother={x:(bx-x)/markerScale+sill.x,y:(by-y)/markerScale+sill.y};
    }
    return doors;
  };
})();
