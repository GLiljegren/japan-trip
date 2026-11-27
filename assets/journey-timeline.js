// Durations are viewport heights of scroll. Only a ride advances along a map path.
(() => {
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  function build(stops,transfers,memories) {
    const phases=[],visits=[],dateLinks=[];
    const meetingDuration=3;
    let length=0, skiBus=null;
    function add(type,duration,props) {
      const phase={...props,type,start:length,end:length+duration};
      phases.push(phase);length=phase.end;return phase;
    }
    const center=p=>(p.start+p.end)/2;
    function link(date,title,p) {dateLinks.push({date,title,at:center(p)});}
    function sendoff(base,airport,title) {
      const phase=add('visit',meetingDuration,{...base,meeting:true,sendoff:airport,
        moment:{scene:airport+'-goodbye',title}});
      link(phase.date,title,phase);
      return phase;
    }
    function travel(props,duration=1.05,{board=true,exit=true}={}) {
      if(board) {
        const boarding=add('board',1.65,props);
        if(props.skiOutbound && props.kind==='bus') skiBus=boarding.start+.55;
      }
      if(props.farewell) {
        const lift=add('split-liftoff',1.85,{...props,title:'Vi vinkar mellan planen på Narita'});
        link(props.date,lift.title,lift);
      }
      const ride=add('ride',duration,props);
      if(exit) add('exit',1.2,props);
      link(props.date,props.title,ride);
    }
    const hasSki=stop=>stop.dayTrip && memories.some(m=>m.kind==='ski' && m.date===stop.startDate && m.stopId===stop.id);
    stops.forEach((stop,i)=>{
      const moments=(stop.mapScenes||[]).filter(m=>JapanTravelScenes.has(m.scene));
      const base={index:i,date:stop.startDate,place:stop.city};
      if(i===0 && moments.some(m=>m.scene==='narita')) {
        const arrival={...base,kind:'flight',title:moments.find(m=>m.scene==='narita').title,gateway:'arrival'};
        const card=memories.find(m=>m.kind==='arrival' && m.stopId===stop.id);
        if(card?.origin==='Sverige') {
          const gate={...base,kind:'flight',place:'Hongkong',gateway:'hongkong',
            departureDate:card.departureDate,arrivalDate:card.date,
            date:card.departureDate || base.date,joining:Array.isArray(card.joiningInHongkong)?card.joiningInHongkong:[]};
          const outward=add('approach',2.8,{...gate,firstFlight:true,awaiting:gate.joining,title:'Från Sverige till Hongkong'});
          link(gate.date,outward.title,outward);
          add('exit',1.2,{...gate,firstFlight:true,awaiting:gate.joining});
          const localVisits=(card.hongkongScenes || []).filter(m=>JapanHongkongScenes.keys.includes(m.scene));
          const reunion=localVisits.find(m=>m.scene==='hongkong-family');
          const welcome=reunion ? {scene:'hongkong',title:'Framme i Hongkong'} :
            {scene:'hongkong',title:'Vi möts i Hongkong'};
          let awaiting=gate.joining;
          for(const moment of [welcome,...localVisits]) {
            const meeting=moment===(reunion || welcome);
            if(meeting)awaiting=null;
            const visit=add('visit',meeting?meetingDuration:2.25,{...gate,kind:null,meeting,awaiting,moment});
            if(card.departureDate && card.departureDate<card.date) {
              dateLinks.push({date:card.departureDate,until:card.date,title:moment.title,at:center(visit)});
            } else link(base.date,moment.title,visit);
          }
          add('board',1.65,{...gate,date:card.date,title:'Ombord mot Tokyo'});
          arrival.fromMeeting=true;
        }
        const flight=add('approach',2.6,arrival);
        link(arrival.date,arrival.title,flight);
        add('exit',1.2,arrival);
      }
      // The flight itself already tells the airport story at either end.
      const activities=moments.filter(m=>!(i===0 && m.scene==='narita') && !(i===stops.length-1 && m.scene==='haneda'));
      const ski=hasSki(stop);
      if(activities.length) {
        activities.forEach((moment,j)=>{
          const meeting=moment.scene==='friends';
          const duration=meeting?meetingDuration:moment.scene==='newyear'?2.8:1.65;
          const step=add('visit',duration,{...base,date:moment.date,moment,meeting});
          if(!j) visits[i]=center(step);
          link(moment.date,moment.title,step);
        });
      } else {
        const step=add(ski?'ski':'visit',ski?1.85:.58,base);
        visits[i]=center(step);
        if(ski) link(stop.startDate,stop.activities[0].name,step);
      }
      const next=stops[i+1];
      if(!next) {
        if(moments.some(m=>m.scene==='haneda')) {
          const flight={...base,date:stop.endDate,kind:'flight',place:'Haneda',gateway:'departure',title:moments.find(m=>m.scene==='haneda').title};
          const friends=(stop.stay || stop).visitingFriends;
          if(friends?.length) {
            const names=friends.join(' och ');
            flight.groundParty=sendoff({...base,date:flight.date},'haneda','Hej då, '+names+'!');
            flight.atGate=true;
          }
          add('board',1.65,flight);
          if(flight.groundParty) {
            const lift=add('liftoff',1.85,{...flight,title:'Vi vinkar från planet på Haneda'});
            link(flight.date,lift.title,lift);
          }
          const home=add('takeoff',4.2,flight);
          link(flight.date,flight.title,home);
        }
        return;
      }
      if(next.status==='pending') return;
      const leg=stop.transportToNext,mode=leg?.mode || 'train';
      if(JapanItinerary.hotelChange(stop,next)) {
        const change=add('stay',.8,{...base,segment:i,from:0,to:1,date:stop.endDate,title:'Hotellbyte i '+stop.city});
        link(change.date,change.title,change);
        return;
      }
      const names={bus:'Buss',flight:'Flyg',train:'Tåg',ferry:'Färja',car:'Bil'};
      const common={index:i,segment:i,date:leg?.date || stop.endDate,from:0,to:1,place:stop.city,destination:next.city,
        kind:mode==='car'?'none':mode,title:(names[mode] || 'Tåg')+' från '+stop.city+' till '+next.city,
        skiOutbound:hasSki(next),skiReturn:ski};
      if(mode==='flight' && stop.city==='Tokyo' && next.city==='Osaka') {
        const farewell=memories.find(m=>m.kind==='farewell' && m.date===common.date && m.stopId===next.id);
        if(farewell) {
          sendoff({...base,date:common.date},'narita',"Hej då, Rebecca's Mamma!");
          travel({...common,farewell,atGate:true,title:farewell.title},3.4);
          return;
        }
      }
      if(mode==='car'){add('ride',1,common);return;}
      if(mode==='train' && transfers.has(i)) {
        const via=transfers.get(i);
        travel({...common,to:via,destination:leg.via,title:'Marine Liner till '+leg.via},.72,{exit:false});
        add('transfer',.42,{...common,from:via,to:via,title:'Tågbyte i '+leg.via});
        travel({...common,from:via,kind:'shinkansen',place:leg.via,title:'Shinkansen till '+next.city},1.15,{board:false});
      } else travel(common);
    });
    function sample(progress) {
      const at=clamp(progress)*length;
      let n=phases.findIndex(p=>at<p.end);
      if(n<0) n=phases.length-1;
      const p=phases[n],previous=phases[n-1],next=phases[n+1];
      const t=clamp((at-p.start)/(p.end-p.start)),isLeg=p.segment!=null;
      const route=isLeg ? (p.type==='exit'?p.to:(p.type==='ride' || p.type==='stay')?p.from+(p.to-p.from)*ease(t):p.from) : 0;
      const index=isLeg && route>=.5 ? p.index+1 : p.index;
      // Hold the neighbouring pose through a dissolve, independent of scroll direction.
      const layers=[];
      function layer(phase,pose,alpha,walking=false) {
        if((walking || alpha>0) && (phase?.type==='visit' || phase?.type==='ski')) layers.push({phase,pose,alpha});
      }
      if(p.groundParty && (p.type==='liftoff' || (p.type==='takeoff' && t<.22))) {
        layer(p.groundParty,1,0,true);
      } else if(p.type==='stay') {
        const blend=ease(t);
        layer(previous,1,1-blend);layer(next,0,blend);
      } else if(p.type==='exit') {
        layer(next,0,ease(t/.43),true);
      } else if(p.type==='board') {
        layer(previous,1,1-ease((t-.57)/.43),true);
      } else if(p.type==='visit' || p.type==='ski') {
        // Crossfade adjacent activities over the same distance either side of their boundary.
        const width=.36;
        if(previous?.moment && at-p.start<width) {
          const mix=p.meeting && previous.awaiting ? ease((at-p.start)/width) : ease(.5+(at-p.start)/(2*width));
          layer(previous,1,1-mix);layer(p,t,mix);
        } else if(next?.moment && !(p.awaiting && next.meeting) && p.end-at<width) {
          const mix=ease(.5-(p.end-at)/(2*width));
          layer(p,t,1-mix);layer(next,0,mix);
        } else layer(p,t,1);
      }
      return {p,t,route,index,layers};
    }
    const homeFlight=phases.find(p=>p.type==='takeoff');
    const homePosition=homeFlight ? (homeFlight.start+.26*(homeFlight.end-homeFlight.start))/length : null;
    const goodbye=phases.find(p=>p.type==='split-liftoff');
    const farewellPosition=goodbye ? center(goodbye)/length : null;
    function scenePosition(scene) {
      const phase=phases.find(p=>p.moment?.scene===scene);
      return phase?center(phase)/length:null;
    }
    const lift=phases.find(p=>p.type==='liftoff');
    const liftPosition=lift?center(lift)/length:null;
    return {length,sample,scenePosition,liftPosition,homePosition,farewellPosition,stopPosition:i=>visits[i]/length,skiPosition:skiBus==null?null:skiBus/length,
      onDate:date=>dateLinks.filter(l=>l.date===date || (date>l.date && date<l.until)).map(l=>({title:l.title,position:l.at/length}))};
  }
  // Both the walkers and the lens sample the same staggered steps. Boarding ends
  // before the last fifth of the phase, leaving time to see the occupied cabin.
  function outsideDoor(phase,t,rank) {
    const boarding=phase.type==='board';
    const clock=boarding?t/.74:(t-.10)/.90;
    const order=boarding?rank:1-rank;
    const step=clamp((clock-.045-.22*order)/.68);
    return boarding?1-step:step;
  }
  function followGroup(phase,t) {
    if(phase.type==='board' || phase.type==='exit') {
      const outside=(ease(outsideDoor(phase,t,0))+2*ease(outsideDoor(phase,t,.5))+ease(outsideDoor(phase,t,1)))/4;
      return phase.groundParty ? .35+.65*outside : outside;
    }
    if(phase.groundParty) return .35*closeUp(phase,t);
    return closeUp(phase,t);
  }
  function closeUp(phase,t) {
    if(phase.groundParty) {
      if(phase.type==='takeoff') return 1-ease(t/.22);
      return 1;
    }
    if(phase.type==='exit') return ease(t/.25);
    if(phase.type==='board') return 1-ease((t-.80)/.20);
    if(phase.type==='visit' || phase.type==='ski' || phase.type==='stay') return 1;
    // A car leg has no separate boarding or exit scene.
    if(phase.type==='ride' && phase.kind==='none') return 1-ease(Math.min(t,1-t)/.22);
    return 0;
  }
  window.JapanJourneyTimeline={build,ease,clamp,closeUp,followGroup,outsideDoor};
})();
