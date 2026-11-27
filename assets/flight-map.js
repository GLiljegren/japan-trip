// The atlas and the detailed map share a Mercator projection, so landing needs no map swap.
(() => {
  const {ease,clamp}=JapanJourneyTimeline;
  const camera=document.getElementById('camera'), svg=camera.ownerSVGElement;
  const group=document.createElementNS(svg.namespaceURI,'g');
  group.id='international-routes';
  camera.append(group);
  function element(tag,attributes,parent=group) {
    const node=document.createElementNS(svg.namespaceURI,tag);
    for(const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
    parent.append(node);
    return node;
  }
  function pin(label,longitude,latitude,align,dy) {
    const [x,y]=JapanItinerary.project({longitude,latitude});
    const node=element('g',{'class':'flight-pin'});
    element('circle',{r:4},node);
    element('text',{x:align==='end'?-8:8,y:dy,'text-anchor':align},node).textContent=label;
    return {x,y,node};
  }
  const hongkong=pin('Hongkong',113.9185,22.308,'start',17);
  const narita=pin('Tokyo · Narita',140.393,35.772,'end',-12);
  const haneda=pin('Tokyo · Haneda',139.780,35.550,'end',18);
  const frankfurt=pin('Frankfurt',8.571,50.038,'start',16);
  // The itinerary names the country, not an arrival airport in Sweden.
  const sweden=pin('Sverige',15.4,59.45,'start',-10);
  const osaka=pin('Osaka',135.5011,34.6937,'end',22);
  const pins=[hongkong,narita,haneda,frankfurt,sweden,osaka];
  const lerp=(a,b,t)=>a+(b-a)*t;
  const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)});
  function leg(a,b,lift,c={x:(a.x+b.x)/2,y:Math.min(a.y,b.y)-lift}) {
    const d='M'+a.x+' '+a.y+' Q'+c.x+' '+c.y+' '+b.x+' '+b.y;
    const guide=element('path',{d,'class':'flight-guide'});
    group.prepend(guide);
    const ink=element('path',{d,'class':'flight-ink'});
    guide.after(ink);
    function sample(t) {
      const start=mix(a,c,t),end=mix(c,b,t);
      return {point:mix(start,end,t),tangent:{x:end.x-start.x,y:end.y-start.y}};
    }
    function trace(t) {
      const control=mix(a,c,t),{point}=sample(t);
      ink.setAttribute('d','M'+a.x+' '+a.y+' Q'+control.x+' '+control.y+' '+point.x+' '+point.y);
    }
    return {guide,ink,sample,trace,ends:[a,b]};
  }
  const fromSweden=leg(sweden,hongkong,230);
  const inbound=leg(hongkong,narita,75),west=leg(haneda,frankfurt,510),north=leg(frankfurt,sweden,28);
  const toOsaka=leg(narita,osaka,27);
  const toHongkong=leg(narita,hongkong,0,{x:lerp(narita.x,hongkong.x,.40),y:lerp(narita.y,hongkong.y,.77)});
  toHongkong.guide.classList.add('mother-route');
  toHongkong.ink.classList.add('mother-route');
  const allLegs=[fromSweden,inbound,west,north,toOsaka,toHongkong];
  const lerpPose=(a,b,t)=>({zoom:Math.exp(lerp(Math.log(a.zoom),Math.log(b.zoom),t)),anchor:mix(a.anchor,b.anchor,t)});
  function viewport() {
    const {width,height}=svg.getBoundingClientRect();
    return {width,height,units:Math.max(width/1000,height/700),mobile:innerWidth<700};
  }
  function overview(legs,plane,dimensions) {
    const {width,height,units,mobile}=dimensions;
    const pts=legs.flatMap(l=>Array.from({length:17},(_,i)=>l.sample(i/16).point));
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    const zoom=Math.min(width*(mobile?.71:.75)/(right-left),height*(mobile?.26:.40)/(bottom-top))/units;
    const cx=500+width*(mobile?0:.055)/units,cy=350-height*(mobile?.20:.12)/units;
    return {zoom,anchor:{x:cx+(plane.x-(left+right)/2)*zoom,y:cy+(plane.y-(top+bottom)/2)*zoom}};
  }
  function show(p,t,local,reduced) {
    const home=p.gateway==='departure',lifting=p.type==='liftoff';
    const airborne=lifting || p.type==='takeoff' || p.type==='approach';
    const visible=home?[west,north]:[inbound];
    const airport=home?haneda:narita;
    const fade=value=>reduced?Number(value>=.5):ease(value);
    const dimensions=viewport();
    const hongkongGate={zoom:local.zoom*.325,anchor:local.anchor};
    if(p.gateway==='hongkong') {
      const approaching=p.type==='approach';
      const route=p.firstFlight?fromSweden:inbound;
      const along=approaching?ease(t/.90):p.firstFlight?1:0;
      const pose=route.sample(along);
      const frame=approaching?lerpPose(overview([route],pose.point,dimensions),hongkongGate,fade((t-.66)/.34)):hongkongGate;
      return paint(pose,frame,1,new Map([[route,along]]),dimensions,true,JapanJourneyTimeline.closeUp(p,t));
    }
    const moving=home ? west : inbound;
    // The first few map units of the Frankfurt arc double as the local departure track.
    const runwayEnd=p.groundParty ? .0028 : 0;
    const amount=lifting ? runwayEnd*ease(t) : home ? lerp(runwayEnd,1,ease((t-.20)/.47)) : ease(t/.91);
    const second=home && !lifting ? ease((t-.76)/.22) : 0;
    let pose=moving.sample(airborne ? amount : home?0:1);
    if(home && p.type==='takeoff' && t>=.67) {
      pose=north.sample(second);
      if(t<.76) {
        const a=west.sample(1).tangent,b=pose.tangent;
        const angle=Math.atan2(a.y,a.x),delta=Math.atan2(a.x*b.y-a.y*b.x,a.x*b.x+a.y*b.y);
        const turn=angle+ease((t-.67)/.09)*delta;
        pose.tangent={x:Math.cos(turn),y:Math.sin(turn)};
      }
    }
    if(!airborne) pose.point=mix(local.point,airport,home?(p.atGate?1:ease((t-.80)/.20)):1-ease(t/.16));
    const detail={zoom:local.zoom,anchor:local.anchor};
    const wide=overview(visible,pose.point,dimensions);
    let frame=detail, visibility=0;
    if(airborne && home) {
      const out=lifting?0:fade(t/.22);
      // Lock the map to Haneda while the aircraft moves away from its gate.
      const offset=runwayEnd ? pose.point : haneda;
      const gate={zoom:detail.zoom,anchor:{x:detail.anchor.x+(offset.x-haneda.x)*detail.zoom,
        y:detail.anchor.y+(offset.y-haneda.y)*detail.zoom}};
      frame=lerpPose(gate,wide,out);
      if(!lifting) frame=lerpPose(frame,overview([north],pose.point,dimensions),fade((t-.60)/.20));
      visibility=out;
    } else if(airborne) {
      const land=fade((t-.70)/.30);
      const regional=p.fromMeeting?lerpPose(hongkongGate,wide,fade(t/.20)):wide;
      frame=lerpPose(regional,detail,land);
      visibility=1-land;
    }
    const result=paint(pose,frame,visibility,new Map(visible.map(l=>[l,l===north?second:amount])),dimensions);
    if(runwayEnd && airborne && (lifting || t<.22)) {
      result.gateOffset={scale:frame.zoom/local.zoom,x:(haneda.x-pose.point.x)*result.matrix.a,y:(haneda.y-pose.point.y)*result.matrix.d};
    }
    return result;
  }
  function atGate(airport,t,local) {
    const point=mix(local.point,airport==='narita'?narita:haneda,ease(t/.18));
    return paint({point,tangent:local.tangent},local,0,new Map(),viewport());
  }
  function farewell(p,t,local) {
    const riding=p.type==='ride',boarding=p.type==='board',lifting=p.type==='split-liftoff';
    const lift=boarding?0:lifting?ease(t):1;
    const cruise=riding?t:0;
    const osakaRunway=.072,hongkongRunway=.015;
    const main=p.type==='exit'?1:lerp(osakaRunway*lift,1,ease(cruise/.96));
    const mother=lerp(hongkongRunway*lift,1,ease(cruise/.62));
    const pose=toOsaka.sample(main),branch=toHongkong.sample(mother);
    const dimensions=viewport();
    const frame={zoom:local.zoom,anchor:{...local.anchor}};
    // Frame both gates around the point where tracking the Osaka plane begins.
    // This keeps the camera still during liftoff and continuous at the handover.
    if(boarding || lifting) {
      const end=toOsaka.sample(osakaRunway).point;
      const settle=boarding?ease(t/.8):1;
      frame.anchor.x+=(pose.point.x-end.x)*frame.zoom*settle;
      frame.anchor.y+=(pose.point.y-end.y)*frame.zoom*settle;
    }
    if(dimensions.mobile) {
      const clearance=clamp((760-dimensions.height)/100)*58/dimensions.units;
      const hold=boarding?ease(t/.8):lifting?1:riding?1-ease((t-.70)/.30):0;
      frame.anchor.y-=clearance*hold;
    }
    const visibility=lifting ? .6*lift : riding ? (.6+.4*ease(t/.2))*(1-ease((t-.75)/.25)) : 0;
    const result=paint(pose,frame,visibility,new Map([[toOsaka,main],[toHongkong,mother]]),dimensions);
    if(p.type!=='exit') {
      branch.gateOffset=1-ease(cruise/.28);
      branch.opacity=(boarding?ease(t/.24):1)*(1-ease((cruise-.70)/.10));
      result.branch=branch;
    }
    return result;
  }
  function paint(pose,frame,visibility,progress,dimensions,hongkongChapter=false,hongkongCloseUp=0) {
    const {point,tangent}=pose;
    const {zoom,anchor}=frame;
    camera.setAttribute('transform','translate('+(anchor.x-point.x*zoom)+' '+(anchor.y-point.y*zoom)+') scale('+zoom+')');
    group.style.display=visibility?'':'none';
    group.style.opacity=visibility;
    const hongkongLabel=hongkong.node.lastElementChild;
    hongkongLabel.setAttribute('text-anchor',hongkongChapter?'end':'start');
    hongkongLabel.setAttribute('x',hongkongChapter?-8:8);
    hongkongLabel.setAttribute('y',17+68*hongkongCloseUp);
    const split=progress.has(toOsaka);
    if(group.hasAttribute('data-farewell')!==split) {
      group.toggleAttribute('data-farewell',split);
      const label=narita.node.querySelector('text');
      label.textContent=split?'Narita':'Tokyo · Narita';
      label.setAttribute('y',split?35:-12);
      label.setAttribute('x',split?12:-8);
    }
    camera.style.setProperty('--domestic-ink',1-visibility*(split?.40:1));
    for(const route of allLegs) {
      const active=progress.has(route);
      route.guide.style.display=route.ink.style.display=active?'':'none';
      if(active) route.trace(progress.get(route));
    }
    for(const pin of pins) {
      pin.node.style.display=allLegs.some(l=>progress.has(l) && l.ends.includes(pin))?'':'none';
      pin.node.setAttribute('transform','translate('+pin.x+' '+pin.y+') scale('+1/(zoom*dimensions.units)+')');
    }
    return {point,tangent,matrix:camera.getScreenCTM(),visibility};
  }
  function hide() {
    group.style.display='none';
    camera.style.removeProperty('--domestic-ink');
  }
  window.JapanFlightMap={show,atGate,farewell,hide};
})();
