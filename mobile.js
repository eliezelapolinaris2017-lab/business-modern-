import { rewardsState, rewardsAsk, rewardsDashboard } from './oasis-rewards.js?v=1';
import { parseServiceRequest, exportServiceRequest, serviceRequestNotes, findRequestClient, requestPhone, acceptedOasisRewards } from './service-request-import.js?v=2';
import { inventoryQuantity, inventoryCents, consumeStock } from './inventory.js?v=1';
import {invoicePaymentFilter} from './cash-ledger.js?v=130';
import { maintenanceReminder } from './client-outreach.js?v=149';
import { laborOptions } from './invoice-labor.js?v=5';
import { laborToday, renderInvoiceLabor } from './labor-report.js?v=3';
import { shortDocumentLink } from './document-links.js?v=132';
import { nextInvoiceNumber } from './invoice-number.js?v=132';
import { searchClients, normalizeClientSearch } from './client-search.js?v=126';
import { createViewMemory } from './ui-context.js?v=124';
import { createPortalSyncScheduler } from './portal-sync.js?v=121';
import { buildClientPortalPayload } from './client-portal-data.js?v=118';
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, getDocsFromServer, setDoc, addDoc, updateDoc, deleteDoc, onSnapshot, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const APP_VERSION = 'v153';
let importedRequest = null;
let deferredInstallPrompt = null;
let updateWaiting = null;
let currentFilter = 'all';
let currentDocId = null;
let invoiceLines = [];
let invoiceMaterials = [];
let mobileInventory = [];
let mobileInventoryMessage = 'Cargando existencias…';
let lastCreatedInvoiceId = null;
let editingInvoiceId = null;
let invoiceSaving = false;
let mobileInvoiceListLimit=40;
let invoiceEditReturnView=null;
let openInvoiceOnSignIn = new URLSearchParams(location.search).get('abrir') === 'factura';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
const money = n => Number(n || 0).toLocaleString('es-PR', { style: 'currency', currency: 'USD' });
const esc = v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));
const today = () => new Date().toISOString().slice(0, 10);
const plusDays = n => { const d = new Date(); d.setDate(d.getDate() + Number(n || 0)); return d.toISOString().slice(0, 10); };
const plusMonths = (date, months = 6) => { const d = new Date((date || today()) + 'T12:00:00'); d.setMonth(d.getMonth() + Number(months || 6)); return d.toISOString().slice(0, 10); };

let unsub = [];
let state = { profile:null, clients:[], services:[], quotes:[], followups:[], invoices:[], payments:[], assets:[], contracts:[] };
const COLS = ['clients', 'services', 'quotes', 'followups', 'invoices', 'payments', 'assets', 'contracts'];
function uid(){ return auth.currentUser?.uid || ''; }
function colRef(c){ return collection(db, 'users', uid(), c); }
function docRef(c, id){ return doc(db, 'users', uid(), c, id); }
function clientBy(id){ return state.clients.find(c => c.id === id) || {}; }
function taxRate(){ const inv=state.invoices.find(i=>i.id===editingInvoiceId);return Number(inv?.taxPercent ?? state.profile?.tax ?? 11.5)/100; }
function invoicePaid(inv){ return state.payments.filter(p => p.invoiceId === inv.id).reduce((a, p) => a + Number(p.amount || 0), 0); }
function invoicePaymentMethods(inv){ return [...new Set(state.payments.filter(p => p.invoiceId === inv.id).map(p => String(p.method || '').trim()).filter(Boolean))]; }
function invoicePaymentTerms(inv, fallback='Pago según acuerdo.'){ const methods=invoicePaymentMethods(inv); if(!methods.length) return fallback; return `${methods.length>1?'Métodos de pago':'Método de pago'}: ${methods.join(', ')}.`; }
function invoiceBalance(inv){ return Math.max(0, Number(inv.total || 0) - invoicePaid(inv)); }
function invoiceStatus(inv){ const bal = invoiceBalance(inv), paid = invoicePaid(inv); if(inv.voidedAt || String(inv.status||'') === 'Cancelada') return 'Cancelada'; if(String(inv.status||'') === 'Borrador') return 'Borrador'; if(bal <= 0 || String(inv.status||'') === 'Pagada') return 'Pagada'; if(inv.dueDate && inv.dueDate < today()) return 'Vencida'; return paid > 0 ? 'Parcial' : 'Pendiente'; }
function statusBadge(status){ const s = String(status || 'Pendiente'); const cls = s === 'Pagada' || s === 'Completado' ? 'ok' : (s === 'Vencida' || s === 'Urgente' || s === 'Vencido' ? 'danger' : (s === 'Próximo' || s === 'Parcial' || s === 'Pendiente' ? 'warn' : '')); return `<span class="badge ${cls}">${esc(s)}</span>`; }
function sorted(arr, key='date'){ return [...(arr || [])].sort((a,b) => String(b[key] || '').localeCompare(String(a[key] || ''))); }
function phoneLink(c){ const raw = String(c.phone || c.whatsapp || '').replace(/\D/g, ''); if(!raw) return ''; const normalized = raw.length === 10 ? '1' + raw : raw.replace(/^1?/, '1'); return `https://wa.me/${normalized}`; }
function isStandalone(){ return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; }
function isIOS(){ return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function isIOSPWA(){ return isIOS() && isStandalone(); }
function sleep(ms){ return new Promise(resolve => setTimeout(resolve, ms)); }
function setSync(text){ const el = $('mobileSync'); if(el) el.textContent = text; }
function showMobileNotice(message, type='info'){
  let box = document.querySelector('.mobile-notice');
  if(!box){ box = document.createElement('div'); box.className = 'mobile-notice'; document.body.appendChild(box); }
  box.className = 'mobile-notice ' + type;
  box.textContent = message;
  clearTimeout(showMobileNotice._t);
  showMobileNotice._t = setTimeout(() => { box?.remove(); }, 4200);
}
function firebaseMessage(err){
  const code = String(err?.code || '');
  if(code.includes('permission-denied')) return 'Firebase bloqueó el guardado. Publica firestore.rules actualizado y vuelve a intentar.';
  if(code.includes('unavailable')) return 'Sin conexión estable. Revisa internet y sincroniza nuevamente.';
  return err?.message || 'No se pudo guardar.';
}

function newLine(description='', qty=1, price=0, discount=0, taxable=true){ return { id:'ln_' + Date.now() + '_' + Math.random().toString(16).slice(2), description, qty:Number(qty||1), price:Number(price||0), discount:Number(discount||0), taxable }; }
function ensureLines(){ if(!invoiceLines.length && !invoiceMaterials.some(line=>line.bill)) invoiceLines = [newLine()]; }
function isDiscountLine(l){ return !l.inventoryItemId && Number(l.price) === 0 && l.taxable === false; }
function lineNet(l){ if(isDiscountLine(l)) return -Math.max(0, Number(l.discount)||0); return Math.max(0, (Number(l.qty||0) * Number(l.price||0)) - Number(l.discount||0)); }
function billedInventoryLines(){
  return invoiceMaterials.filter(line=>line.bill).map(line=>({
    description:line.name, qty:line.used/1000, price:line.price/100,
    discount:0, taxable:true, inventoryItemId:line.id
  }));
}
function invoiceCalc(){ const lines = [...invoiceLines, ...billedInventoryLines()]; const subtotal = lines.reduce((a,l)=>a + Number(l.qty||0)*Number(l.price||0), 0); const discount = lines.reduce((a,l)=>a + Number(l.discount||0), 0); const taxableBase = lines.filter(l=>l.taxable !== false).reduce((a,l)=>a + lineNet(l), 0); const ivu = taxableBase * taxRate(); const total = Math.max(0, subtotal - discount + ivu); return { subtotal, discount, ivu, total }; }
function cleanPayload(obj){
  return Object.fromEntries(Object.entries(obj).filter(([,v]) => v !== undefined));
}

function setupPwaInstall(){
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstallPrompt = e; renderSyncDetails(); });
  window.addEventListener('online', () => { setSync('Online · sincronizando'); renderSyncDetails(); });
  window.addEventListener('offline', () => { setSync('Offline · datos en caché'); renderSyncDetails(); });
  if('serviceWorker' in navigator){
    navigator.serviceWorker.ready.then(reg => {
      updateWaiting = reg.waiting || null;
      if(updateWaiting) showUpdateToast();
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        if(!worker) return;
        worker.addEventListener('statechange', () => { if(worker.state === 'installed' && navigator.serviceWorker.controller){ updateWaiting = worker; showUpdateToast(); } });
      });
    }).catch(()=>{});
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if(refreshing) return; refreshing = true; location.reload(); });
  }
}
function showUpdateToast(){
  if(document.querySelector('.update-toast')) return;
  const box = document.createElement('div');
  box.className = 'update-toast';
  box.innerHTML = '<span>Nueva versión móvil disponible.</span><button type="button" id="applyUpdateBtn">Actualizar</button>';
  document.body.appendChild(box);
}
function applyWaitingUpdate(){ if(updateWaiting) updateWaiting.postMessage({ type:'SKIP_WAITING' }); else location.reload(); }

const viewMemory=createViewMemory({getView:()=>document.querySelector('.mobile-view.active')?.id,getRoot:()=>document.querySelector('.mobile-view.active')});
let documentOrigin=null;
function switchTab(id){
  if (!document.getElementById(id)?.classList.contains('mobile-view')) return;
  viewMemory.save();
  const titles = {mDashboard:'Tu operación en la calle',mServices:'Trabajos pendientes',mInvoice:'Nueva factura',mInvoices:'Facturas',mClients:'Clientes',mFollowups:'Seguimientos',mHistory:'Historial',mSync:'Aplicación y sincronización',mMore:'Más herramientas',mAgenda:'Agenda de trabajo',mReceivable:'Cuentas por cobrar',mCalculator:'Calculadora de precio',mLabor:'Ganancias de labor'};
  document.querySelector('.mobile-top p').textContent = titles[id] || 'Nexus Mobile';
  document.querySelectorAll('.mobile-tabs button').forEach(b => {
    const selected = b.dataset.tab === id || (b.dataset.tab === 'mMore' && ['mFollowups','mHistory','mSync','mAgenda','mReceivable','mCalculator','mLabor'].includes(id));
    b.setAttribute('aria-current', selected ? 'page' : 'false');
  });
  document.querySelectorAll('.mobile-view').forEach(v => v.classList.toggle('active', v.id === id));
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
  if(id==='mLabor')renderInvoiceLabor($('mLabor'),state.invoices,laborToday(),money,esc,invoiceStatus,openInvoiceDoc);
  viewMemory.recall();
}

document.addEventListener('click', async e => {
  const tab = e.target.closest('[data-tab]'); if(tab){ if(tab.dataset.tab==='mInvoice'&&editingInvoiceId)resetMobileInvoiceEditor();switchTab(tab.dataset.tab); return; }
  const invClient = e.target.closest('[data-new-invoice-client]'); if(invClient){ startInvoiceForClient(invClient.dataset.newInvoiceClient); return; }
  if(e.target.closest('#mClearClient')){ $('mClientForm')?.reset(); importedRequest=null; return; }
  const f = e.target.closest('[data-follow-filter]'); if(f){ currentFilter = f.dataset.followFilter; document.querySelectorAll('[data-follow-filter]').forEach(b => b.classList.toggle('active', b === f)); renderFollowups(); return; }
  const complete = e.target.closest('[data-complete-follow]'); if(complete){ await completeFollowup(complete.dataset.completeFollow); return; }
  const del = e.target.closest('[data-delete-follow]'); if(del && confirm('¿Borrar seguimiento?')){ await deleteDoc(docRef('followups', del.dataset.deleteFollow)); return; }
  if(e.target.closest('#mLoadMoreInvoices')){mobileInvoiceListLimit+=40;renderMobileInvoiceList();return;}
  const editInv=e.target.closest('[data-edit-invoice]');if(editInv){editMobileInvoice(editInv.dataset.editInvoice);return;}
  if(e.target.closest('#mCancelInvoiceEdit')){const back=invoiceEditReturnView;resetMobileInvoiceEditor();if(back)switchTab(back);return;}
  const shareInv = e.target.closest('[data-share-invoice]'); if(shareInv){ shareInvoice(shareInv.dataset.shareInvoice); return; }
  const pay = e.target.closest('[data-mark-paid]'); if(pay){ await markInvoicePaid(pay.dataset.markPaid); return; }
  const view = e.target.closest('[data-view-invoice]'); if(view){ openInvoiceDoc(view.dataset.viewInvoice); return; }
  const st = e.target.closest('[data-invoice-status]'); if(st){ setInvoiceStatus(st.dataset.invoiceStatus); return; }
  if(e.target.closest('#mAddDiscount')){ invoiceLines.push(newLine('Descuento',1,0,0,false)); renderInvoiceLines(); $('mInvoiceLines')?.lastElementChild?.scrollIntoView({block:'center',behavior:'smooth'}); return; }
  if(e.target.closest('#mAddLabor')){
    const lastLine = invoiceLines.at(-1);
    const empty = lastLine && !lastLine.description.trim() && lastLine.price === 0 &&
      lastLine.discount === 0 && lastLine.qty === 1 && lastLine.taxable && !lastLine.laborCategory;
    const line = empty ? lastLine : newLine();
    line.requiresLabor = true;
    if(!empty) invoiceLines.push(line);
    renderInvoiceLines();
    $('mInvoiceLines').lastElementChild.querySelector('[data-line-field="laborCategory"]').focus();
    return;
  }
  if(e.target.closest('#mAddRewards')){
    try{
      if(editingInvoiceId)throw Error('Usa esta opción en una factura nueva.');
      const c=clientBy($('mInvClient').value),s=rewardsState(c,state.invoices,state.payments,rewardsToday());
      if(invoiceLines.some(l=>String(l.description||'').startsWith('Oasis Rewards ·')))throw Error('Ya añadiste las partidas de fidelidad.');
      const lines=rewardsAsk(s);if(!lines.length)return;
      invoiceLines=invoiceLines.filter(l=>String(l.description||'').trim()||Number(l.price));
      invoiceLines.push(...lines.map(l=>({...newLine(l.description,l.qty,l.price),laborCategory:l.laborCategory})));
      $('mInvType').value='Mantenimiento';renderInvoiceLines();
    }catch(err){showMobileNotice(err.message,'warn');}
    return;
  }
  const add = e.target.closest('#mAddLine'); if(add){ invoiceLines.push(newLine('',1,0)); renderInvoiceLines(); return; }
  const rm = e.target.closest('[data-remove-line]'); if(rm){ invoiceLines = invoiceLines.filter(l => l.id !== rm.dataset.removeLine); ensureLines(); renderInvoiceLines(); return; }
  const removeMaterial=e.target.closest('[data-remove-invoice-material]');
  if(removeMaterial){
    invoiceMaterials=invoiceMaterials.filter(line=>line.id!==removeMaterial.dataset.removeInvoiceMaterial);
    renderMobileInventoryPicker();renderMobileInventoryLines();renderInvoiceLines();return;
  }
  const draft = e.target.closest('#mSaveDraft'); if(draft){ await saveInvoice('Borrador'); return; }
  const preview = e.target.closest('#mPreviewInvoice'); if(preview){ openInvoiceDoc(null, buildInvoicePreviewObject('Vista previa')); return; }
  const last = e.target.closest('#mViewLastDoc'); if(last){ if(lastCreatedInvoiceId) openInvoiceDoc(lastCreatedInvoiceId); else openInvoiceDoc(null, buildInvoicePreviewObject('Vista previa')); return; }
  if(e.target.id === 'mCloseDoc'){ closeDoc(); return; }
  if(e.target.id === 'mPrintDoc'){ printCurrentDoc(); return; }
  if(e.target.id === 'mShareDoc'){ shareCurrentDoc(); return; }
  if(e.target.id === 'applyUpdateBtn'){ applyWaitingUpdate(); return; }
});

document.addEventListener('input', e => {
  const row = e.target.closest('[data-line-row]');
  if(row){ updateLineFromRow(row); renderSummary(); return; }
});

document.addEventListener('change', e => {
  const row = e.target.closest('[data-line-row]');
  if(row){ updateLineFromRow(row); renderSummary(); return; }
});

$('mobileAuthForm')?.addEventListener('submit', async e => {
  e.preventDefault(); $('mobileAuthMsg').textContent = 'Conectando…';
  try { await signInWithEmailAndPassword(auth, $('mobileEmail').value, $('mobilePassword').value); $('mobileAuthMsg').textContent = ''; }
  catch(err){ $('mobileAuthMsg').textContent = err.message || 'No se pudo entrar.'; }
});
$('mobileLogout')?.addEventListener('click', () => signOut(auth));
$('mForceReload')?.addEventListener('click', async () => {
  if('serviceWorker' in navigator){ const reg = await navigator.serviceWorker.getRegistration().catch(()=>null); await reg?.update?.().catch(()=>{}); if(reg?.waiting){ updateWaiting = reg.waiting; applyWaitingUpdate(); return; } }
  location.reload();
});
$('mClientSearch')?.addEventListener('input', renderClients);
$('mRequestImportReview')?.addEventListener('click', reviewMobileRequest);
$('mRequestImportText')?.addEventListener('input',()=>{
  $('mRequestImportStatus').textContent='';
  $('mRequestImportExport').hidden=true;
});
$('mRequestImportFile')?.addEventListener('change',async event=>{
  const file=event.target.files[0];
  event.target.value='';
  if(!file)return;
  try{
    if(file.size>64000)throw Error('El archivo excede el tamaño permitido.');
    $('mRequestImportText').value=await file.text();
    reviewMobileRequest();
  }catch(error){$('mRequestImportStatus').textContent=error.message;}
});
$('mRequestImportExport')?.addEventListener('click',()=>{
  const data=parseServiceRequest($('mRequestImportText').value);
  const url=URL.createObjectURL(new Blob([exportServiceRequest(data)],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='solicitud-oasis.txt';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
});
$('mClientForm')?.addEventListener('submit', saveMobileClient);
$('mHistorySearch')?.addEventListener('input', renderHistory);
$('mRefreshInvoices')?.addEventListener('click', () => renderAll());
$('mInstallBtn')?.addEventListener('click', async () => {
  if(deferredInstallPrompt){ deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice.catch(()=>{}); deferredInstallPrompt = null; renderSyncDetails(); return; }
  alert('En iPhone/iPad: abre Safari, toca Compartir y selecciona Añadir a pantalla de inicio.');
});
$('mInvoiceInventorySearch')?.addEventListener('input',renderMobileInventoryPicker);
$('mInvoiceInventoryPicker')?.addEventListener('keydown',event=>{
  if(event.key==='Enter' && event.target.matches('input'))event.preventDefault();
});
$('mInvoiceInventoryMode')?.addEventListener('change',toggleMobileInventoryPrice);
$('mInvoiceInventoryAdd')?.addEventListener('click',addMobileInvoiceMaterial);
$('mInvoiceForm')?.addEventListener('submit', async e => { e.preventDefault(); await saveInvoice($('mInvStatus')?.value || 'Pendiente'); });
$('mFollowupForm')?.addEventListener('submit', saveMobileFollowup);

async function saveMobileFollowup(e){
  e.preventDefault();
  const form = e.currentTarget || e.target;
  const btn = form.querySelector('button[type="submit"]');
  const clientId = $('mFollowClient')?.value || '';
  const c = clientBy(clientId);
  if(!c.id){ showMobileNotice('Selecciona un cliente antes de guardar el seguimiento.', 'warn'); alert('Selecciona cliente.'); return; }
  const title = String($('mFollowTitle')?.value || '').trim();
  if(!title){ showMobileNotice('Escribe el asunto del seguimiento.', 'warn'); return; }
  const dueDate = $('mFollowDue')?.value || plusMonths(today(), 6);
  const intervalMonths = Math.max(0, Number($('mFollowInterval')?.value || 6));
  const payload = cleanPayload({
    clientId:c.id,
    clientName:c.name || '',
    clientPhone:c.phone || c.whatsapp || '',
    type:$('mFollowType')?.value || 'Mantenimiento',
    title,
    date:dueDate,
    dueDate,
    nextDate:dueDate,
    intervalMonths,
    status:'Programado',
    priority:$('mFollowPriority')?.value || 'Normal',
    channel:'WhatsApp',
    note:'',
    sourceType:'mobile',
    sourceId:'',
    createdByUid:uid(),
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  });
  try{
    if(btn){ btn.disabled = true; btn.textContent = 'Guardando…'; }
    const ref = await addDoc(colRef('followups'), payload);
    state.followups = [{ id:ref.id, ...payload }, ...state.followups.filter(x => x.id !== ref.id)];
    form.reset();
    renderSelects();
    renderFollowups();
    renderDashboard();
    renderHistory();
    renderSyncDetails();
    setSync('Seguimiento guardado · sincronizando');
    showMobileNotice('Seguimiento guardado correctamente.', 'ok');
  }catch(err){
    console.error('Error guardando seguimiento móvil:', err);
    setSync('Error al guardar seguimiento');
    showMobileNotice(firebaseMessage(err), 'danger');
    alert(firebaseMessage(err));
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = 'Guardar seguimiento'; }
  }
}


setupPwaInstall();
onAuthStateChanged(auth, async user => {
  unsub.forEach(fn => fn()); unsub = [];
  mobilePortalPublisher.reset();mobilePortalLoaded.clear();
  COLS.forEach(c=>state[c]=[]);
  clearMobileRequest();
  $('mClientForm').reset();
  mobileInventory=[];
  mobileInventoryMessage='Cargando existencias…';
  resetMobileInvoiceEditor();
  if(!user){ $('mobileAuth').classList.remove('hidden'); $('mobileApp').classList.add('hidden'); return; }
  $('mobileAuth').classList.add('hidden'); $('mobileApp').classList.remove('hidden');
  await loadProfile(); if(uid()!==user.uid)return; ensureLines(); renderInvoiceLines();
  if(openInvoiceOnSignIn){
    openInvoiceOnSignIn=false;
    switchTab('mInvoice');
  }
  unsub.push(onSnapshot(colRef('inventory'),snap=>{
    if(uid()!==user.uid)return;
    mobileInventory=snap.docs.map(d=>({...d.data(),id:d.id}))
      .filter(stock=>!stock.archivedAt && stock.units>0)
      .sort((a,b)=>a.name.localeCompare(b.name,'es'));
    mobileInventoryMessage='';
    renderMobileInventoryPicker();
  },error=>{
    if(uid()!==user.uid)return;
    mobileInventory=[];
    mobileInventoryMessage='Inventario no disponible. '+firebaseMessage(error);
    renderMobileInventoryPicker();
  }));
  COLS.forEach(c => unsub.push(onSnapshot(colRef(c), snap => { if(uid()!==user.uid)return;state[c] = snap.docs.map(d => ({ id:d.id, ...d.data() })); mobilePortalLoaded.add(c);mobilePortalPublisher.observe(c,state[c]);mobilePortalPublisher.flush();renderAll(); setSync('Sincronizado'); }, () => setSync('Error sync'))));
});

async function loadProfile(){
  const ref = doc(db, 'users', uid()); const snap = await getDoc(ref);
  state.profile = snap.exists() ? snap.data() : { businessName:'Nexus Business', tax:'11.5' };
  $('mobileBusiness').textContent = state.profile.businessName || 'Nexus Business';
  if($('mCalcTax')){$('mCalcTax').value=String(state.profile.tax??11.5);calculateMobilePrice();}
}
function renderAll(){return viewMemory.preserve(()=>renderAllContent());}
function renderAllContent(){ renderServices(); renderSelects(); renderDashboard(); renderInvoices(); renderFollowups(); renderClients(); renderHistory(); renderSyncDetails(); renderSummary(); renderMobileTools(); if($('mLabor').classList.contains('active'))renderInvoiceLabor($('mLabor'),state.invoices,laborToday(),money,esc,invoiceStatus,openInvoiceDoc); }
function renderSelects(){
  const opts = state.clients.map(c => `<option value="${esc(c.id)}">${esc(c.name || 'Cliente')}</option>`).join('');
  const editingInvoice=state.invoices.find(inv=>inv.id===editingInvoiceId);
  for(const id of ['mInvClient','mFollowClient']){
    const select=$(id);
    if(!select)continue;
    const selectedId=select.value;
    select.innerHTML=`<option value="">Seleccionar cliente</option>${opts}`;
    if(id==='mInvClient' && selectedId && selectedId===editingInvoice?.clientId && !clientBy(selectedId).id){
      select.add(new Option(editingInvoice.clientName||'Cliente de la factura',selectedId));
    }
    select.value=selectedId;
  }
  for(const id of ['mInvClient','mFollowClient']){const selected=clientBy($(id)?.value);if(selected.id&&document.activeElement!==$(id+'Search'))$(id+'Search').value=selected.name||'';}
  if($('mInvDate') && !$('mInvDate').value) $('mInvDate').value = today();
  if($('mInvDue') && !$('mInvDue').value) $('mInvDue').value = plusDays(15);
  if($('mFollowDue') && !$('mFollowDue').value) $('mFollowDue').value = plusMonths(today(), 6);
}
const requestClientFields = {
  name:'mClientName', phone:'mClientPhone', email:'mClientEmail',
  city:'mClientCity', address:'mClientAddress'
};

function clearMobileRequest(){
  importedRequest=null;
  $('mRequestImportText').value='';
  $('mRequestImportFile').value='';
  $('mRequestImportStatus').textContent='';
  $('mRequestImportExport').hidden=true;
  $('mRequestImportPanel').open=false;
}

async function reviewMobileRequest(){
  const status=$('mRequestImportStatus');
  $('mRequestImportExport').hidden=true;
  try{
    const data=parseServiceRequest($('mRequestImportText').value);
    $('mRequestImportExport').hidden=false;
    const existing=findRequestClient(state.clients,data.phone,data.email);
    if(existing){
      $('mClientSearch').value=existing.name||data.phone;
      renderClients();
      status.textContent='Ya existe un cliente con ese contacto: '+(existing.name||'cliente registrado')+'.';
      if(acceptedOasisRewards(data) && !existing.oasisRewards && confirm('¿Registrar la aceptación de Oasis Rewards en el expediente existente de '+(existing.name||'este cliente')+'?')){
        const owner=uid();
        const ref=doc(colRef('clients'),existing.id);
        await runTransaction(db,async tx=>{
          const snap=await tx.get(ref);
          if(!snap.exists() || uid()!==owner)throw Error('El expediente ya no está disponible.');
          const stored=snap.data();
          if(![stored.phone,stored.whatsapp].some(v=>requestPhone(v)===requestPhone(data.phone)))throw Error('Verifica el teléfono antes de vincular la inscripción.');
          if(!stored.oasisRewards)tx.update(ref,{oasisRewards:rewardsEnrollment(),updatedAt:serverTimestamp()});
        });
        status.textContent='Inscripción de Oasis Rewards registrada en el expediente existente.';
      }
      return;
    }
    const inputs=[...Object.values(requestClientFields),'mClientNotes','mClientTag'];
    if(inputs.some(id=>$(id).value) && !confirm('¿Reemplazar los datos que ya escribiste en el formulario de cliente?'))return;
    $('mClientForm').reset();
    for(const [key,id] of Object.entries(requestClientFields))$(id).value=data[key]||'';
    $('mClientNotes').value=serviceRequestNotes(data);
    importedRequest=data;
    $('mNewClientPanel').open=true;
    status.textContent='Revisa los datos y toca Guardar cliente.';
    $('mNewClientPanel').scrollIntoView({block:'start',behavior:'smooth'});
  }catch(error){status.textContent=error.message;}
}

async function addMobileRequestClient(payload){
  const phone=requestPhone(payload.phone);
  if(phone.length!==10)throw Error('Escribe un teléfono válido de 10 dígitos.');
  const clients=colRef('clients');
  const snapshot=await getDocsFromServer(clients);
  const match=findRequestClient(snapshot.docs.map(row=>row.data()),payload.phone,payload.email);
  if(match)throw Error('Ya existe un cliente con ese contacto: '+(match.name||'cliente registrado')+'.');
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(phone));
  const key=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
  const ref=doc(clients,'oasis_'+key);
  await runTransaction(db,async tx=>{
    if((await tx.get(ref)).exists())throw Error('Este contacto ya se importó.');
    tx.set(ref,payload);
  });
  return ref;
}

function rewardsEnrollment(){
  return {program:'Oasis Rewards',termsVersion:'2026-12-07',source:'questionnaire-whatsapp',status:'pending_first_visit',completedVisits:0,acceptedAt:serverTimestamp()};
}

async function saveMobileClient(e){
  e.preventDefault();
  const name = $('mClientName')?.value?.trim();
  if(!name) return alert('Escribe el nombre del cliente.');
  const tag = $('mClientTag')?.value || '';
  const payload = {
    name,
    phone: $('mClientPhone')?.value?.trim() || '',
    email: $('mClientEmail')?.value?.trim() || '',
    city: $('mClientCity')?.value?.trim() || '',
    address: $('mClientAddress')?.value?.trim() || '',
    tags: tag ? [tag] : [],
    notes: $('mClientNotes')?.value?.trim() || '',
    sourceType: importedRequest ? 'oasis-service-request' : 'mobile',
    ...(importedRequest ? {oasisServiceRequest: importedRequest} : {}),
    ...(acceptedOasisRewards(importedRequest) ? {oasisRewards: rewardsEnrollment()} : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  const button=e.target.querySelector('[type=submit]');
  if(button?.disabled)return;
  if(button)button.disabled=true;
  try{
  const importing=Boolean(importedRequest);
  const owner=uid();
  const ref=importing ? await addMobileRequestClient(payload) : await addDoc(colRef('clients'),payload);
  if(uid()!==owner)return;
  e.target.reset();
  setSync('Cliente guardado · sincronizando');
  if(!state.clients.some(c=>c.id===ref.id))state.clients.push({id:ref.id,...payload});
  renderSelects();
  if(importing && !returnClientPicker){
    clearMobileRequest();
    $('mNewClientPanel').open=false;
    $('mClientSearch').value=payload.name;
    renderClients();
    showMobileNotice('Cliente guardado con su solicitud de Oasis.','ok');
    return;
  }
  if(importing)clearMobileRequest();
  switchTab('mInvoice');
  const picker=returnClientPicker||'mInvClient';returnClientPicker=null;
  $('mNewClientPanel').open=false;
  if(picker==='mFollowClient'){switchTab('mFollowups');document.querySelector('.follow-create').open=true;}
  chooseMobileClient(picker,ref.id);
  $(picker+'Search').scrollIntoView({block:'center'});
  }catch(error){showMobileNotice('No se pudo guardar el cliente. '+firebaseMessage(error),'danger');}
  finally{if(button)button.disabled=false;}
}
function startInvoiceForClient(clientId){
  if(editingInvoiceId)resetMobileInvoiceEditor();
  switchTab('mInvoice');
  const sel = $('mInvClient');
  if(sel)chooseMobileClient('mInvClient',clientId||'');
  $('mInvClientSearch')?.scrollIntoView({block:'center'});
}
function setInvoiceStatus(status){
  $('mInvStatus').value = status;
  document.querySelectorAll('[data-invoice-status]').forEach(b => b.classList.toggle('active', b.dataset.invoiceStatus === status));
  renderSummary();
}
function renderMobileInventoryPicker(){
  const picker=$('mInvoiceInventoryPicker');
  if(!picker)return;
  picker.hidden=Boolean(editingInvoiceId);
  if(picker.hidden)return;
  const select=$('mInvoiceInventorySelect');
  const selected=select.value;
  const query=normalizeClientSearch($('mInvoiceInventorySearch').value);
  const matches=mobileInventory.filter(stock=>!invoiceMaterials.some(line=>line.id===stock.id)
    && normalizeClientSearch(stock.name).includes(query));
  select.replaceChildren(new Option('Selecciona un material',''),...matches.map(stock=>
    new Option(stock.name+' · '+stock.units/1000+' '+stock.unit,stock.id)));
  if(matches.some(stock=>stock.id===selected))select.value=selected;
  select.disabled=!matches.length;
  $('mInvoiceInventoryAdd').disabled=!matches.length;
  $('mInvoiceInventoryStatus').textContent=mobileInventoryMessage ||
    (matches.length ? '' : 'No hay materiales disponibles para esta búsqueda.');
}

function toggleMobileInventoryPrice(){
  const bill=$('mInvoiceInventoryMode').value==='bill';
  $('mInvoiceInventoryPriceLabel').hidden=!bill;
  $('mInvoiceInventoryPrice').disabled=!bill;
}

function renderMobileInventoryLines(materials=invoiceMaterials){
  $('mInvoiceInventoryLines').innerHTML=materials.map(line=>`
    <div class="invoice-line">
      <div class="line-head"><b>${esc(line.name)}</b>${editingInvoiceId ? '' :
        `<button type="button" data-remove-invoice-material="${esc(line.id)}">Quitar</button>`}</div>
      <small>${line.used/1000} ${esc(line.unit)} · ${line.bill ? 'Cobrado por separado' : 'Costo interno'}</small>
      <div class="line-footer"><span>Costo: ${money(line.cost/100)}</span>${line.bill ?
        `<b>Venta sin IVU: ${money(line.price*line.used/100000)}</b>` : ''}</div>
    </div>`).join('');
}

function addMobileInvoiceMaterial(){
  const message=$('mInvoiceInventoryStatus');
  try{
    const stock=mobileInventory.find(row=>row.id===$('mInvoiceInventorySelect').value);
    if(!stock || invoiceMaterials.some(line=>line.id===stock.id))throw Error('Selecciona un material disponible.');
    const used=inventoryQuantity($('mInvoiceInventoryQty').value);
    const bill=$('mInvoiceInventoryMode').value==='bill';
    const price=bill?inventoryCents($('mInvoiceInventoryPrice').value):0;
    const {cost}=consumeStock(stock,used);
    invoiceMaterials.push({id:stock.id,name:stock.name,unit:stock.unit,used,cost,bill,price,received:0,unitCost:0});
    const [onlyLine]=invoiceLines;
    if(bill && invoiceLines.length===1 && !onlyLine.description.trim() && !onlyLine.price &&
      !onlyLine.discount && !onlyLine.requiresLabor && !onlyLine.laborCategory)invoiceLines=[];
    $('mInvoiceInventorySearch').value='';
    $('mInvoiceInventoryQty').value='1';
    $('mInvoiceInventoryPrice').value='';
    renderMobileInventoryPicker();renderMobileInventoryLines();renderInvoiceLines();
    message.textContent='Material añadido a la factura.';
  }catch(error){message.textContent=error.message;}
}

function renderInvoiceLines(){
  ensureLines();
  const box = $('mInvoiceLines'); if(!box) return;
  box.innerHTML = invoiceLines.map((l, idx) => `
    <div class="invoice-line" data-line-row="${esc(l.id)}">
      <div class="line-head"><span>${isDiscountLine(l) ? 'Descuento' : 'Línea ' + (idx + 1)}</span>${l.inventoryItemId ? '' : `<button class="danger" data-remove-line="${esc(l.id)}" type="button">Borrar</button>`}</div>
      ${isDiscountLine(l)||l.inventoryItemId ? '' : `<label>Tipo de labor${l.requiresLabor ? ' *' : ''}<select data-line-field="laborCategory" ${l.requiresLabor ? 'required' : ''}>${laborOptions(l.laborCategory, l.requiresLabor ? 'Selecciona el tipo de labor' : 'Materiales u otros cargos')}</select></label>`}
      <label>Descripción *<textarea data-line-field="description" rows="2" maxlength="220" placeholder="Ej. Mantenimiento preventivo 6 meses" required>${esc(l.description)}</textarea></label>
      ${isDiscountLine(l) ? `<label>Importe a descontar ($)<input data-line-field="discount" type="number" min="0" step="0.01" value="${esc(l.discount)}" /></label><small>Se resta del total. No lo añadas si el depósito ya está registrado como pago.</small>` : `<div class="three-col">
        <label>Cant.<input data-line-field="qty" type="number" min="${l.inventoryItemId ? "0.001" : "1"}" step="${l.inventoryItemId ? "0.001" : "1"}" ${l.inventoryItemId ? "readonly" : ""} value="${esc(l.qty)}" /></label>
        <label>Precio<input data-line-field="price" type="number" min="0" step="0.01" value="${esc(l.price)}" /></label>
        <label>Desc.<input data-line-field="discount" type="number" min="0" step="0.01" value="${esc(l.discount)}" /></label>
      </div>`}
      <div class="line-footer">${isDiscountLine(l) ? '<span>Se resta del total</span>' : `<label class="tax-check"><input data-line-field="taxable" type="checkbox" ${l.taxable === false ? '' : 'checked'} /> Aplica IVU</label>`}<b>${money(lineNet(l) + (l.taxable === false ? 0 : lineNet(l) * taxRate()))}</b></div>
    </div>`).join('');
  renderSummary();
}
function updateLineFromRow(row){
  const id = row.dataset.lineRow;
  const l = invoiceLines.find(x => x.id === id); if(!l) return;
  row.querySelectorAll('[data-line-field]').forEach(el => {
    const f = el.dataset.lineField;
    if(f === 'taxable') l[f] = el.checked;
    else if(['qty','price','discount'].includes(f)) l[f] = Number(el.value || 0);
    else l[f] = el.value;
  });
}
function renderSummary(){
  const c = invoiceCalc();
  if($('mInvSubtotal')) $('mInvSubtotal').textContent = money(c.subtotal);
  if($('mInvDiscountTotal')) $('mInvDiscountTotal').textContent = money(c.discount);
  if($('mInvTax')) $('mInvTax').textContent = money(c.ivu);
  if($('mInvTotal')) $('mInvTotal').textContent = money(c.total);
  const status = $('mInvStatus')?.value || 'Pendiente';
  if($('mInvStatusText')) $('mInvStatusText').textContent = status;
  if($('mInvBalanceText')) $('mInvBalanceText').textContent = `Balance: ${money(Math.max(0,c.total-(editingInvoiceId?invoicePaid(state.invoices.find(i=>i.id===editingInvoiceId)||{}):status==='Pagada'?c.total:0)))}`;
}
function renderDashboard(){
  const month = today().slice(0,7);
  const monthInvoices = state.invoices.filter(i => invoiceStatus(i) !== 'Cancelada' && String(i.date || '').startsWith(month));
  const monthPayments = state.payments.filter(invoicePaymentFilter(state.invoices)).filter(p => String(p.date || '').startsWith(month));
  const invoiced = monthInvoices.reduce((a,i) => a + Number(i.total || 0), 0);
  const paid = monthPayments.reduce((a,p) => a + Number(p.amount || 0), 0);
  const receivable = state.invoices.filter(i => invoiceStatus(i) !== 'Cancelada').reduce((a,i) => a + invoiceBalance(i), 0);
  const overdue = state.invoices.filter(i => invoiceStatus(i) === 'Vencida').reduce((a,i) => a + invoiceBalance(i), 0);
  $('mMonthNet').textContent = money(paid);
  $('mBillingKpis').innerHTML = [['Facturado mes', invoiced], ['Cobrado mes', paid], ['Por cobrar', receivable], ['Vencido', overdue]].map(x => `<div class="metric"><small>${x[0]}</small><b>${money(x[1])}</b></div>`).join('');
  renderInvoiceTypeKpis(monthInvoices);
  const critical = followupRows().filter(f => followStatus(f) !== 'Completado').slice(0,4);
  $('mCriticalFollowups').innerHTML = critical.length ? critical.map(followCard).join('') : '<div class="empty">Sin seguimientos críticos.</div>';
}
function renderInvoiceTypeKpis(monthInvoices){
  const target = $('mTypeKpis'); if(!target) return;
  const grouped = {};
  (monthInvoices || []).forEach(inv => { const key = inv.invoiceType || inv.type || 'Servicio'; if(!grouped[key]) grouped[key] = { count:0, total:0 }; grouped[key].count++; grouped[key].total += Number(inv.total || 0); });
  const preferred = ['Servicio','Mantenimiento','Instalación','Diagnóstico','Cotización','Reparación','Otro'];
  const rows = preferred.filter(k => grouped[k]).concat(Object.keys(grouped).filter(k => !preferred.includes(k)));
  target.innerHTML = rows.length ? rows.map(k => `<div class="type-chip"><small>${esc(k)} · ${grouped[k].count}</small><b>${money(grouped[k].total)}</b></div>`).join('') : '<div class="empty">Sin facturas este mes.</div>';
}
function mobileInvoiceCard(inv,{recent=false}={}){
  const c=clientBy(inv.clientId);
  return `<article class="row-card"><div class="top"><div><h4>${esc(inv.number||'Factura')}</h4><p>${esc(inv.clientName||c.name||'Cliente')}</p></div>${statusBadge(invoiceStatus(inv))}</div><p>${esc(inv.date||'')} · ${esc(inv.serviceTitle||inv.invoiceType||'Servicio')}</p><p>Total <b>${money(inv.total)}</b> · Balance <b>${money(invoiceBalance(inv))}</b></p><div class="actions">${!recent&&inv.status!=='Cancelada'?`<button class="primary" data-edit-invoice="${esc(inv.id)}" type="button">Editar factura</button>`:''}<button data-view-invoice="${esc(inv.id)}" type="button">Ver documento</button>${!recent?`<button data-share-invoice="${esc(inv.id)}" type="button">Compartir</button>`:''}</div></article>`;
}
function renderInvoices(){
  const rows=sorted(state.invoices,'date').slice(0,5);
  $('mInvoiceList').innerHTML=rows.length?rows.map(inv=>mobileInvoiceCard(inv,{recent:true})).join(''):'<div class="empty">No hay facturas recientes.</div>';
  renderMobileInvoiceList();
}
function renderMobileInvoiceList(){
  const box=$('mAllInvoiceList');if(!box)return;
  const query=$('mInvoicesSearch')?.value||'';
  const tokens=normalizeClientSearch(query).split(/[^a-z0-9]+/).filter(Boolean);
  const digits=query.replace(/\D/g,'');
  const status=$('mInvoicesStatus')?.value||'all';
  const rows=sorted(state.invoices,'date').filter(inv=>{
    if(status!=='all' && invoiceStatus(inv)!==status)return false;
    if(digits && /^[\d\s-]+$/.test(query) && String(inv.number||'').replace(/\D/g,'').includes(digits))return true;
    const text=normalizeClientSearch([inv.number,inv.clientName,clientBy(inv.clientId).name,inv.serviceTitle,inv.serviceType,inv.invoiceType].join(' '));
    return tokens.every(token=>text.includes(token));
  });
  $('mInvoicesCount').textContent=`${rows.length} factura${rows.length===1?'':'s'} · ${state.invoices.length} en total`;
  box.innerHTML=rows.length?rows.slice(0,mobileInvoiceListLimit).map(inv=>mobileInvoiceCard(inv)).join(''):'<div class="empty">No hay facturas para esta búsqueda.</div>';
  $('mLoadMoreInvoices').hidden=rows.length<=mobileInvoiceListLimit;
}
function followStatus(f){ if(String(f.status || '') === 'Completado') return 'Completado'; const d = String(f.dueDate || ''); if(d && d < today()) return 'Vencida'; if(d && d <= plusDays(14)) return 'Próximo'; return f.status || 'Programado'; }
function followupRows(){ return [...state.followups].sort((a,b) => String(a.dueDate || '').localeCompare(String(b.dueDate || ''))); }
function mobileIsQuoteFollowup(f){
  const type=String(f?.type||'').toLowerCase();
  const source=String(f?.sourceType||'').toLowerCase();
  const title=String(f?.title||'').toLowerCase();
  return type.includes('cotiz') || source==='quote' || title.includes('cotiz');
}
function mobileFollowupMessage(f,c){
  const name=String(f.clientName||c.name||'').trim();
  if(mobileIsQuoteFollowup(f)){
    const quote=state.quotes.find(q=>q.id===f.sourceId) || {};
    const number=String(f.quoteNumber||quote.number||'').trim();
    const reference=number ? ` ${number}` : '';
    return `Hola${name?', '+name:''}. 👋

Le escribimos para dar seguimiento a la cotización${reference} que le enviamos. Deseamos confirmar si pudo revisarla y saber si tiene alguna pregunta, necesita algún ajuste o desea continuar con el servicio.

Quedamos atentos para ayudarle y coordinar los próximos pasos.

Gracias por considerar a Oasis Air Cleaner Services LLC.`;
  }
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const overdue=/^\d{4}-\d{2}-\d{2}$/.test(f.dueDate||'')&&f.dueDate<today&&f.status!=='Completado';
  return maintenanceReminder(name,(state.profile||{}).confirmafyCalendarUrl,overdue);
}
function followCard(f){ const c = clientBy(f.clientId); const phone = phoneLink(c); const text=mobileFollowupMessage(f,c); return `<div class="row-card"><div class="top"><div><h4>${esc(f.title || f.type || 'Seguimiento')}</h4><p>${esc(f.clientName || c.name || 'Cliente')} · ${esc(f.dueDate || 'Sin fecha')}</p></div>${statusBadge(followStatus(f))}</div><p>${esc(f.type || '')} · cada ${esc(f.intervalMonths || 6)} meses</p><div class="actions">${phone ? `<a href="${phone}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<button data-complete-follow="${esc(f.id)}" type="button">Completar</button><button class="danger" data-delete-follow="${esc(f.id)}" type="button">Borrar</button></div></div>`; }

function renderFollowups(){
  let rows = followupRows();
  const query=normalizeClientSearch($('mFollowSearch')?.value);
  if(query)rows=rows.filter(f=>normalizeClientSearch([f.clientName,clientBy(f.clientId).name,f.title,f.type].join(' ')).includes(query));
  if(currentFilter === 'due') rows = rows.filter(f => followStatus(f) === 'Vencida');
  if(currentFilter === 'next') rows = rows.filter(f => followStatus(f) === 'Próximo');
  if(currentFilter === 'maint') rows = rows.filter(f => String(f.type || '').toLowerCase().includes('mant'));
  $('mFollowupList').innerHTML = rows.length ? rows.map(followCard).join('') : '<div class="empty">Sin seguimientos para este filtro.</div>';
}
const rewardsToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function rewardsMobileLink(c,s){const link=phoneLink(c);return link?link+'?text='+encodeURIComponent(maintenanceReminder(c.name,(state.profile||{}).confirmafyCalendarUrl,s.review)):'';}
function renderClients(){
  const rw=$('mRewardsDashboard');if(rw){const open=rw.querySelector('details')?.open;rw.innerHTML=rewardsDashboard(state.clients,state.invoices,state.payments,rewardsToday(),esc,rewardsMobileLink);if(open)rw.querySelector('details').open=true;}
  const q = String($('mClientSearch')?.value || '').toLowerCase();
  const rows = state.clients.filter(c => [c.name,c.phone,c.email,c.address].join(' ').toLowerCase().includes(q)).sort((a,b)=>String(a.name||'').trim().localeCompare(String(b.name||'').trim(),'es',{sensitivity:'base'}));
  $('mClientCount').textContent = `${state.clients.length} clientes`;
  $('mClientList').innerHTML = rows.length ? rows.map(c => { const invs = state.invoices.filter(i => i.clientId === c.id), fol = state.followups.filter(f => f.clientId === c.id); return `<div class="row-card"><div class="top"><div><h4>${esc(c.name || 'Cliente')}</h4><p>${esc(c.phone || '')} ${c.email ? '· ' + esc(c.email) : ''}</p></div><span class="badge">${invs.length} fac.</span></div><p>${esc(c.address || c.city || '')}</p>${c.oasisRewards ? (()=>{const s=rewardsState(c,state.invoices,state.payments,rewardsToday());return `<p><span class="badge">Oasis Rewards</span> · ${esc(s.level)} · ${s.visits} visitas pagadas · ${s.review?'Revisión requerida':'Próxima visita: ${c.oasisServiceRequest ? `<details><summary>Ver solicitud de Oasis</summary><p>${esc(c.notes||serviceRequestNotes(c.oasisServiceRequest)).replace(/\n/g,'<br>')}</p></details>` : ''}<div class="actions"><button data-new-invoice-client="${esc(c.id)}" type="button">Facturar</button><button data-client-history="${esc(c.id)}" type="button">Historial</button>${phoneLink(c) ? `<a href="${phoneLink(c)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<span class="badge">${fol.length} seg.</span></div></div>`; }).join('') : '<div class="empty">Sin clientes.</div>';
}
function renderHistory(){
  const q = String($('mHistorySearch')?.value || '').toLowerCase();
  const items = [];
  state.invoices.forEach(i => items.push({ invoiceId:i.id,date:i.date, type:'Factura', title:i.number, client:i.clientName, detail:`${i.serviceTitle || i.invoiceType || 'Servicio'} · ${money(i.total)} · ${invoiceStatus(i)}` }));
  state.payments.forEach(p => items.push({ date:p.date, type:'Cobro', title:p.invoiceNumber, client:'', detail:`${p.method || 'Pago'} · ${money(p.amount)}` }));
  state.followups.forEach(f => items.push({ date:f.dueDate, type:'Seguimiento', title:f.title || f.type, client:f.clientName, detail:`${followStatus(f)} · ${f.type || ''}` }));
  state.services.forEach(s => items.push({ date:s.date, type:'Servicio', title:s.title || s.serviceType || 'Servicio', client:s.clientName, detail:`${s.status || ''} · ${money(s.amount)}` }));
  const rows = items.filter(x => [x.title,x.client,x.detail,x.type].join(' ').toLowerCase().includes(q)).sort((a,b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0,80);
  $('mHistoryList').innerHTML = rows.length ? rows.map(x => `<div class="timeline-item"><div><h4>${esc(x.date || '—')} · ${esc(x.type)}</h4><p><b>${esc(x.client || '')}</b> ${esc(x.title || '')}</p><p>${esc(x.detail || '')}</p>${x.invoiceId?`<div class="actions"><button type="button" data-edit-invoice="${esc(x.invoiceId)}">Editar factura</button></div>`:''}</div></div>`).join('') : '<div class="empty">Sin historial.</div>';
}
function renderSyncDetails(){
  const installBox = $('mInstallBox');
  if(installBox) installBox.innerHTML = isStandalone() ? '<b>Instalada:</b> Nexus Mobile está corriendo como app PWA.' : '<b>Instalación iPhone/iPad:</b> abre en Safari → Compartir → Añadir a pantalla de inicio.';
  const online = navigator.onLine ? 'Online' : 'Offline';
  const standalone = isStandalone() ? 'App instalada' : 'Navegador';
  $('mSyncDetails').innerHTML = [['Versión', APP_VERSION], ['Estado', online], ['Modo', standalone], ['Clientes', state.clients.length], ['Facturas', state.invoices.length], ['Cobros', state.payments.length], ['Seguimientos', state.followups.length], ['Cotizaciones', state.quotes.length], ['Servicios', state.services.length]].map(x => `<div class="metric"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
}
function resetMobileInvoiceEditor(){
  editingInvoiceId=null;
  $('mInvoiceForm').reset();
  invoiceLines=[newLine()];
  invoiceMaterials=[];
  toggleMobileInventoryPrice();
  renderMobileInventoryPicker();renderMobileInventoryLines();
  $('mInvoiceEditorTitle').textContent='Nueva factura';
  $('mCancelInvoiceEdit').hidden=true;
  $('mSaveInvoice').textContent='Guardar factura';
  $('mSaveDraft').hidden=false;
  $('mInvNumber').readOnly=false;
  renderSelects();chooseMobileClient('mInvClient','');renderInvoiceLines();setInvoiceStatus('Pendiente');
}
function editMobileInvoice(id){
  const inv=state.invoices.find(i=>i.id===id);if(!inv)return;
  invoiceEditReturnView=document.querySelector('.mobile-view.active')?.id||'mInvoices';
  if(inv.status==='Cancelada')return alert('La factura está cancelada.');
  editingInvoiceId=id;
  invoiceMaterials=[];
  renderMobileInventoryPicker();renderMobileInventoryLines(inv.inventoryUsage||[]);
  const set=(id,value)=>{$(id).value=value??'';};
  switchTab('mInvoice');
  renderSelects();
  chooseMobileClient('mInvClient',inv.clientId,inv.clientName);
  set('mInvNumber',inv.number);set('mInvDate',inv.date);set('mInvDue',inv.dueDate||inv.date);
  for(const [id,value] of [['mInvType',inv.invoiceType||'Servicio'],['mInvPaymentMethod',inv.paymentMethod||'']]){
    const select=$(id);if(value&&!Array.from(select.options).some(o=>o.value===value))select.add(new Option(value,value));set(id,value);
  }
  set('mInvNotes',inv.notes||'');
  const items=inv.items?.length?inv.items:[{description:inv.serviceTitle||inv.serviceType||'Servicio',qty:1,price:inv.subtotal??inv.total??0,taxable:Number(inv.ivu||inv.tax||0)>0}];
  invoiceLines=items.map(l=>({...newLine(l.description||l.desc||'',l.qty??l.quantity??1,l.price??l.unitPrice??0,l.discount||0,l.taxable!==false),laborCategory:l.laborCategory||'',inventoryItemId:l.inventoryItemId||''}));
  $('mInvoiceEditorTitle').textContent='Editar factura '+(inv.number||'');
  $('mSaveInvoice').textContent='Guardar cambios';$('mCancelInvoiceEdit').hidden=false;$('mSaveDraft').hidden=true;
  $('mInvNumber').readOnly=true;
  renderInvoiceLines();setInvoiceStatus(invoicePaid(inv)>0?'Pendiente':inv.status||'Pendiente');
  $('mInvoiceEditorTitle').scrollIntoView({block:'start'});
}
async function saveInvoice(forcedStatus){
  if(invoiceSaving)return;
  const existing=editingInvoiceId?state.invoices.find(i=>i.id===editingInvoiceId):null;
  if(editingInvoiceId&&!existing)return alert('No se encuentra la factura. Vuelve a abrirla.');
  const selectedClientId=$('mInvClient').value;
  const c=clientBy(selectedClientId);
  const sameClient=existing && selectedClientId===(existing.clientId||'');
  const selectedName=String(c.name||'').trim();
  if(!sameClient && (!c.id||!selectedName))return alert('Selecciona cliente.');
  ensureLines();
  const validLines = [...invoiceLines, ...(existing ? [] : billedInventoryLines())].filter(l => String(l.description || '').trim() && Number(l.qty || 0) > 0);
  if(!validLines.length) return alert('Añade al menos una línea con descripción y cantidad.');
  const calc = invoiceCalc();
  let status = forcedStatus || $('mInvStatus').value || 'Pendiente';
  if(existing){const paid=invoicePaid(existing);if(existing.status==='Pagada'&&paid===0){if(Math.abs(calc.total-Number(existing.total))>0.005)return alert('Esta factura figura pagada sin cobros vinculados. Revisa sus cobros antes de cambiar el total.');status='Pagada';}if(calc.total+0.005<paid)return alert('El total no puede ser menor al importe ya cobrado.');if(status==='Pagada'&&existing.status!=='Pagada'&&calc.total-paid>0.005)return alert('Guarda los cambios como pendiente y registra el pago desde Saldar factura.');status=paid>0?(calc.total-paid<=0.005?'Pagada':'Parcial'):(existing.status==='Pagada'?'Pagada':status==='Borrador'?'Borrador':'Pendiente');}
  const number = $('mInvNumber').value || 'INV-M-' + String(Date.now()).slice(-7);
  const payload = { number, date:$('mInvDate').value, dueDate:$('mInvDue').value, ...(!sameClient ? {clientId:c.id,clientName:selectedName} : {}),
    ...(sameClient && !String(existing.clientName||'').trim() && selectedName ? {clientName:selectedName} : {}),
    invoiceType:$('mInvType').value,
    ...(!existing ? {serviceTitle:validLines[0].description} : {}), items:validLines.map(l => ({ description:l.description, qty:Number(l.qty||1), price:Number(l.price||0), discount:Number(l.discount||0), taxable:l.taxable !== false, total:lineNet(l), laborCategory:l.laborCategory||'', ...(l.inventoryItemId ? {inventoryItemId:l.inventoryItemId} : {}) })), subtotal:calc.subtotal, discount:calc.discount, ivu:calc.ivu, tax:calc.ivu, taxPercent:taxRate()*100, total:calc.total, status, notes:$('mInvNotes').value, terms:'Pago según acuerdo.', sourceType:'mobile-v62', paymentMethod:$('mInvPaymentMethod').value || '', updatedAt:serverTimestamp(), createdAt:serverTimestamp() };
  const materials=existing ? [] : [...invoiceMaterials];
  invoiceSaving=true;const button=$('mSaveInvoice');if(button)button.disabled=true;
  try{
  if(existing){
    delete payload.createdAt;delete payload.sourceType;delete payload.terms;payload.number=existing.number;
    await updateDoc(docRef('invoices',existing.id),payload);
    const updated={...existing,...payload};state.invoices=state.invoices.map(i=>i.id===existing.id?updated:i);lastCreatedInvoiceId=existing.id;
    const back=invoiceEditReturnView;resetMobileInvoiceEditor();renderAll();if(back)switchTab(back);openInvoiceDoc(existing.id,updated);return;
  }
  payload.number=await nextInvoiceNumber(db,uid(),state.invoices,payload.date);
  const payment=status==='Pagada' ? {invoiceNumber:payload.number,date:payload.date||today(),
    method:payload.paymentMethod||'Móvil',amount:calc.total,note:'Pago registrado al crear factura móvil',
    createdAt:serverTimestamp()} : null;
  const ref=materials.length
    ? await saveMobileInvoiceWithInventory(payload,materials,payment)
    : await addDoc(colRef('invoices'),payload);
  lastCreatedInvoiceId=ref.id;
  if(payment && !materials.length)await addDoc(colRef('payments'),{...payment,invoiceId:ref.id});
  await createAutoFollowupFromInvoice(ref.id, payload).catch(err => console.warn('No se pudo crear seguimiento automático:', err));
  resetMobileInvoiceEditor();openInvoiceDoc(null, { id:ref.id, ...payload });
  }catch(error){alert('No se pudo guardar la factura: '+(error.message||error));}
  finally{invoiceSaving=false;if(button)button.disabled=false;}
}
async function saveMobileInvoiceWithInventory(payload,materials,payment){
  const invoice=doc(colRef('invoices'));
  const paymentRef=payment ? doc(colRef('payments')) : null;
  const refs=materials.map(line=>docRef('inventory',line.id));
  return runTransaction(db,async tx=>{
    const stocks=await Promise.all(refs.map(ref=>tx.get(ref)));
    materials.forEach((line,index)=>{
      const current=stocks[index].data();
      if(!current || current.archivedAt || current.name!==line.name || current.unit!==line.unit){
        throw Error('Cambió el registro de '+line.name+'. Quita el material y vuelve a seleccionarlo.');
      }
      const {stock,cost}=consumeStock(current,line.used);
      if(cost!==line.cost)throw Error('Cambió el costo de '+line.name+'. Quita el material y vuelve a seleccionarlo.');
      tx.update(refs[index],{units:stock.units,value:stock.value,updatedAt:serverTimestamp()});
    });
    const materialCost=materials.reduce((sum,line)=>sum+line.cost,0)/100;
    tx.set(invoice,{...payload,inventoryUsage:materials,materialCost});
    if(paymentRef)tx.set(paymentRef,{...payment,invoiceId:invoice.id});
    return invoice;
  });
}

async function createAutoFollowupFromInvoice(invoiceId, inv){
  const type = String(inv.invoiceType || inv.type || '').toLowerCase();
  const shouldCreate = type.includes('mant') || type.includes('instal');
  if(!shouldCreate || !inv.clientId) return;
  const dueDate = plusMonths(inv.date || today(), 6);
  const followType = type.includes('instal') ? 'Instalación' : 'Mantenimiento';
  await addDoc(colRef('followups'), cleanPayload({
    clientId:inv.clientId,
    clientName:inv.clientName || '',
    clientPhone:clientBy(inv.clientId).phone || clientBy(inv.clientId).whatsapp || '',
    type:followType,
    title:followType === 'Instalación' ? 'Seguimiento post-instalación / mantenimiento 6 meses' : 'Mantenimiento preventivo 6 meses',
    date:dueDate,
    dueDate,
    nextDate:dueDate,
    intervalMonths:6,
    status:'Programado',
    priority:'Normal',
    channel:'WhatsApp',
    note:'Creado automáticamente desde factura móvil.',
    sourceType:'invoice-mobile',
    sourceId:invoiceId,
    createdByUid:uid(),
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  }));
}
async function completeFollowup(id){
  const f = state.followups.find(x => x.id === id); if(!f) return;
  try{
    await updateDoc(docRef('followups', id), { status:'Completado', completedAt:today(), updatedAt:serverTimestamp() });
    if(String(f.type || '').toLowerCase().includes('mant')){
      const dueDate = plusMonths(today(), Number(f.intervalMonths || 6));
      await addDoc(colRef('followups'), cleanPayload({ clientId:f.clientId || '', clientName:f.clientName || '', clientPhone:f.clientPhone || '', assetId:f.assetId || '', assetName:f.assetName || '', type:'Mantenimiento', title:f.title || 'Mantenimiento preventivo 6 meses', date:dueDate, dueDate, nextDate:dueDate, intervalMonths:Number(f.intervalMonths || 6), status:'Programado', priority:f.priority || 'Normal', channel:f.channel || 'WhatsApp', sourceType:'recurring-mobile', sourceId:id, createdByUid:uid(), createdAt:serverTimestamp(), updatedAt:serverTimestamp() }));
    }
    showMobileNotice('Seguimiento completado.', 'ok');
  }catch(err){
    console.error('Error completando seguimiento:', err);
    showMobileNotice(firebaseMessage(err), 'danger');
    alert(firebaseMessage(err));
  }
}
async function markInvoicePaid(id){ const inv = state.invoices.find(i => i.id === id); if(!inv || invoiceStatus(inv) === 'Cancelada') return; const bal = invoiceBalance(inv); if(bal <= 0) return; await addDoc(colRef('payments'), { invoiceId:inv.id, invoiceNumber:inv.number, date:today(), method:'Móvil', amount:bal, note:'Pago registrado desde Nexus Mobile', createdAt:serverTimestamp() }); await updateDoc(docRef('invoices', id), { status:'Pagada', paymentMethod:'Móvil', updatedAt:serverTimestamp() }); }
async function imageToDataUrl(src){
  if(!src) return '';
  try{
    if(String(src).startsWith('data:image')) return src;
    const res = await fetch(src, { cache:'force-cache' });
    if(!res.ok) throw new Error('Logo no disponible');
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('No se pudo leer logo'));
      reader.readAsDataURL(blob);
    });
  }catch(err){
    return '';
  }
}
async function getPdfLogoDataUrl(){
  const p = state.profile || {};
  const candidates = [p.logoPdf, p.logoDashboard, p.logo, './assets/logo.png', 'assets/logo.png'];
  for(const src of candidates){
    const data = await imageToDataUrl(src);
    if(data) return data;
  }
  return '';
}
function fitText(docp, text, x, y, maxWidth, lineHeight=11, maxLines=3){
  const lines = docp.splitTextToSize(String(text || ''), maxWidth).slice(0, maxLines);
  lines.forEach((line, idx) => docp.text(line, x, y + (idx * lineHeight)));
  return y + Math.max(1, lines.length) * lineHeight;
}
function drawLabelBox(docp, x, y, w, h, label, value, opts={}){
  docp.setDrawColor(70,70,70); docp.setLineWidth(.8); docp.roundedRect(x, y, w, h, 4, 4);
  docp.setTextColor(20,20,20); docp.setFont('helvetica','bold'); docp.setFontSize(8);
  docp.text(String(label || '').toUpperCase(), x+8, y+12);
  docp.setFont('helvetica', opts.bold ? 'bold' : 'normal'); docp.setFontSize(opts.size || 9);
  if(opts.center){ docp.text(String(value || ''), x+w/2, y+h/2+5, { align:'center' }); }
  else { fitText(docp, value, x+8, y+28, w-16, 11, opts.lines || 3); }
}
function addPdfFooter(docp, pageNo=1){
  const p = state.profile || {};
  docp.setFont('helvetica','italic'); docp.setFontSize(10); docp.setTextColor(30,30,30);
  docp.text('¡Gracias por confiar en nosotros!', 297.5, 805, { align:'center' });
  docp.setFont('helvetica','bold'); docp.setFontSize(8);
  docp.text(String(p.businessName || 'Oasis Air Cleaner Services LLC'), 297.5, 820, { align:'center' });
  docp.setFont('helvetica','normal'); docp.text(String(pageNo), 540, 820, { align:'right' });
}
async function buildInvoicePdfFile(inv, filename){
  if(!window.jspdf?.jsPDF) throw new Error('Motor PDF no disponible.');
  const { jsPDF } = window.jspdf;
  const docp = new jsPDF({ unit:'pt', format:'a4', compress:true });
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const existing = inv.id ? state.invoices.find(i => i.id === inv.id) : null;
  const paid = existing ? invoicePaid(existing) : (String(inv.status || '') === 'Pagada' ? totals.total : Number(inv.paid || 0));
  const bal = existing ? invoiceBalance(existing) : Math.max(0, totals.total - paid);
  const status = existing ? invoiceStatus(existing) : (bal <= 0 || String(inv.status || '') === 'Pagada' ? 'Pagada' : (String(inv.status || '') || 'Pendiente'));
  const logo = await getPdfLogoDataUrl();
  const items = Array.isArray(inv.items) && inv.items.length ? inv.items : [{ description:inv.serviceTitle || inv.invoiceType || 'Servicio', qty:1, price:totals.subtotal, discount:0 }];

  const W = docp.internal.pageSize.getWidth();
  const H = docp.internal.pageSize.getHeight();
  const M = 54;
  const navy = [9, 42, 82];
  const blue = [17, 72, 132];
  const line = [212, 221, 232];
  const light = [245, 248, 252];
  let pageNo = 1;

  const txt = (text, x, y, opts={}) => {
    docp.setFont('helvetica', opts.bold ? 'bold' : (opts.italic ? 'italic' : 'normal'));
    docp.setFontSize(opts.size || 9);
    if(opts.color) docp.setTextColor(...opts.color); else docp.setTextColor(16,24,40);
    docp.text(String(text ?? ''), x, y, opts.align ? { align:opts.align, maxWidth:opts.maxWidth } : (opts.maxWidth ? { maxWidth:opts.maxWidth } : undefined));
  };
  const moneyText = n => money(n).replace(/\u00a0/g,' ');
  const box = (x,y,w,h, opts={}) => {
    docp.setDrawColor(...(opts.stroke || line));
    docp.setLineWidth(opts.lineWidth || .8);
    if(opts.fill){ docp.setFillColor(...opts.fill); docp.roundedRect(x,y,w,h,opts.r||4,opts.r||4,'FD'); }
    else docp.roundedRect(x,y,w,h,opts.r||4,opts.r||4,'S');
  };
  const wrap = (text, width) => docp.splitTextToSize(String(text || ''), width);
  const addFooter = () => {
    txt('¡Gracias por su preferencia!', W/2, H-82, { size:12, italic:true, color:blue, align:'center' });
    docp.setDrawColor(...line); docp.line(M, H-58, W-M, H-58);
    txt(String(p.businessName || 'Oasis Air Cleaner Services LLC').toUpperCase(), W/2-34, H-38, { size:7, bold:true, color:[100,116,139], align:'right' });
    txt('|', W/2, H-38, { size:7, color:[100,116,139], align:'center' });
    txt('Gracias por su preferencia', W/2+34, H-38, { size:7, color:[100,116,139] });
    txt(String(pageNo), W-M, H-38, { size:7, color:[100,116,139], align:'right' });
  };
  const newPage = () => { addFooter(); docp.addPage(); pageNo += 1; y = M; };

  // Header igual al documento corporativo de escritorio: logo/empresa izquierda, contacto derecha, título al centro.
  if(logo){
    try{ docp.addImage(logo, 'PNG', M, 42, 64, 48, undefined, 'FAST'); }catch(e){}
  }
  txt(String(p.businessName || 'Oasis Air Cleaner Services LLC').toUpperCase(), M + (logo ? 76 : 0), 56, { size:18, bold:true, color:navy, maxWidth:260 });
  if(p.email) txt(p.email, M + (logo ? 76 : 0), 82, { size:8, color:[71,85,105] });

  const contactX = W - M;
  const contactLines = [p.address || 'TRUJILLO ALTO, PR. 00976', p.phone || '787-664-3079', p.email || 'oasisairconditioner@icloud.com', p.web || p.website || ''].filter(Boolean);
  contactLines.forEach((l,i)=>txt(l, contactX, 52 + i*12, { size:8, bold:i===0, color:[71,85,105], align:'right' }));
  docp.setDrawColor(...line); docp.line(W-162, 45, W-162, 98);

  txt('FACTURA', W/2, 140, { size:22, bold:true, color:navy, align:'center' });
  txt(`No. de Factura: ${inv.number || 'Factura'}`, M, 128, { size:8.5, bold:true });
  txt(`Fecha: ${niceDate(inv.date || today())}`, M, 146, { size:8.5, bold:true });
  txt(`Vence: ${inv.dueDate ? niceDate(inv.dueDate) : '—'}`, M, 164, { size:8.5, bold:true });

  box(W-154, 116, 100, 54, { stroke:line, fill:[255,255,255] });
  docp.setFillColor(...navy); docp.roundedRect(W-154, 116, 100, 22, 4, 4, 'F');
  txt('ESTADO', W-104, 131, { size:7.5, bold:true, color:[255,255,255], align:'center' });
  txt(String(status).toUpperCase(), W-104, 157, { size:10, bold:true, color: status === 'Pagada' ? [22,101,52] : navy, align:'center' });

  docp.setDrawColor(...line); docp.line(M, 190, W-M, 190);

  // Cliente
  const cardY = 214;
  box(M, cardY, 235, 82, { stroke:line, fill:[255,255,255] });
  box(M+250, cardY, W-M-(M+250), 82, { stroke:line, fill:[255,255,255] });
  txt('CLIENTE', M+12, cardY+18, { size:7.5, bold:true, color:blue });
  const cName = inv.clientName || c.name || '';
  txt(cName, M+12, cardY+38, { size:9, bold:true, maxWidth:210 });
  txt('Teléfono:', M+262, cardY+20, { size:7.5, bold:true, color:blue });
  txt(c.phone || inv.clientPhone || '—', M+262, cardY+38, { size:8.5 });
  txt('Dirección:', M+262, cardY+56, { size:7.5, bold:true, color:blue });
  wrap(c.address || inv.address || c.city || '—', W-M-(M+274)).slice(0,2).forEach((l,i)=>txt(l, M+262, cardY+72+i*10, { size:8 }));

  // Tabla de partidas
  let y = 328;
  const tableX = M, tableW = W - M*2;
  const colDescW = 285, colQtyW = 68, colPriceW = 105, colTotalW = tableW - colDescW - colQtyW - colPriceW;
  const drawItemsHeader = () => {
    docp.setFillColor(...navy); docp.roundedRect(tableX, y, tableW, 26, 3, 3, 'F');
    txt('DESCRIPCIÓN', tableX+10, y+17, { size:7.5, bold:true, color:[255,255,255] });
    txt('CANT.', tableX+colDescW+colQtyW/2, y+17, { size:7.5, bold:true, color:[255,255,255], align:'center' });
    txt('PRECIO UNIT.', tableX+colDescW+colQtyW+colPriceW/2, y+17, { size:7.5, bold:true, color:[255,255,255], align:'center' });
    txt('TOTAL', tableX+tableW-10, y+17, { size:7.5, bold:true, color:[255,255,255], align:'right' });
    y += 26;
  };
  drawItemsHeader();
  items.forEach((it)=>{
    const desc = String(it.description || 'Servicio');
    const qty = Number(it.qty || 1);
    const price = Number(it.price || 0);
    const discount = Number(it.discount || 0);
    const total = lineNet(it);
    const lines = wrap(desc, colDescW-18);
    const rowH = Math.max(42, 18 + lines.length * 12);
    if(y + rowH > 628){ newPage(); drawItemsHeader(); }
    docp.setDrawColor(...line); docp.setFillColor(255,255,255); docp.rect(tableX, y, tableW, rowH, 'FD');
    docp.line(tableX+colDescW, y, tableX+colDescW, y+rowH);
    docp.line(tableX+colDescW+colQtyW, y, tableX+colDescW+colQtyW, y+rowH);
    docp.line(tableX+colDescW+colQtyW+colPriceW, y, tableX+colDescW+colQtyW+colPriceW, y+rowH);
    lines.slice(0,4).forEach((l,i)=>txt(l, tableX+10, y+19+i*12, { size:8.2, bold:i===0 }));
    txt(qty.toFixed(2), tableX+colDescW+colQtyW/2, y+22, { size:8, align:'center' });
    txt(moneyText(price), tableX+colDescW+colQtyW+colPriceW-10, y+22, { size:8, align:'right' });
    txt(moneyText(total), tableX+tableW-10, y+22, { size:8, bold:true, align:'right' });
    y += rowH;
  });

  // Bloques inferiores y totales
  y += 28;
  if(y > 610){ newPage(); }
  const lowerY = y;
  box(M, lowerY, 240, 76, { stroke:line, fill:[255,255,255] });
  txt('NOTAS', M+12, lowerY+18, { size:7.5, bold:true, color:blue });
  wrap(inv.notes || 'Gracias por su preferencia.', 216).slice(0,4).forEach((l,i)=>txt(l, M+12, lowerY+38+i*11, { size:8 }));

  box(M, lowerY+92, 240, 76, { stroke:line, fill:[255,255,255] });
  txt('CONDICIONES', M+12, lowerY+110, { size:7.5, bold:true, color:blue });
  wrap(invoicePaymentTerms(inv, inv.terms || inv.conditions || 'Pago según acuerdo.'), 216).slice(0,4).forEach((l,i)=>txt(l, M+12, lowerY+130+i*11, { size:8 }));

  const tx = W - M - 210;
  const tw = 210;
  const rh = 26;
  const totalRows = [
    ['SUBTOTAL', totals.subtotal, false, [255,255,255]],
    [`IVU (${totals.taxPercent}%)`, totals.ivu, false, [255,255,255]],
    ['TOTAL', totals.total, true, [239,246,255]],
    ['PAGADO', paid, false, [255,255,255]],
    ['BALANCE', bal, true, [219,245,226]]
  ];
  let ty = lowerY;
  totalRows.forEach(([label,val,bold,fill])=>{
    docp.setFillColor(...fill); docp.setDrawColor(...line); docp.rect(tx, ty, tw, rh, 'FD');
    docp.line(tx+118, ty, tx+118, ty+rh);
    txt(label, tx+108, ty+17, { size:8.5, bold:!!bold, align:'right', color:navy });
    txt(moneyText(val), tx+200, ty+17, { size:8.5, bold:!!bold, align:'right', color:navy });
    ty += rh;
  });

  addFooter();
  const blob = docp.output('blob');
  return new File([blob], filename || `Factura-${inv.number || 'Nexus'}.pdf`, { type:'application/pdf' });
}
const mobilePortalLoaded=new Set();
const mobilePortalPublisher=createPortalSyncScheduler({getState:()=>state,getOwner:()=>uid(),isReady:()=>COLS.every(c=>mobilePortalLoaded.has(c)),syncClient:id=>syncMobilePortal(id),onError:(e,id)=>console.warn('Portal pendiente de sincronizar:',id,e.code||e.message)});
function scheduleMobilePortals(){mobilePortalPublisher.markAll();}
async function syncMobilePortal(clientId){
  if(!COLS.every(c=>mobilePortalLoaded.has(c)))throw new Error('Espere a que termine la sincronización antes de compartir el historial.');
  const c=clientBy(clientId);if(!c.id)throw new Error('La factura necesita un cliente vinculado.');
  const owner=uid(),token=c.portalToken||crypto.randomUUID(),p=state.profile||{};
  const calendarUrl=p.calendarProvider==='google'?(p.googleCalendarUrl||p.confirmafyCalendarUrl):(p.confirmafyCalendarUrl||p.googleCalendarUrl);
  const payload=buildClientPortalPayload({state,client:c,ownerId:owner,token,business:{name:p.businessName||'Nexus Business',phone:p.phone||'',whatsapp:p.whatsapp||'',email:p.email||'',address:p.address||'',logo:p.logoDashboard||p.logoPdf||'',calendarUrl:calendarUrl||'https://confirmafy.com/oasis-services-pr'},serialize:{invoice:i=>({...mobilePortalInvoice(i)})}});
  await setDoc(doc(db,'clientPortals',token),payload,{mergeFields:Object.keys(payload)});
  if(c.portalToken!==token||!c.portalEnabled){
    await updateDoc(doc(db,'users',owner,'clients',c.id),{portalToken:token,portalEnabled:true});
    c.portalToken=token;c.portalEnabled=true;
  }
  const url=new URL('./portal/',location.href);url.search='?access='+encodeURIComponent(token);return url.href;
}
function mobilePortalInvoice(i){
  const totals=invoiceTotalsDoc(i);
  return {id:i.id,number:i.number||'',date:i.date||'',dueDate:i.dueDate||'',serviceTitle:i.serviceTitle||'',status:invoiceStatus(i),total:totals.total,subtotal:totals.subtotal,tax:totals.ivu,taxPercent:totals.taxPercent,discount:totals.discount||0,paid:invoicePaid(i),balance:invoiceStatus(i)==='Cancelada'?0:invoiceBalance(i),items:(i.items||[]).map(x=>({description:x.description||'',qty:Number(x.qty??1),price:Number(x.price||0),total:lineNet(x)})),notes:i.notes||'',terms:invoicePaymentTerms(i,i.terms||'Pago según acuerdo.')};
}
async function shareInvoice(id){
  const inv = state.invoices.find(i => i.id === id);
  if(!inv) return;
  const filename = `Factura-${String(inv.number || id).replace(/[^a-z0-9_-]+/gi,'-')}.pdf`;
  const btn = document.querySelector(`[data-share-invoice="${CSS.escape(id)}"]`);
  const oldText = btn ? btn.textContent : '';
  try{
    if(btn){ btn.disabled = true; btn.textContent = 'Generando PDF…'; }
    await sleep(30);
    const portalLink=await syncMobilePortal(inv.clientId);
    const documentLink=await shortDocumentLink(portalLink,'invoice',inv.id,/oasis/i.test(state.profile?.businessName||'')?'https://oasisservicepr.com/f/':undefined);
    const file = await buildInvoicePdfFile(inv, filename);
    if(!file || file.size < 10000) throw new Error('PDF vacío o inválido.');
    if(navigator.share && navigator.canShare && navigator.canShare({ files:[file] })){
      if(btn) btn.textContent = 'Compartiendo…';
      await navigator.share({ title:`Factura ${inv.number || ''}`, text:'Factura adjunta en PDF. Consulte su historial y próximos servicios: '+documentLink, files:[file] });
      closeDoc();
      return;
    }
    await openPdfFile(file, filename);
    closeDoc();
  }catch(err){
    if(err.name==='AbortError')return;
    console.error('PDF share failed', err);
    alert('No se pudo compartir directamente. Se abrirá/descargará el PDF para compartirlo desde Archivos.');
    try{
      const file = await buildInvoicePdfFile(inv, filename);
      downloadPdfFile(file, filename);
    }catch(e){ console.error(e); }
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = oldText || 'Compartir'; }
  }
}
function downloadPdfFile(file, filename){
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || file.name || 'Factura.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 15000);
}
function fileToDataUrl(file){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('No se pudo leer el PDF.'));
    reader.readAsDataURL(file);
  });
}
async function openPdfFile(file, filename, targetWindow=null){
  // iOS PWA: blob URLs suelen abrir como about:blank.
  // Solución: crear un visor HTML real y embeber el PDF como data URL.
  if(isIOSPWA()){
    await openPdfInIOSViewer(file, filename, targetWindow);
    return;
  }
  const url = URL.createObjectURL(file);
  if(targetWindow && !targetWindow.closed){
    targetWindow.location.href = url;
  }else{
    const opened = window.open(url, '_blank');
    if(!opened) downloadPdfFile(file, filename);
  }
  setTimeout(()=>URL.revokeObjectURL(url), 120000);
}
async function openPdfInIOSViewer(file, filename, targetWindow=null){
  const safeName = filename || file.name || 'Factura.pdf';
  const dataUrl = await fileToDataUrl(file);
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${safeName}</title><style>body{margin:0;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif}.bar{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.96);backdrop-filter:blur(16px);padding:14px 16px;border-bottom:1px solid #e2e8f0;display:flex;gap:10px;align-items:center;justify-content:space-between}.bar b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.actions{display:flex;gap:8px}a,button{border:1px solid #bfdbfe;background:#fff;color:#1d4ed8;border-radius:12px;padding:10px 12px;font-weight:800;text-decoration:none;font-size:14px}.primary{background:#2563eb;color:white;border-color:#2563eb}.note{padding:10px 16px;color:#475569;font-size:13px}.viewer{height:calc(100vh - 112px);width:100%;border:0;background:#fff}object,iframe{width:100%;height:100%;border:0}.fallback{padding:24px;text-align:center}</style></head><body><div class="bar"><b>${safeName}</b><div class="actions"><a class="primary" href="${dataUrl}" download="${safeName}">Descargar</a><button onclick="window.print()">Imprimir</button></div></div><div class="note">Para compartir: toca Descargar y luego usa el botón de compartir de iPhone/iPad desde Archivos o Vista previa.</div><div class="viewer"><object data="${dataUrl}" type="application/pdf"><iframe src="${dataUrl}"></iframe><div class="fallback"><p>Tu iPhone no mostró el PDF incrustado.</p><p><a class="primary" href="${dataUrl}" download="${safeName}">Descargar PDF</a></p></div></object></div></body></html>`;
  let w = targetWindow && !targetWindow.closed ? targetWindow : null;
  if(!w) w = window.open('', '_blank');
  if(w && !w.closed){
    w.document.open();
    w.document.write(html);
    w.document.close();
  }else{
    downloadPdfFile(file, safeName);
  }
}
async function buildInvoicePdfFileFallback(inv, filename){
  if(!window.jspdf?.jsPDF) throw new Error('Motor PDF no disponible.');
  const { jsPDF } = window.jspdf;
  const docp = new jsPDF({ unit:'pt', format:'a4' });
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const status = invoiceStatus(inv);
  let y = 42;
  docp.setFont('helvetica','bold'); docp.setFontSize(18); docp.text(p.businessName || 'Nexus Business', 42, y);
  y += 24; docp.setFontSize(28); docp.text('FACTURA', 42, y);
  y += 26; docp.setFont('helvetica','normal'); docp.setFontSize(11);
  docp.text(`No.: ${inv.number || ''}`, 42, y); docp.text(`Estado: ${status}`, 360, y); y += 16;
  docp.text(`Fecha: ${niceDate(inv.date)}`, 42, y); docp.text(`Vence: ${niceDate(inv.dueDate)}`, 360, y); y += 24;
  docp.setFont('helvetica','bold'); docp.text('Cliente', 42, y); y += 15;
  docp.setFont('helvetica','normal'); docp.text(String(inv.clientName || c.name || ''), 42, y); y += 14;
  if(c.phone) { docp.text(`Tel: ${c.phone}`, 42, y); y += 14; }
  if(c.address || c.city) { docp.text(`Dirección: ${c.address || c.city}`, 42, y, { maxWidth:500 }); y += 24; }
  y += 8; docp.setFont('helvetica','bold');
  docp.text('Descripción', 42, y); docp.text('Cant.', 330, y); docp.text('Precio', 400, y); docp.text('Total', 500, y); y += 12;
  docp.line(42, y, 552, y); y += 18; docp.setFont('helvetica','normal');
  const items = Array.isArray(inv.items) && inv.items.length ? inv.items : [{description:inv.serviceTitle||inv.invoiceType||'Servicio', qty:1, price:totals.subtotal}];
  items.forEach(it=>{
    const desc = String(it.description || 'Servicio');
    docp.text(desc, 42, y, { maxWidth:260 });
    docp.text(String(it.qty || 1), 340, y, { align:'right' });
    docp.text(money(it.price || 0), 455, y, { align:'right' });
    docp.text(money(lineNet(it)), 552, y, { align:'right' });
    y += Math.max(20, Math.ceil(desc.length/38)*14);
    if(y > 720){ docp.addPage(); y = 42; }
  });
  y += 12; docp.line(340, y, 552, y); y += 18;
  docp.text('Subtotal', 380, y); docp.text(money(totals.subtotal), 552, y, { align:'right' }); y += 16;
  docp.text(`IVU (${totals.taxPercent}%)`, 380, y); docp.text(money(totals.ivu), 552, y, { align:'right' }); y += 20;
  docp.setFont('helvetica','bold'); docp.setFontSize(14); docp.text('TOTAL', 380, y); docp.text(money(totals.total), 552, y, { align:'right' }); y += 22;
  docp.setFontSize(11); docp.text('Balance', 380, y); docp.text(money(invoiceBalance(inv)), 552, y, { align:'right' });
  const blob = docp.output('blob');
  return new File([blob], filename || `Factura-${inv.number || 'Nexus'}.pdf`, { type:'application/pdf' });
}
function invoiceShareText(inv){ return `${state.profile?.businessName || 'Nexus Business'}\nFactura: ${inv.number}\nCliente: ${inv.clientName}\nTotal: ${money(inv.total)}\nEstado: ${invoiceStatus(inv)}\nBalance: ${money(invoiceBalance(inv))}`; }
function buildInvoicePreviewObject(number='Vista previa'){
  const c = clientBy($('mInvClient')?.value); const calc = invoiceCalc();
  return { number, date:$('mInvDate')?.value || today(), dueDate:$('mInvDue')?.value || plusDays(15), clientName:c.name || 'Cliente', invoiceType:$('mInvType')?.value || 'Servicio', items:[...invoiceLines,...billedInventoryLines()].filter(l=>l.description.trim()&&l.qty>0).map(l => ({ description:l.description, qty:l.qty, price:l.price, discount:l.discount, taxable:l.taxable, total:lineNet(l) })), subtotal:calc.subtotal, discount:calc.discount, ivu:calc.ivu, taxPercent:taxRate()*100, total:calc.total, status:$('mInvStatus')?.value || 'Pendiente', notes:$('mInvNotes')?.value || '' };
}

function niceDate(v){
  if(!v) return '';
  const parts = String(v).split('-');
  if(parts.length === 3){
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-PR', { year:'numeric', month:'long', day:'numeric' });
  }
  return String(v);
}
function invoiceTotalsDoc(inv){
  const itemsSubtotal = Array.isArray(inv.items) && inv.items.length ? inv.items.reduce((a,it)=>a + (Number(it.qty || 1) * Number(it.price || 0)), 0) : 0;
  const itemsDiscount = Array.isArray(inv.items) && inv.items.length ? inv.items.reduce((a,it)=>a + Number(it.discount || 0), 0) : 0;
  const subtotal = Number(inv.subtotal ?? (itemsSubtotal || Number(inv.total || 0)));
  const discount = Number(inv.discount ?? itemsDiscount ?? 0);
  const ivu = Number(inv.ivu ?? inv.tax ?? 0);
  const total = Number(inv.total ?? (subtotal - discount + ivu));
  return { subtotal, discount, ivu, total, taxPercent:Number(inv.taxPercent ?? state.profile?.tax ?? 0) };
}
function invoiceDocFooter(){
  const p = state.profile || {};
  return `</div><div class="invoice-thanks">¡Gracias por su preferencia!</div><div class="invoice-footer"><span>${esc(p.businessName || 'Empresa')}</span><span>Gracias por su preferencia</span></div></div>`;
}
function buildDesktopInvoiceDocument(inv){
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const existing = currentDocId ? state.invoices.find(i => i.id === currentDocId) : null;
  const paid = existing ? invoicePaid(existing) : (String(inv.status || '') === 'Pagada' ? totals.total : 0);
  const bal = existing ? invoiceBalance(existing) : Math.max(0, totals.total - paid);
  const status = existing ? invoiceStatus(existing) : (bal <= 0 || String(inv.status || '') === 'Pagada' ? 'Pagada' : (String(inv.status || '') || 'Pendiente'));
  const logo = p.logoPdf || p.logoDashboard;
  const itemList = Array.isArray(inv.items) && inv.items.length ? inv.items : [{ description:inv.serviceTitle || inv.invoiceType || 'Servicio', qty:1, price:totals.subtotal }];
  const rows = itemList.map(it => `<tr><td>${esc(it.description || 'Servicio')}</td><td>${esc(it.qty || 1)}</td><td>${money(it.price || 0)}</td><td>${money(lineNet(it))}</td></tr>`).join('');
  const note = esc(inv.notes || 'Gracias por confiar en nuestros servicios.');
  const terms = esc(invoicePaymentTerms(inv, inv.terms || inv.conditions || 'Pago a través del método acordado.'));
  return `<div class="doc-page invoice-pro"><div class="doc-body"><div class="invoice-top"><div class="invoice-brand">${logo ? `<img class="invoice-logo" src="${logo}">` : ''}<div><h1>${esc(p.businessName || 'Empresa')}</h1>${p.email ? `<p>${esc(p.email)}</p>` : ''}</div></div><div class="invoice-contact"><p>${esc(p.address || '')}</p>${p.phone ? `<p>${esc(p.phone)}</p>` : ''}${p.email ? `<p>${esc(p.email)}</p>` : ''}${p.web ? `<p>${esc(p.web)}</p>` : ''}</div></div><div class="invoice-title-row"><div class="invoice-number"><p><b>No. de Factura:</b> ${esc(inv.number || 'Factura')}</p><p><b>Fecha:</b> ${esc(niceDate(inv.date))}</p><p><b>Vence:</b> ${esc(inv.dueDate ? niceDate(inv.dueDate) : '—')}</p></div><h2>FACTURA</h2><div class="status-card"><b>ESTADO</b><span>${esc(status).toUpperCase()}</span></div></div><div class="invoice-rule"></div><div class="invoice-client-grid"><div class="invoice-box"><b>CLIENTE</b><p>${esc(inv.clientName || c.name || '')}</p></div><div class="invoice-box"><p><b>Teléfono:</b> ${esc(c.phone || '—')}</p><p><b>Dirección:</b> ${esc(c.address || c.city || '—')}</p></div></div><table class="doc-table invoice-items"><tr><th>Descripción</th><th>Cant.</th><th>Precio Unit.</th><th>Total</th></tr>${rows}</table><div class="invoice-lower"><div><div class="invoice-box note-box"><b>NOTAS</b><p>${note}</p></div><div class="invoice-box note-box"><b>CONDICIONES</b><p>${terms}</p></div>${p.signature ? `<div class="invoice-sign"><img src="${p.signature}"><br>Firma autorizada</div>` : ''}</div><div class="invoice-totals"><div><b>SUBTOTAL</b><span>${money(totals.subtotal)}</span></div><div><b>IVU (${totals.taxPercent}%)</b><span>${money(totals.ivu)}</span></div><div class="total-row"><b>TOTAL</b><span>${money(totals.total)}</span></div><div><b>PAGADO</b><span>${money(paid)}</span></div><div class="balance-row"><b>BALANCE</b><span>${money(bal)}</span></div></div></div>` + invoiceDocFooter();
}
function openInvoiceDoc(id, supplied=null){
  const inv = supplied || state.invoices.find(i => i.id === id);
  if(!inv) return;
  if($('mDocModal').classList.contains('hidden'))documentOrigin=viewMemory.capture();
  currentDocId = inv.id || id || null;
  $('mDocPreview').innerHTML = buildDesktopInvoiceDocument(inv);
  $('mDocModal').classList.remove('hidden');
}
function printCurrentDoc(){
  const invoiceRef = currentDocId ? docRef('invoices', currentDocId) : null;
  window.addEventListener('afterprint', () => {
    setTimeout(async () => {
      const printed=confirm(invoiceRef?'¿Se imprimió la factura?':'¿Se imprimió el documento?');
      try{if(invoiceRef&&printed)await updateDoc(invoiceRef,{printedAt:serverTimestamp()});}
      catch(error){console.error(error);alert('No se pudo guardar la marca de impresión.');}
      finally{closeDoc();}
    },0);
  },{once:true});
  window.print();
}
function closeDoc(){ $('mDocModal').classList.add('hidden');if(documentOrigin)viewMemory.restore(documentOrigin);documentOrigin=null; }
async function shareCurrentDoc(){
  if(currentDocId) return shareInvoice(currentDocId);
  const preview = buildInvoicePreviewObject('Vista previa');
  const filename = 'Factura-Vista-Previa.pdf';
  try{
    const file = await buildInvoicePdfFile(preview, filename);
    if(!file || file.size < 10000) throw new Error('PDF vacío o inválido.');
    if(navigator.share && navigator.canShare && navigator.canShare({ files:[file] })){
      await navigator.share({ title:'Factura', text:'Vista previa de factura adjunta en PDF.', files:[file] });
      closeDoc();
      return;
    }
    await openPdfFile(file, filename);
    closeDoc();
  }catch(err){
    console.error(err);
    alert('No se pudo preparar el PDF. Se intentará descargarlo.');
    try{ downloadPdfFile(await buildInvoicePdfFile(preview, filename), filename); }catch(e){ console.error(e); }
  }
}

// Read the shared service records without altering their workflow or billing state.
function renderServices(){
  const query = ($('mServiceSearch')?.value || '').trim().toLowerCase();
  const rows = [...state.services].filter(s => {
    const status = s.status || s.fields?.[3] || '';
    const c = clientBy(s.clientId);
    return !['Completado','Completada','Cancelado','Cancelada','Facturado'].includes(status) && `${s.title || s.serviceType || ''} ${s.clientName || c.name || ''} ${s.date || ''}`.toLowerCase().includes(query);
  }).sort((a,b)=>String(a.date || '9999').localeCompare(String(b.date || '9999')));
  $('mServiceList').innerHTML = rows.length ? rows.map(s=>{
    const c=clientBy(s.clientId), address=c.address || c.city || '', phone=String(c.phone || '').replace(/[^+0-9]/g,'');
    return `<article class="row-card"><div class="top"><div><h4>${esc(s.title || s.serviceType || 'Servicio')}</h4><p>${esc(s.clientName || c.name || 'Cliente')}</p></div>${statusBadge(s.status || s.fields?.[3] || 'Programado')}</div><p>${esc(s.date || 'Sin fecha')} ${esc(s.time || '')}</p><p>${esc(address)}</p><div class="actions">${phone?`<a href="tel:${esc(phone)}">Llamar</a>`:''}${phoneLink(c)?`<a href="${phoneLink(c)}" target="_blank" rel="noopener">WhatsApp</a>`:''}${address?`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener">Ver ruta</a>`:''}<button data-new-invoice-client="${esc(s.clientId || '')}" type="button">Facturar cliente</button></div></article>`;
  }).join('') : '<div class="empty">No hay trabajos pendientes para esta búsqueda.</div>';
}
$('mServiceSearch')?.addEventListener('input', renderServices);

// Search clients without opening a long native select menu.
let returnClientPicker=null;
function chooseMobileClient(picker,id,fallbackName=''){
  const c=clientBy(id),select=$(picker),input=$(picker+'Search');
  if(!select||!input)return;
  const name=c.name||fallbackName;
  if(id&&!Array.from(select.options).some(o=>o.value===id))select.add(new Option(name||'Cliente',id));
  select.value=id||'';input.value=name;
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');
  $(picker+'Results').hidden=true;
  $(picker+'Selected').textContent=c.id?[c.phone||c.whatsapp,c.email,c.city].filter(Boolean).join(' · ')||'Cliente seleccionado':name?'Cliente de la factura':'Busca y selecciona un cliente existente.';
}
function showClientResults(picker){
  const input=$(picker+'Search'),box=$(picker+'Results');if(!input||!box)return;
  const rows=searchClients(state.clients,input.value,8);
  box.innerHTML=rows.length?rows.map((c,i)=>`<button id="${picker}Option${i}" type="button" role="option" aria-selected="false" data-pick-client="${esc(c.id)}" data-picker-id="${picker}"><b>${esc(c.name||'Cliente')}</b><small>${esc([c.phone||c.whatsapp,c.email||c.city].filter(Boolean).join(' · '))}</small></button>`).join(''):'<div class="empty">No hay coincidencias. Puedes crear un nuevo cliente.</div>';
  box.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
}
for(const picker of ['mInvClient','mFollowClient']){
  const input=$(picker+'Search');
  input?.addEventListener('input',()=>{$(picker).value='';$(picker+'Selected').textContent='Selecciona uno de los resultados.';showClientResults(picker);});
  input?.addEventListener('focus',()=>showClientResults(picker));
  input?.addEventListener('keydown',e=>{
    const box=$(picker+'Results');
    if(e.key==='Escape'){box.hidden=true;input.setAttribute('aria-expanded','false');return;}
    if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
    if(box.hidden){if(e.key==='Enter')return;showClientResults(picker);}
    const options=[...box.querySelectorAll('[data-pick-client]')];if(!options.length)return;
    e.preventDefault();let index=options.findIndex(o=>o.getAttribute('aria-selected')==='true');
    if(e.key==='Enter'){if(index>=0)chooseMobileClient(picker,options[index].dataset.pickClient);return;}
    index=e.key==='ArrowDown'?Math.min(index+1,options.length-1):Math.max(index-1,0);
    options.forEach((o,i)=>o.setAttribute('aria-selected',i===index?'true':'false'));
    input.setAttribute('aria-activedescendant',options[index].id);options[index].scrollIntoView({block:'nearest'});
  });
}
document.addEventListener('click',e=>{
  const choice=e.target.closest('[data-pick-client]');
  if(choice){chooseMobileClient(choice.dataset.pickerId,choice.dataset.pickClient);return;}
  const add=e.target.closest('[data-add-client]');
  if(add){returnClientPicker=add.dataset.addClient;switchTab('mClients');$('mNewClientPanel').open=true;$('mClientName').focus({preventScroll:true});$('mNewClientPanel').scrollIntoView({block:'start',behavior:'smooth'});return;}
  if(!e.target.closest('.client-picker'))for(const id of ['mInvClient','mFollowClient']){$(id+'Results').hidden=true;$(id+'Search').setAttribute('aria-expanded','false');}
  const agenda=e.target.closest('[data-agenda-filter]');if(agenda){agendaFilter=agenda.dataset.agendaFilter;document.querySelectorAll('[data-agenda-filter]').forEach(b=>b.classList.toggle('active',b===agenda));renderMobileTools();}
  const history=e.target.closest('[data-client-history]');if(history){$('mHistorySearch').value=clientBy(history.dataset.clientHistory).name||'';renderHistory();switchTab('mHistory');}
});
let agendaFilter='next';
function renderMobileTools(){
  const now=today(),end=plusDays(7);
  const services=sorted(state.services).filter(s=>!['Completado','Completada','Cancelado','Cancelada','Facturado'].includes(s.status||s.fields?.[3]||'')).filter(s=>agendaFilter==='today'?s.date===now:agendaFilter==='overdue'?s.date&&s.date<now:s.date>=now&&s.date<=end).reverse();
  $('mAgendaList').innerHTML=services.length?services.map(s=>{const c=clientBy(s.clientId),address=c.address||c.city;return `<article class="row-card"><div class="top"><div><h4>${esc(s.clientName||c.name||'Cliente')}</h4><p>${esc(s.title||s.serviceType||'Servicio')}</p></div>${statusBadge(s.status||'Pendiente')}</div><p>${esc(s.date||'Sin fecha')} ${esc(s.time||'')}</p><p>${esc(address||'Sin dirección')}</p><div class="actions">${address?`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener">Ver ruta</a>`:''}<button data-new-invoice-client="${esc(c.id||'')}" type="button">Facturar cliente</button></div></article>`;}).join(''):'<div class="empty">No hay trabajos en este periodo.</div>';
  const q=normalizeClientSearch($('mReceivableSearch').value);
  const invoices=sorted(state.invoices).filter(i=>!['Cancelada','Borrador'].includes(invoiceStatus(i))&&invoiceBalance(i)>0);
  $('mReceivableTotal').textContent=money(invoices.reduce((a,i)=>a+invoiceBalance(i),0))+' pendiente · '+invoices.length+' facturas';
  const filtered=invoices.filter(i=>normalizeClientSearch([i.number,i.clientName,clientBy(i.clientId).name].join(' ')).includes(q));
  $('mReceivableList').innerHTML=filtered.length?filtered.map(i=>`<article class="row-card"><div class="top"><div><h4>${esc(i.clientName||clientBy(i.clientId).name||'Cliente')}</h4><p>${esc(i.number||'Factura')} · Vence ${esc(i.dueDate||'Sin fecha')}</p></div>${statusBadge(invoiceStatus(i))}</div><p>Balance <b>${money(invoiceBalance(i))}</b></p><div class="actions"><button data-edit-invoice="${esc(i.id)}" type="button">Editar factura</button><button data-view-invoice="${esc(i.id)}" type="button">Ver factura</button><button data-share-invoice="${esc(i.id)}" type="button">Compartir</button><button data-mark-paid="${esc(i.id)}" type="button">Saldar factura</button></div></article>`).join(''):'<div class="empty">No hay balances para esta búsqueda.</div>';
}
function calculateMobilePrice(){
  const amount=Math.max(0,Number($('mCalcAmount').value)||0),discount=Math.min(100,Math.max(0,Number($('mCalcDiscount').value)||0)),rate=Math.min(100,Math.max(0,Number($('mCalcTax').value)||0));
  const net=amount*(1-discount/100),tax=net*rate/100;
  $('mCalcResult').innerHTML=`<div class="summary-row"><span>Descuento</span><b>${money(amount-net)}</b></div><div class="summary-row"><span>Subtotal</span><b>${money(net)}</b></div><div class="summary-row"><span>IVU</span><b>${money(tax)}</b></div><div class="summary-row total"><span>Total</span><b>${money(net+tax)}</b></div>`;
}
$('mReceivableSearch')?.addEventListener('input',renderMobileTools);
$('mFollowSearch')?.addEventListener('input',renderFollowups);
for(const id of ['mCalcAmount','mCalcDiscount','mCalcTax'])$(id)?.addEventListener('input',calculateMobilePrice);
calculateMobilePrice();

$('mInvoicesSearch')?.addEventListener('input',()=>{mobileInvoiceListLimit=40;renderMobileInvoiceList();});
$('mInvoicesStatus')?.addEventListener('change',()=>{mobileInvoiceListLimit=40;renderMobileInvoiceList();});
+s.low+' / ${c.oasisServiceRequest ? `<details><summary>Ver solicitud de Oasis</summary><p>${esc(c.notes||serviceRequestNotes(c.oasisServiceRequest)).replace(/\n/g,'<br>')}</p></details>` : ''}<div class="actions"><button data-new-invoice-client="${esc(c.id)}" type="button">Facturar</button><button data-client-history="${esc(c.id)}" type="button">Historial</button>${phoneLink(c) ? `<a href="${phoneLink(c)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<span class="badge">${fol.length} seg.</span></div></div>`; }).join('') : '<div class="empty">Sin clientes.</div>';
}
function renderHistory(){
  const q = String($('mHistorySearch')?.value || '').toLowerCase();
  const items = [];
  state.invoices.forEach(i => items.push({ invoiceId:i.id,date:i.date, type:'Factura', title:i.number, client:i.clientName, detail:`${i.serviceTitle || i.invoiceType || 'Servicio'} · ${money(i.total)} · ${invoiceStatus(i)}` }));
  state.payments.forEach(p => items.push({ date:p.date, type:'Cobro', title:p.invoiceNumber, client:'', detail:`${p.method || 'Pago'} · ${money(p.amount)}` }));
  state.followups.forEach(f => items.push({ date:f.dueDate, type:'Seguimiento', title:f.title || f.type, client:f.clientName, detail:`${followStatus(f)} · ${f.type || ''}` }));
  state.services.forEach(s => items.push({ date:s.date, type:'Servicio', title:s.title || s.serviceType || 'Servicio', client:s.clientName, detail:`${s.status || ''} · ${money(s.amount)}` }));
  const rows = items.filter(x => [x.title,x.client,x.detail,x.type].join(' ').toLowerCase().includes(q)).sort((a,b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0,80);
  $('mHistoryList').innerHTML = rows.length ? rows.map(x => `<div class="timeline-item"><div><h4>${esc(x.date || '—')} · ${esc(x.type)}</h4><p><b>${esc(x.client || '')}</b> ${esc(x.title || '')}</p><p>${esc(x.detail || '')}</p>${x.invoiceId?`<div class="actions"><button type="button" data-edit-invoice="${esc(x.invoiceId)}">Editar factura</button></div>`:''}</div></div>`).join('') : '<div class="empty">Sin historial.</div>';
}
function renderSyncDetails(){
  const installBox = $('mInstallBox');
  if(installBox) installBox.innerHTML = isStandalone() ? '<b>Instalada:</b> Nexus Mobile está corriendo como app PWA.' : '<b>Instalación iPhone/iPad:</b> abre en Safari → Compartir → Añadir a pantalla de inicio.';
  const online = navigator.onLine ? 'Online' : 'Offline';
  const standalone = isStandalone() ? 'App instalada' : 'Navegador';
  $('mSyncDetails').innerHTML = [['Versión', APP_VERSION], ['Estado', online], ['Modo', standalone], ['Clientes', state.clients.length], ['Facturas', state.invoices.length], ['Cobros', state.payments.length], ['Seguimientos', state.followups.length], ['Cotizaciones', state.quotes.length], ['Servicios', state.services.length]].map(x => `<div class="metric"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
}
function resetMobileInvoiceEditor(){
  editingInvoiceId=null;
  $('mInvoiceForm').reset();
  invoiceLines=[newLine()];
  invoiceMaterials=[];
  toggleMobileInventoryPrice();
  renderMobileInventoryPicker();renderMobileInventoryLines();
  $('mInvoiceEditorTitle').textContent='Nueva factura';
  $('mCancelInvoiceEdit').hidden=true;
  $('mSaveInvoice').textContent='Guardar factura';
  $('mSaveDraft').hidden=false;
  $('mInvNumber').readOnly=false;
  renderSelects();chooseMobileClient('mInvClient','');renderInvoiceLines();setInvoiceStatus('Pendiente');
}
function editMobileInvoice(id){
  const inv=state.invoices.find(i=>i.id===id);if(!inv)return;
  invoiceEditReturnView=document.querySelector('.mobile-view.active')?.id||'mInvoices';
  if(inv.status==='Cancelada')return alert('La factura está cancelada.');
  editingInvoiceId=id;
  invoiceMaterials=[];
  renderMobileInventoryPicker();renderMobileInventoryLines(inv.inventoryUsage||[]);
  const set=(id,value)=>{$(id).value=value??'';};
  switchTab('mInvoice');
  renderSelects();
  chooseMobileClient('mInvClient',inv.clientId,inv.clientName);
  set('mInvNumber',inv.number);set('mInvDate',inv.date);set('mInvDue',inv.dueDate||inv.date);
  for(const [id,value] of [['mInvType',inv.invoiceType||'Servicio'],['mInvPaymentMethod',inv.paymentMethod||'']]){
    const select=$(id);if(value&&!Array.from(select.options).some(o=>o.value===value))select.add(new Option(value,value));set(id,value);
  }
  set('mInvNotes',inv.notes||'');
  const items=inv.items?.length?inv.items:[{description:inv.serviceTitle||inv.serviceType||'Servicio',qty:1,price:inv.subtotal??inv.total??0,taxable:Number(inv.ivu||inv.tax||0)>0}];
  invoiceLines=items.map(l=>({...newLine(l.description||l.desc||'',l.qty??l.quantity??1,l.price??l.unitPrice??0,l.discount||0,l.taxable!==false),laborCategory:l.laborCategory||'',inventoryItemId:l.inventoryItemId||''}));
  $('mInvoiceEditorTitle').textContent='Editar factura '+(inv.number||'');
  $('mSaveInvoice').textContent='Guardar cambios';$('mCancelInvoiceEdit').hidden=false;$('mSaveDraft').hidden=true;
  $('mInvNumber').readOnly=true;
  renderInvoiceLines();setInvoiceStatus(invoicePaid(inv)>0?'Pendiente':inv.status||'Pendiente');
  $('mInvoiceEditorTitle').scrollIntoView({block:'start'});
}
async function saveInvoice(forcedStatus){
  if(invoiceSaving)return;
  const existing=editingInvoiceId?state.invoices.find(i=>i.id===editingInvoiceId):null;
  if(editingInvoiceId&&!existing)return alert('No se encuentra la factura. Vuelve a abrirla.');
  const selectedClientId=$('mInvClient').value;
  const c=clientBy(selectedClientId);
  const sameClient=existing && selectedClientId===(existing.clientId||'');
  const selectedName=String(c.name||'').trim();
  if(!sameClient && (!c.id||!selectedName))return alert('Selecciona cliente.');
  ensureLines();
  const validLines = [...invoiceLines, ...(existing ? [] : billedInventoryLines())].filter(l => String(l.description || '').trim() && Number(l.qty || 0) > 0);
  if(!validLines.length) return alert('Añade al menos una línea con descripción y cantidad.');
  const calc = invoiceCalc();
  let status = forcedStatus || $('mInvStatus').value || 'Pendiente';
  if(existing){const paid=invoicePaid(existing);if(existing.status==='Pagada'&&paid===0){if(Math.abs(calc.total-Number(existing.total))>0.005)return alert('Esta factura figura pagada sin cobros vinculados. Revisa sus cobros antes de cambiar el total.');status='Pagada';}if(calc.total+0.005<paid)return alert('El total no puede ser menor al importe ya cobrado.');if(status==='Pagada'&&existing.status!=='Pagada'&&calc.total-paid>0.005)return alert('Guarda los cambios como pendiente y registra el pago desde Saldar factura.');status=paid>0?(calc.total-paid<=0.005?'Pagada':'Parcial'):(existing.status==='Pagada'?'Pagada':status==='Borrador'?'Borrador':'Pendiente');}
  const number = $('mInvNumber').value || 'INV-M-' + String(Date.now()).slice(-7);
  const payload = { number, date:$('mInvDate').value, dueDate:$('mInvDue').value, ...(!sameClient ? {clientId:c.id,clientName:selectedName} : {}),
    ...(sameClient && !String(existing.clientName||'').trim() && selectedName ? {clientName:selectedName} : {}),
    invoiceType:$('mInvType').value,
    ...(!existing ? {serviceTitle:validLines[0].description} : {}), items:validLines.map(l => ({ description:l.description, qty:Number(l.qty||1), price:Number(l.price||0), discount:Number(l.discount||0), taxable:l.taxable !== false, total:lineNet(l), laborCategory:l.laborCategory||'', ...(l.inventoryItemId ? {inventoryItemId:l.inventoryItemId} : {}) })), subtotal:calc.subtotal, discount:calc.discount, ivu:calc.ivu, tax:calc.ivu, taxPercent:taxRate()*100, total:calc.total, status, notes:$('mInvNotes').value, terms:'Pago según acuerdo.', sourceType:'mobile-v62', paymentMethod:$('mInvPaymentMethod').value || '', updatedAt:serverTimestamp(), createdAt:serverTimestamp() };
  const materials=existing ? [] : [...invoiceMaterials];
  invoiceSaving=true;const button=$('mSaveInvoice');if(button)button.disabled=true;
  try{
  if(existing){
    delete payload.createdAt;delete payload.sourceType;delete payload.terms;payload.number=existing.number;
    await updateDoc(docRef('invoices',existing.id),payload);
    const updated={...existing,...payload};state.invoices=state.invoices.map(i=>i.id===existing.id?updated:i);lastCreatedInvoiceId=existing.id;
    const back=invoiceEditReturnView;resetMobileInvoiceEditor();renderAll();if(back)switchTab(back);openInvoiceDoc(existing.id,updated);return;
  }
  payload.number=await nextInvoiceNumber(db,uid(),state.invoices,payload.date);
  const payment=status==='Pagada' ? {invoiceNumber:payload.number,date:payload.date||today(),
    method:payload.paymentMethod||'Móvil',amount:calc.total,note:'Pago registrado al crear factura móvil',
    createdAt:serverTimestamp()} : null;
  const ref=materials.length
    ? await saveMobileInvoiceWithInventory(payload,materials,payment)
    : await addDoc(colRef('invoices'),payload);
  lastCreatedInvoiceId=ref.id;
  if(payment && !materials.length)await addDoc(colRef('payments'),{...payment,invoiceId:ref.id});
  await createAutoFollowupFromInvoice(ref.id, payload).catch(err => console.warn('No se pudo crear seguimiento automático:', err));
  resetMobileInvoiceEditor();openInvoiceDoc(null, { id:ref.id, ...payload });
  }catch(error){alert('No se pudo guardar la factura: '+(error.message||error));}
  finally{invoiceSaving=false;if(button)button.disabled=false;}
}
async function saveMobileInvoiceWithInventory(payload,materials,payment){
  const invoice=doc(colRef('invoices'));
  const paymentRef=payment ? doc(colRef('payments')) : null;
  const refs=materials.map(line=>docRef('inventory',line.id));
  return runTransaction(db,async tx=>{
    const stocks=await Promise.all(refs.map(ref=>tx.get(ref)));
    materials.forEach((line,index)=>{
      const current=stocks[index].data();
      if(!current || current.archivedAt || current.name!==line.name || current.unit!==line.unit){
        throw Error('Cambió el registro de '+line.name+'. Quita el material y vuelve a seleccionarlo.');
      }
      const {stock,cost}=consumeStock(current,line.used);
      if(cost!==line.cost)throw Error('Cambió el costo de '+line.name+'. Quita el material y vuelve a seleccionarlo.');
      tx.update(refs[index],{units:stock.units,value:stock.value,updatedAt:serverTimestamp()});
    });
    const materialCost=materials.reduce((sum,line)=>sum+line.cost,0)/100;
    tx.set(invoice,{...payload,inventoryUsage:materials,materialCost});
    if(paymentRef)tx.set(paymentRef,{...payment,invoiceId:invoice.id});
    return invoice;
  });
}

async function createAutoFollowupFromInvoice(invoiceId, inv){
  const type = String(inv.invoiceType || inv.type || '').toLowerCase();
  const shouldCreate = type.includes('mant') || type.includes('instal');
  if(!shouldCreate || !inv.clientId) return;
  const dueDate = plusMonths(inv.date || today(), 6);
  const followType = type.includes('instal') ? 'Instalación' : 'Mantenimiento';
  await addDoc(colRef('followups'), cleanPayload({
    clientId:inv.clientId,
    clientName:inv.clientName || '',
    clientPhone:clientBy(inv.clientId).phone || clientBy(inv.clientId).whatsapp || '',
    type:followType,
    title:followType === 'Instalación' ? 'Seguimiento post-instalación / mantenimiento 6 meses' : 'Mantenimiento preventivo 6 meses',
    date:dueDate,
    dueDate,
    nextDate:dueDate,
    intervalMonths:6,
    status:'Programado',
    priority:'Normal',
    channel:'WhatsApp',
    note:'Creado automáticamente desde factura móvil.',
    sourceType:'invoice-mobile',
    sourceId:invoiceId,
    createdByUid:uid(),
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  }));
}
async function completeFollowup(id){
  const f = state.followups.find(x => x.id === id); if(!f) return;
  try{
    await updateDoc(docRef('followups', id), { status:'Completado', completedAt:today(), updatedAt:serverTimestamp() });
    if(String(f.type || '').toLowerCase().includes('mant')){
      const dueDate = plusMonths(today(), Number(f.intervalMonths || 6));
      await addDoc(colRef('followups'), cleanPayload({ clientId:f.clientId || '', clientName:f.clientName || '', clientPhone:f.clientPhone || '', assetId:f.assetId || '', assetName:f.assetName || '', type:'Mantenimiento', title:f.title || 'Mantenimiento preventivo 6 meses', date:dueDate, dueDate, nextDate:dueDate, intervalMonths:Number(f.intervalMonths || 6), status:'Programado', priority:f.priority || 'Normal', channel:f.channel || 'WhatsApp', sourceType:'recurring-mobile', sourceId:id, createdByUid:uid(), createdAt:serverTimestamp(), updatedAt:serverTimestamp() }));
    }
    showMobileNotice('Seguimiento completado.', 'ok');
  }catch(err){
    console.error('Error completando seguimiento:', err);
    showMobileNotice(firebaseMessage(err), 'danger');
    alert(firebaseMessage(err));
  }
}
async function markInvoicePaid(id){ const inv = state.invoices.find(i => i.id === id); if(!inv || invoiceStatus(inv) === 'Cancelada') return; const bal = invoiceBalance(inv); if(bal <= 0) return; await addDoc(colRef('payments'), { invoiceId:inv.id, invoiceNumber:inv.number, date:today(), method:'Móvil', amount:bal, note:'Pago registrado desde Nexus Mobile', createdAt:serverTimestamp() }); await updateDoc(docRef('invoices', id), { status:'Pagada', paymentMethod:'Móvil', updatedAt:serverTimestamp() }); }
async function imageToDataUrl(src){
  if(!src) return '';
  try{
    if(String(src).startsWith('data:image')) return src;
    const res = await fetch(src, { cache:'force-cache' });
    if(!res.ok) throw new Error('Logo no disponible');
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('No se pudo leer logo'));
      reader.readAsDataURL(blob);
    });
  }catch(err){
    return '';
  }
}
async function getPdfLogoDataUrl(){
  const p = state.profile || {};
  const candidates = [p.logoPdf, p.logoDashboard, p.logo, './assets/logo.png', 'assets/logo.png'];
  for(const src of candidates){
    const data = await imageToDataUrl(src);
    if(data) return data;
  }
  return '';
}
function fitText(docp, text, x, y, maxWidth, lineHeight=11, maxLines=3){
  const lines = docp.splitTextToSize(String(text || ''), maxWidth).slice(0, maxLines);
  lines.forEach((line, idx) => docp.text(line, x, y + (idx * lineHeight)));
  return y + Math.max(1, lines.length) * lineHeight;
}
function drawLabelBox(docp, x, y, w, h, label, value, opts={}){
  docp.setDrawColor(70,70,70); docp.setLineWidth(.8); docp.roundedRect(x, y, w, h, 4, 4);
  docp.setTextColor(20,20,20); docp.setFont('helvetica','bold'); docp.setFontSize(8);
  docp.text(String(label || '').toUpperCase(), x+8, y+12);
  docp.setFont('helvetica', opts.bold ? 'bold' : 'normal'); docp.setFontSize(opts.size || 9);
  if(opts.center){ docp.text(String(value || ''), x+w/2, y+h/2+5, { align:'center' }); }
  else { fitText(docp, value, x+8, y+28, w-16, 11, opts.lines || 3); }
}
function addPdfFooter(docp, pageNo=1){
  const p = state.profile || {};
  docp.setFont('helvetica','italic'); docp.setFontSize(10); docp.setTextColor(30,30,30);
  docp.text('¡Gracias por confiar en nosotros!', 297.5, 805, { align:'center' });
  docp.setFont('helvetica','bold'); docp.setFontSize(8);
  docp.text(String(p.businessName || 'Oasis Air Cleaner Services LLC'), 297.5, 820, { align:'center' });
  docp.setFont('helvetica','normal'); docp.text(String(pageNo), 540, 820, { align:'right' });
}
async function buildInvoicePdfFile(inv, filename){
  if(!window.jspdf?.jsPDF) throw new Error('Motor PDF no disponible.');
  const { jsPDF } = window.jspdf;
  const docp = new jsPDF({ unit:'pt', format:'a4', compress:true });
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const existing = inv.id ? state.invoices.find(i => i.id === inv.id) : null;
  const paid = existing ? invoicePaid(existing) : (String(inv.status || '') === 'Pagada' ? totals.total : Number(inv.paid || 0));
  const bal = existing ? invoiceBalance(existing) : Math.max(0, totals.total - paid);
  const status = existing ? invoiceStatus(existing) : (bal <= 0 || String(inv.status || '') === 'Pagada' ? 'Pagada' : (String(inv.status || '') || 'Pendiente'));
  const logo = await getPdfLogoDataUrl();
  const items = Array.isArray(inv.items) && inv.items.length ? inv.items : [{ description:inv.serviceTitle || inv.invoiceType || 'Servicio', qty:1, price:totals.subtotal, discount:0 }];

  const W = docp.internal.pageSize.getWidth();
  const H = docp.internal.pageSize.getHeight();
  const M = 54;
  const navy = [9, 42, 82];
  const blue = [17, 72, 132];
  const line = [212, 221, 232];
  const light = [245, 248, 252];
  let pageNo = 1;

  const txt = (text, x, y, opts={}) => {
    docp.setFont('helvetica', opts.bold ? 'bold' : (opts.italic ? 'italic' : 'normal'));
    docp.setFontSize(opts.size || 9);
    if(opts.color) docp.setTextColor(...opts.color); else docp.setTextColor(16,24,40);
    docp.text(String(text ?? ''), x, y, opts.align ? { align:opts.align, maxWidth:opts.maxWidth } : (opts.maxWidth ? { maxWidth:opts.maxWidth } : undefined));
  };
  const moneyText = n => money(n).replace(/\u00a0/g,' ');
  const box = (x,y,w,h, opts={}) => {
    docp.setDrawColor(...(opts.stroke || line));
    docp.setLineWidth(opts.lineWidth || .8);
    if(opts.fill){ docp.setFillColor(...opts.fill); docp.roundedRect(x,y,w,h,opts.r||4,opts.r||4,'FD'); }
    else docp.roundedRect(x,y,w,h,opts.r||4,opts.r||4,'S');
  };
  const wrap = (text, width) => docp.splitTextToSize(String(text || ''), width);
  const addFooter = () => {
    txt('¡Gracias por su preferencia!', W/2, H-82, { size:12, italic:true, color:blue, align:'center' });
    docp.setDrawColor(...line); docp.line(M, H-58, W-M, H-58);
    txt(String(p.businessName || 'Oasis Air Cleaner Services LLC').toUpperCase(), W/2-34, H-38, { size:7, bold:true, color:[100,116,139], align:'right' });
    txt('|', W/2, H-38, { size:7, color:[100,116,139], align:'center' });
    txt('Gracias por su preferencia', W/2+34, H-38, { size:7, color:[100,116,139] });
    txt(String(pageNo), W-M, H-38, { size:7, color:[100,116,139], align:'right' });
  };
  const newPage = () => { addFooter(); docp.addPage(); pageNo += 1; y = M; };

  // Header igual al documento corporativo de escritorio: logo/empresa izquierda, contacto derecha, título al centro.
  if(logo){
    try{ docp.addImage(logo, 'PNG', M, 42, 64, 48, undefined, 'FAST'); }catch(e){}
  }
  txt(String(p.businessName || 'Oasis Air Cleaner Services LLC').toUpperCase(), M + (logo ? 76 : 0), 56, { size:18, bold:true, color:navy, maxWidth:260 });
  if(p.email) txt(p.email, M + (logo ? 76 : 0), 82, { size:8, color:[71,85,105] });

  const contactX = W - M;
  const contactLines = [p.address || 'TRUJILLO ALTO, PR. 00976', p.phone || '787-664-3079', p.email || 'oasisairconditioner@icloud.com', p.web || p.website || ''].filter(Boolean);
  contactLines.forEach((l,i)=>txt(l, contactX, 52 + i*12, { size:8, bold:i===0, color:[71,85,105], align:'right' }));
  docp.setDrawColor(...line); docp.line(W-162, 45, W-162, 98);

  txt('FACTURA', W/2, 140, { size:22, bold:true, color:navy, align:'center' });
  txt(`No. de Factura: ${inv.number || 'Factura'}`, M, 128, { size:8.5, bold:true });
  txt(`Fecha: ${niceDate(inv.date || today())}`, M, 146, { size:8.5, bold:true });
  txt(`Vence: ${inv.dueDate ? niceDate(inv.dueDate) : '—'}`, M, 164, { size:8.5, bold:true });

  box(W-154, 116, 100, 54, { stroke:line, fill:[255,255,255] });
  docp.setFillColor(...navy); docp.roundedRect(W-154, 116, 100, 22, 4, 4, 'F');
  txt('ESTADO', W-104, 131, { size:7.5, bold:true, color:[255,255,255], align:'center' });
  txt(String(status).toUpperCase(), W-104, 157, { size:10, bold:true, color: status === 'Pagada' ? [22,101,52] : navy, align:'center' });

  docp.setDrawColor(...line); docp.line(M, 190, W-M, 190);

  // Cliente
  const cardY = 214;
  box(M, cardY, 235, 82, { stroke:line, fill:[255,255,255] });
  box(M+250, cardY, W-M-(M+250), 82, { stroke:line, fill:[255,255,255] });
  txt('CLIENTE', M+12, cardY+18, { size:7.5, bold:true, color:blue });
  const cName = inv.clientName || c.name || '';
  txt(cName, M+12, cardY+38, { size:9, bold:true, maxWidth:210 });
  txt('Teléfono:', M+262, cardY+20, { size:7.5, bold:true, color:blue });
  txt(c.phone || inv.clientPhone || '—', M+262, cardY+38, { size:8.5 });
  txt('Dirección:', M+262, cardY+56, { size:7.5, bold:true, color:blue });
  wrap(c.address || inv.address || c.city || '—', W-M-(M+274)).slice(0,2).forEach((l,i)=>txt(l, M+262, cardY+72+i*10, { size:8 }));

  // Tabla de partidas
  let y = 328;
  const tableX = M, tableW = W - M*2;
  const colDescW = 285, colQtyW = 68, colPriceW = 105, colTotalW = tableW - colDescW - colQtyW - colPriceW;
  const drawItemsHeader = () => {
    docp.setFillColor(...navy); docp.roundedRect(tableX, y, tableW, 26, 3, 3, 'F');
    txt('DESCRIPCIÓN', tableX+10, y+17, { size:7.5, bold:true, color:[255,255,255] });
    txt('CANT.', tableX+colDescW+colQtyW/2, y+17, { size:7.5, bold:true, color:[255,255,255], align:'center' });
    txt('PRECIO UNIT.', tableX+colDescW+colQtyW+colPriceW/2, y+17, { size:7.5, bold:true, color:[255,255,255], align:'center' });
    txt('TOTAL', tableX+tableW-10, y+17, { size:7.5, bold:true, color:[255,255,255], align:'right' });
    y += 26;
  };
  drawItemsHeader();
  items.forEach((it)=>{
    const desc = String(it.description || 'Servicio');
    const qty = Number(it.qty || 1);
    const price = Number(it.price || 0);
    const discount = Number(it.discount || 0);
    const total = lineNet(it);
    const lines = wrap(desc, colDescW-18);
    const rowH = Math.max(42, 18 + lines.length * 12);
    if(y + rowH > 628){ newPage(); drawItemsHeader(); }
    docp.setDrawColor(...line); docp.setFillColor(255,255,255); docp.rect(tableX, y, tableW, rowH, 'FD');
    docp.line(tableX+colDescW, y, tableX+colDescW, y+rowH);
    docp.line(tableX+colDescW+colQtyW, y, tableX+colDescW+colQtyW, y+rowH);
    docp.line(tableX+colDescW+colQtyW+colPriceW, y, tableX+colDescW+colQtyW+colPriceW, y+rowH);
    lines.slice(0,4).forEach((l,i)=>txt(l, tableX+10, y+19+i*12, { size:8.2, bold:i===0 }));
    txt(qty.toFixed(2), tableX+colDescW+colQtyW/2, y+22, { size:8, align:'center' });
    txt(moneyText(price), tableX+colDescW+colQtyW+colPriceW-10, y+22, { size:8, align:'right' });
    txt(moneyText(total), tableX+tableW-10, y+22, { size:8, bold:true, align:'right' });
    y += rowH;
  });

  // Bloques inferiores y totales
  y += 28;
  if(y > 610){ newPage(); }
  const lowerY = y;
  box(M, lowerY, 240, 76, { stroke:line, fill:[255,255,255] });
  txt('NOTAS', M+12, lowerY+18, { size:7.5, bold:true, color:blue });
  wrap(inv.notes || 'Gracias por su preferencia.', 216).slice(0,4).forEach((l,i)=>txt(l, M+12, lowerY+38+i*11, { size:8 }));

  box(M, lowerY+92, 240, 76, { stroke:line, fill:[255,255,255] });
  txt('CONDICIONES', M+12, lowerY+110, { size:7.5, bold:true, color:blue });
  wrap(invoicePaymentTerms(inv, inv.terms || inv.conditions || 'Pago según acuerdo.'), 216).slice(0,4).forEach((l,i)=>txt(l, M+12, lowerY+130+i*11, { size:8 }));

  const tx = W - M - 210;
  const tw = 210;
  const rh = 26;
  const totalRows = [
    ['SUBTOTAL', totals.subtotal, false, [255,255,255]],
    [`IVU (${totals.taxPercent}%)`, totals.ivu, false, [255,255,255]],
    ['TOTAL', totals.total, true, [239,246,255]],
    ['PAGADO', paid, false, [255,255,255]],
    ['BALANCE', bal, true, [219,245,226]]
  ];
  let ty = lowerY;
  totalRows.forEach(([label,val,bold,fill])=>{
    docp.setFillColor(...fill); docp.setDrawColor(...line); docp.rect(tx, ty, tw, rh, 'FD');
    docp.line(tx+118, ty, tx+118, ty+rh);
    txt(label, tx+108, ty+17, { size:8.5, bold:!!bold, align:'right', color:navy });
    txt(moneyText(val), tx+200, ty+17, { size:8.5, bold:!!bold, align:'right', color:navy });
    ty += rh;
  });

  addFooter();
  const blob = docp.output('blob');
  return new File([blob], filename || `Factura-${inv.number || 'Nexus'}.pdf`, { type:'application/pdf' });
}
const mobilePortalLoaded=new Set();
const mobilePortalPublisher=createPortalSyncScheduler({getState:()=>state,getOwner:()=>uid(),isReady:()=>COLS.every(c=>mobilePortalLoaded.has(c)),syncClient:id=>syncMobilePortal(id),onError:(e,id)=>console.warn('Portal pendiente de sincronizar:',id,e.code||e.message)});
function scheduleMobilePortals(){mobilePortalPublisher.markAll();}
async function syncMobilePortal(clientId){
  if(!COLS.every(c=>mobilePortalLoaded.has(c)))throw new Error('Espere a que termine la sincronización antes de compartir el historial.');
  const c=clientBy(clientId);if(!c.id)throw new Error('La factura necesita un cliente vinculado.');
  const owner=uid(),token=c.portalToken||crypto.randomUUID(),p=state.profile||{};
  const calendarUrl=p.calendarProvider==='google'?(p.googleCalendarUrl||p.confirmafyCalendarUrl):(p.confirmafyCalendarUrl||p.googleCalendarUrl);
  const payload=buildClientPortalPayload({state,client:c,ownerId:owner,token,business:{name:p.businessName||'Nexus Business',phone:p.phone||'',whatsapp:p.whatsapp||'',email:p.email||'',address:p.address||'',logo:p.logoDashboard||p.logoPdf||'',calendarUrl:calendarUrl||'https://confirmafy.com/oasis-services-pr'},serialize:{invoice:i=>({...mobilePortalInvoice(i)})}});
  await setDoc(doc(db,'clientPortals',token),payload,{mergeFields:Object.keys(payload)});
  if(c.portalToken!==token||!c.portalEnabled){
    await updateDoc(doc(db,'users',owner,'clients',c.id),{portalToken:token,portalEnabled:true});
    c.portalToken=token;c.portalEnabled=true;
  }
  const url=new URL('./portal/',location.href);url.search='?access='+encodeURIComponent(token);return url.href;
}
function mobilePortalInvoice(i){
  const totals=invoiceTotalsDoc(i);
  return {id:i.id,number:i.number||'',date:i.date||'',dueDate:i.dueDate||'',serviceTitle:i.serviceTitle||'',status:invoiceStatus(i),total:totals.total,subtotal:totals.subtotal,tax:totals.ivu,taxPercent:totals.taxPercent,discount:totals.discount||0,paid:invoicePaid(i),balance:invoiceStatus(i)==='Cancelada'?0:invoiceBalance(i),items:(i.items||[]).map(x=>({description:x.description||'',qty:Number(x.qty??1),price:Number(x.price||0),total:lineNet(x)})),notes:i.notes||'',terms:invoicePaymentTerms(i,i.terms||'Pago según acuerdo.')};
}
async function shareInvoice(id){
  const inv = state.invoices.find(i => i.id === id);
  if(!inv) return;
  const filename = `Factura-${String(inv.number || id).replace(/[^a-z0-9_-]+/gi,'-')}.pdf`;
  const btn = document.querySelector(`[data-share-invoice="${CSS.escape(id)}"]`);
  const oldText = btn ? btn.textContent : '';
  try{
    if(btn){ btn.disabled = true; btn.textContent = 'Generando PDF…'; }
    await sleep(30);
    const portalLink=await syncMobilePortal(inv.clientId);
    const documentLink=await shortDocumentLink(portalLink,'invoice',inv.id,/oasis/i.test(state.profile?.businessName||'')?'https://oasisservicepr.com/f/':undefined);
    const file = await buildInvoicePdfFile(inv, filename);
    if(!file || file.size < 10000) throw new Error('PDF vacío o inválido.');
    if(navigator.share && navigator.canShare && navigator.canShare({ files:[file] })){
      if(btn) btn.textContent = 'Compartiendo…';
      await navigator.share({ title:`Factura ${inv.number || ''}`, text:'Factura adjunta en PDF. Consulte su historial y próximos servicios: '+documentLink, files:[file] });
      closeDoc();
      return;
    }
    await openPdfFile(file, filename);
    closeDoc();
  }catch(err){
    if(err.name==='AbortError')return;
    console.error('PDF share failed', err);
    alert('No se pudo compartir directamente. Se abrirá/descargará el PDF para compartirlo desde Archivos.');
    try{
      const file = await buildInvoicePdfFile(inv, filename);
      downloadPdfFile(file, filename);
    }catch(e){ console.error(e); }
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = oldText || 'Compartir'; }
  }
}
function downloadPdfFile(file, filename){
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || file.name || 'Factura.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 15000);
}
function fileToDataUrl(file){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('No se pudo leer el PDF.'));
    reader.readAsDataURL(file);
  });
}
async function openPdfFile(file, filename, targetWindow=null){
  // iOS PWA: blob URLs suelen abrir como about:blank.
  // Solución: crear un visor HTML real y embeber el PDF como data URL.
  if(isIOSPWA()){
    await openPdfInIOSViewer(file, filename, targetWindow);
    return;
  }
  const url = URL.createObjectURL(file);
  if(targetWindow && !targetWindow.closed){
    targetWindow.location.href = url;
  }else{
    const opened = window.open(url, '_blank');
    if(!opened) downloadPdfFile(file, filename);
  }
  setTimeout(()=>URL.revokeObjectURL(url), 120000);
}
async function openPdfInIOSViewer(file, filename, targetWindow=null){
  const safeName = filename || file.name || 'Factura.pdf';
  const dataUrl = await fileToDataUrl(file);
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${safeName}</title><style>body{margin:0;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif}.bar{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.96);backdrop-filter:blur(16px);padding:14px 16px;border-bottom:1px solid #e2e8f0;display:flex;gap:10px;align-items:center;justify-content:space-between}.bar b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.actions{display:flex;gap:8px}a,button{border:1px solid #bfdbfe;background:#fff;color:#1d4ed8;border-radius:12px;padding:10px 12px;font-weight:800;text-decoration:none;font-size:14px}.primary{background:#2563eb;color:white;border-color:#2563eb}.note{padding:10px 16px;color:#475569;font-size:13px}.viewer{height:calc(100vh - 112px);width:100%;border:0;background:#fff}object,iframe{width:100%;height:100%;border:0}.fallback{padding:24px;text-align:center}</style></head><body><div class="bar"><b>${safeName}</b><div class="actions"><a class="primary" href="${dataUrl}" download="${safeName}">Descargar</a><button onclick="window.print()">Imprimir</button></div></div><div class="note">Para compartir: toca Descargar y luego usa el botón de compartir de iPhone/iPad desde Archivos o Vista previa.</div><div class="viewer"><object data="${dataUrl}" type="application/pdf"><iframe src="${dataUrl}"></iframe><div class="fallback"><p>Tu iPhone no mostró el PDF incrustado.</p><p><a class="primary" href="${dataUrl}" download="${safeName}">Descargar PDF</a></p></div></object></div></body></html>`;
  let w = targetWindow && !targetWindow.closed ? targetWindow : null;
  if(!w) w = window.open('', '_blank');
  if(w && !w.closed){
    w.document.open();
    w.document.write(html);
    w.document.close();
  }else{
    downloadPdfFile(file, safeName);
  }
}
async function buildInvoicePdfFileFallback(inv, filename){
  if(!window.jspdf?.jsPDF) throw new Error('Motor PDF no disponible.');
  const { jsPDF } = window.jspdf;
  const docp = new jsPDF({ unit:'pt', format:'a4' });
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const status = invoiceStatus(inv);
  let y = 42;
  docp.setFont('helvetica','bold'); docp.setFontSize(18); docp.text(p.businessName || 'Nexus Business', 42, y);
  y += 24; docp.setFontSize(28); docp.text('FACTURA', 42, y);
  y += 26; docp.setFont('helvetica','normal'); docp.setFontSize(11);
  docp.text(`No.: ${inv.number || ''}`, 42, y); docp.text(`Estado: ${status}`, 360, y); y += 16;
  docp.text(`Fecha: ${niceDate(inv.date)}`, 42, y); docp.text(`Vence: ${niceDate(inv.dueDate)}`, 360, y); y += 24;
  docp.setFont('helvetica','bold'); docp.text('Cliente', 42, y); y += 15;
  docp.setFont('helvetica','normal'); docp.text(String(inv.clientName || c.name || ''), 42, y); y += 14;
  if(c.phone) { docp.text(`Tel: ${c.phone}`, 42, y); y += 14; }
  if(c.address || c.city) { docp.text(`Dirección: ${c.address || c.city}`, 42, y, { maxWidth:500 }); y += 24; }
  y += 8; docp.setFont('helvetica','bold');
  docp.text('Descripción', 42, y); docp.text('Cant.', 330, y); docp.text('Precio', 400, y); docp.text('Total', 500, y); y += 12;
  docp.line(42, y, 552, y); y += 18; docp.setFont('helvetica','normal');
  const items = Array.isArray(inv.items) && inv.items.length ? inv.items : [{description:inv.serviceTitle||inv.invoiceType||'Servicio', qty:1, price:totals.subtotal}];
  items.forEach(it=>{
    const desc = String(it.description || 'Servicio');
    docp.text(desc, 42, y, { maxWidth:260 });
    docp.text(String(it.qty || 1), 340, y, { align:'right' });
    docp.text(money(it.price || 0), 455, y, { align:'right' });
    docp.text(money(lineNet(it)), 552, y, { align:'right' });
    y += Math.max(20, Math.ceil(desc.length/38)*14);
    if(y > 720){ docp.addPage(); y = 42; }
  });
  y += 12; docp.line(340, y, 552, y); y += 18;
  docp.text('Subtotal', 380, y); docp.text(money(totals.subtotal), 552, y, { align:'right' }); y += 16;
  docp.text(`IVU (${totals.taxPercent}%)`, 380, y); docp.text(money(totals.ivu), 552, y, { align:'right' }); y += 20;
  docp.setFont('helvetica','bold'); docp.setFontSize(14); docp.text('TOTAL', 380, y); docp.text(money(totals.total), 552, y, { align:'right' }); y += 22;
  docp.setFontSize(11); docp.text('Balance', 380, y); docp.text(money(invoiceBalance(inv)), 552, y, { align:'right' });
  const blob = docp.output('blob');
  return new File([blob], filename || `Factura-${inv.number || 'Nexus'}.pdf`, { type:'application/pdf' });
}
function invoiceShareText(inv){ return `${state.profile?.businessName || 'Nexus Business'}\nFactura: ${inv.number}\nCliente: ${inv.clientName}\nTotal: ${money(inv.total)}\nEstado: ${invoiceStatus(inv)}\nBalance: ${money(invoiceBalance(inv))}`; }
function buildInvoicePreviewObject(number='Vista previa'){
  const c = clientBy($('mInvClient')?.value); const calc = invoiceCalc();
  return { number, date:$('mInvDate')?.value || today(), dueDate:$('mInvDue')?.value || plusDays(15), clientName:c.name || 'Cliente', invoiceType:$('mInvType')?.value || 'Servicio', items:[...invoiceLines,...billedInventoryLines()].filter(l=>l.description.trim()&&l.qty>0).map(l => ({ description:l.description, qty:l.qty, price:l.price, discount:l.discount, taxable:l.taxable, total:lineNet(l) })), subtotal:calc.subtotal, discount:calc.discount, ivu:calc.ivu, taxPercent:taxRate()*100, total:calc.total, status:$('mInvStatus')?.value || 'Pendiente', notes:$('mInvNotes')?.value || '' };
}

function niceDate(v){
  if(!v) return '';
  const parts = String(v).split('-');
  if(parts.length === 3){
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-PR', { year:'numeric', month:'long', day:'numeric' });
  }
  return String(v);
}
function invoiceTotalsDoc(inv){
  const itemsSubtotal = Array.isArray(inv.items) && inv.items.length ? inv.items.reduce((a,it)=>a + (Number(it.qty || 1) * Number(it.price || 0)), 0) : 0;
  const itemsDiscount = Array.isArray(inv.items) && inv.items.length ? inv.items.reduce((a,it)=>a + Number(it.discount || 0), 0) : 0;
  const subtotal = Number(inv.subtotal ?? (itemsSubtotal || Number(inv.total || 0)));
  const discount = Number(inv.discount ?? itemsDiscount ?? 0);
  const ivu = Number(inv.ivu ?? inv.tax ?? 0);
  const total = Number(inv.total ?? (subtotal - discount + ivu));
  return { subtotal, discount, ivu, total, taxPercent:Number(inv.taxPercent ?? state.profile?.tax ?? 0) };
}
function invoiceDocFooter(){
  const p = state.profile || {};
  return `</div><div class="invoice-thanks">¡Gracias por su preferencia!</div><div class="invoice-footer"><span>${esc(p.businessName || 'Empresa')}</span><span>Gracias por su preferencia</span></div></div>`;
}
function buildDesktopInvoiceDocument(inv){
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const existing = currentDocId ? state.invoices.find(i => i.id === currentDocId) : null;
  const paid = existing ? invoicePaid(existing) : (String(inv.status || '') === 'Pagada' ? totals.total : 0);
  const bal = existing ? invoiceBalance(existing) : Math.max(0, totals.total - paid);
  const status = existing ? invoiceStatus(existing) : (bal <= 0 || String(inv.status || '') === 'Pagada' ? 'Pagada' : (String(inv.status || '') || 'Pendiente'));
  const logo = p.logoPdf || p.logoDashboard;
  const itemList = Array.isArray(inv.items) && inv.items.length ? inv.items : [{ description:inv.serviceTitle || inv.invoiceType || 'Servicio', qty:1, price:totals.subtotal }];
  const rows = itemList.map(it => `<tr><td>${esc(it.description || 'Servicio')}</td><td>${esc(it.qty || 1)}</td><td>${money(it.price || 0)}</td><td>${money(lineNet(it))}</td></tr>`).join('');
  const note = esc(inv.notes || 'Gracias por confiar en nuestros servicios.');
  const terms = esc(invoicePaymentTerms(inv, inv.terms || inv.conditions || 'Pago a través del método acordado.'));
  return `<div class="doc-page invoice-pro"><div class="doc-body"><div class="invoice-top"><div class="invoice-brand">${logo ? `<img class="invoice-logo" src="${logo}">` : ''}<div><h1>${esc(p.businessName || 'Empresa')}</h1>${p.email ? `<p>${esc(p.email)}</p>` : ''}</div></div><div class="invoice-contact"><p>${esc(p.address || '')}</p>${p.phone ? `<p>${esc(p.phone)}</p>` : ''}${p.email ? `<p>${esc(p.email)}</p>` : ''}${p.web ? `<p>${esc(p.web)}</p>` : ''}</div></div><div class="invoice-title-row"><div class="invoice-number"><p><b>No. de Factura:</b> ${esc(inv.number || 'Factura')}</p><p><b>Fecha:</b> ${esc(niceDate(inv.date))}</p><p><b>Vence:</b> ${esc(inv.dueDate ? niceDate(inv.dueDate) : '—')}</p></div><h2>FACTURA</h2><div class="status-card"><b>ESTADO</b><span>${esc(status).toUpperCase()}</span></div></div><div class="invoice-rule"></div><div class="invoice-client-grid"><div class="invoice-box"><b>CLIENTE</b><p>${esc(inv.clientName || c.name || '')}</p></div><div class="invoice-box"><p><b>Teléfono:</b> ${esc(c.phone || '—')}</p><p><b>Dirección:</b> ${esc(c.address || c.city || '—')}</p></div></div><table class="doc-table invoice-items"><tr><th>Descripción</th><th>Cant.</th><th>Precio Unit.</th><th>Total</th></tr>${rows}</table><div class="invoice-lower"><div><div class="invoice-box note-box"><b>NOTAS</b><p>${note}</p></div><div class="invoice-box note-box"><b>CONDICIONES</b><p>${terms}</p></div>${p.signature ? `<div class="invoice-sign"><img src="${p.signature}"><br>Firma autorizada</div>` : ''}</div><div class="invoice-totals"><div><b>SUBTOTAL</b><span>${money(totals.subtotal)}</span></div><div><b>IVU (${totals.taxPercent}%)</b><span>${money(totals.ivu)}</span></div><div class="total-row"><b>TOTAL</b><span>${money(totals.total)}</span></div><div><b>PAGADO</b><span>${money(paid)}</span></div><div class="balance-row"><b>BALANCE</b><span>${money(bal)}</span></div></div></div>` + invoiceDocFooter();
}
function openInvoiceDoc(id, supplied=null){
  const inv = supplied || state.invoices.find(i => i.id === id);
  if(!inv) return;
  if($('mDocModal').classList.contains('hidden'))documentOrigin=viewMemory.capture();
  currentDocId = inv.id || id || null;
  $('mDocPreview').innerHTML = buildDesktopInvoiceDocument(inv);
  $('mDocModal').classList.remove('hidden');
}
function printCurrentDoc(){
  const invoiceRef = currentDocId ? docRef('invoices', currentDocId) : null;
  window.addEventListener('afterprint', () => {
    setTimeout(async () => {
      const printed=confirm(invoiceRef?'¿Se imprimió la factura?':'¿Se imprimió el documento?');
      try{if(invoiceRef&&printed)await updateDoc(invoiceRef,{printedAt:serverTimestamp()});}
      catch(error){console.error(error);alert('No se pudo guardar la marca de impresión.');}
      finally{closeDoc();}
    },0);
  },{once:true});
  window.print();
}
function closeDoc(){ $('mDocModal').classList.add('hidden');if(documentOrigin)viewMemory.restore(documentOrigin);documentOrigin=null; }
async function shareCurrentDoc(){
  if(currentDocId) return shareInvoice(currentDocId);
  const preview = buildInvoicePreviewObject('Vista previa');
  const filename = 'Factura-Vista-Previa.pdf';
  try{
    const file = await buildInvoicePdfFile(preview, filename);
    if(!file || file.size < 10000) throw new Error('PDF vacío o inválido.');
    if(navigator.share && navigator.canShare && navigator.canShare({ files:[file] })){
      await navigator.share({ title:'Factura', text:'Vista previa de factura adjunta en PDF.', files:[file] });
      closeDoc();
      return;
    }
    await openPdfFile(file, filename);
    closeDoc();
  }catch(err){
    console.error(err);
    alert('No se pudo preparar el PDF. Se intentará descargarlo.');
    try{ downloadPdfFile(await buildInvoicePdfFile(preview, filename), filename); }catch(e){ console.error(e); }
  }
}

// Read the shared service records without altering their workflow or billing state.
function renderServices(){
  const query = ($('mServiceSearch')?.value || '').trim().toLowerCase();
  const rows = [...state.services].filter(s => {
    const status = s.status || s.fields?.[3] || '';
    const c = clientBy(s.clientId);
    return !['Completado','Completada','Cancelado','Cancelada','Facturado'].includes(status) && `${s.title || s.serviceType || ''} ${s.clientName || c.name || ''} ${s.date || ''}`.toLowerCase().includes(query);
  }).sort((a,b)=>String(a.date || '9999').localeCompare(String(b.date || '9999')));
  $('mServiceList').innerHTML = rows.length ? rows.map(s=>{
    const c=clientBy(s.clientId), address=c.address || c.city || '', phone=String(c.phone || '').replace(/[^+0-9]/g,'');
    return `<article class="row-card"><div class="top"><div><h4>${esc(s.title || s.serviceType || 'Servicio')}</h4><p>${esc(s.clientName || c.name || 'Cliente')}</p></div>${statusBadge(s.status || s.fields?.[3] || 'Programado')}</div><p>${esc(s.date || 'Sin fecha')} ${esc(s.time || '')}</p><p>${esc(address)}</p><div class="actions">${phone?`<a href="tel:${esc(phone)}">Llamar</a>`:''}${phoneLink(c)?`<a href="${phoneLink(c)}" target="_blank" rel="noopener">WhatsApp</a>`:''}${address?`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener">Ver ruta</a>`:''}<button data-new-invoice-client="${esc(s.clientId || '')}" type="button">Facturar cliente</button></div></article>`;
  }).join('') : '<div class="empty">No hay trabajos pendientes para esta búsqueda.</div>';
}
$('mServiceSearch')?.addEventListener('input', renderServices);

// Search clients without opening a long native select menu.
let returnClientPicker=null;
function chooseMobileClient(picker,id,fallbackName=''){
  const c=clientBy(id),select=$(picker),input=$(picker+'Search');
  if(!select||!input)return;
  const name=c.name||fallbackName;
  if(id&&!Array.from(select.options).some(o=>o.value===id))select.add(new Option(name||'Cliente',id));
  select.value=id||'';input.value=name;
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');
  $(picker+'Results').hidden=true;
  $(picker+'Selected').textContent=c.id?[c.phone||c.whatsapp,c.email,c.city].filter(Boolean).join(' · ')||'Cliente seleccionado':name?'Cliente de la factura':'Busca y selecciona un cliente existente.';
}
function showClientResults(picker){
  const input=$(picker+'Search'),box=$(picker+'Results');if(!input||!box)return;
  const rows=searchClients(state.clients,input.value,8);
  box.innerHTML=rows.length?rows.map((c,i)=>`<button id="${picker}Option${i}" type="button" role="option" aria-selected="false" data-pick-client="${esc(c.id)}" data-picker-id="${picker}"><b>${esc(c.name||'Cliente')}</b><small>${esc([c.phone||c.whatsapp,c.email||c.city].filter(Boolean).join(' · '))}</small></button>`).join(''):'<div class="empty">No hay coincidencias. Puedes crear un nuevo cliente.</div>';
  box.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
}
for(const picker of ['mInvClient','mFollowClient']){
  const input=$(picker+'Search');
  input?.addEventListener('input',()=>{$(picker).value='';$(picker+'Selected').textContent='Selecciona uno de los resultados.';showClientResults(picker);});
  input?.addEventListener('focus',()=>showClientResults(picker));
  input?.addEventListener('keydown',e=>{
    const box=$(picker+'Results');
    if(e.key==='Escape'){box.hidden=true;input.setAttribute('aria-expanded','false');return;}
    if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
    if(box.hidden){if(e.key==='Enter')return;showClientResults(picker);}
    const options=[...box.querySelectorAll('[data-pick-client]')];if(!options.length)return;
    e.preventDefault();let index=options.findIndex(o=>o.getAttribute('aria-selected')==='true');
    if(e.key==='Enter'){if(index>=0)chooseMobileClient(picker,options[index].dataset.pickClient);return;}
    index=e.key==='ArrowDown'?Math.min(index+1,options.length-1):Math.max(index-1,0);
    options.forEach((o,i)=>o.setAttribute('aria-selected',i===index?'true':'false'));
    input.setAttribute('aria-activedescendant',options[index].id);options[index].scrollIntoView({block:'nearest'});
  });
}
document.addEventListener('click',e=>{
  const choice=e.target.closest('[data-pick-client]');
  if(choice){chooseMobileClient(choice.dataset.pickerId,choice.dataset.pickClient);return;}
  const add=e.target.closest('[data-add-client]');
  if(add){returnClientPicker=add.dataset.addClient;switchTab('mClients');$('mNewClientPanel').open=true;$('mClientName').focus({preventScroll:true});$('mNewClientPanel').scrollIntoView({block:'start',behavior:'smooth'});return;}
  if(!e.target.closest('.client-picker'))for(const id of ['mInvClient','mFollowClient']){$(id+'Results').hidden=true;$(id+'Search').setAttribute('aria-expanded','false');}
  const agenda=e.target.closest('[data-agenda-filter]');if(agenda){agendaFilter=agenda.dataset.agendaFilter;document.querySelectorAll('[data-agenda-filter]').forEach(b=>b.classList.toggle('active',b===agenda));renderMobileTools();}
  const history=e.target.closest('[data-client-history]');if(history){$('mHistorySearch').value=clientBy(history.dataset.clientHistory).name||'';renderHistory();switchTab('mHistory');}
});
let agendaFilter='next';
function renderMobileTools(){
  const now=today(),end=plusDays(7);
  const services=sorted(state.services).filter(s=>!['Completado','Completada','Cancelado','Cancelada','Facturado'].includes(s.status||s.fields?.[3]||'')).filter(s=>agendaFilter==='today'?s.date===now:agendaFilter==='overdue'?s.date&&s.date<now:s.date>=now&&s.date<=end).reverse();
  $('mAgendaList').innerHTML=services.length?services.map(s=>{const c=clientBy(s.clientId),address=c.address||c.city;return `<article class="row-card"><div class="top"><div><h4>${esc(s.clientName||c.name||'Cliente')}</h4><p>${esc(s.title||s.serviceType||'Servicio')}</p></div>${statusBadge(s.status||'Pendiente')}</div><p>${esc(s.date||'Sin fecha')} ${esc(s.time||'')}</p><p>${esc(address||'Sin dirección')}</p><div class="actions">${address?`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener">Ver ruta</a>`:''}<button data-new-invoice-client="${esc(c.id||'')}" type="button">Facturar cliente</button></div></article>`;}).join(''):'<div class="empty">No hay trabajos en este periodo.</div>';
  const q=normalizeClientSearch($('mReceivableSearch').value);
  const invoices=sorted(state.invoices).filter(i=>!['Cancelada','Borrador'].includes(invoiceStatus(i))&&invoiceBalance(i)>0);
  $('mReceivableTotal').textContent=money(invoices.reduce((a,i)=>a+invoiceBalance(i),0))+' pendiente · '+invoices.length+' facturas';
  const filtered=invoices.filter(i=>normalizeClientSearch([i.number,i.clientName,clientBy(i.clientId).name].join(' ')).includes(q));
  $('mReceivableList').innerHTML=filtered.length?filtered.map(i=>`<article class="row-card"><div class="top"><div><h4>${esc(i.clientName||clientBy(i.clientId).name||'Cliente')}</h4><p>${esc(i.number||'Factura')} · Vence ${esc(i.dueDate||'Sin fecha')}</p></div>${statusBadge(invoiceStatus(i))}</div><p>Balance <b>${money(invoiceBalance(i))}</b></p><div class="actions"><button data-edit-invoice="${esc(i.id)}" type="button">Editar factura</button><button data-view-invoice="${esc(i.id)}" type="button">Ver factura</button><button data-share-invoice="${esc(i.id)}" type="button">Compartir</button><button data-mark-paid="${esc(i.id)}" type="button">Saldar factura</button></div></article>`).join(''):'<div class="empty">No hay balances para esta búsqueda.</div>';
}
function calculateMobilePrice(){
  const amount=Math.max(0,Number($('mCalcAmount').value)||0),discount=Math.min(100,Math.max(0,Number($('mCalcDiscount').value)||0)),rate=Math.min(100,Math.max(0,Number($('mCalcTax').value)||0));
  const net=amount*(1-discount/100),tax=net*rate/100;
  $('mCalcResult').innerHTML=`<div class="summary-row"><span>Descuento</span><b>${money(amount-net)}</b></div><div class="summary-row"><span>Subtotal</span><b>${money(net)}</b></div><div class="summary-row"><span>IVU</span><b>${money(tax)}</b></div><div class="summary-row total"><span>Total</span><b>${money(net+tax)}</b></div>`;
}
$('mReceivableSearch')?.addEventListener('input',renderMobileTools);
$('mFollowSearch')?.addEventListener('input',renderFollowups);
for(const id of ['mCalcAmount','mCalcDiscount','mCalcTax'])$(id)?.addEventListener('input',calculateMobilePrice);
calculateMobilePrice();

$('mInvoicesSearch')?.addEventListener('input',()=>{mobileInvoiceListLimit=40;renderMobileInvoiceList();});
$('mInvoicesStatus')?.addEventListener('change',()=>{mobileInvoiceListLimit=40;renderMobileInvoiceList();});
+s.high}</p>`;})() : ''}${c.oasisServiceRequest ? `<details><summary>Ver solicitud de Oasis</summary><p>${esc(c.notes||serviceRequestNotes(c.oasisServiceRequest)).replace(/\n/g,'<br>')}</p></details>` : ''}<div class="actions"><button data-new-invoice-client="${esc(c.id)}" type="button">Facturar</button><button data-client-history="${esc(c.id)}" type="button">Historial</button>${phoneLink(c) ? `<a href="${phoneLink(c)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<span class="badge">${fol.length} seg.</span></div></div>`; }).join('') : '<div class="empty">Sin clientes.</div>';
}
function renderHistory(){
  const q = String($('mHistorySearch')?.value || '').toLowerCase();
  const items = [];
  state.invoices.forEach(i => items.push({ invoiceId:i.id,date:i.date, type:'Factura', title:i.number, client:i.clientName, detail:`${i.serviceTitle || i.invoiceType || 'Servicio'} · ${money(i.total)} · ${invoiceStatus(i)}` }));
  state.payments.forEach(p => items.push({ date:p.date, type:'Cobro', title:p.invoiceNumber, client:'', detail:`${p.method || 'Pago'} · ${money(p.amount)}` }));
  state.followups.forEach(f => items.push({ date:f.dueDate, type:'Seguimiento', title:f.title || f.type, client:f.clientName, detail:`${followStatus(f)} · ${f.type || ''}` }));
  state.services.forEach(s => items.push({ date:s.date, type:'Servicio', title:s.title || s.serviceType || 'Servicio', client:s.clientName, detail:`${s.status || ''} · ${money(s.amount)}` }));
  const rows = items.filter(x => [x.title,x.client,x.detail,x.type].join(' ').toLowerCase().includes(q)).sort((a,b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0,80);
  $('mHistoryList').innerHTML = rows.length ? rows.map(x => `<div class="timeline-item"><div><h4>${esc(x.date || '—')} · ${esc(x.type)}</h4><p><b>${esc(x.client || '')}</b> ${esc(x.title || '')}</p><p>${esc(x.detail || '')}</p>${x.invoiceId?`<div class="actions"><button type="button" data-edit-invoice="${esc(x.invoiceId)}">Editar factura</button></div>`:''}</div></div>`).join('') : '<div class="empty">Sin historial.</div>';
}
function renderSyncDetails(){
  const installBox = $('mInstallBox');
  if(installBox) installBox.innerHTML = isStandalone() ? '<b>Instalada:</b> Nexus Mobile está corriendo como app PWA.' : '<b>Instalación iPhone/iPad:</b> abre en Safari → Compartir → Añadir a pantalla de inicio.';
  const online = navigator.onLine ? 'Online' : 'Offline';
  const standalone = isStandalone() ? 'App instalada' : 'Navegador';
  $('mSyncDetails').innerHTML = [['Versión', APP_VERSION], ['Estado', online], ['Modo', standalone], ['Clientes', state.clients.length], ['Facturas', state.invoices.length], ['Cobros', state.payments.length], ['Seguimientos', state.followups.length], ['Cotizaciones', state.quotes.length], ['Servicios', state.services.length]].map(x => `<div class="metric"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
}
function resetMobileInvoiceEditor(){
  editingInvoiceId=null;
  $('mInvoiceForm').reset();
  invoiceLines=[newLine()];
  invoiceMaterials=[];
  toggleMobileInventoryPrice();
  renderMobileInventoryPicker();renderMobileInventoryLines();
  $('mInvoiceEditorTitle').textContent='Nueva factura';
  $('mCancelInvoiceEdit').hidden=true;
  $('mSaveInvoice').textContent='Guardar factura';
  $('mSaveDraft').hidden=false;
  $('mInvNumber').readOnly=false;
  renderSelects();chooseMobileClient('mInvClient','');renderInvoiceLines();setInvoiceStatus('Pendiente');
}
function editMobileInvoice(id){
  const inv=state.invoices.find(i=>i.id===id);if(!inv)return;
  invoiceEditReturnView=document.querySelector('.mobile-view.active')?.id||'mInvoices';
  if(inv.status==='Cancelada')return alert('La factura está cancelada.');
  editingInvoiceId=id;
  invoiceMaterials=[];
  renderMobileInventoryPicker();renderMobileInventoryLines(inv.inventoryUsage||[]);
  const set=(id,value)=>{$(id).value=value??'';};
  switchTab('mInvoice');
  renderSelects();
  chooseMobileClient('mInvClient',inv.clientId,inv.clientName);
  set('mInvNumber',inv.number);set('mInvDate',inv.date);set('mInvDue',inv.dueDate||inv.date);
  for(const [id,value] of [['mInvType',inv.invoiceType||'Servicio'],['mInvPaymentMethod',inv.paymentMethod||'']]){
    const select=$(id);if(value&&!Array.from(select.options).some(o=>o.value===value))select.add(new Option(value,value));set(id,value);
  }
  set('mInvNotes',inv.notes||'');
  const items=inv.items?.length?inv.items:[{description:inv.serviceTitle||inv.serviceType||'Servicio',qty:1,price:inv.subtotal??inv.total??0,taxable:Number(inv.ivu||inv.tax||0)>0}];
  invoiceLines=items.map(l=>({...newLine(l.description||l.desc||'',l.qty??l.quantity??1,l.price??l.unitPrice??0,l.discount||0,l.taxable!==false),laborCategory:l.laborCategory||'',inventoryItemId:l.inventoryItemId||''}));
  $('mInvoiceEditorTitle').textContent='Editar factura '+(inv.number||'');
  $('mSaveInvoice').textContent='Guardar cambios';$('mCancelInvoiceEdit').hidden=false;$('mSaveDraft').hidden=true;
  $('mInvNumber').readOnly=true;
  renderInvoiceLines();setInvoiceStatus(invoicePaid(inv)>0?'Pendiente':inv.status||'Pendiente');
  $('mInvoiceEditorTitle').scrollIntoView({block:'start'});
}
async function saveInvoice(forcedStatus){
  if(invoiceSaving)return;
  const existing=editingInvoiceId?state.invoices.find(i=>i.id===editingInvoiceId):null;
  if(editingInvoiceId&&!existing)return alert('No se encuentra la factura. Vuelve a abrirla.');
  const selectedClientId=$('mInvClient').value;
  const c=clientBy(selectedClientId);
  const sameClient=existing && selectedClientId===(existing.clientId||'');
  const selectedName=String(c.name||'').trim();
  if(!sameClient && (!c.id||!selectedName))return alert('Selecciona cliente.');
  ensureLines();
  const validLines = [...invoiceLines, ...(existing ? [] : billedInventoryLines())].filter(l => String(l.description || '').trim() && Number(l.qty || 0) > 0);
  if(!validLines.length) return alert('Añade al menos una línea con descripción y cantidad.');
  const calc = invoiceCalc();
  let status = forcedStatus || $('mInvStatus').value || 'Pendiente';
  if(existing){const paid=invoicePaid(existing);if(existing.status==='Pagada'&&paid===0){if(Math.abs(calc.total-Number(existing.total))>0.005)return alert('Esta factura figura pagada sin cobros vinculados. Revisa sus cobros antes de cambiar el total.');status='Pagada';}if(calc.total+0.005<paid)return alert('El total no puede ser menor al importe ya cobrado.');if(status==='Pagada'&&existing.status!=='Pagada'&&calc.total-paid>0.005)return alert('Guarda los cambios como pendiente y registra el pago desde Saldar factura.');status=paid>0?(calc.total-paid<=0.005?'Pagada':'Parcial'):(existing.status==='Pagada'?'Pagada':status==='Borrador'?'Borrador':'Pendiente');}
  const number = $('mInvNumber').value || 'INV-M-' + String(Date.now()).slice(-7);
  const payload = { number, date:$('mInvDate').value, dueDate:$('mInvDue').value, ...(!sameClient ? {clientId:c.id,clientName:selectedName} : {}),
    ...(sameClient && !String(existing.clientName||'').trim() && selectedName ? {clientName:selectedName} : {}),
    invoiceType:$('mInvType').value,
    ...(!existing ? {serviceTitle:validLines[0].description} : {}), items:validLines.map(l => ({ description:l.description, qty:Number(l.qty||1), price:Number(l.price||0), discount:Number(l.discount||0), taxable:l.taxable !== false, total:lineNet(l), laborCategory:l.laborCategory||'', ...(l.inventoryItemId ? {inventoryItemId:l.inventoryItemId} : {}) })), subtotal:calc.subtotal, discount:calc.discount, ivu:calc.ivu, tax:calc.ivu, taxPercent:taxRate()*100, total:calc.total, status, notes:$('mInvNotes').value, terms:'Pago según acuerdo.', sourceType:'mobile-v62', paymentMethod:$('mInvPaymentMethod').value || '', updatedAt:serverTimestamp(), createdAt:serverTimestamp() };
  const materials=existing ? [] : [...invoiceMaterials];
  invoiceSaving=true;const button=$('mSaveInvoice');if(button)button.disabled=true;
  try{
  if(existing){
    delete payload.createdAt;delete payload.sourceType;delete payload.terms;payload.number=existing.number;
    await updateDoc(docRef('invoices',existing.id),payload);
    const updated={...existing,...payload};state.invoices=state.invoices.map(i=>i.id===existing.id?updated:i);lastCreatedInvoiceId=existing.id;
    const back=invoiceEditReturnView;resetMobileInvoiceEditor();renderAll();if(back)switchTab(back);openInvoiceDoc(existing.id,updated);return;
  }
  payload.number=await nextInvoiceNumber(db,uid(),state.invoices,payload.date);
  const payment=status==='Pagada' ? {invoiceNumber:payload.number,date:payload.date||today(),
    method:payload.paymentMethod||'Móvil',amount:calc.total,note:'Pago registrado al crear factura móvil',
    createdAt:serverTimestamp()} : null;
  const ref=materials.length
    ? await saveMobileInvoiceWithInventory(payload,materials,payment)
    : await addDoc(colRef('invoices'),payload);
  lastCreatedInvoiceId=ref.id;
  if(payment && !materials.length)await addDoc(colRef('payments'),{...payment,invoiceId:ref.id});
  await createAutoFollowupFromInvoice(ref.id, payload).catch(err => console.warn('No se pudo crear seguimiento automático:', err));
  resetMobileInvoiceEditor();openInvoiceDoc(null, { id:ref.id, ...payload });
  }catch(error){alert('No se pudo guardar la factura: '+(error.message||error));}
  finally{invoiceSaving=false;if(button)button.disabled=false;}
}
async function saveMobileInvoiceWithInventory(payload,materials,payment){
  const invoice=doc(colRef('invoices'));
  const paymentRef=payment ? doc(colRef('payments')) : null;
  const refs=materials.map(line=>docRef('inventory',line.id));
  return runTransaction(db,async tx=>{
    const stocks=await Promise.all(refs.map(ref=>tx.get(ref)));
    materials.forEach((line,index)=>{
      const current=stocks[index].data();
      if(!current || current.archivedAt || current.name!==line.name || current.unit!==line.unit){
        throw Error('Cambió el registro de '+line.name+'. Quita el material y vuelve a seleccionarlo.');
      }
      const {stock,cost}=consumeStock(current,line.used);
      if(cost!==line.cost)throw Error('Cambió el costo de '+line.name+'. Quita el material y vuelve a seleccionarlo.');
      tx.update(refs[index],{units:stock.units,value:stock.value,updatedAt:serverTimestamp()});
    });
    const materialCost=materials.reduce((sum,line)=>sum+line.cost,0)/100;
    tx.set(invoice,{...payload,inventoryUsage:materials,materialCost});
    if(paymentRef)tx.set(paymentRef,{...payment,invoiceId:invoice.id});
    return invoice;
  });
}

async function createAutoFollowupFromInvoice(invoiceId, inv){
  const type = String(inv.invoiceType || inv.type || '').toLowerCase();
  const shouldCreate = type.includes('mant') || type.includes('instal');
  if(!shouldCreate || !inv.clientId) return;
  const dueDate = plusMonths(inv.date || today(), 6);
  const followType = type.includes('instal') ? 'Instalación' : 'Mantenimiento';
  await addDoc(colRef('followups'), cleanPayload({
    clientId:inv.clientId,
    clientName:inv.clientName || '',
    clientPhone:clientBy(inv.clientId).phone || clientBy(inv.clientId).whatsapp || '',
    type:followType,
    title:followType === 'Instalación' ? 'Seguimiento post-instalación / mantenimiento 6 meses' : 'Mantenimiento preventivo 6 meses',
    date:dueDate,
    dueDate,
    nextDate:dueDate,
    intervalMonths:6,
    status:'Programado',
    priority:'Normal',
    channel:'WhatsApp',
    note:'Creado automáticamente desde factura móvil.',
    sourceType:'invoice-mobile',
    sourceId:invoiceId,
    createdByUid:uid(),
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  }));
}
async function completeFollowup(id){
  const f = state.followups.find(x => x.id === id); if(!f) return;
  try{
    await updateDoc(docRef('followups', id), { status:'Completado', completedAt:today(), updatedAt:serverTimestamp() });
    if(String(f.type || '').toLowerCase().includes('mant')){
      const dueDate = plusMonths(today(), Number(f.intervalMonths || 6));
      await addDoc(colRef('followups'), cleanPayload({ clientId:f.clientId || '', clientName:f.clientName || '', clientPhone:f.clientPhone || '', assetId:f.assetId || '', assetName:f.assetName || '', type:'Mantenimiento', title:f.title || 'Mantenimiento preventivo 6 meses', date:dueDate, dueDate, nextDate:dueDate, intervalMonths:Number(f.intervalMonths || 6), status:'Programado', priority:f.priority || 'Normal', channel:f.channel || 'WhatsApp', sourceType:'recurring-mobile', sourceId:id, createdByUid:uid(), createdAt:serverTimestamp(), updatedAt:serverTimestamp() }));
    }
    showMobileNotice('Seguimiento completado.', 'ok');
  }catch(err){
    console.error('Error completando seguimiento:', err);
    showMobileNotice(firebaseMessage(err), 'danger');
    alert(firebaseMessage(err));
  }
}
async function markInvoicePaid(id){ const inv = state.invoices.find(i => i.id === id); if(!inv || invoiceStatus(inv) === 'Cancelada') return; const bal = invoiceBalance(inv); if(bal <= 0) return; await addDoc(colRef('payments'), { invoiceId:inv.id, invoiceNumber:inv.number, date:today(), method:'Móvil', amount:bal, note:'Pago registrado desde Nexus Mobile', createdAt:serverTimestamp() }); await updateDoc(docRef('invoices', id), { status:'Pagada', paymentMethod:'Móvil', updatedAt:serverTimestamp() }); }
async function imageToDataUrl(src){
  if(!src) return '';
  try{
    if(String(src).startsWith('data:image')) return src;
    const res = await fetch(src, { cache:'force-cache' });
    if(!res.ok) throw new Error('Logo no disponible');
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('No se pudo leer logo'));
      reader.readAsDataURL(blob);
    });
  }catch(err){
    return '';
  }
}
async function getPdfLogoDataUrl(){
  const p = state.profile || {};
  const candidates = [p.logoPdf, p.logoDashboard, p.logo, './assets/logo.png', 'assets/logo.png'];
  for(const src of candidates){
    const data = await imageToDataUrl(src);
    if(data) return data;
  }
  return '';
}
function fitText(docp, text, x, y, maxWidth, lineHeight=11, maxLines=3){
  const lines = docp.splitTextToSize(String(text || ''), maxWidth).slice(0, maxLines);
  lines.forEach((line, idx) => docp.text(line, x, y + (idx * lineHeight)));
  return y + Math.max(1, lines.length) * lineHeight;
}
function drawLabelBox(docp, x, y, w, h, label, value, opts={}){
  docp.setDrawColor(70,70,70); docp.setLineWidth(.8); docp.roundedRect(x, y, w, h, 4, 4);
  docp.setTextColor(20,20,20); docp.setFont('helvetica','bold'); docp.setFontSize(8);
  docp.text(String(label || '').toUpperCase(), x+8, y+12);
  docp.setFont('helvetica', opts.bold ? 'bold' : 'normal'); docp.setFontSize(opts.size || 9);
  if(opts.center){ docp.text(String(value || ''), x+w/2, y+h/2+5, { align:'center' }); }
  else { fitText(docp, value, x+8, y+28, w-16, 11, opts.lines || 3); }
}
function addPdfFooter(docp, pageNo=1){
  const p = state.profile || {};
  docp.setFont('helvetica','italic'); docp.setFontSize(10); docp.setTextColor(30,30,30);
  docp.text('¡Gracias por confiar en nosotros!', 297.5, 805, { align:'center' });
  docp.setFont('helvetica','bold'); docp.setFontSize(8);
  docp.text(String(p.businessName || 'Oasis Air Cleaner Services LLC'), 297.5, 820, { align:'center' });
  docp.setFont('helvetica','normal'); docp.text(String(pageNo), 540, 820, { align:'right' });
}
async function buildInvoicePdfFile(inv, filename){
  if(!window.jspdf?.jsPDF) throw new Error('Motor PDF no disponible.');
  const { jsPDF } = window.jspdf;
  const docp = new jsPDF({ unit:'pt', format:'a4', compress:true });
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const existing = inv.id ? state.invoices.find(i => i.id === inv.id) : null;
  const paid = existing ? invoicePaid(existing) : (String(inv.status || '') === 'Pagada' ? totals.total : Number(inv.paid || 0));
  const bal = existing ? invoiceBalance(existing) : Math.max(0, totals.total - paid);
  const status = existing ? invoiceStatus(existing) : (bal <= 0 || String(inv.status || '') === 'Pagada' ? 'Pagada' : (String(inv.status || '') || 'Pendiente'));
  const logo = await getPdfLogoDataUrl();
  const items = Array.isArray(inv.items) && inv.items.length ? inv.items : [{ description:inv.serviceTitle || inv.invoiceType || 'Servicio', qty:1, price:totals.subtotal, discount:0 }];

  const W = docp.internal.pageSize.getWidth();
  const H = docp.internal.pageSize.getHeight();
  const M = 54;
  const navy = [9, 42, 82];
  const blue = [17, 72, 132];
  const line = [212, 221, 232];
  const light = [245, 248, 252];
  let pageNo = 1;

  const txt = (text, x, y, opts={}) => {
    docp.setFont('helvetica', opts.bold ? 'bold' : (opts.italic ? 'italic' : 'normal'));
    docp.setFontSize(opts.size || 9);
    if(opts.color) docp.setTextColor(...opts.color); else docp.setTextColor(16,24,40);
    docp.text(String(text ?? ''), x, y, opts.align ? { align:opts.align, maxWidth:opts.maxWidth } : (opts.maxWidth ? { maxWidth:opts.maxWidth } : undefined));
  };
  const moneyText = n => money(n).replace(/\u00a0/g,' ');
  const box = (x,y,w,h, opts={}) => {
    docp.setDrawColor(...(opts.stroke || line));
    docp.setLineWidth(opts.lineWidth || .8);
    if(opts.fill){ docp.setFillColor(...opts.fill); docp.roundedRect(x,y,w,h,opts.r||4,opts.r||4,'FD'); }
    else docp.roundedRect(x,y,w,h,opts.r||4,opts.r||4,'S');
  };
  const wrap = (text, width) => docp.splitTextToSize(String(text || ''), width);
  const addFooter = () => {
    txt('¡Gracias por su preferencia!', W/2, H-82, { size:12, italic:true, color:blue, align:'center' });
    docp.setDrawColor(...line); docp.line(M, H-58, W-M, H-58);
    txt(String(p.businessName || 'Oasis Air Cleaner Services LLC').toUpperCase(), W/2-34, H-38, { size:7, bold:true, color:[100,116,139], align:'right' });
    txt('|', W/2, H-38, { size:7, color:[100,116,139], align:'center' });
    txt('Gracias por su preferencia', W/2+34, H-38, { size:7, color:[100,116,139] });
    txt(String(pageNo), W-M, H-38, { size:7, color:[100,116,139], align:'right' });
  };
  const newPage = () => { addFooter(); docp.addPage(); pageNo += 1; y = M; };

  // Header igual al documento corporativo de escritorio: logo/empresa izquierda, contacto derecha, título al centro.
  if(logo){
    try{ docp.addImage(logo, 'PNG', M, 42, 64, 48, undefined, 'FAST'); }catch(e){}
  }
  txt(String(p.businessName || 'Oasis Air Cleaner Services LLC').toUpperCase(), M + (logo ? 76 : 0), 56, { size:18, bold:true, color:navy, maxWidth:260 });
  if(p.email) txt(p.email, M + (logo ? 76 : 0), 82, { size:8, color:[71,85,105] });

  const contactX = W - M;
  const contactLines = [p.address || 'TRUJILLO ALTO, PR. 00976', p.phone || '787-664-3079', p.email || 'oasisairconditioner@icloud.com', p.web || p.website || ''].filter(Boolean);
  contactLines.forEach((l,i)=>txt(l, contactX, 52 + i*12, { size:8, bold:i===0, color:[71,85,105], align:'right' }));
  docp.setDrawColor(...line); docp.line(W-162, 45, W-162, 98);

  txt('FACTURA', W/2, 140, { size:22, bold:true, color:navy, align:'center' });
  txt(`No. de Factura: ${inv.number || 'Factura'}`, M, 128, { size:8.5, bold:true });
  txt(`Fecha: ${niceDate(inv.date || today())}`, M, 146, { size:8.5, bold:true });
  txt(`Vence: ${inv.dueDate ? niceDate(inv.dueDate) : '—'}`, M, 164, { size:8.5, bold:true });

  box(W-154, 116, 100, 54, { stroke:line, fill:[255,255,255] });
  docp.setFillColor(...navy); docp.roundedRect(W-154, 116, 100, 22, 4, 4, 'F');
  txt('ESTADO', W-104, 131, { size:7.5, bold:true, color:[255,255,255], align:'center' });
  txt(String(status).toUpperCase(), W-104, 157, { size:10, bold:true, color: status === 'Pagada' ? [22,101,52] : navy, align:'center' });

  docp.setDrawColor(...line); docp.line(M, 190, W-M, 190);

  // Cliente
  const cardY = 214;
  box(M, cardY, 235, 82, { stroke:line, fill:[255,255,255] });
  box(M+250, cardY, W-M-(M+250), 82, { stroke:line, fill:[255,255,255] });
  txt('CLIENTE', M+12, cardY+18, { size:7.5, bold:true, color:blue });
  const cName = inv.clientName || c.name || '';
  txt(cName, M+12, cardY+38, { size:9, bold:true, maxWidth:210 });
  txt('Teléfono:', M+262, cardY+20, { size:7.5, bold:true, color:blue });
  txt(c.phone || inv.clientPhone || '—', M+262, cardY+38, { size:8.5 });
  txt('Dirección:', M+262, cardY+56, { size:7.5, bold:true, color:blue });
  wrap(c.address || inv.address || c.city || '—', W-M-(M+274)).slice(0,2).forEach((l,i)=>txt(l, M+262, cardY+72+i*10, { size:8 }));

  // Tabla de partidas
  let y = 328;
  const tableX = M, tableW = W - M*2;
  const colDescW = 285, colQtyW = 68, colPriceW = 105, colTotalW = tableW - colDescW - colQtyW - colPriceW;
  const drawItemsHeader = () => {
    docp.setFillColor(...navy); docp.roundedRect(tableX, y, tableW, 26, 3, 3, 'F');
    txt('DESCRIPCIÓN', tableX+10, y+17, { size:7.5, bold:true, color:[255,255,255] });
    txt('CANT.', tableX+colDescW+colQtyW/2, y+17, { size:7.5, bold:true, color:[255,255,255], align:'center' });
    txt('PRECIO UNIT.', tableX+colDescW+colQtyW+colPriceW/2, y+17, { size:7.5, bold:true, color:[255,255,255], align:'center' });
    txt('TOTAL', tableX+tableW-10, y+17, { size:7.5, bold:true, color:[255,255,255], align:'right' });
    y += 26;
  };
  drawItemsHeader();
  items.forEach((it)=>{
    const desc = String(it.description || 'Servicio');
    const qty = Number(it.qty || 1);
    const price = Number(it.price || 0);
    const discount = Number(it.discount || 0);
    const total = lineNet(it);
    const lines = wrap(desc, colDescW-18);
    const rowH = Math.max(42, 18 + lines.length * 12);
    if(y + rowH > 628){ newPage(); drawItemsHeader(); }
    docp.setDrawColor(...line); docp.setFillColor(255,255,255); docp.rect(tableX, y, tableW, rowH, 'FD');
    docp.line(tableX+colDescW, y, tableX+colDescW, y+rowH);
    docp.line(tableX+colDescW+colQtyW, y, tableX+colDescW+colQtyW, y+rowH);
    docp.line(tableX+colDescW+colQtyW+colPriceW, y, tableX+colDescW+colQtyW+colPriceW, y+rowH);
    lines.slice(0,4).forEach((l,i)=>txt(l, tableX+10, y+19+i*12, { size:8.2, bold:i===0 }));
    txt(qty.toFixed(2), tableX+colDescW+colQtyW/2, y+22, { size:8, align:'center' });
    txt(moneyText(price), tableX+colDescW+colQtyW+colPriceW-10, y+22, { size:8, align:'right' });
    txt(moneyText(total), tableX+tableW-10, y+22, { size:8, bold:true, align:'right' });
    y += rowH;
  });

  // Bloques inferiores y totales
  y += 28;
  if(y > 610){ newPage(); }
  const lowerY = y;
  box(M, lowerY, 240, 76, { stroke:line, fill:[255,255,255] });
  txt('NOTAS', M+12, lowerY+18, { size:7.5, bold:true, color:blue });
  wrap(inv.notes || 'Gracias por su preferencia.', 216).slice(0,4).forEach((l,i)=>txt(l, M+12, lowerY+38+i*11, { size:8 }));

  box(M, lowerY+92, 240, 76, { stroke:line, fill:[255,255,255] });
  txt('CONDICIONES', M+12, lowerY+110, { size:7.5, bold:true, color:blue });
  wrap(invoicePaymentTerms(inv, inv.terms || inv.conditions || 'Pago según acuerdo.'), 216).slice(0,4).forEach((l,i)=>txt(l, M+12, lowerY+130+i*11, { size:8 }));

  const tx = W - M - 210;
  const tw = 210;
  const rh = 26;
  const totalRows = [
    ['SUBTOTAL', totals.subtotal, false, [255,255,255]],
    [`IVU (${totals.taxPercent}%)`, totals.ivu, false, [255,255,255]],
    ['TOTAL', totals.total, true, [239,246,255]],
    ['PAGADO', paid, false, [255,255,255]],
    ['BALANCE', bal, true, [219,245,226]]
  ];
  let ty = lowerY;
  totalRows.forEach(([label,val,bold,fill])=>{
    docp.setFillColor(...fill); docp.setDrawColor(...line); docp.rect(tx, ty, tw, rh, 'FD');
    docp.line(tx+118, ty, tx+118, ty+rh);
    txt(label, tx+108, ty+17, { size:8.5, bold:!!bold, align:'right', color:navy });
    txt(moneyText(val), tx+200, ty+17, { size:8.5, bold:!!bold, align:'right', color:navy });
    ty += rh;
  });

  addFooter();
  const blob = docp.output('blob');
  return new File([blob], filename || `Factura-${inv.number || 'Nexus'}.pdf`, { type:'application/pdf' });
}
const mobilePortalLoaded=new Set();
const mobilePortalPublisher=createPortalSyncScheduler({getState:()=>state,getOwner:()=>uid(),isReady:()=>COLS.every(c=>mobilePortalLoaded.has(c)),syncClient:id=>syncMobilePortal(id),onError:(e,id)=>console.warn('Portal pendiente de sincronizar:',id,e.code||e.message)});
function scheduleMobilePortals(){mobilePortalPublisher.markAll();}
async function syncMobilePortal(clientId){
  if(!COLS.every(c=>mobilePortalLoaded.has(c)))throw new Error('Espere a que termine la sincronización antes de compartir el historial.');
  const c=clientBy(clientId);if(!c.id)throw new Error('La factura necesita un cliente vinculado.');
  const owner=uid(),token=c.portalToken||crypto.randomUUID(),p=state.profile||{};
  const calendarUrl=p.calendarProvider==='google'?(p.googleCalendarUrl||p.confirmafyCalendarUrl):(p.confirmafyCalendarUrl||p.googleCalendarUrl);
  const payload=buildClientPortalPayload({state,client:c,ownerId:owner,token,business:{name:p.businessName||'Nexus Business',phone:p.phone||'',whatsapp:p.whatsapp||'',email:p.email||'',address:p.address||'',logo:p.logoDashboard||p.logoPdf||'',calendarUrl:calendarUrl||'https://confirmafy.com/oasis-services-pr'},serialize:{invoice:i=>({...mobilePortalInvoice(i)})}});
  await setDoc(doc(db,'clientPortals',token),payload,{mergeFields:Object.keys(payload)});
  if(c.portalToken!==token||!c.portalEnabled){
    await updateDoc(doc(db,'users',owner,'clients',c.id),{portalToken:token,portalEnabled:true});
    c.portalToken=token;c.portalEnabled=true;
  }
  const url=new URL('./portal/',location.href);url.search='?access='+encodeURIComponent(token);return url.href;
}
function mobilePortalInvoice(i){
  const totals=invoiceTotalsDoc(i);
  return {id:i.id,number:i.number||'',date:i.date||'',dueDate:i.dueDate||'',serviceTitle:i.serviceTitle||'',status:invoiceStatus(i),total:totals.total,subtotal:totals.subtotal,tax:totals.ivu,taxPercent:totals.taxPercent,discount:totals.discount||0,paid:invoicePaid(i),balance:invoiceStatus(i)==='Cancelada'?0:invoiceBalance(i),items:(i.items||[]).map(x=>({description:x.description||'',qty:Number(x.qty??1),price:Number(x.price||0),total:lineNet(x)})),notes:i.notes||'',terms:invoicePaymentTerms(i,i.terms||'Pago según acuerdo.')};
}
async function shareInvoice(id){
  const inv = state.invoices.find(i => i.id === id);
  if(!inv) return;
  const filename = `Factura-${String(inv.number || id).replace(/[^a-z0-9_-]+/gi,'-')}.pdf`;
  const btn = document.querySelector(`[data-share-invoice="${CSS.escape(id)}"]`);
  const oldText = btn ? btn.textContent : '';
  try{
    if(btn){ btn.disabled = true; btn.textContent = 'Generando PDF…'; }
    await sleep(30);
    const portalLink=await syncMobilePortal(inv.clientId);
    const documentLink=await shortDocumentLink(portalLink,'invoice',inv.id,/oasis/i.test(state.profile?.businessName||'')?'https://oasisservicepr.com/f/':undefined);
    const file = await buildInvoicePdfFile(inv, filename);
    if(!file || file.size < 10000) throw new Error('PDF vacío o inválido.');
    if(navigator.share && navigator.canShare && navigator.canShare({ files:[file] })){
      if(btn) btn.textContent = 'Compartiendo…';
      await navigator.share({ title:`Factura ${inv.number || ''}`, text:'Factura adjunta en PDF. Consulte su historial y próximos servicios: '+documentLink, files:[file] });
      closeDoc();
      return;
    }
    await openPdfFile(file, filename);
    closeDoc();
  }catch(err){
    if(err.name==='AbortError')return;
    console.error('PDF share failed', err);
    alert('No se pudo compartir directamente. Se abrirá/descargará el PDF para compartirlo desde Archivos.');
    try{
      const file = await buildInvoicePdfFile(inv, filename);
      downloadPdfFile(file, filename);
    }catch(e){ console.error(e); }
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = oldText || 'Compartir'; }
  }
}
function downloadPdfFile(file, filename){
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || file.name || 'Factura.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 15000);
}
function fileToDataUrl(file){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('No se pudo leer el PDF.'));
    reader.readAsDataURL(file);
  });
}
async function openPdfFile(file, filename, targetWindow=null){
  // iOS PWA: blob URLs suelen abrir como about:blank.
  // Solución: crear un visor HTML real y embeber el PDF como data URL.
  if(isIOSPWA()){
    await openPdfInIOSViewer(file, filename, targetWindow);
    return;
  }
  const url = URL.createObjectURL(file);
  if(targetWindow && !targetWindow.closed){
    targetWindow.location.href = url;
  }else{
    const opened = window.open(url, '_blank');
    if(!opened) downloadPdfFile(file, filename);
  }
  setTimeout(()=>URL.revokeObjectURL(url), 120000);
}
async function openPdfInIOSViewer(file, filename, targetWindow=null){
  const safeName = filename || file.name || 'Factura.pdf';
  const dataUrl = await fileToDataUrl(file);
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${safeName}</title><style>body{margin:0;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif}.bar{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.96);backdrop-filter:blur(16px);padding:14px 16px;border-bottom:1px solid #e2e8f0;display:flex;gap:10px;align-items:center;justify-content:space-between}.bar b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.actions{display:flex;gap:8px}a,button{border:1px solid #bfdbfe;background:#fff;color:#1d4ed8;border-radius:12px;padding:10px 12px;font-weight:800;text-decoration:none;font-size:14px}.primary{background:#2563eb;color:white;border-color:#2563eb}.note{padding:10px 16px;color:#475569;font-size:13px}.viewer{height:calc(100vh - 112px);width:100%;border:0;background:#fff}object,iframe{width:100%;height:100%;border:0}.fallback{padding:24px;text-align:center}</style></head><body><div class="bar"><b>${safeName}</b><div class="actions"><a class="primary" href="${dataUrl}" download="${safeName}">Descargar</a><button onclick="window.print()">Imprimir</button></div></div><div class="note">Para compartir: toca Descargar y luego usa el botón de compartir de iPhone/iPad desde Archivos o Vista previa.</div><div class="viewer"><object data="${dataUrl}" type="application/pdf"><iframe src="${dataUrl}"></iframe><div class="fallback"><p>Tu iPhone no mostró el PDF incrustado.</p><p><a class="primary" href="${dataUrl}" download="${safeName}">Descargar PDF</a></p></div></object></div></body></html>`;
  let w = targetWindow && !targetWindow.closed ? targetWindow : null;
  if(!w) w = window.open('', '_blank');
  if(w && !w.closed){
    w.document.open();
    w.document.write(html);
    w.document.close();
  }else{
    downloadPdfFile(file, safeName);
  }
}
async function buildInvoicePdfFileFallback(inv, filename){
  if(!window.jspdf?.jsPDF) throw new Error('Motor PDF no disponible.');
  const { jsPDF } = window.jspdf;
  const docp = new jsPDF({ unit:'pt', format:'a4' });
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const status = invoiceStatus(inv);
  let y = 42;
  docp.setFont('helvetica','bold'); docp.setFontSize(18); docp.text(p.businessName || 'Nexus Business', 42, y);
  y += 24; docp.setFontSize(28); docp.text('FACTURA', 42, y);
  y += 26; docp.setFont('helvetica','normal'); docp.setFontSize(11);
  docp.text(`No.: ${inv.number || ''}`, 42, y); docp.text(`Estado: ${status}`, 360, y); y += 16;
  docp.text(`Fecha: ${niceDate(inv.date)}`, 42, y); docp.text(`Vence: ${niceDate(inv.dueDate)}`, 360, y); y += 24;
  docp.setFont('helvetica','bold'); docp.text('Cliente', 42, y); y += 15;
  docp.setFont('helvetica','normal'); docp.text(String(inv.clientName || c.name || ''), 42, y); y += 14;
  if(c.phone) { docp.text(`Tel: ${c.phone}`, 42, y); y += 14; }
  if(c.address || c.city) { docp.text(`Dirección: ${c.address || c.city}`, 42, y, { maxWidth:500 }); y += 24; }
  y += 8; docp.setFont('helvetica','bold');
  docp.text('Descripción', 42, y); docp.text('Cant.', 330, y); docp.text('Precio', 400, y); docp.text('Total', 500, y); y += 12;
  docp.line(42, y, 552, y); y += 18; docp.setFont('helvetica','normal');
  const items = Array.isArray(inv.items) && inv.items.length ? inv.items : [{description:inv.serviceTitle||inv.invoiceType||'Servicio', qty:1, price:totals.subtotal}];
  items.forEach(it=>{
    const desc = String(it.description || 'Servicio');
    docp.text(desc, 42, y, { maxWidth:260 });
    docp.text(String(it.qty || 1), 340, y, { align:'right' });
    docp.text(money(it.price || 0), 455, y, { align:'right' });
    docp.text(money(lineNet(it)), 552, y, { align:'right' });
    y += Math.max(20, Math.ceil(desc.length/38)*14);
    if(y > 720){ docp.addPage(); y = 42; }
  });
  y += 12; docp.line(340, y, 552, y); y += 18;
  docp.text('Subtotal', 380, y); docp.text(money(totals.subtotal), 552, y, { align:'right' }); y += 16;
  docp.text(`IVU (${totals.taxPercent}%)`, 380, y); docp.text(money(totals.ivu), 552, y, { align:'right' }); y += 20;
  docp.setFont('helvetica','bold'); docp.setFontSize(14); docp.text('TOTAL', 380, y); docp.text(money(totals.total), 552, y, { align:'right' }); y += 22;
  docp.setFontSize(11); docp.text('Balance', 380, y); docp.text(money(invoiceBalance(inv)), 552, y, { align:'right' });
  const blob = docp.output('blob');
  return new File([blob], filename || `Factura-${inv.number || 'Nexus'}.pdf`, { type:'application/pdf' });
}
function invoiceShareText(inv){ return `${state.profile?.businessName || 'Nexus Business'}\nFactura: ${inv.number}\nCliente: ${inv.clientName}\nTotal: ${money(inv.total)}\nEstado: ${invoiceStatus(inv)}\nBalance: ${money(invoiceBalance(inv))}`; }
function buildInvoicePreviewObject(number='Vista previa'){
  const c = clientBy($('mInvClient')?.value); const calc = invoiceCalc();
  return { number, date:$('mInvDate')?.value || today(), dueDate:$('mInvDue')?.value || plusDays(15), clientName:c.name || 'Cliente', invoiceType:$('mInvType')?.value || 'Servicio', items:[...invoiceLines,...billedInventoryLines()].filter(l=>l.description.trim()&&l.qty>0).map(l => ({ description:l.description, qty:l.qty, price:l.price, discount:l.discount, taxable:l.taxable, total:lineNet(l) })), subtotal:calc.subtotal, discount:calc.discount, ivu:calc.ivu, taxPercent:taxRate()*100, total:calc.total, status:$('mInvStatus')?.value || 'Pendiente', notes:$('mInvNotes')?.value || '' };
}

function niceDate(v){
  if(!v) return '';
  const parts = String(v).split('-');
  if(parts.length === 3){
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-PR', { year:'numeric', month:'long', day:'numeric' });
  }
  return String(v);
}
function invoiceTotalsDoc(inv){
  const itemsSubtotal = Array.isArray(inv.items) && inv.items.length ? inv.items.reduce((a,it)=>a + (Number(it.qty || 1) * Number(it.price || 0)), 0) : 0;
  const itemsDiscount = Array.isArray(inv.items) && inv.items.length ? inv.items.reduce((a,it)=>a + Number(it.discount || 0), 0) : 0;
  const subtotal = Number(inv.subtotal ?? (itemsSubtotal || Number(inv.total || 0)));
  const discount = Number(inv.discount ?? itemsDiscount ?? 0);
  const ivu = Number(inv.ivu ?? inv.tax ?? 0);
  const total = Number(inv.total ?? (subtotal - discount + ivu));
  return { subtotal, discount, ivu, total, taxPercent:Number(inv.taxPercent ?? state.profile?.tax ?? 0) };
}
function invoiceDocFooter(){
  const p = state.profile || {};
  return `</div><div class="invoice-thanks">¡Gracias por su preferencia!</div><div class="invoice-footer"><span>${esc(p.businessName || 'Empresa')}</span><span>Gracias por su preferencia</span></div></div>`;
}
function buildDesktopInvoiceDocument(inv){
  const p = state.profile || {};
  const c = clientBy(inv.clientId);
  const totals = invoiceTotalsDoc(inv);
  const existing = currentDocId ? state.invoices.find(i => i.id === currentDocId) : null;
  const paid = existing ? invoicePaid(existing) : (String(inv.status || '') === 'Pagada' ? totals.total : 0);
  const bal = existing ? invoiceBalance(existing) : Math.max(0, totals.total - paid);
  const status = existing ? invoiceStatus(existing) : (bal <= 0 || String(inv.status || '') === 'Pagada' ? 'Pagada' : (String(inv.status || '') || 'Pendiente'));
  const logo = p.logoPdf || p.logoDashboard;
  const itemList = Array.isArray(inv.items) && inv.items.length ? inv.items : [{ description:inv.serviceTitle || inv.invoiceType || 'Servicio', qty:1, price:totals.subtotal }];
  const rows = itemList.map(it => `<tr><td>${esc(it.description || 'Servicio')}</td><td>${esc(it.qty || 1)}</td><td>${money(it.price || 0)}</td><td>${money(lineNet(it))}</td></tr>`).join('');
  const note = esc(inv.notes || 'Gracias por confiar en nuestros servicios.');
  const terms = esc(invoicePaymentTerms(inv, inv.terms || inv.conditions || 'Pago a través del método acordado.'));
  return `<div class="doc-page invoice-pro"><div class="doc-body"><div class="invoice-top"><div class="invoice-brand">${logo ? `<img class="invoice-logo" src="${logo}">` : ''}<div><h1>${esc(p.businessName || 'Empresa')}</h1>${p.email ? `<p>${esc(p.email)}</p>` : ''}</div></div><div class="invoice-contact"><p>${esc(p.address || '')}</p>${p.phone ? `<p>${esc(p.phone)}</p>` : ''}${p.email ? `<p>${esc(p.email)}</p>` : ''}${p.web ? `<p>${esc(p.web)}</p>` : ''}</div></div><div class="invoice-title-row"><div class="invoice-number"><p><b>No. de Factura:</b> ${esc(inv.number || 'Factura')}</p><p><b>Fecha:</b> ${esc(niceDate(inv.date))}</p><p><b>Vence:</b> ${esc(inv.dueDate ? niceDate(inv.dueDate) : '—')}</p></div><h2>FACTURA</h2><div class="status-card"><b>ESTADO</b><span>${esc(status).toUpperCase()}</span></div></div><div class="invoice-rule"></div><div class="invoice-client-grid"><div class="invoice-box"><b>CLIENTE</b><p>${esc(inv.clientName || c.name || '')}</p></div><div class="invoice-box"><p><b>Teléfono:</b> ${esc(c.phone || '—')}</p><p><b>Dirección:</b> ${esc(c.address || c.city || '—')}</p></div></div><table class="doc-table invoice-items"><tr><th>Descripción</th><th>Cant.</th><th>Precio Unit.</th><th>Total</th></tr>${rows}</table><div class="invoice-lower"><div><div class="invoice-box note-box"><b>NOTAS</b><p>${note}</p></div><div class="invoice-box note-box"><b>CONDICIONES</b><p>${terms}</p></div>${p.signature ? `<div class="invoice-sign"><img src="${p.signature}"><br>Firma autorizada</div>` : ''}</div><div class="invoice-totals"><div><b>SUBTOTAL</b><span>${money(totals.subtotal)}</span></div><div><b>IVU (${totals.taxPercent}%)</b><span>${money(totals.ivu)}</span></div><div class="total-row"><b>TOTAL</b><span>${money(totals.total)}</span></div><div><b>PAGADO</b><span>${money(paid)}</span></div><div class="balance-row"><b>BALANCE</b><span>${money(bal)}</span></div></div></div>` + invoiceDocFooter();
}
function openInvoiceDoc(id, supplied=null){
  const inv = supplied || state.invoices.find(i => i.id === id);
  if(!inv) return;
  if($('mDocModal').classList.contains('hidden'))documentOrigin=viewMemory.capture();
  currentDocId = inv.id || id || null;
  $('mDocPreview').innerHTML = buildDesktopInvoiceDocument(inv);
  $('mDocModal').classList.remove('hidden');
}
function printCurrentDoc(){
  const invoiceRef = currentDocId ? docRef('invoices', currentDocId) : null;
  window.addEventListener('afterprint', () => {
    setTimeout(async () => {
      const printed=confirm(invoiceRef?'¿Se imprimió la factura?':'¿Se imprimió el documento?');
      try{if(invoiceRef&&printed)await updateDoc(invoiceRef,{printedAt:serverTimestamp()});}
      catch(error){console.error(error);alert('No se pudo guardar la marca de impresión.');}
      finally{closeDoc();}
    },0);
  },{once:true});
  window.print();
}
function closeDoc(){ $('mDocModal').classList.add('hidden');if(documentOrigin)viewMemory.restore(documentOrigin);documentOrigin=null; }
async function shareCurrentDoc(){
  if(currentDocId) return shareInvoice(currentDocId);
  const preview = buildInvoicePreviewObject('Vista previa');
  const filename = 'Factura-Vista-Previa.pdf';
  try{
    const file = await buildInvoicePdfFile(preview, filename);
    if(!file || file.size < 10000) throw new Error('PDF vacío o inválido.');
    if(navigator.share && navigator.canShare && navigator.canShare({ files:[file] })){
      await navigator.share({ title:'Factura', text:'Vista previa de factura adjunta en PDF.', files:[file] });
      closeDoc();
      return;
    }
    await openPdfFile(file, filename);
    closeDoc();
  }catch(err){
    console.error(err);
    alert('No se pudo preparar el PDF. Se intentará descargarlo.');
    try{ downloadPdfFile(await buildInvoicePdfFile(preview, filename), filename); }catch(e){ console.error(e); }
  }
}

// Read the shared service records without altering their workflow or billing state.
function renderServices(){
  const query = ($('mServiceSearch')?.value || '').trim().toLowerCase();
  const rows = [...state.services].filter(s => {
    const status = s.status || s.fields?.[3] || '';
    const c = clientBy(s.clientId);
    return !['Completado','Completada','Cancelado','Cancelada','Facturado'].includes(status) && `${s.title || s.serviceType || ''} ${s.clientName || c.name || ''} ${s.date || ''}`.toLowerCase().includes(query);
  }).sort((a,b)=>String(a.date || '9999').localeCompare(String(b.date || '9999')));
  $('mServiceList').innerHTML = rows.length ? rows.map(s=>{
    const c=clientBy(s.clientId), address=c.address || c.city || '', phone=String(c.phone || '').replace(/[^+0-9]/g,'');
    return `<article class="row-card"><div class="top"><div><h4>${esc(s.title || s.serviceType || 'Servicio')}</h4><p>${esc(s.clientName || c.name || 'Cliente')}</p></div>${statusBadge(s.status || s.fields?.[3] || 'Programado')}</div><p>${esc(s.date || 'Sin fecha')} ${esc(s.time || '')}</p><p>${esc(address)}</p><div class="actions">${phone?`<a href="tel:${esc(phone)}">Llamar</a>`:''}${phoneLink(c)?`<a href="${phoneLink(c)}" target="_blank" rel="noopener">WhatsApp</a>`:''}${address?`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener">Ver ruta</a>`:''}<button data-new-invoice-client="${esc(s.clientId || '')}" type="button">Facturar cliente</button></div></article>`;
  }).join('') : '<div class="empty">No hay trabajos pendientes para esta búsqueda.</div>';
}
$('mServiceSearch')?.addEventListener('input', renderServices);

// Search clients without opening a long native select menu.
let returnClientPicker=null;
function chooseMobileClient(picker,id,fallbackName=''){
  const c=clientBy(id),select=$(picker),input=$(picker+'Search');
  if(!select||!input)return;
  const name=c.name||fallbackName;
  if(id&&!Array.from(select.options).some(o=>o.value===id))select.add(new Option(name||'Cliente',id));
  select.value=id||'';input.value=name;
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');
  $(picker+'Results').hidden=true;
  $(picker+'Selected').textContent=c.id?[c.phone||c.whatsapp,c.email,c.city].filter(Boolean).join(' · ')||'Cliente seleccionado':name?'Cliente de la factura':'Busca y selecciona un cliente existente.';
}
function showClientResults(picker){
  const input=$(picker+'Search'),box=$(picker+'Results');if(!input||!box)return;
  const rows=searchClients(state.clients,input.value,8);
  box.innerHTML=rows.length?rows.map((c,i)=>`<button id="${picker}Option${i}" type="button" role="option" aria-selected="false" data-pick-client="${esc(c.id)}" data-picker-id="${picker}"><b>${esc(c.name||'Cliente')}</b><small>${esc([c.phone||c.whatsapp,c.email||c.city].filter(Boolean).join(' · '))}</small></button>`).join(''):'<div class="empty">No hay coincidencias. Puedes crear un nuevo cliente.</div>';
  box.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
}
for(const picker of ['mInvClient','mFollowClient']){
  const input=$(picker+'Search');
  input?.addEventListener('input',()=>{$(picker).value='';$(picker+'Selected').textContent='Selecciona uno de los resultados.';showClientResults(picker);});
  input?.addEventListener('focus',()=>showClientResults(picker));
  input?.addEventListener('keydown',e=>{
    const box=$(picker+'Results');
    if(e.key==='Escape'){box.hidden=true;input.setAttribute('aria-expanded','false');return;}
    if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
    if(box.hidden){if(e.key==='Enter')return;showClientResults(picker);}
    const options=[...box.querySelectorAll('[data-pick-client]')];if(!options.length)return;
    e.preventDefault();let index=options.findIndex(o=>o.getAttribute('aria-selected')==='true');
    if(e.key==='Enter'){if(index>=0)chooseMobileClient(picker,options[index].dataset.pickClient);return;}
    index=e.key==='ArrowDown'?Math.min(index+1,options.length-1):Math.max(index-1,0);
    options.forEach((o,i)=>o.setAttribute('aria-selected',i===index?'true':'false'));
    input.setAttribute('aria-activedescendant',options[index].id);options[index].scrollIntoView({block:'nearest'});
  });
}
document.addEventListener('click',e=>{
  const choice=e.target.closest('[data-pick-client]');
  if(choice){chooseMobileClient(choice.dataset.pickerId,choice.dataset.pickClient);return;}
  const add=e.target.closest('[data-add-client]');
  if(add){returnClientPicker=add.dataset.addClient;switchTab('mClients');$('mNewClientPanel').open=true;$('mClientName').focus({preventScroll:true});$('mNewClientPanel').scrollIntoView({block:'start',behavior:'smooth'});return;}
  if(!e.target.closest('.client-picker'))for(const id of ['mInvClient','mFollowClient']){$(id+'Results').hidden=true;$(id+'Search').setAttribute('aria-expanded','false');}
  const agenda=e.target.closest('[data-agenda-filter]');if(agenda){agendaFilter=agenda.dataset.agendaFilter;document.querySelectorAll('[data-agenda-filter]').forEach(b=>b.classList.toggle('active',b===agenda));renderMobileTools();}
  const history=e.target.closest('[data-client-history]');if(history){$('mHistorySearch').value=clientBy(history.dataset.clientHistory).name||'';renderHistory();switchTab('mHistory');}
});
let agendaFilter='next';
function renderMobileTools(){
  const now=today(),end=plusDays(7);
  const services=sorted(state.services).filter(s=>!['Completado','Completada','Cancelado','Cancelada','Facturado'].includes(s.status||s.fields?.[3]||'')).filter(s=>agendaFilter==='today'?s.date===now:agendaFilter==='overdue'?s.date&&s.date<now:s.date>=now&&s.date<=end).reverse();
  $('mAgendaList').innerHTML=services.length?services.map(s=>{const c=clientBy(s.clientId),address=c.address||c.city;return `<article class="row-card"><div class="top"><div><h4>${esc(s.clientName||c.name||'Cliente')}</h4><p>${esc(s.title||s.serviceType||'Servicio')}</p></div>${statusBadge(s.status||'Pendiente')}</div><p>${esc(s.date||'Sin fecha')} ${esc(s.time||'')}</p><p>${esc(address||'Sin dirección')}</p><div class="actions">${address?`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener">Ver ruta</a>`:''}<button data-new-invoice-client="${esc(c.id||'')}" type="button">Facturar cliente</button></div></article>`;}).join(''):'<div class="empty">No hay trabajos en este periodo.</div>';
  const q=normalizeClientSearch($('mReceivableSearch').value);
  const invoices=sorted(state.invoices).filter(i=>!['Cancelada','Borrador'].includes(invoiceStatus(i))&&invoiceBalance(i)>0);
  $('mReceivableTotal').textContent=money(invoices.reduce((a,i)=>a+invoiceBalance(i),0))+' pendiente · '+invoices.length+' facturas';
  const filtered=invoices.filter(i=>normalizeClientSearch([i.number,i.clientName,clientBy(i.clientId).name].join(' ')).includes(q));
  $('mReceivableList').innerHTML=filtered.length?filtered.map(i=>`<article class="row-card"><div class="top"><div><h4>${esc(i.clientName||clientBy(i.clientId).name||'Cliente')}</h4><p>${esc(i.number||'Factura')} · Vence ${esc(i.dueDate||'Sin fecha')}</p></div>${statusBadge(invoiceStatus(i))}</div><p>Balance <b>${money(invoiceBalance(i))}</b></p><div class="actions"><button data-edit-invoice="${esc(i.id)}" type="button">Editar factura</button><button data-view-invoice="${esc(i.id)}" type="button">Ver factura</button><button data-share-invoice="${esc(i.id)}" type="button">Compartir</button><button data-mark-paid="${esc(i.id)}" type="button">Saldar factura</button></div></article>`).join(''):'<div class="empty">No hay balances para esta búsqueda.</div>';
}
function calculateMobilePrice(){
  const amount=Math.max(0,Number($('mCalcAmount').value)||0),discount=Math.min(100,Math.max(0,Number($('mCalcDiscount').value)||0)),rate=Math.min(100,Math.max(0,Number($('mCalcTax').value)||0));
  const net=amount*(1-discount/100),tax=net*rate/100;
  $('mCalcResult').innerHTML=`<div class="summary-row"><span>Descuento</span><b>${money(amount-net)}</b></div><div class="summary-row"><span>Subtotal</span><b>${money(net)}</b></div><div class="summary-row"><span>IVU</span><b>${money(tax)}</b></div><div class="summary-row total"><span>Total</span><b>${money(net+tax)}</b></div>`;
}
$('mReceivableSearch')?.addEventListener('input',renderMobileTools);
$('mFollowSearch')?.addEventListener('input',renderFollowups);
for(const id of ['mCalcAmount','mCalcDiscount','mCalcTax'])$(id)?.addEventListener('input',calculateMobilePrice);
calculateMobilePrice();

$('mInvoicesSearch')?.addEventListener('input',()=>{mobileInvoiceListLimit=40;renderMobileInvoiceList();});
$('mInvoicesStatus')?.addEventListener('change',()=>{mobileInvoiceListLimit=40;renderMobileInvoiceList();});
