import { readStripeCsv, stripePaymentKey, stripeAlreadyApplied, stripeCanApply, stripeInvoiceBalance, stripeReference } from './stripe-tap-payments.mjs?v=1';

export function setupMobileStripe({db,auth,projectId,state,money,esc,collection,doc,runTransaction,getDocsFromServer,serverTimestamp,refresh}) {
  const $=id=>document.getElementById(id);
  const panel=$('mStripePanel');
  const listing=$('mStripePayments');
  const notice=$('mStripeStatus');
  const syncButton=$('mStripeSync');
  let rows=[];
  let syncing=false;

  function render(){
    if (!panel.open) return;
    const linked=state.payments.filter(payment=>payment.sourceType==='stripe-reconciliation');
    const gross=linked.reduce((sum,payment)=>sum+Math.round(Number(payment.amount||0)*100),0);
    const withFee=linked.filter(payment=>Number.isSafeInteger(payment.stripeFeeCents));
    const fees=withFee.reduce((sum,payment)=>sum+payment.stripeFeeCents,0);
    $('mStripeSummary').textContent=linked.length
      ? 'Vinculado · '+money(gross/100)+' · '+(withFee.length===linked.length
        ? 'Comisiones '+money(fees/100)+' · Neto '+money((gross-fees)/100)
        : withFee.length+' de '+linked.length+' cobros con comisión informada') : '';
    const selections=new Map([...listing.querySelectorAll('select')].map(select=>[select.dataset.stripeInvoice,select.value]));
    const pending=rows.filter(row=>!stripeAlreadyApplied(row,state.payments));
    listing.innerHTML=pending.length ? pending.map(row=>{
      const key=stripePaymentKey(row);
      const candidates=state.invoices.filter(invoice=>!invoice.voidedAt &&
        !/^(pagad[ao]|borrador|cancelad[ao]|anulad[ao])$/i.test(String(invoice.status||'').trim()) &&
        stripeInvoiceBalance(invoice,state.payments)>=row.amount)
        .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
      const references=candidates.filter(invoice=>row.invoiceNumber && stripeReference(invoice.number)===row.invoiceNumber);
      const selected=selections.get(key)||(references.length===1 ? references[0].id : '');
      return `<article class="row-card"><div class="top"><strong>${money(row.amount/100)}</strong><span>${esc(row.date)}</span></div>
        <p>${row.verified?'Presencial verificado en Stripe':row.method==='card_present'?'Presencial · CSV de Stripe':'Importado del CSV de Stripe'} · ${esc(row.chargeId||row.intentId)}</p>
        <p>${row.fee===null?'Comisión no informada':'Comisión '+money(row.fee/100)+' · Neto '+money((row.amount-row.fee)/100)}</p>
        <label>Factura<select data-stripe-invoice="${esc(key)}"><option value="">Selecciona una factura</option>${candidates.map(invoice=>
          `<option value="${esc(invoice.id)}" ${invoice.id===selected?'selected':''}>${esc(invoice.number)} · ${esc(invoice.clientName||'Cliente')} · ${money(stripeInvoiceBalance(invoice,state.payments)/100)}</option>`).join('')}</select></label>
        <button type="button" data-stripe-apply="${esc(key)}" ${candidates.length?'':'disabled'}>Aplicar pago</button></article>`;
    }).join('') : '<p class="muted">Sin cobros de Stripe pendientes de vincular.</p>';
  }

  function merge(incoming){
    for(const row of incoming){
      const index=rows.findIndex(current=>(row.intentId && current.intentId===row.intentId)
        || (row.chargeId && current.chargeId===row.chargeId));
      if(index<0)rows.push(row);
      else if(row.verified || !rows[index].verified)rows[index]=row;
    }
    rows.sort((a,b)=>b.date.localeCompare(a.date));
    render();
  }

  async function apply(row,invoiceId){
    const owner=auth.currentUser?.uid;
    if(!owner)throw Error('Entra en Nexus para vincular el pago.');
    const paymentCollection=collection(db,'users',owner,'payments');
    const invoiceRef=doc(db,'users',owner,'invoices',invoiceId);
    const paymentRef=doc(paymentCollection,stripePaymentKey(row));
    const result=await runTransaction(db,async tx=>{
      const invoiceSnapshot=await tx.get(invoiceRef);
      if(!invoiceSnapshot.exists())throw Error('La factura ya no existe.');
      if((await tx.get(paymentRef)).exists())throw Error('Este pago de Stripe ya está registrado.');
      const snapshot=await getDocsFromServer(paymentCollection);
      const payments=snapshot.docs.map(record=>({...record.data(),id:record.id}));
      const invoice={...invoiceSnapshot.data(),id:invoiceId};
      const problem=stripeCanApply(invoice,row,payments);
      if(problem)throw Error(problem);
      const status=stripeInvoiceBalance(invoice,payments)===row.amount?'Pagada':'Parcial';
      const payment={
        invoiceId,invoiceNumber:invoice.number||'',date:row.date,amount:row.amount/100,method:'Stripe',
        note:row.verified?'Pago presencial verificado por Stripe':'Pago conciliado con el CSV de Stripe',
        sourceType:'stripe-reconciliation',stripeChargeId:row.chargeId,stripePaymentIntent:row.intentId,
        stripeFeeCents:row.fee,stripeVerified:row.verified,createdAt:serverTimestamp()
      };
      tx.set(paymentRef,payment);
      tx.update(invoiceRef,{status,paymentMethod:'Stripe',updatedAt:serverTimestamp()});
      return {payment,status};
    });
    if(auth.currentUser?.uid!==owner)return;
    if(!state.payments.some(payment=>payment.id===paymentRef.id))state.payments.push({...result.payment,id:paymentRef.id});
    state.invoices=state.invoices.map(invoice=>invoice.id===invoiceId ? {...invoice,status:result.status} : invoice);
    refresh();
    render();
  }

  async function sync(){
    const account=auth.currentUser;
    if(syncing || !account)return;
    syncing=true;syncButton.disabled=true;
    notice.textContent='Consultando Stripe…';
    try{
      const token=await account.getIdToken();
      const endpoint='https://us-central1-'+projectId+'.cloudfunctions.net/oasisStripeTapPayments';
      const response=await fetch(endpoint,{
        method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({data:{}}),signal:AbortSignal.timeout(50000)
      });
      if(!response.ok)throw Error('No se pudo conectar con Stripe.');
      const {result}=await response.json();
      if(auth.currentUser?.uid!==account.uid)return;
      merge(result.rows);
      let matched=0;
      for(const row of result.rows){
        if(auth.currentUser?.uid!==account.uid)return;
        if(!row.verified || !row.invoiceNumber || stripeAlreadyApplied(row,state.payments))continue;
        const invoices=state.invoices.filter(invoice=>stripeReference(invoice.number)===row.invoiceNumber);
        if(invoices.length!==1 || stripeCanApply(invoices[0],row,state.payments))continue;
        try{await apply(row,invoices[0].id);matched++;}
        catch(error){console.warn('Cobro Stripe pendiente de revisión.',error.code||'manual-review');}
      }
      notice.textContent=result.rows.length+' cobros presenciales encontrados · '+matched+' vinculados automáticamente.'
        +(result.hasMore?' La consulta llegó al límite de resultados.':'');
    }catch(error){
      if(auth.currentUser?.uid===account.uid)notice.textContent='Sincronización directa no disponible. Puedes conciliar desde un CSV exportado de Stripe.';
    }finally{syncing=false;syncButton.disabled=false;}
  }

  syncButton.addEventListener('click',sync);
  panel.addEventListener('toggle',render);
  $('mStripeCsv').addEventListener('change',async event=>{
    const file=event.target.files[0],owner=auth.currentUser?.uid;
    event.target.value='';
    if(!file || !owner)return;
    try{
      if(file.size>5*1024*1024)throw Error('Usa un archivo de hasta 5 MB.');
      const imported=readStripeCsv(await file.text());
      if(auth.currentUser?.uid!==owner)return;
      merge(imported);
      notice.textContent=imported.length
        ? imported.length+' cobros encontrados. Elige la factura de cada pago que quieras aplicar.'
        : 'El archivo no contiene cobros válidos en dólares para vincular.';
    }catch(error){if(auth.currentUser?.uid===owner)notice.textContent=error.message;}
  });
  listing.addEventListener('click',async event=>{
    const button=event.target.closest('[data-stripe-apply]');
    if(!button || button.disabled)return;
    const row=rows.find(payment=>stripePaymentKey(payment)===button.dataset.stripeApply);
    const select=button.previousElementSibling.querySelector('select');
    if(!row || !select.value){notice.textContent='Selecciona una factura.';return;}
    const owner=auth.currentUser?.uid;
    button.disabled=true;
    try{
      await apply(row,select.value);
      if(auth.currentUser?.uid===owner)notice.textContent='Cobro aplicado a la factura.';
    }catch(error){
      if(auth.currentUser?.uid===owner)notice.textContent='No se pudo aplicar el cobro. '+(error.code?'Verifica la conexión y vuelve a intentarlo.':error.message);
    }finally{button.disabled=false;}
  });
  return {render,reset(){rows=[];listing.replaceChildren();notice.textContent='';panel.open=false;}};
}
