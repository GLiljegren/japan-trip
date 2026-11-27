(() => {
  const art = {
    arrival:'arrival', departure:'arrival', christmas:'christmas', temple:'temple', ski:'ski', ferry:'ferry'
  };
  const dateFormat = new Intl.DateTimeFormat('sv-SE',{day:'numeric',month:'short',timeZone:'UTC'});
  const container = document.getElementById('travel-memory');
  let lastMemory, lastParty, lastStop, lastTitle, lastDate, lastAwaiting, lastLightClothes;
  function node(tag, cls, text) {
    const el=document.createElement(tag);
    el.className=cls;
    if (text) el.textContent=text;
    return el;
  }
  const lightPortraits={'assets/winter-guest.jpg':'assets/hongkong-gustaf.webp','assets/winter-partner.jpg':'assets/hongkong-rebecca.webp','assets/winter-mother.jpg':'assets/hongkong-mother.webp'};
  function people(party,lightClothes=false) {
    const group=node('span','party-faces');
    for (const person of party) {
      const src=JapanItinerary.safeURL(person.portrait,true);
      if (!src) continue;
      const face=node('img','party-face');
      face.src=(lightClothes && lightPortraits[src]) || src;
      face.alt=person.label;
      group.append(face);
    }
    return group;
  }
  function vignette(trip,memory) {
    if(memory.kind==='departure') {
      const ticket=node('span','homeward-ticket');
      ticket.setAttribute('aria-hidden','true');
      const travelers=(trip.party || []).filter(p=>!p.returnDate || p.returnDate>memory.date);
      ticket.append(people(travelers),node('span','ticket-plane','✈︎'));
      return ticket;
    }
    if (memory.kind==='farewell') {
      const frame=node('span','farewell-portraits');
      const party=trip.party || [];
      frame.append(people(party.filter(p=>p.returnDate!==memory.date)),node('span','wave-heart','♥'),people(party.filter(p=>p.returnDate===memory.date)));
      return frame;
    }
    const image=node('img','memory-art');
    image.src='assets/winter-'+art[memory.kind]+'.jpg';
    image.alt='';
    return image;
  }
  function memories(trip) {
    return (Array.isArray(trip.postcards)?trip.postcards:[]).filter(p=>p && (Object.hasOwn(art,p.kind)||p.kind==='farewell') && trip.stops.some(s=>s.id===p.stopId&&s.startDate<=p.date&&s.endDate>=p.date));
  }
  function page(trip,memory) {
    const card=node('section','memory-page');
    card.append(vignette(trip,memory));
    card.append(node('h4','',memory.title));
    return card;
  }
  function show(trip,stop,memory,sceneTitle,date,onOpen,awaiting,lightClothes) {
    const title=memory?.title || sceneTitle || ('En dag i '+stop.city);
    const pageDate=memory?.date || date;
    if(lastMemory===memory && lastParty===trip.party && lastStop===stop && lastTitle===title && lastDate===pageDate && lastAwaiting===awaiting && lastLightClothes===lightClothes) return;
    const stamp=document.getElementById('memory-stamp');
    const artSlot=document.getElementById('memory-vignette');
    if(lastMemory!==memory || lastParty!==trip.party) {
      artSlot.replaceChildren();
      if(memory) artSlot.append(vignette(trip,memory));
      artSlot.hidden=!memory;
      document.getElementById('activity-art').hidden=Boolean(memory);
    }
    if(lastStop!==stop || lastParty!==trip.party || lastAwaiting!==awaiting || lastLightClothes!==lightClothes || Boolean(lastMemory)!==Boolean(memory)) {
      container.replaceChildren();
      container.hidden=Boolean(memory) || !trip.party?.length;
      if(!container.hidden) {
        const party=trip.party.filter(p=>(!p.returnDate || p.returnDate>stop.startDate) && !awaiting?.includes(p.label));
        const crew=node('div','crew-tag');
        const faces=people(party,lightClothes);
        if(faces.childElementCount)crew.append(faces);
        if(stop.visitingFriends?.length)crew.append(node('span','','Med '+stop.visitingFriends.join(' och ')));
        if(crew.childElementCount)container.append(crew);
      }
    }
    document.getElementById('memory-title').textContent=title;
    const label=title+' · öppna '+dateFormat.format(new Date(pageDate))+' i Resboken';
    stamp.title=label;
    stamp.setAttribute('aria-label',label);
    stamp.onclick=()=>onOpen(pageDate);
    lastMemory=memory; lastParty=trip.party; lastStop=stop; lastTitle=title; lastDate=pageDate;lastAwaiting=awaiting;lastLightClothes=lightClothes;
  }
  function intro(trip) {
    return memories(trip).find(card=>card.kind==='arrival' && card.origin==='Sverige' &&
      card.stopId===trip.stops[0].id && card.departureDate);
  }
  window.JapanPostcards={memories,intro,forDate:(trip,date)=>memories(trip).find(p=>p.date===date),page,show};
})();
