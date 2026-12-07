export function rewardsDue(date) {
  const [y,m,d]=date.split('-').map(Number);
  const end=new Date(Date.UTC(y,m+6-1,1));
  const days=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).getUTCDate();
  end.setUTCDate(Math.min(d,days));
  return end.toISOString().slice(0,10);
}

export function rewardsState(client,invoices,payments,now){
  if(!client?.oasisRewards)return null;
  const datePattern=/^\d{4}-\d{2}-\d{2}$/;
  const paid=new Map();
  for(const p of payments||[])if(!p.voidedAt&&!['Cancelado','Cancelada','Anulado','Anulada'].includes(p.status))paid.set(p.invoiceId,(paid.get(p.invoiceId)||0)+Math.round(Number(p.amount||0)*100));
  const dates=[...new Set((invoices||[]).filter(i=>i.clientId===client.id&&datePattern.test(i.date||'')&&i.date<=now&&!i.voidedAt&&!['Borrador','Cancelada','Cancelado','Anulada','Anulado'].includes(i.status)&&Number(i.total)>0&&(paid.get(i.id)||0)>=Math.round(Number(i.total)*100)&&i.items?.some(x=>/^Oasis Rewards · Mantenimiento mini split (12,000–18,000|24,000–36,000) BTU$/.test(x.description||'')&&Number(x.qty)>0&&Number(x.price)>0)).map(i=>i.date))].sort();
  const last=dates.at(-1)||'',due=last?rewardsDue(last):'';
  const gap=dates.some((d,i)=>i>0&&d>rewardsDue(dates[i-1]));
  const review=gap||Boolean(due&&now>due);
  const visits=dates.length;
  return {visits,last,due,review,level:visits>=3?'Gold VIP':visits===2?'Silver':visits===1?'Bronze':'Inscrito',next:visits>=2?'Gold VIP':visits===1?'Silver':'Bronze',low:visits>=2?45:visits===1?55:60,high:visits>=2?45:visits===1?55:75};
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
  return '<details class="card" style="padding:16px;margin-bottom:12px"><summary style="font-weight:800;font-size:18px;cursor:pointer">Oasis Rewards · '+rows.length+' inscritos</summary><p>Gold VIP: '+rows.filter(x=>x.s.visits>=3&&!x.s.review).length+' · Próximos 30 días: '+rows.filter(x=>!x.s.review&&x.s.due&&x.s.due<=next).length+' · Revisión: '+rows.filter(x=>x.s.review).length+'</p>'+ (rows.map(({c,s})=>'<div style="border-top:1px solid #94a3b855;padding:10px 0"><b>'+esc(c.name||'Cliente')+'</b> · '+esc(s.level)+' · '+s.visits+' visitas pagadas<br><small>'+ (s.review?'Revisión requerida · ':'Próxima tarifa $'+s.low+' / $'+s.high+' · ')+esc(s.due||'Primera visita pendiente')+'</small>'+ (linkFor(c,s)?' <a href="'+esc(linkFor(c,s))+'" target="_blank" rel="noopener">WhatsApp</a>':'')+'</div>').join('')||'<p>Sin miembros inscritos.</p>')+'</details>';
}
