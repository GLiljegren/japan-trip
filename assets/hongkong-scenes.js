// Local visitors have their own sprites and never occupy a seat on the flight to Japan.
window.JapanHongkongScenes=(()=>{
  const guests=['Kantonesiskläraren','Rebeccas kompis','Rebeccas kompis','Rebeccas syster','Hennes man','Deras tvååring','Rebeccas kompis','Rebeccas kompis']
    .map((label,i)=>({label,slot:i+5}));
  function cast(scene,travelers) {
    const couple=travelers.filter(p=>p.slot<2);
    switch(scene) {
      case 'cha-chaan-teng':return [...couple.filter(p=>p.slot===0),guests[0]];
      case 'hongkong-dinner':return [...couple,guests[1],guests[2],guests[6],guests[7]];
      case 'hongkong-family':return [...travelers,...guests.slice(3,6)];
      default:return travelers;
    }
  }
  const ink='#594536',cream='#fff1cc',tea='#b77643';
  function oval(c,x,y,rx,ry,color,edge) {
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=edge;c.stroke();}
  }
  function box(c,x,y,w,h,r,color,edge) {
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=edge;c.stroke();}
  }
  function line(c,x,y,x2,y2,color,width) {
    c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=width;c.strokeStyle=color;c.stroke();c.lineWidth=1;
  }
  function lantern(c,x,y,t) {
    c.save();c.translate(x,y);c.rotate(.045*Math.sin(t*7+x));line(c,0,-12,0,-3,ink,1);
    oval(c,0,4,9,10,'#cc5946',ink);oval(c,0,4,4,9,'#ed9362');
    box(c,-4,-6,8,2,1,ink);box(c,-4,13,8,2,1,ink);line(c,0,15,0,20,'#cd9245',2);c.restore();
  }
  function draw(scene,c,people,t,actor) {
    if(scene==='hongkong-family'){
      oval(c,0,50,103,12,'#d3bb94');oval(c,0,49,96,9,'#e5cea9');
      const marks=[-80,-48,75,-12,40];
      people.forEach((p,i)=>{
        const child=p.slot===10;
        const x=child?4+19*Math.sin(Math.PI*t):marks[i];
        const y=child?57-3*Math.abs(Math.sin(3*Math.PI*t)):46+i%2*4;
        actor(p,x,y,child?34:54,child?.09*Math.sin(t*12):.035*Math.sin(t*6+i));
      });
      return;
    }
    const cafe=scene==='cha-chaan-teng';
    if(cafe){
      box(c,-56,7,112,34,7,'#52857b',ink);
      for(let x=-46;x<55;x+=11)line(c,x,12,x,34,'#83a59a',1);
      box(c,-34,-42,68,20,4,'#396e61',cream);
      c.fillStyle=cream;c.font='bold 14px serif';c.textAlign='center';c.fillText('茶 餐 廳',0,-27);
    }else{
      lantern(c,-59,-34,t);lantern(c,62,-31,t);
    }
    const marks=cafe?[-31,31]:[-84,-50,-17,17,50,84];
    people.forEach((p,i)=>{
      const bite=Math.sin(Math.PI*3*t+i*1.4);
      actor(p,marks[i],38+(cafe?i%2*2:Math.abs(i-2.5)*3-6)+bite,cafe?57:52,.055*bite,p.slot<2?4+p.slot:'dining');
    });
  }
  function foreground(scene,c,t) {
    if(scene==='hongkong-family'){
      const x=16+17*Math.sin(Math.PI*t);
      oval(c,x,58,4.6,4.6,'#d87854',ink);line(c,x-3,56,x+3,59,cream,1.2);return;
    }
    const cafe=scene==='cha-chaan-teng',w=cafe?43:92;
    for(const x of [-w*.69,w*.69])box(c,x-2,38,4,15,1,'#825f48');
    if(cafe)box(c,-w,26,w*2,15,4,'#e5d7b6',ink);
    else oval(c,0,33,w,12,'#bb6c51',ink);
    for(const x of (cafe?[-22,23]:[-76,-47,-18,18,47,76])){
      oval(c,x,33,7,2,'#fff2ce',ink);
      box(c,x-4,27,8,5,2,'#e4eee1',ink);oval(c,x,27,3.8,1.2,tea);
    }
    oval(c,0,34,cafe?9:13,4,'#e7b978',ink);
    for(const x of [-4,0,4])oval(c,x,32-Math.abs(x)*.18,2.8,2.3,cream);
    c.strokeStyle='#fff4d9';c.lineWidth=1.2;
    for(let i=0;i<2;i++){const y=28-(t*12+i*6)%12;c.beginPath();c.moveTo(2+i*3,y);c.quadraticCurveTo(6+i*3,y-3,3+i*3,y-6);c.stroke();}
  }
  // Center each tag below its guests, clear of the table legs and the child's ball.
  const labels={
    'cha-chaan-teng':{text:'Gustafs lärare',x:31,y:58},
    'hongkong-dinner':{text:'Rebeccas vänner',x:34,y:58},
    'hongkong-family':{text:'Rebeccas familj',x:32,y:67}
  };
  const keys=Object.keys(labels);
  // Atlas tiles 0–5 are the original visitors, 6–11 are the three travelers
  // standing and dining, and 12–13 are the two additional dinner guests.
  const guestFrames=[0,1,2,3,4,5,12,13];
  function frame(slot,seated=false) {
    if(slot>=5)return guestFrames[slot-5];
    const standing={0:6,1:7,4:8}[slot];
    return standing==null?null:standing+(seated?3:0);
  }
  function lightClothes(phase) {
    return phase.gateway==='hongkong' || (phase.gateway==='arrival' && phase.type==='approach');
  }
  return {keys,labels,cast,draw,foreground,frame,lightClothes};
})();
