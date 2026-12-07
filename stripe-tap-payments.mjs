const isoDay = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'});
const normalized = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const idPattern = /^(?:pi|ch)_[a-z0-9]+$/i;
const referencePattern = /\bNEXUS\s*:\s*((?:FAC|INV)-[a-z0-9-]+)\b/i;
export const stripeId = value => idPattern.test(value ?? '') ? value : '';
export const stripePaymentKey = transaction => 'stripe_' + (transaction.chargeId || transaction.intentId);
export const stripeReference = value => String(value || '').trim().toUpperCase();

function paymentDay(value) {
  const text = String(value || '').trim();
  const normalized = text.replace(' ', 'T');
  const time = /Z$|[+-]\d{2}:?\d{2}$/i.test(normalized) ? normalized : normalized + 'Z';
  const date = new Date(time);
  return Number.isFinite(date.getTime()) && /T\d{2}:\d{2}/.test(time) ? isoDay.format(date) : '';
}

function csvRows(text, delimiter) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const finishRow = () => { row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index+1] === '"') { cell += '"'; index++; }
      else if (quoted || !cell) quoted = !quoted;
      else cell += char;
    } else if (!quoted && char === delimiter) {
      row.push(cell); cell = '';
    } else if (!quoted && (char === '\n' || char === '\r')) {
      finishRow();
      if (char === '\r' && text[index+1] === '\n') index++;
    } else cell += char;
  }
  if (quoted) throw Error('El CSV tiene un campo incompleto.');
  finishRow();
  return rows;
}

export function stripeAmount(value) {
  let amount = String(value ?? '').trim();
  if (/^\d+,\d{1,2}$/.test(amount)) amount = amount.replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) return null;
  const cents = Math.round(Number(amount)*100);
  return Number.isSafeInteger(cents) ? cents : null;
}

export function readStripeCsv(csv) {
  const text = csv.replace(/^\uFEFF/, '');
  const [header = [], ...rows] = csvRows(text, text.split('\n',1)[0].includes(';') ? ';' : ',');
  const headers = header.map(normalized);
  const indexOf = (...names) => names.map(name=>headers.indexOf(name)).find(index=>index>=0) ?? -1;
  const indexes = {
    id:indexOf('id','payment id','charge id','id de pago'),
    intent:indexOf('payment intent id','paymentintent id','payment intent'),
    created:indexOf('created date (utc)','created (utc)','fecha de creacion (utc)'),
    amount:indexOf('amount','importe','monto'),
    currency:indexOf('currency','moneda'),
    status:indexOf('status','estado'),
    refunded:indexOf('amount refunded','importe reembolsado','monto reembolsado'),
    fee:indexOf('fee','comision'),
    method:indexOf('payment method type','payment method','tipo de metodo de pago'),
    detail:indexOf('description','descripcion')
  };
  if (['id','created','amount','currency','status','refunded'].some(key=>indexes[key]<0)) {
    throw Error('El CSV debe incluir ID, fecha UTC, importe, moneda, estado e importe reembolsado. Exporta desde Transacciones en Stripe.');
  }
  const seen = new Set();
  const payments = [];
  for (const row of rows) {
    const field = key => row[indexes[key]]?.trim() ?? '';
    const status = normalized(field('status'));
    const method = normalized(field('method')).replace(/[\s-]+/g,'_');
    if (!['paid','succeeded','pagado','exitoso','pagada'].includes(status) || normalized(field('currency')) !== 'usd') continue;
    if (stripeAmount(field('refunded')) !== 0) continue;
    const id = stripeId(field('id'));
    const intentId = stripeId(field('intent')) || (id.startsWith('pi_') ? id : '');
    const chargeId = id.startsWith('ch_') ? id : '';
    const date = paymentDay(field('created'));
    const amount = stripeAmount(field('amount'));
    if ((!intentId && !chargeId) || !date || !(amount>0) || seen.has(intentId || chargeId)) continue;
    const fee = stripeAmount(field('fee'));
    seen.add(intentId || chargeId);
    payments.push({intentId,chargeId,date,amount,fee,method,
      invoiceNumber:stripeReference(field('detail').match(referencePattern)?.[1]),
      verified:false});
  }
  return payments.sort((a,b)=>b.date.localeCompare(a.date));
}

export function stripeAlreadyApplied(transaction,payments) {
  const references = [transaction.intentId,transaction.chargeId].filter(Boolean);
  return payments.some(p=>references.includes(p.stripePaymentIntent) || references.includes(p.stripeChargeId)
    || references.some(id=>p.id==='stripe_'+id));
}

export function stripeInvoiceBalance(invoice,payments) {
  return Math.round(Number(invoice.total||0)*100) -
    payments.filter(row=>row.invoiceId===invoice.id).reduce((sum,row)=>sum+Math.round(Number(row.amount||0)*100),0);
}

export function stripeCanApply(invoice,transaction,payments) {
  if (!invoice || invoice.voidedAt || /^(pagad[ao]|borrador|cancelad[ao]|anulad[ao])$/i.test(String(invoice.status || '').trim())) {
    return 'Selecciona una factura vigente con balance.';
  }
  if (stripeAlreadyApplied(transaction,payments)) return 'Este pago de Stripe ya está registrado.';
  if (payments.some(row =>
    row.invoiceId===invoice.id && /stripe|tarjeta|\bm[oó]vil\b/i.test(String(row.method || '')) &&
    row.date===transaction.date && Math.round(Number(row.amount||0)*100)===transaction.amount && !row.stripePaymentIntent && !row.stripeChargeId)) {
    return 'La factura ya tiene un cobro manual del mismo importe y fecha. Revisa ese cobro antes de vincularlo.';
  }
  if (stripeInvoiceBalance(invoice,payments)<transaction.amount) return 'El pago supera el balance actual de la factura.';
  return '';
}
