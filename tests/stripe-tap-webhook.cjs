const assert=require('node:assert/strict');
const {chargeToRow,planApplication}=require('../functions/stripe-reconcile.cjs');
const base={id:'ch_123',payment_intent:'pi_123',created:Date.parse('2026-12-08T01:27:00Z')/1000,
  currency:'usd',livemode:true,captured:true,status:'succeeded',amount_captured:100,
  description:'NEXUS : FAC-2026-0406',balance_transaction:{fee:8},payment_method_details:{type:'card_present'}};
const row=chargeToRow(base);
assert.equal(row.date,'2026-12-07');
assert.equal(row.invoiceNumber,'FAC-2026-0406');
assert.equal(row.amount,100);
assert.equal(row.fee,8);
assert.equal(chargeToRow({...base,description:'Sin referencia'}).invoiceNumber,'');
for(const excluded of [{livemode:false},{captured:false},{amount_refunded:8},{disputed:true},{payment_method_details:{type:'card'}}]){
  assert.equal(chargeToRow({...base,...excluded}),null);
}
const invoice={id:'invoice',total:1,status:'Pendiente'};
assert.deepEqual(planApplication(invoice,row,[]),{status:'Pagada'});
assert.deepEqual(planApplication({...invoice,total:5},row,[]),{status:'Parcial'});
assert.deepEqual(planApplication({...invoice,total:0.92},row,[]),{reason:'amount-exceeds-balance'});
assert.deepEqual(planApplication({...invoice,status:'Cancelada'},row,[]),{reason:'invoice-ineligible'});
assert.deepEqual(planApplication(invoice,row,[{invoiceId:invoice.id,date:row.date,method:'Stripe',amount:1}]),
  {reason:'possible-manual-duplicate'});
assert.deepEqual(planApplication({...invoice,total:2},row,[{invoiceId:invoice.id,date:row.date,method:'Efectivo',amount:1}]),
  {status:'Pagada'});
console.log('PASS Stripe webhook payment eligibility, invoice references, partial payments, duplicate checks, and gross vs. fees');
