const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('mobile.js','utf8');
const invoice={id:'fact',number:'FAC-2',status:'Pagada',total:75};
const wrong={id:'manual',invoiceId:'fact',amount:50,date:'2026-12-08',method:'Móvil',note:'Pago registrado desde Nexus Mobile'};
const real={id:'stripe',invoiceId:'fact',amount:25,date:'2026-12-08',method:'Stripe',stripeChargeId:'ch_A'};
const document=data=>({data:()=>data,exists:()=>Boolean(data),id:data?.id});
async function correct(payments,id,confirmed=true){
 const writes=[],notice=[];
 const ctx=vm.createContext({
  state:{invoices:[{...invoice}],payments:[...payments]},editingInvoiceId:'fact',invoiceSaving:false,
  uid:()=> 'owner',money:String,confirm:()=>confirmed,db:{},
  doc:(...parts)=>parts.at(-1),collection:()=> 'payments',query:(_col,filter)=>filter,where:(key,_eq,value)=>[key,value],
  getDocsFromServer:async ([key,value])=>({docs:payments.filter(p=>p[key]===value).map(document)}),
  runTransaction:async(_db,fn)=>fn({
    get:async ref=>document(ref==='fact'?invoice:payments.find(p=>p.id===ref)),
    delete:id=>writes.push(['delete',id]),update:(id,data)=>writes.push(['update',id,data])
  }),
  arrayUnion:x=>x,serverTimestamp:()=>1,$:()=>({}),setInvoiceStatus(){},renderAll(){},
  showMobileNotice:message=>notice.push(message),firebaseMessage:e=>e.message
 });
 vm.runInContext(source.slice(source.indexOf('function isCorrectableMobilePayment('),source.indexOf('async function saveInvoice(')),ctx);
 await ctx.correctMobileInvoicePayment(id,{disabled:false});
 return {writes,notice,state:ctx.state};
}
(async()=>{
 const partial=await correct([wrong,real],wrong.id);
 assert.deepEqual(partial.writes[0],['delete',wrong.id]);
 assert.equal(partial.writes[1][2].status,'Parcial');
 assert.equal(partial.writes[1][2].mobilePaymentCorrections.amount,50);
 assert.equal(partial.state.payments[0].id,real.id);
 assert.equal((await correct([wrong],wrong.id)).state.invoices[0].status,'Pendiente');
 assert.equal((await correct([], '')).state.invoices[0].status,'Pendiente');
 assert.equal((await correct([real],real.id)).writes.length,0);
 assert.equal((await correct([real], '')).writes.length,0);
 assert.equal((await correct([{invoiceNumber:'FAC-2',id:'historical',amount:75}], '')).writes.length,0);
 assert.equal((await correct([wrong],wrong.id,false)).writes.length,0);
 console.log('PASS correcting mobile payment preserves Stripe, recalculates balance, records audit and requires confirmation');
})().catch(error=>{console.error(error);process.exitCode=1;});
