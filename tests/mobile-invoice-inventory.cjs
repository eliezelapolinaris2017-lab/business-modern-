const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

(async () => {
  const source = fs.readFileSync('mobile.js', 'utf8');
  const { consumeStock } = await import('../inventory.js');
  const invoiceMaterials = [
    {id:'brackets', name:'Palometas', unit:'unidad', used:1000, cost:4500, bill:true, price:6000},
    {id:'wire', name:'Cable', unit:'pie', used:500, cost:200, bill:false, price:0}
  ];
  const stock = {
    'inventory/brackets': {name:'Palometas', unit:'unidad', units:3000, value:13500},
    'inventory/wire': {name:'Cable', unit:'pie', units:1000, value:400}
  };
  const committed = new Map();
  const context = vm.createContext({
    invoiceLines:[{qty:1,price:75,discount:0,taxable:true}],
    invoiceMaterials,
    taxRate:()=>0,
    consumeStock,
    db:{},
    doc:collection=>({id:collection+'/new'}),
    colRef:collection=>collection,
    docRef:(collection,id)=>collection+'/'+id,
    serverTimestamp:()=>1,
    async runTransaction(_db, callback){
      const pending = new Map();
      const refKey=ref=>ref.id??ref;
      const result = await callback({
        get:async ref=>({data:()=>stock[ref]}),
        update:(ref,data)=>pending.set(refKey(ref),data),
        set:(ref,data)=>pending.set(refKey(ref),data)
      });
      pending.forEach((data,key)=>committed.set(key,data));
      return result;
    }
  });
  const between = (start,end)=>source.slice(source.indexOf(start),source.indexOf(end));
  vm.runInContext(between('function newLine(', 'function cleanPayload(')+
    between('async function saveMobileInvoiceWithInventory(', 'async function createAutoFollowupFromInvoice('),context);

  const billed = context.billedInventoryLines();
  assert.equal(billed.length,1);
  assert.equal(billed[0].inventoryItemId,'brackets');
  assert.equal(context.invoiceCalc().total,135);

  await context.saveMobileInvoiceWithInventory({items:billed,total:135},invoiceMaterials,{amount:135});
  assert.equal(committed.get('inventory/brackets').units,2000);
  assert.equal(committed.get('inventory/wire').units,500);
  assert.equal(committed.get('invoices/new').materialCost,47);
  assert.equal(committed.get('payments/new').invoiceId,'invoices/new');

  committed.clear();
  stock['inventory/wire'].units=0;
  await assert.rejects(context.saveMobileInvoiceWithInventory({},invoiceMaterials,null),/Existencia insuficiente/);
  assert.equal(committed.size,0);
  stock['inventory/wire'].units=1000;
  stock['inventory/wire'].value=600;
  await assert.rejects(context.saveMobileInvoiceWithInventory({},invoiceMaterials,null),/Cambió el costo/);
  assert.equal(committed.size,0);
  console.log('PASS mobile stock: billed/internal totals, fractional quantities, atomic save and payment, rollback under stale stock and prices');
})().catch(error=>{
  console.error(error);
  process.exitCode=1;
});
