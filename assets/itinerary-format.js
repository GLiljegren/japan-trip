/* Version 1: group totals use costCurrency, falling back to trip.currency. */
(function(root){
  const known={Tokyo:{longitude:139.69171,latitude:35.6895},Hakone:{longitude:139.1,latitude:35.23333},Osaka:{longitude:135.5011,latitude:34.6937},Kyoto:{longitude:135.7681,latitude:35.0116}};
  // Only fields in the public itinerary format may reach the page, storage or downloads.
  const costs='cost costCurrency costPerPerson costEstimated paymentStatus';
  const venue='name date time endTime openingTime '+costs+' notes reservationStatus meetingPoint url websiteLabel links notice photo type flightNumber departureAirport arrivalAirport excursion';
  const transport='mode date departureTime arrivalTime departureAirport arrivalAirport flightNumber operator via segments options checkedBaggageKg waypoints booking url notes '+costs;
  const photo='src panel alt source credit verifiedOn rights';
  const coordinates='longitude latitude';
  const fields={
    trip:'version title currency travelers foodIdeas party postcards stops revision mediaRevision sourceNotes',
    stops:'id city label startDate endDate status coordinates hotel sceneImage activities restaurants transportToNext notes highlight mapScenes visitingFriends',
    hotel:'name address url photo booking breakfast checkIn checkOut checkInNotes checkOutNotes notes '+costs,
    booking:'provider url', breakfast:'startTime endTime notes',
    activities:venue, restaurants:venue, links:'label url', notice:'text url checkedOn',
    foodIdeas:'group name url', party:'label portrait returnDate returnTo',
    postcards:'stopId date kind title caption origin joiningInHongkong departureDate hongkongNote hongkongScenes', hongkongScenes:'scene title caption', mapScenes:'scene title date',
    excursion:'city coordinates sceneImage highlight returnHighlight outbound inbound',
    outbound:transport, inbound:transport, transportToNext:transport, segments:'from to mode service',
    coordinates, waypoints:coordinates, photo, sceneImage:photo
  };
  const publicFields=new Map(Object.entries(fields).map(([key,list])=>[key,list.split(' ')]));
  const bookingLabel=/\b(?:booking\s*(?:ref(?:erence)?|number|no|id|code)|reservation\s*(?:ref(?:erence)?|number|no|id|code|holder)|confirmation\s*(?:number|no|id|code)|membership\s*(?:number|id)|boknings(?:referens|nummer|kod|id)|bekräftelse(?:nummer|kod)|medlems(?:nummer|id)|pass(?:port)?\s*(?:nummer|number)|pin[ -]?(?:code|kod)|pnr|password|lösenord)\b/i;
  const privateValue=/\b(?:pin|ref(?:erence)?)\s*[:#=]?\s*[a-z\d-]*\d[a-z\d-]*\b|(?:^|[.;\n]\s*)(?:reference|ref)\s*[:#=]|\b(?:booked by|bokad av|passenger name)\s*[:=]|預訂者姓名|訂單編號|預約編號/i;
  const seatDetail=/\b(?:seats?|plats(?:erna|nummer|er)?)\s*[:#]?\s*\d+[A-Za-z]?(?:-\d+[A-Za-z]?)?\b[^.!?\n]*/gi;
  function publicString(value,key) {
    if(!value)return value;
    if(['url','source','src','portrait'].includes(key))
      return safeURL(value,key==='src'||key==='portrait') ? value : '';
    if(bookingLabel.test(value) || privateValue.test(value) || /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(value))return '';
    const clean=value.replace(/https?:\/\/[^\s<>"']+/gi,link=>safeURL(link) ? link : '')
      .replace(seatDetail,'').replace(/([.!?])\s+\./g,'$1');
    return clean===value ? value : clean.trim();
  }
  function publicValue(value,key) {
    if(value==null)return value;
    if(Array.isArray(value))return value.map(item=>publicValue(item,key));
    if(typeof value==='string')return publicString(value,key);
    if(typeof value!=='object')return value;
    const allowed=publicFields.get(key);
    if(!allowed)throw new Error('Ogiltig struktur i resplanen.');
    const result={};
    for(const field of allowed)if(Object.hasOwn(value,field))result[field]=publicValue(value[field],field);
    // A private image URL has no public image to display.
    if((key==='photo'||key==='sceneImage') && !result.src)return null;
    return result;
  }
  function publicTrip(value){return publicValue(value,'trip')}
  function parse(value){
    const data=publicTrip(value);
    const fail=message=>{throw new Error(message)};
    const text=(value,label)=>{if(typeof value!=='string'||!value.trim())fail(label+' is required.');return value.trim()};
    const date=(value,label)=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)fail(label+' must be a valid YYYY-MM-DD date.');return value};
    const cost=(value,label)=>{if(value==null)return null;if(typeof value!=='number'||!Number.isFinite(value)||value<0)fail(label+' must be a non-negative number or null.');return value};
    const currencies=new Set(['SEK','JPY','HKD','EUR','USD','GBP','NOK','DKK']);
    const details=(item,label)=>{if(item.costCurrency!=null&&!currencies.has(item.costCurrency))fail(label+'.costCurrency is not supported.');if(item.costPerPerson!=null)cost(item.costPerPerson,label+'.costPerPerson');for(const key of ['time','endTime','openingTime','checkIn','checkOut','departureTime','arrivalTime','startTime'])if(item[key]!=null&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(item[key]))fail(label+'.'+key+' must be HH:MM.');if(item.paymentStatus!=null&&!['paid','unpaid','unknown'].includes(item.paymentStatus))fail(label+'.paymentStatus must be paid, unpaid or unknown.');if(item.costEstimated!=null&&typeof item.costEstimated!=='boolean')fail(label+'.costEstimated must be true or false.');};
    const coords=(value,label)=>{if(!value||!Number.isFinite(value.longitude)||!Number.isFinite(value.latitude)||value.longitude<122||value.longitude>146||value.latitude<24||value.latitude>46)fail(label+' needs longitude and latitude within Japan.');return value};
    const image=(value,label)=>{if(value==null)return null;text(value.src,label+'.src');if(value.panel!=null&&(!Number.isInteger(value.panel)||value.panel<0||value.panel>3))fail(label+'.panel must be 0–3.');return value};
    if(!data||typeof data!=='object'||Array.isArray(data))fail('The JSON file must contain a trip object.');
    if(data.version!==1)fail('version must be 1.');data.title=text(data.title,'title');
    if(!currencies.has(data.currency))fail('Choose currency SEK, JPY, HKD, EUR, USD, GBP, NOK or DKK.');
    if(data.travelers!=null&&(!Number.isInteger(data.travelers)||data.travelers<1))fail('travelers must be a positive whole number.');
    if(!Array.isArray(data.stops)||data.stops.length<1||data.stops.length>50)fail('stops must contain 1–50 stops.');
    if(data.party!=null) {
      if(!Array.isArray(data.party))fail('party must be a list.');
      for(const person of data.party) {
        if(!person || typeof person!=='object')fail('Each traveler in party needs a label.');
        text(person.label,'party.label');
        if(person.returnDate)date(person.returnDate,'party.returnDate');
      }
    }
    if(data.postcards!=null) {
      if(!Array.isArray(data.postcards))fail('postcards must be a list.');
      for(const card of data.postcards) {
        if(!card || typeof card!=='object')fail('Each postcard must be an object.');
        for(const key of ['stopId','kind','title','caption'])text(card[key],'postcard.'+key);
        date(card.date,'postcard.date');
        if(card.hongkongScenes!=null) {
          if(!Array.isArray(card.hongkongScenes))fail('hongkongScenes must be a list.');
          for(const moment of card.hongkongScenes)for(const key of ['scene','title','caption'])text(moment?.[key],'hongkongScenes.'+key);
        }
        if(card.departureDate && date(card.departureDate,'postcard.departureDate')>card.date)fail('Departure must be on or before arrival.');
      }
    }
    const ids=new Set();data.stops.forEach((s,i)=>{const label='Stop '+(i+1);if(!s||typeof s!=='object')fail(label+' must be an object.');if(s.label!=null&&typeof s.label!=='string')fail(label+'.label must be text.');s.id=s.id||'stop-'+(i+1);text(s.id,label+'.id');if(ids.has(s.id))fail('Stop ids must be unique.');ids.add(s.id);s.city=text(s.city,label+'.city');s.startDate=date(s.startDate,label+'.startDate');s.endDate=date(s.endDate,label+'.endDate');if(s.endDate<=s.startDate)fail(label+': endDate must follow startDate.');if(i&&s.startDate<data.stops[i-1].endDate)fail(label+': dates overlap or stops are out of order.');if(s.status==='pending'){if(i!==data.stops.length-1||i===0)fail('A pending stop must be the final stop after a known destination.');s.coordinates=null;}else s.coordinates=coords(s.coordinates||known[s.city],label+'.coordinates');if(!s.hotel)fail(label+'.hotel is required.');s.hotel.name=text(s.hotel.name,label+'.hotel.name');s.hotel.cost=cost(s.hotel.cost,label+'.hotel.cost');s.hotel.photo=image(s.hotel.photo,label+'.hotel.photo');s.sceneImage=image(s.sceneImage,label+'.sceneImage');
      for(const category of ['activities','restaurants']){s[category]=s[category]||[];if(!Array.isArray(s[category]))fail(label+'.'+category+' must be a list.');s[category].forEach((item,j)=>{item.name=text(item.name,label+'.'+category+'['+j+'].name');item.cost=cost(item.cost,item.name+'.cost');if(item.photo!=null)item.photo=image(item.photo,item.name+'.photo');if(item.date!=null){date(item.date,item.name+'.date');if(item.date<s.startDate||item.date>s.endDate)fail(item.name+': date must fall within the stop.');}if(item.time!=null&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time))fail(item.name+'.time must be HH:MM.');});}
      if(s.visitingFriends!=null && (!Array.isArray(s.visitingFriends) || !s.visitingFriends.every(n=>typeof n==='string' && n.trim())))fail(label+'.visitingFriends must contain names.');
      if(s.mapScenes!=null) {
        if(!Array.isArray(s.mapScenes))fail(label+'.mapScenes must be a list.');
        for(const moment of s.mapScenes) {
          if(!moment || typeof moment!=='object')fail('Each map scene must be an object.');
          text(moment.scene,'map scene');text(moment.title,'map scene title');date(moment.date,'map scene date');
          if(moment.date<s.startDate || moment.date>s.endDate)fail('Map scene dates must fall within the stop.');
        }
      }
      const excursionDates=new Set();
      for(const item of s.activities.filter(a=>a.excursion)) {
        const ex=item.excursion;
        if(!item.date || excursionDates.has(item.date) || s.status==='pending')fail('An excursion needs its own date at a confirmed stop.');
        excursionDates.add(item.date);
        text(ex.city,'excursion.city');coords(ex.coordinates,'excursion.coordinates');
        image(ex.sceneImage,'excursion.sceneImage');
        for(const leg of [ex.outbound,ex.inbound]) {
          if(!leg || (leg.mode!=null && !['bus','train','flight','ferry','car'].includes(leg.mode)))fail('An excursion needs outbound and inbound transport legs.');
        }
      }
      if(s.transportToNext){const mode=String(s.transportToNext.mode??'train').trim().toLowerCase();if(s.transportToNext.mode!=null&&!['train','rail','shinkansen','tåg','bus','buss','flight','ferry','car','stay'].includes(mode))fail(label+': transport mode must be train, bus, flight, ferry, car or stay.');if(mode==='stay' && s.city!==data.stops[i+1]?.city)fail(label+': a hotel change needs two stops in the same city.');s.transportToNext.mode=s.transportToNext.mode==null?null:['bus','buss'].includes(mode)?'bus':['flight','ferry','car','stay'].includes(mode)?mode:'train';s.transportToNext.cost=cost(s.transportToNext.cost,label+'.transportToNext.cost');if(s.transportToNext.waypoints!=null){if(!Array.isArray(s.transportToNext.waypoints))fail(label+'.transportToNext.waypoints must be a list.');s.transportToNext.waypoints.forEach(p=>coords(p,label+'.waypoints'));}}
      details(s.hotel,label+'.hotel');if(s.hotel.breakfast)details(s.hotel.breakfast,label+'.hotel.breakfast');for(const category of ['activities','restaurants'])s[category].forEach(item=>details(item,item.name));if(s.transportToNext)details(s.transportToNext,label+'.transportToNext');
    });
    // Refresh the earlier Tokyo and Yuzawa copy when loading a saved or imported trip.
    const tokyo=data.stops.find(s=>s.id==='tokyo-ningyocho');
    if(tokyo) {
      if(typeof tokyo.notes==='string')tokyo.notes=tokyo.notes.replace(/ Den ena är från [^.!?]+ och den andra från [^.!?]+\./,'');
      if(tokyo.highlight==='Vi träffar våra vänner Petter och Tam i Tokyo.')tokyo.highlight='Vi träffar Petter och Tam i Tokyo.';
      for(const item of tokyo.activities) {
        if(item.excursion?.highlight==='Fyra vänner på skidor i Yuzawa.')item.excursion.highlight='Vi åker skidor tillsammans i Yuzawa.';
      }
      for(const card of data.postcards || []) {
        if(card.stopId===tokyo.id && card.kind==='ski')card.caption=card.caption.replace(/(Petter och Tam), deras vänner från [^.!?]+(?=\.)/,'$1');
      }
    }
    return data;
  }
  // Scroll chapters can visit another town and return while the booking stays intact.
  function routeStops(trip) {
    return trip.stops.flatMap(stay=>{
      const excursions=stay.activities.filter(a=>a.excursion).sort((a,b)=>a.date.localeCompare(b.date));
      if(!excursions.length) return [stay];
      const chapters=[];
      let start=stay.startDate, returnHighlight;
      function atBase(end,leg,returning) {
        const inRange=item=>{
          const day=item.date || stay.startDate;
          return !item.excursion && day>=start && (leg ? day<end : day<=end);
        };
        return {...stay,stay,startDate:start,endDate:end,returning,onwardFrom:leg ? null : stay,
          highlight:returnHighlight || stay.highlight,
          mapScenes:stay.mapScenes?.filter(inRange),
          activities:stay.activities.filter(inRange),restaurants:stay.restaurants.filter(inRange),
          transportToNext:leg || stay.transportToNext};
      }
      for(const item of excursions) {
        const ex=item.excursion;
        chapters.push(atBase(item.date,ex.outbound,chapters.length>0));
        chapters.push({...ex,id:stay.id,stay,dayTrip:true,startDate:item.date,endDate:item.date,
          hotel:stay.hotel,activities:[item],restaurants:[],transportToNext:ex.inbound});
        start=item.date;
        returnHighlight=ex.returnHighlight;
      }
      chapters.push(atBase(stay.endDate,null,true));
      return chapters;
    });
  }
  function hotelChange(stop,next) {
    return next && !stop.dayTrip && !next.dayTrip && next.status!=='pending' && stop.city===next.city &&
      (!stop.transportToNext?.mode || stop.transportToNext.mode==='stay');
  }
  function project(point){const scale=1809.7330072989612,lat=point.latitude*Math.PI/180;return [-3834.86875461369+scale*point.longitude*Math.PI/180,1652.9128062929437-scale*Math.log(Math.tan((Math.PI/2+lat)/2))];}
  function safeURL(value,image=false) {
    if(typeof value!=='string'||!value.trim())return null;
    if(image && /^assets\/[a-zA-Z0-9_./-]+$/.test(value) && !value.includes('..'))return value;
    try {
      const url=new URL(value);
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
      const path=decodeURIComponent(url.pathname);
      if(/(?:^|\.)airbnb\./i.test(url.hostname) && /^\/(?:l|slink|trips|invite)(?:\/|$)/i.test(path))return null;
      if(/\/(?:my[-_]?trips?|my[-_]?bookings?|manage[-_]?(?:booking|reservation)|confirmation|invite|itinerary\/share)(?:\/|$)/i.test(path))return null;
      const privateParam=/token|signature|password|secret|passport|(?:share|membership|member|booking|reservation|confirmation)(?:id|ref|reference|code|number)|^(?:pin|pincode|pnr|accesskey|apikey|auth|sessionid|sid)$/i;
      const params=[...url.searchParams,...new URLSearchParams(url.hash.slice(1))];
      if(params.some(([key])=>privateParam.test(key.replace(/[^a-z0-9]/gi,''))))return null;
      return url.href;
    }catch{return null}
  }
  const api={parse,publicTrip,project,safeURL,routeStops,hotelChange};root.JapanItinerary=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
