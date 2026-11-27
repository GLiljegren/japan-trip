// A cut-paper ridge slopes across the map. Tracks and people use the same coordinates.
(() => {
  const ridge=new Path2D('M-147 47 Q-139 12-119 -12 L-85 -62 L-69 -53 L-36 -108 Q-31 -114 -26 -108 L12 -66 L29 -80 L62 -37 Q87 -8 111 16 Q137 39 148 57 Q127 74 92 73 Q50 83 21 72 Q-21 83 -53 69 Q-113 70 -147 47Z');
  const facet=new Path2D('M-32 -108 L12 -66 L29 -80 L62 -37 L93 4 L59 -12 L36 -26 L44 -6 L6 -36 L-4 -27 L-21 -53Z');
  const cap=new Path2D('M-59 -78 L-36 -108 Q-31 -114 -26 -108 L0 -79 L-14 -85 L-18 -77 L-30 -89 L-40 -82 L-44 -88Z');
  const lanes=[[-66,-10],[-21,3],[7,19],[49,27]];
  function trail(i,t) {
    const [x,y]=lanes[i],phase=t*5.6+i*.57;
    return {x:x+43*(t-.5)+12*Math.sin(phase),y:y+45*(t-.5)+4*Math.sin(phase),tilt:.12*Math.cos(phase)};
  }
  function draw(ctx,cast,t,actor) {
    ctx.save();
    const snow=ctx.createLinearGradient(0,-90,14,78);
    snow.addColorStop(0,'#fffdf2');snow.addColorStop(.56,'#e7efe8');snow.addColorStop(1,'#bdd3d1');
    ctx.fillStyle=snow;ctx.fill(ridge);ctx.lineWidth=1.6;ctx.strokeStyle='#829e9b';ctx.stroke(ridge);
    ctx.fillStyle='#9cb7b9';ctx.fill(facet);ctx.fillStyle='#fffdf3';ctx.fill(cap);
    ctx.save();ctx.clip(ridge);
    ctx.strokeStyle='#f7fbf4';ctx.lineWidth=2;
    const drifts=new Path2D('M-114 17 Q-94 10 -78 16 M-63 -40 Q-46 -45 -36 -38 M4 45 Q29 39 46 44 M75 60 Q102 54 129 58');
    ctx.stroke(drifts);
    for(const [x,y,h] of [[-105,17,21],[-117,23,15],[82,28,19],[92,32,14]]) {
      ctx.fillStyle='#775e49';ctx.fillRect(x-1,y-4,2,6);
      ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x+h*.32,y-1);ctx.lineTo(x-h*.32,y-1);ctx.closePath();
      ctx.fillStyle='#688c83';ctx.fill();ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x+h*.18,y-h*.46);ctx.lineTo(x-1,y-h*.56);ctx.lineTo(x-h*.19,y-h*.41);ctx.fillStyle='#fffdf2';ctx.fill();
    }
    ctx.restore();
    for(const [i,person] of cast.slice(0,4).entries()) {
      for(const dx of [-3,3]) {
        ctx.beginPath();
        for(let k=0;k<=14;k++) {
          const p=trail(i,Math.max(0,t-.24+.24*k/14));
          if(!k) ctx.moveTo(p.x+dx,p.y);else ctx.lineTo(p.x+dx,p.y);
        }
        ctx.strokeStyle='#8ca9ae';ctx.lineWidth=1.2;ctx.stroke();
      }
      const p=trail(i,t);
      actor(person,p.x,p.y,52,p.tilt,'ski');
    }
    ctx.restore();
  }
  window.JapanSkiScene={draw};
})();
