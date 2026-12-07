const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {defineSecret, defineString} = require('firebase-functions/params');

const stripeKey=defineSecret('OASIS_STRIPE_READ_KEY');
const oasisOwnerUid=defineString('OASIS_STRIPE_OWNER_UID');
const puertoRicoDate=new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'
});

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
      const method=charge.payment_method_details?.type;
      if (method!=='card_present' || charge.currency!=='usd' || !charge.livemode ||
        !charge.captured || charge.status!=='succeeded' || charge.refunded ||
        charge.amount_refunded || !(charge.amount_captured>0) || charge.disputed) continue;
      const reference=String(charge.metadata?.nexus_invoice_number ||
        charge.description?.match(/\bNEXUS\s*:\s*((?:FAC|INV)-[A-Z0-9-]+)\b/i)?.[1] || '').trim().toUpperCase();
      rows.push({
        chargeId:charge.id,intentId:typeof charge.payment_intent==='string'?charge.payment_intent:'',
        date:puertoRicoDate.format(charge.created*1000),amount:charge.amount_captured,
        fee:Number.isSafeInteger(charge.balance_transaction?.fee)?charge.balance_transaction.fee:null,
        invoiceNumber:/^(FAC|INV)-[A-Z0-9-]{1,60}$/.test(reference)?reference:'',
        verified:true,method
      });
    }
    if (!page.has_more || !page.data.length) break;
    parameters.set('starting_after',page.data.at(-1).id);
  }
  return {rows,hasMore:Boolean(page?.has_more)};
});
