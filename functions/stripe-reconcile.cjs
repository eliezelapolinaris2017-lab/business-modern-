const puertoRicoDate = new Intl.DateTimeFormat('en-CA', {
  timeZone:'America/Puerto_Rico', year:'numeric', month:'2-digit', day:'2-digit'
});

function chargeToRow(charge) {
  const method = charge.payment_method_details?.type;
  if (method !== 'card_present' || charge.currency !== 'usd' || !charge.livemode ||
      !charge.captured || charge.status !== 'succeeded' || charge.refunded || charge.amount_refunded ||
      charge.disputed || !Number.isSafeInteger(charge.amount_captured) || charge.amount_captured <= 0) return null;
  const reference = String(charge.metadata?.nexus_invoice_number ||
    charge.description?.match(/\bNEXUS\s*:\s*((?:FAC|INV)-[A-Z0-9-]+)\b/i)?.[1] || '').trim().toUpperCase();
  return {
    chargeId:charge.id, intentId:typeof charge.payment_intent === 'string' ? charge.payment_intent : '',
    date:puertoRicoDate.format(charge.created*1000), amount:charge.amount_captured,
    fee:Number.isSafeInteger(charge.balance_transaction?.fee) ? charge.balance_transaction.fee : null,
    invoiceNumber:/^(FAC|INV)-[A-Z0-9-]{1,60}$/.test(reference) ? reference : '',
    verified:true, method
  };
}

const cents = amount => Math.round(Number(amount || 0)*100);

function planApplication(invoice,row,payments) {
  if (!invoice || invoice.voidedAt || /^(pagad[ao]|borrador|cancelad[ao]|anulad[ao])$/i.test(String(invoice.status || '').trim())) {
    return {reason:'invoice-ineligible'};
  }
  const linked = payments.filter(payment=>payment.invoiceId===invoice.id);
  const possibleDuplicate = linked.some(payment=>payment.date===row.date && cents(payment.amount)===row.amount &&
    /stripe|tarjeta|\bm[oó]vil\b/i.test(String(payment.method || '')) &&
    !payment.stripeChargeId && !payment.stripePaymentIntent);
  if (possibleDuplicate) return {reason:'possible-manual-duplicate'};
  const balance = cents(invoice.total)-linked.reduce((sum,payment)=>sum+cents(payment.amount),0);
  if (!Number.isSafeInteger(balance) || balance<row.amount) return {reason:'amount-exceeds-balance'};
  return {status:balance===row.amount ? 'Pagada' : 'Parcial'};
}

module.exports={chargeToRow,planApplication};
