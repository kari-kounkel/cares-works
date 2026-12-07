export const peopleFor=model=>[...(model.employees||[]).map(p=>({...p,...(model.barometer.peopleTeams||[]).find(g=>g.id===p.id),category:'Employees',legacy:true})),...(model.barometer.peopleTeams||[]).filter(g=>!model.employees.some(e=>e.id===g.id))];
export const PEOPLE_SETUP={
 Employees:{name:'Employee name',role:'Job title',contact:'Work email / phone',review:'Performance review',fields:[['manager','Reports to'],['employmentArrangement','Employment arrangement','select',['Full-time','Part-time','Temporary','Other']],['compensationArrangement','Compensation arrangement','select',['Hourly','Salary','Other']],['compensationAmount','Agreed rate / salary'],['compensationPeriod','Pay period / basis'],['capacity','Working pattern / availability'],['startDate','Start date','date'],['responsibilities','Role responsibilities','textarea']],readiness:[['onboarding','Onboarding and access'],['training','Training / competency'],['succession','Cross-training and handoff']]},
 'Contractor Teams':{name:'Contractor company / team',role:'Service / specialty',contact:'Team lead contact',review:'Delivery review',fields:[['teamLead','Team lead'],['scope','Contracted scope','textarea'],['compensationArrangement','Fee arrangement','select',['Fixed project fee','Time and materials','Retainer','Per deliverable','Other']],['compensationAmount','Agreed fee / rate'],['paymentTerms','Payment milestones / terms'],['contractStart','Contract start','date'],['contractEnd','Contract end / renewal','date'],['deliverables','Deliverables','textarea'],['acceptanceCriteria','Acceptance criteria','textarea'],['approvalOwner','Who accepts the work']],readiness:[['onboarding','Site / system access and onboarding'],['training','Required training / qualifications'],['succession','Continuity / replacement plan']]},
 'Upwork Teams':{name:'Freelancer / agency',role:'Skills / project focus',contact:'Primary contact',review:'Contract / milestone review',fields:[['platformUrl','Upwork profile or contract URL','url'],['compensationArrangement','Contract type','select',['Hourly','Fixed-price']],['compensationAmount','Hourly rate / contract budget'],['currency','Currency'],['weeklyLimit','Weekly hours / spending limit'],['milestoneTerms','Milestones, budgets and acceptance','textarea'],['deliverables','Expected deliverables','textarea'],['approvalOwner','Milestone / timesheet approval owner'],['availability','Timezone / availability'],['contractEnd','End / review date','date']],readiness:[['onboarding','Project brief and access'],['training','Project knowledge / onboarding'],['succession','File ownership and handoff checklist']]}
};
export function savePerson(model,person){
 if(!person.name?.trim())throw Error('Enter a name.');
 const p={...person,name:person.name.trim()},groups=model.barometer.peopleTeams||[];
 return {...model,employees:model.employees.map(e=>e.id===p.id?{...e,name:p.name,role:p.role,training:p.training}:e),barometer:{...model.barometer,peopleTeams:groups.some(g=>g.id===p.id)?groups.map(g=>g.id===p.id?p:g):[...groups,p]}};
}
export function addPeopleReview(model,person,review){
 if(!review.date||!review.reviewer?.trim()||!review.summary?.trim())throw Error('Add the review date, reviewer and findings.');
 if(review.nextDate&&review.nextDate<=review.date)throw Error('The next review must follow this review.');
 if(!['On track','Needs support','Needs action'].includes(review.outcome))throw Error('Choose a review outcome.');
 const record={...review,id:crypto.randomUUID(),recordedAt:new Date().toISOString()};
 return savePerson(model,{...person,reviews:[...(person.reviews||[]),record],reviewDate:review.nextDate||''});
}
export function addPeopleAction(model,person,action){
 if(!action.name?.trim()||!action.due||!action.milestone?.trim()||!model.objectives.some(o=>o.id===action.objectiveId))throw Error('Add an action, linked goal, due date and definition of done.');
 return {...model,projects:[...model.projects,{...action,id:crypto.randomUUID(),name:action.name.trim(),personId:person.id,owner:person.name,status:'Not started',evidence:''}]};
}
export function peopleReviewStatus(person,today=new Date().toLocaleDateString('en-CA')){
 if(person.reviewDate)return (person.reviewDate<today?'Review overdue · ':person.reviewDate===today?'Review today · ':'Next review · ')+person.reviewDate;
 return person.reviews?.length?'Reviewed '+person.reviews.at(-1).date:'No review scheduled';
}
