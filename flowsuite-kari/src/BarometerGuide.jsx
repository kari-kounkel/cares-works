import React,{useState} from 'react';
const steps=[
 ['direction','Start with the destination','What would a successful business look like in three to five years? Choose an objective, its measurable target and an accountable owner.'],
 ['position','Ground the plan in the numbers','Review the reporting period, profit, cash and ratios. Missing information stays unknown. Demo figures are fictional; they are not your company’s results.'],
 ['opportunities','Find a practical opportunity','Look for a measurable improvement that supports the objective. An opportunity is a hypothesis to investigate, not a promised result.'],
 ['decisions','Test before committing','Open a saved scenario or model assumptions. Compare the possible benefit with costs and capacity. Recording a scenario does not approve spending.'],
 ['execution','Give the decision an owner','A recorded decision can become a linked initiative: responsible person, milestone, due date and evidence. Existing initiatives can open their supporting decision.'],
 ['review','Keep the strategy alive','Record what changed, what was decided and the next review. Saved reviews retain that moment’s targets and results. Save the workspace to keep your changes.']
];
export default function BarometerGuide({onNavigate,initiallyOpen=false}){
 const [open,setOpen]=useState(initiallyOpen),[step,setStep]=useState(0);
 const go=i=>{setStep(i);onNavigate(steps[i][0]);};
 return <aside className="sb-guide" aria-label="Strategic Barometer guide">
  <button className="sb-guide-launch" aria-expanded={open} aria-controls="barometer-guide-content" onClick={()=>setOpen(!open)}>
   <svg className="sb-paperclip" viewBox="0 0 70 86" aria-hidden="true"><path d="M46 64V24C46 5 16 5 16 24v38c0 27 40 27 40 0V27" fill="none" stroke="#76d3ed" strokeWidth="10" strokeLinecap="round"/><path d="M46 64V24C46 5 16 5 16 24v38c0 27 40 27 40 0V27" fill="none" stroke="#326c9c" strokeWidth="3" strokeLinecap="round"/><ellipse cx="25" cy="31" rx="7" ry="9" fill="white"/><ellipse cx="42" cy="31" rx="7" ry="9" fill="white"/><circle cx="27" cy="33" r="3" fill="#16334a"/><circle cx="40" cy="33" r="3" fill="#16334a"/><path d="M28 47q7 8 14 0" fill="none" stroke="#16334a" strokeWidth="2.5" strokeLinecap="round"/></svg>
   <span>{open?'Your friendly guide':'Show me around'}<small>Strategic Barometer tour</small></span>
  </button>
  {open&&<div id="barometer-guide-content" className="sb-guide-content"><div className="sb-guide-title"><strong>{step+1} of {steps.length} · {steps[step][1]}</strong><button aria-label="Close Barometer guide" onClick={()=>setOpen(false)}>×</button></div><p>{steps[step][2]}</p><div className="row"><button onClick={()=>go(step)}>Show this workspace</button><button disabled={step===0} onClick={()=>go(step-1)}>Back</button>{step<steps.length-1?<button onClick={()=>go(step+1)}>Next step</button>:<button onClick={()=>{setOpen(false);setStep(0)}}>Finish tour</button>}</div><small>This guide navigates only. It does not edit, save, send or approve anything.</small></div>}
 </aside>;
}
