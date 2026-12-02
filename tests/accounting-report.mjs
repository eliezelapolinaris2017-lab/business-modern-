import assert from 'node:assert/strict';
import {buildAccountingReport} from '../contador/report.mjs';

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
assert.doesNotMatch(JSON.stringify(report), /PRIVATE|clientName|signature|address/);
assert.throws(() => buildAccountingReport(data, '2026-99'), /mes válido/);
console.log('Portal contable: importes, meses, caja y privacidad correctos.');

const discountedInvoice = {...data.invoices[0], total:101.50, discount:10, directCost:55};
const profits = buildAccountingReport({...data, invoices:[
  discountedInvoice,
  {...discountedInvoice, directCost:null},
  {...discountedInvoice, directCost:0},
  {...discountedInvoice, directCost:95}
]}, '2026-11');
assert.deepEqual(profits.invoices.map(row => row.grossProfit), [3500, null, 9000, -500]);
assert.equal(profits.totals.invoicedBeforeTax, 36000);
assert.doesNotMatch(JSON.stringify(profits), /PRIVATE|clientName|signature|address/);
