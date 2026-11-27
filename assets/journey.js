(() => {
const $=id=>document.getElementById(id),format=JapanItinerary,journey=$('journey'),camera=$('camera'),price=$('price-input'),panel=$('budget'),open=$('open-budget');
let trip,timeline,mapStops=[],memories=[],routes=[],lengths=[],buttons=[],current=-1,frame=0,panelMode='budget',savedOverflow=null,panelMotion=0;
const cityLabels=new Map();
const scrollHint=$('scroll-hint');
let hintOpeningOffset=null;
function updateScrollHint(offset) {
  const nearStart=offset<=innerHeight*.4;
  if(hintOpeningOffset!==null && Math.abs(offset-hintOpeningOffset)>innerHeight*.25)hintOpeningOffset=null;
  const hidden=String(!nearStart && hintOpeningOffset===null);
  if(scrollHint.getAttribute('aria-hidden')!==hidden)scrollHint.setAttribute('aria-hidden',hidden);
}
function detailRegion(stop) {
  const point=stop?.coordinates;
  if(!point) return null;
  if(point.longitude>=134.90 && point.longitude<=136.12 &&
    point.latitude>=34.45 && point.latitude<=35.22) return 'kansai';
  if(point.longitude>=133.90 && point.longitude<=134.20 &&
    point.latitude>=34.22 && point.latitude<=34.43) return 'takamatsu';
  return null;
}
function regionalFraming(phase,route,t) {
  const from=detailRegion(mapStops[phase.index]);
  if(phase.segment==null) return Number(Boolean(from) && !phase.gateway);
  const to=detailRegion(mapStops[phase.segment+1]);
  const ease=JapanJourneyTimeline.ease;
  if(phase.farewell) return phase.type==='exit' && to ? ease(t/.70) : 0;
  if(from===to) return Number(Boolean(from));
  // Keep both ports close at the dock and leave a wider view over open water.
  const reach=Math.min(.45,20/Math.max(1,lengths[phase.segment]));
  return Math.max(from?1-ease(route/reach):0,to?ease(1-(1-route)/reach):0);
}
const svgNS='http://www.w3.org/2000/svg',money=(n,currency=trip.currency)=>new Intl.NumberFormat('sv-SE',{style:'currency',currency,maximumFractionDigits:0}).format(n);
const dateText=value=>new Date(value+'T12:00:00Z').toLocaleDateString('sv-SE',{day:'numeric',month:'short',timeZone:'UTC'}).replace(/\./g,'').toUpperCase();
function save(){try{localStorage.setItem('japan-itinerary-20261127',JSON.stringify(trip))}catch{}}
function svg(tag,attributes){const node=document.createElementNS(svgNS,tag);Object.entries(attributes).forEach(([name,value])=>node.setAttribute(name,value));return node}
function routeGeometry(a,b){const points=[a.coordinates,...(a.transportToNext?.waypoints||[]),b.coordinates].map(format.project).filter((p,i,all)=>!i||Math.hypot(p[0]-all[i-1][0],p[1]-all[i-1][1])>.001),pair=p=>p.map(v=>v.toFixed(2)).join(' ');let d='M'+pair(points[0]);if(points.length===1)return d+' L'+pair(points[0]);for(let i=0;i<points.length-1;i++){const p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(points.length-1,i+2)],c1=p1.map((v,j)=>v+(p2[j]-p0[j])/6),c2=p2.map((v,j)=>v-(p3[j]-p1[j])/6);d+=' C'+pair(c1)+' '+pair(c2)+' '+pair(p2)}return d}
function upgradeFlightStory(data) {
  const defaults=JAPAN_DEFAULT_ITINERARY;
  if(data.revision!=='2026-11-27-resescener' || !data.stops.every((s,i)=>s.id===defaults.stops[i]?.id && s.startDate===defaults.stops[i].startDate && s.endDate===defaults.stops[i].endDate) || data.stops.length!==defaults.stops.length) return;
  function refresh(item,source,previous) {
    if(!item || !source) return;
    for(const [key,old] of Object.entries(previous)) if((item[key] ?? null)===old) item[key]=source[key];
  }
  const first=data.stops[0],last=data.stops.at(-1),newFirst=defaults.stops[0],newLast=defaults.stops.at(-1);
  const arrival=s=>s.activities.find(a=>a.type==='arrival');
  const home=s=>s.activities.find(a=>a.flightNumber==='NH5853');
  refresh(arrival(first),arrival(newFirst),{name:'Flyg från Hongkong · ankomst till Narita',notes:null});
  refresh(home(last),home(newLast),{name:'Flight NH5853 — HND to FRA',notes:'12:35 Haneda departure; 19:00 Frankfurt arrival, as supplied. Times are local to each airport; flight details not independently verified.'});
  for(const [stop,fresh,key,title] of [[first,newFirst,'narita','Från Hongkong till Narita'],[last,newLast,'haneda','Hemåt från Haneda']]) {
    refresh(stop.mapScenes?.find(m=>m.scene===key),fresh.mapScenes.find(m=>m.scene===key),{title});
  }
  for(const [kind,title,caption] of [
    ['arrival','Tre till Tokyo','Vi tre flyger från Hongkong och landar på Narita kl. 15.10.'],
    ['farewell','Vi ses, mamma!','Från Tokyo flyger mamma hem till Hongkong. Gustaf och Rebecca vinkar från planet till Osaka.']
  ]) refresh(data.postcards?.find(c=>c.kind===kind),defaults.postcards.find(c=>c.kind===kind),{title,caption});
  data.postcards ??=[];
  if(!data.postcards.some(c=>c.kind==='departure')) data.postcards.push({...defaults.postcards.find(c=>c.kind==='departure')});
  data.stops.forEach((s,i)=>{
    if(defaults.stops[i].transportToNext?.mode!=='stay') return;
    s.transportToNext ??={};
    s.transportToNext.mode='stay';
    if(!s.transportToNext.notes) s.transportToNext.notes=defaults.stops[i].transportToNext.notes;
  });
  data.revision='2026-11-27-flyg';
}
function load(data){trip=format.parse(data);
 upgradeFlightStory(trip);
 if(trip.revision==='2026-11-27-flyg' && trip.stops[0].id==='tokyo-ginza') {
   const card=trip.postcards?.find(c=>c.kind==='arrival' && c.stopId===trip.stops[0].id);
   const fresh=JAPAN_DEFAULT_ITINERARY.postcards.find(c=>c.kind==='arrival');
   if(card) {
     card.origin ??= fresh.origin;
     card.joiningInHongkong ??= fresh.joiningInHongkong;
     if(card.title==='Hongkong → Tokyo') card.title=fresh.title;
     if(card.caption==='Gustaf, Rebecca och Mamma flyger från Hongkong till Japan. Vi landar på Narita i Tokyo kl. 15.10.') card.caption=fresh.caption;
   }
   trip.revision=JAPAN_DEFAULT_ITINERARY.revision;
 }
 const arrival=trip.postcards?.find(c=>c.kind==='arrival' && c.origin==='Sverige' && c.stopId==='tokyo-ginza' && c.date==='2026-12-17');
 if(arrival && trip.revision===JAPAN_DEFAULT_ITINERARY.revision) {
   const latest=JapanPostcards.intro(JAPAN_DEFAULT_ITINERARY);
   arrival.departureDate ??= latest.departureDate;
   arrival.hongkongScenes ??= latest.hongkongScenes;
   if(arrival.hongkongNote==="Vi provar dim sum i Hongkong. Gustaf äter på en cha chaan teng (茶餐廳) med sin kantonesisklärare, och vi äter middag med Rebeccas kompisar. När vi träffar familjen ansluter Mamma till resan." || arrival.hongkongNote==null || arrival.hongkongNote==='I Hongkong möter vi Mamma och provar dim sum och andra lokala rätter tillsammans. Gustaf äter också på en cha chaan teng (茶餐廳) med sin kantonesisklärare.' || arrival.hongkongNote==='I Hongkong möter vi Mamma och provar dim sum och andra lokala rätter tillsammans.') {
     arrival.hongkongNote=latest.hongkongNote;
   }
   const cafe=arrival.hongkongScenes.find(m=>m.scene==='cha-chaan-teng');
   if(cafe?.caption==="Gustaf och hans kantonesisklärare äter tillsammans på en cha chaan teng (茶餐廳).")cafe.caption=latest.hongkongScenes.find(m=>m.scene==='cha-chaan-teng').caption;
   if(arrival.hongkongNote==="Gustaf äter på en cha chaan teng (茶餐廳) med sin kantonesisklärare, och vi äter middag med Rebeccas kompisar. När vi träffar familjen ansluter Rebecca's Mamma till resan.")arrival.hongkongNote=latest.hongkongNote;
   const family=arrival.hongkongScenes.find(m=>m.scene==='hongkong-family');
   if(family?.caption==='Vi träffar Rebeccas syster, hennes man och deras tvååring tillsammans med Mamma.')family.caption=latest.hongkongScenes.find(m=>m.scene==='hongkong-family').caption;
   if(arrival.caption==='Gustaf och Rebecca flyger från Sverige den 13 december. I Hongkong möter vi Mamma och provar dim sum och andra lokala rätter tillsammans. Den 17 december landar vi alla tre på Narita kl. 15.10.' || arrival.caption==='Gustaf och Rebecca flyger från Sverige till Hongkong. Där möter de Mamma och alla tre fortsätter till Tokyo. Landning på Narita den 17 december kl. 15.10.') arrival.caption=latest.caption;
 }
 if(trip.stops[0].id==='tokyo-ginza' && trip.party?.some(person=>/^(?:Hennes mamma|Mamma|Rebecca's Mamma)$/i.test(person.label))) {
   // Old copies also use the display name to decide who joins in Hong Kong.
   const rename=text=>text.replace(/Rebecca['’]s Mamma|Hennes mamma|\bMamma\b/gi,"Rebecca's Mamma");
   function updateCopy(item,keys) {
     for(const key of keys)if(typeof item[key]==='string')item[key]=rename(item[key]);
   }
   for(const person of trip.party)updateCopy(person,['label']);
   for(const card of trip.postcards || []) {
     updateCopy(card,['title','caption','hongkongNote']);
     if(card.joiningInHongkong)card.joiningInHongkong=card.joiningInHongkong.map(rename);
     for(const moment of card.hongkongScenes || [])updateCopy(moment,['title','caption']);
   }
   for(const stop of trip.stops) {
     updateCopy(stop,['highlight','notes']);
     for(const item of [...stop.activities,...stop.restaurants,...(stop.mapScenes || [])])updateCopy(item,['title','name','notes','caption']);
   }
 }
 const finalStay=trip.stops.find(s=>s.id==='tokyo-ningyocho' && s.hotel.name==='APA Hotel Ningyocho Ekihigashi');
 if(finalStay && !finalStay.hotel.photo) finalStay.hotel.photo=JAPAN_DEFAULT_ITINERARY.stops.find(s=>s.id===finalStay.id).hotel.photo;
 mapStops=format.routeStops(trip);memories=JapanPostcards.memories(trip);JapanTravelScenes.configure(trip,mapStops,queue);current=-1;camera.querySelectorAll('.route-base,.route-drawn,.city-marker,:scope > .city-dot,:scope > .city-label').forEach(node=>node.remove());routes=[];
  mapStops.slice(0,-1).forEach((s,i)=>{if(mapStops[i+1].status==='pending')return;const d=routeGeometry(s,mapStops[i+1]);camera.append(svg('path',{class:'route-base',d}));const path=svg('path',{class:'route-drawn',d});camera.append(path);routes.push(path)});
  cityLabels.clear();
  for(const stop of mapStops) {
    const key=stop.city.trim().toLowerCase();
    if(stop.status==='pending' || cityLabels.has(key)) continue;
    const [x,y]=format.project(stop.coordinates);
    const offsets={Tokyo:[10,-9],Hakone:[-10,12],Takamatsu:[-10,14]};
    const regional=Boolean(detailRegion(stop));
    const [dx,dy]=regional?[0,7]:offsets[stop.city] || [10,-9];
    const group=svg('g',{class:'city-marker',transform:'translate('+x+' '+y+')'});
    const dot=svg('circle',{class:'city-dot',r:2});
    const label=svg('text',{class:'city-label',x:dx,y:dy,'text-anchor':regional?'middle':dx<0?'end':'start'});
    label.textContent=stop.city.toUpperCase();group.append(dot,label);camera.append(group);
    cityLabels.set(key,{group,label,x,y,dy,regional});
  }
  lengths=routes.map(path=>path.getTotalLength());routes.forEach((path,i)=>{path.style.strokeDasharray=lengths[i];path.style.strokeDashoffset=lengths[i]});const steps=document.querySelector('.steps');steps.replaceChildren();buttons=mapStops.map((s,i)=>{const button=document.createElement('button');button.type='button';button.textContent=dateText(s.startDate)+' · '+s.city.toUpperCase()+(s.returning?' ↩':'');button.addEventListener('click',()=>scrollToPosition(timeline.stopPosition(i),matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'));steps.append(button);return button});
  document.querySelector('.brand').textContent=trip.title.toUpperCase();document.querySelector('.top-date').textContent=dateText(JapanPostcards.intro(trip)?.departureDate || mapStops[0].startDate)+'—'+dateText(mapStops.at(-1).endDate);document.querySelector('.panel-foot').firstChild.textContent=mapStops.map(s=>s.city.toUpperCase()).join(' → ');buildTimeline();window.scrollTo(0,0);updateScene();renderPanel();save();
}
function chapterDates(s) {
 if(s.dayTrip) return dateText(s.startDate)+' · DAGSUTFLYKT';
 if(s.returning) return dateText(s.startDate)+'—'+dateText(s.endDate)+' · TILLBAKA';
 return dateText(s.startDate)+'—'+dateText(s.endDate);
}
function setStop(index){if(index===current)return;current=index;const s=mapStops[index];$('step-label').textContent=String(index+1).padStart(2,'0')+' / '+String(mapStops.length).padStart(2,'0');$('city').textContent=s.city;$('date').textContent=chapterDates(s);
 $('photo').classList.toggle('excursion-art',Boolean(s.dayTrip));$('timeline-date').textContent=dateText(s.startDate);$('timeline-count').textContent=String(index+1).padStart(2,'0')+' / '+String(mapStops.length).padStart(2,'0');price.value=s.hotel.cost??'';price.setCustomValidity('');price.setAttribute('aria-label','Boendepris för '+s.hotel.name+' i '+(s.hotel.costCurrency||trip.currency));document.querySelector('.price span').textContent='BOENDE · '+(s.hotel.costCurrency||trip.currency);
 const scene=s.sceneImage,photo=$('photo'),src=format.safeURL(scene?.src,true);photo.style.backgroundImage=src?'url('+JSON.stringify(src)+')':'';photo.style.backgroundSize=src?(scene?.panel!=null?'400% 100%':'cover'):'';photo.style.backgroundPosition=src?(scene?.panel!=null?(scene.panel*100/3)+'% 50%':'center'):'';photo.dataset.image=src?'':String(index%4);photo.setAttribute('aria-label',scene?.alt||'Illustrativ resebild');
 const hotelPhoto=s.hotel.photo,hotelSrc=format.safeURL(hotelPhoto?.src,true),snapshot=$('hotel-snapshot');$('hotel-photo').hidden=!hotelSrc;$('hotel-placeholder').toggleAttribute('hidden',!!hotelSrc);if(hotelSrc)applyPhoto($('hotel-photo'),hotelPhoto,()=>{$('hotel-placeholder').removeAttribute('hidden')});const namedStay=(s.stay || s).id==='tokyo-ningyocho';
 $('hotel-stamp-name').hidden=!namedStay;$('hotel-stamp-name').textContent=namedStay ? s.hotel.name : '';
 $('hotel-stamp-label').textContent=s.dayTrip ? 'BAS I '+s.stay.city.toUpperCase()+' +' : 'BOENDE +';
 snapshot.hidden=Boolean(s.dayTrip && !namedStay);snapshot.dataset.step=index;snapshot.title=s.hotel.name;snapshot.setAttribute('aria-label','Visa boendeinformation: '+s.hotel.name);photo.hidden=!src;document.querySelector('.photo-stack').classList.toggle('without-scene',!src);document.querySelector('.price').hidden=s.status==='pending';
 $('open-plan').title='Visa aktiviteter och restauranger i '+s.city;
 $('open-plan').setAttribute('aria-label',$('open-plan').title);
 document.querySelector('.plan-fallback').hidden=Boolean(src);
 updateExperienceStamp(s);buttons.forEach((button,i)=>{button.classList.toggle('active',i===index);if(i===index)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current')});
 const active=buttons[index],steps=active.parentElement,box=active.getBoundingClientRect(),area=steps.getBoundingClientRect();
 if(box.left<area.left || box.right>area.right) steps.scrollLeft+=box.left-area.left-(area.width-box.width)/2;
 if(panelMode!=='budget')renderPanel();
}
function applyPhoto(image,photo,onError){const src=format.safeURL(photo?.src,true);image.hidden=!src;image.onerror=null;if(!src){image.removeAttribute('src');return}image.alt=photo.alt||'';image.decoding='async';image.referrerPolicy='no-referrer';image.onerror=()=>{image.hidden=true;onError?.()};image.src=src}
function photoCredit(container,photo){container.replaceChildren();const source=format.safeURL(photo?.source);if(!photo?.credit){container.hidden=true;return}container.hidden=false;const label=document.createElement(source?'a':'span');label.textContent='Foto: '+photo.credit;if(source){label.href=source;label.target='_blank';label.rel='noopener noreferrer'}container.append(label)}
function venueCard(item){const block=document.createElement('div');block.className='plan-item';const src=format.safeURL(item.photo?.src,true);if(src){block.classList.add('has-photo');const figure=document.createElement('figure');figure.className='venue-photo';const image=document.createElement('img');image.loading='lazy';applyPhoto(image,item.photo,()=>{figure.hidden=true;block.classList.remove('has-photo')});const caption=document.createElement('figcaption');caption.className='media-credit';photoCredit(caption,item.photo);figure.append(image,caption);block.append(figure)}
const copy=document.createElement('div');copy.className='plan-copy';const url=format.safeURL(item.url),heading=document.createElement(url?'a':'strong');heading.textContent=item.name;if(url){heading.href=url;heading.target='_blank';heading.rel='noopener noreferrer'}copy.append(heading);if(item.websiteLabel){const kind=document.createElement('div');kind.className='venue-kind';kind.textContent=item.websiteLabel;copy.append(kind)}const info=document.createElement('p');info.textContent=itemDetails(item);copy.append(info);if(item.links?.length){const links=document.createElement('div');links.className='venue-links';item.links.forEach(entry=>{const target=format.safeURL(entry.url);if(!target)return;const link=document.createElement('a');link.textContent=entry.label||'Webbplats';link.href=target;link.target='_blank';link.rel='noopener noreferrer';links.append(link)});copy.append(links)}if(item.notice?.text){const notice=document.createElement('p');notice.className='venue-notice';notice.textContent=item.notice.text+' ';const source=format.safeURL(item.notice.url);if(source){const link=document.createElement('a');link.textContent='Källa ↗';link.href=source;link.target='_blank';link.rel='noopener noreferrer';notice.append(link)}copy.append(notice)}block.append(copy);return block}
let experienceImageRevision=0;
function updateExperienceStamp(stop){const revision=++experienceImageRevision,items=[...(stop.activities||[]),...(stop.restaurants||[])].filter(entry=>format.safeURL(entry.photo?.src,true)),image=$('experience-photo'),placeholder=$('experience-placeholder');let index=0;
 // SVG does not reflect HTMLElement.hidden; explicitly toggle its attribute and display.
 function showPlaceholder(show){placeholder.toggleAttribute('hidden',!show);placeholder.style.display=show?'block':'none'}
 function next(){if(revision!==experienceImageRevision)return;const item=items[index++];showPlaceholder(!item);applyPhoto(image,item?.photo,()=>{if(revision===experienceImageRevision)next()});if(item)image.alt=item.photo.alt||item.name}
 next();
}
function row(name,value){const r=document.createElement('div');r.className='cost-row';const a=document.createElement('span'),b=document.createElement('span');a.textContent=name;b.textContent=value;r.append(a,b);return r}
function entries(){return trip.stops.flatMap(s=>[{...s.hotel},...s.activities,...s.restaurants,...(s.transportToNext && (s.transportToNext.mode!=='stay' || s.transportToNext.cost!=null)?[{...s.transportToNext,name:s.city+' · '+(s.transportToNext.mode||'Transport')}]:[])]).map(e=>({...e,currency:e.costCurrency||trip.currency}))}
function itemDetails(item){return [item.date?dateText(item.date):'',item.time?(item.time+(item.endTime?'–'+item.endTime:'')):'',item.openingTime?'Öppnar '+item.openingTime:'',item.meetingPoint?'Mötesplats: '+item.meetingPoint:'',item.reservationStatus,item.cost!=null?(item.costEstimated?'≈ ':'')+money(item.cost,item.costCurrency||trip.currency):'',item.costPerPerson!=null?money(item.costPerPerson,item.costCurrency||trip.currency)+' / person (ej i gruppsumman)':'',item.notes].filter(Boolean).join(' · ')}
function renderPanel(){if(!trip)return;const list=$('cost-list'),title=panel.querySelector('h2'),note=panel.querySelector('.note'),total=$('total');list.replaceChildren();total.hidden=panelMode!=='budget';$('hotel-details').hidden=panelMode!=='hotel';panel.classList.toggle('details',panelMode!=='budget');panel.classList.toggle('activity-details',panelMode==='plan');
 if(panelMode==='hotel'){const s=mapStops[current].stay || mapStops[current];panel.setAttribute('aria-label','Boendeinformation');panel.querySelector('.panel-top span').textContent='DITT BOENDE';title.textContent=s.hotel.name;note.textContent=s.city+' · '+dateText(s.startDate)+'—'+dateText(s.endDate);const src=format.safeURL(s.hotel.photo?.src,true),image=$('drawer-hotel-photo');applyPhoto(image,s.hotel.photo);photoCredit($('hotel-photo-credit'),s.hotel.photo);const link=$('hotel-link'),url=format.safeURL(s.hotel.url);link.hidden=!url;if(url)link.href=url;$('hotel-address').textContent=s.hotel.address||'Adress inte tillagd ännu.';$('hotel-notes').textContent=[s.hotel.checkIn?'Incheckning '+s.hotel.checkIn+(s.hotel.checkInNotes?' ('+s.hotel.checkInNotes+')':''):'',s.hotel.checkOut?'Utcheckning '+s.hotel.checkOut+(s.hotel.checkOutNotes?' ('+s.hotel.checkOutNotes+')':''):'',s.hotel.costEstimated?'Ungefärligt pris':'',s.hotel.breakfast?'Frukost '+s.hotel.breakfast.startTime+'–'+s.hotel.breakfast.endTime+' · '+s.hotel.breakfast.notes:'',s.hotel.booking?.provider?'Bokat via '+s.hotel.booking.provider:'',s.hotel.notes||s.notes].filter(Boolean).join('\n');return;}
 panel.setAttribute('aria-label',panelMode==='budget'?'Resebudget':'Aktiviteter och restauranger');
 if(panelMode==='budget'){panel.querySelector('.panel-top span').textContent='RESANS KOSTNADER';title.textContent='Resebudget';const costs=entries(),missing=costs.filter(e=>e.cost==null).length;note.textContent='Separata summor per valuta, utan växelkurs. '+missing+' poster saknar grupppris. Priser per person ingår inte; ≈ anger uppskattning.';const groups=new Map();costs.forEach(e=>{if(e.cost!=null)groups.set(e.currency,(groups.get(e.currency)||0)+e.cost)});total.textContent=[...groups].map(([currency,value])=>money(value,currency)).join('\n')||'—';total.style.whiteSpace='pre-line';total.style.fontSize='clamp(28px,4vw,42px)';costs.forEach(e=>list.append(row(e.name,e.cost==null?(e.costPerPerson!=null?money(e.costPerPerson,e.currency)+' / person':'—'):(e.costEstimated?'≈ ':'')+money(e.cost,e.currency))));}
 else {const s=mapStops[current];panel.querySelector('.panel-top span').textContent='PLAN FÖR STOPPET';title.textContent=s.city;note.textContent=s.dayTrip ? chapterDates(s)+' från '+s.stay.city : chapterDates(s)+' · '+s.hotel.name;for(const [name,items] of [['Aktiviteter',s.activities],['Restauranger',s.restaurants]]){const h=document.createElement('h3');h.textContent=name;list.append(h);if(!items.length){const p=document.createElement('p');p.textContent='Inget tillagt ännu.';list.append(p)}items.forEach(item=>list.append(venueCard(item)))}if(current<mapStops.length-1){const h=document.createElement('h3');const next=mapStops[current+1],stay=format.hotelChange(s,next);h.textContent=stay?'Nästa boende i '+next.city:'Vidare till '+next.city;const label=document.createElement('label');label.className='transport-label';label.textContent='Transportmedel';const select=document.createElement('select');select.className='transport-select';select.setAttribute('aria-label','Transport från '+s.city+' till '+mapStops[current+1].city);[['','Inte valt ännu'],...(s.city===next.city && !s.dayTrip && !next.dayTrip ? [['stay','Hotellbyte i samma stad']] : []),['train','Tåg'],['bus','Buss'],['flight','Flyg'],['ferry','Färja'],['car','Bil']].forEach(([value,text])=>{const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option)});select.value=s.transportToNext?.mode||(stay?'stay':'');select.addEventListener('change',()=>{s.transportToNext=s.transportToNext||{cost:null,notes:''};s.transportToNext.mode=select.value||null;if(s.onwardFrom) s.onwardFrom.transportToNext=s.transportToNext;save();buildTimeline();scrollToPosition(timeline.stopPosition(current));updateScene()});label.append(select);const p=document.createElement('p');p.textContent=s.transportToNext?.notes||'Valet sparas i din resplan. Fordonet byts när du scrollar till nästa sträcka.';list.append(h,label,p)}if(s.notes){const p=document.createElement('p');p.textContent=s.notes;list.append(p)}if(!s.dayTrip && s.hotel.address){const p=document.createElement('p');p.textContent=s.hotel.address;list.append(p)}}
}
function buildTimeline() {
  const transfers=new Map();
  mapStops.forEach((s,i)=>{
    const leg=s.transportToNext;
    if(!routes[i] || leg?.mode!=='train' || leg.via!=='Okayama' || !leg.segments?.some(part=>/shinkansen/i.test(part.service))) return;
    const [x,y]=format.project({longitude:133.92,latitude:34.66});
    let closest=Infinity, fraction=0;
    for(let n=1;n<1000;n++) {
      const point=routes[i].getPointAtLength(lengths[i]*n/1000);
      const distance=(point.x-x)**2+(point.y-y)**2;
      if(distance<closest) {closest=distance;fraction=n/1000;}
    }
    transfers.set(i,fraction);
  });
  timeline=JapanJourneyTimeline.build(mapStops,transfers,memories);
  journey.style.height=(1+timeline.length)*100+'vh';
  // A native fragment target also survives the browser's initial scroll restoration.
  for(const [id,position] of Object.entries(journeyLinks())) {
    let anchor=$(id);
    if(position==null) {anchor?.remove();continue;}
    if(!anchor) {
      anchor=document.createElement('span');anchor.id=id;anchor.className='journey-anchor';
      anchor.setAttribute('aria-hidden','true');journey.prepend(anchor);
    }
    anchor.style.top=(position*timeline.length*100)+'vh';
  }
}
function mapPosition(index,segment,route,sceneScale,travelZoom,pan,regionalMix) {
  let point,tangent={x:-1,y:0};
  if(segment!=null) {
    const path=routes[segment],len=lengths[segment],d=len*route;
    point=path.getPointAtLength(d);
    if(len>.001) {
      const a=path.getPointAtLength(Math.max(0,d-.5)),b=path.getPointAtLength(Math.min(len,d+.5));
      tangent={x:b.x-a.x,y:b.y-a.y};
    }
  } else {
    const stop=mapStops[index].coordinates ? mapStops[index] : mapStops[index-1];
    const [x,y]=format.project(stop.coordinates);point={x,y};
  }
  routes.forEach((path,i)=>{const drawn=segment==null ? Number(i<index) : i<segment ? 1 : i===segment ? route : 0;
    path.style.strokeDashoffset=lengths[i]*(1-drawn);});
  const mobile=innerWidth<700,baseZoom=(mobile?1.1:.95)*2.75;
  const map=camera.ownerSVGElement,unit=Math.max(map.clientWidth/1000,map.clientHeight/700);
  // Osaka and Nara are only about ten projected units apart. Size that gap in
  // screen pixels so adjacent stations remain distinct even on a small display.
  const regionalScale=Math.pow(Math.max(1,Math.min(7,21/(unit*baseZoom))),regionalMix);
  const zoom=baseZoom*sceneScale*travelZoom*regionalScale;
  camera.style.setProperty('--map-unit',1/regionalScale);
  const anchor={x:(mobile?500:615)-pan/unit,y:mobile?220:390};
  camera.setAttribute('transform',`translate(${anchor.x-point.x*zoom} ${anchor.y-point.y*zoom}) scale(${zoom})`);
  return {point,tangent,matrix:camera.getScreenCTM(),zoom,anchor,regionalScale};
}
function updateScene() {
  frame=0;if(!timeline) return;
  const offset=-journey.getBoundingClientRect().top;
  updateScrollHint(offset);
  const progress=JapanJourneyTimeline.clamp(offset/Math.max(1,journey.offsetHeight-innerHeight));
  const {p,t,route,index,layers}=timeline.sample(progress), stop=mapStops[index];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease=JapanJourneyTimeline.ease;
  setStop(index);
  const moving=!p.farewell && (p.type==='ride' || p.type==='stay') && p.from<.5 && p.to>=.5;
  const opacity=moving && !reduced ? ease(Math.abs(route-.5)/.15) : 1;
  const story=document.querySelector('.story');
  story.toggleAttribute('data-hotel-change',p.type==='stay');
  story.style.setProperty('--story-opacity',opacity);
  story.style.setProperty('--story-shift',((route<.5?-1:1)*(1-opacity)*10)+'px');
  const focus=reduced ? 0 : JapanJourneyTimeline.closeUp(p,t);
  const meetingFocus=p.meeting && !reduced ? ease(t/.18)*(1-ease((t-.84)/.16)) : 0;
  const sceneScale=(1+focus*(innerWidth<700 ? .18 : .28))*(1+.20*meetingFocus);
  journey.style.setProperty('--scene-scale',sceneScale);
  // Route lengths are measured in the same projected map units, including waypoints.
  let travelZoom=1;
  if(!reduced && !p.farewell && p.type==='ride' && p.segment!=null) {
    const distance=lengths[p.segment]*(p.to-p.from);
    const cruise=Math.max(.65,Math.min(1.38,Math.sqrt(36/Math.max(1,distance))));
    travelZoom=Math.exp(Math.log(cruise)*ease(Math.min(t,1-t)/.32));
  }
  const stage=$('travel-scene'),pixel=parseFloat(getComputedStyle(stage).width)/360;
  const platformWidth=reduced?40:76;
  const stageOffset=layers.length ? platformWidth : 0;
  stage.style.marginLeft=(stageOffset*pixel)+'px';
  const follow=reduced?0:JapanJourneyTimeline.followGroup(p,t);
  const pan=platformWidth*pixel*sceneScale*follow;
  const local=mapPosition(index,p.segment,route,sceneScale,travelZoom,pan,regionalFraming(p,route,t));
  const flight=p.sendoff ? JapanFlightMap.atGate(p.sendoff,t,local) : p.farewell ? JapanFlightMap.farewell(p,t,local) : p.gateway ? JapanFlightMap.show(p,t,local,reduced) : null;
  if(!flight) JapanFlightMap.hide();
  const {point,tangent,matrix}=flight || local;
  // Slide the active city name below the cutout as the company arrives.
  const active=cityLabels.get(stop.city.trim().toLowerCase());
  const sceneryMix=layers.reduce((sum,l)=>sum+l.alpha,0);
  const clearance=layers.some(l=>l.phase.type==='ski') ? 87 : 58+12*meetingFocus;
  for(const marker of cityLabels.values()) {
    const {group,label,x,y,dy,regional}=marker;
    group.setAttribute('transform',`translate(${x} ${y}) scale(${1/local.regionalScale})`);
    group.classList.toggle('current-station',regional && marker===active && sceneryMix>.5);
    if(marker===active && sceneryMix>0) {
      const target=(point.y-y+clearance*sceneScale/matrix.d)*local.regionalScale;
      label.setAttribute('y',dy+(target-dy)*sceneryMix);
    } else if(label.getAttribute('y')!==String(dy)) label.setAttribute('y',dy);
  }
  const detail=p.farewell ? 1 : 1-(flight?.visibility || 0);
  story.style.setProperty('--card-rows',detail+'fr');
  story.style.setProperty('--card-opacity',detail);
  document.querySelector('.postcard-wrap').inert=detail<.08;
  const overview=detail<.48;
  const inHongkong=p.gateway==='hongkong';
  const extendedStay=inHongkong && p.departureDate && (p.type==='visit' || p.type==='exit');
  const hongkongDate=inHongkong && (extendedStay ? dateText(p.departureDate)+' – '+dateText(p.arrivalDate) : dateText(p.date));
  const dateLabel=p.type==='liftoff' ? dateText(p.date)+' · HANEDA' : p.sendoff ? dateText(p.date)+' · '+p.sendoff.toUpperCase() : inHongkong ? ((p.departureDate?hongkongDate+' · ':'')+(p.type==='approach'?'SVERIGE → HONGKONG':'I HONGKONG')) : (p.type==='split-liftoff' || (p.farewell && p.type==='ride')) ? dateText(p.date)+' · NARITA → OSAKA' : overview ? dateText(p.date)+' · '+(p.gateway==='arrival'?'FLYG TILL JAPAN':'FLYG TILL SVERIGE') : chapterDates(stop);
  if($('date').textContent!==dateLabel) $('date').textContent=dateLabel;
  $('open-book').dataset.date=p.date;
  $('fill').style.width=progress*100+'%';$('timeline-date').textContent=inHongkong?(p.departureDate?hongkongDate:'FÖRE JAPAN'):dateText(p.date);
  const vehicle={lightClothes:JapanHongkongScenes.lightClothes(p),kind:p.kind || 'none',scale:p.kind && p.kind!=='none'?1:0,jump:0};
  if(p.type==='board') vehicle.scale*=ease(t/.24);
  if(p.type==='exit') vehicle.scale*=1-ease((t-.74)/.26);
  if(p.type==='approach' && !p.fromMeeting) vehicle.scale*=ease(t/.28);
  if(p.type==='takeoff') vehicle.scale*=1-ease((t-.97)/.03);
  if(p.kind==='bus' || p.kind==='train') vehicle.magnify=p.type==='ride' ? 1+.28*(1-Math.sin(Math.PI*t)) : 1.28;
  if(flight && !p.farewell) {
    vehicle.altitude=30-24*flight.visibility;
    vehicle.magnify=1-.32*flight.visibility;
  }
  if(p.groundParty) {
    const climb=p.type==='board'?0:p.type==='liftoff'?ease(t):1;
    vehicle.altitude=(6+40*climb)*(1-flight.visibility)+6*flight.visibility;
    vehicle.cabinLift=(vehicle.altitude-30)/pixel;
    if(flight.gateOffset) vehicle.gateOffset={scale:flight.gateOffset.scale,x:flight.gateOffset.x/(sceneScale*pixel),y:flight.gateOffset.y/(sceneScale*pixel)};
  }
  if(p.type==='transfer') {
    vehicle.kind=t<.5?'train':'shinkansen';
    vehicle.swap=t;
    vehicle.magnify=1+.28*(1-ease(t));
  }
  const memory=p.farewell;
  if(flight?.branch) {
    vehicle.branch=flight.branch;
    vehicle.windowScale=1+.22*(p.type==='split-liftoff'?ease(t/.25):p.type==='ride'?1-ease(t/.25):0);
    vehicle.altitude=p.type==='board'?6:p.type==='split-liftoff'?6+30*ease(t):36-6*ease(t/.35);
    vehicle.cabinLift=(vehicle.altitude-30)/pixel;
    vehicle.boarding=p.type==='board';
  }
  const postcard=memory || memories.find(m=>m.stopId===stop.id && m.date===p.date &&
    (!stop.stay || stop.dayTrip || !stop.stay.activities.some(a=>a.excursion && a.date===m.date)));
  JapanPostcards.show(trip,stop,p.type==='stay' || inHongkong ? null : postcard,p.moment?.title || p.title || (inHongkong?'I Hongkong':null),p.date,date=>JapanBook.open(trip,date),p.awaiting,vehicle.lightClothes);
  const doors=window.positionJapanTrain(point,tangent,matrix,vehicle);
  const label=JapanTravelScenes.draw(p,t,vehicle,reduced,layers,doors,stageOffset,pixel);
  if(label) $('train-marker').setAttribute('aria-label',label);
  if(p.type==='ski') $('train-marker').setAttribute('aria-label','Skidåkning tillsammans i '+stop.city);
  $('train-marker').dataset.phase=p.type;
  const cityLabel=inHongkong ? (p.type==='approach' && t<.55?'Sverige':'Hongkong') : p.farewell && p.type==='ride' && t<.94 ? 'Mot Osaka' : p.type==='approach' && t<.55 ? 'Hongkong' :
    p.type==='takeoff' && t>=.94 ? 'Sverige' : p.type==='takeoff' && t>=.62 ? 'Frankfurt' : stop.city;
  if($('city').textContent!==cityLabel) $('city').textContent=cityLabel;

}
function queue(){if(!frame)frame=requestAnimationFrame(updateScene)}window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);
function togglePanel(show,mode=panelMode){
 const opening=show&&!panel.classList.contains('open'),motion=++panelMotion,modal=show&&mode!=='budget';
 if(modal){if(savedOverflow===null)savedOverflow=document.body.style.overflow;document.body.style.overflow='hidden'}else if(savedOverflow!==null){document.body.style.overflow=savedOverflow;savedOverflow=null}
 if(opening)panel.style.transition='none';panelMode=mode;renderPanel();
 const triggers={budget:open,plan:$('open-plan'),hotel:$('hotel-snapshot')};
 const apply=()=>{if(motion!==panelMotion)return;panel.style.transition='';panel.classList.toggle('open',show);panel.setAttribute('aria-hidden',String(!show));$('drawer-backdrop').classList.toggle('open',modal);panel.setAttribute('aria-modal',String(modal));Object.entries(triggers).forEach(([key,button])=>button.setAttribute('aria-expanded',String(show&&key===mode)));(show?$('close-budget'):triggers[mode]).focus({preventScroll:true})};
 // Paint the closed bottom/side pose before adding .open. Focus must not scroll
 // the off-screen drawer (or its sticky scene) into view and skip the animation.
 if(opening&&!matchMedia('(prefers-reduced-motion: reduce)').matches){panel.getBoundingClientRect();requestAnimationFrame(()=>requestAnimationFrame(apply))}else apply();
}open.addEventListener('click',()=>togglePanel(true,'budget'));$('hotel-snapshot').addEventListener('click',()=>togglePanel(true,'hotel'));$('open-plan').addEventListener('click',()=>togglePanel(true,'plan'));$('close-budget').addEventListener('click',()=>togglePanel(false));$('drawer-backdrop').addEventListener('click',()=>togglePanel(false));document.addEventListener('keydown',event=>{if(!panel.classList.contains('open'))return;if(event.key==='Escape')togglePanel(false);if(event.key==='Tab'&&panelMode!=='budget'){const nodes=[...panel.querySelectorAll('button,a[href],input,select,[tabindex="0"]')].filter(node=>!node.disabled&&node.getClientRects().length);const first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}}});
price.addEventListener('input',()=>{const raw=price.value.replace(/\s/g,'').replace(',','.');const value=raw===''?null:Number(raw);if(value!==null&&(!Number.isFinite(value)||value<0)){price.setCustomValidity('Ange ett positivt belopp.');return}price.setCustomValidity('');mapStops[current].hotel.cost=value;mapStops[current].hotel.costEstimated=false;save();renderPanel()});
$('itinerary-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>1024*1024)throw new Error('The JSON file must be smaller than 1 MB.');const data=JSON.parse(await file.text());load(data);document.getElementById('resbok').close();$('import-status').textContent='Loaded '+mapStops.length+' stops.';$('import-status').setAttribute('role','status')}catch(error){$('import-status').textContent=error instanceof SyntaxError ? 'Filen innehåller ogiltig JSON.' : error.message;$('import-status').setAttribute('role','alert')}$('file-feedback').textContent=$('import-status').textContent;event.target.value=''});
$('export-itinerary').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(trip,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='japan-itinerary.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$('open-book').addEventListener('click', () => JapanBook.open(trip,$('open-book').dataset.date || mapStops[current].startDate));
function upgradeYuzawa(saved,defaults) {
  if(saved.revision!=='2026-11-27-vykort' || saved.stops.length!==defaults.stops.length ||
     !saved.stops.every((s,i)=>s.id===defaults.stops[i].id && s.startDate===defaults.stops[i].startDate && s.endDate===defaults.stops[i].endDate)) return;
  function updateFields(record,prior,fresh) {
    for(const [key,oldValue] of Object.entries(prior))
      if((record[key] ?? null)===oldValue) record[key]=fresh[key];
  }
  for(const [i,stop] of saved.stops.entries()) {
    const fresh=defaults.stops[i];
    if(fresh.highlight) stop.highlight ??= fresh.highlight;
    if(fresh.visitingFriends) {
      stop.visitingFriends ??= fresh.visitingFriends;
      updateFields(stop,{notes:'Tokyo är bas för dagsutflykterna till Yuzawa och Kawagoe.'},fresh);
    }
  }
  for(const [oldName,newName] of [['Jag','Gustaf'],['Min flickvän','Rebecca']]) {
    const person=saved.party?.find(p=>p.label===oldName);
    if(person) person.label=newName;
  }
  for(const [kind,caption] of [["farewell", "Från Tokyo flyger mamma hem till Hongkong. Vi två vinkar från planet till Osaka."], ["ski", "En dagsutflykt från Tokyo med Petter och Tam. På kvällen är vi tillbaka i stan."]]) {
    const card=saved.postcards?.find(p=>p.kind===kind);
    if(card) updateFields(card,{caption},defaults.postcards.find(p=>p.kind===kind));
  }
  const edits=[
    ["hakone", "activities", null, "Bada i onsen på Mizunooto", {}],
    ["osaka", "activities", "Osaka — free day", "Streetfood i Dōtonbori", {"name": "Osaka — free day", "notes": "Plans to be decided."}],
    ["kyoto", "activities", null, "Besöka tempel i Kyoto", {}],
    ["nara", "activities", null, "Träffa sikahjortarna i Nara-parken", {}],
    ["kobe", "restaurants", "Kobe Beef Steak Restaurant Mouriya Sannomiya", "Kobe Beef Steak Restaurant Mouriya Sannomiya", {"notes": "Middag på Mouriya Sannomiya. No. 1 Kishi Building, 3F, 1-9-9 Kitanaga-dori, Chuo-ku, Kobe 650-0012."}],
    ["takamatsu", "activities", null, "Ta det lugnt och läsa i Takamatsu", {}],
    ["takamatsu", "restaurants", "Sanuki udon", "Sanuki udon", {"notes": "Meal inspired by the book; restaurant to be chosen."}],
    ["tokyo-ningyocho", "activities", "Skidutflykt till Yuzawa", "Skidutflykt till Yuzawa", {"notes": "Med Petter och Tam.", "excursion": null}],
    ["tokyo-ningyocho", "restaurants", "Middag och karaoke med PT", "Middag och karaoke med Petter och Tam", {"name": "Middag och karaoke med PT", "notes": null}]
  ];
  for(const [id,category,oldName,newName,prior] of edits) {
    const items=saved.stops.find(s=>s.id===id)[category];
    const fresh=defaults.stops.find(s=>s.id===id)[category].find(e=>e.name===newName);
    const existing=items.find(e=>e.name===(oldName || newName));
    if(existing) updateFields(existing,prior,fresh);
    else if(!oldName) items.push(fresh);
  }
  saved.revision='2026-11-27-yuzawa';
}
function readSavedItinerary(key) {
  const raw=localStorage.getItem(key);
  if(!raw)return null;
  let data;
  try {data=format.parse(JSON.parse(raw))}catch{return null}
  const clean=JSON.stringify(data);
  if(raw!==clean) {
    try {localStorage.setItem(key,clean)}catch{}
  }
  return data;
}
let initial = JAPAN_DEFAULT_ITINERARY;
try {
  const stored = readSavedItinerary('japan-itinerary-20261127');
  const legacy = readSavedItinerary('japan-itinerary-v1');
  if (stored) {
    initial=stored;
    const baseline=JAPAN_DEFAULT_ITINERARY;
    if(initial.revision==='2026-11-27' && initial.stops.length===baseline.stops.length &&
       initial.stops.every((s,i)=>s.id===baseline.stops[i].id && s.startDate===baseline.stops[i].startDate && s.endDate===baseline.stops[i].endDate)) {
      initial.postcards ??= baseline.postcards;
      initial.party ??= baseline.party;
      const changes=[
        ['tokyo-ginza','activities','Arrival at Narita Airport (NRT)','Flyg från Hongkong · ankomst till Narita'],
        ['kyoto','restaurants','KFC?','Julkyckling på KFC'],
        ['tokyo-onarimon','activities','Zojo-ji temple','Nyårsafton vid Zōjō-ji']
      ];
      for(const [id,key,oldName,name] of changes) {
        const item=initial.stops.find(s=>s.id===id)[key].find(e=>e.name===oldName);
        if(item) {item.name=name;if(oldName==='KFC?' && item.reservationStatus==='tentative') delete item.reservationStatus;}
      }
      const stop=initial.stops.find(s=>s.id==='tokyo-shinjuku');
      const goodbye=baseline.stops.find(s=>s.id===stop.id).activities.find(e=>e.name==="Rebecca's Mamma flyger hem till Hongkong");
      if(!stop.activities.some(e=>e.name===goodbye.name || e.name==='Mamma flyger hem till Hongkong')) stop.activities.push(goodbye);
      initial.revision='2026-11-27-vykort';
    }
    upgradeYuzawa(initial,baseline);
    if(initial.revision==='2026-11-27-yuzawa' && initial.stops.length===baseline.stops.length &&
       initial.stops.every((s,i)=>s.id===baseline.stops[i].id && s.startDate===baseline.stops[i].startDate && s.endDate===baseline.stops[i].endDate)) {
      initial.stops.forEach((s,i)=>{s.mapScenes ??= baseline.stops[i].mapScenes;});
      initial.revision='2026-11-27-resescener';
    }
  }
  else if (legacy) {
    const previous = legacy;
    const standardIds = JAPAN_DEFAULT_ITINERARY.stops.map(stop => stop.id);
    const previousEdition = [4, 11].includes(previous.stops.length) && previous.stops.every((stop, i) =>
      (stop.id === standardIds[i] || (i === 10 && stop.id === 'january-tbd')) &&
      stop.startDate === JAPAN_DEFAULT_ITINERARY.stops[i].startDate);
    if (!previousEdition) initial = previous;
    else JapanBook.offerBackup(previous);
  }
} catch {}
function scrollToPosition(position,behavior='instant') {
  window.scrollTo({top:journey.offsetTop+(journey.offsetHeight-innerHeight)*position,behavior});
}
window.addEventListener('japan-show-scene',event=>scrollToPosition(event.detail));
function journeyLinks() {
  return {resstart:0,mamma:timeline.scenePosition('hongkong-family') ?? timeline.scenePosition('hongkong'),'cha-chaan-teng':timeline.scenePosition('cha-chaan-teng'),hongkongsmiddag:timeline.scenePosition('hongkong-dinner'),familjetraff:timeline.scenePosition('hongkong-family'),'petter-och-tam':timeline.scenePosition('friends'),
    'hej-da-mamma':timeline.scenePosition('narita-goodbye'),'hej-da-petter-och-tam':timeline.scenePosition('haneda-goodbye'),'jul-i-kyoto':timeline.scenePosition('christmas'),
    'nyar-vid-zojoji':timeline.scenePosition('newyear'),kobe:timeline.scenePosition('wagyu'),
    narita:timeline.farewellPosition,haneda:timeline.liftPosition,takamatsu:timeline.scenePosition('harbour'),nara:timeline.scenePosition('deer'),skidbussen:timeline.skiPosition,hemresan:timeline.homePosition,avskedet:timeline.farewellPosition};
}
function openJourneyLink() {
  const position=journeyLinks()[location.hash.slice(1)];
  if(typeof position==='number') scrollToPosition(position);
}
window.japanScenesOnDate=date=>timeline.onDate(date);
load(initial);
window.addEventListener('hashchange',openJourneyLink);
requestAnimationFrame(()=>{
  openJourneyLink();
  hintOpeningOffset=-journey.getBoundingClientRect().top;
  updateScrollHint(hintOpeningOffset);
});
})();
