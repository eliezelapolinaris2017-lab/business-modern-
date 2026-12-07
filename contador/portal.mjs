import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, signOut
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {
  getFirestore, collection, doc, getDocFromServer, getDocsFromServer, setDoc, deleteDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';
import {firebaseConfig} from '../firebase-config.js';
import {cashDate} from '../cash-ledger.js';
import {buildAccountingReport, newestFirst, validMonth} from './report.mjs?v=6';
import {purchaseOrderHtml} from '../purchase-order.js?v=137';

const params = new URLSearchParams(location.search);
const ownerFromUrl = params.get('empresa') || '';
const accountantView = params.has('empresa') || location.pathname.endsWith('/acceso.html');
const app = accountantView ? initializeApp(firebaseConfig, 'accountant-portal') : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
const ownerId = () => accountantView ? ownerFromUrl : auth.currentUser?.uid;
const isOwner = () => !accountantView && Boolean(auth.currentUser);
const validOwnerId = id => /^[A-Za-z0-9_-]{1,128}$/.test(id || '');
const accessRef = () => doc(db, 'users', ownerId(), 'accountingAccess', 'accountant');
const monthRef = month => doc(db, 'users', ownerId(), 'accountingMonths', month);
const notice = message => { $('notice').textContent = message; };
const money = cents => new Intl.NumberFormat('es-PR', {style:'currency', currency:'USD'}).format(cents / 100);
$('month').value = cashDate(new Date()).slice(0, 7);

function errorMessage(error) {
  if (error.code === 'permission-denied') return 'Este acceso no está habilitado. Confirma el enlace, el correo autorizado y su verificación.';
  if (error.code === 'auth/weak-password') return 'La contraseña debe tener al menos seis caracteres.';
  if (error.code?.startsWith('auth/')) return 'No se pudo completar el acceso. Verifica el correo y la contraseña.';
  return error.message || 'No se pudo completar la operación.';
}

function handle(form, action) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const buttons = [...form.querySelectorAll('button')];
    buttons.forEach(button => { button.disabled = true; });
    try { await action(event.submitter?.value); }
    catch (error) { notice(errorMessage(error)); }
    finally { buttons.forEach(button => { button.disabled = false; }); }
  });
}

handle($('login'), async action => {
  const email = $('email').value.trim().toLowerCase();
  const password = $('password').value;
  $('password').value = '';
  if (action === 'reset') {
    await sendPasswordResetEmail(auth, email);
    notice('Revisa tu correo para restablecer la contraseña.');
    return;
  }
  if (!password) throw new Error('Escribe tu contraseña.');
  if (accountantView && !validOwnerId(ownerFromUrl)) throw new Error('Abre el enlace privado que te compartió Oasis.');
  if (action === 'create') {
    if (!ownerFromUrl) throw new Error('Abre el enlace privado que te compartió Oasis.');
    const {user} = await createUserWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(user);
    await signOut(auth);
    notice('Confirma tu correo con el enlace que te enviamos y vuelve a entrar.');
    return;
  }
  const {user} = await signInWithEmailAndPassword(auth, email, password);
  if (ownerFromUrl && user.uid !== ownerFromUrl && !user.emailVerified) {
    await sendEmailVerification(user);
    await signOut(auth);
    notice('Confirma tu correo con el enlace que te enviamos y vuelve a entrar.');
  }
});

$('signout').onclick = () => signOut(auth).catch(error => notice(errorMessage(error)));

onAuthStateChanged(auth, async user => {
  $('login').hidden = Boolean(user);
  $('signout').hidden = !user;
  for (const id of ['access', 'period', 'publish']) if ($(id)) $(id).hidden = true;
  $('report').replaceChildren();
  if (accountantView && !validOwnerId(ownerFromUrl)) {
    $('login').hidden = true;
    notice('Abre el enlace privado que te compartió Oasis.');
    return;
  }
  if (!user) { notice('Entra con tu correo y contraseña.'); return; }
  if (accountantView && user.uid === ownerFromUrl) {
    notice('Sal de esta sesión y entra con el correo autorizado del contador.');
    return;
  }
  if (isOwner()) {
    $('access').hidden = $('publish').hidden = false;
    const link = new URL('./acceso.html', import.meta.url);
    link.searchParams.set('empresa', user.uid);
    $('share').value = link.href;
    try {
      const access = await getDocFromServer(accessRef());
      if (auth.currentUser !== user) return;
      $('accountantEmail').value = access.data()?.email || '';
    } catch (error) { if (auth.currentUser === user) notice(errorMessage(error)); return; }
  } else if (!user.emailVerified) {
    notice('Confirma tu correo antes de entrar.');
    return;
  }
  $('period').hidden = false;
  notice(isOwner() ? 'Autoriza el correo del contador y publica los meses que quieras compartir.' : 'Selecciona un mes para consultar.');
});

if ($('access')) handle($('access'), async action => {
  if (!isOwner()) return;
  if (action === 'revoke') {
    await deleteDoc(accessRef());
    $('accountantEmail').value = '';
    notice('Acceso revocado.');
    return;
  }
  await setDoc(accessRef(), {email:$('accountantEmail').value.trim().toLowerCase()});
  notice('Correo autorizado. Comparte el enlace privado con tu contador.');
});

handle($('period'), async action => {
  const month = $('month').value;
  if (!auth.currentUser || (accountantView && (!auth.currentUser.emailVerified || auth.currentUser.uid === ownerFromUrl))) return;
  if (!validMonth(month)) throw new Error('Selecciona un mes válido.');
  $('report').replaceChildren();
  const user = auth.currentUser;
  const ref = monthRef(month);
  if (action === 'publish' && isOwner()) {
    const owner = user.uid;
    const names = ['invoices', 'payments', 'purchases', 'suppliers', 'supplierPayments', 'contracts', 'cashflow', 'payroll', 'payrollRetentions'];
    const [profile, records] = await Promise.all([
      getDocFromServer(doc(db, 'users', owner)),
      Promise.all(names.map(async name => {
        const snapshot = await getDocsFromServer(collection(db, 'users', owner, name));
        return [name, snapshot.docs.map(row => ({...row.data(), id:row.id}))];
      }))
    ]);
    const data = {...Object.fromEntries(records), company:profile.data()};
    if (auth.currentUser !== user) return;
    const report = buildAccountingReport(data, month);
    if (new TextEncoder().encode(JSON.stringify(report)).length > 650000) {
      throw new Error('El mes tiene demasiados documentos para publicarlo en una sola actualización.');
    }
    await setDoc(ref, {...report, publishedAt:serverTimestamp()});
  }
  const snapshot = await getDocFromServer(ref);
  if (auth.currentUser !== user) return;
  if (!snapshot.exists()) { notice('Todavía no se ha publicado este mes.'); return; }
  const report = snapshot.data();
  notice('Datos actualizados el ' + (report.publishedAt?.toDate().toLocaleString('es-PR', {timeZone:'America/Puerto_Rico'}) || 'día de publicación'));
  renderReport(report);
});

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function downloadPdf(title, rows) {
  const Pdf = window.jspdf?.jsPDF;
  if (!Pdf) { notice('El generador de PDF no está disponible. Recarga la página e intenta de nuevo.'); return; }
  const pdf = new Pdf();
  pdf.setFontSize(18);
  pdf.text('Oasis Service Puerto Rico', 18, 22);
  pdf.setFontSize(13);
  pdf.text(title + ' | Copia contable', 18, 33);
  pdf.setFontSize(11);
  let y = 46;
  for (const [label, value] of rows) {
    const lines = pdf.splitTextToSize(label + ': ' + value, 170);
    pdf.text(lines, 18, y);
    y += 6 * (lines.length + 1);
  }
  pdf.save(title.toLowerCase().replaceAll(' ', '-') + '.pdf');
}

function openPurchaseOrder(order, company) {
  const preview = window.open('', '_blank');
  if (!preview) { notice('Permite las ventanas emergentes para abrir la orden de compra.'); return; }
  preview.opener = null;
  const page = preview.document;
  page.title = 'Orden de compra ' + order.number;
  page.documentElement.lang = 'es';
  const print = page.createElement('button');
  print.className = 'print-order';
  print.textContent = 'Imprimir / Guardar PDF';
  print.onclick = () => preview.print();
  const style = page.createElement('style');
  style.textContent = '@page{size:letter;margin:0.25in}body{margin:1rem;font:16px system-ui}.print-order{margin-bottom:1rem;padding:.55rem .8rem}@media print{.print-order{display:none}body{margin:0}}';
  page.head.append(style);
  page.body.append(print);
  page.body.insertAdjacentHTML('beforeend', purchaseOrderHtml(order, company || {businessName:'Oasis Service Puerto Rico'}));
}

function displayDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value.split('-').reverse().join('/') : value;
}

function renderTable(container, title, rows, columns, documentAction) {
  const section = element('section');
  section.append(element('h2', title));
  if (!rows.length) { section.append(element('p', 'Sin registros en este mes.')); container.append(section); return; }
  const wrapper = element('div');
  wrapper.className = 'table';
  const table = element('table');
  const header = table.createTHead().insertRow();
  for (const [label] of columns) header.append(element('th', label));
  if (documentAction) header.append(element('th', 'Documento'));
  const body = table.createTBody();
  for (const row of [...rows].sort(newestFirst)) {
    const tr = body.insertRow();
    const fields = columns.map(([label, read]) => [label, read(row) || '—']);
    for (const [, value] of fields) tr.insertCell().textContent = value;
    if (documentAction) {
      const cell = tr.insertCell();
      const action = typeof documentAction === 'function' ? documentAction(row) : {
        label:'Descargar PDF', run:() => downloadPdf(documentAction + ' ' + row.number, fields)
      };
      if (action) {
        const button = element('button', action.label);
        button.type = 'button';
        button.onclick = action.run;
        cell.append(button);
      } else {
        cell.textContent = 'Orden no disponible';
      }
    }
  }
  wrapper.append(table);
  section.append(wrapper);
  container.append(section);
}

function renderReport(report) {
  const container = $('report');
  const metrics = element('div');
  metrics.className = 'metrics';
  for (const [label, key] of [
    ['Facturado con IVU','invoiced'], ['Facturado sin IVU','invoicedBeforeTax'], ['Cobrado de facturas','collected'],
    ['Compras registradas','purchased'], ['Pagado a suplidores','paidToSuppliers'],
    ['Facturación menos compras, sin IVU','marginBeforeOtherExpenses'],
    ['Entradas de caja','cashIn'], ['Salidas de caja','cashOut'], ['Resultado de caja','netCash']
  ]) {
    const card = element('div', label);
    card.append(element('strong', money(report.totals[key])));
    metrics.append(card);
  }
  container.append(metrics, element('p', 'La facturación menos compras excluye otros gastos. El resultado de caja usa los movimientos registrados en Nexus Suite.'));
  if (report.stripeSummary) {
    const stripe = report.stripeSummary;
    renderTable(container, 'Cobros conciliados de Stripe', [
      {item:'Cobrado al cliente', amount:money(stripe.gross)},
      {item:'Comisiones registradas', amount:money(stripe.fees)},
      {item:'Neto después de comisiones', amount:stripe.net === null ? 'Pendiente de comisiones' : money(stripe.net)}
    ], [['Concepto', row => row.item], ['Importe', row => row.amount]]);
  }
  if (report.laborSummary) {
    renderTable(container, 'Ganancias de labor · ' + money(report.laborTotal), report.laborSummary, [
      ['Tipo de trabajo', row => row.label], ['Labor facturada', row => money(row.amount)]
    ]);
  } else {
    container.append(element('p', 'El resumen de labor estará disponible cuando Oasis actualice este mes.'));
  }
  const numberDate = [['Número', r => r.number], ['Fecha', r => displayDate(r.date)]];
  const monetary = [['Subtotal', r => money(r.subtotal)], ['IVU', r => money(r.tax)], ['Total', r => money(r.total)]];
  const status = ['Estado', r => r.status];
  const supplier = ['Suplidor', r => r.supplier];
  const invoiceMoney = [
    ['Facturado sin IVU', r => money(r.netRevenue ?? r.total - r.tax)],
    ['IVU', r => money(r.tax)],
    ['Total', r => money(r.total)],
    ['Ganancia de factura', r => r.laborRevenue == null ? '—' : money(r.laborRevenue)]
  ];
  renderTable(container, 'Facturas', report.invoices, [...numberDate, ...invoiceMoney, status], 'Factura');
  renderTable(container, 'Compras', report.purchases, [...numberDate, supplier, ...monetary, status], row => row.order ? {
    label:'Ver orden de compra', run:() => openPurchaseOrder(row.order, report.purchaseCompany)
  } : null);
  renderTable(container, 'Pagos a suplidores', report.supplierPayments, [
    ['Fecha', r => displayDate(r.date)], supplier, ['Método', r => r.method], ['Pagado', r => money(r.amount)]
  ]);
  renderTable(container, 'Contratos', report.contracts, [
    ...numberDate, ['Inicio', r => displayDate(r.start)], ['Fin', r => displayDate(r.end)], ['Importe', r => money(r.amount)], status
  ], 'Contrato');
}
