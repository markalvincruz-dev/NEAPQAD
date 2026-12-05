function deps(t){return [...new Set((Array.isArray(t.dep)?t.dep:String(t.dep||'').split(',')).map(x=>x.trim()).filter(Boolean))]}
function upgradeV3(input){
 const d=structuredClone(input),previous=d.version; if(![1,2,3].includes(previous)||!Array.isArray(d.tasks))throw Error('Unsupported backup');
 if(previous<3){for(const next of SEED.tasks){let t=d.tasks.find(x=>x.id===next.id),old=LEGACY_SEED.tasks.find(x=>x.id===next.id);if(!t){d.tasks.push(structuredClone(next));continue}if(previous===1){for(const [k,v] of Object.entries(next)){if(k==='dep'){t.dep=[...new Set([...deps(t),...deps(next)])].join(',');continue}if(t[k]===undefined||JSON.stringify(t[k])===JSON.stringify(old?.[k]))t[k]=structuredClone(v)}}}}
 for(const k of ['trainingMatrices','readinessChecks','materials','speakers','lms','supplies','meetings','batches','log'])if(!Array.isArray(d[k]))d[k]=structuredClone(SEED[k]||[]);
 d.tasks.forEach(t=>{t.dep=deps(t).join(',');t.support=Array.isArray(t.support)?t.support:[];t.parent=t.parent||''});d.version=3;return d;
}
function children(t,tasks){return t.id?tasks.filter(x=>x.parent===t.id):[]}
function taskStatus(t,tasks,seen=new Set()){if(seen.has(t.id))return 'Blocked';seen=new Set([...seen,t.id]);let c=children(t,tasks);if(!c.length)return t.status;let states=c.map(x=>taskStatus(x,tasks,seen));return states.every(x=>x==='Done')?(deps(t).every(id=>{let p=tasks.find(x=>x.id===id);return p&&taskStatus(p,tasks,seen)==='Done'})?'Done':'Blocked'):states.includes('Blocked')?'Blocked':states.every(x=>x==='Not started')?'Not started':'In progress'}
function graphError(tasks){const map=new Map(tasks.map(t=>[t.id,t]));if(map.size!==tasks.length)return 'Duplicate task IDs';const active=new Set(),done=new Set();function visit(id){if(active.has(id))return 'Circular dependency or parent hierarchy at '+id;if(done.has(id))return '';active.add(id);const t=map.get(id);for(const next of [...deps(t),...children(t,tasks).map(x=>x.id)]){if(!map.has(next))return 'Missing prerequisite '+next;const err=visit(next);if(err)return err}active.delete(id);done.add(id);return ''}for(const t of tasks){if(t.parent&&!map.has(t.parent))return 'Missing parent '+t.parent;const e=visit(t.id);if(e)return e}return ''}
function scheduleIssues(t,tasks){const range=x=>{let c=children(x,tasks);return {...x,start:x.start||c.map(v=>v.start).filter(Boolean).sort()[0]||'',end:x.end||c.map(v=>v.end).filter(Boolean).sort().at(-1)||''}};t=range(t);return deps(t).flatMap(id=>{let p=tasks.find(x=>x.id===id);if(!p)return ['Missing prerequisite '+id];p=range(p);if(!p.end||!t.start)return [id+': dates incomplete'];return p.end>t.start?[id+' finishes '+p.end+' after this task starts '+t.start]:p.end===t.start?[id+': same-day handover needs sequencing']:[]})}

// Consolidate known duplicates once, retaining every original record in the backup.
const MERGES={'P-b':['T03'],'P-c':['T04','T05'],'P-e':['T17'],'P-g':['T11'],'P-h':['T13','T14'],'P-i':['T06'],'P-k':['T10'],'P-l':['T09']};
function upgrade(input){
 if(input.version===4)return structuredClone(input);
 const d=upgradeV3(input), original=structuredClone(d.tasks),aliases={},removed=new Set();
 const changed=(t,k)=>{const baseline=SEED.tasks.find(x=>x.id===t.id);return baseline&&JSON.stringify(t[k])!==JSON.stringify(baseline[k])};
 for(const [id,links] of Object.entries(MERGES)){
  const p=d.tasks.find(t=>t.id===id);if(!p)continue;
  const linked=links.map(x=>d.tasks.find(t=>t.id===x)).filter(t=>t&&(!t.parent||t.parent===id));if(!linked.length)continue;
  const originals=[structuredClone(p),...structuredClone(linked)];
  for(const t of linked){aliases[t.id]=id;removed.add(t.id)}
  p.mergedHistory=originals;p.steps=p.steps||[];
  // An explicit primary edit wins; otherwise retain a later edit in a linked record.
  for(const key of ['owner','start','end','agency','basis']){
   const edited=linked.find(t=>changed(t,key)&&t[key]);
   if(!(changed(p,key)&&p[key])&&edited)p[key]=edited[key];
   else if(!p[key]){const values=linked.map(t=>t[key]).filter(Boolean);p[key]=key==='start'?values.sort()[0]||'':key==='end'?values.sort().at(-1)||'':values[0]||''}
  }
  if(!changed(p,'status')){let states=linked.map(t=>t.status);p.status=states.every(s=>s==='Done')?'Done':states.includes('Blocked')?'Blocked':states.includes('In progress')||states.includes('Done')?'In progress':'Not started'}
  p.support=[...new Set([...p.support,...linked.flatMap(t=>[t.owner,...t.support])].filter(x=>x&&x!==p.owner))];
  p.notes=[...new Set(originals.map(t=>t.notes).filter(Boolean))].join('\n\n');
  p.dep=[...new Set(originals.flatMap(deps))].join(',');p.parent='';
  if(id==='P-c')p.steps=linked.map(t=>({...structuredClone(t),title:t.id==='T04'?'Cross-check session guides, slides, worksheets and assessments':'Resolve revisions and record authorization to release',parent:undefined}));
  if(id==='P-h'){const schedule=linked.find(t=>t.id==='T13');if(schedule)p.steps=[{...structuredClone(schedule),title:'Agree on the meeting schedule and send invitations',parent:undefined}];}
 }
 d.tasks=d.tasks.filter(t=>!removed.has(t.id));
 for(const t of d.tasks){t.dep=[...new Set(deps(t).map(id=>aliases[id]||id))].filter(id=>id!==t.id).join(',');t.parent=aliases[t.parent]||t.parent||'';t.depTiming=t.depTiming||(['P-e','P-h','P-l','P-m'].includes(t.id)?'finish':'start');t.steps=t.steps||[];}
 d.readinessChecks.forEach(g=>g.ids=[...new Set(g.ids.map(id=>aliases[id]||id))]);
 d.consolidationArchive={at:new Date().toISOString(),tasks:original};d.version=4;
 d.log.unshift({at:new Date().toISOString(),text:'Consolidated overlapping activities; retained original records and saved edits in activity history.'});return d;
}
function readableDate(s){return s?new Date(s+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'Date not set'}
function taskName(id,tasks){return tasks.find(t=>t.id===id)?.title||'Missing activity'}
function graphError(tasks){
 const map=new Map(tasks.map(t=>[t.id,t]));if(map.size!==tasks.length)return 'Two activities have the same internal identifier. Restore a valid backup.';
 const active=new Set(),done=new Set();function visit(id){if(active.has(id))return 'Circular prerequisite involving “'+map.get(id).title+'”.';if(done.has(id))return '';active.add(id);const t=map.get(id);for(const next of [...deps(t),...children(t,tasks).map(x=>x.id)]){if(!map.has(next))return 'A prerequisite of “'+t.title+'” no longer exists.';const err=visit(next);if(err)return err}active.delete(id);done.add(id);return ''}
 for(const t of tasks){if(t.parent&&!map.has(t.parent))return 'The parent of “'+t.title+'” no longer exists.';const err=visit(t.id);if(err)return err}return '';
}
function scheduleIssues(t,tasks){const target=t.depTiming==='finish'?t.end:t.start,phase=t.depTiming==='finish'?'deadline':'start';return deps(t).flatMap(id=>{let p=tasks.find(x=>x.id===id);if(!p)return ['A linked prerequisite is missing.'];if(!p.end||!target)return ['Set dates to verify sequencing with “'+p.title+'”.'];if(p.end>target)return ['“'+p.title+'” is due '+readableDate(p.end)+', after this activity’s '+phase+' on '+readableDate(target)+'.'];return p.end===target?['Same-day handover: “'+p.title+'” and this activity’s '+phase+' fall on '+readableDate(target)+'. Confirm their order.']:[]})}
function dateAdd(s,n){let d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function dayDiff(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)}
// Pack each week's multi-day events into non-overlapping lanes.
function weekLayout(events,start){const end=dateAdd(start,6),segments=events.filter(e=>e.start<=end&&e.end>=start).map(e=>({...e,left:Math.max(0,dayDiff(start,e.start)),right:Math.min(6,dayDiff(start,e.end)),continuesBefore:e.start<start,continuesAfter:e.end>end})).sort((a,b)=>a.left-b.left||b.right-a.right||a.title.localeCompare(b.title));const lanes=[];for(const e of segments){let lane=lanes.findIndex(last=>last<e.left);if(lane<0)lane=lanes.length;lanes[lane]=e.right;e.lane=lane}return {segments,lanes:lanes.length}}
