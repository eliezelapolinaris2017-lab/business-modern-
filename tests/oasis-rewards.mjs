import test from 'node:test';
import assert from 'node:assert/strict';
import {rewardsState,rewardsPaidVisits,rewardsDue,rewardsLines,rewardsHistoryText,rewardsDashboard} from '../oasis-rewards.js';
const now='2026-12-29';
const client={id:'c1',oasisRewards:{acceptedAt:'2026-12-26',status:'pending_first_visit'},oasisServiceRequest:{equipment:'Mini Split'}};
const line={description:'Mantenimientos profundos ',laborCategory:'maintenance',qty:1,price:75,discount:0};
const invoice={id:'i1',number:'FAC-DEMO-1',clientId:'c1',date:'2026-12-26',status:'Pagada',invoiceType:'Mantenimiento',serviceTitle:line.description,total:75,items:[line]};
const payment={id:'p1',invoiceId:'i1',invoiceNumber:invoice.number,date:invoice.date,amount:75,method:'ATH Móvil'};
const s=(invoices=[invoice],payments=[payment],c=client,date=now)=>rewardsState(c,invoices,payments,date);
test('ordinary paid maintenance with verified production schema counts as Bronze',()=>{
  const r=s(); assert.equal(r.visits,1);assert.equal(r.level,'Bronze');assert.equal(r.next,'Silver');assert.equal(r.low,55);assert.equal(r.high,55);assert.equal(r.due,'2027-06-26');assert.equal(r.review,false);
  assert.match(rewardsHistoryText(r),/FAC-DEMO-1/);
  assert.match(rewardsDashboard([client],[invoice],[payment],now,String,()=>''),/Visitas reconocidas/);
});
test('explicit Rewards lines and normalized legacy catalog line are accepted',()=>{
  for(const item of [{description:'Oasis Rewards · Mantenimiento mini split 12,000–18,000 BTU',qty:1,price:60,laborCategory:'maintenance'},{desc:' MANTENIMIENTO PREVENTIVO ',quantity:1,unitPrice:60},{description:'Preventivo',qty:1,price:60,laborCategory:'maintenance'}]){
    assert.equal(s([{...invoice,total:60,items:[item]}],[{...payment,amount:60}]).visits,1);
  }
});
test('same visit date, multiple units, invoices and repeated inputs count once',()=>{
  const second={...invoice,id:'i2',number:'FAC-DEMO-2',total:150,items:[{...line,qty:2}]};
  assert.equal(s([invoice,invoice,second],[payment,payment,{...payment,id:'p2',invoiceId:'i2',amount:150}]).visits,1);
  assert.equal(s([invoice,second],[payment,{...payment,id:'p2',invoiceId:'i2',amount:150}]).history[0].invoices.length,2);
});
test('partial and missing payments do not qualify, split payments do',()=>{
  assert.equal(s([invoice],[]).visits,0);
  assert.equal(s([invoice],[{...payment,amount:25}]).visits,0);
  assert.equal(s([invoice],[{...payment,amount:40},{...payment,amount:40}]).visits,0);
  assert.equal(s([invoice],[{...payment,amount:25},{...payment,id:'p2',amount:50}]).visits,1);
});
test('void, draft, cancellation, refunded and future payments excluded',()=>{
  for(const status of ['Borrador','cancelada',' ANULADO ','Refunded'])assert.equal(s([{...invoice,status}]).visits,0);
  for(const status of ['Cancelada','Anulado','Reembolsado'])assert.equal(s([invoice],[{...payment,status}]).visits,0);
  assert.equal(s([{...invoice,voidedAt:'yes'}]).visits,0);
  assert.equal(s([invoice],[{...payment,voidedAt:'yes'}]).visits,0);
  assert.equal(s([invoice],[{...payment,date:'2027-01-01'}]).visits,0);
  assert.equal(s([invoice],[payment,{...payment,id:'p2',amount:-25}]).visits,0);
});
test('diagnostic, repair, installation, parts, other equipment and zero charge excluded',()=>{
  for(const desc of ['Diagnóstico técnico','Reparación mini split','Instalación mini split','Mantenimiento preventivo piso techo','Mantenimiento profundo ventana','Mantenimiento Wall Pack','Recarga refrigerante','Materiales']){
    assert.equal(s([{...invoice,items:[{...line,description:desc}]}]).visits,0,desc);
  }
  assert.equal(s([{...invoice,items:[{...line,inventoryItemId:'stock'}]}]).visits,0);
  assert.equal(s([{...invoice,items:[{...line,discount:75}]}]).visits,0);
  assert.equal(s([{...invoice,items:[{...line,laborCategory:'technicalVisit'}]}]).visits,0);
  assert.equal(s([invoice],[payment],{...client,oasisServiceRequest:{equipment:'Wall Pack'}}).visits,0);
});
test('historical date boundaries and client isolation',()=>{
  assert.equal(s([{...invoice,date:'2026-12-25'}]).visits,0);
  assert.equal(s([{...invoice,date:'2026-12-30'}]).visits,0);
  assert.equal(s([{...invoice,date:'2026-12-99'}]).visits,0);
  assert.equal(s([{...invoice,clientId:'other'}]).visits,0);
  assert.equal(s([invoice],[payment],{id:'c1'}),null);
  assert.equal(s([invoice],[payment],{...client,oasisRewards:{acceptedAt:{seconds:1798315200}}}).visits,1);
});
test('legacy payment number only used when unambiguous; never overrides a linked ID',()=>{
  const legacy={...payment,invoiceId:''};
  assert.equal(s([invoice],[legacy]).visits,1);
  assert.equal(s([invoice,{...invoice,id:'i2',clientId:'other'}],[legacy]).visits,0);
  assert.equal(s([invoice],[{...legacy,invoiceId:'wrong'}]).visits,0);
});
test('second and third visits, calendar continuity, and six-month deadline',()=>{
  const dates=['2026-12-26','2027-06-26','2027-12-26'];
  const invoices=dates.map((date,i)=>({...invoice,date,id:'i'+i,number:'N'+i}));
  const payments=dates.map((date,i)=>({...payment,date,id:'p'+i,invoiceId:'i'+i}));
  const two=s(invoices,payments,client,'2027-06-26');assert.equal(two.visits,2);assert.equal(two.low,45);assert.equal(two.review,false);
  const three=s(invoices,payments,client,'2027-12-26');assert.equal(three.visits,3);assert.equal(three.level,'Gold VIP');
  assert.equal(s(invoices,payments,client,'2028-06-27').review,true);
  assert.equal(rewardsDue('2027-08-31'),'2028-02-29');
  assert.throws(()=>rewardsLines({...three,review:true},1,0));
});
test('reconciliation performs no mutations and is repeatable',()=>{
  const before=JSON.stringify([client,invoice,payment]);
  assert.deepEqual(rewardsPaidVisits(client,[invoice],[payment],now),rewardsPaidVisits(client,[invoice],[payment],now));
  assert.equal(JSON.stringify([client,invoice,payment]),before);
});
test('new Rewards invoice lines preserve maintenance labor classification',()=>{
  assert.deepEqual(rewardsLines(s(),1,1).map(x=>[x.price,x.laborCategory]),[[55,'maintenance'],[55,'maintenance']]);
});
