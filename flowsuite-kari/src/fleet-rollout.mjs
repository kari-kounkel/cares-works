// Discovery prompts only. Existing operational module definitions remain unchanged.
export const TOPICS = [
 ['dispatch','Dispatch and handoffs','the-wall','Describe who coordinates daily work and how changes reach drivers.'],
 ['check-in','Daily driver check-in','the-wall','How is a driver arrival, absence or missing check-in handled today?'],
 ['departures','Chronological departures','the-wall','How are departures ordered, recorded and updated?'],
 ['special-trips','Special trips','the-wall','How are special trips requested, assigned and communicated?'],
 ['attendance','Attendance and exceptions','the-wall','Where is attendance recorded and who resolves exceptions?'],
 ['payroll','Payroll preparation','the-wall','How does completed work become approved payroll information?'],
 ['billing','Route billing','the-wall','What evidence, rates and approvals produce a route bill?'],
 ['future-payments','Future-payment tracking','bidboard','What future payments need visibility? Describe payer/payee, dates and current records; coverage is not yet established.'],
 ['hiring','Driver hiring','driverdeck','Describe recruitment, hiring handoffs and existing forms.'],
 ['qualifications','Driver qualifications','driverdeck','How are driver qualification records reviewed and kept current?'],
 ['compliance','Qualifications and compliance deadlines','compliancecore','Describe deadline ownership, exceptions and current compliance records.'],
 ['driver-training','Initial driver training','driverdev','How is initial training planned, completed and recorded?'],
 ['continuing-ed','Driver continuing education','driverdev','How are recurring education needs, completion and renewals tracked?'],
 ['student-training','Student training','riderrules','Describe student safety instruction, drills and completion records.'],
 ['student-discipline','Student discipline','behaviorboard','Describe reports, review, decisions and communication; no individual student records.'],
 ['student-assignment','Student registration and assignments','riderroster','How do registration and assignment changes reach the people who need them?'],
 ['family-communication','Family communication','parentline','Describe routine notices, exceptions and response handling.'],
 ['stop-evaluation','Stop evaluation','stopwatch','How are stops evaluated, concerns recorded and changes reviewed?'],
 ['routing','Routing and route review','routeschool','Which routing tools are used and how are proposed changes reviewed?'],
 ['route-changes','Route change handoffs','riderroster','How does a route or address change reach dispatch, drivers and families?'],
 ['inspections','Daily vehicle inspections','pretrip','How are inspections and defects recorded and handed off?'],
 ['maintenance','Vehicle maintenance','pretrip','Describe preventive maintenance, repairs and out-of-service communication.'],
 ['vehicle-costs','Vehicle records and costs','fleetledger','Where are vehicle, mileage, fuel and cost records kept?'],
 ['incidents','Vehicle incidents','incidentlog','Describe incident reporting, review and insurance handoffs; use process examples only.'],
 ['renewals','Business and vehicle renewals','compliancecore','Who owns renewals and how are missing items escalated?'],
 ['contracts','Contracts and bids','bidboard','Describe contract terms, comparisons and the records needed for decisions.'],
 ['information-movement','Cross-system information movement','the-wall','Identify one piece of information that moves between systems and explain its path.'],
 ['duplicate-entry','Duplicate entry','fleetledger','Where is the same information entered more than once and why?'],
 ['change-effects','What happens when information changes','routeschool','Describe a change and which people, records or systems must respond.'],
 ['missing-information','Information staff wish they had','the-wall','What information would make daily work easier, and who could help identify its source?']
].map(([id,title,module,prompt],i)=>({id,title,module,prompt,day:i+1}));
export const RELATIONSHIPS=[
 ['origin','Where does this information originate?'],['editors','Who enters or changes it?'],['departments','Which departments use it?'],['systems','Which other systems contain it?'],['duplicates','Where does duplicate entry occur?'],['changes','What happens when this information changes?'],['wish','What information do you wish you had?']
];
export const topicAnswer=t=>'fleet-topic-'+t.id;
export const topicStatus=t=>'fleet-topic-status-'+t.id;
export const relationshipId=(module,key)=>'fleet-relationship-'+module+'-'+key;
export const subjectQuestions=t=>[topicAnswer(t),topicStatus(t),...RELATIONSHIPS.map(([key])=>relationshipId(t.module,key))];
export function prepareFleetRollout(original,startDate='2026-11-03'){
 const doc=structuredClone(original);if(doc.template!=='fleet')throw Error('Fleet only');
 for(const section of doc.sections.filter(s=>s.id)){
 const extra=TOPICS.filter(t=>t.module===section.id).flatMap(t=>[{id:topicAnswer(t),label:'Day '+t.day+' · '+t.title+' — discovery response'},{id:topicStatus(t),label:'Day '+t.day+' · '+t.title+' — discovery completion'}]);
 extra.push(...RELATIONSHIPS.map(([key,label])=>({id:relationshipId(section.id,key),label:'Proposed relationship: '+label})));
 for(const q of extra)if(!section.questions.some(old=>old.id===q.id))section.questions.push(q);
 }
 doc.fleetRollout??={version:1,startDate,timeZone:'America/Chicago',manualDay:null,scheduleStatus:'Proposed',notice:'Daily highlights do not restrict assigned access.'};
 return doc;
}
export function dateInZone(now,zone){const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now)).map(p=>[p.type,p.value]));return `${p.year}-${p.month}-${p.day}`;}
export function rolloutDay(config,now=Date.now()){
 if(!config)return 1;
 if(Number.isInteger(config.manualDay)&&config.manualDay>=1&&config.manualDay<=30)return config.manualDay;
 return Math.max(0,Math.min(31,Math.floor((Date.parse(dateInZone(now,config.timeZone)+'T00:00:00Z')-Date.parse(config.startDate+'T00:00:00Z'))/86400000)+1));
}
export function topicDate(config,day){return new Date(Date.parse(config.startDate+'T00:00:00Z')+(day-1)*86400000).toISOString().slice(0,10);}
export const HEADACHES=[
 ['Driver qualifications and compliance',['driverdeck','compliancecore'],'Recovered coverage; ownership, deadlines and handoffs need discovery.'],
 ['Driver hiring and continuing education',['driverdeck','driverdev'],'Recovered coverage; existing hiring and education workflows need discovery.'],
 ['Student training and discipline',['riderrules','behaviorboard'],'Recovered coverage; process only, no individual student details.'],
 ['Stop evaluation',['stopwatch'],'Recovered coverage; evaluation and escalation process needs discovery.'],
 ['Daily driver check-in',['the-wall'],'Explicitly in recovered definition; exceptions need discovery.'],
 ['Chronological departures and special trips',['the-wall'],'Schedule/dispatch/trips are recovered; departure ordering details are not established.'],
 ['Attendance, payroll and route billing',['the-wall'],'Attendance and exports are recovered; rates, approval and correction handoffs remain unknown.'],
 ['Future-payment tracking',['bidboard','the-wall'],'Coverage gap: neither recovered definition explicitly establishes future-payment tracking. Clarify meaning and owner before scope.'],
 ['Vehicle maintenance and incidents',['pretrip','fleetledger','incidentlog'],'Recovered coverage; maintenance-to-incident handoffs need discovery.'],
 ['Cross-system information movement',['the-wall','routeschool','riderroster','parentline','fleetledger'],'Proposed relationship discovery across modules; no integration is confirmed.']
];
