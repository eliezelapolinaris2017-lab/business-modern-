import assert from 'node:assert/strict';
import {buildAccountingReport, newestFirst} from '../contador/report.mjs';

const privateFields = {clientName:'PRIVATE NAME', address:'PRIVATE ADDRESS', notes:'PRIVATE NOTE', signature:'PRIVATE SIGNATURE'};
const date = '2026-11-18';
const data = {
  invoices:[
    {id:'one', date, total:111.50, subtotal:100, ivu:11.50, ...privateFields},
    {id:'draft', date, total:300, status:'Borrador'},
    {id:'future', date:'2026-12-01', total:900}
  ],
  purchases:[{id:'buy', date, supplierId:'vendor', total:22.30, subtotal:20, tax:2.30, ...privateFields}],
  contracts:[{date, amount:'36.25', ...privateFields}],
  suppliers:[{id:'vendor', name:'Suplidor de prueba'}],
  supplierPayments:[{id:'sp', date, supplierId:'vendor', amount:15, ...privateFields}],
  payments:[{id:'p', date, amount:40}],
  payroll:[{id:'w', date, net:10}],
  payrollRetentions:[],
  cashflow:[{id:'mirror', date, amount:15, type:'Gasto', sourceModule:'supplierPayments', sourceId:'sp'}]
};
const report = buildAccountingReport(data, '2026-11');
assert.deepEqual(report.totals, {
  invoiced:11150, invoicedBeforeTax:10000, collected:4000, purchased:2230,
  paidToSuppliers:1500, marginBeforeOtherExpenses:8000, cashIn:4000, cashOut:2500, netCash:1500
});
assert.equal(report.purchases[0].supplier, 'Suplidor de prueba');
assert.equal(report.contracts[0].amount, 3625);
assert.doesNotMatch(JSON.stringify(report), /PRIVATE|clientName|signature/);
assert.throws(() => buildAccountingReport(data, '2026-99'), /mes válido/);
console.log('Portal contable: importes, meses, caja y privacidad correctos.');

const discountedInvoice = {...data.invoices[0], total:101.50, discount:10, directCost:55,
  items:[{qty:1, price:70, discount:10, laborCategory:'installation', description:'PRIVATE DESCRIPTION'},
    {qty:1, price:30, description:'PRIVATE MATERIAL'}]};
const laborReport = buildAccountingReport({...data, invoices:[
  discountedInvoice,
  {...discountedInvoice, status:'Cancelada'},
  {...discountedInvoice, items:[]}
]}, '2026-11');
assert.deepEqual(laborReport.invoices.map(row => row.laborRevenue), [6000, 0]);
assert.equal(laborReport.laborTotal, 6000);
assert.equal(laborReport.laborSummary.filter(row => row.amount > 0).length, 1);
assert.equal(laborReport.totals.invoicedBeforeTax, 18000);
assert.doesNotMatch(JSON.stringify(laborReport), /PRIVATE|clientName|signature|directCost|grossProfit/);

const purchase = {...data.purchases[0], number:'27', concept:'Equipo de refrigeración', reference:'SUP-102',
  note:'PRIVATE INTERNAL NOTE', items:[{description:'Filtro de 20 pulgadas', qty:2, price:10, ...privateFields}]};
const month = buildAccountingReport({...data, purchases:[purchase]}, '2026-11');
assert.deepEqual(month.purchases[0].order.items, [{description:'Filtro de 20 pulgadas', qty:2, price:10}]);
assert.equal(month.purchases[0].order.reference, 'SUP-102');
assert.equal(month.purchases[0].order.total, 22.30);
assert.doesNotMatch(JSON.stringify(month), /PRIVATE/);
assert.equal(report.purchases[0].order, null);
assert.deepEqual([
  {date:'2026-11-02', number:'99'},
  {date:'2026-11-25', number:'2'},
  {date:'2026-11-25', number:'10'}
].sort(newestFirst).map(row => row.number), ['10','2','99']);

const stripePayment = {id:'stripe_ch_test', invoiceId:'one', date, amount:50, sourceType:'stripe-reconciliation',
  stripeFeeCents:142, stripeChargeId:'ch_TEST_PRIVATE'};
const stripeMonth = buildAccountingReport({...data, payments:[stripePayment]}, '2026-11');
assert.deepEqual(stripeMonth.stripeSummary, {count:1,gross:5000,fees:142,missingFees:0,net:4858});
assert.equal(stripeMonth.totals.collected, 5000);
assert.doesNotMatch(JSON.stringify(stripeMonth), /ch_TEST_PRIVATE/);
const withoutFee=buildAccountingReport({...data, payments:[{...stripePayment,stripeFeeCents:null}]}, '2026-11');
assert.equal(withoutFee.stripeSummary.net, null);
