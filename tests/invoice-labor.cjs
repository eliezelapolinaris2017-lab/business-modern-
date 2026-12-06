const assert = require('node:assert/strict');

(async () => {
  const { summarizeInvoiceLabor, laborCategories, laborOptions } = await import('../invoice-labor.js');
  const items = [
    { laborCategory: 'installation', qty: 2, price: 125, discount: 10 },
    { laborCategory: 'maintenance', qty: 1, price: 75.15 },
    { laborCategory: 'electrical', qty: 1, price: 40.05 },
    { laborCategory: 'domestic', qty: 1, price: 50 },
    { laborCategory: 'other', qty: 1, price: 15 },
    { qty: 1, price: 500 },
    { qty: 1, price: 0, discount: 25, taxable: false },
    { laborCategory: 'invalid', qty: 1, price: 500 }
  ];
  const report = summarizeInvoiceLabor([
    { id: 'mixed', date: '2026-11-23', status: 'Pendiente', items, ivu: 95 },
    { date: '2026-11-22', status: 'Cancelada', items },
    { date: '2026-11-21', status: 'Borrador', items },
    { date: '2026-10-21', status: 'Pagada', items },
    { date: '2026-11-20', status: 'Pagada' }
  ], '2026-11');
  assert.equal(report.total, 42020);
  assert.deepEqual(report.categories, { installation: 24000, maintenance: 7515, electrical: 4005, domestic: 5000, technicalVisit: 0, other: 1500 });
  assert.deepEqual(report.rows.map(row => row.invoice.id), ['mixed']);
  assert.match(laborOptions('electrical'), /value="electrical" selected/);
  assert.equal(laborCategories.technicalVisit, 'Visitas técnicas');
  assert.match(laborOptions('technicalVisit'), /value="technicalVisit" selected/);
  const visits = [
    { laborCategory: 'technicalVisit', description: 'Diagnóstico', price: 75, discount: 10 },
    { laborCategory: 'other', description: 'Visita técnica', price: 75 },
    { description: 'Servicio de Visita Tecnica para diagnóstico', price: 65 },
    { description: 'Otro servicio', price: 400 },
    { laborCategory: 'other', description: 'Visita técnica + mantenimiento', price: 500 },
    { laborCategory: 'maintenance', description: 'Visita técnica', price: 60 },
    { description: 'Visita técnica', inventoryItemId: 'material', price: 50 }
  ];
  const historical = summarizeInvoiceLabor([{ date: '2026-11-23', items: visits }], '2026-11');
  assert.equal(historical.categories.technicalVisit, 20500);
  assert.equal(historical.categories.maintenance, 6000);
  assert.equal(historical.categories.other, 50000);
  assert.equal(historical.rows[0].lines[1].category, 'technicalVisit');
  assert.equal(visits[1].laborCategory, 'other');
  console.log('PASS labor report: categories, invoice month, line discounts, cents, and exclusion of IVU, unclassified lines, drafts and cancellations');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
