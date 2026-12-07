import {laborCategories, summarizeInvoiceLabor} from '../invoice-labor.js?v=5';
import {buildCashLedger, cashDate, invoicePaymentFilter} from '../cash-ledger.js?v=130';

export const newestFirst = (a, b) => String(b.date || '').localeCompare(String(a.date || ''))
  || String(b.number || '').localeCompare(String(a.number || ''), 'es', {numeric:true});

export const validMonth = value => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const cents = value => Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0;
const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);
const reference = value => /^[\dA-Za-z_-]{1,48}$/.test(String(value ?? '')) ? String(value) : '—';
const status = value => ['Pagada', 'Parcial', 'Pendiente', 'Vencida', 'Activa', 'Firmado', 'Firmada', 'Vigente'].includes(value) ? value : '—';
const date = value => cashDate(value);
const accountingDocument = row => {
  const total = cents(row.total);
  const tax = cents(row.ivu ?? row.tax);
  return {number:reference(row.number), date:date(row.date), status:status(row.status), subtotal:cents(row.subtotal ?? (total - tax) / 100), tax, total};
};

export function buildAccountingReport(data, month) {
  if (!validMonth(month)) throw new Error('Selecciona un mes válido.');
  const inMonth = row => date(row.date).startsWith(month + '-');
  const active = row => !row.voidedAt && !['Cancelada', 'Cancelado', 'Anulada', 'Anulado', 'Borrador'].includes(row.status);
  const suppliers = new Map(data.suppliers.map(row => [row.id, row.name]));
  const supplier = row => String(suppliers.get(row.supplierId) || row.supplierName || 'Suplidor sin identificar').slice(0, 150);
  const labor = summarizeInvoiceLabor(data.invoices, month);
  const laborByInvoice = new Map(labor.rows.map(row => [row.invoice, row.cents]));
  const laborSummary = Object.entries(laborCategories).map(([key, label]) => ({
    label, amount:labor.categories[key]
  }));
  const invoices = data.invoices.filter(inMonth).filter(active).map(row => {
    const document = accountingDocument(row);
    const discount = cents(row.discount);
    const netRevenue = row.total == null ? document.subtotal - discount : document.total - document.tax;
    return {...document, discount, netRevenue, laborRevenue:laborByInvoice.get(row) || 0};
  });
  const purchases = data.purchases.filter(inMonth).filter(active).map(row => {
    const document = accountingDocument(row);
    const concept = String(row.concept || '');
    const items = (Array.isArray(row.items) ? row.items : []).map(item => ({
      description:String(item.description || ''), qty:Number(item.qty) || 0, price:Number(item.price) || 0
    }));
    const order = document.number !== '—' ? {
      number:document.number, date:document.date, dueDate:date(row.dueDate),
      supplierName:supplier(row), reference:String(row.reference || ''),
      concept, items, subtotal:document.subtotal / 100, tax:document.tax / 100, total:document.total / 100
    } : null;
    return {...document, supplier:supplier(row), order};
  });
  const contracts = data.contracts.filter(inMonth).map(row => ({
    number:reference(row.number), date:date(row.date), status:status(row.status),
    start:date(row.startDate), end:date(row.endDate), amount:cents(row.total ?? row.amount)
  }));
  const methods = ['ATH Móvil', 'Stripe', 'PayPal', 'Transferencia', 'Cheque', 'Efectivo', 'Tarjeta'];
  const supplierPayments = data.supplierPayments.filter(inMonth).map(row => ({
    supplier:supplier(row), date:date(row.date), amount:cents(row.amount),
    method:methods.includes(row.method) ? row.method : 'Otro'
  }));
  const stripePayments = data.payments.filter(inMonth).filter(invoicePaymentFilter(data.invoices))
    .filter(row => row.sourceType === 'stripe-reconciliation');
  const stripeKnownFees = stripePayments.filter(row => Number.isSafeInteger(row.stripeFeeCents));
  const stripeGross = stripePayments.reduce((total, row) => total + cents(row.amount), 0);
  const stripeFees = stripeKnownFees.reduce((total, row) => total + row.stripeFeeCents, 0);
  const stripeSummary = stripePayments.length ? {
    count:stripePayments.length, gross:stripeGross, fees:stripeFees,
    missingFees:stripePayments.length - stripeKnownFees.length,
    net:stripeKnownFees.length === stripePayments.length ? stripeGross - stripeFees : null
  } : null;
  const ledger = buildCashLedger(data, month + '-01');
  const monthlyCash = ledger.rows.filter(inMonth);
  const cashIn = monthlyCash.filter(row => row.type === 'Ingreso').reduce((total, row) => total + row.signedCents, 0);
  const cashOut = -monthlyCash.filter(row => row.type === 'Gasto').reduce((total, row) => total + row.signedCents, 0);
  const profile = data.company || {};
  const purchaseCompany = {
    businessName:String(profile.businessName || 'Oasis Service Puerto Rico'),
    address:String(profile.address || ''), phone:String(profile.phone || ''),
    email:String(profile.email || ''), web:String(profile.web || '')
  };
  return {month, purchaseCompany, stripeSummary, laborSummary, laborTotal:labor.total, invoices, purchases, contracts, supplierPayments, totals:{
    invoiced:sum(invoices, 'total'), invoicedBeforeTax:sum(invoices, 'netRevenue'),
    collected:data.payments.filter(invoicePaymentFilter(data.invoices)).filter(inMonth).reduce((total, row) => total + cents(row.amount), 0),
    purchased:sum(purchases, 'total'), paidToSuppliers:sum(supplierPayments, 'amount'),
    marginBeforeOtherExpenses:sum(invoices, 'netRevenue') - sum(purchases, 'subtotal'),
    cashIn, cashOut, netCash:cashIn - cashOut
  }};
}
