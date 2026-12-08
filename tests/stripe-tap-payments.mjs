import assert from 'node:assert/strict';
import {readStripeCsv,stripeAlreadyApplied,stripeCanApply,stripeInvoiceBalance,stripePaymentKey} from '../stripe-tap-payments.mjs';

const rows=readStripeCsv(`id,Created date (UTC),Amount,Amount Refunded,Currency,Status,Fee,Payment Intent ID,Description,Payment Method Type
ch_001,2026-12-01 02:15:18,50.00,0.00,usd,Paid,1.42,pi_001,"NEXUS:FAC-2026-0401,
visita",card_present
ch_002,2026-12-01 06:00:00,100.00,10.00,usd,Paid,2.00,pi_002,,card
ch_003,2026-12-01 07:00:00,70.00,0.00,usd,Failed,0.00,pi_003,,card
ch_001,2026-12-01 02:15:18,50.00,0.00,usd,Paid,1.42,pi_001,,card_present
ch_004,2026-12-02 07:00:00,70.00,0.00,usd,Paid,,pi_004,,card_present`);
assert.equal(rows.length,2);
const [noFee,payment]=rows;
assert.equal(noFee.fee,null);
assert.equal(payment.date,'2026-11-30');
assert.equal(payment.amount,5000);
assert.equal(payment.fee,142);
assert.equal(payment.invoiceNumber,'FAC-2026-0401');
assert.equal(stripePaymentKey(payment),'stripe_ch_001');
assert.equal(payment.verified,false);
assert.throws(()=>readStripeCsv('id,Amount\nch_123,5.00'),/importe reembolsado/);
assert.ok(stripeAlreadyApplied(payment,[{stripePaymentIntent:'pi_001'}]));
assert.ok(stripeAlreadyApplied(payment,[{stripeChargeId:'ch_001'}]));
assert.ok(!stripeAlreadyApplied(payment,[{stripeChargeId:'ch_002'}]));

const invoice={id:'invoice1',status:'Parcial',total:75};
const deposit={invoiceId:invoice.id,date:'2026-11-29',method:'ATH Móvil',amount:25};
assert.equal(stripeInvoiceBalance(invoice,[deposit]),5000);
assert.equal(stripeCanApply(invoice,payment,[deposit]),'');
assert.match(stripeCanApply(invoice,noFee,[deposit]),/supera/);
assert.match(stripeCanApply({...invoice,status:'Cancelada'}, payment,[]),/vigente/);
assert.match(stripeCanApply(invoice,payment,[{invoiceId:invoice.id,date:payment.date,amount:50,method:'Stripe'}]),/cobro manual/);
console.log('PASS Stripe CSV validation, referential idempotency, deposits, fee and Puerto Rico settlement date');

const {decodeStripeSync}=await import('../mobile-stripe.js');
assert.deepEqual(decodeStripeSync(200,{result:{rows:[]}}),{rows:[]});
assert.deepEqual(decodeStripeSync(200,{data:{rows:[],hasMore:false}}),{rows:[],hasMore:false});
assert.throws(()=>decodeStripeSync(403,{error:{status:'PERMISSION_DENIED'}}),/cuenta de Oasis/);
assert.throws(()=>decodeStripeSync(503,{error:{status:'UNAVAILABLE'}}),/STRIPE-503/);
assert.throws(()=>decodeStripeSync(200,{data:{}}),/STRIPE-DATOS/);
