export const selectedEngagement=(doc,acceptance)=>doc.engagementOptions?.find(o=>o.id===acceptance?.engagementOptionId)||null;
export function engagementChoice(doc,id){
 const options=doc.engagementOptions||[];
 if(!options.length)return null;
 const option=options.find(o=>o.id===id);if(!option)throw Error('Choose the engagement you want to accept.');return option;
}
