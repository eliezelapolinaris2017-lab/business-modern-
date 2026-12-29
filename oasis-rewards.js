// Rewards is derived from the invoice + payment ledger. Never writes financial records.
const PROGRAM_START = '2026-12-07';
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
const excludedStatus = /^(?:borrador|draft|cancelad[oa]|anulad[oa]|void(?:ed)?|cancelled|canceled|reembolsad[oa]|refund(?:ed)?)$/;
const isExcluded = record => !record || record.voidedAt || record.cancelledAt || record.canceledAt || excludedStatus.test(normalize(record.status));
const isDate = date => {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date+'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === date;
};
const cents = value => Math.round(Number(value)*100);
const miniSplit = /\bmini\s*[- ]?\s*split\b/;
const otherEquipment = /\b(?:wall\s*[- ]?\s*pack|ptac|piso\s*[- /]?\s*techo|ventana|central(?:es)?|ductos?|cassette|chiller|torre|refrigerador|nevera)\b/;
const nonMaintenance = /\b(?:diagnostic[oa]s?|visitas? tecnicas?|reparaci[oó]n(?:es)?|instalaci[oó]n(?:es)?|recarga|refrigerante|materiales|piezas|garantia|inspecci[oó]n|cotizaci[oó]n|deposito|contrato)\b/;
const maintenanceText = /\b(?:mantenimientos?|maintenance)\b/;
// These are the generic descriptions in Oasis' actual mini-split service catalog.
const catalogMaintenance = /^(?:(?:servicio|labor|mano de obra) de )?(?:mantenimientos?(?: preventivos?| profundos?)?|preventivos?|profundos?)\.?$/;
function enrollmentDate(client) {
  const value = client.oasisRewards?.acceptedAt;
  if (isDate(value)) return value;
  try {
    const date = typeof value?.toDate === 'function' ? value.toDate() :
      typeof value?.seconds === 'number' ? new Date(value.seconds*1000) : value ? new Date(value) : null;
    if (date && Number.isFinite(date.getTime())) return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
  } catch {}
  return PROGRAM_START;
}
function eligibleLine(item, invoice, client) {
  if (!item || item.inventoryItemId) return false;
  const category = normalize(item.laborCategory);
  const description = normalize(item.description || item.desc);
  const qty = Number(item.qty ?? item.quantity ?? 1);
  const price = Number(item.price ?? item.unitPrice ?? 0);
  const net = qty*price-Number(item.discount || 0);
  if (!Number.isFinite(net) || !(qty>0 && price>0 && net>0)) return false;
  if (category && !['maintenance','other'].includes(category)) return false;
  if (otherEquipment.test(description) || nonMaintenance.test(description)) return false;
  if (/^oasis rewards\s*[·–-]\s*mantenimiento mini split\b/.test(description)) return true;
  if (miniSplit.test(description) && (maintenanceText.test(description) || category==='maintenance')) return true;
  const service = normalize([invoice.serviceTitle,invoice.serviceType,invoice.invoiceType].filter(Boolean).join(' '));
  if (otherEquipment.test(service) || nonMaintenance.test(service)) return false;
  const requestedEquipment = normalize(client.oasisServiceRequest?.equipment || client.oasisRewards?.equipment);
  if (otherEquipment.test(requestedEquipment) && !miniSplit.test(service)) return false;
  if (catalogMaintenance.test(description) && (maintenanceText.test(description) || category==='maintenance' || maintenanceText.test(service))) return true;
  // A generic line must have explicit maintenance classification AND mini-split evidence.
  return category==='maintenance' && (miniSplit.test(service) || miniSplit.test(requestedEquipment)) &&
    (maintenanceText.test(description) || catalogMaintenance.test(description));
}
export function rewardsPaidVisits(client,invoices=[],payments=[],now) {
  if (!client?.id || !client.oasisRewards || !isDate(now)) return [];
  invoices ||= []; payments ||= [];
  const membershipStatus = normalize(client.oasisRewards.status);
  if (/^(?:cancelad[oa]|anulad[oa]|revocad[oa]|cancelled|canceled|revoked)$/.test(membershipStatus)) return [];
  // Historical normal invoices are eligible from enrollment, not before the program existed.
  const start = [PROGRAM_START,enrollmentDate(client)].sort().at(-1);
  const numberMatches = new Map();
  for (const invoice of invoices) if (invoice.number && invoice.id) {
    if (!numberMatches.has(invoice.number)) numberMatches.set(invoice.number,new Set());
    numberMatches.get(invoice.number).add(invoice.id);
  }
  const paid = new Map(), seenPayments = new Set();
  for (const payment of payments) {
    if (isExcluded(payment) || (isDate(payment.date) && payment.date>now)) continue;
    if (payment.id && seenPayments.has(payment.id)) continue;
    if (payment.id) seenPayments.add(payment.id);
    const matches = numberMatches.get(payment.invoiceNumber);
    const invoiceId = payment.invoiceId || (matches?.size===1 ? [...matches][0] : '');
    const amount = cents(payment.amount);
    if (!invoiceId || !Number.isFinite(amount)) continue;
    paid.set(invoiceId,(paid.get(invoiceId)||0)+amount);
  }
  const byDate = new Map(), seenInvoices = new Set();
  for (const invoice of invoices) {
    if (isExcluded(invoice) || invoice.clientId!==client.id || !invoice.id || !isDate(invoice.date) ||
        invoice.date<start || invoice.date>now || !(cents(invoice.total)>0) ||
        (paid.get(invoice.id)||0)<cents(invoice.total) ||
        !Array.isArray(invoice.items) || !invoice.items.some(item=>eligibleLine(item,invoice,client))) continue;
    const key = invoice.number || invoice.id;
    if (seenInvoices.has(key)) continue;
    seenInvoices.add(key);
    if (!byDate.has(invoice.date)) byDate.set(invoice.date,{date:invoice.date,invoices:[]});
    byDate.get(invoice.date).invoices.push({id:invoice.id,number:invoice.number||''});
  }
  // Three units or invoices from one service day still constitute a single visit.
  return [...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function rewardsDue(date) {
  const [y,m,d]=date.split('-').map(Number);
  const end=new Date(Date.UTC(y,m+6-1,1));
  const days=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).getUTCDate();
  end.setUTCDate(Math.min(d,days));
  return end.toISOString().slice(0,10);
}

export function rewardsState(client,invoices,payments,now){
  if(!client?.oasisRewards)return null;
  const history=rewardsPaidVisits(client,invoices,payments,now);
  const dates=history.map(visit=>visit.date);
  const last=dates.at(-1)||'',due=last?rewardsDue(last):'';
  const gap=dates.some((d,i)=>i>0&&d>rewardsDue(dates[i-1]));
  const review=gap||Boolean(due&&now>due)||/^(?:cancelad[oa]|anulad[oa]|revocad[oa]|cancelled|canceled|revoked)$/.test(normalize(client.oasisRewards.status));
  const visits=dates.length;
  return {visits,last,due,review,history,level:visits>=3?'Gold VIP':visits===2?'Silver':visits===1?'Bronze':'Inscrito',next:visits>=2?'Gold VIP':visits===1?'Silver':'Bronze',low:visits>=2?45:visits===1?55:60,high:visits>=2?45:visits===1?55:75};
}

export function rewardsHistoryText(s){
  if(!s)return '';
  const summary='Oasis Rewards: '+s.level+' · '+s.visits+' visitas pagadas'+
    (s.review?' · Revisión requerida':' · Próxima tarifa $'+s.low+' / $'+s.high);
  return [summary,s.due?'Próximo mantenimiento: '+s.due:'Primera visita pendiente',
    ...s.history.map(v=>v.date+' · '+v.invoices.map(i=>i.number||'Factura pagada').join(', '))].join('\n');
}

export function rewardsLines(s,low,high){
  if(!s||s.review)throw Error('La membresía no está activa o requiere revisión por mantenimiento vencido.');
  if(![low,high].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=999)||!(low+high))throw Error('Escribe cantidades enteras válidas.');
  return [[low,s.low,'12,000–18,000'],[high,s.high,'24,000–36,000']].filter(([qty])=>qty>0).map(([qty,price,range])=>({qty,price,description:'Oasis Rewards · Mantenimiento mini split '+range+' BTU',laborCategory:'maintenance'}));
}

export function rewardsAsk(s){
  if(!s||s.review)throw Error('El cliente no tiene una membresía activa o necesita revisión por mantenimiento vencido.');
  const a=prompt('Unidades de 12,000 a 18,000 BTU · $'+s.low+' cada una','0');if(a===null)return [];
  const b=prompt('Unidades de 24,000 a 36,000 BTU · $'+s.high+' cada una','0');if(b===null)return [];
  if(!/^\d+$/.test(a.trim())||!/^\d+$/.test(b.trim()))throw Error('Escribe cantidades enteras.');
  return rewardsLines(s,Number(a),Number(b));
}

export function rewardsDashboard(clients,invoices,payments,now,esc,linkFor){
  const rows=clients.map(c=>({c,s:rewardsState(c,invoices,payments,now)})).filter(x=>x.s).sort((a,b)=>String(a.s.due||'9999').localeCompare(b.s.due||'9999'));
  const nextDate=new Date(now+'T12:00:00Z');nextDate.setUTCDate(nextDate.getUTCDate()+30);const next=nextDate.toISOString().slice(0,10);
  return '<details class="card" style="padding:16px;margin-bottom:12px"><summary style="font-weight:800;font-size:18px;cursor:pointer">Oasis Rewards · '+rows.length+' inscritos</summary><p>Gold VIP: '+rows.filter(x=>x.s.visits>=3&&!x.s.review).length+' · Próximos 30 días: '+rows.filter(x=>!x.s.review&&x.s.due&&x.s.due<=next).length+' · Revisión: '+rows.filter(x=>x.s.review).length+'</p>'+ (rows.map(({c,s})=>'<div style="border-top:1px solid #94a3b855;padding:10px 0"><b>'+esc(c.name||'Cliente')+'</b> · '+esc(s.level)+' · '+s.visits+' visitas pagadas<br><small>'+ (s.review?'Revisión requerida · ':'Próxima tarifa $'+s.low+' / $'+s.high+' · ')+esc(s.due||'Primera visita pendiente')+'</small>'+ (s.history.length?'<details><summary>Visitas reconocidas</summary>'+s.history.map(v=>'<p><small>'+esc(v.date)+' · '+esc(v.invoices.map(i=>i.number||'Factura pagada').join(', '))+'</small></p>').join('')+'</details>':'')+ (linkFor(c,s)?' <a href="'+esc(linkFor(c,s))+'" target="_blank" rel="noopener">WhatsApp</a>':'')+'</div>').join('')||'<p>Sin miembros inscritos.</p>')+'</details>';
}
