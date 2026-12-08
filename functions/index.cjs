const {onCall, onRequest, HttpsError} = require('firebase-functions/v2/https');
const {onDocumentCreated}=require('firebase-functions/v2/firestore');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const Stripe=require('stripe');
const {chargeToRow,planApplication}=require('./stripe-reconcile.cjs');
const {defineSecret, defineString} = require('firebase-functions/params');

const stripeKey=defineSecret('OASIS_STRIPE_READ_KEY');
const oasisOwnerUid=defineString('OASIS_STRIPE_OWNER_UID');
const webhookSecret=defineSecret('OASIS_STRIPE_WEBHOOK_SECRET');
const db=getFirestore(initializeApp());

exports.oasisStripeTapPayments=onCall({secrets:[stripeKey],maxInstances:2,timeoutSeconds:45},async request=>{
  if (!request.auth || request.auth.uid!==oasisOwnerUid.value()) {
    throw new HttpsError('permission-denied','La sincronización está reservada a la cuenta autorizada de Oasis.');
  }
  const rows=[];
  const since=Math.floor(Date.now()/1000)-30*86400;
  const parameters=new URLSearchParams({limit:'100','created[gte]':String(since)});
  parameters.append('expand[]','data.balance_transaction');
  let page;
  for (let index=0;index<10;index++){
    const response=await fetch('https://api.stripe.com/v1/charges?'+parameters,{
      headers:{Authorization:'Bearer '+stripeKey.value()},signal:AbortSignal.timeout(3500)
    }).catch(()=>null);
    if (!response?.ok) throw new HttpsError('unavailable','Stripe no respondió. Verifica la conexión y vuelve a intentar.');
    page=await response.json();
    for (const charge of page.data){
      const row=chargeToRow(charge);
      if(row)rows.push(row);
    }
    if (!page.has_more || !page.data.length) break;
    parameters.set('starting_after',page.data.at(-1).id);
  }
  return {rows,hasMore:Boolean(page?.has_more)};
});

const acceptedEvents=new Set(['charge.succeeded','charge.captured','charge.updated']);
const ownerRef=()=>db.collection('users').doc(oasisOwnerUid.value());

exports.oasisStripeTapWebhook=onRequest({
  secrets:[webhookSecret,stripeKey],maxInstances:4,timeoutSeconds:15
},async (request,response)=>{
  if(request.method!=='POST')return response.status(405).end();
  let event;
  try{
    const stripe=new Stripe(stripeKey.value());
    event=stripe.webhooks.constructEvent(request.rawBody,request.get('stripe-signature'),webhookSecret.value());
  }catch{
    return response.status(400).send('Firma de Stripe inválida.');
  }
  const charge=event.data?.object;
  if(!event.livemode || !acceptedEvents.has(event.type) || charge?.object!=='charge' ||
     charge.payment_method_details?.type!=='card_present' ||
     !/^evt_[A-Za-z0-9]+$/.test(event.id) || !/^ch_[A-Za-z0-9]+$/.test(charge.id)){
    return response.sendStatus(204);
  }
  try{
    await ownerRef().collection('stripeTapEvents').doc(event.id).create({
      chargeId:charge.id, receivedAt:FieldValue.serverTimestamp()
    });
  }catch(error){
    if(error.code!==6){console.error('Stripe notification could not be queued',error.code||'unknown');return response.sendStatus(503);}
  }
  return response.sendStatus(204);
});

exports.oasisStripeTapApply=onDocumentCreated({
  document:'users/{owner}/stripeTapEvents/{eventId}',secrets:[stripeKey],retry:true,maxInstances:4,timeoutSeconds:45
},async event=>{
  if(event.params.owner!==oasisOwnerUid.value() || !event.data)return;
  const {chargeId}=event.data.data();
  if(!/^ch_[A-Za-z0-9]+$/.test(chargeId))return;
  const stripe=new Stripe(stripeKey.value(),{timeout:10000,maxNetworkRetries:1});
  const charge=await stripe.charges.retrieve(chargeId,{expand:['balance_transaction']});
  const row=chargeToRow(charge);
  const company=ownerRef();
  await db.runTransaction(async tx=>{
    const queued=await tx.get(event.data.ref);
    if(queued.get('processedAt'))return;
    const finish=result=>tx.update(event.data.ref,{result,processedAt:FieldValue.serverTimestamp()});
    if(!row){finish('ineligible');return;}
    const payments=company.collection('payments');
    const paymentRef=payments.doc('stripe_'+row.chargeId);
    // Check IDs written by both the mobile reconciliation and the webhook.
    const [sameKey,byCharge,byIntent]=await Promise.all([
      tx.get(paymentRef),
      tx.get(payments.where('stripeChargeId','==',row.chargeId).limit(1)),
      row.intentId ? tx.get(payments.where('stripePaymentIntent','==',row.intentId).limit(1)) : null
    ]);
    const existing=sameKey.exists ? sameKey : byCharge.docs[0] || byIntent?.docs[0];
    if(existing){
      if(row.fee!==null && existing.get('sourceType')==='stripe-reconciliation' &&
        !Number.isSafeInteger(existing.get('stripeFeeCents')) && centsEqual(existing.get('amount'),row.amount)){
        tx.update(existing.ref,{stripeFeeCents:row.fee});
      }
      finish('already-linked');return;
    }
    if(!row.invoiceNumber){finish('missing-reference');return;}
    const invoiceMatches=await tx.get(company.collection('invoices').where('number','==',row.invoiceNumber).limit(2));
    if(invoiceMatches.size!==1){finish('invoice-reference-not-unique');return;}
    const invoice=invoiceMatches.docs[0];
    const paid=await tx.get(payments.where('invoiceId','==',invoice.id));
    const plan=planApplication({...invoice.data(),id:invoice.id},row,paid.docs.map(payment=>payment.data()));
    if(!plan.status){finish(plan.reason);return;}
    tx.create(paymentRef,{
      invoiceId:invoice.id,invoiceNumber:invoice.get('number'),date:row.date,amount:row.amount/100,
      method:'Stripe',note:'Pago presencial verificado y aplicado automáticamente',
      sourceType:'stripe-reconciliation',stripeChargeId:row.chargeId,stripePaymentIntent:row.intentId,
      stripeFeeCents:row.fee,stripeVerified:true,createdAt:FieldValue.serverTimestamp()
    });
    tx.update(invoice.ref,{status:plan.status,paymentMethod:'Stripe',updatedAt:FieldValue.serverTimestamp()});
    finish('linked');
  });
});

function centsEqual(value,amount){
  return Math.round(Number(value)*100)===amount;
}
