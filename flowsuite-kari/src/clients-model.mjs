// Existing record references only. Client names and consulting summaries come from authenticated data.
export const clients=[
{id:'american-drapery',project:'american-drapery'},
{id:'sams-place',discovery:'45b96db0-3d22-42c2-b5e6-5662a32dbc01'},
{id:'ravmotors',discovery:'d96ec680-4da3-4073-a234-3ff93ff3d396'},
{id:'bambooty',project:'bambooty'},
{id:'hoglund',discovery:'2e65a311-ff68-4812-9262-caf845597e8e'},
{id:'marco',project:'marco'},
{id:'frank',project:'frank'},
{id:'dac',project:'dac'},
{id:'prographics',project:'prographics'},
{id:'colleen',project:'colleen'}
];
export const bambootyMeeting={id:'client-meeting-template',title:'Client meeting',date:'',time:'',participants:'',agenda:'',notes:'',decisions:'',andreaActions:'',kariActions:'',questions:'',nextMeeting:'',followupDraft:''};
export function workspaceFor(client,source){return {version:1,waitingOn:'Not yet recorded',owed:'Scope needs confirmation',nextAction:'Confirm the next action',website:'',decisions:'',notes:'',tasks:[],meetings:client.id==='bambooty'?[structuredClone(bambootyMeeting)]:[],...source?.clientWorkspace};}
export const discoveryUrl=id=>'/?discovery='+encodeURIComponent(id)+'#Field%20Discovery';
export function sourceFor(client,records,discoveries){return client.project?records.find(r=>r.kind==='project'&&r.id===client.project):discoveries.find(r=>r.id===client.discovery);}
export function sourceBody(client,row){return client.project?row?.body:row?.doc;}
