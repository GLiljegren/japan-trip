(() => {
  const dialog = document.getElementById('resbok');
  const content = document.getElementById('book-content');
  const files = document.getElementById('book-files');
  const close = document.getElementById('book-close');
  const tabs = [...dialog.querySelectorAll('[data-page]')];
  let trip, date, first, last;
  const pretty = new Intl.DateTimeFormat('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const dayNumber = value => Date.parse(value) / 86400000;
  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text ?? '';
    if (className) node.className = className;
    return node;
  }
  function link(label, value) {
    const url = JapanItinerary.safeURL(value);
    const node = element(url ? 'a' : 'span', label);
    if (url) Object.assign(node, {href:url, target:'_blank', rel:'noopener noreferrer'});
    return node;
  }
  function dailyEvents() {
    const events = [];
    const add = (time, name, notes, url, notice, links, endTime) =>
      events.push({time, name, notes, url, notice, links, endTime});
    for (const stop of trip.stops) {
      const hotel = stop.hotel;
      if (date === stop.endDate) add(hotel.checkOut, 'Utcheckning · ' + hotel.name, hotel.checkOutNotes);
      for (const entry of [...stop.activities, ...stop.restaurants]) {
        if ((entry.date || stop.startDate) !== date) continue;
        const amount = entry.costPerPerson ?? entry.cost;
        const price = amount == null ? '' : new Intl.NumberFormat('sv-SE',{style:'currency',currency:entry.costCurrency || trip.currency}).format(amount) + (entry.costPerPerson != null ? ' / person' : '');
        add(entry.time, entry.name, [entry.notes,price].filter(Boolean).join(' · '), entry.url, entry.notice, entry.links, entry.endTime);
      }
      const leg = stop.transportToNext;
      if (leg && date === (leg.date || stop.endDate) && leg.notes) {
        add(leg.departureTime, (leg.mode==='stay' ? 'Hotellbyte i '+stop.city : leg.operator) || (leg.via ? 'Tåg via ' + leg.via : 'Vidare från ' + stop.city), leg.notes, leg.url, null, null, leg.arrivalTime);
      }
      if (date === stop.startDate && stop.status !== 'pending') add(hotel.checkIn, 'Incheckning · ' + hotel.name, [hotel.checkInNotes, hotel.address].filter(Boolean).join(' · '), hotel.url);
    }
    return events.sort((a,b) => (a.time || '99').localeCompare(b.time || '99'));
  }
  function renderDay() {
    const active = trip.stops.filter(s => date >= s.startDate && date <= s.endDate);
    const destination = active.at(-1);
    const heading = element('header','','book-cover');
    const memory=JapanPostcards.forDate(trip,date);
    const src = !memory && JapanItinerary.safeURL(destination?.sceneImage?.src,true);
    if (src) heading.style.backgroundImage = 'linear-gradient(90deg,#152e2ce8,#152e2c38),url('+JSON.stringify(src)+')';
    heading.append(element('small', 'DAG '+(dayNumber(date)-dayNumber(first)+1)+' / '+(dayNumber(last)-dayNumber(first)+1)),
      element('h3',pretty.format(new Date(date))),element('p',[...new Set(active.map(s=>s.city))].join(' → ')));
    const intro=JapanPostcards.intro(trip);
    const beforeJapan=intro && date>=intro.departureDate && date<intro.date;
    if(beforeJapan) {
      const flying=date===intro.departureDate;
      heading.lastChild.textContent=flying?'Sverige → Hongkong':'Hongkong';
    }
    if (memory) {
      heading.classList.add('book-keepsake');
      heading.lastChild.remove();
      heading.append(JapanPostcards.page(trip,memory));
    }
    content.append(heading);
    const scenes=window.japanScenesOnDate(date);
    if(scenes.length) {
      const nav=element('nav','','book-scene-links');
      nav.setAttribute('aria-label','Dagens scener på kartan');
      for(const scene of scenes) {
        const button=element('button',scene.title+' ↗');
        button.type='button';button.setAttribute('aria-label','Visa på kartan: '+scene.title);
        button.onclick=()=>{dialog.close();window.dispatchEvent(new CustomEvent('japan-show-scene',{detail:scene.position}));};
        nav.append(button);
      }
      content.append(element('h4','På kartan'),nav);
    }
    const events=dailyEvents();
    for (const [title,rows] of [['Tider',events.filter(e=>e.time)],['Under dagen',events.filter(e=>!e.time)]]) {
      if (!rows.length) continue;
      content.append(element('h4',title));
      const list=element('ol','','book-events');
      for (const row of rows) {
        const item=element('li'), body=element('div');
        item.append(element('small',row.time ? [row.time,row.endTime].filter(Boolean).join('–') : '◇'));
        body.append(link(row.name,row.url));
        if(row.notes) body.append(element('p',row.notes));
        for(const extra of Array.isArray(row.links) ? row.links : []) body.append(link(extra.label, extra.url));
        if(row.notice?.text) {const note=element('p',row.notice.text+' ','book-warning');note.append(link('Källa ↗',row.notice.url));body.append(note);}
        item.append(body);list.append(item);
      }
      content.append(list);
    }
    if(!events.length && !beforeJapan) content.append(element('p','Dagen är öppen för egna planer.'));
  }
  const nav=document.getElementById('book-date-nav');
  const [previous,next]=nav.querySelectorAll('button');
  const picker=nav.querySelector('input');
  function changeDate(value) {
    if (!value || value<first || value>last) { picker.value=date; return; }
    date=value;
    render('days');
  }
  function move(days) {
    changeDate(new Date((dayNumber(date)+days)*86400000).toISOString().slice(0,10));
  }
  previous.onclick=()=>move(-1);
  next.onclick=()=>move(1);
  picker.onchange=()=>changeDate(picker.value);
  function render(page) {
    tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.page===page)));
    nav.hidden=page!=='days';
    content.hidden=page==='files';
    files.hidden=page!=='files';
    Object.assign(picker,{value:date,min:first,max:last});
    previous.disabled=date===first;
    next.disabled=date===last;
    content.replaceChildren();
    if(page==='days') renderDay();
    if(page==='food') {
      const ideas=Array.isArray(trip.foodIdeas)?trip.foodIdeas:[];
      if(!ideas.length) content.append(element('p','Inga matidéer tillagda ännu.'));
      for(const group of new Set(ideas.map(i=>i.group))){
        content.append(element('h4',group));
        const list=element('ul','','book-food');
        for(const idea of ideas.filter(i=>i.group===group)){const row=element('li');row.append(link(idea.name,idea.url));list.append(row);}
        content.append(list);
      }
    }
    content.scrollTop=0;
    files.scrollTop=0;
  }
  close.onclick=()=>dialog.close();
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  tabs.forEach(t=>t.onclick=()=>render(t.dataset.page));
  window.JapanBook={
    open(data,selectedDate){trip=data;first=JapanPostcards.intro(trip)?.departureDate || trip.stops[0].startDate;last=trip.stops.at(-1).endDate;date=selectedDate;render('days');dialog.showModal();},
    offerBackup(trip){const a=element('a','Hämta föregående sparade resplan');a.href=URL.createObjectURL(new Blob([JSON.stringify(trip,null,2)],{type:'application/json'}));a.download='tidigare-resplan.json';files.append(a);}
  };
})();
