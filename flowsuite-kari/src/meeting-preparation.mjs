export function agreedMeetingTasks(existing,preparation,eventId){
 const tasks=[...existing];
 for(const action of preparation.actions||[]){
  if(!action.agreed||!action.text?.trim())continue;
  const id='prep-'+action.id,index=tasks.findIndex(t=>t.id===id),prior=index<0?{}:tasks[index];
  const next={...prior,id,text:action.text.trim(),owner:action.owner||'',due:action.due||'',relatedProject:action.project||'',done:prior.done||false,sourceMeeting:eventId,evidence:'Agreed in SCORE mentoring; recorded by Kari'};
  if(index<0)tasks.push(next);else tasks[index]=next;
 }
 return tasks;
}
export const liteThousandCustomerModel=()=>({customers:1000,monthlyPrice:59,annualSubscriptions:1000*59*12,initialCustomization:1000*399,combined:1000*59*12+1000*399});
