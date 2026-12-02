import assert from 'node:assert/strict';
import {billingRankYears, customerBillingRank} from '../client-billing-rank.js';

const data = {
  clients:[{id:'a',name:'José Pérez'}, {id:'b',name:'María Soto'}],
  invoices:[
    {id:'1', clientId:'a', clientName:'Jose Perez', date:'2026-05-01', total:120.25},
    {id:'2', clientName:'Jose Perez', date:'2026-07-01', total:80.10},
    {id:'3', clientId:'b', date:'2025-12-01', total:500},
    {id:'4', clientId:'b', date:'2026-04-01', total:900, status:'Cancelada'},
    {id:'5', clientId:'b', date:'2026-04-01', total:600, status:'Borrador'}
  ],
  payments:[
    {invoiceId:'1', date:'2026-05-01', amount:20},
    {invoiceId:'1', date:'2027-01-01', amount:100.25},
    {invoiceId:'3', date:'2026-01-01', amount:500}
  ]
};
assert.deepEqual(billingRankYears(data.invoices, data.payments, '2026'), ['2027','2026','2025']);
assert.deepEqual(customerBillingRank(data, '2026'), [
  {name:'María Soto', count:0, billed:0, collected:50000, unlinked:false},
  {name:'José Pérez', count:2, billed:20035, collected:2000, unlinked:false}
]);
assert.equal(customerBillingRank(data, '2026', 'billed')[0].name, 'José Pérez');
const duplicateNames = {...data, clients:[...data.clients, {id:'c', name:'Jose Perez'}]};
assert.equal(customerBillingRank(duplicateNames, '2026').find(row => row.unlinked).billed, 8010);
console.log('Ranking por cliente: totales, fechas, estados y expedientes correctos.');
