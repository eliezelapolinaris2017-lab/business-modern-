const dateOK=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const trim=(v,max)=>String(v??'').trim().slice(0,max);
const cents=n=>Math.round(n*100);
export function quoteStatus(q,day){
  if(q.convertedInvoiceId||q.convertedServiceId||q.status==='Convertida')return 'Convertida';
  if(q.validUntil&&q.validUntil<day&&!['Aprobada','Rechazada','Cancelada'].includes(q.status))return 'Vencida';
  return q.status||'Borrador';
}
export function quoteTotals(q){
  const subtotal=Number(q.subtotal??(q.items||[]).reduce((s,i)=>s+Number(i.qty??1)*Number(i.price||0),0));
  const taxPercent=Number(q.taxPercent??0),ivu=Number(q.ivu??q.tax??Math.round(subtotal*taxPercent)/100);
  return {subtotal,taxPercent,ivu,total:Number(q.total??subtotal+ivu)};
}
export function quoteEditable(q){return !q.clientDecision&&!q.convertedInvoiceId&&!q.convertedServiceId&&['Borrador','Enviada','Vencida'].includes(q.status||'Borrador')&& !(q.items||[]).some(i=>Number(i.discount||0)||i.taxable===false&&Number(q.taxPercent||0)>0);}
export function quoteRevision(q){const t=q?.updatedAt;return t?.seconds!==undefined?t.seconds+':'+(t.nanoseconds||0):String(t||'');}
export function buildQuote(input,client){
  if(!client?.id||!client.name)throw Error('Selecciona un cliente.');
  const title=trim(input.title,180);if(!title)throw Error('Escribe el asunto de la cotización.');
  if(!dateOK(input.date)||!dateOK(input.validUntil)||input.validUntil<input.date)throw Error('Revisa la fecha y vigencia.');
  const taxPercent=Number(input.taxPercent);
  if(!Number.isFinite(taxPercent)||taxPercent<0||taxPercent>100)throw Error('IVU inválido.');
  const raw=input.items||[];if(!raw.length||raw.length>50)throw Error('Añade entre 1 y 50 partidas.');
  const items=raw.map(i=>{
    const description=trim(i.description,300),qty=Number(i.qty),price=Number(i.price);
    if(!description||!Number.isFinite(qty)||qty<=0||qty>10000||!Number.isFinite(price)||price<0||price>1000000||i.price==='')throw Error('Revisa descripción, cantidad y precio de cada partida.');
    return {description,qty,price:cents(price)/100,...(i.laborCategory?{laborCategory:i.laborCategory}:{})};
  });
  const subtotal=items.reduce((s,i)=>s+cents(i.qty*i.price),0)/100,ivu=cents(subtotal*taxPercent/100)/100,total=cents(subtotal+ivu)/100;
  if(total<=0||total>100000000)throw Error('El total debe ser mayor de cero y válido.');
  return {clientId:client.id,clientName:client.name,title,serviceType:trim(input.serviceType,100)||'Servicio',date:input.date,validUntil:input.validUntil,items,subtotal,taxPercent,ivu,total,notes:trim(input.notes,5000),terms:trim(input.terms,5000),status:'Borrador'};
}
export function quoteNumber(day,id){return 'COT-'+day.slice(0,4)+'-M-'+id.slice(0,10).toUpperCase();}
export function quoteLinkedInvoice(q,invoices){return invoices.find(i=>i.quoteId===q.id||(q.convertedInvoiceId&&i.id===q.convertedInvoiceId)||(q.number&&i.quoteNumber===q.number));}
export function quoteCanInvoice(q,invoices){return q.status==='Aprobada'&&!q.convertedServiceId&&!q.convertedInvoiceId&&!quoteLinkedInvoice(q,invoices);}
export function quoteInvoicePayload(q,number,day,dueDate){
  const totals=quoteTotals(q);
  const items=(q.items?.length?q.items:[{description:q.title||'Servicio',qty:1,price:totals.subtotal}]).map(i=>({...i,description:i.description||i.desc||'Servicio',qty:Number(i.qty??1),price:Number(i.price||0)}));
  if(!q.clientId||!Number.isFinite(totals.total)||totals.total<=0)throw Error('Cotización sin cliente o importe válido.');
  return {...totals,number,date:day,dueDate,quoteId:q.id,quoteNumber:q.number||'',sourceType:'quote',clientId:q.clientId,clientName:q.clientName||'',serviceTitle:q.title||q.serviceType||'Servicio cotizado',invoiceType:q.serviceType||'Servicio',items,notes:q.notes||'',terms:q.terms||'Pago según acuerdo.',status:'Pendiente'};
}
