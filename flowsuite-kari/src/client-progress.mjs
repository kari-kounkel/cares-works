// Explicit presentation allowlist. Internal task text, notes and evidence never fall through.
export function clientProgress(workspace) {
  const draft=workspace.clientReviewDraft || {};
  const tasks=new Map((workspace.tasks || []).map(task=>[task.id,task]));
  return {
    title:typeof draft.title==='string'?draft.title:'Our next steps',
    introduction:typeof draft.introduction==='string'?draft.introduction:'',
    tasks:(draft.items || []).filter(item=>item.included!==false&&tasks.has(item.taskId)&&typeof item.title==='string'&&item.title.trim()).map(item=>{
      const task=tasks.get(item.taskId);
      return {id:task.id,title:item.title,owner:task.owner || 'To confirm',due:task.due || '',status:task.status || 'Not started',suggested:task.dueBasis==='suggested-planning-target'};
    })
  };
}
