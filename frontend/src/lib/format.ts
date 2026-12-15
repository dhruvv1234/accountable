export const money=(value:number|null|undefined)=>value==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
export const percent=(value:number|null|undefined)=>value==null?'—':`${Math.round(value*100)}%`;
export const localDate=(value:string|null|undefined)=>value?new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(`${value.slice(0,10)}T00:00:00Z`)):'—';
export const overdue=(value:string|null|undefined,today=new Date().toISOString().slice(0,10))=>Boolean(value&&value.slice(0,10)<today);
export const empty=(value:unknown)=>value===null||value===undefined||value===''?'—':String(value);
export const stages=['New','Qualified','Proposal','Negotiation','Won','Lost'];
export const probabilities:Record<string,number>={New:.1,Qualified:.25,Proposal:.5,Negotiation:.75,Won:1,Lost:0};
export function pipelineTotals(deals:any[]){const open=deals.filter(d=>!['Won','Lost'].includes(d.stage));return {value:open.reduce((s,d)=>s+d.value,0),expected:Math.round(open.reduce((s,d)=>s+d.value*d.probability,0)),stages:stages.slice(0,4).map(stage=>{const rows=open.filter(d=>d.stage===stage);return {stage,value:rows.reduce((s,d)=>s+d.value,0),expected:Math.round(rows.reduce((s,d)=>s+d.value*d.probability,0)),deals:rows.sort((a,b)=>a.position-b.position||a.id-b.id)}})}}
export const newestFirst=(items:any[])=>[...items].sort((a,b)=>String(b.occurred_at).localeCompare(String(a.occurred_at)));
export const filterContacts=(items:any[],status='')=>status?items.filter(item=>item.status===status):items;
export const searchRecords=(items:any[],query='')=>{const q=query.trim().toLocaleLowerCase();return q?items.filter(item=>Object.values(item).some(value=>String(value??'').toLocaleLowerCase().includes(q))):items};
export const sortRecords=(items:any[],key:string,direction:'asc'|'desc'='asc')=>[...items].sort((a,b)=>String(a[key]??'').localeCompare(String(b[key]??''),undefined,{numeric:true,sensitivity:'base'})*(direction==='asc'?1:-1));
