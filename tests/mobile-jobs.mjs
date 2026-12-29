import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {localDay,addDays,jobInvoice,jobStage,jobRows,assertJobAction,jobPayload,calendarLink,parseCalendarICS,calendarJobId,invoiceKind,laborKind} from '../mobile-jobs.js';
const day='2026-12-29',client={id:'client',name:'Cliente prueba',address:'Dirección',phone:'7870000000'};
const job={id:'one',clientId:client.id,clientName:client.name,title:'Mantenimiento preventivo',date:day,status:'Pendiente'};
test('Puerto Rico date and calendar day rollover',()=>{assert.equal(localDay(new Date('2026-12-30T02:00:00Z')),day);assert.equal(addDays('2026-12-31',1),'2027-01-01');});
test('jobs are classified from source records without altering them',()=>{
const rows=[job,{...job,id:'two',date:'2026-12-30'},{...job,id:'three',date:'2026-12-28'},{...job,id:'four',status:'En proceso'}, {...job,id:'five',status:'Completado'}, {...job,id:'six',status:'Cancelado'}];
const inv=[{id:'invoice',serviceId:'one'}];
assert.equal(jobStage(job,inv),'billed');assert.equal(jobInvoice(job,inv).id,'invoice');assert.deepEqual(jobRows(rows,inv,'today',day).map(j=>j.id),['four']);assert.equal(jobRows(rows,inv,'upcoming',day).length,1);assert.equal(jobRows(rows,inv,'overdue',day).length,1);assert.equal(jobRows(rows,inv,'done',day).length,3);assert.equal(jobRows(rows,inv,'all',day,'787000',[client]).length,3);
});
test('workflow rejects duplicate invoicing and invalid transitions',()=>{
assert.doesNotThrow(()=>assertJobAction(job,'start'));assert.doesNotThrow(()=>assertJobAction(job,'complete'));assert.throws(()=>assertJobAction(job,'invoice'));assert.doesNotThrow(()=>assertJobAction({...job,status:'Completado'},'invoice'));assert.throws(()=>assertJobAction({...job,status:'Completado'},'invoice',[{serviceId:job.id}]));assert.throws(()=>assertJobAction({...job,status:'Facturado'},'edit'));assert.throws(()=>assertJobAction({...job,status:'Cancelado'},'start'));
});
test('work order validates client, date, time and amount, preserves labor category',()=>{
const p=jobPayload({title:job.title,serviceType:'Mantenimiento',date:day,time:'09:30',amount:'75'},client);assert.equal(p.items[0].laborCategory,'maintenance');assert.equal(p.amount,75);assert.equal(p.workAddress,client.address);assert.equal(p.scheduledTime,'09:30');
for(const x of [{date:'2026-02-31'},{time:'25:00'},{amount:-2},{title:''}])assert.throws(()=>jobPayload({title:job.title,date:day,...x},client));assert.throws(()=>jobPayload({title:job.title,date:day},{}));
assert.equal(invoiceKind('Instalación mini split'),'Instalación');assert.equal(laborKind('Visita técnica'),'technicalVisit');
});
test('calendar individual events, UTC converted to PR, cancellation and recurrence excluded',async()=>{
const ics=['BEGIN:VCALENDAR','BEGIN:VEVENT','UID:abc-123','DTSTART:20261229T150000Z','SUMMARY:Mantenimiento\\, mini split','LOCATION:San Juan','DESCRIPTION:Primera línea\\nSegunda','END:VEVENT','BEGIN:VEVENT','UID:cancel','DTSTART:20261229','SUMMARY:Cancelled','STATUS:CANCELLED','END:VEVENT','BEGIN:VEVENT','UID:repeat','DTSTART:20261229','RRULE:FREQ=DAILY','SUMMARY:Repeat','END:VEVENT','END:VCALENDAR'].join('\r\n');
const events=parseCalendarICS(ics);assert.equal(events.length,1);assert.equal(events[0].time,'11:00');assert.equal(events[0].title,'Mantenimiento, mini split');assert.equal(events[0].notes,'Primera línea\nSegunda');
const id=await calendarJobId(events[0]);assert.match(id,/^calendar-[0-9a-f]{64}$/);assert.equal(id,await calendarJobId({...events[0],title:'Changed'}));assert.throws(()=>parseCalendarICS('not ICS'));
});
test('calendar link uses PR-local time and does not create appointment until user confirms',()=>{
const u=new URL(calendarLink({...job,scheduledTime:'09:00'}));assert.equal(u.searchParams.get('dates'),'20261229T130000Z/20261229T140000Z');assert.equal(u.searchParams.get('ctz'),'America/Puerto_Rico');
});
test('atomic invoice transaction writes invoice, payment and work order together, rejects duplicates',async()=>{
const text=fs.readFileSync(new URL('../mobile.js',import.meta.url),'utf8');
const fragment=text.slice(text.indexOf('async function saveMobileInvoiceWithInventory('),text.indexOf('async function createAutoFollowupFromInvoice('));
const writes=[];let already=false;
const makeRef=(c,id)=>({path:c+'/'+id,id});
const ctx={docRef:makeRef,colRef:c=>c,doc:c=>makeRef(c,'auto'),db:{},state:{invoices:[]},serverTimestamp:()=>'<timestamp>',assertJobAction,localDay,runTransaction:async(_db,run)=>run({get:async ref=>({exists:()=>ref.path.startsWith('services/')||ref.path.startsWith('followups/')||already,data:()=>ref.path.startsWith('followups/')?{clientId:'client',status:'Programado'}:{clientId:'client',status:'Completado'}}),set:(ref,data)=>writes.push(['set',ref.path,data]),update:(ref,data)=>writes.push(['update',ref.path,data])})};
const fn=vm.runInNewContext(fragment+';saveMobileInvoiceWithInventory',ctx);
const linked={...job,status:'Completado',followupId:'follow'};
const ref=await fn({clientId:'client',total:75,serviceId:'one'},[],{amount:75},linked);assert.equal(ref.path,'invoices/service-one');assert.equal(writes.length,4);assert.equal(writes[0][1],'invoices/service-one');assert.equal(writes[1][2].invoiceId,ref.id);assert.equal(writes[2][2].status,'Facturado');assert.equal(writes[3][2].status,'Completado');
already=true;writes.length=0;await assert.rejects(fn({clientId:'client'},[],null,linked),/ya tiene una factura/);assert.equal(writes.length,0);
});
test('all UI identifiers and PWA version references exist',()=>{
const html=fs.readFileSync(new URL('../mobile.html',import.meta.url),'utf8'),js=fs.readFileSync(new URL('../mobile.js',import.meta.url),'utf8'),sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
for(const [,id] of js.matchAll(/\$\('(mJob[^']+)'\)/g))assert.ok(html.includes('id="'+id+'"'),id);
assert.match(html,/mobile\.js\?v=167-quotes/);assert.match(sw,/mobile-jobs\.js\?v=1/);assert.match(sw,/mobile-jobs\.css\?v=2/);
});

test('Rewards replaces linked maintenance instead of double charging',()=>{const js=fs.readFileSync(new URL('../mobile.js',import.meta.url),'utf8');assert.match(js,/replaceJobMaintenance=Boolean\(invoiceJobId/);assert.match(js,/!replaceJobMaintenance\|\|l.laborCategory!==.maintenance./);});
