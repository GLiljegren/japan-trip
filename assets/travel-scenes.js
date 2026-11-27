// Painted sets and actors share a local stage. All motion is sampled from scroll.
(() => {
  const canvas=document.getElementById('travel-scene');
  const ctx=canvas.getContext('2d');
  const motherWindow=document.getElementById('mother-window'),motherContext=motherWindow.getContext('2d');
  const bodies=new Map();
  let weight=1;
  const clamp=t=>Math.max(0,Math.min(1,t));
  function smooth(t) {t=clamp(t);return t*t*(3-2*t);}
  const turn=Math.PI*2;
  const stages=new Image(), poses=new Image(), walkers=new Image();
  const hongkongSprites=new Image(),winterMother=new Image(),christmasProps=new Image(),templeBell=new Image();
  const wagyuDiners=new Image();
  const sources=[[stages,'travel-stages.webp'],[poses,'travel-poses.webp'],[walkers,'ski-friends.webp'],[winterMother,'mamma-japan.webp']];
  let chapters=[],trip,ready=false;
  function stamp(image,index,w,h,x,y,width,height,angle=0) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.drawImage(image,(index%4)*w,Math.floor(index/4)*h,w,h,-width/2,-height,width,height);
    ctx.restore();
  }
  function actor(person,x,y,size,tilt=0,pose=null) {
    if(weight<=0) return;
    const transform=ctx.getTransform(),ratio=canvas.width/360;
    const body={x:(transform.a*x+transform.e)/ratio-180,y:(transform.d*y+transform.f)/ratio-140,
      size:size*transform.a/ratio,tilt,pose,weight,alpha:ctx.globalAlpha};
    if(!bodies.has(person.slot)) bodies.set(person.slot,[]);
    bodies.get(person.slot).push(body);
  }
  // Match by traveler: move one sprite between its two foot positions.
  // A small sleeve and articulated hand sit on the shoulder of the painted sprite.
  function waveHand(x,y,size,side,slot,phase,strength,reduced,pen=ctx) {
    if(strength<=0) return;
    pen.save();pen.globalAlpha*=strength;pen.translate(x+side*size*.10,y-size*.46);
    pen.scale(side*size/48,size/48);pen.lineCap='round';
    pen.rotate(reduced?0:.20*Math.sin(turn*(phase*3+slot*.11)));
    pen.strokeStyle=['#a8623d','#ac4540','#356778','#686291','#8a5054'][slot];
    pen.lineWidth=3.8;pen.beginPath();pen.moveTo(0,0);pen.quadraticCurveTo(4,1,6,-3);pen.stroke();
    pen.translate(6,-3);pen.rotate(reduced?0:.36*Math.sin(turn*(phase*4+slot*.11)));
    pen.strokeStyle='#815347';pen.fillStyle='#f4c298';pen.lineWidth=.8;
    pen.beginPath();pen.moveTo(-2,0);pen.quadraticCurveTo(-5,-4,-3,-5);pen.lineTo(-1.5,-3.5);
    pen.lineTo(-1.8,-7);pen.quadraticCurveTo(-1.3,-8.4,-.5,-7);pen.lineTo(0,-5);
    pen.lineTo(.5,-8);pen.quadraticCurveTo(1.2,-9,1.6,-7.4);pen.lineTo(1.6,-5);
    pen.lineTo(2.7,-7);pen.quadraticCurveTo(4,-7.6,3.7,-5.7);pen.lineTo(3,-2);
    pen.quadraticCurveTo(2,1,-2,0);pen.fill();pen.stroke();
    pen.strokeStyle='#916443';pen.beginPath();pen.moveTo(5,-9);pen.quadraticCurveTo(7,-8,7.4,-6);pen.stroke();pen.restore();
  }
  function drawApron(people,opacity) {
    const friends=people.filter(body=>body.slot===2 || body.slot===3);
    if(!friends.length || opacity<=0) return;
    const size=friends[0].size;
    const left=Math.min(...friends.map(p=>p.x))-size*.40,right=Math.max(...friends.map(p=>p.x))+size*.40;
    const y=Math.max(...friends.map(p=>p.y))-size*.06,depth=size*.23;
    ctx.save();ctx.globalAlpha=opacity*friends[0].alpha;
    ctx.fillStyle='#c8cac0';ctx.strokeStyle='#85948a';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(left+depth,y-depth);ctx.lineTo(right+depth,y-depth);
    ctx.lineTo(right,y+depth*.45);ctx.lineTo(left,y+depth*.45);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#fff5d7';ctx.beginPath();ctx.moveTo(left+depth*.35,y+depth*.12);
    ctx.lineTo(right-depth*.05,y+depth*.12);ctx.stroke();ctx.restore();
  }
  function paintBodies(reduced,changingScenes,greeting,apron,lightClothes) {
    const placed=[];
    for(const [slot,samples] of bodies) {
      const total=samples.reduce((sum,s)=>sum+s.weight,0);
      const mean=key=>samples.reduce((sum,s)=>sum+s[key]*s.weight,0)/total;
      const dominant=samples.reduce((a,b)=>a.weight>=b.weight?a:b);
      const stride=samples.length===2 && !reduced ?
        Math.min(1,Math.hypot(samples[0].x-samples[1].x,samples[0].y-samples[1].y)/15)*Math.sin(Math.PI*samples[1].weight/total) : 0;
      const joining=changingScenes && samples.length===1 ? 1-total : 0;
      placed.push({slot,x:mean('x')+(reduced?0:joining*78),y:mean('y')-2*stride,size:mean('size'),tilt:mean('tilt'),
        pose:stride>.45 || joining>.18?null:dominant.pose,alpha:joining ? smooth(total/.24) : clamp(samples.reduce((sum,s)=>sum+s.alpha,0))});
    }
    if(apron) drawApron(placed,apron);
    const tags=[];
    for(const body of placed.sort((a,b)=>a.y-b.y)) {
      const {slot,x,y,size,tilt,pose,alpha}=body;
      const skiing=pose==='ski',standing=pose==null && slot!==4;
      const sheet=(skiing || standing)?walkers:poses;
      const frame=skiing?4+slot:standing?slot:pose??3;
      ctx.save();ctx.globalAlpha=alpha;
      const localFrame=lightClothes ? JapanHongkongScenes.frame(slot,pose===4 || pose===5 || pose==='dining') : null;
      if(localFrame!=null) {
        if(hongkongSprites.naturalWidth)stamp(hongkongSprites,localFrame,160,160,x,y,size,size,tilt);
      } else if(pose==='wagyu') {
        if(wagyuDiners.naturalWidth) stamp(wagyuDiners,slot,192,192,x,y,size,size,tilt);
        else stamp(walkers,slot,160,160,x,y,size,size,tilt);
      } else if(slot===4) {
        const motherPose=pose===2 ? 2 : pose===6 ? 1 : 0;
        stamp(winterMother,motherPose,160,160,x,y,size*1.08,size*1.08,tilt);
      } else stamp(sheet,frame,160,160,x,y,size,size,tilt);
      if(greeting && slot<5) {
        waveHand(x,y,size,greeting.side(slot),slot,greeting.time,greeting.strength,reduced);
        const guest=greeting.guests?.get(slot);
        if(guest) tags.push({x,y:y+4,label:guest,alpha});
      }
      ctx.restore();
    }
    if(!tags.length) return;
    ctx.save();
    for(const [i,tag] of tags.sort((a,b)=>a.x-b.x).entries()) {
      ctx.globalAlpha=tag.alpha*(greeting.labelStrength ?? greeting.strength);
      drawLabel(tag.label,tag.x+(tags.length===2?(i?5:-5):0),tag.y);
    }
    ctx.restore();
  }
  function drawLabel(text,x,y) {
    ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    const width=ctx.measureText(text).width+12;
    ctx.fillStyle='#fff8e8';ctx.strokeStyle='#97a697';ctx.lineWidth=.8;
    ctx.beginPath();ctx.roundRect(x-width/2,y,width,16,8);ctx.fill();ctx.stroke();
    ctx.fillStyle='#29483e';ctx.fillText(text,x,y+8);
  }
  function prop(index,x,y,size,tilt=0) {stamp(poses,index,160,160,x,y,size,size,tilt);}
  function sparkle(x,y,r) {
    ctx.save();ctx.translate(x,y);ctx.fillStyle='#fff0a5';ctx.beginPath();
    ctx.moveTo(0,-r);ctx.quadraticCurveTo(1,-1,r,0);ctx.quadraticCurveTo(1,1,0,r);
    ctx.quadraticCurveTo(-1,1,-r,0);ctx.quadraticCurveTo(-1,-1,0,-r);ctx.fill();ctx.restore();
  }
  function steam(x,y,t) {
    ctx.save();ctx.lineWidth=2;ctx.lineCap='round';
    for(let i=0;i<5;i++) {
      const phase=(t*1.7+i*.21)%1, px=x+(i-2)*13;
      ctx.strokeStyle='rgba(255,251,234,'+(.72*Math.sin(Math.PI*phase))+')';
      ctx.beginPath();ctx.moveTo(px,y-29*phase);
      ctx.bezierCurveTo(px+9,y-9-29*phase,px-7,y-11-29*phase,px+3,y-20-29*phase);ctx.stroke();
    }
    ctx.restore();
  }
  function walk(cast,t,span=76) {
    cast.forEach((p,i)=>{
      const wave=Math.sin(turn*(t*2.25+i*.33));
      actor(p,(i-(cast.length-1)/2)*43+span*(t-.5),48+i%2*5-3*Math.abs(wave),52,.055*wave);
    });
  }
  function bow(cast,t) {
    cast.forEach((p,i)=>{
      const bend=Math.sin(Math.PI*clamp((t-i*.05)*1.15));
      actor(p,-34+i*49,49,52-4*bend,.32*bend);
    });
  }
  function diners(cast,t,meal) {
    cast.forEach((p,i)=>{
      const bite=.5+.5*Math.sin(turn*(t*1.6+i*.28));
      const pose=p.slot<2 ? meal ?? (4+p.slot) : null;
      actor(p,(i-(cast.length-1)/2)*48,50+2*bite,pose==='wagyu'?64:54,.07*bite,pose);
    });
  }
  function arrival(cast,t) {
    walk(cast,t);
    for(let i=0;i<8;i++) sparkle(-85+i*24,-35+9*Math.sin(i*2),1+3*(.5+.5*Math.sin(t*8+i)));
  }
  function bathe(cast,t) {
    cast.forEach((p,i)=>{
      const x=(i-(cast.length-1)/2)*42, y=12+i%2*6;
      const bob=Math.cos(turn*(t+i*.33));
      actor(p,x,y+bob*2,44,.03*bob,p.slot===4 ? 2 : p.slot);
    });
    steam(0,-7,t);
  }
  function photo(cast,t) {
    cast.forEach((p,i)=>actor(p,(i-1)*45+13*Math.sin(t*Math.PI),48,52,.05*Math.sin(t*5+i),p.slot===4 ? 6 : null));
    sparkle(46,17,7*Math.sin(Math.PI*clamp((t-.35)*3)));
  }
  function streetfood(cast,t) {
    diners(cast,t);prop(10,46-25*t,54-9*Math.sin(Math.PI*t),33);steam(15,18,t);
  }
  function surprise(cast,t) {
    diners(cast,t);
    ctx.fillStyle='#c94743';ctx.font='bold 17px Georgia';ctx.fillText('♥',7+10*t,0-18*t);
  }
  function christmas(cast,t) {
    diners(cast,t);
    if(!christmasProps.naturalWidth) {prop(11,66,50,54);return;}
    stamp(christmasProps,0,256,256,-79,42,98,98);
    stamp(christmasProps,1,256,256,-62,56,32,32);
    stamp(christmasProps,2,256,256,69,53,56,56);
  }
  const midnightStrike=.48;
  const sceneTime=pose=>clamp((pose-.08)/.78);
  function newYear(cast,t,reduced) {
    const after=t>=midnightStrike,ring=clamp((t-midnightStrike)/(1-midnightStrike));
    const bowing=reduced?0:Math.sin(Math.PI*smooth(ring/.85));
    cast.forEach((person,i)=>actor(person,-65+i*36,51,52-4*bowing,.18*bowing));

    if(templeBell.naturalWidth) {
      ctx.save();ctx.translate(47,-45);ctx.lineCap='round';
      // Both ends of the striker hang from the same beam on parallel ropes.
      ctx.fillStyle='#694635';ctx.fillRect(-31,-4,5,89);ctx.fillRect(90,-4,5,89);
      ctx.fillStyle='#936545';ctx.fillRect(-35,-9,134,7);
      ctx.fillStyle='#d19b62';ctx.fillRect(-35,-9,134,1.5);
      ctx.fillStyle='#51433a';ctx.fillRect(-2,-3,4,9);
      const swing=reduced?0:Math.sin(6*Math.PI*ring)*Math.exp(-5*ring)*.037;
      ctx.save();ctx.rotate(swing);ctx.drawImage(templeBell,-34,1,68,79);ctx.restore();

      const pull=.31*smooth(t/.31);
      const angle=reduced?(after?-.24:0):after?
        -.24*Math.cos(ring*2*Math.PI)*Math.exp(-4*ring):
        pull-(.31+.24)*smooth((t-.31)/(midnightStrike-.31));
      const dx=62*Math.sin(angle),dy=62*Math.cos(angle)-3;
      ctx.strokeStyle='#655139';ctx.lineWidth=1.8;
      for(const x of [52,76]) {
        ctx.beginPath();ctx.moveTo(x,-3);ctx.lineTo(x+dx,dy);ctx.stroke();
      }
      ctx.fillStyle='#926642';ctx.strokeStyle='#51382d';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.roundRect(43+dx,dy-4,42,9,3);ctx.fill();ctx.stroke();
      ctx.fillStyle='#deb782';ctx.fillRect(47+dx,dy-2,33,1.3);
      ctx.fillStyle='#c89a6a';ctx.beginPath();ctx.ellipse(44+dx,dy+.5,2.3,4,0,0,turn);ctx.fill();ctx.stroke();

      if(after && !reduced) {
        const alpha=ctx.globalAlpha;
        for(const delay of [0,.16]) {
          const wave=(ring-delay)/.7;
          if(wave<0 || wave>=1)continue;
          ctx.globalAlpha=alpha*(1-wave)*.95;ctx.strokeStyle='#ffe3a0';ctx.lineWidth=2.5-wave;
          for(const side of [-1,1]) {
            ctx.beginPath();ctx.ellipse(side*26,54,9+wave*25,14+wave*17,0,
              side<0?2.52:-.62,side<0?3.76:.62);ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
    ctx.save();ctx.translate(-48,62);
    ctx.fillStyle='#263f42';ctx.strokeStyle=after?'#efc375':'#a5ada1';ctx.lineWidth=1.3;
    ctx.beginPath();ctx.roundRect(-26,-9,52,18,9);ctx.fill();ctx.stroke();
    ctx.font='bold 13px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=after?'#ffe3a0':'#fff5df';ctx.fillText(after?'00.00':'23.59',0,.5);ctx.restore();
  }
  function deer(cast,t) {
    cast.forEach((p,i)=>actor(p,-78+37*i+8*t,47+4*i,50,.08*Math.sin(Math.PI*t)));
    const step=Math.sin(turn*t*2);prop(7,88-39*t,50-2*Math.abs(step),65,.07*step);
  }
  function read(cast,t) {
    cast.forEach((p,i)=>actor(p,-30+59*i,49+i*3,58,.055*Math.sin(turn*t+i),8+p.slot));
    for(let i=0;i<3;i++) {
      ctx.save();ctx.translate(-86+146*t-i*22,-34+59*t+8*Math.sin(8*t+i));ctx.rotate(t*5+i);
      ctx.fillStyle='#ba8150';ctx.beginPath();ctx.ellipse(0,0,5,2,0,0,turn);ctx.fill();ctx.restore();
    }
  }
  function meet(cast,t) {
    cast.forEach((p,i)=>{
      const side=i<2 ? -1 : 1, x=(i-1.5)*37+side*28*(1-t);
      actor(p,x,49+3*(i%2)-5*Math.sin(Math.PI*t),49,side*.09*Math.sin(Math.PI*t));
    });
  }
  function sing(cast,t) {
    cast.forEach((p,i)=>{
      const beat=Math.sin(turn*(2*t+i*.23));
      actor(p,(i-(cast.length-1)/2)*40,51-4*(1+beat),55,.11*beat,12+p.slot);
    });
    ctx.font='bold 21px Georgia';
    for(let i=0;i<4;i++) {
      const f=(t+i*.26)%1;ctx.save();ctx.globalAlpha*=Math.sin(Math.PI*f);
      ctx.fillStyle=['#146759','#ae482e','#956420','#74446d'][i];
      ctx.fillText(i%2?'♪':'♫',-82+i*46+12*f,-7-37*f);ctx.restore();
    }
  }
  function landing(cast,t) {
    walk(cast,t,46);
    ctx.save();ctx.translate(66-104*t,-66+24*t);ctx.scale(-1,1);
    ctx.fillStyle='#385563';ctx.font='18px system-ui';ctx.fillText('✈︎',0,0);ctx.restore();
  }
  function goodbye(cast,t) {
    cast.forEach((p,i)=>actor(p,-68+i*45+t*47,51-3*Math.abs(Math.sin(13*t+i)),54,.09*Math.sin(8*t+i)));
    ctx.save();ctx.translate(-64+143*t,-47-34*t);ctx.fillStyle='#364d53';ctx.font='20px system-ui';ctx.fillText('✈︎',0,0);ctx.restore();
  }
  const scenes={
    hongkong:[14,(cast,t)=>cast.forEach((person,i)=>{
      const host=person.slot===4;
      actor(person,host?54:-75+i*38+17*smooth(t),43+i%2*5,54);
    })],narita:[14,landing],ginza:[0,arrival],ramen:[12,diners],onsen:[1,bathe],shinjuku:[12,walk],fuji:[2,photo],
    surprise:[3,surprise],streetfood:[3,streetfood],kyoto:[4,bow],christmas:[4,christmas],
    deer:[null,deer],wagyu:[6,(c,t)=>{diners(c,t,'wagyu');steam(4,8,t);}],harbour:[15,walk],
    reading:[7,read],udon:[7,(c,t)=>{diners(c,t);steam(0,17,t);}],ueno:[8,walk],
    'narita-goodbye':[14,(cast,t)=>cast.forEach((person,i)=>{
      const apart=6*smooth(t);
      actor(person,person.slot===4?-61-apart:16+i*40+apart,46+i%2*4,54);
    })],
    'haneda-goodbye':[14,meet],
    newyear:[9,newYear],friends:[10,meet],kawagoe:[13,walk],karaoke:[11,sing],haneda:[14,goodbye]
  };
  function configure(data,stops,redraw) {
    trip=data;
    chapters=stops.map(stop=>({stop,moments:(stop.mapScenes || []).filter(m=>Object.hasOwn(scenes,m.scene))}));
    ready=false;
    if(!trip.party?.length && !chapters.some(c=>c.moments.length)) return;
    if(chapters[0]?.moments.some(m=>m.scene==='narita') && !hongkongSprites.src) {
      hongkongSprites.onload=redraw;hongkongSprites.src='assets/hongkong-guests.webp';
    }
    if(!christmasProps.src && chapters.some(c=>c.moments.some(m=>m.scene==='christmas'))) {
      christmasProps.onload=redraw;christmasProps.src='assets/kyoto-christmas.webp';
    }
    if(!templeBell.src && chapters.some(c=>c.moments.some(m=>m.scene==='newyear'))) {
      templeBell.onload=redraw;templeBell.src='assets/zojoji-bell.webp';
    }
    if(!wagyuDiners.src && chapters.some(c=>c.moments.some(m=>m.scene==='wagyu'))) {
      wagyuDiners.onload=redraw;wagyuDiners.src='assets/kobe-wagyu.webp';
    }
    const loaded=()=>{ready=sources.every(([im])=>im.complete && im.naturalWidth);redraw();};
    for(const [im,file] of sources) {im.onload=loaded;if(!im.src) im.src='assets/'+file;}
    loaded();
  }
  function peopleIn(phase) {
    const stop=chapters[phase.index].stop,date=phase.date;
    const base=stop.stay || stop;
    const meeting=base.mapScenes?.find(m=>m.scene==='friends');
    const friends=phase.gateway!=='departure' && (phase.skiOutbound || phase.skiReturn || phase.type==='ski' ||
      (phase.type==='visit' && meeting && date>=meeting.date) || phase.moment?.scene==='karaoke' || phase.sendoff==='haneda');
    const cast=(trip.party || []).map((p,i)=>({...p,slot:p.returnDate ? 4 : i})).filter(p=>p.slot<=4 && (!p.returnDate || p.returnDate>date || (phase.sendoff==='narita' && p.returnDate===date)));
    if(friends) (stop.visitingFriends || stop.stay?.visitingFriends || []).slice(0,2).forEach((label,i)=>cast.push({label,slot:2+i}));
    const present=phase.awaiting ? cast.filter(person=>!phase.awaiting.includes(person.label)) : cast;
    if(phase.gateway==='hongkong' && phase.moment)return JapanHongkongScenes.cast(phase.moment.scene,present);
    return present;
  }
  // Keep a recognizable part of each painted set. Feather only the cut edges.
  const crops=[
    [155,0,175,211], [12,40,360,220], [65,10,316,180], [4,12,264,232],
    [0,0,344,217], [294,95,87,145], [70,60,295,164], [55,80,315,165],
    [45,44,295,180], [6,0,369,215], [28,27,322,208], [16,48,330,171],
    [15,25,342,205], [32,16,321,210], [10,26,354,200], [10,35,350,188]
  ];
  const cutouts=new Map();
  function scenery(set) {
    if(!cutouts.has(set)) {
      const [x,y,w,h]=crops[set],tile=document.createElement('canvas');
      tile.width=w;tile.height=h;
      const c=tile.getContext('2d');
      c.drawImage(stages,set%4*384+x,Math.floor(set/4)*292+y,w,h,0,0,w,h);
      c.globalCompositeOperation='destination-in';
      for(const horizontal of [true,false]) {
        const fade=c.createLinearGradient(0,0,horizontal?w:0,horizontal?0:h);
        fade.addColorStop(0,'transparent');fade.addColorStop(horizontal?.07:.045,'black');
        fade.addColorStop(horizontal?.93:.84,'black');fade.addColorStop(1,'transparent');
        c.fillStyle=fade;c.fillRect(0,0,w,h);
      }
      cutouts.set(set,tile);
    }
    const tile=cutouts.get(set);
    const scale=Math.min(214/tile.width,125/tile.height);
    const w=tile.width*scale,h=tile.height*scale;
    ctx.drawImage(tile,-w/2,(set===1?28:9)-h,w,h);
  }
  function stageTransform(scene) {
    const scale=JapanHongkongScenes.keys.includes(scene)?1.14:.82;
    ctx.scale(scale,scale);ctx.translate(0,-18);
  }
  function drawStop(layer,reduced,walking) {
    const {phase,pose,alpha}=layer,stop=chapters[phase.index].stop,scene=phase.moment?.scene;
    const cast=peopleIn(phase);
    const t=reduced?.5:sceneTime(pose);
    ctx.save();ctx.globalAlpha=alpha;weight=walking?1:alpha;
    stageTransform(scene);
    if(phase.type==='ski') JapanSkiScene.draw(ctx,cast,t,actor);
    else if(scene==='hongkong' && phase.awaiting) walk(cast,t,36);
    else if(JapanHongkongScenes.keys.includes(scene)) JapanHongkongScenes.draw(scene,ctx,cast,t,actor);
    else if(scene) {
      const [set,action]=scenes[scene];
      if(set!=null) scenery(set);
      // The guests reach their marks before the wave and stay there through it.
      if(scene==='newyear') action(cast,sceneTime(pose),reduced);
      else action(cast,phase.meeting?smooth(t/.32):t);
    } else cast.forEach((person,i)=>actor(person,(i-(cast.length-1)/2)*39,39,52));
    ctx.restore();
  }
  function passengerWindows(cast,occupancy,vehicle,stageOffset,opacity,greeting,reduced,pen=ctx) {
    if(!cast.length || opacity<=0) return;
    const width=cast.length*23+10,top=vehicle.kind==='flight' ? -57-(vehicle.cabinLift || 0) : -32;
    pen.save();pen.translate(-stageOffset,top+10);
    const scale=vehicle.windowScale || 1;
    pen.scale(scale,scale);pen.translate(0,-top-10);pen.globalAlpha=opacity;
    pen.fillStyle='#fff8e8';pen.strokeStyle='#71877d';pen.lineWidth=1;
    pen.beginPath();pen.roundRect(-width/2,top-25,width,29,11);pen.fill();pen.stroke();
    pen.beginPath();pen.moveTo(-5,top+3);pen.lineTo(0,top+10);pen.lineTo(6,top+3);pen.fill();
    cast.forEach((person,i)=>{
      const x=(i-(cast.length-1)/2)*23;
      pen.save();pen.beginPath();pen.roundRect(x-10,top-22,20,23,7);pen.clip();
      pen.fillStyle='#d1dfd3';pen.fillRect(x-10,top-22,20,23);
      pen.globalAlpha*=occupancy[i];
      const localFrame=vehicle.lightClothes ? JapanHongkongScenes.frame(person.slot) : null;
      if(localFrame!=null) {
        if(hongkongSprites.naturalWidth)pen.drawImage(hongkongSprites,localFrame%4*160+46,Math.floor(localFrame/4)*160+2,66,76,x-11,top-22,24,25);
      } else if(person.slot===4) {
        if(winterMother.naturalWidth)pen.drawImage(winterMother,44,6,61,64,x-11,top-22,24,25);
      }
      else pen.drawImage(walkers,person.slot*160+42,4,70,80,x-11,top-22,24,26);
      pen.restore();
      if(greeting && occupancy[i]>0) {
        pen.save();pen.globalAlpha*=occupancy[i];
        const side=greeting.windowSide ?? 1;
        waveHand(x+4*side,top+12,36,side,person.slot,greeting.time,greeting.strength,reduced,pen);pen.restore();
      }
    });
    pen.restore();
  }
  function drawMotherWindow(p,t,vehicle,greeting,reduced) {
    const visible=ready && vehicle.branch?.opacity>0;
    const seated=p.type==='board' ? 1-smooth(JapanJourneyTimeline.outsideDoor(p,t,.5)/.09) : 1;
    motherWindow.hidden=!visible || seated<=0;
    if(motherWindow.hidden) return;
    const ratio=Math.min(devicePixelRatio || 1,2);
    if(motherWindow.width!==Math.round(64*ratio) || motherWindow.height!==Math.round(58*ratio)) {
      motherWindow.width=Math.round(64*ratio);motherWindow.height=Math.round(58*ratio);
    }
    motherContext.setTransform(ratio,0,0,ratio,0,0);motherContext.clearRect(0,0,64,58);
    motherContext.translate(32,99);
    passengerWindows([{slot:4}],[seated],{kind:'flight',windowScale:vehicle.windowScale},0,seated,{...greeting,windowSide:1},reduced,motherContext);
  }
  function walkToDoor(cast,p,t,doors,stageOffset,pixel,reduced) {
    const boarding=p.type==='board',occupancy=[];
    const travelers=new Map(cast.map((person,i)=>[person.slot,i]));
    const slots=new Set([...bodies.keys(),...travelers.keys()]);
    for(const slot of slots) {
      const i=travelers.get(slot);
      const separateFlight=slot===4 && p.farewell && boarding;
      const target=bodies.get(slot)?.[0];
      const sill=separateFlight ? doors?.mother : doors?.main;
      const destination=target || {x:159,y:49,size:42,tilt:0,pose:null};
      // Friends who stay behind walk off at the edge of the scene.
      const door=i==null && !separateFlight ? {x:164,y:48} :
        {x:(sill?.x || 0)/pixel-stageOffset,y:(sill?.y || 0)/pixel};
      const rank=i==null ? .5 : i/Math.max(1,cast.length-1);
      if(i==null && target && p.gateway==='hongkong' && !boarding) {
        bodies.set(slot,[{...target,alpha:smooth(t/.22),weight:1}]);
        continue;
      }
      if(i==null && target && p.gateway==='departure' && boarding) {
        // Keep the send-off pose on the ground through boarding and liftoff.
        bodies.set(slot,[{...target,alpha:1,weight:1}]);
        continue;
      }
      const outside=JapanJourneyTimeline.outsideDoor(p,t,rank);
      const u=smooth(outside),stride=Math.sin(Math.PI*u);
      const dx=destination.x-door.x,dy=destination.y-door.y;
      const gait=reduced ? 0 : Math.sin(u*Math.max(2,Math.round(Math.hypot(dx,dy)/13))*Math.PI)*stride;
      const visible=smooth(outside/.09)*(target?1:1-smooth((outside-.84)/.16));
      const body={x:door.x+dx*u,y:door.y+dy*u+stride*(reduced?0:5+14*rank)-1.7*Math.abs(gait),
        size:destination.size*(.78+.22*smooth(outside/.38)),
        tilt:destination.tilt*u+.042*gait,pose:outside>.88?destination.pose:null,alpha:visible,weight:1};
      bodies.set(slot,[body]);
      if(i!=null) occupancy[i]=1-smooth(outside/.09);
    }
    return occupancy;
  }
  function greetingAt(p,t,cast) {
    if(p.farewell && p.type!=='exit') {
      const time=p.type==='board'?t:p.type==='split-liftoff'?1+t:2+t;
      const strength=p.type==='board'?smooth(t/.11):p.type==='ride'?1-smooth((t-.16)/.35):1;
      return {time,strength,side:slot=>slot===4?1:-1,windowSide:-1};
    }
    if(p.groundParty) {
      const boarding=p.type==='board',lifting=p.type==='liftoff';
      const time=boarding ? t : lifting ? 1+t : 2+t;
      const strength=boarding?smooth(t/.11):lifting?1:1-smooth(t/.22);
      return {time,strength,side:slot=>slot>=2?-1:1};
    }
    const meet=p.meeting;
    const goodbye=p.type==='board' && (p.gateway==='departure' || p.farewell);
    if(!meet && !goodbye) {
      if(p.type!=='board' && p.type!=='exit') return null;
      // The people already seated wave back while the others pass the door.
      const start=p.type==='board'?.47:.18;
      const time=clamp((t-start)/.22);
      const wave={time,strength:.88*Math.sin(Math.PI*time),side:()=>-1};
      if(p.type==='board' && p.gateway==='hongkong') {
        wave.guests=new Map(cast.filter(person=>p.joining.includes(person.label)).map(person=>[person.slot,person.label]));
        wave.labelStrength=smooth(t/.09);
      }
      return wave;
    }
    const strength=meet?smooth((t-.08)/.14)*(1-smooth((t-.82)/.15)):smooth(t/.11)*(1-smooth((t-.66)/.16));
    const guests=meet && !JapanHongkongScenes.labels[p.moment?.scene]?new Map(cast.filter(person=>p.gateway==='hongkong'?
      p.joining.includes(person.label):p.sendoff==='narita'?person.returnDate===p.date:person.slot===2 || person.slot===3).map(person=>[person.slot,person.label])):null;
    return {guests,strength,time:t,side:slot=>{
      if(p.farewell || p.sendoff==='narita') return slot===4?1:-1;
      return (p.gateway==='hongkong'?slot===4:slot>=2)?-1:1;
    }};
  }
  function draw(p,t,vehicle,reduced,layers,doors,stageOffset,pixel) {
    const moment=p.moment,stop=chapters[p.index].stop;
    const action=p.type==='board' || p.type==='exit';
    const riding=action || p.type==='transfer' || p.type==='ride' || p.type==='liftoff' || p.type==='split-liftoff' || p.type==='takeoff' || p.type==='approach';
    const cast=peopleIn(p);
    const title=moment?.title || (p.type==='ski'?'Skiddag i Yuzawa':
      p.type==='board'?'Påstigning · '+p.place:
      p.type==='exit'?'Avstigning · '+(p.destination || p.place):p.title);
    const resting=(p.type==='visit' || p.type==='stay') && !moment;
    const cabin=p.type==='approach' ? (p.fromMeeting?1-smooth(t/.17)+smooth((t-.8)/.2):p.firstFlight?smooth(t/.15):smooth((t-.8)/.2)) : p.type==='takeoff' ? 1-smooth(t/(p.groundParty ? .22 : .18)) : 1;
    const showPassengers=riding && cabin>0;
    const greeting=greetingAt(p,t,cast);
    drawMotherWindow(p,t,vehicle,greeting,reduced);
    canvas.hidden=!ready || (!showPassengers && !layers.length);
    canvas.dataset.moment=moment?.scene || '';
    if(!canvas.hidden) {
      const ratio=Math.min(devicePixelRatio || 1,2);
      if(canvas.width!==Math.round(360*ratio) || canvas.height!==Math.round(280*ratio)) {
        canvas.width=Math.round(360*ratio);canvas.height=Math.round(280*ratio);
      }
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,360,280);ctx.translate(180,140);
      bodies.clear();
      for(const layer of layers) drawStop(layer,reduced,action || Boolean(vehicle.gateOffset));
      if(vehicle.gateOffset) {
        // The canvas follows the plane. Put only the waiting friends back at
        // their original gate positions and draw the passengers in the windows.
        for(const person of cast) bodies.delete(person.slot);
        for(const samples of bodies.values()) {
          const body=samples[0];
          const gate=vehicle.gateOffset;
          body.x=(body.x+stageOffset)*gate.scale-stageOffset+gate.x;
          body.y=body.y*gate.scale+gate.y;
          body.size*=gate.scale;
          body.alpha=cabin;
        }
      }
      if(showPassengers) {
        const seats=action ? walkToDoor(cast,p,t,doors,stageOffset,pixel,reduced) : cast.map(()=>1);
        passengerWindows(cast,seats,vehicle,stageOffset,vehicle.scale*cabin*Math.max(0,...seats),greeting,reduced);
      }
      const apron=p.groundParty ? (p.type==='board'?smooth(t/.30):1) : 0;
      paintBodies(reduced,layers.length===2,greeting,apron,vehicle.lightClothes);
      for(const layer of layers) {
        const scene=layer.phase.moment?.scene;
        if(!JapanHongkongScenes.keys.includes(scene))continue;
        ctx.save();ctx.globalAlpha=layer.alpha;stageTransform(scene);
        JapanHongkongScenes.foreground(scene,ctx,reduced?.5:clamp((layer.pose-.08)/.78));
        if(layer.phase===p) {
          const tag=JapanHongkongScenes.labels[scene];
          ctx.globalAlpha*=reduced?1:smooth(t/.13)*smooth((1-t)/.13);
          drawLabel(tag.text,tag.x,tag.y);
        }
        ctx.restore();
      }
    }
    if(p.type==='liftoff') {
      const friends=(stop.stay || stop).visitingFriends.join(' och ');
      return friends+' vinkar från Haneda. '+cast.map(person=>person.label).join(' och ')+' vinkar tillbaka från planet.';
    }
    if(moment) {
      const group=JapanHongkongScenes.labels[moment.scene];
      const midnight=moment.scene==='newyear' ? (sceneTime(t)>=midnightStrike?'00.00 – tempelklockan slår':'23.59 – strax före tolvslaget') : null;
      return [title,midnight,group?.text,cast.map(c=>c.label).join(', ')].filter(Boolean).join(' · ');
    }
    if(p.farewell) return [p.farewell.title,p.place+' → '+p.destination].join(' · ');
    if(resting) return stop.city+' · '+cast.map(person=>person.label).join(', ');
    if(p.gateway || p.type==='stay') return title+' · '+cast.map(c=>c.label).join(', ');
    return action ? title+' · '+cast.map(c=>c.label).join(', ') : null;
  }
  window.JapanTravelScenes={configure,draw,has:key=>Object.hasOwn(scenes,key)};
})();
