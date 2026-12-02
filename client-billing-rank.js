import {cashDate} from './cash-ledger.js?v=129';

const yearOf = value => cashDate(value).slice(0, 4);
const cents = value => Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0;
const normalizeName = name => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const eligible = invoice => !/^(cancelad[ao]|anulad[ao]|borrador)$/i.test(String(invoice.status || '').trim());

export function billingRankYears(invoices, payments, currentYear) {
  const years = new Set([currentYear]);
  for (const row of [...invoices, ...payments]) {
    const year = yearOf(row.date);
    if (year) years.add(year);
  }
  return [...years].sort((a, b) => b.localeCompare(a));
}

export function customerBillingRank({clients, invoices, payments}, year, order = 'collected') {
  const clientNames = new Map();
  const nameOwners = new Map();
  const addName = (id, value) => {
    const key = normalizeName(String(value || ''));
    if (!id || !key) return;
    if (!nameOwners.has(key)) nameOwners.set(key, new Set());
    nameOwners.get(key).add(id);
  };
  for (const client of clients) {
    clientNames.set(client.id, String(client.name || '').trim());
    addName(client.id, client.name);
  }
  const active = invoices.filter(eligible);
  for (const invoice of active) addName(invoice.clientId, invoice.clientName);

  const groups = new Map();
  const invoiceGroups = new Map();
  for (const invoice of active) {
    const savedName = String(invoice.clientName || '').trim();
    const normalized = normalizeName(savedName);
    const owners = nameOwners.get(normalized);
    const clientId = invoice.clientId || (owners?.size === 1 ? owners.values().next().value : '');
    const key = clientId ? 'client:' + clientId : normalized && !owners ? 'legacy:' + normalized : 'invoice:' + invoice.id;
    const name = clientNames.get(clientId) || savedName || 'Sin cliente identificado';
    if (!groups.has(key)) groups.set(key, {name, count:0, billed:0, collected:0, unlinked:!clientId});
    const group = groups.get(key);
    if (invoice.id) invoiceGroups.set(invoice.id, group);
    if (yearOf(invoice.date) !== year) continue;
    group.count++;
    group.billed += cents(invoice.total ?? (cents(invoice.subtotal) - cents(invoice.discount) + cents(invoice.ivu ?? invoice.tax)) / 100);
  }
  for (const payment of payments) {
    if (yearOf(payment.date) !== year) continue;
    const group = invoiceGroups.get(payment.invoiceId);
    if (group) group.collected += cents(payment.amount);
  }
  const rows = [...groups.values()].filter(row => row.count || row.collected);
  const secondary = order === 'billed' ? 'collected' : 'billed';
  rows.sort((a,b) => b[order] - a[order] || b[secondary] - a[secondary] || a.name.localeCompare(b.name, 'es'));
  return rows;
}
