import {reportCsv,reportPdf} from './report-export.mjs?v=1';
import { paymentReferenceLabel, showPaymentReference, readPaymentReference } from './payment-reference.js?v=1';
import { setupMobileStripe } from './mobile-stripe.js?v=4';
import { rewardsState, rewardsAsk, rewardsDashboard, rewardsHistoryText } from './oasis-rewards.js?v=2';
import { inventoryQuantity, inventoryCents, receiveStock, consumeStock } from './inventory.js?v=1';
import {billingRankYears, customerBillingRank} from './client-billing-rank.js?v=1';
import { classifyInvoiceLabor, laborCategories, laborOptions } from './invoice-labor.js?v=5';
import { laborToday, renderInvoiceLabor } from './labor-report.js?v=3';
import { maintenanceRecoveryOffer, followupMaintenanceOffer, maintenanceReminder, clientRecoveryInfo, showRecoveryDialog, showPortalInviteDialog } from './client-outreach.js?v=150-recovery';
import { numericPurchaseNumber, nextPurchaseSequence, purchaseOrderHtml } from './purchase-order.js?v=137';
import { shortDocumentLink } from './document-links.js?v=132';
import { nextInvoiceNumber } from './invoice-number.js?v=132';
import { buildCashLedger, cashLedgerSummary, cashDate, invoicePaymentFilter } from './cash-ledger.js?v=130';
import { createWhatsappTab } from './whatsapp-tab.js?v=125';
import { createViewMemory } from './ui-context.js?v=124';
import { createPortalSyncScheduler } from './portal-sync.js?v=121';
import { buildClientPortalPayload } from './client-portal-data.js?v=118';
import {createEmployeeCommand} from './employee-admin.js?v=2';
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { firebaseConfig } from "./firebase-config.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot, collection, addDoc, updateDoc, deleteDoc, getDocs, getDocsFromServer, serverTimestamp, runTransaction, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);
const whatsappTab=createWhatsappTab();
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]');
  if(!link||!whatsappTab.isWhatsappUrl(link.href))return;
  event.preventDefault();whatsappTab.open(link.href);
});
const money = n => Number(n || 0).toLocaleString('en-US', { style:'currency', currency:'USD' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const today = () => new Date().toISOString().slice(0,10);
const daysAgo = n => new Date(Date.now() - n*86400000).toISOString().slice(0,10);
const plusDays = n => new Date(Date.now() + n*86400000).toISOString().slice(0,10);
const links = () => window.NEXUS_PAYMENT_LINKS || {};
const ownerEmail = () => window.NEXUS_OWNER_EMAIL || 'nexustoolspr@gmail.com';
const uid = () => auth.currentUser?.uid;



const I18N_EN = {
  'Gestiona tu negocio de forma simple y eficiente':'Manage your business with clarity and speed',
  'Entrar':'Sign in','Crear cuenta':'Create account','Nombre del negocio':'Business name','Contraseña':'Password','Email':'Email','Procesando...':'Processing...','Salir':'Sign out','Conectando...':'Connecting...','Sincronizado':'Synced','Firebase bloqueado':'Firebase blocked','Buscar...':'Search...','Plan':'Plan','Mejorar':'Upgrade','Centro de Control':'Control Center','Home':'Home','Bienvenido a Nexus':'Welcome to Nexus','Configura tu operación inicial.':'Set up your initial operation.','Configurar':'Configure','Comenzar':'Start','Negocio':'Business','Logo':'Logo','Primer cliente':'First customer','Primera factura':'First invoice','Completo':'Complete','Pendiente':'Pending','Resumen operativo':'Operational summary','Dashboard':'Dashboard','Alertas':'Alerts','Acciones rápidas':'Quick actions','Agenda empresarial':'Business agenda','Búsqueda global':'Global search','Experiencia del plan':'Plan experience','Actividad reciente':'Recent activity',
  'Clientes':'Customers','clientes':'customers','Cliente':'Customer','Servicios':'Services','Servicio':'Service','Equipo':'Team','Nómina':'Payroll','Nómina / Pagos equipo':'Payroll / Team payments','Activos':'Assets','Suplidores':'Vendors','Pagos suplidores':'Vendor payments','Pagos a suplidores':'Vendor payments','Compras':'Purchases','Facturación':'Invoicing','Cobros':'Payments','Flujo de caja':'Cash Flow','Reportes':'Reports','Planes':'Plans','Configuración':'Settings','Guardar':'Save','Guardado.':'Saved.',
  'Industria':'Industry','Idioma':'Language','Español':'Spanish','Inglés':'English','Plan activo':'Active plan','Estado':'Status','Servicios de esta industria':'Services for this industry','Un servicio por línea':'One service per line','Nombre comercial':'Business name','Eslogan':'Tagline','Teléfono':'Phone','WhatsApp':'WhatsApp','Website':'Website','Dirección':'Address','Registro comerciante':'Merchant registry','Representante':'Representative','IVU %':'Tax %','Tarifa por milla':'Rate per mile','Cargo base ruta':'Route base charge','Color primario':'Primary color','Color secundario':'Secondary color','Logo Dashboard':'Dashboard logo','Logo PDF':'PDF logo','Favicon':'Favicon','Firma digital':'Digital signature','Actual: cargado':'Current: uploaded','Actual: sin logo':'Current: no logo','Actual: sin favicon':'Current: no favicon','Actual: cargada':'Current: uploaded','Actual: sin firma':'Current: no signature','Demo':'Demo','Cargar demo':'Load demo','Borrar demo':'Delete demo',
  'Hoy':'Today','Semana':'Week','Mes':'Month','Año':'Year','Fecha':'Date','Vence':'Due','Monto':'Amount','Balance':'Balance','Total':'Total','Subtotal':'Subtotal','Pagado':'Paid','Pendiente':'Pending','Parcial':'Partial','Pagada':'Paid','Vencida':'Overdue','Cancelada':'Canceled','Cancelada':'Canceled','Acción':'Action','Método':'Method','Nota':'Note','Notas':'Notes','Condiciones':'Terms','Descripción':'Description','Cant.':'Qty','Precio Unit.':'Unit Price','No. de Factura:':'Invoice No.:','FACTURA':'INVOICE','ESTADO':'STATUS','CLIENTE':'CUSTOMER','Teléfono:':'Phone:','Dirección:':'Address:','NOTAS':'NOTES','CONDICIONES':'TERMS','PAGADO':'PAID','BALANCE':'BALANCE','SUBTOTAL':'SUBTOTAL','TOTAL':'TOTAL','¡Gracias por su preferencia!':'Thank you for your business!','Gracias por su preferencia':'Thank you for your business','Pago según acuerdo.':'Payment according to agreement.','Pago a través del método acordado.':'Payment through the agreed method.',
  'Facturar próximo servicio sin factura':'Invoice next unbilled service','Preview Ejecutivo':'Executive Preview','Financiero':'Financial','Cuentas por cobrar':'Accounts receivable','Preview Facturas':'Invoice Preview','Preview Servicios':'Service Preview','Preview Cobros':'Payment Preview','Preview Nómina':'Payroll Preview','Preview Suplidores':'Vendor Preview','Compras / CxP':'Purchases / A/P','Operacional':'Operational','Activos por Cliente':'Assets by Customer','Activos por Estado':'Assets by Status','Imprimir':'Print','Descargar PDF':'Download PDF',
  'Límite alcanzado en plan':'Plan limit reached','Mejora tu plan.':'Upgrade your plan.','Límite de servicios alcanzado.':'Service limit reached.','Límite de facturas alcanzado.':'Invoice limit reached.','¿Cancelar esta factura?':'Cancel this invoice?','¿Borrar registro?':'Delete record?','Editar nombre/título/concepto principal:':'Edit main name/title/concept:','Selecciona suplidor.':'Select vendor.','Selecciona empleado/equipo.':'Select employee/team.','Selecciona factura.':'Select invoice.','No se puede cobrar una factura cancelada.':'Cannot collect a canceled invoice.','Monto inválido.':'Invalid amount.','El cobro excede el balance. ¿Registrar de todos modos?':'Payment exceeds balance. Register anyway?','No hay servicios pendientes de facturar.':'There are no unbilled services.','Reportes es premium.':'Reports are premium.',
  'Plan actual':'Current plan','Solicitud pendiente':'Pending request','Solicitud en revisión':'Request under review','Solicitar / pagar':'Request / pay','Solicitar revisión':'Request review','PLAN MÁXIMO':'MAX PLAN','PLAN EMPRESARIAL':'ENTERPRISE PLAN','Pendiente de activación':'Pending activation','Activación':'Activation','Ilimitado':'Unlimited','Soporte corporativo':'Corporate support','Dominio personalizado':'Custom domain','Roles futuros':'Future roles','White-label completo':'Full white-label','Nómina avanzada':'Advanced payroll','Control de suplidores':'Vendor control','Firma digital':'Digital signature','Reportes ejecutivos':'Executive reports','Nómina básica':'Basic payroll','Logo en facturas':'Logo on invoices','Reportes PDF':'PDF reports','Sin nómina':'No payroll','Sin suplidores':'No vendors','Sin reportes avanzados':'No advanced reports',
  'Servicios Hoy':'Today’s Services','Cobros Pendientes':'Pending Payments','Facturas Vencidas':'Overdue Invoices','Compras Pendientes':'Pending Purchases','Nómina Pendiente':'Pending Payroll','Clientes Nuevos':'New Customers','Resumen operativo, financiero y alertas':'Operational, financial and alert summary',
  'Servicio HVAC':'HVAC Service','Servicios HVAC':'HVAC Services','Técnicos':'Technicians','Nómina técnicos':'Technician payroll','Suplidores HVAC':'HVAC Vendors','Diagnósticos, mantenimientos, garantías, facturas, nómina, suplidores y cobros.':'Diagnostics, maintenance, warranties, invoices, payroll, vendors and payments.','Tipo de servicio':'Service type','Equipo / Marca':'Equipment / Brand','BTU / Modelo':'BTU / Model','Diagnóstico':'Diagnosis','Garantía':'Warranty','Marca':'Brand','Modelo':'Model','Serial':'Serial','Ubicación':'Location','Categoría':'Category','Marca principal':'Main brand','Términos':'Terms',
  'Salón / Barbería':'Salon / Barbershop','Cita':'Appointment','Agenda y Citas':'Schedule & Appointments','Estilistas':'Stylists','Pagos estilistas':'Stylist payments','Suplidores belleza':'Beauty Vendors','Agenda, servicios de belleza, productos, comisiones, cobros y reportes.':'Schedule, beauty services, products, commissions, payments and reports.','Profesional':'Professional','Hora':'Time','Duración':'Duration','Notas de estilo':'Style notes','Área':'Area','Silla / Estación':'Chair / Station','Producto principal':'Main product',
  'Transporte':'Transport','Servicios de Transporte':'Transport Services','Choferes':'Drivers','Pagos a choferes':'Driver payments','Suplidores / Talleres':'Vendors / Shops','Rutas, millas, facturación, cobros, comisiones, retenciones, flota y suplidores.':'Routes, miles, invoicing, payments, commissions, deductions, fleet and vendors.','Tipo de carga':'Cargo type','Evidencia / referencia':'Proof / reference','Unidad':'Unit','Tablilla':'Plate','Marbete':'Registration sticker','Seguro':'Insurance','Servicio principal':'Main service',
  'Trabajo':'Job','Trabajos':'Jobs','Personal':'Staff','Pagos personal':'Staff payments','Suplidores materiales':'Material vendors','Trabajos livianos, materiales, evidencias, cobros, nómina y suplidores.':'Light jobs, materials, proof, payments, payroll and vendors.','Materiales':'Materials','Prioridad':'Priority','Observaciones':'Observations','Herramienta':'Tool','Costo':'Cost','Asignado a':'Assigned to','Material principal':'Main material',
  'Limpieza':'Cleaning','Servicios de Limpieza':'Cleaning Services','Nómina personal':'Staff payroll','Suplidores productos':'Product vendors','Limpiezas residenciales/comerciales, productos, nómina, suplidores, cobros y reportes.':'Residential/commercial cleaning, products, payroll, vendors, payments and reports.','Tipo de limpieza':'Cleaning type','Frecuencia':'Frequency','Productos':'Products','Producto / Equipo':'Product / Equipment','Cantidad':'Quantity',
  'Construcción':'Construction','Proyecto':'Project','Proyectos':'Projects','Pagos de obra':'Jobsite payments','Suplidores construcción':'Construction vendors','Proyectos, etapas, materiales, pagos de obra, suplidores, evidencias y reportes.':'Projects, stages, materials, jobsite payments, vendors, proof and reports.','Tipo de proyecto':'Project type','Etapa':'Stage','Notas técnicas':'Technical notes','Material / Equipo':'Material / Equipment','Proveedor':'Vendor',
  'Nombre':'Name','Ciudad':'City','Contacto':'Contact','Cargo':'Role','Salario':'Salary','Activo':'Active','Inactivo':'Inactive','Normal':'Normal','Alta':'High','Baja':'Low','Nuevo':'New','Buscar':'Search','Duplicar':'Duplicate','Eliminar':'Delete','PDF':'PDF'
};
function lang(){return (profile().language||'es').toLowerCase()==='en'?'en':'es';}
function T(s){s=String(s ?? '');return lang()==='en'?(I18N_EN[s]||s):s;}
function tSub(s){s=String(s ?? '');if(lang()!=='en')return s;let out=s;Object.entries(I18N_EN).sort((a,b)=>b[0].length-a[0].length).forEach(([a,b])=>{out=out.split(a).join(b);});return out;}
function applyLanguage(){
  const en=lang()==='en'; document.documentElement.lang=en?'en':'es';
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>{const p=n.parentElement;if(!p||['SCRIPT','STYLE','TEXTAREA'].includes(p.tagName))return NodeFilter.FILTER_REJECT;return n.nodeValue.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
  const nodes=[]; while(walk.nextNode())nodes.push(walk.currentNode);
  nodes.forEach(n=>{const raw=n.nodeValue,trim=raw.trim();const translated=T(trim);if(translated!==trim)n.nodeValue=raw.replace(trim,translated);});
  document.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(el=>{if(el.placeholder)el.placeholder=T(el.placeholder);});
  document.querySelectorAll('option').forEach(el=>{const trim=el.textContent.trim();const translated=T(trim);if(translated!==trim)el.textContent=translated;});
}
function setHtml(el,html){ if(!el)return; el.innerHTML = lang()==='en' ? tSub(html) : html; }

const COLS = ['clients','services','quotes','followups','contracts','team','assets','suppliers','supplierPayments','payroll','payrollRetentions','purchases','invoices','payments','cashflow','planRequests'];

const INDUSTRIES = {
  grooming:{name:'Grooming de mascotas',logo:'🐾',color:'#14b8a6',client:'Dueño / Cliente',clients:'Clientes / Dueños',service:'Grooming',services:'Citas de Grooming',team:'Groomers',payroll:'Pagos groomers',assets:'Mascotas',suppliers:'Suplidores grooming',supplierPayments:'Pagos a suplidores',hero:'Mascotas, dueños, citas, historial de grooming, seguimiento y facturación.',nav:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],serviceFields:['Estilo de corte solicitado','Condición del pelaje / piel','Productos utilizados','Comportamiento / precauciones','Observaciones del servicio'],assetFields:['Raza','Tamaño','Peso','Fecha de nacimiento'],supplierFields:['Categoría','Producto principal','Términos','Notas']},
  hvac:{name:'HVAC',logo:'HV',color:'#0ea5e9',client:'Cliente',clients:'Clientes',service:'Servicio HVAC',services:'Servicios HVAC',team:'Técnicos',payroll:'Nómina técnicos',assets:'Activos',suppliers:'Suplidores HVAC',supplierPayments:'Pagos a suplidores',hero:'Diagnósticos, mantenimientos, garantías, facturas, nómina, suplidores y cobros.',nav:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],serviceFields:['Tipo de servicio','Equipo / Marca','BTU / Modelo','Diagnóstico','Garantía'],assetFields:['Marca','Modelo','BTU','Serial','Ubicación'],supplierFields:['Categoría','Marca principal','Términos','Notas']},
  salon:{name:'Salón / Barbería',logo:'SB',color:'#a855f7',client:'Cliente',clients:'Clientes',service:'Cita',services:'Agenda y Citas',team:'Estilistas',payroll:'Pagos estilistas',assets:'Activos',suppliers:'Suplidores belleza',supplierPayments:'Pagos a suplidores',hero:'Agenda, servicios de belleza, productos, comisiones, cobros y reportes.',nav:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],serviceFields:['Servicio','Profesional','Hora','Duración','Notas de estilo'],assetFields:['Área','Silla / Estación','Estado','Notas'],supplierFields:['Categoría','Producto principal','Términos','Notas']},
  transport:{name:'Transporte',logo:'TR',color:'#2563eb',client:'Cliente',clients:'Clientes',service:'Servicio',services:'Servicios de Transporte',team:'Choferes',payroll:'Pagos a choferes',assets:'Activos',suppliers:'Suplidores / Talleres',supplierPayments:'Pagos a suplidores',hero:'Rutas, millas, facturación, cobros, comisiones, retenciones, flota y suplidores.',nav:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],serviceFields:['Tipo de carga','Evidencia / referencia'],assetFields:['Unidad','Tablilla','VIN','Marbete','Seguro'],supplierFields:['Categoría','Servicio principal','Términos','Notas']},
  handyman:{name:'Handyman',logo:'HM',color:'#f97316',client:'Cliente',clients:'Clientes',service:'Trabajo',services:'Trabajos',team:'Personal',payroll:'Pagos personal',assets:'Activos',suppliers:'Suplidores materiales',supplierPayments:'Pagos a suplidores',hero:'Trabajos livianos, materiales, evidencias, cobros, nómina y suplidores.',nav:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],serviceFields:['Categoría','Área','Materiales','Prioridad','Observaciones'],assetFields:['Herramienta','Estado','Costo','Asignado a'],supplierFields:['Categoría','Material principal','Términos','Notas']},
  cleaning:{name:'Limpieza',logo:'CL',color:'#14b8a6',client:'Cliente',clients:'Clientes',service:'Limpieza',services:'Servicios de Limpieza',team:'Personal',payroll:'Nómina personal',assets:'Activos',suppliers:'Suplidores productos',supplierPayments:'Pagos a suplidores',hero:'Limpiezas residenciales/comerciales, productos, nómina, suplidores, cobros y reportes.',nav:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],serviceFields:['Tipo de limpieza','Área','Frecuencia','Productos','Notas'],assetFields:['Producto / Equipo','Cantidad','Costo','Ubicación'],supplierFields:['Categoría','Producto principal','Términos','Notas']},
  construction:{name:'Construcción',logo:'CO',color:'#64748b',client:'Cliente',clients:'Clientes',service:'Proyecto',services:'Proyectos',team:'Equipo',payroll:'Pagos de obra',assets:'Activos',suppliers:'Suplidores construcción',supplierPayments:'Pagos a suplidores',hero:'Proyectos, etapas, materiales, pagos de obra, suplidores, evidencias y reportes.',nav:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],serviceFields:['Tipo de proyecto','Dirección','Etapa','Materiales','Notas técnicas'],assetFields:['Material / Equipo','Cantidad','Costo','Proveedor'],supplierFields:['Categoría','Material principal','Términos','Notas']}
};

const DEMOS = {
  hvac:{
    business:'Oasis Demo HVAC', color:'#0ea5e9', slogan:'Gestión administrativa para servicios HVAC.',
    clients:[['Condominio Brisas del Mar','787-555-1101','admin@brisasdemo.com','San Juan','Ave. Isla Verde #100'],['Café Miramar','787-555-1102','operaciones@cafemiramar.demo','Miramar','Calle Cerra #55'],['Residencia Santiago','787-555-1103','santiago@demo.com','Trujillo Alto','Urb. Encantada']],
    team:[['Luis Técnico','787-555-2101',18,5,'Técnico'],['Carlos Ayudante','787-555-2102',10,0,'Ayudante'],['Marta Coordinadora','787-555-2103',0,0,'Coordinación']],
    assets:[['Mini Split Sala 24k','Equipo','Lobby principal','Activo',1250,plusDays(330),'AirMax Inverter R32'],['Wallpack Oficina 15k','Equipo','Oficina administrativa','En garantía',1450,plusDays(520),'Unidad comercial'],['Condensador 36k','Equipo','Techo área norte','Requiere revisión',2200,plusDays(90),'Carrier 36k']],
    suppliers:[['AirMax Puerto Rico','787-555-3101','ventas@airmax.demo',850],['Refrigeración PR Supply','787-555-3102','orders@rpr.demo',420]],
    services:[['Mantenimiento profundo',275,'Lavado de evaporador y condensador',[{description:'Mantenimiento profundo 24k',qty:1,price:175},{description:'Filtro y desinfección',qty:1,price:100}]],['Diagnóstico HVAC',95,'Verificación de presiones y amperaje',[{description:'Diagnóstico técnico',qty:1,price:95}]],['Instalación mini split',750,'Instalación equipo inverter',[{description:'Mano de obra instalación',qty:1,price:600},{description:'Materiales básicos',qty:1,price:150}]]]
  },
  salon:{
    business:'Cynthia Demo Salón', color:'#a855f7', slogan:'Agenda, cobros y administración para salón.',
    clients:[['María López','787-555-1201','maria@demo.com','Carolina','Urb. Villa Fontana'],['Jessica Rivera','787-555-1202','jessica@demo.com','San Juan','Calle Loíza #88'],['Ana Morales','787-555-1203','ana@demo.com','Bayamón','Santa Rosa Mall']],
    team:[['Cynthia González','787-555-2201',45,0,'Estilista'],['Natalia Colorista','787-555-2202',35,0,'Colorista'],['Andrea Nails','787-555-2203',30,0,'Técnica uñas']],
    assets:[['Silla principal #1','Mobiliario','Estación frontal','Activo',900,plusDays(700),'Silla hidráulica'],['Lavacabezas negro','Mobiliario','Área shampoo','Activo',650,plusDays(420),'Unidad principal'],['Secadora profesional','Equipo','Área styling','En garantía',480,plusDays(280),'Secadora pedestal']],
    suppliers:[['Beauty Supply PR','787-555-3201','ventas@beauty.demo',300],['Color Pro Distributor','787-555-3202','color@demo.com',180]],
    services:[['Color y blower',125,'Servicio de color completo',[{description:'Color raíz',qty:1,price:75},{description:'Blower',qty:1,price:50}]],['Uñas gel',55,'Manicura gel',[{description:'Manicura gel',qty:1,price:55}]],['Tratamiento hidratante',85,'Tratamiento y secado',[{description:'Tratamiento',qty:1,price:60},{description:'Secado',qty:1,price:25}]]]
  },
  transport:{
    business:'Nexus Demo Transport', color:'#2563eb', slogan:'Rutas, cobros y control administrativo de transporte.',
    clients:[['Distribuidora Norte','787-555-1301','logistica@norte.demo','Arecibo','PR-2 Km 70'],['Farmacia Central','787-555-1302','compras@farmacia.demo','Caguas','Ave. Gautier Benítez'],['Almacén Metro','787-555-1303','metro@demo.com','Guaynabo','Zona Industrial']],
    team:[['Pedro Chofer','787-555-2301',22,0,'Chofer'],['Ángel Ruta','787-555-2302',20,0,'Chofer'],['Sofía Despacho','787-555-2303',0,0,'Despacho']],
    assets:[['Van Ford Transit','Vehículo','Base Bayamón','Activo',28500,plusDays(250),'Unidad TR-01'],['Camión pequeño','Vehículo','Base Caguas','Activo',42000,plusDays(180),'Unidad TR-02'],['Hand Truck','Herramienta','Van TR-01','Activo',220,plusDays(800),'Equipo carga']],
    suppliers:[['Taller Rápido PR','787-555-3301','servicio@taller.demo',650],['Gasolina Fleet','787-555-3302','fleet@fuel.demo',1200]],
    services:[['Ruta local',180,'Entrega zona metro',[{description:'Ruta local metro',qty:1,price:180}]],['Carga liviana',240,'Recogido y entrega',[{description:'Servicio carga liviana',qty:1,price:240}]],['Ruta larga',475,'San Juan a Mayagüez',[{description:'Ruta larga',qty:1,price:425},{description:'Peaje y manejo',qty:1,price:50}]]]
  },
  handyman:{
    business:'Axis Demo Property Solutions', color:'#f97316', slogan:'Trabajos livianos, materiales, cobros y equipo.',
    clients:[['Residencia Colón','787-555-1401','colon@demo.com','Guaynabo','Urb. Garden Hills'],['Oficina Legal Ríos','787-555-1402','admin@rioslegal.demo','Hato Rey','Milla de Oro'],['Apartamento Vega','787-555-1403','vega@demo.com','Carolina','Torres del Parque']],
    team:[['José Handyman','787-555-2401',25,0,'Técnico general'],['Raúl Auxiliar','787-555-2402',15,0,'Auxiliar'],['Lina Admin','787-555-2403',0,0,'Administración']],
    assets:[['Taladro inalámbrico','Herramienta','Vehículo HM-01','Activo',180,plusDays(400),'Milwaukee'],['Escalera 8 pies','Herramienta','Almacén','Activo',120,plusDays(900),'Fibra'],['Kit plomería básica','Herramienta','Vehículo HM-01','Activo',250,plusDays(350),'Servicio campo']],
    suppliers:[['Ferretería Central','787-555-3401','ventas@ferreteria.demo',275],['Pinturas Pro','787-555-3402','ordenes@pinturas.demo',150]],
    services:[['Plomería liviana',165,'Cambio de mezcladora',[{description:'Cambio mezcladora',qty:1,price:115},{description:'Materiales',qty:1,price:50}]],['Electricidad liviana',95,'Cambio receptáculos',[{description:'Cambio receptáculos',qty:3,price:25},{description:'Visita',qty:1,price:20}]],['Pintura',350,'Retoque oficina',[{description:'Mano de obra pintura',qty:1,price:275},{description:'Materiales',qty:1,price:75}]]]
  },
  cleaning:{
    business:'Clean Pro Demo Services', color:'#14b8a6', slogan:'Limpieza residencial y comercial con control financiero.',
    clients:[['Airbnb Ocean View','787-555-1501','host@ocean.demo','Luquillo','Condominio Playa Azul'],['Clínica Dental Sol','787-555-1502','admin@dental.demo','Bayamón','Ave. Main #10'],['Oficina Caribe','787-555-1503','office@caribe.demo','San Juan','Centro Internacional']],
    team:[['Rosa Supervisora','787-555-2501',18,0,'Supervisora'],['Marcos Limpieza','787-555-2502',14,0,'Personal'],['Diana Limpieza','787-555-2503',14,0,'Personal']],
    assets:[['Aspiradora comercial','Equipo','Almacén','Activo',450,plusDays(300),'Uso diario'],['Máquina vapor','Equipo','Van CL-01','Activo',750,plusDays(500),'Desinfección'],['Carrito productos','Equipo','Clínica Dental','Activo',180,plusDays(200),'Asignado cliente']],
    suppliers:[['Janitorial Supply PR','787-555-3501','ventas@janitorial.demo',390],['Eco Clean Products','787-555-3502','eco@clean.demo',210]],
    services:[['Limpieza profunda',325,'Limpieza inicial comercial',[{description:'Limpieza profunda',qty:1,price:275},{description:'Productos especiales',qty:1,price:50}]],['Mantenimiento recurrente',180,'Servicio semanal',[{description:'Limpieza semanal',qty:1,price:180}]],['Post-construcción',520,'Limpieza final obra',[{description:'Post-construcción',qty:1,price:520}]]]
  },
  construction:{
    business:'Build Demo Contractors', color:'#64748b', slogan:'Proyectos, suplidores, nómina y reportes de obra.',
    clients:[['Proyecto Terra Lugo','787-555-1601','terra@demo.com','Trujillo Alto','Solar 12'],['Local Comercial Plaza','787-555-1602','plaza@demo.com','Caguas','Plaza Central'],['Residencia Rivera','787-555-1603','rivera@demo.com','Dorado','Urb. Dorado Beach']],
    team:[['Miguel Maestro','787-555-2601',30,0,'Maestro obra'],['Ernesto Ayudante','787-555-2602',18,0,'Ayudante'],['Nadia Proyecto','787-555-2603',0,0,'Administración']],
    assets:[['Mezcladora cemento','Equipo','Obra Terra Lugo','Activo',900,plusDays(600),'Equipo obra'],['Andamio modular','Equipo','Almacén','Activo',1500,plusDays(400),'6 secciones'],['Generador obra','Equipo','Obra Plaza','En garantía',2200,plusDays(700),'Generador 6500W']],
    suppliers:[['Materiales del Este','787-555-3601','ventas@materiales.demo',1850],['Hormigón Express','787-555-3602','ordenes@hormigon.demo',2400]],
    services:[['Supervisión de obra',950,'Semana de supervisión',[{description:'Supervisión semanal',qty:1,price:950}]],['Electricidad',1250,'Instalación circuito comercial',[{description:'Mano de obra electricidad',qty:1,price:900},{description:'Materiales',qty:1,price:350}]],['Terminaciones',2100,'Fase de terminaciones',[{description:'Mano de obra terminaciones',qty:1,price:1600},{description:'Materiales',qty:1,price:500}]]]
  }
};

const PLANS = {
  free:{name:'Free',price:'$0',badge:'Básico',limits:{clients:5,services:10,quotes:10,followups:25,team:1,assets:0,suppliers:0,supplierPayments:0,payroll:0,purchases:0,invoices:3,payments:3,cashflow:5},modules:['dashboard','clients','directory','contracts','services','quotes','followups','billing','plans','settings'],features:['5 clientes','10 servicios','3 facturas','Sin nómina','Sin suplidores','Sin reportes avanzados']},
  pro:{name:'Pro',price:'$19.99/mes',badge:'Profesional',limits:{clients:500,services:1000,quotes:1000,followups:1000,team:10,assets:100,suppliers:25,supplierPayments:100,payroll:100,purchases:100,invoices:500,payments:500,cashflow:1000},modules:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],features:['Nómina básica','Suplidores','Logo en facturas','Reportes PDF','500 clientes']},
  business:{name:'Business',price:'$39.99/mes',badge:'Premium',limits:{clients:5000,services:10000,quotes:10000,followups:10000,team:50,assets:1000,suppliers:500,supplierPayments:2000,payroll:2000,purchases:2000,invoices:5000,payments:5000,cashflow:10000},modules:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],features:['White-label completo','Nómina avanzada','Control de suplidores','Firma digital','Reportes ejecutivos']},
  enterprise:{name:'Enterprise',price:'Custom',badge:'Corporativo',limits:{clients:Infinity,services:Infinity,quotes:Infinity,followups:Infinity,team:Infinity,assets:Infinity,suppliers:Infinity,supplierPayments:Infinity,payroll:Infinity,purchases:Infinity,invoices:Infinity,payments:Infinity,cashflow:Infinity},modules:['dashboard','clients','directory','contracts','services','quotes','followups','team','payroll','assets','suppliers','supplierPayments','purchases','billing','payments','cashflow','reports','plans','settings'],features:['Ilimitado','Dominio personalizado','Roles futuros','Soporte corporativo']}
};

const TITLES = {dashboard:'Home',clients:'Clientes',directory:'Directorio',contracts:'Contratos de servicios',services:'Servicios',quotes:'Cotizaciones Pro',followups:'Seguimiento',team:'Equipo',payroll:'Nómina',assets:'Activos',suppliers:'Suplidores',supplierPayments:'Pagos suplidores',purchases:'Compras',inventory:'Inventario',billing:'Facturación',labor:'Ganancias de labor',payments:'Cobros',cashflow:'Flujo de caja',reports:'Reportes',plans:'Planes',settings:'Configuración'};
let mode = 'login', unsub = [];
let state = {profile:null,clients:[],services:[],quotes:[],followups:[],contracts:[],team:[],assets:[],suppliers:[],supplierPayments:[],payroll:[],payrollRetentions:[],purchases:[],invoices:[],payments:[],cashflow:[],planRequests:[],previewHtml:'',activeView:'dashboard',editingServiceId:null,editingQuoteId:null,editingContractId:null,billingFilter:'all',billingSearch:'',directorySearch:'',directoryFavoritesOnly:false};
const employeeCommand=createEmployeeCommand({db,uid,state,profile,clientBy,assetBy,serviceTitle,workOrderNumber,esc,dialog:serviceDialog});

function defaultProfile(){return {businessName:'Mi Negocio',industry:'hvac',language:'es',plan:'free',planStatus:'active',planChangeMode:'manual',pendingPlan:'',pendingPlanStatus:'none',phone:'',whatsapp:'',email:auth.currentUser?.email||'',address:'',web:'',tax:'11.5',merchant:'',representative:'',slogan:'',logoDashboard:'',logoPdf:'',favicon:'',signature:'',primaryColor:'#2563eb',secondaryColor:'#0f172a',customServices:{},transportRatePerMile:'2.50',transportBaseCharge:'0',dailyGoal:'1000',onboardingComplete:false,onboardingSkipped:false,createdAt:new Date().toISOString()};}
function profile(){return state.profile || defaultProfile();}
function industry(){return INDUSTRIES[profile().industry] || INDUSTRIES.hvac;}
function normalizePlanId(value){
  const v = String(value || 'free').toLowerCase().trim();
  const map = { gratis:'free', basico:'free', básico:'free', basic:'free', premium:'business', negocio:'business', business:'business', max:'enterprise', maximo:'enterprise', máximo:'enterprise', enterprise:'enterprise', corporativo:'enterprise', corporate:'enterprise', ilimitado:'enterprise' };
  return PLANS[v] ? v : (map[v] || 'free');
}
function currentPlanId(){ return normalizePlanId(profile().plan); }
function plan(){return PLANS[currentPlanId()] || PLANS.free;}
function isTopPlan(){return currentPlanId()==='enterprise';}
function canUpgradePlan(){return !isTopPlan();}
function colPath(c){return collection(db,'users',uid(),c);}
function docPath(c,id){return doc(db,'users',uid(),c,id);}
function profRef(){return doc(db,'users',uid());}
function limit(c){if(isGrooming()&&c==='assets'&&currentPlanId()==='free')return 10;return plan().limits[c] ?? Infinity;}
function unlimited(v){return v === Infinity;}
function lockedModule(v){if(isGrooming()&&v==='assets')return false;return !plan().modules.includes(v==='labor'?'billing':v==='inventory'?'purchases':v);}
function canCreate(c){const l=limit(c); return unlimited(l) || (state[c]||[]).length < l;}
function sum(a,k){return (a||[]).reduce((t,x)=>t+Number(x[k]||0),0);}
function teamBy(id){return state.team.find(x=>x.id===id)||{};}
function supplierBy(id){return state.suppliers.find(x=>x.id===id)||{};}
function clientBy(id){return state.clients.find(x=>x.id===id)||{};}
function assetBy(id){return state.assets.find(x=>x.id===id)||{};}
function assetName(a){return a?.name || (a?.fields?.[0]) || 'Activo';}
function assetCategory(a){return a?.category || (a?.fields?.[1]) || 'General';}
function assetLocation(a){return a?.location || (a?.fields?.[4]) || ''; }
function assetStatus(a){return a?.status || (a?.fields?.[2]) || 'Activo';}
function assetLabel(a){const client=a?.clientName?` · ${a.clientName}`:'';return `${assetName(a)}${client}`;}
function clientTagOptions(){return ['VIP','Corporativo','Residencial','Comercial','Moroso','Garantía','Contrato','Prospecto','Recurrente','Prioridad','Inactivo','Otro'];}
function clientTagsArray(v){return String(v||'').split(',').map(x=>x.trim()).filter(Boolean);}
function clientTagsSelectHtml(id,val=''){
  const selected=clientTagsArray(val);
  return `<div><label>Etiquetas</label><select id="${id}" class="tag-scroll-select" multiple size="5">${clientTagOptions().map(x=>`<option value="${esc(x)}" ${selected.includes(x)?'selected':''}>${esc(x)}</option>`).join('')}</select><small class="muted">Selecciona una o varias etiquetas.</small></div>`;
}
function readClientTags(id){const el=$(id); return el ? [...el.selectedOptions].map(o=>o.value).join(', ') : '';}
function cleanSSN(value){return String(value||'').replace(/\D/g,'').slice(0,9);}
function formatSSNInput(value){const d=cleanSSN(value); if(!d)return ''; if(d.length<=3)return d; if(d.length<=5)return `${d.slice(0,3)}-${d.slice(3)}`; return `${d.slice(0,3)}-${d.slice(3,5)}-${d.slice(5)}`;}
function maskSSN(value){const d=cleanSSN(value); return d.length>=4 ? `***-**-${d.slice(-4)}` : '***-**-****';}
function vehicleAssetOptions(){return state.assets.filter(a=>String(assetCategory(a)).toLowerCase().includes('veh') || String(assetName(a)).toLowerCase().includes('veh'))}

function invoiceClientName(inv){
  return String(inv.clientName||'').trim() || clientBy(inv.clientId).name || '';
}
let reportPaymentSources=null;
function invoicePaid(inv){const id=typeof inv==='string'?inv:inv?.id;return (reportPaymentSources||state.payments).filter(p=>p.invoiceId===id).reduce((t,p)=>t+Number(p.amount||0),0);}
function invoicePaymentMethods(inv){const id=typeof inv==='string'?inv:inv?.id;return [...new Set(state.payments.filter(p=>p.invoiceId===id).map(p=>String(p.method||'').trim()).filter(Boolean))];}
function invoicePaymentTerms(inv,fallback='Pago según acuerdo.'){const methods=invoicePaymentMethods(inv);if(!methods.length)return fallback;return `${methods.length>1?'Métodos de pago':'Método de pago'}: ${methods.join(', ')}.`;}
function invoiceBalance(inv){return Math.max(0,Number(inv.total||0)-invoicePaid(inv));}
function dateValue(d){return d ? new Date(String(d)+'T00:00:00').getTime() : 0;}
function invoiceStatus(inv){
  if(inv.voidedAt||String(inv.status||'').toLowerCase()==='cancelada') return 'Cancelada';
  const bal=invoiceBalance(inv), paid=invoicePaid(inv), due=dateValue(inv.dueDate);
  if(bal<=0) return 'Pagada';
  if(due && due < dateValue(today())) return 'Vencida';
  if(paid>0) return 'Parcial';
  return 'Pendiente';
}
function statusChip(st){const cls=String(st||'').toLowerCase().replace(/\s+/g,'-');return `<span class="status-chip status-${cls}">${esc(st)}</span>`;}
function recordedPayments(){return state.payments.filter(invoicePaymentFilter(reportInvoiceSources||state.invoices));}
function financialSummary(){
  const startMonth=today().slice(0,7);
  const paid=sum(recordedPayments(),'amount');
  const invoiced=sum(state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada'),'total');
  const receivable=state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada').reduce((a,inv)=>a+invoiceBalance(inv),0);
  const overdue=state.invoices.filter(inv=>invoiceStatus(inv)==='Vencida').reduce((a,inv)=>a+invoiceBalance(inv),0);
  const ledger=buildCashLedger({...state,invoices:reportInvoiceSources||state.invoices}).rows.filter(x=>x.date), now=cashDate(new Date());
  const totals=cashLedgerSummary(ledger,'0000-01-01',now,now);
  const month=cashLedgerSummary(ledger,startMonth+'-01',now,now);
  const expenses=totals.expenses,monthIncome=month.income,monthExpenses=month.expenses;
  return {paid,invoiced,receivable,overdue,expenses,net:totals.current,monthIncome,monthExpenses,monthNet:month.net};
}
function teamCommission(tid){const t=teamBy(tid);return state.services.filter(s=>s.teamId===tid).reduce((a,s)=>a+(serviceAmount(s)*Number(t.rate||0)/100),0);}
function teamRetention(tid){const t=teamBy(tid);return state.services.filter(s=>s.teamId===tid).reduce((a,s)=>a+(serviceAmount(s)*Number(t.retention||0)/100),0);}
function payrollRetention(p){return Number(p.retention ?? p.retenciones ?? 0);}
function payrollOtherDeductions(p){return Number(p.deductions||0);}
function payrollAdvance(p){return Number(p.advance||0);}
function payrollTotalDeductions(p){return payrollRetention(p)+payrollOtherDeductions(p)+payrollAdvance(p);}
function payrollGrossTotal(p){return Number(p.gross||0)+Number(p.bonus||0);}
function payrollNet(p){const stored=Number(p.net); if(!Number.isNaN(stored) && (p.net!==undefined && p.net!=='')) return stored; return Math.max(0,payrollGrossTotal(p)-payrollTotalDeductions(p));}

function retentionAmount(r){return Number(r.amount||0);}
function retentionStatus(r){return r.status || (r.paidAt ? 'Pagada' : 'Pendiente');}
function retentionPendingAmount(){return state.payrollRetentions.filter(r=>retentionStatus(r)!=='Pagada' && retentionStatus(r)!=='Aplicada').reduce((a,r)=>a+retentionAmount(r),0);}
function retentionPaidAmount(){return state.payrollRetentions.filter(r=>retentionStatus(r)==='Pagada').reduce((a,r)=>a+retentionAmount(r),0);}
function retentionDestinationOptions(){return ['Departamento de Hacienda','Seguro Social / Medicare','SINOT','Fondo del Seguro del Estado','ASUME','Empleado','Descuento interno','Otro'];}
function retentionTypeOptions(){return ['Hacienda','Seguro Social / Medicare','SINOT','Fondo del Seguro del Estado','ASUME','Adelanto al empleado','Descuento interno','Embargo','Otro'];}
function retentionLabel(r){return `${r.type||'Retención'} · ${r.destination||'Sin destino'}`;}
function payrollPaid(tid){return state.payroll.filter(p=>p.teamId===tid).reduce((a,p)=>a+payrollNet(p),0);}
function teamBalance(tid){return Math.max(0,teamCommission(tid)-teamRetention(tid)-payrollPaid(tid));}
function supplierPaid(sid){return state.supplierPayments.filter(p=>p.supplierId===sid).reduce((a,p)=>a+Number(p.amount||0),0);}
function supplierPurchasesTotal(sid){return state.purchases.filter(p=>p.supplierId===sid).reduce((a,p)=>a+Number(p.total||0),0);}
function paymentAllocations(p){return Array.isArray(p?.allocations)?p.allocations:[];}
const purchaseCents=value=>Math.round(Number(value||0)*100);
function purchasePaid(pid){
  return state.supplierPayments.reduce((total,p)=>{
    const direct=p.purchaseId===pid?purchaseCents(p.amount):0;
    const allocated=paymentAllocations(p).filter(a=>a.purchaseId===pid).reduce((sum,a)=>sum+purchaseCents(a.amount),0);
    return total+direct+allocated;
  },0)/100;
}
function purchaseBalance(p){return Math.max(0,purchaseCents(p.total)-purchaseCents(purchasePaid(p.id)))/100;}
function supplierPurchaseSort(a,b){return String(a.date||a.dueDate||'').localeCompare(String(b.date||b.dueDate||'')) || String(a.createdAt?.seconds||0).localeCompare(String(b.createdAt?.seconds||0));}
function allocationsForGeneralPayment(supplierId,amount,{excludePaymentId=''}={}){
  let remaining=Math.max(0,purchaseCents(amount));
  if(!supplierId||remaining<=0)return [];
  const directPaid={};
  const allocatedPaid={};
  state.supplierPayments.forEach(p=>{
    if(p.id===excludePaymentId)return;
    if(p.purchaseId) directPaid[p.purchaseId]=(directPaid[p.purchaseId]||0)+purchaseCents(p.amount);
    paymentAllocations(p).forEach(a=>{allocatedPaid[a.purchaseId]=(allocatedPaid[a.purchaseId]||0)+purchaseCents(a.amount);});
  });
  const allocations=[];
  [...state.purchases].filter(p=>p.supplierId===supplierId && String(p.status||'')!=='Cancelada').sort(supplierPurchaseSort).forEach(p=>{
    if(remaining<=0)return;
    const already=(directPaid[p.id]||0)+(allocatedPaid[p.id]||0);
    const balance=Math.max(0,purchaseCents(p.total)-already);
    if(balance<=0)return;
    const applied=Math.min(balance,remaining);
    allocations.push({purchaseId:p.id,purchaseNumber:p.number||p.reference||p.concept||'',amount:applied/100});
    allocatedPaid[p.id]=(allocatedPaid[p.id]||0)+applied;
    remaining-=applied;
  });
  return allocations;
}
function syncSupplierPurchaseOptions(){
  const supplierId=$('spSupplier')?.value||'';
  const selectEl=$('spPurchase');if(!selectEl)return;
  const current=selectEl.value;
  const rows=state.purchases.filter(p=>p.supplierId===supplierId && purchaseBalance(p)>0);
  selectEl.innerHTML='<option value="">Pago general · aplicar automáticamente a compras antiguas</option>'+rows.map(p=>`<option value="${esc(p.id)}">${esc(p.number||p.reference||p.concept||'Compra')} · ${esc(p.supplierName||'')} · ${money(purchaseBalance(p))}</option>`).join('');
  if(rows.some(p=>p.id===current))selectEl.value=current;
}

async function reconcileGeneralSupplierPayments(){
  if(!state.supplierPayments.length)return alert('No hay pagos a suplidores para reconciliar.');
  if(!confirm('Nexus aplicará los pagos generales existentes a las compras pendientes más antiguas de cada suplidor. No se crearán pagos nuevos ni movimientos de caja. ¿Continuar?'))return;
  try{
    const directPaid={};
    state.supplierPayments.filter(p=>p.purchaseId).forEach(p=>{directPaid[p.purchaseId]=(directPaid[p.purchaseId]||0)+purchaseCents(p.amount);});
    const remainingByPurchase={};
    state.purchases.forEach(p=>{remainingByPurchase[p.id]=Math.max(0,purchaseCents(p.total)-(directPaid[p.id]||0));});
    const general=[...state.supplierPayments].filter(p=>!p.purchaseId).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    let updated=0,appliedTotal=0;
    for(const pay of general){
      let remaining=Math.max(0,purchaseCents(pay.amount));
      const allocations=[];
      const purchases=[...state.purchases].filter(p=>p.supplierId===pay.supplierId && String(p.status||'')!=='Cancelada').sort(supplierPurchaseSort);
      for(const p of purchases){
        if(remaining<=0)break;
        const bal=Math.max(0,remainingByPurchase[p.id]||0);
        if(bal<=0)continue;
        const applied=Math.min(bal,remaining);
        allocations.push({purchaseId:p.id,purchaseNumber:p.number||p.reference||p.concept||'',amount:applied/100});
        remainingByPurchase[p.id]=bal-applied; remaining-=applied; appliedTotal+=applied;
      }
      const before=JSON.stringify(paymentAllocations(pay));
      const after=JSON.stringify(allocations);
      if(before!==after){await updateDoc(docPath('supplierPayments',pay.id),{allocations,allocationUpdatedAt:new Date().toISOString()});updated++;}
    }
    alert(`Reconciliación completada. ${updated} pago(s) general(es) actualizados. ${money(appliedTotal/100)} aplicado a compras.`);
  }catch(err){console.error(err);alert('No se pudo reconciliar: '+(err?.message||err));}
}
function purchaseStatus(p){if(String(p.status||'')==='Cancelada')return 'Cancelada';const bal=purchaseBalance(p), paid=purchasePaid(p.id);if(bal<=0)return 'Pagada';if(p.dueDate && p.dueDate<today())return 'Vencida';return paid>0?'Parcial':'Pendiente';}
function supplierBalance(sid){const s=supplierBy(sid);return Math.max(0,Number(s.openingBalance||0)+supplierPurchasesTotal(sid)-supplierPaid(sid));}
function operationalSummary(){const payrollDue=state.team.reduce((a,t)=>a+teamBalance(t.id),0);const purchaseDebt=state.purchases.reduce((a,p)=>a+purchaseBalance(p),0);const overduePurchases=state.purchases.filter(p=>purchaseStatus(p)==='Vencida').reduce((a,p)=>a+purchaseBalance(p),0);return {employees:state.team.filter(t=>String(t.status||'Activo')!=='Inactivo').length,payrollDue,purchaseDebt,overduePurchases,purchases:state.purchases.length,suppliers:state.suppliers.length};}

function obligationItems(){
  const items=[];
  state.payrollRetentions
    .filter(r=>retentionStatus(r)!=='Pagada' && retentionStatus(r)!=='Aplicada')
    .forEach(r=>items.push({date:r.dueDate||r.date||today(),type:'Retención',title:`${r.destination||'Destino'} · ${r.type||'Retención'} · ${r.teamName||''}`,amount:retentionAmount(r),view:'payroll',status:retentionStatus(r)}));
  state.purchases
    .filter(p=>purchaseBalance(p)>0 && purchaseStatus(p)!=='Cancelada')
    .forEach(p=>items.push({date:p.dueDate||p.date||today(),type:'Compra',title:`${p.supplierName||'Suplidor'} · ${p.concept||p.number||'Compra'}`,amount:purchaseBalance(p),view:'purchases',status:purchaseStatus(p)}));
  state.team
    .map(t=>({team:t,amount:teamBalance(t.id)}))
    .filter(x=>x.amount>0)
    .forEach(x=>items.push({date:today(),type:'Nómina',title:x.team.name||'Empleado',amount:x.amount,view:'payroll',status:'Pendiente'}));
  state.suppliers
    .map(s=>({supplier:s,amount:supplierBalance(s.id),hasPurchases:state.purchases.some(p=>p.supplierId===s.id)}))
    .filter(x=>x.amount>0 && !x.hasPurchases)
    .forEach(x=>items.push({date:today(),type:'Suplidor',title:x.supplier.name||'Suplidor',amount:x.amount,view:'suppliers',status:'Pendiente'}));
  return items.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')) || String(b.amount-a.amount));
}
function obligationSummary(){
  const items=obligationItems();
  const t=today(), week=plusDays(7), month=plusDays(30);
  const total=items.reduce((a,x)=>a+Number(x.amount||0),0);
  const dueToday=items.filter(x=>String(x.date||'')<=t).reduce((a,x)=>a+Number(x.amount||0),0);
  const dueWeek=items.filter(x=>String(x.date||'')<=week).reduce((a,x)=>a+Number(x.amount||0),0);
  const dueMonth=items.filter(x=>String(x.date||'')<=month).reduce((a,x)=>a+Number(x.amount||0),0);
  const overdue=items.filter(x=>String(x.date||'')<t).reduce((a,x)=>a+Number(x.amount||0),0);
  return {items,total,dueToday,dueWeek,dueMonth,overdue,count:items.length};
}
function financialHubSummary(){
  const f=financialSummary(), o=obligationSummary();
  const receivableToday=state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada' && invoiceBalance(inv)>0 && String(inv.dueDate||'')<=today()).reduce((a,inv)=>a+invoiceBalance(inv),0);
  const projectedIncome=f.receivable;
  const projectedOut=o.total;
  const projectedNet=f.net + projectedIncome - projectedOut;
  return {f,o,receivableToday,projectedIncome,projectedOut,projectedNet};
}
function renderFinancialHub(){
  const hub=$('financialHub');
  if(!hub) return;
  const h=financialHubSummary();
  const next=h.o.items.slice(0,6);
  const dueClass=h.o.overdue>0?'danger':h.o.dueWeek>0?'warn':'ok';
  hub.innerHTML=`
    <div class="financial-hub-head">
      <div><h3>Financial Hub</h3><p>Qué debes cobrar y qué debes pagar.</p></div>
      <span class="health-badge ${dueClass}">${h.o.overdue>0?'🔴 Vencido':h.o.dueWeek>0?'🟡 Próximo':'🟢 Al día'}</span>
    </div>
    <div class="financial-hub-grid">
      <button type="button" class="finance-tile" data-finance-view="billing"><span>Debes cobrar</span><b>${money(h.f.receivable)}</b><small>Hoy / vencido: ${money(h.receivableToday)}</small></button>
      <button type="button" class="finance-tile" data-finance-view="payroll"><span>Debes pagar</span><b>${money(h.o.total)}</b><small>${h.o.count} obligaciones</small></button>
      <button type="button" class="finance-tile" data-finance-view="cashflow"><span>Flujo proyectado</span><b>${money(h.projectedNet)}</b><small>Caja + cobros - pagos</small></button>
      <button type="button" class="finance-tile" data-finance-view="purchases"><span>Esta semana</span><b>${money(h.o.dueWeek)}</b><small>Próximos vencimientos</small></button>
    </div>
    <div class="obligation-box">
      <div class="section-head mini"><h4>Próximas obligaciones</h4><span>${money(h.o.dueMonth)}</span></div>
      <div class="obligation-list">${next.length?next.map(x=>`<button type="button" class="obligation-row" data-obligation-view="${esc(x.view)}"><span><b>${esc(x.date||'—')}</b><small>${esc(x.type)} · ${esc(x.title)}</small></span><strong>${money(x.amount)}</strong></button>`).join(''):'<p class="muted">Sin obligaciones pendientes.</p>'}</div>
    </div>`;
  document.querySelectorAll('[data-finance-view]').forEach(b=>b.onclick=()=>{const v=b.dataset.financeView;if(v==='billing') return openBilling('receivable','');show(v);});
  document.querySelectorAll('[data-obligation-view]').forEach(b=>b.onclick=()=>show(b.dataset.obligationView));
}
function imgOrText(data,text){return data?`<img src="${data}" alt="Logo" class="logo-img">`:esc(text);}

function isTransport(){return (profile().industry||'')==='transport';}
function mapsRouteUrl(origin='',destination=''){
  const o=String(origin||'').trim(), d=String(destination||'').trim();
  if(!o || !d) return '';
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(o)}&destination=${encodeURIComponent(d)}&travelmode=driving`;
}
function routeLink(origin='',destination='',label='Abrir ruta'){
  const url=mapsRouteUrl(origin,destination);
  return url?`<a class="route-link" href="${url}" target="_blank" rel="noopener">${esc(label)}</a>`:'';
}
function transportRouteFromForm(){
  if(!isTransport()) return null;
  const miles=Number($('sRouteMiles')?.value||0);
  const rate=Number($('sRouteRate')?.value||0);
  const base=Number($('sRouteBase')?.value||0);
  return {origin:$('sOrigin')?.value||'',destination:$('sDestination')?.value||'',miles,rate,base,total:base+(miles*rate)};
}
function transportRouteFromService(s){
  if(s?.route) return s.route;
  const f=s?.fields||[];
  return {origin:f[0]||'',destination:f[1]||'',miles:Number(f[2]||0),rate:Number(f[3]||0),base:Number(f[4]||0),total:Number(s?.amount||0)};
}
function updateTransportTotal(){
  if(!isTransport()) return;
  const r=transportRouteFromForm();
  const amount=$('sAmount');
  if(amount && r) amount.value=(r.total||0).toFixed(2);
  const preview=$('routeCalcPreview');
  if(preview && r) preview.textContent=`${Number(r.miles||0).toFixed(2)} mi × ${money(r.rate)} + ${money(r.base)} = ${money(r.total)}`;
  const open=$('openRouteBtn');
  if(open && r){
    const url=mapsRouteUrl(r.origin,r.destination);
    open.disabled=!url;
    open.onclick=()=>{ if(url) window.open(url,'_blank','noopener'); };
  }
}
function transportRouteFormHtml(){
  if(!isTransport()) return '';
  const p=profile();
  return `<div class="wide route-box"><div class="route-grid">${input('Origen','sOrigin','text','','wide')}${input('Destino','sDestination','text','','wide')}${input('Millas Google','sRouteMiles','number','')}${input('Tarifa por milla','sRouteRate','number',p.transportRatePerMile||'2.50')}${input('Cargo base','sRouteBase','number',p.transportBaseCharge||'0')}<div><label>Ruta</label><button id="openRouteBtn" type="button" class="ghost" disabled>Abrir ruta</button></div></div><small id="routeCalcPreview" class="muted"></small></div>`;
}
function isGrooming(){return profile().industry==='grooming';}
function industryTitle(view){return isGrooming()?({assets:'Mascotas',services:'Citas de Grooming',clients:'Clientes / Dueños',team:'Groomers'}[view]||TITLES[view]||view):(TITLES[view]||view);}
function groomingAssetForm(){
  return select('Dueño / Cliente','aClient',state.clients.map(c=>({value:c.id,label:c.name})))+input('Nombre de la mascota','aName')+input('Raza','aBreed')+select('Tamaño','aSize',['Pequeño','Mediano','Grande','Gigante'].map(x=>({value:x,label:x})))+input('Peso (lb)','aWeight','number')+input('Fecha de nacimiento','aBirthDate','date')+select('Sexo','aSex',['No especificado','Macho','Hembra'].map(x=>({value:x,label:x})))+input('Color / señas particulares','aPetColor')+input('Alergias / condiciones / precauciones','aHealthNotes','text','','wide')+input('Comportamiento','aTemperament','text','','wide')+input('Preferencias de corte','aGroomingPreferences','text','','wide')+input('Próxima visita','aNextMaintenance','date')+input('Fecha de registro','aDate','date',today())+input('Notas','aNotes','text','','wide')+'<button class="primary" type="submit">Guardar mascota</button>';
}
function groomingAssetData(){return {category:'Mascota',breed:$('aBreed').value,size:$('aSize').value,weight:Number($('aWeight').value||0),birthDate:$('aBirthDate').value,sex:$('aSex').value,petColor:$('aPetColor').value,healthNotes:$('aHealthNotes').value,temperament:$('aTemperament').value,groomingPreferences:$('aGroomingPreferences').value};}
function validateGroomingPet(clientId,pet){
  if(!isGrooming())return true;
  if(!pet?.id || pet.category!=='Mascota'){alert('Selecciona una mascota registrada.');return false;}
  if(pet.clientId!==clientId){alert('La mascota seleccionada pertenece a otro cliente.');return false;}
  return true;
}
function defaultServiceOptions(indId=profile().industry){
  const map={
    hvac:['Diagnóstico HVAC','Mantenimiento preventivo','Mantenimiento profundo','Instalación mini split','Reparación','Garantía','Carga de refrigerante','Limpieza de evaporador','Limpieza de condensador'],
    grooming:['Baño y secado','Grooming completo','Corte de pelo','Corte de uñas','Limpieza de oídos','Deslanado','Desenredado','Baño con producto especial'],
    salon:['Corte','Blower','Color','Tratamiento','Uñas','Barbería','Cejas','Peinado'],
    transport:['Recogido','Entrega','Ruta local','Ruta larga','Carga liviana','Servicio especial'],
    handyman:['Plomería liviana','Electricidad liviana','Construcción liviana','Pintura','Reparación menor','Instalación'],
    cleaning:['Limpieza residencial','Limpieza comercial','Limpieza profunda','Mantenimiento recurrente','Cristales','Post-construcción'],
    construction:['Estimado','Demolición','Plomería','Electricidad','Pisos','Hormigón','Terminaciones','Supervisión']
  };
  return map[indId]||['Servicio general'];
}
function serviceOptions(){
  const p=profile(), id=p.industry||'hvac';
  const custom=p.customServices?.[id];
  const arr=Array.isArray(custom)?custom:[];
  return (arr.length?arr:defaultServiceOptions(id)).filter(Boolean);
}



function clientTagHtml(c){
  const tags=String(c.tags||'').split(',').map(x=>x.trim()).filter(Boolean);
  return tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('');
}
function clientSummary(c){
  const services=state.services.filter(s=>s.clientId===c.id);
  const invoices=state.invoices.filter(i=>i.clientId===c.id);
  const paid=invoices.reduce((a,inv)=>a+(Number(inv.total||0)-invoiceBalance(inv)),0);
  const balance=invoices.reduce((a,inv)=>a+invoiceBalance(inv),0);
  const assets=state.assets.filter(a=>a.clientId===c.id).length;
  return {services:services.length,invoices:invoices.length,paid,balance,assets};
}
function dashboardAlerts(){
  const pendingInvoices=state.invoices.filter(inv=>invoiceBalance(inv)>0);
  const overdueInvoices=state.invoices.filter(inv=>invoiceStatus(inv)==='Vencida');
  const unpaid=pendingInvoices.reduce((a,inv)=>a+invoiceBalance(inv),0);
  const pendingPlans=latestPlanRequest()?1:0;
  const servicesToday=state.services.filter(s=>s.date===today()).length;
  const payrollBalance=state.team.reduce((a,t)=>a+teamBalance(t.id),0);
  const q=quoteSummary();
  const alerts=[];
  if(q.open>0) alerts.push(`Cotizaciones abiertas: ${q.open} · ${money(q.openValue)}`);
  if(q.approved>0) alerts.push(`Cotizaciones aprobadas sin facturar: ${q.approved} · ${money(q.approvedValue)}`);
  if(q.expired>0) alerts.push(`Cotizaciones vencidas: ${q.expired}`);
  if(unpaid>0) alerts.push(`Facturas con balance: ${pendingInvoices.length} · ${money(unpaid)}`);
  if(overdueInvoices.length) alerts.push(`Facturas vencidas: ${overdueInvoices.length} · ${money(overdueInvoices.reduce((a,inv)=>a+invoiceBalance(inv),0))}`);
  if(servicesToday>0) alerts.push(`Servicios para hoy: ${servicesToday}`);
  if(payrollBalance>0) alerts.push(`Nómina pendiente: ${money(payrollBalance)}`);
  const ops=operationalSummary();
  if(ops.purchaseDebt>0) alerts.push(`Cuentas por pagar: ${money(ops.purchaseDebt)}`);
  const retPend=retentionPendingAmount();
  if(retPend>0) alerts.push(`Retenciones pendientes: ${money(retPend)}`);
  if(ops.overduePurchases>0) alerts.push(`Compras vencidas: ${money(ops.overduePurchases)}`);
  if(pendingPlans) alerts.push('Solicitud de plan pendiente');
  return alerts;
}


function businessDayStats(){
  const t=today();
  const tomorrow=plusDays(1);
  const f=financialSummary();
  const o=operationalSummary();
  const q=quoteSummary();
  const todayServices=state.services.filter(s=>String(s.date||'')===t);
  const tomorrowServices=state.services.filter(s=>String(s.date||'')===tomorrow);
  const weekServices=state.services.filter(s=>String(s.date||'')>=t && String(s.date||'')<=plusDays(7));
  const pendingInvoices=state.invoices.filter(i=>invoiceBalance(i)>0 && invoiceStatus(i)!=='Cancelada');
  const overdueInvoices=state.invoices.filter(i=>invoiceStatus(i)==='Vencida');
  const pendingPurchases=state.purchases.filter(p=>purchaseBalance(p)>0);
  const overduePurchases=state.purchases.filter(p=>purchaseStatus(p)==='Vencida');
  const paymentsToday=recordedPayments().filter(p=>String(p.date||'')===t).reduce((a,p)=>a+Number(p.amount||0),0);
  const invoicesDueToday=state.invoices.filter(i=>invoiceBalance(i)>0 && String(i.dueDate||'')===t);
  const purchasesDueToday=state.purchases.filter(p=>purchaseBalance(p)>0 && String(p.dueDate||'')===t);
  return {t,tomorrow,f,o,q,todayServices,tomorrowServices,weekServices,pendingInvoices,overdueInvoices,pendingPurchases,overduePurchases,paymentsToday,invoicesDueToday,purchasesDueToday};
}
function greetingText(){
  const h=new Date().getHours();
  if(h<12) return 'Buenos días.';
  if(h<18) return 'Buenas tardes.';
  return 'Buenas noches.';
}
function businessHealth(stats){
  let score=100;
  score-=Math.min(40,stats.overdueInvoices.length*12);
  score-=Math.min(25,stats.overduePurchases.length*10);
  if(stats.o.payrollDue>0) score-=15;
  if(stats.f.receivable>0 && stats.f.paid>0 && stats.f.receivable>stats.f.paid) score-=10;
  if(score>=80) return {label:'Excelente',icon:'🟢',className:'ok'};
  if(score>=55) return {label:'Atención',icon:'🟡',className:'warn'};
  return {label:'Crítico',icon:'🔴',className:'danger'};
}
function industryQuickActions(){
  const base=[['clients','+ Cliente'],['services','+ Servicio'],['quotes','+ Cotización'],['billing','+ Factura'],['payments','+ Cobro'],['purchases','+ Compra'],['team','+ Empleado']];
  const specific={
    hvac:[['services','Nuevo mantenimiento'],['services','Nueva instalación']],
    transport:[['services','Nueva ruta'],['services','Nuevo viaje']],
    salon:[['services','Nueva cita'],['clients','Nuevo cliente']],
    construction:[['services','Nuevo proyecto'],['purchases','Nueva compra']],
    cleaning:[['services','Nueva limpieza'],['clients','Nuevo cliente']],
    handyman:[['services','Nuevo trabajo'],['purchases','Nueva compra']]
  }[profile().industry]||[];
  return [...specific,...base].filter(([v])=>!lockedModule(v)).slice(0,8);
}
function recentActivity(){
  const rows=[];
  state.clients.slice(-3).forEach(x=>rows.push({date:x.createdAt?.seconds||x.date||'',text:`Cliente creado: ${x.name}`,view:'clients'}));
  state.services.slice(-4).forEach(x=>rows.push({date:x.createdAt?.seconds||x.date||'',text:`Servicio: ${x.clientName} · ${serviceTitle(x)} · ${money(serviceAmount(x))}`,view:'services'}));
  state.quotes.slice(-4).forEach(x=>rows.push({date:x.createdAt?.seconds||x.date||'',text:`Cotización: ${x.number} · ${x.clientName} · ${money(quoteTotals(x).total)}`,view:'quotes'}));
  state.invoices.slice(-4).forEach(x=>rows.push({date:x.createdAt?.seconds||x.date||'',text:`Factura: ${x.number} · ${x.clientName} · ${money(x.total)}`,view:'billing'}));
  state.payments.slice(-4).forEach(x=>rows.push({date:x.createdAt?.seconds||x.date||'',text:`Cobro recibido: ${x.invoiceNumber} · ${money(x.amount)}`,view:'payments'}));
  state.purchases.slice(-3).forEach(x=>rows.push({date:x.createdAt?.seconds||x.date||'',text:`Compra: ${x.supplierName||''} · ${money(x.total)}`,view:'purchases'}));
  return rows.slice(-8).reverse();
}
function renderNexusDaily(){
  const s=businessDayStats();
  const h=businessHealth(s);
  const p=profile();
  const goal=Number(p.dailyGoal||1000);
  const progress=goal>0?Math.min(100,(s.paymentsToday/goal)*100):0;
  if($('coachGreeting')) $('coachGreeting').textContent=T(greetingText());
  if($('coachSummary')) $('coachSummary').textContent=`${p.businessName||'Nexus'} · ${new Date().toLocaleDateString('es-PR',{weekday:'long',month:'short',day:'numeric'})}`;
  if($('businessHealth')){$('businessHealth').className=`health-badge ${h.className}`;$('businessHealth').textContent=`${h.icon} ${T(h.label)}`;}
  if($('dailyDate')) $('dailyDate').textContent=new Date().toLocaleDateString('es-PR');
  if($('dailyStrip')) $('dailyStrip').innerHTML=[
    ['Servicios',s.todayServices.length,'services'],['Cotizaciones',s.q.open,'quotes'],['Potencial COT',money(s.q.openValue),'quotes'],['Cobros',money(s.paymentsToday),'payments'],['Facturas',s.pendingInvoices.length,'billing'],['Compras',s.pendingPurchases.length,'purchases'],['Nómina',money(s.o.payrollDue),'payroll']
  ].filter(([_,__,v])=>!lockedModule(v)).map(([a,b,v])=>`<button class="daily-card" type="button" data-daily-view="${v}"><span>${T(a)}</span><b>${esc(b)}</b></button>`).join('');
  document.querySelectorAll('[data-daily-view]').forEach(b=>b.onclick=()=>show(b.dataset.dailyView));
  if($('myDayList')) $('myDayList').innerHTML=[
    ['Servicios de hoy',`${s.todayServices.length}`,s.todayServices.length?'services':''],
    ['Cotizaciones abiertas',`${s.q.open} · ${money(s.q.openValue)}`,s.q.open?'quotes':''],
    ['Facturas vencidas',`${s.overdueInvoices.length}`,s.overdueInvoices.length?'billing':''],
    ['Cobros recibidos hoy',money(s.paymentsToday),'payments'],
    ['Compras por pagar',`${s.pendingPurchases.length}`,s.pendingPurchases.length?'purchases':''],
    ['Nómina pendiente',money(s.o.payrollDue),s.o.payrollDue>0?'payroll':'']
  ].map(([a,b,v])=>`<button class="day-row" type="button" ${v?`data-day-view="${v}"`:''}><span>${T(a)}</span><b>${esc(b)}</b></button>`).join('');
  document.querySelectorAll('[data-day-view]').forEach(b=>b.onclick=()=>show(b.dataset.dayView));
  if($('dailyGoalBox')) $('dailyGoalBox').innerHTML=`<div class="goal-main"><span>${T('Meta')}</span><strong>${money(goal)}</strong></div><div class="goal-main"><span>${T('Cobrado')}</span><strong>${money(s.paymentsToday)}</strong></div><div class="goal-bar"><i style="width:${progress}%"></i></div><small>${Math.round(progress)}% ${T('completado')}</small>`;
  if($('goalStatus')) $('goalStatus').textContent=progress>=100?T('Completado'):T('En progreso');
  if($('priorityList')){
    const priorities=[];
    if(s.overdueInvoices.length) priorities.push(['danger','Facturas vencidas',`${s.overdueInvoices.length} · ${money(s.overdueInvoices.reduce((a,i)=>a+invoiceBalance(i),0))}`,'billing']);
    if(s.invoicesDueToday.length) priorities.push(['warn','Facturas vencen hoy',`${s.invoicesDueToday.length}`,'billing']);
    if(s.overduePurchases.length) priorities.push(['danger','Compras vencidas',`${s.overduePurchases.length}`,'purchases']);
    if(s.o.payrollDue>0) priorities.push(['warn','Nómina pendiente',money(s.o.payrollDue),'payroll']);
    if(!priorities.length) priorities.push(['ok','Operación al día','Sin pendientes críticos','dashboard']);
    $('priorityList').innerHTML=priorities.map(([cls,a,b,v])=>`<button class="priority-item ${cls}" type="button" data-priority-view="${v}"><span>${T(a)}</span><b>${esc(b)}</b></button>`).join('');
    document.querySelectorAll('[data-priority-view]').forEach(b=>b.onclick=()=>show(b.dataset.priorityView));
  }
  if($('quickActions')) $('quickActions').innerHTML=industryQuickActions().map(([v,l])=>`<button type="button" data-quick-view="${v}">${T(l)}</button>`).join('');
  document.querySelectorAll('[data-quick-view]').forEach(b=>b.onclick=()=>show(b.dataset.quickView));
  if($('recentList')){const r=recentActivity();$('recentList').innerHTML=r.length?r.map(x=>`<button class="activity-item" type="button" data-activity-view="${x.view}">${esc(T(x.text))}</button>`).join(''):'<p class="muted">Sin actividad.</p>';document.querySelectorAll('[data-activity-view]').forEach(b=>b.onclick=()=>show(b.dataset.activityView));}
}


function agendaItems(){
  const items=[];
  state.services.filter(x=>x.date && x.date>=today()).forEach(x=>items.push({date:x.date,type:'Servicio',title:`${x.clientName||'Cliente'} · ${serviceTitle(x)}`,view:'services'}));
  state.invoices.filter(x=>invoiceBalance(x)>0 && x.dueDate).forEach(x=>items.push({date:x.dueDate,type:'Factura',title:`${x.number} · ${x.clientName} · ${money(invoiceBalance(x))}`,view:'billing'}));
  state.purchases.filter(x=>purchaseBalance(x)>0 && x.dueDate).forEach(x=>items.push({date:x.dueDate,type:'Compra',title:`${x.number||x.concept} · ${x.supplierName} · ${money(purchaseBalance(x))}`,view:'purchases'}));
  state.payrollRetentions.filter(x=>retentionStatus(x)==='Pendiente' && x.dueDate).forEach(x=>items.push({date:x.dueDate,type:'Retención',title:`${x.destination||x.type} · ${money(retentionAmount(x))}`,view:'payroll'}));
  state.payroll.filter(x=>x.date).slice(-8).forEach(x=>items.push({date:x.date,type:'Nómina',title:`${x.teamName} · ${money(x.net)}`,view:'payroll'}));
  return items.sort((a,b)=>String(a.date).localeCompare(String(b.date))).slice(0,8);
}
function globalSearchResults(q){
  const term=String(q||'').toLowerCase().trim();
  if(!term) return [];
  const hit=(...v)=>v.join(' ').toLowerCase().includes(term);
  const rows=[];
  state.clients.forEach(x=>hit(x.name,x.phone,x.email,x.city,x.tags)&&rows.push({type:'Cliente',title:x.name,meta:[x.phone,x.city].filter(Boolean).join(' · '),view:'clients'}));
  state.services.forEach(x=>hit(x.clientName,serviceTitle(x),x.assetName,x.status)&&rows.push({type:'Servicio',title:`${x.clientName} · ${serviceTitle(x)}`,meta:[x.date,money(serviceAmount(x))].join(' · '),view:'services'}));
  state.quotes.forEach(x=>hit(x.number,x.clientName,x.title,quoteStatus(x))&&rows.push({type:'Cotización',title:`${x.number} · ${x.clientName}`,meta:`${quoteStatus(x)} · ${money(quoteTotals(x).total)}`,view:'quotes'}));
  const invoiceTokens=v66NormalizeSearch(term).split(' ').filter(Boolean);
  state.invoices.forEach(x=>invoiceTokens.length&&invoiceMatchesSearch(x,term,invoiceTokens)&&rows.push({type:'Factura',title:`${x.number} · ${invoiceClientName(x)}`,meta:`${invoiceStatus(x)} · ${money(invoiceBalance(x))}`,view:'billing'}));
  state.assets.forEach(x=>hit(assetName(x),x.clientName,assetCategory(x),assetLocation(x),assetStatus(x))&&rows.push({type:'Activo',title:assetName(x),meta:[x.clientName,assetStatus(x)].filter(Boolean).join(' · '),view:'assets'}));
  state.team.forEach(x=>hit(x.name,x.role,x.phone,x.email,x.personalId,cleanSSN(x.ssn).slice(-4))&&rows.push({type:'Empleado',title:x.name,meta:[x.role,x.status,maskSSN(x.ssn)].filter(Boolean).join(' · '),view:'team'}));
  state.suppliers.forEach(x=>hit(x.name,x.phone,x.email,x.category)&&rows.push({type:'Suplidor',title:x.name,meta:[x.category,money(supplierBalance(x.id))].join(' · '),view:'suppliers'}));
  return rows.slice(0,10);
}
function renderGlobalSearch(){
  const input=$('globalSearch');
  const box=$('globalResults');
  if(!input || !box) return;
  const q=input.value||'';
  const rows=globalSearchResults(q);
  box.innerHTML=q.trim()? (rows.length?rows.map(r=>`<button class="search-hit" type="button" data-search-view="${esc(r.view)}"><b>${esc(r.type)}</b><span>${esc(r.title)}</span><small>${esc(r.meta||'')}</small></button>`).join(''):'<p class="muted">Sin resultados.</p>') : '<p class="muted">Busca clientes, facturas, servicios, activos, empleados o suplidores.</p>';
  document.querySelectorAll('[data-search-view]').forEach(b=>b.onclick=()=>show(b.dataset.searchView));
}
function controlCenter(){
  const f=financialSummary(), o=operationalSummary(), q=quoteSummary();
  if($('controlStrip')) $('controlStrip').innerHTML=[
    ['Cotizaciones abiertas',q.open,'quotes'],
    ['Potencial COT',money(q.openValue+q.approvedValue),'quotes'],
    ['Por cobrar',money(f.receivable),'billing'],
    ['Vencido',money(f.overdue),'billing'],
    ['Por pagar',money(o.purchaseDebt),'purchases'],
    ['Nómina',money(o.payrollDue),'payroll'],
    ['Obligaciones',money(obligationSummary().total),'payroll']
  ].map(([a,b,v])=>`<button class="control-card" type="button" data-control-view="${v}"><span>${T(a)}</span><b>${b}</b></button>`).join('');
  document.querySelectorAll('[data-control-view]').forEach(b=>b.onclick=()=>show(b.dataset.controlView));
  if($('agendaList')){const ag=agendaItems();$('agendaList').innerHTML=ag.length?ag.map(x=>`<button class="agenda-item" type="button" data-agenda-view="${esc(x.view)}"><b>${esc(x.date)}</b><span>${esc(x.type)}</span><small>${esc(x.title)}</small></button>`).join(''):'<p class="muted">Sin eventos próximos.</p>';document.querySelectorAll('[data-agenda-view]').forEach(b=>b.onclick=()=>show(b.dataset.agendaView));}
  renderGlobalSearch();
  renderFinancialHub();
}

function enforceModuleView(){const active=state.activeView||'dashboard';document.querySelectorAll('.main > section.view').forEach(view=>{const ok=view.id===active;view.classList.toggle('active',ok);view.hidden=!ok;view.setAttribute('aria-hidden',ok?'false':'true');view.style.display=ok?'block':'none';view.style.visibility=ok?'visible':'hidden';view.style.height=ok?'auto':'0px';view.style.overflow=ok?'visible':'hidden';});}
const viewMemory=createViewMemory({getView:()=>state.activeView||'dashboard',getRoot:()=>$(state.activeView||'dashboard')});
let previewOrigin=null;
function rememberPreviewOrigin(){if(state.activeView!=='reports')previewOrigin=viewMemory.capture();}
function returnFromPreview(origin=previewOrigin){
  if(!origin||state.activeView!=='reports')return;
  previewOrigin=null;show(origin.view);viewMemory.restore(origin);
}
function show(v){viewMemory.save();state.activeView=lockedModule(v)?'plans':(v||'dashboard');render();viewMemory.recall();if(state.activeView!=='reports')previewOrigin=null;if(innerWidth<921)document.querySelector('.sidebar')?.classList.remove('open');}
function openBilling(filter='all', search=''){
  state.billingFilter = filter || 'all';
  state.billingSearch = search || '';
  show('billing');
  setTimeout(()=>{
    const q=$('billingSearch'); if(q) q.value=state.billingSearch||'';
    const f=$('billingFilter'); if(f) f.value=state.billingFilter||'all';
  },50);
}
function clearBillingFilter(){state.billingFilter='all';state.billingSearch='';renderBillingTable();}
function openDashboardAction(view, filter=''){
  if(view==='billing') return openBilling(filter||'all','');
  if(view==='quotes') state.quoteDashboardFilter=filter||'';
  show(view||'dashboard');
}

function latestPlanRequest(){
  return [...(state.planRequests||[])]
    .filter(r => r.status === 'pending' && normalizePlanId(r.planId) !== currentPlanId())
    .sort((a,b)=>String(b.createdAt?.seconds||b.createdAt||'').localeCompare(String(a.createdAt?.seconds||a.createdAt||'')))[0]||null;
}
function pendingPlanRequest(planId){
  const target = normalizePlanId(planId);
  if(target === currentPlanId()) return null;
  return (state.planRequests||[]).find(r=>normalizePlanId(r.planId)===target && r.status==='pending') || null;
}
function hasAnyPendingPlanRequest(){return !!latestPlanRequest();}
function activePlanName(){return plan().name;}
function planRequestStatusText(){const r=latestPlanRequest();if(!r)return 'Sin solicitudes pendientes';return `Solicitud pendiente: ${PLANS[normalizePlanId(r.planId)]?.name||r.planName||r.planId}`;}
function notifyOwnerByEmail(req){const subject=encodeURIComponent(`Solicitud de plan ${req.planName} - ${profile().businessName||'Cliente Nexus'}`);const body=encodeURIComponent(`Nueva solicitud de cambio de plan.

Negocio: ${profile().businessName||''}
Email usuario: ${auth.currentUser?.email||profile().email||''}
Plan actual: ${activePlanName()}
Plan solicitado: ${req.planName}
Modo: ${req.paymentMode}
UID: ${uid()}

Acción requerida: confirma el pago y activa el plan desde admin.html.`);window.open(`mailto:${ownerEmail()}?subject=${subject}&body=${body}`,'_blank');}
async function requestPlanChange(planId){
  const targetId = normalizePlanId(planId);
  const target = PLANS[targetId];
  if(!target) return;
  if(targetId === currentPlanId()){
    alert('Ese plan ya está activo.');
    return;
  }
  if(hasAnyPendingPlanRequest()){
    alert('Ya existe una solicitud pendiente. Espera aprobación o rechazo antes de solicitar otro plan.');
    return;
  }
  const paymentUrl = links()[targetId] || '';
  const req = {
    planId:targetId,
    planName:target.name,
    fromPlan:currentPlanId(),
    fromPlanName:activePlanName(),
    businessName:profile().businessName||'',
    userEmail:auth.currentUser?.email||profile().email||'',
    uid:uid(),
    status:'pending',
    paymentMode:paymentUrl?'stripe_or_manual':'manual_review',
    paymentUrl,
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  };
  await setDoc(profRef(),{pendingPlan:targetId,pendingPlanName:target.name,pendingPlanStatus:'pending',pendingPlanRequestedAt:serverTimestamp()},{merge:true});
  await addDoc(colPath('planRequests'),req);
  if(paymentUrl){window.open(paymentUrl,'_blank');}
  notifyOwnerByEmail({...req, planName:target.name});
  alert(paymentUrl?'Solicitud registrada. Se abrió el enlace de pago. El plan se activa después de confirmarse el pago.':'Solicitud registrada. El dueño activará el plan después de confirmar el pago.');
}
function setVisuals(){const p=profile(), ind=industry(); if(p.plan!==currentPlanId()) p.plan=currentPlanId(); document.documentElement.style.setProperty('--brand',p.primaryColor||ind.color);document.documentElement.style.setProperty('--brand2',p.secondaryColor||'#0f172a');$('sideLogo').innerHTML=imgOrText(p.logoDashboard,ind.logo);$('dashboardLogo').innerHTML=imgOrText(p.logoDashboard,ind.logo);$('sideLogo').classList.toggle('has-logo',!!p.logoDashboard);$('dashboardLogo').classList.toggle('has-logo',!!p.logoDashboard);const authLogoEl=$('authLogo'); if(authLogoEl){authLogoEl.innerHTML='<img src="assets/logo.png" alt="Nexus Business PR">';}$('sideName').textContent=p.businessName||'Nexus Business';$('sideIndustry').textContent=ind.name;$('dashboardTitle').textContent=p.businessName||ind.name;$('dashboardText').textContent=p.slogan||'';$('faviconLink').href=p.favicon||$('faviconLink').href;$('planBadge').textContent=isTopPlan()?'👑 Plan Enterprise Activo':plan().name;$('sidePlan').innerHTML=isTopPlan()?'👑 Enterprise Activo':plan().name;$('sideQuota').textContent=isTopPlan()?'Funciones y registros ilimitados':`${state.clients.length}/${unlimited(limit('clients'))?'∞':limit('clients')} ${T('clientes')}`;const upgrade=$('sideUpgrade');if(upgrade){upgrade.hidden=isTopPlan();upgrade.disabled=isTopPlan();upgrade.setAttribute('aria-hidden',isTopPlan()?'true':'false');}}
function nav(){const ind=industry();$('sideNav').innerHTML=ind.nav.filter(v=>v!=='services').flatMap(v=>v==='billing'?[v,'labor']:v==='purchases'?[v,'inventory']:[v]).map(v=>`<button type="button" data-view="${v}" class="${state.activeView===v?'active':''} ${lockedModule(v)?'locked':''}">${T(industryTitle(v))}<span>${lockedModule(v)?'🔒':''}</span></button>`).join('');document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{if(b.dataset.view==='reports')$('reportWorkspace').open=true;show(b.dataset.view);});}
function input(label,id,type='text',val='',cls='',step=''){const extra=type==='number'?(step?` step="${step}" min="0"`:' step="0.01" min="0"'):'';return `<div class="${cls}"><label>${esc(label)}</label><input id="${id}" type="${type}" value="${esc(val)}" placeholder="${esc(label)}"${extra}></div>`;}
function select(label,id,opts,val='',cls=''){return `<div class="${cls}"><label>${esc(label)}</label><select id="${id}">${opts.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(val)?'selected':''}>${esc(o.label)}</option>`).join('')}</select></div>`;}

function searchableClientSelect(label,id,val='',invoiceClient=null){
  const clients=state.clients||[];
  const selectedId=invoiceClient ? val : val || clients[0]?.id || '';
  const selected=clients.find(c=>c.id===selectedId)||{};
  return `<div class="client-combo${invoiceClient?' wizard-customer':''}">
    <label for="${id}Search">${esc(label)}</label>
    <div class="client-combo-wrap">
      <span class="client-combo-icon">⌕</span>
      <input id="${id}Search" class="client-combo-input" type="search" autocomplete="off"
        placeholder="Escribe nombre, teléfono o email..."
        value="${esc(selected.name||invoiceClient?.name||'')}">
      <button class="client-combo-clear" type="button" data-client-combo-clear="${id}" title="Limpiar">×</button>
      <select id="${id}" class="client-combo-select" tabindex="-1" aria-hidden="true" hidden>
        ${invoiceClient&&!clients.some(c=>c.id===selectedId)?`<option value="${esc(selectedId)}">${esc(invoiceClient.name||'Selecciona un cliente')}</option>`:''}
        ${clients.map(c=>`<option value="${esc(c.id)}" ${c.id===selectedId?'selected':''}>${esc(c.name||'Cliente')}</option>`).join('')}
      </select>
      <div id="${id}Results" class="client-combo-results" hidden></div>
    </div>
  </div>`;
}
function clientComboHaystack(c){
  return clientSearchNormalize([c.name,c.phone,c.email,c.city,c.address,c.altName,c.altPhone,c.altEmail].join(' '));
}
function syncClientCombo(id){
  const selectEl=$(id), input=$(id+'Search');
  if(!selectEl||!input)return;
  const c=clientBy(selectEl.value);
  input.value=c.name||'';
}
function bindClientCombo(id,{invoice=false}={}){
  const selectEl=$(id), input=$(id+'Search'), box=$(id+'Results');
  if(!selectEl||!input||!box)return;
  const clear=document.querySelector('[data-client-combo-clear="'+id+'"]');
  const draw=()=>{
    const q=clientSearchNormalize(input.value);
    let rows=[...(state.clients||[])];
    if(q){
      const parts=q.split(' ').filter(Boolean);
      rows=rows.filter(c=>{
        if(parts.every(p=>clientComboHaystack(c).includes(p)))return true;
        if(!invoice)return false;
        const initials=q.replace(/[. ]/g,'');
        const name=clientSearchNormalize(c.name).split(' ').filter(Boolean).map(word=>word[0]).join('');
        return /^[a-z]{2,}$/.test(initials) && name.startsWith(initials);
      });
    }
    if(!invoice || !q)rows=rows.slice(0,15);
    box.innerHTML=rows.length?rows.map(c=>`<button type="button" class="client-combo-option" data-client-combo-id="${esc(c.id)}">
      <b>${esc(c.name||'Cliente')}</b>
      <small>${esc([c.phone,c.email,c.city].filter(Boolean).join(' · '))}</small>
    </button>`).join(''):'<div class="client-combo-empty">No encontramos clientes.</div>';
    box.hidden=false;
    box.querySelectorAll('[data-client-combo-id]').forEach(btn=>btn.onclick=()=>{
      selectEl.value=btn.dataset.clientComboId;
      syncClientCombo(id);
      delete input.dataset.unselected;
      box.hidden=true;
      selectEl.dispatchEvent(new Event('change',{bubbles:true}));
    });
  };
  input.onfocus=draw;
  input.oninput=()=>{
    if(invoice){selectEl.value='';input.dataset.unselected='true';}
    draw();
  };
  input.onkeydown=e=>{
    if(e.key==='Escape' && !box.hidden){box.hidden=true;e.stopPropagation();}
    if(e.key==='Enter' && !box.hidden){
      const first=box.querySelector('[data-client-combo-id]');
      if(invoice)e.preventDefault();
      if(first && (!invoice || box.querySelectorAll('[data-client-combo-id]').length===1)){e.preventDefault();first.click();}
    }
  };
  input.onblur=()=>setTimeout(()=>{box.hidden=true;},180);
  if(clear) clear.onclick=()=>{
    input.value='';
    selectEl.value='';
    input.oninput();
    input.focus();
  };
  if(!invoice)syncClientCombo(id);
}
function bindSearchableClientFields(){
  bindClientCombo('sClient');
  bindClientCombo('qClient');
}

function table(head,rows){return `<div class="table-wrap"><table><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td colspan="${head.length}" class="muted">Sin registros.</td></tr>`}</tbody></table></div>`;}
function action(c,id){return `<div class="actions"><button data-edit="${c}:${id}" type="button">Editar</button><button class="danger" data-del="${c}:${id}" type="button">Borrar</button></div>`;}


function quoteSummary(){
  const quotes=state.quotes||[];
  const ym=today().slice(0,7);
  const converted=quotes.filter(q=>q.convertedInvoiceId || q.convertedServiceId || String(q.status||'')==='Convertida');
  const open=quotes.filter(q=>['Borrador','Enviada'].includes(quoteStatus(q)));
  const approved=quotes.filter(q=>quoteStatus(q)==='Aprobada' && !q.convertedInvoiceId);
  const expired=quotes.filter(q=>quoteStatus(q)==='Vencida');
  const rejected=quotes.filter(q=>quoteStatus(q)==='Rechazada');
  const month=quotes.filter(q=>String(q.date||q.createdAt?.seconds||'').slice(0,7)===ym);
  const value=quotes.reduce((a,q)=>a+quoteTotals(q).total,0);
  const monthValue=month.reduce((a,q)=>a+quoteTotals(q).total,0);
  const openValue=open.reduce((a,q)=>a+quoteTotals(q).total,0);
  const approvedValue=approved.reduce((a,q)=>a+quoteTotals(q).total,0);
  const convertedValue=converted.reduce((a,q)=>a+quoteTotals(q).total,0);
  const conversionRate=quotes.length?Math.round((converted.length/quotes.length)*100):0;
  return {total:quotes.length,month:month.length,open:open.length,approved:approved.length,expired:expired.length,rejected:rejected.length,converted:converted.length,value,monthValue,openValue,approvedValue,convertedValue,conversionRate};
}

function quoteTotals(q){
  const subtotal = Number(q?.subtotal ?? serviceItemsTotal(q?.items||[]) ?? 0);
  const taxPercentValue = Number(q?.taxPercent ?? profile().tax ?? 0);
  const ivu = Number(q?.ivu ?? (subtotal * (taxPercentValue/100)));
  const total = Number(q?.total ?? (subtotal + ivu));
  return {subtotal, ivu, total, taxPercent:taxPercentValue};
}
function quoteStatus(q){
  if(!q) return 'Borrador';
  if(q.convertedInvoiceId || q.convertedServiceId || String(q.status||'')==='Convertida') return 'Convertida';
  if(q.validUntil && String(q.validUntil)<today() && !['Aprobada','Rechazada'].includes(String(q.status||''))) return 'Vencida';
  if(q.status) return q.status;
  return 'Borrador';
}
function quoteNumber(){return 'COT-'+new Date().getFullYear()+'-'+String(Date.now()).slice(-6);}
function quoteCanConvert(q){return q && !q.convertedServiceId && !q.convertedInvoiceId && ['Aprobada','Enviada','Borrador'].includes(quoteStatus(q));}
function quoteCanInvoice(q){return q && !q.convertedInvoiceId && ['Aprobada','Enviada','Borrador','Convertida'].includes(quoteStatus(q));}
function quoteItemsFallback(q){return (q?.items&&q.items.length)?q.items:[{description:q?.title||'Servicio profesional',qty:1,price:Number(q?.subtotal||0)}];}
function serviceTitle(s){
  return s?.title || (Array.isArray(s?.items) && s.items[0]?.description) || industry().service;
}
function serviceItemsTotal(items){
  return (items || []).reduce((a,it)=>a+(Number(it.qty||1)*Number(it.price||0)),0);
}
function taxPercent(){
  return Math.max(0, Number(profile().tax || 0));
}
function taxRate(){
  return taxPercent() / 100;
}
function serviceSubtotal(s){
  const itemsTotal = serviceItemsTotal(s.items || []);
  return itemsTotal > 0 ? itemsTotal : Number(s.amount || 0);
}
function invoiceTotalsFromService(s){
  const subtotal = serviceSubtotal(s);
  const ivu = subtotal * taxRate();
  return { subtotal, ivu, total: subtotal + ivu, taxPercent: taxPercent() };
}
function invoiceTotals(inv){
  const subtotal = Number(inv.subtotal ?? ((inv.items && inv.items.length) ? serviceItemsTotal(inv.items) : Number(inv.total || 0)));
  const ivu = Number(inv.ivu ?? 0);
  const total = Number(inv.total ?? (subtotal + ivu));
  return { subtotal, ivu, total, taxPercent: Number(inv.taxPercent ?? profile().tax ?? 0) };
}
function serviceAmount(s){
  return serviceSubtotal(s);
}
function itemRowsHtml(items){
  const arr = (items && items.length) ? items : [{description:'',qty:1,price:''}];
  return arr.map((it,idx)=>`<div class="service-line" data-service-line>
    <div class="line-number">${idx+1}</div>
    <input class="svc-desc" placeholder="Descripción del servicio / partida" value="${esc(it.description||'')}">
    <input class="svc-qty" type="number" step="0.01" min="0" placeholder="Cant." value="${esc(it.qty ?? 1)}">
    <input class="svc-price" type="number" step="0.01" min="0" placeholder="Precio" value="${esc(it.price ?? '')}">
    <button class="danger mini" data-remove-line type="button">×</button>
  </div>`).join('');
}
function getServiceItems(){
  const box=$('serviceItemsBox');
  if(!box) return [];
  return [...box.querySelectorAll('[data-service-line]')].map(row=>({
    description: row.querySelector('.svc-desc')?.value.trim() || '',
    qty: Number(row.querySelector('.svc-qty')?.value || 1),
    price: Number(row.querySelector('.svc-price')?.value || 0)
  })).filter(it=>it.description || it.price > 0);
}
function updateServiceTotal(){
  const total = serviceItemsTotal(getServiceItems());
  const amount = $('sAmount');
  const badge = $('sItemsTotal');
  if (badge) badge.textContent = money(total);
  if (amount && total > 0) amount.value = total.toFixed(2);
}
function bindServiceItems(){
  const addBtn = $('addServiceLine');
  if (!addBtn) return;
  addBtn.onclick = () => {
    const box = $('serviceItemsBox');
    box.insertAdjacentHTML('beforeend', itemRowsHtml([{description:'',qty:1,price:''}]));
    bindServiceItems();
    updateServiceTotal();
  };
  $('serviceItemsBox')?.querySelectorAll('[data-remove-line]').forEach(btn=>btn.onclick=()=>{
    const rows = $('serviceItemsBox')?.querySelectorAll('[data-service-line]') || [];
    if(rows.length > 1) btn.closest('[data-service-line]').remove();
    else btn.closest('[data-service-line]').querySelectorAll('input').forEach((i,idx)=>i.value=idx===1?'1':'');
    updateServiceTotal();
  });
  $('serviceItemsBox')?.querySelectorAll('.svc-desc,.svc-qty,.svc-price').forEach(el=>el.oninput=updateServiceTotal);
  updateServiceTotal();
}


function getQuoteItems(){
  const box=$('quoteItemsBox'); if(!box) return [];
  return [...box.querySelectorAll('[data-service-line]')].map(row=>({description:row.querySelector('.svc-desc')?.value.trim()||'',qty:Number(row.querySelector('.svc-qty')?.value||1),price:Number(row.querySelector('.svc-price')?.value||0)})).filter(it=>it.description || it.price>0);
}
function updateQuoteTotal(){
  const subtotal=serviceItemsTotal(getQuoteItems());
  const badge=$('qItemsTotal');
  if(badge) badge.textContent=money(subtotal + subtotal*taxRate());
}
function bindQuoteItems(){
  const addBtn=$('addQuoteLine'), box=$('quoteItemsBox');
  if(!addBtn || !box) return;
  addBtn.onclick=()=>{box.insertAdjacentHTML('beforeend', itemRowsHtml([{description:'',qty:1,price:''}])); bindQuoteItems(); updateQuoteTotal();};
  box.querySelectorAll('[data-remove-line]').forEach(btn=>btn.onclick=()=>{const rows=box.querySelectorAll('[data-service-line]'); if(rows.length>1) btn.closest('[data-service-line]').remove(); else btn.closest('[data-service-line]').querySelectorAll('input').forEach((i,idx)=>i.value=idx===1?'1':''); updateQuoteTotal();});
  box.querySelectorAll('.svc-desc,.svc-qty,.svc-price').forEach(el=>el.oninput=updateQuoteTotal);
  updateQuoteTotal();
}
function normalizeLineItems(items){
  return (items&&items.length?items:[{description:'',qty:1,price:''}]).map(it=>{
    if(Array.isArray(it)){ const [description,qty,price]=it; return {description,qty,price}; }
    return {description:it?.description||'', qty:it?.qty ?? 1, price:it?.price ?? ''};
  });
}
function setServiceItems(items){
  const box=$('serviceItemsBox');
  if(!box) return;
  box.innerHTML=itemRowsHtml(normalizeLineItems(items));
  bindServiceItems();
}
function setQuoteItems(items){
  const box=$('quoteItemsBox');
  if(!box) return;
  box.innerHTML=itemRowsHtml(normalizeLineItems(items));
  bindQuoteItems();
}

function resetServiceEditMode(){
  state.editingServiceId=null;
  const btn=$('serviceSubmitBtn'); if(btn) btn.textContent='Guardar';
  const cancel=$('cancelServiceEdit'); if(cancel) cancel.classList.add('hidden');
  const banner=$('serviceEditBanner'); if(banner) banner.classList.add('hidden');
}

function resetQuoteEditMode(){
  state.editingQuoteId=null;
  const btn=$('quoteSubmitBtn'); if(btn) btn.textContent='Guardar cotización';
  const cancel=$('cancelQuoteEdit'); if(cancel) cancel.classList.add('hidden');
  const banner=$('quoteEditBanner'); if(banner) banner.classList.add('hidden');
}
function fillQuoteForm(q){
  if(!q) return;
  if($('qClient')){$('qClient').value=q.clientId||'';syncClientCombo('qClient');}
  if($('qAsset')) $('qAsset').value=q.assetId||'';
  if($('qTeam')) $('qTeam').value=q.teamId||'';
  if($('qDate')) $('qDate').value=q.date||today();
  if($('qValid')) $('qValid').value=q.validUntil||plusDays(15);
  if($('qStatus')){
    const st=quoteStatus(q)||'Borrador';
    if(![...$('qStatus').options].some(o=>o.value===st)) $('qStatus').insertAdjacentHTML('beforeend',`<option value="${esc(st)}">${esc(st)}</option>`);
    $('qStatus').value=st;
  }
  if($('qPriority')) $('qPriority').value=q.priority||'Normal';
  if($('qServiceType')){
    const val=q.serviceType||q.title||serviceOptions()[0]||'';
    if(val && ![...$('qServiceType').options].some(o=>o.value===val)) $('qServiceType').insertAdjacentHTML('beforeend',`<option value="${esc(val)}">${esc(val)}</option>`);
    $('qServiceType').value=val;
  }
  if($('qTitle')) $('qTitle').value=q.title||'';
  if($('qNotes')) $('qNotes').value=q.notes||'';
  if($('qTerms')) $('qTerms').value=q.terms||'Precios válidos hasta la fecha indicada. Aprobación requerida para iniciar servicio.';
  setQuoteItems(quoteItemsFallback(q));
}
function startQuoteEdit(id){
  const q=state.quotes.find(x=>x.id===id);
  if(!q) return alert('No se encontró la cotización.');
  show('quotes');
  state.editingQuoteId=id;
  fillQuoteForm(q);
  const btn=$('quoteSubmitBtn'); if(btn) btn.textContent='Actualizar cotización';
  const cancel=$('cancelQuoteEdit'); if(cancel) cancel.classList.remove('hidden');
  const banner=$('quoteEditBanner');
  if(banner){ banner.classList.remove('hidden'); banner.innerHTML=`Editando <b>${esc(q.number||'Cotización')}</b>. Puedes cambiar cliente, estado, partidas, notas y términos.`; }
  openV2Form('quoteForm');
}
async function editQuoteRecord(id){
  startQuoteEdit(id);
}

function fillServiceForm(s){
  if(!s) return;
  if($('sClient')){$('sClient').value=s.clientId||'';syncClientCombo('sClient');}
  if($('sAsset')) $('sAsset').value=s.assetId||'';
  if($('sTeam')) $('sTeam').value=s.teamId||'';
  if($('sDate')) $('sDate').value=s.date||today();
  if($('sStatus')) $('sStatus').value=s.status||'Pendiente';
  if($('sPriority')) $('sPriority').value=s.priority||'Normal';
  for(const [id,key] of [['sScheduledTime','scheduledTime'],['sWorkAddress','workAddress'],['sInstructions','instructions']]) if($(id)) $(id).value=s[key]||'';
  if($('sServiceType')){
    const val=s.serviceType||serviceTitle(s)||serviceOptions()[0]||'';
    if(val && ![...$('sServiceType').options].some(o=>o.value===val)){
      $('sServiceType').insertAdjacentHTML('beforeend',`<option value="${esc(val)}">${esc(val)}</option>`);
    }
    $('sServiceType').value=val;
  }
  if($('sTitle')) $('sTitle').value=s.title||serviceTitle(s)||'';
  if($('sAmount')) $('sAmount').value=Number(s.amount ?? serviceSubtotal(s) ?? 0).toFixed(2);
  (s.fields||[]).forEach((v,n)=>{ const el=$('sF'+n); if(el) el.value=v||''; });
  if(isTransport()){
    const r=s.route||transportRouteFromService(s)||{};
    if($('sOrigin')) $('sOrigin').value=r.origin||'';
    if($('sDestination')) $('sDestination').value=r.destination||'';
    if($('sRouteMiles')) $('sRouteMiles').value=r.miles??'';
    if($('sRouteRate')) $('sRouteRate').value=r.rate??(profile().transportRatePerMile||'2.50');
    if($('sRouteBase')) $('sRouteBase').value=r.base??(profile().transportBaseCharge||'0');
    updateTransportTotal();
  }
  setServiceItems((s.items&&s.items.length)?s.items:[{description:serviceTitle(s),qty:1,price:s.amount||0}]);
  updateServiceTotal();
}
function startServiceEdit(id){
  const s=state.services.find(x=>x.id===id);
  if(!s) return;
  state.editingServiceId=id;
  show('services');
  setTimeout(()=>{
    fillServiceForm(s);
    const btn=$('serviceSubmitBtn'); if(btn) btn.textContent='Actualizar servicio';
    const cancel=$('cancelServiceEdit'); if(cancel) cancel.classList.remove('hidden');
    const banner=$('serviceEditBanner'); if(banner){ banner.textContent=`Editando: ${serviceTitle(s)} · ${s.clientName||''}`; banner.classList.remove('hidden'); }
    openV2Form('serviceForm');
  },0);
}
function bindServiceProductivity(){
  const dup=$('duplicateLastService');
  if(dup) dup.onclick=()=>{
    const last=[...state.services].sort((a,b)=>String(b.createdAt?.seconds||b.date||'').localeCompare(String(a.createdAt?.seconds||a.date||'')))[0];
    if(!last) return alert('No hay servicios para duplicar.');
    if($('sClient')){$('sClient').value=last.clientId||'';syncClientCombo('sClient');}
    if($('sAsset')) $('sAsset').value=last.assetId||'';
    if($('sTeam')) $('sTeam').value=last.teamId||'';
    if($('sServiceType')) $('sServiceType').value=last.serviceType||serviceOptions()[0];
    if($('sTitle')) $('sTitle').value=serviceTitle(last);
    if($('sStatus')) $('sStatus').value='Pendiente';
    if($('sPriority')) $('sPriority').value=last.priority||'Normal';
    (last.fields||[]).forEach((v,n)=>{const el=$('sF'+n); if(el) el.value=v||'';});
    if(last.route){if($('sOrigin')) $('sOrigin').value=last.route.origin||'';if($('sDestination')) $('sDestination').value=last.route.destination||'';if($('sRouteMiles')) $('sRouteMiles').value=last.route.miles||'';if($('sRouteRate')) $('sRouteRate').value=last.route.rate||'';if($('sRouteBase')) $('sRouteBase').value=last.route.base||'';}
    setServiceItems((last.items||[]).map(it=>[it.description,it.qty,it.price]));
    updateTransportTotal();
  };
}
function serviceItemsText(s){
  const items = s.items || [];
  if(items.length) return items.map(it=>`${it.qty || 1} × ${it.description || 'Servicio'} · ${money(it.price || 0)}`).join('<br>');
  return (s.fields||[]).map(esc).join(' · ');
}
function limitText(c){const l=limit(c);return unlimited(l)?`${(state[c]||[]).length}/∞`:`${(state[c]||[]).length}/${l}`;}
function limits(){['clients','services','quotes','followups','team','assets','suppliers','supplierPayments','payroll','invoices','payments','cashflow'].forEach(c=>{const el=$(c+'Limit');if(el)el.textContent=`Uso: ${limitText(c)}`;});}


let currentDemoIndustry='';
async function addDemoRecord(col, data){
  return await addDoc(colPath(col), {...data, demo:true, demoIndustry:currentDemoIndustry, createdAt:serverTimestamp(), updatedAt:serverTimestamp()});
}
async function clearDemoData(industryId=''){
  if(!uid()) return;
  const demoCols = ['clients','services','quotes','followups','team','assets','suppliers','supplierPayments','payroll','payrollRetentions','purchases','invoices','payments','cashflow','planRequests'];
  const id=String(industryId||'').toLowerCase();
  for(const c of demoCols){
    const snap = await getDocs(colPath(c));
    await Promise.all(snap.docs.filter(d=>{
      const x=d.data()||{};
      const docIndustry=String(x.demoIndustry||x.industry||'').toLowerCase();
      const num=String(x.number||'').toLowerCase();
      if(!id) return x.demo===true || num.includes('demo');
      return (x.demo===true && docIndustry===id) || num.includes(`demo-${id}`);
    }).map(d=>deleteDoc(d.ref)));
  }
}
function demoTotals(items){
  const subtotal = serviceItemsTotal(items || []);
  const ivu = subtotal * taxRate();
  return {subtotal, ivu, total:subtotal+ivu, taxPercent:taxPercent()};
}
async function loadIndustryDemo(industryId){
  const demo = DEMOS[industryId];
  if(!demo) return alert('Demo no disponible.');
  currentDemoIndustry=industryId;
  const selectedPlan = currentPlanId();
  await setDoc(profRef(),{
    businessName:demo.business,
    slogan:demo.slogan,
    industry:industryId,
    primaryColor:demo.color,
    plan:selectedPlan,
    demoIndustryLoaded:industryId,
    demoLoadedAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  },{merge:true});

  const clients=[];
  for(const c of demo.clients){
    const ref=await addDemoRecord('clients',{name:c[0],phone:c[1],email:c[2],city:c[3],address:c[4]});
    clients.push({id:ref.id,name:c[0]});
  }
  const team=[];
  for(const t of demo.team){
    const ref=await addDemoRecord('team',{name:t[0],phone:t[1],rate:t[2],retention:t[3],role:t[4]});
    team.push({id:ref.id,name:t[0],rate:t[2]});
  }
  const assets=[];
  for(let i=0;i<demo.assets.length;i++){
    const a=demo.assets[i], c=clients[i%clients.length];
    const ref=await addDemoRecord('assets',{clientId:c.id,clientName:c.name,industry:industryId,name:a[0],category:a[1],location:a[2],status:a[3],value:a[4],date:today(),warranty:a[5],notes:a[6]});
    assets.push({id:ref.id,name:a[0],clientId:c.id,clientName:c.name});
  }
  const suppliers=[];
  for(const sp of demo.suppliers){
    const ref=await addDemoRecord('suppliers',{name:sp[0],phone:sp[1],email:sp[2],openingBalance:sp[3],fields:['Demo','Activo','30 días','']});
    suppliers.push({id:ref.id,name:sp[0],openingBalance:sp[3]});
  }
  for(let i=0;i<suppliers.length;i++){
    const sp=suppliers[i], subtotal=Math.round(Number(sp.openingBalance||0)*0.75*100)/100, tax=Math.round(subtotal*0.115*100)/100, total=subtotal+tax;
    await addDemoRecord('purchases',{supplierId:sp.id,supplierName:sp.name,date:daysAgo(14+i),dueDate:plusDays(10+i),concept:'Compra demo operacional',reference:`PO-DEMO-${industryId.toUpperCase()}-${String(i+1).padStart(3,'0')}`,number:`PO-DEMO-${industryId.toUpperCase()}-${String(i+1).padStart(3,'0')}`,subtotal,tax,total,status:i===0?'Parcial':'Pendiente',note:'Compra demo'});
  }
  const services=[];
  for(let i=0;i<demo.services.length;i++){
    const sv=demo.services[i], c=clients[i%clients.length], t=team[i%team.length], a=assets[i%assets.length];
    const demoRoute = industryId==='transport' ? [
      {origin:'San Juan, Puerto Rico',destination:'Caguas, Puerto Rico',miles:22.4,rate:Number(profile().transportRatePerMile||2.50),base:Number(profile().transportBaseCharge||0)},
      {origin:'Bayamón, Puerto Rico',destination:'Arecibo, Puerto Rico',miles:45.8,rate:Number(profile().transportRatePerMile||2.50),base:Number(profile().transportBaseCharge||0)},
      {origin:'Guaynabo, Puerto Rico',destination:'Ponce, Puerto Rico',miles:73.6,rate:Number(profile().transportRatePerMile||2.50),base:Number(profile().transportBaseCharge||0)}
    ][i%3] : null;
    if(demoRoute) demoRoute.total = demoRoute.base + (demoRoute.miles * demoRoute.rate);
    const ref=await addDemoRecord('services',{clientId:c.id,clientName:c.name,assetId:a.id,assetName:a.name,teamId:t.id,teamName:t.name,date:daysAgo(18-i*4),serviceType:sv[0],title:sv[2],amount:demoRoute?demoRoute.total:sv[1],items:sv[3],fields:industryId==='transport'?[sv[0],'Demo']: [sv[0],a.name,'Demo','Completado','Notas administrativas'],route:demoRoute});
    services.push({id:ref.id,clientId:c.id,clientName:c.name,title:sv[2],items:sv[3]});
  }
  const invoices=[];
  for(let i=0;i<services.length;i++){
    const sv=services[i], totals=demoTotals(sv.items), number=`INV-DEMO-${industryId.toUpperCase()}-${String(i+1).padStart(3,'0')}`;
    const ref=await addDemoRecord('invoices',{number,date:daysAgo(15-i*3),dueDate:plusDays(15-i*3),serviceId:sv.id,clientId:sv.clientId,clientName:sv.clientName,serviceTitle:sv.title,items:sv.items,fields:[],subtotal:totals.subtotal,ivu:totals.ivu,taxPercent:totals.taxPercent,total:totals.total,status:i===0?'Pagada':'Pendiente'});
    invoices.push({id:ref.id,number,total:totals.total});
  }
  for(let i=0;i<invoices.length;i++){
    const inv=invoices[i];
    const amount=i===0?inv.total:Math.round(inv.total*0.45*100)/100;
    await addDemoRecord('payments',{invoiceId:inv.id,invoiceNumber:inv.number,date:daysAgo(10-i*2),method:i===0?'Tarjeta':'ATH Móvil',amount,note:'Cobro demo'});
    await addDemoRecord('cashflow',{date:daysAgo(10-i*2),type:'Ingreso',concept:`Cobro ${inv.number}`,amount});
  }
  for(let i=0;i<suppliers.length;i++){
    const sp=suppliers[i], amount=Math.round(sp.openingBalance*0.55*100)/100;
    await addDemoRecord('supplierPayments',{supplierId:sp.id,supplierName:sp.name,date:daysAgo(7+i),method:'Transferencia',amount,note:'Pago demo suplidor'});
    await addDemoRecord('cashflow',{date:daysAgo(7+i),type:'Gasto',concept:`Pago suplidor ${sp.name}`,amount});
  }
  for(let i=0;i<team.length;i++){
    const gross=team[i].rate?320+i*80:0;
    if(gross>0){
      const deductions=Math.round(gross*0.05*100)/100, net=gross-deductions;
      await addDemoRecord('payroll',{teamId:team[i].id,teamName:team[i].name,date:daysAgo(5+i),period:'Semana demo',gross,bonus:0,retention:deductions,advance:0,deductions:0,totalDeductions:deductions,net,method:'ATH Móvil',note:'Pago demo'});
      await addDemoRecord('cashflow',{date:daysAgo(5+i),type:'Gasto',concept:`Nómina ${team[i].name}`,amount:net});
    }
  }
  currentDemoIndustry='';
  alert('Demo cargado.');
  show('dashboard');
}
async function cleanDemoFromSettings(){
  const id=profile().industry||'hvac';
  if(!confirm('¿Borrar demo?')) return;
  await clearDemoData(id);
  await setDoc(profRef(),{demoIndustryLoaded:'',demoLoadedAt:null,updatedAt:serverTimestamp()},{merge:true});
  alert('Demo borrado.');
}
function bindDemoSettings(){
  const load=$('loadDemoBtn'); if(load) load.onclick=async()=>{
    const id=profile().industry||'hvac';
    await clearDemoData(id);
    await loadIndustryDemo(id);
  };
  const clean=$('cleanDemoBtn'); if(clean) clean.onclick=cleanDemoFromSettings;
}


// ===== V67 IMPORTADOR MASIVO DE CONTACTOS =====
let clientImportRows=[];
function importKey(v){return String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');}
function firstImportValue(row,aliases){const keyed={};Object.entries(row||{}).forEach(([k,v])=>keyed[importKey(k)]=v);for(const alias of aliases){const v=keyed[importKey(alias)];if(v!==undefined&&v!==null&&String(v).trim()!=='')return String(v).trim();}return '';}
function splitImportTags(v){return String(v||'').split(/[,;|]/).map(x=>x.trim()).filter(Boolean).slice(0,20);}
function normalizeImportedClient(row){
  const name=firstImportValue(row,['name','nombre','full name','display name','first name','given name','company','organization','nombre completo']);
  const phone=firstImportValue(row,['phone','telefono','teléfono','mobile','movil','móvil','contact','contacto','phone 1 - value','primary phone']);
  const email=firstImportValue(row,['email','correo','e-mail','email 1 - value','primary email']);
  const city=firstImportValue(row,['city','municipio','ciudad','address 1 - city']);
  const address=firstImportValue(row,['address','direccion','dirección','addr','street','address 1 - formatted','address 1 - street']);
  const altName=firstImportValue(row,['altname','contacto alterno','secondary contact']);
  const altPhone=firstImportValue(row,['altphone','telefono alterno','phone 2 - value']);
  const altEmail=firstImportValue(row,['altemail','email alterno','email 2 - value']);
  const tags=splitImportTags(firstImportValue(row,['tags','etiquetas','group membership','categories','categoria','categoría']));
  const notes=firstImportValue(row,['notes','nota','notas','note','comments']);
  const status=firstImportValue(row,['status','estado']);
  return {name,phone,email,city,address,altName,altPhone,altEmail,tags,notes,status};
}
function parseDelimitedContacts(text){
  if(window.XLSX){const wb=XLSX.read(String(text||''),{type:'string'}),ws=wb.Sheets[wb.SheetNames[0]];return XLSX.utils.sheet_to_json(ws,{defval:''});}
  const lines=String(text||'').trim().split(/\r?\n/);if(!lines.length)return[];const d=lines[0].includes('\t')?'\t':',';const h=lines.shift().split(d);return lines.map(line=>Object.fromEntries(line.split(d).map((v,i)=>[h[i]||`col${i+1}`,v])));
}
function parseVcardContacts(text){return String(text||'').split(/END:VCARD/i).map(card=>{const get=(re)=>(card.match(re)||[])[1]||'';return {name:get(/\nFN[^:]*:([^\r\n]+)/i)||get(/\nN[^:]*:([^\r\n]+)/i).replace(/;/g,' '),phone:get(/\nTEL[^:]*:([^\r\n]+)/i),email:get(/\nEMAIL[^:]*:([^\r\n]+)/i),address:get(/\nADR[^:]*:([^\r\n]+)/i).replace(/;/g,' '),notes:get(/\nNOTE[^:]*:([^\r\n]+)/i)};}).filter(x=>x.name||x.phone||x.email);}
async function parseClientImportFile(file){
  const ext=(file.name.split('.').pop()||'').toLowerCase();
  if(['xlsx','xls'].includes(ext)){const buf=await file.arrayBuffer(),wb=XLSX.read(buf,{type:'array'}),ws=wb.Sheets[wb.SheetNames[0]];return XLSX.utils.sheet_to_json(ws,{defval:''});}
  const text=await file.text();
  if(ext==='json'){const j=JSON.parse(text);return Array.isArray(j)?j:(j.db?.clients||j.data?.clients||j.clients||[]);}
  if(ext==='vcf')return parseVcardContacts(text);
  return parseDelimitedContacts(text);
}
function clientDuplicate(row){const phone=String(row.phone||'').replace(/\D/g,''),email=String(row.email||'').trim().toLowerCase(),name=String(row.name||'').trim().toLowerCase();return state.clients.find(c=>(phone&&String(c.phone||'').replace(/\D/g,'')===phone)||(email&&String(c.email||'').trim().toLowerCase()===email)||(name&&String(c.name||'').trim().toLowerCase()===name));}
function renderClientImportPreview(raw){
  clientImportRows=(raw||[]).map(normalizeImportedClient).filter(x=>x.name||x.phone||x.email);
  const preview=$('clientImportPreview'),summary=$('clientImportSummary'),commit=$('commitClientImport');if(!preview||!summary||!commit)return;
  const dup=clientImportRows.filter(clientDuplicate).length,invalid=clientImportRows.filter(x=>!x.name).length;
  summary.textContent=`${clientImportRows.length} contactos detectados · ${dup} posibles duplicados · ${invalid} sin nombre.`;
  preview.innerHTML=table(['Nombre','Teléfono','Email','Municipio','Resultado'],clientImportRows.slice(0,25).map(r=>`<tr><td>${esc(r.name||'Sin nombre')}</td><td>${esc(r.phone)}</td><td>${esc(r.email)}</td><td>${esc(r.city)}</td><td>${clientDuplicate(r)?'<span class="tag">Duplicado</span>':'<span class="status-chip">Nuevo</span>'}</td></tr>`))+(clientImportRows.length>25?`<p class="muted">Vista previa de 25 de ${clientImportRows.length} contactos.</p>`:'');
  commit.disabled=!clientImportRows.length;
}
async function commitClientImport(){
  if(!clientImportRows.length)return;const mode=$('clientImportMode')?.value||'skip';const created=[],updated=[];let skipped=0,failed=0;
  $('commitClientImport').disabled=true;$('clientImportSummary').textContent='Importando contactos...';
  for(const row of clientImportRows){
    try{if(!row.name){skipped++;continue;}const duplicate=clientDuplicate(row);const data={...row,tags:row.tags||[],importedAt:new Date().toISOString(),importSource:'bulk-contact-import'};
      if(duplicate&&mode==='skip'){skipped++;continue;}
      if(duplicate&&mode==='update'){await updateDoc(docPath('clients',duplicate.id),{...data,updatedAt:serverTimestamp()});updated.push(duplicate.id);continue;}
      const ref=await add('clients',data);if(ref?.id)created.push(ref.id);else failed++;
    }catch(e){console.error('Import contact',e);failed++;}
  }
  localStorage.setItem('nexusLastClientImport',JSON.stringify({created,updated,at:new Date().toISOString()}));
  clientImportRows=[];$('clientImportPreview').innerHTML='';$('commitClientImport').disabled=true;$('clientImportSummary').textContent=`Importación completada: ${created.length} creados, ${updated.length} actualizados, ${skipped} omitidos, ${failed} con error.`;
}
async function undoLastClientImport(){
  const last=JSON.parse(localStorage.getItem('nexusLastClientImport')||'null');if(!last?.created?.length){alert('No hay una importación reciente que se pueda deshacer.');return;}if(!confirm(`¿Eliminar ${last.created.length} contactos creados en la última importación? Los contactos actualizados no se eliminarán.`))return;
  for(const id of last.created){try{await deleteDoc(docPath('clients',id));}catch(e){console.error(e);}}
  localStorage.removeItem('nexusLastClientImport');alert('Última importación deshecha.');
}
function bindClientImporter(){
  const read=$('readClientImport'),analyze=$('analyzeClientPaste'),commit=$('commitClientImport'),undo=$('undoClientImport');
  if(read)read.onclick=async()=>{const file=$('clientImportFile')?.files?.[0];if(!file){alert('Selecciona un archivo.');return;}try{renderClientImportPreview(await parseClientImportFile(file));}catch(e){alert('No se pudo leer el archivo: '+(e.message||e));}};
  if(analyze)analyze.onclick=()=>{const text=$('clientImportPaste')?.value||'';if(!text.trim()){alert('Pega contactos o filas desde Excel.');return;}try{renderClientImportPreview(text.includes('BEGIN:VCARD')?parseVcardContacts(text):parseDelimitedContacts(text));}catch(e){alert('No se pudo analizar el texto: '+(e.message||e));}};
  if(commit)commit.onclick=commitClientImport;if(undo)undo.onclick=undoLastClientImport;
}

function forms(){const i=industry();
  $('clientsTitle').textContent=i.clients;$('servicesTitle').textContent=i.services;if($('quotesTitle'))$('quotesTitle').textContent='Cotizaciones Pro';if($('followupsTitle'))$('followupsTitle').textContent='Seguimiento';$('teamTitle').textContent=i.team;$('assetsTitle').textContent=i.assets;$('payrollTitle').textContent=i.payroll;$('suppliersTitle').textContent=i.suppliers;$('supplierPaymentsTitle').textContent=i.supplierPayments;
  $('clientForm').innerHTML=input('Nombre','cName')+input('Teléfono','cPhone')+input('Email','cEmail')+input('Municipio','cCity')+input('Dirección completa','cAddress','text','','wide')+input('Referencia / instrucciones de acceso','cAccessNotes','text','','wide')+input('Enlace GPS opcional','cGpsUrl','url','','wide')+input('Contacto alterno','cAltName')+input('Tel. alterno','cAltPhone')+input('Email alterno','cAltEmail')+clientTagsSelectHtml('cTags','VIP')+input('Notas administrativas','cNotes','text','','wide')+'<button class="primary" type="submit">Guardar</button>';
  $('serviceForm').innerHTML=searchableClientSelect(i.client,'sClient')+select(isGrooming()?'Mascota':'Activo relacionado','sAsset',[{value:'',label:isGrooming()?'Selecciona mascota':'Sin activo'}].concat(state.assets.filter(a=>!isGrooming()||a.category==='Mascota').map(a=>({value:a.id,label:assetLabel(a)}))),'')+select(i.team,'sTeam',[{value:'',label:'Sin asignar'}].concat(state.team.map(t=>({value:t.id,label:t.name+(t.status==='Inactivo'?' · Inactivo':'')}))))+input('Fecha','sDate','date',today())+select('Estado','sStatus',[{value:'Pendiente',label:'Pendiente'},{value:'En proceso',label:'En proceso'},{value:'Completado',label:'Completado'},{value:'Facturado',label:'Facturado'}],'Pendiente')+select('Prioridad','sPriority',[{value:'Normal',label:'Normal'},{value:'Alta',label:'Alta'},{value:'Urgente',label:'Urgente'}],'Normal')+select('Servicio','sServiceType',serviceOptions().map(x=>({value:x,label:x})))+input('Descripción principal','sTitle','text','','wide')+input('Importe del servicio','sAmount','number')+input('Hora programada','sScheduledTime','time')+input('Dirección del trabajo (opcional)','sWorkAddress','text','','wide')+input('Instrucciones para el empleado','sInstructions','text','','wide')+transportRouteFormHtml()+i.serviceFields.map((f,n)=>input(f,'sF'+n,'text','','wide')).join('')+`<div id="serviceEditBanner" class="wide edit-banner hidden"></div><div class="wide service-lines-card"><div class="line-head"><div><b>Partidas</b></div><strong id="sItemsTotal">$0.00</strong></div><div id="serviceItemsBox">${itemRowsHtml()}</div><button id="addServiceLine" class="ghost" type="button">+ Añadir servicio</button></div><div class="wide form-actions"><button id="serviceSubmitBtn" class="primary" type="submit">Guardar</button><button id="cancelServiceEdit" class="ghost hidden" type="button">Cancelar edición</button></div>`;
  if($('quoteForm')) $('quoteForm').innerHTML=searchableClientSelect(i.client,'qClient')+select(isGrooming()?'Mascota':'Activo relacionado','qAsset',[{value:'',label:isGrooming()?'Selecciona mascota':'Sin activo'}].concat(state.assets.filter(a=>!isGrooming()||a.category==='Mascota').map(a=>({value:a.id,label:assetLabel(a)}))),'')+select(i.team,'qTeam',[{value:'',label:'Sin asignar'}].concat(state.team.map(t=>({value:t.id,label:t.name}))))+input('Fecha','qDate','date',today())+input('Válida hasta','qValid','date',plusDays(15))+select('Estado','qStatus',['Borrador','Enviada','Aprobada','Rechazada','Convertida'].map(x=>({value:x,label:x})),'Borrador')+select('Prioridad','qPriority',['Normal','Alta','Urgente'].map(x=>({value:x,label:x})),'Normal')+select('Servicio','qServiceType',serviceOptions().map(x=>({value:x,label:x})))+input('Descripción profesional','qTitle','text','','wide')+input('Notas','qNotes','text','','wide')+input('Términos','qTerms','text','Precios válidos hasta la fecha indicada. Aprobación requerida para iniciar servicio.','wide')+`<div id="quoteEditBanner" class="wide edit-banner hidden"></div><div class="wide service-lines-card quote-lines-card"><div class="line-head"><div><b>Partidas de cotización</b><small class="muted">Servicio, materiales, mano de obra y extras.</small></div><strong id="qItemsTotal">$0.00</strong></div><div id="quoteItemsBox">${itemRowsHtml()}</div><button id="addQuoteLine" class="ghost" type="button">+ Añadir partida</button></div><div class="wide form-actions"><button id="quoteSubmitBtn" class="primary" type="submit">Guardar cotización</button><button id="cancelQuoteEdit" class="ghost hidden" type="button">Cancelar edición</button></div>`;
  $('teamForm').innerHTML=input('Nombre','tName')+input('Teléfono','tPhone')+input('Email','tEmail')+input('Identificación personal ID','tPersonalId')+input('Seguro Social','tSsn','text','','','')+input('Licencia de conducir','tDriverLicense')+select('Vehículo asignado','tAssignedVehicle',[{value:'',label:'Sin vehículo'}].concat(vehicleAssetOptions().map(a=>({value:a.id,label:assetLabel(a)}))))+input('Puesto / Rol','tRole')+select('Estado','tStatus',['Activo','Inactivo','Contratista'].map(x=>({value:x,label:x})))+input('Salario base','tSalary','number','0')+input('% Comisión','tRate','number','0')+input('% Retención','tRetention','number','0')+input('Fecha ingreso','tStart','date',today())+'<button class="primary" type="submit">Guardar</button>';
  $('assetForm').innerHTML=isGrooming()?groomingAssetForm():select('Cliente asignado','aClient',[{value:'',label:'Sin cliente'}].concat(state.clients.map(c=>({value:c.id,label:c.name}))))+input('Nombre del activo','aName')+select('Categoría','aCategory',['Equipo','Vehículo','Herramienta','Mobiliario','Infraestructura','Tecnología','Inventario Especial','Otro'].map(x=>({value:x,label:x})))+input('Marca','aBrand')+input('Modelo','aModel')+input('Número de serie','aSerial')+input('Ubicación','aLocation')+select('Estado','aStatus',['Activo','En uso','En garantía','Requiere mantenimiento','Fuera de servicio','Inactivo','Baja'].map(x=>({value:x,label:x})))+input('Valor estimado','aValue','number')+input('Fecha de registro','aDate','date',today())+input('Fecha de compra','aPurchaseDate','date')+input('Caducidad del activo/documento','aExpiration','date')+input('Vencimiento de garantía','aWarrantyExpiration','date')+input('Próximo mantenimiento','aNextMaintenance','date')+input('Garantía / vigencia','aWarranty','text','','wide')+input('Notas administrativas','aNotes','text','','wide')+'<button class="primary" type="submit">Guardar activo</button>';
  $('supplierForm').innerHTML=input('Nombre suplidor','supName')+input('Teléfono','supPhone')+input('WhatsApp','supWhatsapp')+input('Email','supEmail')+input('Contacto','supContact')+input('Categoría','supCategory')+input('Límite crédito','supCredit','number','0')+input('Balance inicial / deuda','supOpening','number','0')+i.supplierFields.map((f,n)=>input(f,'supF'+n,'text','','wide')).join('')+'<button class="primary" type="submit">Guardar suplidor</button>';
  renderPaymentWizard($('supplierPaymentForm'),true);
  $('payrollForm').innerHTML=select(i.team,'prTeam',state.team.map(t=>({value:t.id,label:`${t.name} · balance ${money(teamBalance(t.id))} · ret. ${money(teamRetention(t.id))}`})))+input('Fecha','prDate','date',today())+input('Periodo','prPeriod','text')+input('Horas','prHours','number','0')+input('Horas extra','prOvertime','number','0')+input('Bruto','prGross','number')+input('Bonos / comisiones','prBonus','number','0')+input('Retenciones','prRetention','number','0')+select('Tipo retención','prRetentionType',retentionTypeOptions().map(x=>({value:x,label:x})))+input('Entidad / destino retención','prRetentionDest','text','Departamento de Hacienda')+input('Fecha límite retención','prRetentionDue','date',plusDays(15))+input('Adelantos','prAdvance','number','0')+input('Otros descuentos','prDeductions','number','0')+select('Método','prMethod',['ATH Móvil','Transferencia','Cheque','Efectivo','Tarjeta'].map(x=>({value:x,label:x})))+input('Nota','prNote','text','','wide')+'<button class="primary" type="submit">Registrar pago de nómina</button>';
  $('purchaseForm').innerHTML=purchaseOrderBaseFields();
  renderPaymentWizard($('paymentForm'),false);
  $('cashForm').innerHTML=input('Fecha','xDate','date',today())+select('Tipo','xType',[{value:'Ingreso',label:'Ingreso'},{value:'Gasto',label:'Gasto'}])+input('Concepto','xConcept')+input('Monto','xAmount','number')+'<button class="primary" type="submit">Guardar movimiento</button>';
  const p=profile();$('settingsForm').innerHTML=`<div><label>${T('Industria')}</label><select id="set_industry">${Object.entries(INDUSTRIES).map(([id,x])=>`<option value="${id}" ${p.industry===id?'selected':''}>${T(x.name)}</option>`).join('')}</select></div><div><label>${T('Idioma')}</label><select id="set_language"><option value="es" ${(p.language||'es')==='es'?'selected':''}>Español</option><option value="en" ${(p.language||'es')==='en'?'selected':''}>English</option></select></div><div><label>${T('Plan activo')}</label><input value="${esc(activePlanName())}" disabled></div><div><label>Estado</label><input value="${esc(planRequestStatusText())}" disabled></div><div class="wide"><label>Servicios de esta industria</label><textarea id="set_services" rows="5" placeholder="Un servicio por línea">${esc(serviceOptions().join('\n'))}</textarea></div>`+input('Nombre comercial','set_businessName','text',p.businessName)+input('Eslogan','set_slogan','text',p.slogan)+input('Teléfono','set_phone','text',p.phone)+input('WhatsApp','set_whatsapp','text',p.whatsapp)+input('Email','set_email','text',p.email)+input('Website','set_web','text',p.web)+input('Dirección','set_address','text',p.address,'wide')+input('Registro comerciante','set_merchant','text',p.merchant)+input('Representante','set_representative','text',p.representative)+input('IVU %','set_tax','number',p.tax)+input('Meta diaria','set_dailyGoal','number',p.dailyGoal||'1000')+(p.industry==='transport'?input('Tarifa por milla','set_transportRatePerMile','number',p.transportRatePerMile||'2.50')+input('Cargo base ruta','set_transportBaseCharge','number',p.transportBaseCharge||'0'):'')+input('Color primario','set_primaryColor','color',p.primaryColor)+input('Color secundario','set_secondaryColor','color',p.secondaryColor)+`<div><label>Logo Dashboard</label><input id="set_logoDashboard" type="file" accept="image/*"><small class="muted">Actual: ${p.logoDashboard?'cargado':'sin logo'}</small></div><div><label>Logo PDF</label><input id="set_logoPdf" type="file" accept="image/*"><small class="muted">Actual: ${p.logoPdf?'cargado':'sin logo'}</small></div><div><label>Favicon</label><input id="set_favicon" type="file" accept="image/*"><small class="muted">Actual: ${p.favicon?'cargado':'sin favicon'}</small></div><div><label>Firma digital</label><input id="set_signature" type="file" accept="image/*"><small class="muted">Actual: ${p.signature?'cargada':'sin firma'}</small></div><div class="wide data-settings calendar-settings"><h3>Calendario y agenda</h3><p class="muted">Selecciona el calendario activo. El Dashboard y los mensajes de Seguimiento usarán este enlace automáticamente.</p><div class="form-grid"><div><label>Proveedor activo</label><select id="set_calendarProvider"><option value="confirmafy" ${(p.calendarProvider||'confirmafy')==='confirmafy'?'selected':''}>Confirmafy</option><option value="google" ${(p.calendarProvider||'confirmafy')==='google'?'selected':''}>Google Calendar</option></select></div><div><label>Enlace de Confirmafy</label><input id="set_confirmafyCalendarUrl" type="url" value="${esc(p.confirmafyCalendarUrl||OASIS_BOOKING_URL)}" placeholder="https://confirmafy.com/..."></div><div class="wide"><label>Enlace de Google Calendar</label><input id="set_googleCalendarUrl" type="url" value="${esc(p.googleCalendarUrl||'')}" placeholder="https://calendar.google.com/..."></div><div class="wide"><button id="testCalendarBtn" type="button">Abrir calendario configurado</button></div></div></div><div class="wide data-settings"><h3>Importar / Exportar</h3><p class="muted">Herramientas de respaldo, importación y mantenimiento de data. No elimina funciones del sistema.</p><div class="demo-buttons"><button id="exportBackupBtn" type="button">Exportar backup JSON</button><label class="file-action">Importar JSON<input id="importDataFile" type="file" accept="application/json,.json" hidden></label></div><small id="importDataStatus" class="muted"></small></div><div class="wide danger-zone"><h3>Zona peligrosa</h3><p class="muted">Borra toda la data de esta cuenta en Firebase. No borra el código ni la app publicada.</p><button id="wipeAllDataBtn" type="button" class="danger">Borrar toda la data de la app</button></div><div class="wide demo-settings"><h3>Demo</h3><div class="demo-buttons"><button id="loadDemoBtn" type="button" class="primary">Cargar demo</button><button id="cleanDemoBtn" type="button" class="danger">Borrar demo</button></div></div>`;
  limits();
  bindDemoSettings();
  $('set_industry').onchange=()=>{const id=$('set_industry').value;const custom=profile().customServices?.[id];$('set_services').value=(custom?.length?custom:defaultServiceOptions(id)).join('\n');};
  bindClientImporter();
  bindDataSettings();
  const testCalendarBtn=$('testCalendarBtn'); if(testCalendarBtn) testCalendarBtn.onclick=()=>{const provider=$('set_calendarProvider')?.value||'confirmafy';const url=provider==='google'?$('set_googleCalendarUrl')?.value:$('set_confirmafyCalendarUrl')?.value;if(!String(url||'').trim()){alert('Escribe el enlace del calendario seleccionado.');return;}window.open(String(url).trim(),'_blank','noopener');};
}

function renderModernHome(){
  const now=new Date();
  const hour=now.getHours();
  const greeting=hour<12?'Buenos días':hour<18?'Buenas tardes':'Buenas noches';
  const p=profile();
  const q=quoteSummary();
  const receivable=state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada').reduce((sum,inv)=>sum+invoiceBalance(inv),0);
  const servicesToday=state.services.filter(s=>String(s.date||'')===today()).length;
  const clientCount=state.clients.length;

  const g=$('modernHomeGreeting');
  if(g) g.textContent=`${greeting}, ${p.businessName||'bienvenido'}`;
  const sub=$('modernHomeSubtitle');
  if(sub) sub.textContent='Tu negocio, organizado en un solo lugar.';
  const day=$('modernHomeDay');
  if(day) day.textContent=now.toLocaleDateString('es-PR',{weekday:'long'}).replace(/^./,c=>c.toUpperCase());
  const date=$('modernHomeDate');
  if(date) date.textContent=now.toLocaleDateString('es-PR',{day:'numeric',month:'long',year:'numeric'});

  if($('modernStatClients')) $('modernStatClients').textContent=clientCount;
  if($('modernStatServices')) $('modernStatServices').textContent=servicesToday;
  if($('modernStatQuotes')) $('modernStatQuotes').textContent=q.open;
  if($('modernStatReceivable')) $('modernStatReceivable').textContent=money(receivable);

  const pending=[];
  const overdue=state.invoices.filter(inv=>invoiceBalance(inv)>0 && invoiceStatus(inv)==='Vencida');
  if(overdue.length) pending.push({icon:'!',title:`${overdue.length} factura${overdue.length===1?'':'s'} vencida${overdue.length===1?'':'s'}`,text:money(overdue.reduce((sum,inv)=>sum+invoiceBalance(inv),0)),view:'billing'});
  if(q.approved) pending.push({icon:'✓',title:`${q.approved} cotización${q.approved===1?'':'es'} aprobada${q.approved===1?'':'s'}`,text:'Lista para convertir',view:'quotes'});
  if(servicesToday) pending.push({icon:'•',title:`${servicesToday} servicio${servicesToday===1?'':'s'} para hoy`,text:'Ver agenda de trabajo',view:'services'});
  const follow=(state.followups||[]).filter(x=>!['Completado','Cancelado'].includes(followupStatus(x)) && String(x.dueDate||'')<=plusDays(3));
  if(follow.length) pending.push({icon:'↻',title:`${follow.length} seguimiento${follow.length===1?'':'s'} próximo${follow.length===1?'':'s'}`,text:'Revisar clientes',view:'followups'});

  const box=$('modernHomePending');
  if(box){
    box.innerHTML=pending.length?pending.slice(0,4).map(x=>`<button type="button" class="school-pending-item" data-modern-home-view="${esc(x.view)}"><span class="school-pending-icon">${esc(x.icon)}</span><span><b>${esc(x.title)}</b><small>${esc(x.text)}</small></span><i>›</i></button>`).join(''):'<div class="school-empty"><span>✓</span><b>Todo al día</b><small>No hay nada urgente que atender ahora.</small></div>';
  }

  document.querySelectorAll('[data-modern-home-view]').forEach(b=>b.onclick=()=>{
    const view=b.dataset.modernHomeView;
    if(view==='billing'){state.billingFilter='receivable';}
    show(view);
  });
}

function kpis(){
  const billed=sum(state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada'),'total'), collected=sum(recordedPayments(),'amount'), expenses=state.cashflow.filter(x=>x.type==='Gasto').reduce((a,x)=>a+Number(x.amount||0),0), payroll=sum(state.payroll,'net'), supp=sum(state.supplierPayments,'amount');
  const balances=state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada').reduce((a,inv)=>a+invoiceBalance(inv),0);
  const todayServices=state.services.filter(s=>s.date===today()).length;
  const completed=state.services.filter(s=>String(s.status||'').toLowerCase()==='completado').length;
  const ops=operationalSummary();
  const q=quoteSummary();
  const kpiCards=[
    {a:'Servicios hoy',b:todayServices,view:'services'},
    {a:'Cotizaciones abiertas',b:q.open,view:'quotes'},
    {a:'Por cobrar',b:money(balances),view:'billing',filter:'receivable'},
    {a:'Caja neta',b:money(cashCurrentBalance()),view:'cashflow'}
  ];
  $('kpis').innerHTML=kpiCards.map(x=>`<button type="button" class="kpi kpi-action" data-kpi-view="${esc(x.view)}" data-kpi-filter="${esc(x.filter||'')}"><span>${T(x.a)}</span><strong>${x.b}</strong><small>Ver acción</small></button>`).join('')+`<button type="button" class="kpi kpi-action calendar-kpi" id="dashboardCalendarBtn"><span>Calendario</span><strong>${esc(configuredCalendarLabel())}</strong><small>Ver calendario configurado</small></button>`;
  document.querySelectorAll('[data-kpi-view]').forEach(b=>b.onclick=()=>openDashboardAction(b.dataset.kpiView,b.dataset.kpiFilter||''));
  const dashboardCalendarBtn=$('dashboardCalendarBtn'); if(dashboardCalendarBtn) dashboardCalendarBtn.onclick=openConfiguredCalendar;
  const alerts=dashboardAlerts();
  if($('alertList')) $('alertList').innerHTML=alerts.length?alerts.map(x=>`<div class="alert-item">${esc(x)}</div>`).join(''):'<p class="muted">Sin alertas.</p>';
  if($('planExperience')) $('planExperience').innerHTML=isTopPlan()?`<div class="experience enterprise-active"><b>👑 Plan Enterprise Activo</b><span>${plan().features.map(T).join(' · ')}</span><div class="quota"><i style="width:100%"></i></div><small>Todos los módulos y límites están desbloqueados.</small></div>`:`<div class="experience"><b>${plan().badge}: ${plan().name}</b><span>${plan().features.map(T).join(' · ')}</span><div class="quota"><i style="width:${Math.min(100,(state.clients.length/(unlimited(limit('clients'))?Math.max(1,state.clients.length):limit('clients')))*100)}%"></i></div><button id="upgradeBtn" type="button">${T('Ver planes')}</button></div>`;
  $('upgradeBtn')&&($('upgradeBtn').onclick=()=>show('plans'));
  controlCenter();
}


function invoiceMatchesBillingFilter(inv){
  const st=invoiceStatus(inv);
  const bal=invoiceBalance(inv);
  const filter=state.billingFilter||'all';
  if(filter==='receivable') return bal>0 && st!=='Cancelada';
  if(filter==='overdue') return st==='Vencida';
  if(filter==='paid') return st==='Pagada';
  if(filter==='pending') return ['Pendiente','Vencida','Parcial'].includes(st) && bal>0;
  if(filter==='partial') return st==='Parcial';
  if(filter==='cancelled') return st==='Cancelada';
  return true;
}
function filteredBillingInvoices(){
  const q=String(state.billingSearch||'').toLowerCase().trim();
  return (state.invoices||[]).filter(inv=>{
    if(!invoiceMatchesBillingFilter(inv)) return false;
    if(!q) return true;
    const hay=[inv.number,inv.clientName,inv.serviceTitle,inv.quoteNumber,inv.status,inv.dueDate,inv.date]
      .map(x=>String(x||'').toLowerCase()).join(' ');
    return hay.includes(q);
  }).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')) || String(b.number||'').localeCompare(String(a.number||'')));
}
function renderClientBillingRank(){
  const panel=$('clientBillingRank');
  if(!panel)return;
  const yearSelect=$('clientBillingYear');
  const orderSelect=$('clientBillingOrder');
  const currentYear=cashDate(new Date()).slice(0,4);
  const year=yearSelect.value||currentYear;
  const years=billingRankYears(state.invoices,state.payments,currentYear);
  yearSelect.innerHTML=years.map(value=>`<option value="${value}">${value}</option>`).join('');
  yearSelect.value=years.includes(year)?year:currentYear;
  const draw=()=>{
    const rows=customerBillingRank(state,yearSelect.value,orderSelect.value);
    const box=$('clientBillingRankRows');
    if(!rows.length){box.innerHTML='<p>Sin facturas ni cobros registrados para este año.</p>';return;}
    const billed=rows.reduce((total,row)=>total+row.billed,0);
    const collected=rows.reduce((total,row)=>total+row.collected,0);
    const count=rows.reduce((total,row)=>total+row.count,0);
    box.innerHTML=`<table><thead><tr><th>Puesto</th><th>Cliente</th><th>Facturas</th><th>Total facturado</th><th>Total cobrado</th></tr></thead>
      <tbody>${rows.map((row,index)=>`<tr><td>${index+1}</td><td>${esc(row.name)}${row.unlinked?' <small class="muted">(sin expediente vinculado)</small>':''}</td><td>${row.count}</td><td>${money(row.billed/100)}</td><td>${money(row.collected/100)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="2">Gran total</th><td>${count}</td><td>${money(billed/100)}</td><td>${money(collected/100)}</td></tr></tfoot></table>`;
  };
  yearSelect.onchange=orderSelect.onchange=draw;
  panel.ontoggle=()=>{if(panel.open)draw();};
  if(panel.open)draw();
}
function renderBillingTable(){
  renderClientBillingRank();
  const box=$('invoiceTable'); if(!box) return;
  const rows=filteredBillingInvoices();
  const allCount=(state.invoices||[]).length;
  const receivableTotal=rows.reduce((a,inv)=>a+invoiceBalance(inv),0);
  box.innerHTML=`<div class="billing-tools card-lite">
    <div class="toolbar">
      <input id="billingSearch" type="search" placeholder="Buscar por cliente, número de factura o servicio..." value="${esc(state.billingSearch||'')}">
      <select id="billingFilter">
        <option value="all" ${(state.billingFilter||'all')==='all'?'selected':''}>Todas</option>
        <option value="receivable" ${state.billingFilter==='receivable'?'selected':''}>Por cobrar</option>
        <option value="overdue" ${state.billingFilter==='overdue'?'selected':''}>Vencidas</option>
        <option value="pending" ${state.billingFilter==='pending'?'selected':''}>Pendientes</option>
        <option value="partial" ${state.billingFilter==='partial'?'selected':''}>Parciales</option>
        <option value="paid" ${state.billingFilter==='paid'?'selected':''}>Pagadas</option>
        <option value="cancelled" ${state.billingFilter==='cancelled'?'selected':''}>Canceladas</option>
      </select>
      <button id="clearBillingFilter" type="button">Limpiar</button>
    </div>
    <small class="muted">Mostrando ${rows.length} de ${allCount} facturas · Balance filtrado ${money(receivableTotal)}</small>
  </div>`+
  table(['Factura','Cliente','Vence','Total','Pagado','Balance','Estado','Acción'],rows.map(inv=>{const bal=invoiceBalance(inv),paid=invoicePaid(inv),st=invoiceStatus(inv);return `<tr><td><b>${esc(inv.number)}</b><br><small class="muted">${inv.printedAt ? 'Impresa' : 'Sin impresión registrada'}</small><br><span class="muted">${esc(inv.serviceTitle||'')}</span></td><td>${esc(inv.clientName)}</td><td>${esc(inv.dueDate||'—')}</td><td>${money(inv.total)}</td><td>${money(paid)}</td><td><b>${money(bal)}</b></td><td>${statusChip(st)}</td><td><div class="actions">${bal>0 && st!=='Cancelada'?`<button class="primary" data-collect-inv="${inv.id}" type="button">Cobrar</button>`:'' }<button data-prev-inv="${inv.id}" type="button">PDF</button><button data-dup-inv="${inv.id}" type="button">Duplicar</button>${st!=='Cancelada'?`<button class="danger" data-cancel-inv="${inv.id}" type="button">Cancelar</button>`:''}${action('invoices',inv.id)}</div></td></tr>`;}));
  const q=$('billingSearch'), f=$('billingFilter'), c=$('clearBillingFilter');
  if(q) q.oninput=()=>{state.billingSearch=q.value;renderBillingTable();setTimeout(()=>{$('billingSearch')?.focus(); const el=$('billingSearch'); if(el) el.setSelectionRange(el.value.length,el.value.length);},0);};
  if(f) f.onchange=()=>{state.billingFilter=f.value;renderBillingTable();};
  if(c) c.onclick=clearBillingFilter;
  document.querySelectorAll('[data-collect-inv]').forEach(b=>b.onclick=()=>collectInvoice(b.dataset.collectInv));
  document.querySelectorAll('[data-prev-inv]').forEach(b=>b.onclick=()=>previewInvoice(b.dataset.prevInv));
  document.querySelectorAll('[data-dup-inv]').forEach(b=>b.onclick=()=>duplicateInvoice(b.dataset.dupInv));
  document.querySelectorAll('[data-cancel-inv]').forEach(b=>b.onclick=()=>cancelInvoice(b.dataset.cancelInv));
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>remove(...b.dataset.del.split(':')));
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editRecord(...b.dataset.edit.split(':')));
}


function renderQuotesTable(){
  const box=$('quotesTable'); if(!box) return;
  box.innerHTML=table(['Cotización','Cliente','Válida','Total','Estado','Acción'],state.quotes.map(q=>{const t=quoteTotals(q), st=quoteStatus(q);return `<tr><td><b>${esc(q.number||'')}</b><br><span class="muted">${esc(q.title||q.serviceType||'')}</span></td><td>${esc(q.clientName||'')}</td><td>${esc(q.validUntil||'—')}</td><td>${money(t.total)}</td><td>${statusChip(st)}</td><td><div class="actions"><button type="button" data-contract-quote="${esc(q.id)}">Crear contrato de servicio</button><button data-prev-quote="${q.id}" type="button">Preview</button><button data-edit-quote="${q.id}" type="button">Editar</button>${quoteCanInvoice(q)?`<button data-invoice-quote="${q.id}" type="button">Factura</button>`:''}${quoteCanConvert(q)?`<button data-convert-quote="${q.id}" type="button">Servicio</button>`:''}<button class="danger" data-del="quotes:${q.id}" type="button">Borrar</button></div></td></tr>`;}));
  document.querySelectorAll('[data-prev-quote]').forEach(b=>b.onclick=()=>previewQuote(b.dataset.prevQuote));
  document.querySelectorAll('[data-edit-quote]').forEach(b=>b.onclick=()=>editQuoteRecord(b.dataset.editQuote));
  document.querySelectorAll('[data-convert-quote]').forEach(b=>b.onclick=()=>convertQuoteToService(b.dataset.convertQuote));
  document.querySelectorAll('[data-invoice-quote]').forEach(b=>b.onclick=()=>convertQuoteToInvoice(b.dataset.invoiceQuote));
}
async function convertQuoteToService(id){
  const q=state.quotes.find(x=>x.id===id); if(!q)return;
  if(!quoteCanConvert(q)) return alert('Esta cotización ya fue convertida o no está disponible.');
  if(!canCreate('services')){alert('Límite de servicios alcanzado.');show('plans');return;}
  const t=quoteTotals(q);
  const ref=await add('services',{clientId:q.clientId||'',clientName:q.clientName||'',assetId:q.assetId||'',assetName:q.assetName||'',teamId:q.teamId||'',teamName:q.teamName||'',date:today(),status:'Pendiente',priority:q.priority||'Normal',serviceType:q.serviceType||'',title:q.title||q.serviceType||'Servicio aprobado',amount:t.subtotal,items:quoteItemsFallback(q),fields:q.fields||[],quoteId:q.id,quoteNumber:q.number||''});
  if(ref?.id) await updateDoc(docPath('quotes',id),{status:'Convertida',convertedServiceId:ref.id,approvedAt:q.approvedAt||today(),updatedAt:serverTimestamp()});
  show('services');
}
async function convertQuoteToInvoice(id){
  const q=state.quotes.find(x=>x.id===id); if(!q)return;
  if(!quoteCanInvoice(q)) return alert('Esta cotización ya tiene factura o no está disponible.');
  if(!canCreate('invoices')){alert('Límite de facturas alcanzado.');show('plans');return;}
  const existing=state.invoices.find(inv=>inv.quoteId===q.id || inv.quoteNumber===q.number);
  if(existing){
    await updateDoc(docPath('quotes',id),{status:'Convertida',convertedInvoiceId:existing.id,updatedAt:serverTimestamp()});
    show('billing');
    alert('Esta cotización ya tenía factura. Te llevé a Facturación.');
    return;
  }
  const items=await classifyInvoiceLabor(quoteItemsFallback(q),esc,money);
  if(!items)return;
  const t=quoteTotals(q),owner=uid(),date=today();
  const revision=row=>row.updatedAt?.seconds!==undefined?row.updatedAt.seconds+':'+(row.updatedAt.nanoseconds||0):String(row.updatedAt||'');
  try{
    const number=await nextInvoiceNumber(db,owner,state.invoices,date);
    const quoteRef=docPath('quotes',id),invoiceRef=docPath('invoices','quote-'+id);
    await runTransaction(db,async tx=>{
      const [qs,is]=await Promise.all([tx.get(quoteRef),tx.get(invoiceRef)]);
      if(!qs.exists()||is.exists())throw Error('La cotización ya tiene factura o no está disponible.');
      const fresh={id,...qs.data()};
      if(fresh.convertedInvoiceId||!quoteCanInvoice(fresh)||revision(fresh)!==revision(q))throw Error('La cotización cambió. Vuelve a abrirla.');
      tx.set(invoiceRef,{number,date,quoteId:q.id,quoteNumber:q.number||'',sourceType:'quote',
        serviceId:q.convertedServiceId||'',clientId:q.clientId||'',clientName:q.clientName||'',
        serviceTitle:q.title||q.serviceType||'Servicio cotizado',invoiceType:q.serviceType||'Servicio',
        items,fields:q.fields||[],subtotal:t.subtotal,ivu:t.ivu,taxPercent:t.taxPercent,total:t.total,
        status:'Pendiente',dueDate:plusDays(15),notes:q.notes||'Factura generada desde cotización aprobada.',
        terms:q.terms||'Pago según acuerdo.',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      tx.update(quoteRef,{status:'Convertida',convertedInvoiceId:invoiceRef.id,approvedAt:q.approvedAt||date,updatedAt:serverTimestamp()});
    });
    if(uid()===owner){show('billing');alert('Factura creada desde la cotización. Ya está en Facturación lista para cobrar.');}
  }catch(error){alert(error.message||'No se pudo convertir la cotización.');}
}


function directoryNormalize(value){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();}
function clientFullAddress(c){return [c.address,c.city].map(x=>String(x||'').trim()).filter(Boolean).join(', ');}
function mapsUrl(c){
  const direct=String(c.gpsUrl||'').trim();
  if(direct) return direct;
  const address=clientFullAddress(c);
  return address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : '';
}
function wazeUrl(c){const address=clientFullAddress(c);return address?`https://www.waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`:'';}
function directoryFilteredClients(){
  const q=directoryNormalize(state.directorySearch);
  return [...(state.clients||[])].filter(c=>{
    if(state.directoryFavoritesOnly && !c.directoryFavorite) return false;
    if(!q) return true;
    const hay=directoryNormalize([c.name,c.address,c.city,c.accessNotes,c.notes,c.phone,c.altName,c.altPhone,c.tags].join(' '));
    return q.split(' ').every(part=>hay.includes(part));
  }).sort((a,b)=>Number(!!b.directoryFavorite)-Number(!!a.directoryFavorite)||String(a.name||'').localeCompare(String(b.name||''),'es',{sensitivity:'base'}));
}
async function copyDirectoryAddress(id){
  const c=clientBy(id),text=clientFullAddress(c);if(!text)return alert('Este cliente no tiene dirección registrada.');
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);}else{const t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();}alert('Dirección copiada.');}catch(e){prompt('Copia la dirección:',text);}
}
async function toggleDirectoryFavorite(id){const c=clientBy(id);if(!c.id)return;await updateDoc(docPath('clients',id),{directoryFavorite:!c.directoryFavorite,updatedAt:serverTimestamp()});}
function bindDirectoryControls(){const input=$('directorySearch');if(input&&!input.dataset.bound){input.dataset.bound='1';input.addEventListener('input',()=>{state.directorySearch=input.value;renderDirectory();});}const fav=$('directoryFavoritesOnly');if(fav&&!fav.dataset.bound){fav.dataset.bound='1';fav.addEventListener('change',()=>{state.directoryFavoritesOnly=fav.checked;renderDirectory();});}const clear=$('directoryClear');if(clear&&!clear.dataset.bound){clear.dataset.bound='1';clear.onclick=()=>{state.directorySearch='';state.directoryFavoritesOnly=false;if(input)input.value='';if(fav)fav.checked=false;renderDirectory();};}}
function directoryInitials(name){
  const parts=String(name||'Cliente').trim().split(/\s+/).filter(Boolean);
  return parts.slice(0,2).map(x=>x[0]?.toUpperCase()||'').join('')||'CL';
}
function renderDirectory(){
  const box=$('directoryList');if(!box)return;
  const rows=directoryFilteredClients();
  const input=$('directorySearch');if(input && input.value!==state.directorySearch)input.value=state.directorySearch||'';
  const fav=$('directoryFavoritesOnly');if(fav)fav.checked=!!state.directoryFavoritesOnly;
  const count=$('directoryCount');if(count)count.textContent=`${rows.length} cliente${rows.length===1?'':'s'}`;

  box.innerHTML=rows.length?rows.map(c=>{
    const address=clientFullAddress(c),map=mapsUrl(c),waze=wazeUrl(c),phone=String(c.phone||'').replace(/\D/g,'');
    const contact=[c.phone,c.email].filter(Boolean).join(' · ');
    const initials=directoryInitials(c.name);
    return `<article class="directory-card directory-card-modern">
      <div class="directory-card-top">
        <div class="directory-avatar">${esc(initials)}</div>
        <div class="directory-identity">
          <div class="directory-title-row">
            <div>
              <h3>${esc(c.name||'Cliente')}</h3>
              ${c.tags?`<div class="directory-tags">${clientTagHtml(c)}</div>`:''}
            </div>
            <button class="directory-star" type="button" data-directory-fav="${c.id}" title="Favorito">${c.directoryFavorite?'★':'☆'}</button>
          </div>
          ${contact?`<div class="directory-contact">${esc(contact)}</div>`:''}
        </div>
      </div>

      <div class="directory-location-card">
        <span class="directory-location-icon">⌖</span>
        <div>
          <small>Dirección</small>
          ${address?`<strong>${esc(address)}</strong>`:'<strong class="muted">Sin dirección registrada</strong>'}
        </div>
      </div>

      ${c.accessNotes?`<div class="directory-info-row"><span>Referencia</span><b>${esc(c.accessNotes)}</b></div>`:''}
      ${c.notes?`<div class="directory-note-modern">${esc(c.notes)}</div>`:''}

      <div class="directory-primary-actions">
        ${map?`<a class="directory-action-main" href="${esc(map)}" target="_blank" rel="noopener"><span>⌖</span>Google Maps</a>`:''}
        ${phone?`<a class="directory-action-main" href="https://wa.me/${phone}" target="NexusWhatsapp" rel="noopener"><span>◉</span>WhatsApp</a>`:''}
      </div>

      <div class="directory-secondary-actions">
        ${waze?`<a href="${esc(waze)}" target="_blank" rel="noopener">Waze</a>`:''}
        ${phone?`<a href="tel:${phone}">Llamar</a>`:''}
        ${address?`<button type="button" data-directory-copy="${c.id}">Copiar dirección</button>`:''}
        <button type="button" data-client-summary="${c.id}">Ver ficha</button>
      </div>
    </article>`;
  }).join(''):'<div class="empty-directory directory-empty-modern"><span>⌕</span><b>No encontramos clientes</b><p>Prueba con otro nombre, teléfono, calle, urbanización o pueblo.</p></div>';

  box.querySelectorAll('[data-directory-copy]').forEach(b=>b.onclick=()=>copyDirectoryAddress(b.dataset.directoryCopy));
  box.querySelectorAll('[data-directory-fav]').forEach(b=>b.onclick=()=>toggleDirectoryFavorite(b.dataset.directoryFav));
  box.querySelectorAll('[data-client-summary]').forEach(b=>b.onclick=()=>showClientSummary(b.dataset.clientSummary));
}

function renderPaymentWizard(form,supplier){
  if(form.dataset.saving==='true')return;
  const prefix=supplier?'sp':'p';
  const targetId=supplier?'spSupplier':'pInvoice';
  const firstLabel=supplier?'Suplidor':'Factura';
  const action=supplier?'Registrar pago':'Registrar cobro';
  const firstStep=supplier?'Suplidor y compra':'Factura a cobrar';
  const targetOptions=supplier
    ?state.suppliers.map(x=>({value:x.id,label:`${x.name} · balance ${money(supplierBalance(x.id))}`}))
    :state.invoices.filter(x=>invoiceStatus(x)!=='Cancelada'&&invoiceBalance(x)>0)
      .map(x=>({value:x.id,label:`${x.number} · ${x.clientName} · balance ${money(invoiceBalance(x))}`}));
  const focused=form.contains(document.activeElement)?document.activeElement.id:'';
  const values=Object.fromEntries([...form.querySelectorAll('input,select')].map(field=>[field.id,field.value]));
  const methods=['ATH Móvil','Stripe','PayPal','Transferencia','Cheque','Efectivo','Tarjeta'].map(x=>({value:x,label:x}));
  if(!supplier)$('stripePanelParking').append($('mStripePanel'));
  form.innerHTML=`
    <ol class="invoice-steps wide" aria-label="Pasos">
      ${[firstStep,'Datos del pago','Revisar y guardar'].map((label,index)=>`<li><span>${index+1}</span>${label}</li>`).join('')}
    </ol>
    <div class="payment-wizard-panel wide" data-payment-step="0">
      <h3 class="wide">${firstStep}</h3>
      ${select(firstLabel,targetId,[{value:'',label:supplier?'Selecciona un suplidor':'Selecciona una factura'},...targetOptions])}
      ${supplier?select('Compra relacionada','spPurchase',[]):''}
    </div>
    <div class="payment-wizard-panel wide" data-payment-step="1">
      <h3 class="wide">Datos del pago</h3>
      ${select('Método',prefix+'Method',methods)}
      <div class="payment-wizard-panel wide" data-payment-manual>
        ${input('Fecha',prefix+'Date','date',reportLocalDate())}
        ${input('Monto',prefix+'Amount','number')}
        ${supplier?'':`<div data-payment-reference hidden>
          <label for="pReference"><span></span></label>
          <input id="pReference" type="text" maxlength="120" autocomplete="off">
        </div>`}
        ${input('Nota (opcional)',prefix+'Note','text','','wide')}
      </div>
      ${supplier?'':'<div class="wide" data-payment-stripe></div>'}
    </div>
    <div class="wide payment-wizard-review" data-payment-step="2" aria-live="polite"></div>
    <div class="edit-actions payment-wizard-actions">
      <button type="button" data-payment-action="back">Atrás</button>
      <button type="button" data-payment-action="cancel">Cancelar</button>
      <button type="button" class="primary" data-payment-action="next">Continuar</button>
      <button type="submit" class="primary">${action}</button>
    </div>`;
  for(const field of form.querySelectorAll('input,select')){
    const label=field.previousElementSibling;
    label.htmlFor=field.id;
    if(field.id in values && field.id!=='spPurchase')field.value=values[field.id];
  }
  $(targetId).required=true;
  $(prefix+'Date').required=true;
  $(prefix+'Amount').required=true;
  $(prefix+'Amount').min='0.01';
  if(supplier){
    syncSupplierPurchaseOptions();
    if([...$('spPurchase').options].some(option=>option.value===values.spPurchase))$('spPurchase').value=values.spPurchase;
  }
  if(!supplier)form.querySelector('[data-payment-stripe]').append($('mStripePanel'));
  const step=$(targetId).value&&(!supplier||!values.spPurchase||$('spPurchase').value)?Number(form.dataset.step||0):0;
  showPaymentStep(form,step);
  if(focused)$(focused)?.focus({preventScroll:true});
}

function showPaymentStep(form,step){
  const stripe=form.id==='paymentForm' && $('pMethod').value==='Stripe';
  if(form.id==='paymentForm'){
    const stripePanel=$('mStripePanel');
    const visible=stripe && step===1;
    const manual=form.querySelector('[data-payment-manual]');
    manual.hidden=stripe;
    manual.querySelectorAll('input').forEach(field=>{field.disabled=stripe;});
    showPaymentReference($('pReference'),$('pMethod').value);
    stripePanel.parentElement.hidden=!visible;
    stripePanel.open=visible;
    if(visible)desktopStripe.render();
  }
  form.dataset.step=step;
  form.querySelectorAll('[data-payment-step]').forEach(panel=>{panel.hidden=Number(panel.dataset.paymentStep)!==step;});
  form.querySelectorAll('.invoice-steps li').forEach((item,index)=>{
    if(index===step)item.setAttribute('aria-current','step');
    else item.removeAttribute('aria-current');
    item.classList.toggle('complete',index<step);
  });
  form.querySelector('[data-payment-action="back"]').hidden=step===0;
  form.querySelector('[data-payment-action="next"]').hidden=step===2;
  form.querySelector('[type="submit"]').hidden=step!==2;
  if(step!==2)return;
  const supplier=form.id==='supplierPaymentForm';
  const prefix=supplier?'sp':'p';
  const selected=$(supplier?'spSupplier':'pInvoice').selectedOptions[0]?.textContent;
  const stripePayment=stripe?desktopStripe.getPayment($('pStripeCharge')?.value):null;
  const amount=stripePayment?stripePayment.amount/100:Number($(prefix+'Amount').value);
  const purchase=supplier?$('spPurchase').selectedOptions[0]?.textContent:'';
  const allocations=supplier&&!$('spPurchase').value?allocationsForGeneralPayment($('spSupplier').value,amount):[];
  const rows=[
    [supplier?'Suplidor':'Factura',selected],
    ['Fecha del pago',stripePayment?.date || $(prefix+'Date').value],
    ['Método',$(prefix+'Method').value],
    ['Monto',money(amount)]
  ];
  if(purchase)rows.push(['Aplicación',purchase]);
  if(allocations.length){
    rows.push(...allocations.map(entry=>[entry.purchaseNumber||'Compra',money(entry.amount)]));
    const unapplied=purchaseCents(amount)-allocations.reduce((sum,entry)=>sum+purchaseCents(entry.amount),0);
    if(unapplied>0)rows.push(['Sin aplicar a compras',money(unapplied/100)]);
  }else if(supplier&&!$('spPurchase').value)rows.push(['Sin aplicar a compras',money(amount)]);
  if(!supplier && paymentReferenceLabel($('pMethod').value)){
    rows.push([paymentReferenceLabel($('pMethod').value),$('pReference').value.trim()]);
  }
  if(stripePayment){
    rows.push(['Referencia de Stripe',stripePayment.chargeId || stripePayment.intentId]);
    if(stripePayment.fee!=null)rows.push(['Comisión',money(stripePayment.fee/100)],['Neto',money((stripePayment.amount-stripePayment.fee)/100)]);
  }
  const note=stripe?'':$(prefix+'Note').value.trim();
  if(note)rows.push(['Nota',note]);
  form.querySelector('[data-payment-step="2"]').innerHTML=`<h3>Revisa antes de registrar</h3>
    <dl>${rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
}
function resetPaymentWizard(form){
  form.dataset.step='0';
  if(form.id==='paymentForm')$('stripePanelParking').append($('mStripePanel'));
  form.replaceChildren();
  renderPaymentWizard(form,form.id==='supplierPaymentForm');
  form.closest('dialog').close();
}
function movePaymentWizard(form,action){
  const step=Number(form.dataset.step||0);
  if(action==='cancel'){resetPaymentWizard(form);return;}
  if(action==='back'){showPaymentStep(form,step-1);return;}
  if(step>=2)return;
  const fields=form.querySelectorAll(`[data-payment-step="${step}"] input,[data-payment-step="${step}"] select`);
  const stripe=step===1 && form.id==='paymentForm' && $('pMethod').value==='Stripe';
  if(stripe && !$('pStripeCharge')?.value){
    $('mStripeStatus').textContent='Selecciona un pago de Stripe para continuar.';
    $('pStripeCharge')?.focus();
    return;
  }
  if(step===1 && form.id==='paymentForm')$('pReference').value=$('pReference').value.trim();
  for(const field of fields){
    if(field.closest('[data-payment-stripe]') || field.disabled)continue;
    if(!field.reportValidity())return;
  }
  showPaymentStep(form,step+1);
  const nextPanel=form.querySelector(`[data-payment-step="${step+1}"]`);
  (nextPanel.querySelector('input,select')||form.querySelector('[type="submit"]')).focus();
}
function bindPaymentWizard(form,save){
  form.noValidate=true;
  form.closest('dialog').oncancel=event=>{
    event.preventDefault();
    if(form.dataset.saving!=='true')resetPaymentWizard(form);
  };
  form.onclick=event=>{
    const action=event.target.closest('[data-payment-action]')?.dataset.paymentAction;
    if(action&&form.dataset.saving!=='true')movePaymentWizard(form,action);
  };
  form.onchange=event=>{
    if(event.target.id==='pInvoice'){
      $('pAmount').value='';
      if($('pStripeCharge'))$('pStripeCharge').value='';
    }
    if(event.target.id==='pMethod'){
      $('pReference').value='';
      showPaymentStep(form,1);
      if(event.target.value==='Stripe')void desktopStripe.sync();
    }
    if(event.target.id==='spSupplier')syncSupplierPurchaseOptions();
    if(['spSupplier','spPurchase'].includes(event.target.id))$('spAmount').value='';
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(form.dataset.saving==='true')return;
    if(form.dataset.step!=='2'){movePaymentWizard(form,'next');return;}
    const button=form.querySelector('[type="submit"]');
    const controls=form.querySelectorAll('button');
    const originalLabel=button.textContent;
    form.dataset.saving='true';
    controls.forEach(control=>{control.disabled=true;});
    button.textContent='Guardando…';
    let saved=false;
    try{saved=await save();}
    catch(error){console.error(error);alert('No se pudo registrar el movimiento. Revisa la conexión e intenta de nuevo.');}
    finally{
      delete form.dataset.saving;
      controls.forEach(control=>{control.disabled=false;});
      button.textContent=originalLabel;
      if(saved)resetPaymentWizard(form);
    }
  };
}
async function commitGuidedPayment(module,data,cash,invoiceUpdate){
  const blocked=[module,'cashflow'].find(key=>!canCreate(key));
  if(blocked){alert(`Límite alcanzado en plan ${plan().name}. Mejora tu plan.`);show('plans');return false;}
  const paymentRef=doc(colPath(module));
  const batch=writeBatch(db);
  const stamps={createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  batch.set(paymentRef,{...data,...stamps});
  batch.set(doc(colPath('cashflow')),{...cash,amount:data.amount,date:data.date,sourceModule:module,sourceId:paymentRef.id,...stamps});
  if(invoiceUpdate)batch.update(docPath('invoices',data.invoiceId),{...invoiceUpdate,updatedAt:serverTimestamp()});
  await batch.commit();
  return true;
}
async function saveGuidedPayroll(event){
  event.preventDefault();
  const team=teamBy($('prTeam').value);
  if(!team.id){alert('Selecciona empleado/equipo.');return false;}
  const number=id=>Number($(id)?.value||0);
  const gross=number('prGross'),bonus=number('prBonus'),retention=number('prRetention');
  const advance=number('prAdvance'),deductions=number('prDeductions');
  const totalDeductions=retention+advance+deductions;
  const net=Math.max(0,purchaseCents(gross+bonus-totalDeductions)/100);
  const date=$('prDate').value,method=$('prMethod').value,note=$('prNote').value;
  const retentionType=$('prRetentionType')?.value||'Hacienda';
  const retentionDestination=$('prRetentionDest')?.value||'Departamento de Hacienda';
  const retentionDueDate=$('prRetentionDue')?.value||plusDays(15);
  if(!date||gross+bonus<=0){alert('Indica la fecha y el importe de la nómina.');return false;}
  const entries=[
    {amount:retention,type:retentionType,destination:retentionDestination,status:'Pendiente',dueDate:retentionDueDate,note},
    {amount:advance,type:'Adelanto al empleado',destination:team.name,status:'Aplicada',dueDate:date,paidAt:date,note:'Adelanto descontado en nómina'},
    {amount:deductions,type:'Descuento interno',destination:'Empresa',status:'Aplicada',dueDate:date,paidAt:date,note:'Descuento aplicado en nómina'}
  ].filter(entry=>entry.amount>0);
  const blocked=[['payroll',1],['cashflow',1],['payrollRetentions',entries.length]].find(([key,count])=>
    count&&!unlimited(limit(key))&&(state[key]?.length||0)+count>limit(key));
  if(blocked){alert(`Límite alcanzado en plan ${plan().name}. Mejora tu plan.`);show('plans');return false;}
  const payroll=doc(colPath('payroll'));
  const batch=writeBatch(db);
  const stamps={createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  const identity={teamId:team.id,teamName:team.name,date};
  batch.set(payroll,{...identity,period:$('prPeriod').value,hours:number('prHours'),overtime:number('prOvertime'),
    gross,bonus,retention,retentionType,retentionDestination,retentionDueDate,advance,deductions,totalDeductions,net,method,note,...stamps});
  for(const entry of entries)batch.set(doc(colPath('payrollRetentions')),{...identity,payrollId:payroll.id,...entry,...stamps});
  batch.set(doc(colPath('cashflow')),{sourceModule:'payroll',sourceId:payroll.id,date,type:'Gasto',
    concept:`Nómina ${team.name}`,amount:net,note:`Bruto ${money(gross)} · Bonos ${money(bonus)} · Retenciones ${money(retention)} → ${retentionDestination} · Adelantos ${money(advance)} · Otros descuentos ${money(deductions)} · Neto ${money(net)}`,...stamps});
  await batch.commit();
  return true;
}
async function saveGuidedInvoicePayment(){
  const inv=state.invoices.find(x=>x.id===$('pInvoice').value);
  if(!inv||invoiceStatus(inv)==='Cancelada'){alert('Selecciona una factura activa.');return false;}
  if($('pMethod').value==='Stripe'){
    const payment=desktopStripe.getPayment($('pStripeCharge')?.value);
    if(!payment){showPaymentStep($('paymentForm'),1);return false;}
    try{await desktopStripe.apply(payment,inv.id);return true;}
    catch(error){
      showPaymentStep($('paymentForm'),1);
      $('mStripeStatus').textContent=error.code?'No se pudo vincular el cobro. Verifica la conexión.':error.message;
      return false;
    }
  }
  const amount=Number($('pAmount').value);
  const date=$('pDate').value;
  const method=$('pMethod').value;
  if(!(amount>0)||!date||!method)return false;
  let reference;
  try{reference=readPaymentReference(method,$('pReference').value);}
  catch(error){alert(error.message);showPaymentStep($('paymentForm'),1);$('pReference').focus();return false;}
  const balance=invoiceBalance(inv);
  if(purchaseCents(amount)>purchaseCents(balance)&&!confirm('El cobro excede el balance. ¿Registrar de todos modos?'))return false;
  return commitGuidedPayment('payments',
    {invoiceId:inv.id,invoiceNumber:inv.number,date,method,amount,...(reference?{reference}:{}),note:$('pNote').value},
    {type:'Ingreso',concept:`Cobro ${inv.number}`},
    {status:purchaseCents(amount)>=purchaseCents(balance)?'Pagada':'Parcial',paymentMethod:method});
}
async function saveGuidedSupplierPayment(){
  const supplier=supplierBy($('spSupplier').value);
  if(!supplier.id){alert('Selecciona un suplidor.');return false;}
  const purchaseId=$('spPurchase').value;
  const purchase=state.purchases.find(x=>x.id===purchaseId);
  if(purchaseId&&(!purchase||purchase.supplierId!==supplier.id)){alert('La compra seleccionada ya no está disponible para este suplidor.');return false;}
  const amount=Number($('spAmount').value);
  const date=$('spDate').value;
  const method=$('spMethod').value;
  if(!(amount>0)||!date||!method)return false;
  if(purchase&&purchaseCents(amount)>purchaseCents(purchaseBalance(purchase))&&
    !confirm('El pago excede el balance de esta compra. ¿Registrar de todos modos?'))return false;
  const allocations=purchase?[]:allocationsForGeneralPayment(supplier.id,amount);
  return commitGuidedPayment('supplierPayments',
    {supplierId:supplier.id,supplierName:supplier.name,purchaseId,purchaseNumber:purchase?.number||purchase?.reference||'',
      allocations,date,method,amount,note:$('spNote').value},
    {type:'Gasto',concept:`Pago suplidor ${supplier.name}${purchase?' · '+(purchase.number||purchase.concept):''}`});
}

const guidedFormLayouts={
  clientForm:['Nuevo cliente','Identificación y contacto','Dirección y detalles','cName cPhone cEmail','cName'],
  supplierForm:['Nuevo suplidor','Identificación y contacto','Crédito y detalles','supName supPhone supEmail supContact','supName'],
  teamForm:['Nuevo integrante','Datos del integrante','Puesto y compensación','tName tPhone tEmail tPersonalId tSsn tDriverLicense','tName'],
  assetForm:['Nuevo activo','Cliente e identificación','Fechas y detalles','aClient aName aCategory aBrand aModel aSerial','aName'],
  purchaseForm:['Nueva orden de compra','Suplidor y fechas','Artículos y costos','puSupplier puDate puDue puConcept puRef','puSupplier puDate puConcept'],
  payrollForm:['Nuevo pago de nómina','Empleado y período','Importes y método','prTeam prDate prPeriod','prTeam prDate'],
  cashForm:['Nuevo movimiento de caja','Fecha y tipo','Concepto e importe','xDate xType','xDate xConcept xAmount'],
  quoteForm:['Nueva cotización','Cliente y fechas','Partidas y condiciones','qClient qAsset qTeam qDate qValid','qClient qDate qValid'],
  serviceForm:['Nuevo servicio','Cliente y fecha','Trabajo y partidas','sClient sAsset sTeam sDate sScheduledTime','sClient sDate'],
  contractForm:['Nuevo contrato','Cliente y vigencia','Alcance y condiciones','ctClient ctNumber ctDate ctPlace ctAddress ctStart ctEnd','ctClient ctDate'],
  followupForm:['Nuevo seguimiento','Cliente y fecha','Tarea y recordatorio','fClient fAsset fDueDate','fTitle fDueDate']
};
let activeGuidedForm=null;

function closeGuidedForm(){
  const active=activeGuidedForm;
  if(!active)return;
  const {form,dialog,parent,stepListener}=active;
  activeGuidedForm=null;
  form.removeEventListener('submit',stepListener,true);
  form.noValidate=false;
  form.classList.remove('guided-record-form');
  dialog.close();
  parent.insertBefore(form,dialog);
  dialog.remove();
  state.editingServiceId=null;
  state.editingQuoteId=null;
  state.editingContractId=null;
  state.contractQuoteDraft=null;
  render();
}

function openGuidedForm(form){
  if(activeGuidedForm)return;
  const [newTitle,firstTitle,secondTitle,firstFields,required]=guidedFormLayouts[form.id];
  const title={
    quoteForm:state.editingQuoteId?'Editar cotización':newTitle,
    serviceForm:state.editingServiceId?'Editar servicio':newTitle,
    contractForm:state.editingContractId?'Editar contrato':newTitle
  }[form.id]||newTitle;
  const submit=form.querySelector('button[type="submit"]');
  if(!submit)return;
  const children=[...form.children];
  const dialog=document.createElement('dialog');
  const parent=form.parentNode;
  dialog.className='invoice-wizard payment-dialog';
  dialog.setAttribute('aria-labelledby','guidedRecordTitle');
  dialog.innerHTML=`<div class="edit-panel"><header class="edit-head"><h2 id="guidedRecordTitle">${esc(title)}</h2></header></div>`;
  parent.insertBefore(dialog,form);
  dialog.firstElementChild.append(form);
  form.classList.remove('v2-collapsible','v2-form-open');
  form.classList.add('guided-record-form');
  form.noValidate=true;
  form.innerHTML=`<ol class="invoice-steps" aria-label="Pasos">${[firstTitle,secondTitle,'Revisar y guardar'].map((label,index)=>`<li><span>${index+1}</span>${esc(label)}</li>`).join('')}</ol>
    <section class="guided-record-step"><h3>${esc(firstTitle)}</h3><div class="guided-record-grid"></div></section>
    <section class="guided-record-step"><h3>${esc(secondTitle)}</h3><div class="guided-record-grid"></div></section>
    <section class="guided-record-step" aria-live="polite"><h3>Revisar y guardar</h3><dl class="guided-summary"></dl></section>
    <div class="edit-actions"><button type="button" data-guide-back>Atrás</button><button type="button" data-guide-cancel>Cancelar</button><button type="button" class="primary" data-guide-next>Continuar</button></div>`;
  const panels=[...form.querySelectorAll('.guided-record-step')];
  const grids=form.querySelectorAll('.guided-record-grid');
  const primaryIds=new Set(firstFields.split(' '));
  const requiredIds=new Set(required.split(' '));
  const reviewFields=[];
  for(const child of children){
    if(child===submit)continue;
    const fields=[...child.querySelectorAll('input,select,textarea')];
    const panel=fields.some(field=>primaryIds.has(field.id))?0:1;
    grids[panel].append(child);
    for(const field of fields){
      if(requiredIds.has(field.id))field.required=true;
      const label=field.labels?.[0]||field.previousElementSibling;
      if(field.id&&label?.tagName==='LABEL'){
        label.htmlFor=field.id;
        if(!['tSsn','tPersonalId','tDriverLicense','ctBody'].includes(field.id))reviewFields.push([field,label]);
      }
    }
  }
  const footer=form.querySelector('.edit-actions');
  footer.append(submit);
  const back=footer.querySelector('[data-guide-back]');
  const next=footer.querySelector('[data-guide-next]');
  const cancel=footer.querySelector('[data-guide-cancel]');
  let step=0;
  let saving=false;
  function showStep(index){
    step=index;
    panels.forEach((panel,i)=>{panel.hidden=i!==index;});
    form.querySelectorAll('.invoice-steps li').forEach((item,i)=>{
      if(i===index)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');
      item.classList.toggle('complete',i<index);
    });
    back.hidden=index===0;
    next.hidden=index===2;
    submit.hidden=index!==2;
    const summary=panels[2].querySelector('dl');
    if(index===2){
      const values=reviewFields.flatMap(([field,label])=>{
        if(!field.value||field.type==='checkbox'||field.type==='hidden'||field.closest('.v2-combo-hidden'))return [];
        const value=field.tagName==='SELECT'?field.selectedOptions[0]?.textContent:field.value;
        return value?[`<div><dt>${esc(label.textContent)}</dt><dd>${esc(value)}</dd></div>`]:[];
      });
      const items={purchaseForm:'[data-purchase-total]',quoteForm:'#qItemsTotal',serviceForm:'#sItemsTotal'}[form.id];
      const total=items&&form.querySelector(items)?.textContent;
      if(total)values.push(`<div><dt>Partidas</dt><dd>${esc(total)}</dd></div>`);
      summary.innerHTML=values.join('');
    }
    const heading=panels[index].querySelector('h3');
    heading.tabIndex=-1;
    heading.focus();
    if(dialog.scrollTop)dialog.scrollTop=0;
  }
  function advance(){
    for(const field of panels[step].querySelectorAll('input,select,textarea')){
      if(field.getClientRects().length&&!field.reportValidity())return;
    }
    showStep(step+1);
  }
  const stepListener=async event=>{
    event.preventDefault();
    event.stopImmediatePropagation();
    if(saving)return;
    if(step<2){advance();return;}
    saving=true;
    for(const button of [submit,back,cancel])button.disabled=true;
    try{
      const saved=await form.onsubmit?.(event);
      if(activeGuidedForm?.form===form&&(saved===true||state.activeView==='plans'))closeGuidedForm();
    }catch(error){console.error(error);alert('No se pudo guardar. '+(error.message||''));}
    finally{
      saving=false;
      for(const button of [submit,back,cancel])button.disabled=false;
    }
  };
  form.addEventListener('submit',stepListener,true);
  for(const button of form.querySelectorAll('#cancelServiceEdit,#cancelQuoteEdit,#cancelContractEdit')){
    button.hidden=true;
  }
  next.onclick=advance;
  back.onclick=()=>showStep(step-1);
  cancel.onclick=closeGuidedForm;
  dialog.oncancel=event=>{event.preventDefault();if(!saving)closeGuidedForm();};
  activeGuidedForm={form,dialog,parent,stepListener};
  dialog.showModal();
  showStep(0);
}
document.addEventListener('nexus:open-guided-form',event=>openV2Form(event.detail));

function openV2Form(formId){
  const form=$(formId);
  if(!form) return;
  if(guidedFormLayouts[formId]){openGuidedForm(form);return;}
  const dialog=form.closest('.payment-dialog');
  if(dialog){
    if(!dialog.open)dialog.showModal();
    form.querySelector('[data-payment-step]:not([hidden]) :is(input,select)')?.focus();
    return;
  }
  form.classList.add('v2-form-open');
  const view=form.closest('.view');
  const btn=view?.querySelector('.v2-create-btn');
  if(btn){btn.dataset.open='true';btn.textContent='Cerrar';}
  setTimeout(()=>form.scrollIntoView({behavior:'smooth',block:'start'}),30);
}
function newQuoteForClient(clientId){
  const c=clientBy(clientId); if(!c.id)return;
  show('quotes');
  setTimeout(()=>{
    if($('qClient')){$('qClient').value=c.id;syncClientCombo('qClient');}
    if($('qDate')) $('qDate').value=today();
    if($('qValid')) $('qValid').value=plusDays(15);
    if($('qStatus')) $('qStatus').value='Borrador';
    openV2Form('quoteForm');
  },60);
}
function newServiceForClient(clientId){
  const c=clientBy(clientId); if(!c.id)return;
  show('services');
  setTimeout(()=>{
    if($('sClient')){$('sClient').value=c.id;syncClientCombo('sClient');}
    if($('sDate')) $('sDate').value=today();
    if($('sStatus')) $('sStatus').value='Pendiente';
    openV2Form('serviceForm');
  },60);
}
function collectInvoice(id){
  const inv=state.invoices.find(x=>x.id===id); if(!inv)return;
  if(invoiceStatus(inv)==='Cancelada') return alert('No se puede cobrar una factura cancelada.');
  const bal=invoiceBalance(inv);
  if(bal<=0) return alert('Esta factura no tiene balance pendiente.');
  show('payments');
  setTimeout(()=>{
    if($('pInvoice')) $('pInvoice').value=inv.id;
    if($('pDate')) $('pDate').value=reportLocalDate();
    if($('pAmount')) $('pAmount').value=Number(bal).toFixed(2);
    if($('pInvoice').value!==inv.id)return;
    $('pNote').value='';
    showPaymentStep($('paymentForm'),1);
    openV2Form('paymentForm');
  },60);
}
function clientSearchNormalize(value){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();}
function filteredClients(){
  const q=clientSearchNormalize(state.clientsSearch||'');
  const rows=[...(state.clients||[])].sort((a,b)=>String(a.name||'').trim().localeCompare(String(b.name||'').trim(),'es',{sensitivity:'base'}));
  if(!q) return rows;
  const parts=q.split(' ').filter(Boolean);
  return rows.filter(c=>{
    const hay=clientSearchNormalize([
      c.name,c.phone,c.email,c.city,c.address,c.accessNotes,c.gpsUrl,
      c.altName,c.altPhone,c.altEmail,c.tags,c.notes
    ].join(' '));
    return parts.every(part=>hay.includes(part));
  });
}
function renderClientsTable(){
  const box=$('clientsTable'); if(!box)return;
  const rows=filteredClients();
  box.innerHTML=`<div class="client-search-bar">
    <div class="client-search-field">
      <span>⌕</span>
      <input id="clientsSearchInput" type="search" autocomplete="off" placeholder="Buscar cliente, teléfono, email, dirección o contacto..." value="${esc(state.clientsSearch||'')}">
    </div>
    <span class="client-search-count">${rows.length} de ${state.clients.length}</span>
    <button id="clientsSearchClear" type="button">Limpiar</button>
  </div>`+
  table(['Cliente','Contacto','Etiquetas','Historial','Acción'],rows.map(c=>{const cs=clientSummary(c);return `<tr><td><b>${esc(c.name)}</b><br><span class="muted">${esc(c.email)} · ${esc(c.city)}</span><br>${clientTagHtml(c)}</td><td>${esc(c.phone)}<br><span class="muted">${esc(c.altName||'')} ${c.altPhone?'· '+esc(c.altPhone):''}</span></td><td>${clientTagHtml(c)||'<span class="muted">Sin etiquetas</span>'}</td><td><b>${cs.assets}</b> activos · <b>${cs.services}</b> servicios<br><span class="muted">Balance ${money(cs.balance)}</span><br><span class="muted">${esc(clientRecoveryInfo(c,state.services).reason)}${c.lastRecoveryPreparedAt?' · Recordatorio preparado: '+esc(String(c.lastRecoveryPreparedAt).slice(0,10)):''}</span></td><td><div class="actions v2-flow-actions"><button class="primary" data-client-quote="${c.id}" type="button">Cotizar</button><button data-client-service="${c.id}" type="button">Servicio</button><button data-client-summary="${c.id}" type="button">Historial</button><button data-client-recovery="${c.id}" type="button">Recordar servicio</button><button data-client-portal="${c.id}" type="button">Compartir portal</button>${action('clients',c.id)}</div></td></tr>`;}));

  const input=$('clientsSearchInput');
  if(input){
    input.oninput=()=>{
      state.clientsSearch=input.value;
      renderClientsTable();
      setTimeout(()=>{
        const el=$('clientsSearchInput');
        if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}
      },0);
    };
  }
  const clear=$('clientsSearchClear');
  if(clear) clear.onclick=()=>{state.clientsSearch='';renderClientsTable();setTimeout(()=>$('clientsSearchInput')?.focus(),0);};

  box.querySelectorAll('[data-client-summary]').forEach(b=>b.onclick=()=>showClientSummary(b.dataset.clientSummary));
  box.querySelectorAll('[data-client-quote]').forEach(b=>b.onclick=()=>newQuoteForClient(b.dataset.clientQuote));
  box.querySelectorAll('[data-client-service]').forEach(b=>b.onclick=()=>newServiceForClient(b.dataset.clientService));
  box.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>remove(...b.dataset.del.split(':')));
  box.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editRecord(...b.dataset.edit.split(':')));
}
function tables(){const i=industry();
  renderClientsTable();
  renderDirectory();
  $('teamTable').innerHTML=table([i.team,'Información personal','Vehículo','Estado','Comisión','Nómina pagada','Balance','Acción'],state.team.map(t=>`<tr><td><b>${esc(t.name)}</b><br><span class="muted">${esc(t.role)} · ${esc(t.phone||'')}</span></td><td><span class="muted">ID: ${esc(t.personalId||'—')}</span><br><span class="muted">SSN: ${esc(maskSSN(t.ssn||t.socialSecurity||''))}</span><br><span class="muted">Lic.: ${esc(t.driverLicense||'—')}</span></td><td>${esc(t.assignedVehicleName||'Sin vehículo')}</td><td>${statusChip(t.status||'Activo')}</td><td>${money(teamCommission(t.id))}<br><span class="muted">Ret. ${money(teamRetention(t.id))}</span></td><td>${money(payrollPaid(t.id))}</td><td><b>${money(teamBalance(t.id))}</b></td><td>${action('team',t.id)}</td></tr>`));
  $('payrollTable').innerHTML=table(['Fecha',i.team,'Periodo','Bruto','Bonos','Retención / salida','Adelantos / otros','Neto','Acción'],state.payroll.map(p=>`<tr><td>${esc(p.date)}</td><td>${esc(p.teamName)}</td><td>${esc(p.period)}<br><span class="muted">${Number(p.hours||0)}h + ${Number(p.overtime||0)}h extra</span></td><td>${money(p.gross)}</td><td>${money(p.bonus)}</td><td>${money(payrollRetention(p))}<br><span class="muted">${esc(p.retentionType||'')} ${p.retentionDestination?'→ '+esc(p.retentionDestination):''}</span></td><td>${money(payrollAdvance(p)+payrollOtherDeductions(p))}</td><td><b>${money(payrollNet(p))}</b><br><span class="muted">${esc(p.method)}</span></td><td><div class="actions"><button data-paystub="${p.id}" type="button">PDF</button>${action('payroll',p.id)}</div></td></tr>`));
  if($('retentionsTable')) $('retentionsTable').innerHTML=`<div class="section-head"><h3>Retenciones por pagar</h3><span class="limit-chip">Pendiente ${money(retentionPendingAmount())}</span></div>`+table(['Fecha','Empleado','Tipo','Destino','Monto','Estado','Fecha límite','Pagado','Acción'],state.payrollRetentions.map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(r.teamName)}</td><td>${esc(r.type)}</td><td>${esc(r.destination)}</td><td><b>${money(r.amount)}</b></td><td>${statusChip(retentionStatus(r))}</td><td>${esc(r.dueDate||'—')}</td><td>${esc(r.paidAt||'—')}</td><td><div class="actions">${retentionStatus(r)==='Pendiente'?`<button data-pay-retention="${r.id}" type="button">Marcar pagada</button>`:''}${action('payrollRetentions',r.id)}</div></td></tr>`));
  $('assetsTable').innerHTML=table(['Activo','Cliente','Categoría','Ubicación','Estado','Garantía','Acción'],state.assets.map(a=>`<tr><td><b>${esc(assetName(a))}</b><br><span class="muted">${esc(a.notes||'')}</span></td><td>${esc(a.clientName||'Sin cliente')}</td><td>${esc(assetCategory(a))}</td><td>${esc(assetLocation(a))}</td><td>${esc(assetStatus(a))}</td><td>${esc(a.warranty||'')}</td><td>${action('assets',a.id)}</td></tr>`));
  $('suppliersTable').innerHTML=table(['Suplidor','Contacto','Crédito','Compras','Pagado','Balance','Acción'],state.suppliers.map(s=>`<tr><td><b>${esc(s.name)}</b><br><span class="muted">${esc(s.category||'')} ${(s.fields||[]).filter(Boolean).map(esc).join(' · ')}</span></td><td>${esc(s.phone)}<br><span class="muted">${esc(s.email)}</span><br>${s.whatsapp?`<a href="https://wa.me/${String(s.whatsapp).replace(/\D/g,'')}" target="NexusWhatsapp">WhatsApp</a>`:''}</td><td>${money(s.creditLimit)}</td><td>${money(supplierPurchasesTotal(s.id))}</td><td>${money(supplierPaid(s.id))}</td><td><b>${money(supplierBalance(s.id))}</b></td><td>${action('suppliers',s.id)}</td></tr>`));
  $('supplierPaymentsTable').innerHTML=table(['Fecha','Suplidor','Compra','Método','Monto','Nota','Acción'],state.supplierPayments.map(p=>`<tr><td>${esc(p.date)}</td><td>${esc(p.supplierName)}</td><td>${esc(p.purchaseNumber||'General')}</td><td>${esc(p.method)}</td><td>${money(p.amount)}</td><td>${esc(p.note)}</td><td>${action('supplierPayments',p.id)}</td></tr>`));
  $('purchasesTable').innerHTML=table(['Fecha','Suplidor','Concepto','Vence','Total','Pagado','Balance','Estado','Acción'],state.purchases.map(p=>`<tr><td>${esc(p.date)}</td><td>${esc(p.supplierName)}</td><td><b>${esc(p.number||p.reference||'')}</b><br><span class="muted">${esc(p.concept)}</span></td><td>${esc(p.dueDate||'—')}</td><td>${money(p.total)}</td><td>${money(purchasePaid(p.id))}</td><td><b>${money(purchaseBalance(p))}</b></td><td>${statusChip(purchaseStatus(p))}</td><td><button type="button" data-purchase-print="${esc(p.id)}">Imprimir orden</button>${action('purchases',p.id)}</td></tr>`));
  renderQuotesTable();
  $('servicesTable').innerHTML=table(['Fecha',i.client,'Activo','Servicio','Estado','Monto','Factura','Acción'],state.services.map(s=>{const inv=state.invoices.find(x=>x.serviceId===s.id),amount=serviceAmount(s);return `<tr><td>${esc(s.date)}<br><span class="tag">${esc(s.priority||'Normal')}</span></td><td>${esc(s.clientName)}</td><td>${esc(s.assetName||'')}</td><td><b>${esc(serviceTitle(s))}</b><br>${isTransport()?(()=>{const r=transportRouteFromService(s);return `<span class="muted">${esc(r.origin||'')} → ${esc(r.destination||'')} ${r.miles?`· ${Number(r.miles).toFixed(2)} mi`:''}</span><br>${routeLink(r.origin,r.destination,'Abrir ruta')}`})():`<span class="muted">${esc((s.fields||[]).filter(Boolean).slice(0,3).join(' · '))}</span>`}</td><td><span class="status-chip">${esc(s.status||'Pendiente')}</span></td><td>${money(amount)}</td><td>${inv?esc(inv.number):`<button data-invoice="${s.id}" type="button">Facturar</button>`}</td><td><div class="actions"><button data-dup-service="${s.id}" type="button">Duplicar</button>${action('services',s.id)}</div></td></tr>`}));
  document.querySelectorAll('[data-invoice]').forEach(b=>b.onclick=()=>createInvoice(b.dataset.invoice));
  document.querySelectorAll('[data-client-summary]').forEach(b=>b.onclick=()=>showClientSummary(b.dataset.clientSummary));
  document.querySelectorAll('[data-client-quote]').forEach(b=>b.onclick=()=>newQuoteForClient(b.dataset.clientQuote));
  document.querySelectorAll('[data-client-service]').forEach(b=>b.onclick=()=>newServiceForClient(b.dataset.clientService));
  document.querySelectorAll('[data-dup-service]').forEach(b=>b.onclick=()=>duplicateService(b.dataset.dupService));
  document.querySelectorAll('[data-paystub]').forEach(b=>b.onclick=()=>previewPaystub(b.dataset.paystub));
  document.querySelectorAll('[data-pay-retention]').forEach(b=>b.onclick=()=>markRetentionPaid(b.dataset.payRetention));
  renderBillingTable();
  const includesPayment=invoicePaymentFilter(state.invoices);
  $('paymentsTable').innerHTML=table(['Fecha','Factura','Método','Monto','Balance factura','Nota','Acción'],state.payments.map(p=>{const inv=state.invoices.find(x=>x.id===p.invoiceId)||{};return `<tr><td>${esc(p.date)}</td><td>${esc(p.invoiceNumber)}</td><td>${esc(p.method)}${p.reference?`<br><small>${esc(p.reference)}</small>`:''}</td><td>${money(p.amount)}</td><td>${inv.id?money(invoiceBalance(inv)):'—'}</td><td>${esc(p.note)}${includesPayment(p)?'':' <small class="muted">Excluido de caja: factura anulada o sin vínculo</small>'}</td><td>${action('payments',p.id)}</td></tr>`;}));
  let running=0;
  const cashRows=[...state.cashflow].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))).map(x=>{running += (x.type==='Gasto'?-1:1)*Number(x.amount||0);return `<tr><td>${esc(x.date)}</td><td>${esc(x.type)}</td><td>${esc(x.concept)}</td><td>${money(x.amount)}</td><td><b>${money(running)}</b></td><td>${action('cashflow',x.id)}</td></tr>`;});
  $('cashTable').innerHTML=table(['Fecha','Tipo','Concepto','Monto','Balance','Acción'],cashRows);
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>remove(...b.dataset.del.split(':')));
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editRecord(...b.dataset.edit.split(':')));
}

function plans(){
  const pendingAny = latestPlanRequest();
  $('plansGrid').innerHTML=`<div class="plan full"><h3>Activación</h3><small class="muted">${esc(planRequestStatusText())}</small></div>`+
  Object.entries(PLANS).map(([id,p])=>{
    const active=currentPlanId()===id;
    const pending=pendingPlanRequest(id);
    const blockedByOtherPending=!!pendingAny && !pending && !active;
    const isEnterprise=id==='enterprise';
    const label=isEnterprise&&active?'PLAN MÁXIMO':active?'Plan actual':pending?'Solicitud pendiente':blockedByOtherPending?'Solicitud en revisión':(links()[id]?'Solicitar / pagar':'Solicitar revisión');
    const chip=isEnterprise?`<small class="ok-chip">👑 PLAN EMPRESARIAL</small>`:(active?`<small class="ok-chip">Plan actual</small>`:(pending?`<small class="pending-chip">Pendiente de activación</small>`:''));
    return `<div class="plan ${active?'featured':''} ${isEnterprise?'enterprise-plan':''}"><h3>${isEnterprise?'👑 '+p.name:p.name}</h3><div class="price">${p.price}</div><p>${p.features.join('<br>')}</p>${chip}<button type="button" data-plan="${id}" class="${active?'ghost':'primary'}" ${(active&&isEnterprise)||active||pending||blockedByOtherPending?'disabled':''}>${label}</button></div>`
  }).join('');
  document.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>requestPlanChange(b.dataset.plan));
}

function onboardingSteps(){
  const p=profile();
  return [
    {icon:'🏢', title:'Negocio', done:!!p.businessName && p.businessName!=='Mi Negocio', text:p.businessName||'Mi Negocio'},
    {icon:'🏭', title:'Industria', done:!!p.industry, text:industry().name},
    {icon:'🌐', title:'Idioma', done:!!p.language, text:(p.language||'es')==='en'?'English':'Español'},
    {icon:'🖼', title:'Logo', done:!!(p.logoDashboard||p.logoPdf), text:(p.logoDashboard||p.logoPdf)?'Completo':'Pendiente'},
    {icon:'👥', title:'Primer cliente', done:state.clients.length>0, text:String(state.clients.length)},
    {icon:'🧾', title:'Primera factura', done:state.invoices.length>0, text:String(state.invoices.length)}
  ];
}
function onboardingProgress(){
  const steps=onboardingSteps();
  return Math.round((steps.filter(x=>x.done).length/steps.length)*100);
}
function shouldShowWelcome(){
  const p=profile();
  if(p.onboardingComplete || p.onboardingSkipped) return false;
  return onboardingProgress() < 100;
}
function renderWelcomeCenter(){
  const box=$('welcomeCenter'); if(!box) return;
  const steps=onboardingSteps();
  const pct=onboardingProgress();
  $('welcomeProgressBar') && ($('welcomeProgressBar').style.width=pct+'%');
  $('welcomeSteps') && ($('welcomeSteps').innerHTML=steps.map(s=>`<div class="welcome-step ${s.done?'done':''}"><span>${s.done?'✓':s.icon}</span><div><b>${T(s.title)}</b><small>${esc(T(s.text))}</small></div></div>`).join(''));
  box.classList.toggle('hidden',!shouldShowWelcome());
  box.setAttribute('aria-hidden',shouldShowWelcome()?'false':'true');
  const close=$('welcomeClose'); if(close) close.onclick=async()=>{await setDoc(profRef(),{onboardingSkipped:true,updatedAt:serverTimestamp()},{merge:true});};
  const settings=$('welcomeSettings'); if(settings) settings.onclick=()=>{box.classList.add('hidden');show('settings');};
  const demo=$('welcomeLoadDemo'); if(demo) demo.onclick=async()=>{await clearDemoData(profile().industry||'hvac'); await loadIndustryDemo(profile().industry||'hvac');};
  const finish=$('welcomeFinish'); if(finish) finish.onclick=async()=>{await setDoc(profRef(),{onboardingComplete:true,onboardingSkipped:false,updatedAt:serverTimestamp()},{merge:true});};
}
function renderHomePolish(){
  renderNexusDaily();
  const ct=$('controlStrip'); if(!ct) return;
  const f=financialSummary(), o=operationalSummary();
  const q=quoteSummary();
  ct.innerHTML=[
    ['Cotizaciones abiertas',q.open,'quotes'],
    ['Potencial COT',money(q.openValue+q.approvedValue),'quotes'],
    ['Por cobrar',money(f.receivable),'billing'],
    ['Vencido',money(f.overdue),'billing'],
    ['Por pagar',money(o.purchaseDebt),'purchases'],
    ['Nómina',money(o.payrollDue),'payroll'],
    ['Obligaciones',money(obligationSummary().total),'payroll']
  ].map(([a,b,v])=>`<button class="control-card" type="button" data-control-view="${v}"><span>${T(a)}</span><b>${b}</b></button>`).join('');
  document.querySelectorAll('[data-control-view]').forEach(b=>b.onclick=()=>show(b.dataset.controlView));
}


/* V90 — Contratos de servicios (módulo nativo)
   Usa la misma sesión, Firestore y ciclo de render de Nexus. */
function contractNumber(){
  const year=new Date().getFullYear();
  const nums=(state.contracts||[]).map(c=>Number(String(c.number||'').match(/(\d+)$/)?.[1]||0));
  return `CTR-${year}-${String(Math.max(0,...nums)+1).padStart(3,'0')}`;
}
function contractClientOptions(){
  return state.clients.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'es',{sensitivity:'base'}))
    .map(c=>({value:c.id,label:c.name||'Cliente'}));
}
function contractFromQuote(q){
  const c=clientBy(q.clientId)||{}, totals=quoteTotals(q);
  const items=quoteItemsFallback(q).map(i=>({...i}));
  const scope=[q.title||q.serviceType||'',q.assetName?`Equipo: ${q.assetName}`:'',
    ...items.map(i=>`${i.qty??1} × ${i.description||i.desc||'Servicio'} — ${money(i.price)} c/u — ${money(Number(i.qty??1)*Number(i.price||0))}`),
    `Subtotal: ${money(totals.subtotal)} · IVU: ${money(totals.ivu)} · Total: ${money(totals.total)}`].filter(Boolean).join('\n');
  return {sourceQuoteId:q.id,sourceQuoteNumber:q.number||'',clientId:q.clientId||'',
    clientName:q.clientName||c.name||'',clientPhone:q.clientPhone||c.phone||'',clientEmail:q.clientEmail||c.email||'',
    number:contractNumber(),date:today(),place:'Puerto Rico',
    address:q.workAddress||q.address||[c.address,c.city].filter(Boolean).join(', '),
    service:scope,amount:money(totals.total),paymentTerms:q.paymentTerms||'',
    conditions:[q.notes,q.terms].filter(Boolean).join('\n\n'),
    startDate:'',endDate:'',frequency:'',termination:'',items,subtotal:totals.subtotal,ivu:totals.ivu,total:totals.total,taxPercent:totals.taxPercent};
}
function openContractFromQuote(id){
  const q=state.quotes.find(q=>q.id===id);if(!q)return;
  if(!clientBy(q.clientId)?.id)return alert('El cliente de esta cotización ya no existe. Actualiza la cotización antes de crear el contrato.');
  state.editingContractId=null;
  state.contractQuoteDraft=contractFromQuote(q);
  show('contracts');
  openV2Form('contractForm');
}
function contractDraftFromForm(){
  const c=clientBy($('ctClient')?.value||'');
  const source=(state.editingContractId?state.contracts.find(x=>x.id===state.editingContractId):state.contractQuoteDraft)||{};
  const provenance=source.sourceQuoteId?Object.fromEntries(['sourceQuoteId','sourceQuoteNumber','items','subtotal','ivu','total','taxPercent'].filter(k=>source[k]!==undefined).map(k=>[k,source[k]])):{};
  return {
    ...provenance,
    clientId:c.id||'',clientName:c.name||'',clientPhone:c.phone||'',clientEmail:c.email||'',
    number:$('ctNumber')?.value||contractNumber(),
    date:$('ctDate')?.value||today(),
    place:$('ctPlace')?.value||'Puerto Rico',
    address:$('ctAddress')?.value||c.address||'',
    service:$('ctService')?.value||'',
    startDate:$('ctStart')?.value||'',
    endDate:$('ctEnd')?.value||'',
    frequency:$('ctFrequency')?.value||'',
    amount:$('ctAmount')?.value||'',
    paymentTerms:$('ctPaymentTerms')?.value||'',
    conditions:$('ctConditions')?.value||'',
    termination:$('ctTermination')?.value||''
  };
}
function buildContractText(d){
  const p=profile(), provider=p.businessName||'EL PROVEEDOR';
  return `CONTRATO DE PRESTACIÓN DE SERVICIOS

CONTRATO NÚM.: ${d.number||'________________'}

En ${d.place||'________________'}, Puerto Rico, a ${d.date||'________________'}, comparecen ${provider}, en adelante “EL PROVEEDOR”, y ${d.clientName||'EL CLIENTE'}, en adelante “EL CLIENTE”.

PRIMERO — OBJETO Y ALCANCE
EL PROVEEDOR prestará los siguientes servicios:
${d.sourceQuoteId?'Cotización de referencia: '+(d.sourceQuoteNumber||d.sourceQuoteId)+'\n':''}${d.service||'________________________________________________________________'}

SEGUNDO — LUGAR DEL SERVICIO
Los servicios se realizarán en:
${d.address||'________________________________________________________________'}

TERCERO — VIGENCIA Y PROGRAMACIÓN
Fecha de inicio: ${d.startDate||'________________'}.
Fecha de terminación, si aplica: ${d.endDate||'________________'}.
Frecuencia / programación: ${d.frequency||'Según coordinación entre las partes.'}

CUARTO — HONORARIOS Y FORMA DE PAGO
Tarifa o monto acordado: ${d.amount||'Según cotización o acuerdo vigente.'}
Condiciones de pago: ${d.paymentTerms||'Pago según lo acordado entre las partes.'}

QUINTO — CONDICIONES DEL SERVICIO
${d.conditions||'EL CLIENTE facilitará acceso razonable al lugar de trabajo y EL PROVEEDOR realizará los servicios conforme al alcance acordado y a condiciones seguras de trabajo.'}

SEXTO — CANCELACIÓN O TERMINACIÓN
${d.termination||'Cualquiera de las partes podrá solicitar la terminación del acuerdo sujeto a los compromisos, servicios y balances pendientes existentes a la fecha de terminación.'}

SÉPTIMO — ACEPTACIÓN
Las partes declaran que han leído, entendido y aceptado las condiciones de este contrato.

________________________________
EL PROVEEDOR
${provider}

________________________________
EL CLIENTE
${d.clientName||'________________'}

Fecha: __________________________`;
}
function renderContractForm(){
  const f=$('contractForm'); if(!f)return;
  const selected=state.editingContractId ? (state.contracts.find(c=>c.id===state.editingContractId)||{}) : (state.contractQuoteDraft||{});
  f.innerHTML=
    (selected.sourceQuoteId?`<p class="wide muted">Basado en cotización ${esc(selected.sourceQuoteNumber||selected.sourceQuoteId)}. Revisa los datos y completa la vigencia antes de guardar.</p>`:'')+
    select('Cliente','ctClient',contractClientOptions(),selected.clientId||'')+
    input('Contrato #','ctNumber','text',selected.number||contractNumber())+
    input('Fecha','ctDate','date',selected.date||today())+
    input('Lugar','ctPlace','text',selected.place||'Puerto Rico')+
    input('Dirección / lugar del servicio','ctAddress','text',selected.address||'','wide')+
    `<div class="wide"><label for="ctService">Servicio o alcance</label><textarea id="ctService" rows="6">${esc(selected.service||'')}</textarea></div>`+
    input('Fecha inicio','ctStart','date',selected.startDate||'')+
    input('Fecha terminación (si aplica)','ctEnd','date',selected.endDate||'')+
    input('Frecuencia / duración','ctFrequency','text',selected.frequency||'')+
    input('Tarifa / monto','ctAmount','text',selected.amount||'')+
    input('Condiciones de pago','ctPaymentTerms','text',selected.paymentTerms||'','wide')+
    `<div class="wide"><label>Condiciones del servicio</label><textarea id="ctConditions" rows="4">${esc(selected.conditions||'')}</textarea></div>`+
    `<div class="wide"><label>Cancelación / terminación</label><textarea id="ctTermination" rows="3">${esc(selected.termination||'')}</textarea></div>`+
    `<div class="wide"><label>Texto del contrato</label><textarea id="ctBody" rows="20">${esc(selected.body||(selected.sourceQuoteId?buildContractText(selected):''))}</textarea><small class="muted">Puedes editar el texto antes de guardarlo.</small></div>`+
    `<div class="wide form-actions"><button id="generateContractText" type="button">Generar texto</button><button class="primary" type="submit">${state.editingContractId?'Actualizar contrato':'Guardar contrato'}</button>${state.editingContractId||state.contractQuoteDraft?'<button id="cancelContractEdit" type="button" class="ghost">Cancelar edición</button>':''}</div>`;
  if(state.contractQuoteDraft&&!state.editingContractId){
    let generated=$('ctBody').value;
    f.oninput=()=>{
      const d=contractDraftFromForm();
      if($('ctBody').value===generated){generated=buildContractText(d);$('ctBody').value=generated;}
      state.contractQuoteDraft={...d,body:$('ctBody').value};
    };
  }else f.oninput=null;
  const clientSel=$('ctClient');
  if(clientSel)clientSel.onchange=()=>{const c=clientBy(clientSel.value);if(c.id&&!$('ctAddress').value)$('ctAddress').value=[c.address,c.city].filter(Boolean).join(', ');};
  if($('generateContractText'))$('generateContractText').onclick=()=>{$('ctBody').value=buildContractText(contractDraftFromForm());};
  if($('cancelContractEdit'))$('cancelContractEdit').onclick=()=>{state.editingContractId=null;state.contractQuoteDraft=null;renderContractForm();bindContractForm();};
}
function contractPrintHtml(c){
  const p=profile();
  return `<div class="doc-page contract-doc"><div class="contract-doc-head">${p.logoPdf?`<img class="contract-doc-logo" src="${esc(p.logoPdf)}" alt="Logo">`:''}<div class="contract-doc-heading"><h2>CONTRATO DE PRESTACIÓN DE SERVICIOS</h2><p>${esc(p.businessName||'')}</p><small>${esc(c.number||'')} · ${esc(c.date||'')}</small></div></div><div class="doc-body contract-doc-body">${esc(c.body||buildContractText(c))}</div><div class="doc-foot contract-doc-foot">Contrato ${esc(c.number||'')} · ${esc(c.date||'')}</div></div>`;
}
function printServiceContract(id){
  const c=state.contracts.find(x=>x.id===id);if(!c)return;
  const origin=viewMemory.capture();
  const html=contractPrintHtml(c),w=open('','_blank');if(!w)return alert('Permite ventanas emergentes para imprimir.');
  w.document.write(`<html><head><meta charset="utf-8"><title>${esc(c.number||'Contrato')}</title><style>
    @page{size:letter;margin:.48in}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff;color:#111;font-family:Arial,Helvetica,sans-serif}
    .contract-doc{width:100%;min-height:0;margin:0;padding:0;border:0;box-shadow:none;display:block}
    .contract-doc-head{display:flex;align-items:center;justify-content:center;gap:.22in;border-bottom:1px solid #9ca3af;padding:0 0 .13in;margin:0 0 .16in}
    .contract-doc-logo{display:block;width:auto!important;height:auto!important;max-width:1.05in!important;max-height:.72in!important;object-fit:contain!important;flex:0 0 auto}
    .contract-doc-heading{text-align:left}
    .contract-doc-heading h2{font-size:13pt;line-height:1.15;letter-spacing:.04em;margin:0 0 3px;font-weight:700}
    .contract-doc-heading p{font-size:9.5pt;margin:0 0 2px}
    .contract-doc-heading small{font-size:8pt;color:#666}
    .contract-doc-body{white-space:pre-wrap;font-size:9.5pt;line-height:1.32;padding:0;margin:0}
    .contract-doc-foot{margin-top:.12in;padding-top:.07in;border-top:1px solid #ddd;text-align:center;color:#777;font-size:7.5pt}
    @media print{.contract-doc-logo{max-width:1.05in!important;max-height:.72in!important}.contract-doc-head{break-inside:avoid}.contract-doc-body{orphans:3;widows:3}}
  </style></head><body>${html}</body></html>`);
  w.addEventListener('afterprint',()=>setTimeout(()=>{confirm('¿Se imprimió el contrato?');w.close();viewMemory.restore(origin);},0),{once:true});
  w.document.close();setTimeout(()=>{w.focus();w.print();},450);
}
function renderContractsTable(){
  const box=$('contractsTable');if(!box)return;
  const rows=[...(state.contracts||[])].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  if($('contractsCount'))$('contractsCount').textContent=`${rows.length} contrato${rows.length===1?'':'s'}`;
  box.innerHTML=table(['Fecha','Contrato','Cliente','Servicio','Vigencia','Acción'],rows.map(c=>`<tr><td>${esc(c.date||'')}</td><td><b>${esc(c.number||'')}</b></td><td><b>${esc(c.clientName||'')}</b><br><span class="muted">${esc(c.address||'')}</span></td><td>${esc(c.service||'')}</td><td>${esc(c.startDate||'')}${c.endDate?' → '+esc(c.endDate):''}<br><span class="muted">${esc(c.frequency||'')}</span></td><td><div class="actions"><button type="button" data-contract-print="${c.id}">Imprimir / PDF</button><button type="button" data-contract-edit="${c.id}">Editar</button><button type="button" class="danger" data-contract-delete="${c.id}">Borrar</button></div></td></tr>`));
  box.querySelectorAll('[data-contract-print]').forEach(b=>b.onclick=()=>printServiceContract(b.dataset.contractPrint));
  box.querySelectorAll('[data-contract-edit]').forEach(b=>b.onclick=()=>{state.editingContractId=b.dataset.contractEdit;renderContractForm();bindContractForm();openV2Form('contractForm');});
  box.querySelectorAll('[data-contract-delete]').forEach(b=>b.onclick=async()=>{if(confirm('¿Borrar este contrato?'))await deleteDoc(docPath('contracts',b.dataset.contractDelete));});
}
function bindContractForm(){
  const f=$('contractForm');if(!f||f.dataset.bound==='1')return;f.dataset.bound='1';
  f.onsubmit=async e=>{
    e.preventDefault();
    const d=contractDraftFromForm();if(!d.clientId)return alert('Selecciona un cliente.');
    const submit=f.querySelector('button[type=\"submit\"]');
    const oldText=submit?.textContent||'Guardar contrato';
    if(submit){submit.disabled=true;submit.textContent='Guardando…';}
    try{
      const payload={...d,body:$('ctBody')?.value?.trim()||buildContractText(d),updatedAt:serverTimestamp()};
      if(state.editingContractId){await updateDoc(docPath('contracts',state.editingContractId),payload);state.editingContractId=null;}
      else {
        const ref=await add('contracts',{...payload,createdAt:serverTimestamp()});
        if(!ref)return;
      }
      state.contractQuoteDraft=null;
      alert('Contrato guardado correctamente.');
      return true;
    }catch(err){
      console.error('Error guardando contrato:',err);
      alert('No se pudo guardar el contrato. '+(err?.code==='permission-denied'?'Firestore no tiene autorizada la colección contracts. Actualiza las reglas de Firebase incluidas en esta versión.':(err?.message||err)));
    }finally{if(submit){submit.disabled=false;submit.textContent=oldText;}}
  };
}
const __v90Forms=forms;
forms=function(){__v90Forms();renderContractForm();};
const __v90Tables=tables;
tables=function(){__v90Tables();renderContractsTable();};

const desktopStripe=setupMobileStripe({
  db,auth,projectId:firebaseConfig.projectId,state,money,esc,collection,doc,
  runTransaction,getDocsFromServer,serverTimestamp,refresh:render,
  guidedInvoice:()=>state.invoices.find(invoice=>invoice.id===$('pInvoice')?.value)
});

function render(){
  if(activeGuidedForm)return;
  desktopStripe.render();
  return viewMemory.preserve(()=>renderContent());
}
function renderContent(){if(state.activeView==='reports'&&$('reportWorkspace').open)renderReportOverview();if(state.activeView==='labor')renderInvoiceLabor($('labor'),state.invoices,laborToday(),money,esc,invoiceStatus,previewInvoice);document.body.dataset.industry=profile().industry;setVisuals();nav();forms();enhancePurchaseForm();bindSearchableClientFields();bindContractForm();bindServiceItems();bindQuoteItems();bindServiceProductivity();if(isTransport()){['sOrigin','sDestination','sRouteMiles','sRouteRate','sRouteBase'].forEach(id=>$(id)&&($(id).oninput=updateTransportTotal));updateTransportTotal();}kpis();renderHomePolish();tables();renderModernHome();bindDirectoryControls();plans();renderWelcomeCenter();enforceModuleView();syncPurchaseInventory();$('pageTitle').textContent=state.activeView==='dashboard'?'Inicio':T(industryTitle(state.activeView));$('pageSubtitle').textContent=state.activeView==='dashboard'?'Resumen simple de tu negocio':' ';applyLanguage();}
async function add(c,data){if(!canCreate(c)){alert(`Límite alcanzado en plan ${plan().name}. Mejora tu plan.`);show('plans');return null;}if(c==='invoices')data={...data,number:await nextInvoiceNumber(db,uid(),state.invoices,data.date)};return await addDoc(colPath(c),{...data,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});}

function showClientSummary(id){
  const c=clientBy(id); if(!c.id) return;
  const cs=clientSummary(c);
  const rewards=rewardsHistoryText(rewardsState(c,state.invoices,state.payments,rewardsToday()));
  alert(`${c.name}\n\nServicios: ${cs.services}\nFacturas: ${cs.invoices}\nActivos: ${cs.assets}\nCobrado: ${money(cs.paid)}\nBalance: ${money(cs.balance)}${rewards?'\n\n'+rewards:''}\n\nContacto: ${c.phone||''}\n${c.email||''}\n${c.address||''}${c.accessNotes?'\nReferencia: '+c.accessNotes:''}`);
}
async function duplicateService(id){
  const s=state.services.find(x=>x.id===id); if(!s) return;
  if(!canCreate('services')){alert('Límite de servicios alcanzado.');show('plans');return;}
  const copy={...s,date:today(),status:'Pendiente',createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  delete copy.id; delete copy.createdAt; delete copy.updatedAt;
  for(const key of ['completion','completedAt','startedAt','invoiceId','invoicedAt','dispatchedAt','workOrderNumber','employeePortalId','employeeDispatchKey','employeeLastEventId','employeeLastAction','employeeIssue']) delete copy[key];
  await add('services',copy);
}
async function duplicateInvoice(id){
  const inv=state.invoices.find(x=>x.id===id); if(!inv) return;
  if(!canCreate('invoices')){alert('Límite de facturas alcanzado.');show('plans');return;}
  const copy={...inv,number:'INV-'+String(Date.now()).slice(-7),date:today(),dueDate:plusDays(15),status:'Pendiente',serviceId:'',createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  delete copy.id; delete copy.createdAt; delete copy.updatedAt; delete copy.printedAt;
  delete copy.inventoryUsage; delete copy.materialCost;
  copy.items=copy.items?.map(({inventoryItemId,...item})=>item)||[];
  await add('invoices',copy);
}
async function cancelInvoice(id){
  if(!confirm('¿Cancelar esta factura?')) return;
  try{await cancelInvoiceInventory(id);}catch(error){alert(error.message);}
}


async function markRetentionPaid(id){
  const r=state.payrollRetentions.find(x=>x.id===id); if(!r) return;
  if(!confirm(`¿Marcar esta retención como pagada?\n${retentionLabel(r)}\n${money(r.amount)}`)) return;
  const paidAt=today();
  await updateDoc(docPath('payrollRetentions',id),{status:'Pagada',paidAt,updatedAt:serverTimestamp()});
  await add('cashflow',{sourceModule:'payrollRetentions',sourceId:r.id,date:paidAt,type:'Gasto',concept:`Pago retención ${r.type||''} · ${r.destination||''}`,amount:Number(r.amount||0),note:`Empleado: ${r.teamName||''} · Nómina: ${r.payrollId||''}`});
}

async function remove(c,id){
  if(c==='invoices'){
    if(!confirm('¿Anular esta factura? Sus cobros saldrán de los totales y quedarán en el historial.'))return;
    try{
      await cancelInvoiceInventory(id);
    }catch(error){alert('No se pudo anular la factura: '+error.message);}
    return;
  }
  if(confirm('¿Borrar registro?'))await deleteDoc(docPath(c,id));
}

const EDIT_LABELS={
  name:'Nombre',phone:'Teléfono',email:'Email',city:'Ciudad',address:'Dirección',altName:'Contacto alterno',altPhone:'Teléfono alterno',altEmail:'Email alterno',tags:'Etiquetas',notes:'Notas',personalId:'Identificación personal ID',ssn:'Seguro Social',socialSecurity:'Seguro Social',driverLicense:'Licencia de conducir',assignedVehicleId:'Vehículo asignado',assignedVehicleName:'Vehículo asignado',
  clientId:'Cliente',clientName:'Cliente',assetId:'Activo',assetName:'Activo',teamId:'Empleado / Equipo',teamName:'Empleado / Equipo',date:'Fecha',dueDate:'Vencimiento',status:'Estado',priority:'Prioridad',serviceType:'Tipo de servicio',title:'Título / Descripción',amount:'Monto',subtotal:'Subtotal',tax:'Impuesto',total:'Total',
  role:'Cargo',salary:'Salario',rate:'Tarifa',retention:'Retención',startDate:'Fecha de ingreso',category:'Categoría',brand:'Marca',model:'Modelo',location:'Ubicación',value:'Valor',warranty:'Garantía',serial:'Número de serie',purchaseDate:'Fecha de compra',expirationDate:'Fecha de caducidad',warrantyExpirationDate:'Vencimiento de garantía',nextMaintenanceDate:'Próximo mantenimiento',industry:'Industria',
  whatsapp:'WhatsApp',contact:'Contacto',creditLimit:'Límite de crédito',openingBalance:'Balance inicial',supplierId:'Suplidor',supplierName:'Suplidor',purchaseId:'Compra',purchaseNumber:'Compra',method:'Método',note:'Nota',
  period:'Periodo',hours:'Horas',overtime:'Horas extra',gross:'Bruto',bonus:'Bono',retention:'Retenciones',advance:'Adelanto',deductions:'Otros descuentos',net:'Neto',concept:'Concepto',reference:'Referencia',number:'Número',
  invoiceId:'Factura',invoiceNumber:'Factura',type:'Tipo',items:'Partidas / Items',fields:'Campos adicionales',route:'Ruta',terms:'Términos',serviceTitle:'Servicio',quoteId:'Cotización',quoteNumber:'Cotización',validUntil:'Válida hasta',approvedAt:'Aprobada el',convertedServiceId:'Servicio convertido',paid:'Pagado',balance:'Balance',destination:'Destino',dueDate:'Fecha límite',paidAt:'Fecha de pago',intervalMonths:'Intervalo meses',channel:'Canal',sourceType:'Origen',sourceId:'ID origen',completedAt:'Completado el',reference:'Referencia'
};
const EDIT_ORDER={
  clients:['name','phone','email','city','address','altName','altPhone','altEmail','tags','notes'],
  services:['clientId','assetId','teamId','date','status','priority','serviceType','title','amount','items','fields','route'],
  followups:['clientId','assetId','type','title','dueDate','intervalMonths','status','priority','channel','note','sourceType','sourceId','completedAt'],
  quotes:['number','clientId','assetId','teamId','date','validUntil','status','priority','serviceType','title','items','subtotal','ivu','taxPercent','total','notes','terms','convertedServiceId'],
  team:['name','phone','email','personalId','ssn','driverLicense','assignedVehicleId','role','status','salary','rate','retention','startDate'],
  assets:['clientId','industry','name','category','brand','model','serial','location','status','value','date','purchaseDate','expirationDate','warrantyExpirationDate','nextMaintenanceDate','warranty','notes'],
  suppliers:['name','phone','whatsapp','email','contact','category','creditLimit','openingBalance','fields'],
  supplierPayments:['supplierId','purchaseId','date','method','amount','note'],
  payroll:['teamId','date','period','hours','overtime','gross','bonus','retention','advance','deductions','net','method','note'],
  purchases:['supplierId','date','dueDate','concept','reference','subtotal','tax','total','status','note'],
  invoices:['number','date','dueDate','clientId','clientName','serviceTitle','items','subtotal','ivu','taxPercent','total','status','notes','terms'],
  payments:['invoiceId','date','method','amount','note'],
  cashflow:['date','type','concept','amount'],
  payrollRetentions:['teamId','payrollId','date','type','destination','amount','status','dueDate','paidAt','reference','note']
};
function ensureEditModal(){
  let m=$('editModal');
  if(m) return m;
  const wrap=document.createElement('div');
  wrap.id='editModal';
  wrap.className='edit-modal hidden';
  wrap.innerHTML=`<div class="edit-backdrop" data-close-edit></div><div class="edit-panel card"><div class="edit-head"><div><span class="pill">Editar</span><h2 id="editTitle">Editar registro</h2></div><button class="icon-btn" data-close-edit type="button">×</button></div><form id="editForm" class="form-grid edit-form"></form><div class="edit-actions"><button id="editInvoiceBack" type="button" hidden>Atrás</button><button type="button" data-close-edit>Cancelar</button><button id="editSave" class="primary" type="button">Guardar cambios</button></div></div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close-edit]').forEach(b=>b.onclick=closeEditModal);
  return wrap;
}
function closeEditModal(){
  if(state.editing?.savingInvoice)return;
  const modal=$('editModal');
  if(modal){
    const guided=modal.classList.contains('invoice-wizard');
    modal.classList.add('hidden');
    modal.classList.remove('invoice-wizard');
    modal.onkeydown=null;
    $('editInvoiceBack').hidden=true;
    $('editInvoiceBack').onclick=null;
    if(guided){
      const panel=modal.querySelector('.edit-panel');
      ['role','aria-modal','aria-labelledby'].forEach(attribute=>panel.removeAttribute(attribute));
      $('newInvoice').focus();
    }
    $('editForm').onsubmit=null;
    $('editSave').textContent='Guardar cambios';
    modal.querySelector('.edit-head .pill').textContent='Editar';
  }
  state.editing=null;
}
function editType(k,v){
  if(['weight','amount','subtotal','tax','total','ivu','taxPercent','salary','rate','retention','value','creditLimit','openingBalance','hours','overtime','gross','bonus','advance','deductions','net'].includes(k)) return 'number';
  if(String(k).toLowerCase().includes('date') || k==='date' || k==='dueDate' || k==='startDate') return 'date';
  if(['notes','note','address','items','fields','route'].includes(k)) return 'textarea';
  return 'text';
}
function editOptions(c,k,val){
  if(k==='clientId') return state.clients.map(x=>({value:x.id,label:x.name}));
  if(k==='assetId') return [{value:'',label:isGrooming()?'Selecciona mascota':'Sin activo'},...state.assets.map(x=>({value:x.id,label:assetName(x)}))];
  if(k==='teamId') return [{value:'',label:'Sin equipo'},...state.team.map(x=>({value:x.id,label:x.name}))];
  if(k==='assignedVehicleId') return [{value:'',label:'Sin vehículo'},...vehicleAssetOptions().map(x=>({value:x.id,label:assetLabel(x)}))];
  if(k==='supplierId') return state.suppliers.map(x=>({value:x.id,label:x.name}));
  if(k==='purchaseId') return [{value:'',label:'Sin compra'},...state.purchases.map(x=>({value:x.id,label:x.number||x.concept||x.id}))];
  if(k==='invoiceId') return state.invoices.map(x=>({value:x.id,label:x.number||x.id}));
  if(k==='status'){
    if(c==='followups') return ['Programado','Próximo','Vencido','Completado','Cancelado'].map(x=>({value:x,label:x}));
    if(c==='quotes') return ['Borrador','Enviada','Aprobada','Rechazada','Convertida','Vencida'].map(x=>({value:x,label:x}));
    if(c==='payrollRetentions') return ['Pendiente','Pagada','Aplicada','Cancelada'].map(x=>({value:x,label:x}));
    if(c==='invoices') return ['Pendiente','Parcial','Pagada','Vencida','Cancelada'].map(x=>({value:x,label:x}));
    if(c==='team') return ['Activo','Inactivo','Suspendido'].map(x=>({value:x,label:x}));
    if(c==='assets') return ['Activo','Inactivo','En garantía','Fuera de servicio'].map(x=>({value:x,label:x}));
    return ['Pendiente','En proceso','Completado','Cancelado'].map(x=>({value:x,label:x}));
  }
  if(k==='priority') return ['Baja','Normal','Alta','Urgente'].map(x=>({value:x,label:x}));
  if(k==='type' && c==='followups' && isGrooming())return ['Grooming','Cotización','Cobro','Otro'].map(x=>({value:x,label:x}));
  if(k==='type' && c==='followups') return ['Mantenimiento','Cotización','Instalación','Servicio','Garantía','Cobro','Otro'].map(x=>({value:x,label:x}));
  if(k==='channel') return ['WhatsApp','Llamada','Email','Visita'].map(x=>({value:x,label:x}));
  if(k==='method') return ['ATH Móvil','Stripe','PayPal','Transferencia','Cheque','Efectivo','Tarjeta'].map(x=>({value:x,label:x}));
  if(k==='type') return ['Ingreso','Gasto'].map(x=>({value:x,label:x}));
  if(k==='industry') return Object.entries(INDUSTRIES).map(([id,x])=>({value:id,label:x.name}));
  if(k==='serviceType') return servicesForCurrentIndustry().map(x=>({value:x,label:x}));
  return null;
}
function editSelectHtml(label,id,opts,val='',cls=''){
  const has=opts.some(o=>String(o.value)===String(val));
  const full=(!has && val!==undefined && val!==null && String(val)!=='') ? [{value:val,label:String(val)+' (actual)'} , ...opts] : opts;
  return select(label,id,full,val,cls);
}
function editFieldHtml(c,k,v){
  if(c==='clients' && k==='tags') return clientTagsSelectHtml('edit_tags',v);
  const label=({breed:'Raza',size:'Tamaño',weight:'Peso (lb)',birthDate:'Fecha de nacimiento',sex:'Sexo',petColor:'Color',healthNotes:'Alergias / condiciones',temperament:'Comportamiento',groomingPreferences:'Preferencias de corte'}[k])||(isGrooming()&&k==='nextMaintenanceDate'?'Próxima visita':EDIT_LABELS[k]||k);
  const opts=editOptions(c,k,v);
  if(opts) return editSelectHtml(label,'edit_'+k,opts,v,'');
  const type=editType(k,v);
  if(type==='textarea'){
    let out = (typeof v==='object' && v!==null) ? JSON.stringify(v,null,2) : (v??'');
    return `<div class="wide"><label>${esc(label)}</label><textarea id="edit_${esc(k)}" rows="${['items','fields','route'].includes(k)?6:3}" placeholder="${esc(label)}">${esc(out)}</textarea></div>`;
  }
  return input(label,'edit_'+k,type,v??'', type==='number'?'':'');
}
function normalizeEditRecord(c,r){
  const x={...r};
  if(!x.clientId && x.clientName){const cl=state.clients.find(c=>String(c.name||'').toLowerCase()===String(x.clientName||'').toLowerCase()); if(cl)x.clientId=cl.id;}
  if(!x.assetId && x.assetName){const a=state.assets.find(a=>assetName(a)===x.assetName || a.name===x.assetName); if(a)x.assetId=a.id;}
  if(!x.teamId && x.teamName){const t=state.team.find(t=>String(t.name||'').toLowerCase()===String(x.teamName||'').toLowerCase()); if(t)x.teamId=t.id;}
  if(!x.supplierId && x.supplierName){const sp=state.suppliers.find(s=>String(s.name||'').toLowerCase()===String(x.supplierName||'').toLowerCase()); if(sp)x.supplierId=sp.id;}
  if(!x.purchaseId && x.purchaseNumber){const pu=state.purchases.find(p=>String(p.number||p.reference||'')===String(x.purchaseNumber)); if(pu)x.purchaseId=pu.id;}
  if(!x.invoiceId && x.invoiceNumber){const inv=state.invoices.find(i=>String(i.number||'')===String(x.invoiceNumber)); if(inv)x.invoiceId=inv.id;}
  if(c==='services' && x.items===undefined) x.items=[];
  if(c==='quotes' && x.items===undefined) x.items=[];
  if(c==='services' && x.fields===undefined) x.fields=[];
  if(c==='invoices' && x.items===undefined) x.items=[];
  if(c==='invoices' && x.terms===undefined) x.terms='Pago según acuerdo.';
  return x;
}
function editKeys(c,r){
  const base=c==='assets' && r.category==='Mascota'?['clientId','name','breed','size','weight','birthDate','sex','petColor','healthNotes','temperament','groomingPreferences','nextMaintenanceDate','notes']:(EDIT_ORDER[c]||[]);
  const skip=[...(c==='assets'&&r.category==='Mascota'?['industry','category','brand','model','serial','location','status','value','date','purchaseDate','expirationDate','warrantyExpirationDate','warranty','clientName']:[]),'id','createdAt','updatedAt','uid','userId','employeePortal','employeePortalId','employeeDispatchKey','employeeLastEventId','employeeLastAction'];
  const extras=Object.keys(r).filter(k=>!skip.includes(k) && !base.includes(k));
  return [...base,...extras];
}
function readEditValue(k,original){
  if(k==='tags') return readClientTags('edit_tags');
  const el=$('edit_'+k); if(!el) return undefined;
  const type=editType(k,original);
  const raw=el.value;
  if(k==='ssn' || k==='socialSecurity') return formatSSNInput(raw);
  if(type==='number') return Number(raw||0);
  if(['items','fields','route'].includes(k)){
    try{return raw.trim()?JSON.parse(raw):(['items','fields'].includes(k)?[]:{});}catch(e){throw new Error(`El campo ${EDIT_LABELS[k]||k} debe tener formato JSON válido.`);}
  }
  return raw;
}

function editServiceItemsHtml(items){
  const arr=(Array.isArray(items) && items.length) ? items : [{description:'',qty:1,price:''}];
  return arr.map((it,idx)=>`<div class="service-line" data-edit-service-line>
    <div class="line-number">${idx+1}</div>
    <input class="edit-svc-desc" placeholder="Descripción del servicio / partida" value="${esc(it.description||'')}">
    <input class="edit-svc-qty" type="number" step="0.01" min="0" placeholder="Cant." value="${esc(it.qty ?? 1)}">
    <input class="edit-svc-price" type="number" step="0.01" min="0" placeholder="Precio" value="${esc(it.price ?? '')}">
    <button class="danger mini" data-edit-remove-line type="button">×</button>
  </div>`).join('');
}
function getEditServiceItems(){
  return [...document.querySelectorAll('[data-edit-service-line]')].map(row=>({
    description: row.querySelector('.edit-svc-desc')?.value.trim() || '',
    qty: Number(row.querySelector('.edit-svc-qty')?.value || 1),
    price: Number(row.querySelector('.edit-svc-price')?.value || 0)
  })).filter(it=>it.description || it.price > 0);
}
function updateEditServiceTotal(){
  const total=serviceItemsTotal(getEditServiceItems());
  const badge=$('edit_sItemsTotal');
  const amount=$('edit_amount');
  if(badge) badge.textContent=money(total);
  if(amount && total>0) amount.value=total.toFixed(2);
}
function bindEditServiceItems(){
  const addBtn=$('edit_addServiceLine');
  if(addBtn) addBtn.onclick=()=>{
    const box=$('editServiceItemsBox');
    if(!box) return;
    box.insertAdjacentHTML('beforeend',editServiceItemsHtml([{description:'',qty:1,price:''}]));
    bindEditServiceItems();
    updateEditServiceTotal();
  };
  document.querySelectorAll('[data-edit-remove-line]').forEach(btn=>btn.onclick=()=>{
    const rows=document.querySelectorAll('[data-edit-service-line]');
    const row=btn.closest('[data-edit-service-line]');
    if(rows.length>1) row.remove();
    else row.querySelectorAll('input').forEach((i,idx)=>i.value=idx===1?'1':'');
    updateEditServiceTotal();
  });
  document.querySelectorAll('.edit-svc-desc,.edit-svc-qty,.edit-svc-price').forEach(el=>el.oninput=updateEditServiceTotal);
  updateEditServiceTotal();
}
function editTransportRouteHtml(route){
  const r=route || {};
  if(!isTransport() && !r.origin && !r.destination) return '';
  return `<div class="wide route-box"><div class="route-grid">
    ${input('Origen','edit_route_origin','text',r.origin||'','wide')}
    ${input('Destino','edit_route_destination','text',r.destination||'','wide')}
    ${input('Millas Google','edit_route_miles','number',r.miles??'')}
    ${input('Tarifa por milla','edit_route_rate','number',r.rate??(profile().transportRatePerMile||'2.50'))}
    ${input('Cargo base','edit_route_base','number',r.base??(profile().transportBaseCharge||'0'))}
    <div><label>Ruta</label><button id="edit_openRouteBtn" type="button" class="ghost">Abrir ruta</button></div>
  </div><small id="editRouteCalcPreview" class="muted"></small></div>`;
}
function editRouteFromModal(){
  if(!$('edit_route_origin') && !$('edit_route_destination')) return null;
  const miles=Number($('edit_route_miles')?.value||0);
  const rate=Number($('edit_route_rate')?.value||0);
  const base=Number($('edit_route_base')?.value||0);
  return {origin:$('edit_route_origin')?.value||'',destination:$('edit_route_destination')?.value||'',miles,rate,base,total:base+(miles*rate)};
}
function updateEditRouteTotal(){
  const r=editRouteFromModal();
  if(!r) return;
  const amount=$('edit_amount');
  if(amount) amount.value=(r.total||0).toFixed(2);
  const preview=$('editRouteCalcPreview');
  if(preview) preview.textContent=`${Number(r.miles||0).toFixed(2)} mi × ${money(r.rate)} + ${money(r.base)} = ${money(r.total)}`;
  const open=$('edit_openRouteBtn');
  if(open){
    const url=mapsRouteUrl(r.origin,r.destination);
    open.disabled=!url;
    open.onclick=()=>{ if(url) window.open(url,'_blank','noopener'); };
  }
}
function bindEditTransportRoute(){
  ['edit_route_origin','edit_route_destination','edit_route_miles','edit_route_rate','edit_route_base'].forEach(id=>$(id)&&($(id).oninput=updateEditRouteTotal));
  updateEditRouteTotal();
}
async function editServiceRecord(id){
  // Services uses the main form for both New and Edit.
  // This keeps templates, partidas, industry-specific fields and route logic consistent.
  startServiceEdit(id);
}



function invoiceEditorItemsHtml(items,guided=false){
  const arr=(Array.isArray(items)&&items.length)?items:[{description:'',qty:1,price:0}];
  if(guided)return arr.map(it=>`<div class="invoice-wizard-line" data-invoice-edit-line>
    <label class="wizard-description">Descripción<input class="invoice-edit-desc" placeholder="Ej. Instalación de mini-split" value="${esc(it.description||'')}"></label>
    <label>Tipo de labor<select class="invoice-edit-labor">${laborOptions(it.laborCategory,'Materiales u otros cargos')}</select></label>
    <label>Cant.<input class="invoice-edit-qty" type="number" min="0.01" step="0.01" value="${esc(it.qty??1)}"></label>
    <label>Precio<input class="invoice-edit-price" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="${esc(it.price??'')}"></label>
    <div class="wizard-line-amount"><span>Importe</span><strong data-wizard-line-amount>${money(Number(it.qty??1)*Number(it.price||0))}</strong></div>
    <button class="wizard-remove" data-remove-invoice-line type="button" aria-label="Quitar partida">×</button>
  </div>`).join('');
  return arr.map((it,idx)=>`<div class="service-line invoice-edit-line" data-invoice-edit-line>
    <div class="line-number">${idx+1}</div>
    <input class="invoice-edit-desc" placeholder="Descripción de la partida" value="${esc(it.description||'')}">
    <input class="invoice-edit-qty" type="number" min="0" step="0.01" placeholder="Cant." value="${esc(it.qty??1)}">
    <input class="invoice-edit-price" type="number" min="0" step="0.01" placeholder="Precio" value="${esc(it.price??0)}">
    <button class="danger mini" data-remove-invoice-line type="button">×</button>
    <label style="grid-column:2 / -1">Categoría de labor<select class="invoice-edit-labor">${laborOptions(it.laborCategory)}</select></label>
  </div>`).join('');
}
function readInvoiceEditorItems(){
  return [...document.querySelectorAll('[data-invoice-edit-line]')].map(row=>({
    ...(row.dataset.originalItem ? JSON.parse(row.dataset.originalItem) : {}),
    laborCategory:row.querySelector('.invoice-edit-labor')?.value||'',
    description:row.querySelector('.invoice-edit-desc')?.value.trim()||'',
    qty:Number(row.querySelector('.invoice-edit-qty')?.value||0),
    price:Number(row.querySelector('.invoice-edit-price')?.value||0)
  })).filter(x=>x.description||x.qty||x.price||x.laborCategory);
}
function invoiceEditorTotals(items, taxPercent){
  const subtotal=items.reduce((sum,item)=>sum+item.qty*item.price,0);
  const discount=items.reduce((sum,item)=>sum+Number(item.discount||0),0);
  const taxable=items.reduce((sum,item)=>sum+(item.taxable===false?0:Math.max(0,item.qty*item.price-Number(item.discount||0))),0);
  const ivu=taxable*taxPercent/100;
  return {subtotal,discount,ivu,total:Math.max(0,subtotal-discount+ivu)};
}
function recalcInvoiceEditor(){
  const items=readInvoiceEditorItems();
  const taxPercent=Number($('edit_invoice_taxPercent')?.value||0);
  const {subtotal,ivu,total}=invoiceEditorTotals(items,taxPercent);
  const paid=Number($('edit_invoice_paid')?.dataset.value||0);
  const balance=Math.max(0,total-paid);
  if($('edit_invoice_subtotal')) $('edit_invoice_subtotal').value=subtotal.toFixed(2);
  if($('edit_invoice_ivu')) $('edit_invoice_ivu').value=ivu.toFixed(2);
  if($('edit_invoice_total')) $('edit_invoice_total').value=total.toFixed(2);
  if($('edit_invoice_balance')) $('edit_invoice_balance').textContent=money(balance);
  if($('edit_invoice_result_status')) $('edit_invoice_result_status').textContent=total<=paid?'Pagada':paid>0?'Parcial':'Pendiente';
}
function bindInvoiceEditor(guided=false){
  const recalc=()=>{
    recalcInvoiceEditor();
    if(guided)document.querySelectorAll('[data-invoice-edit-line]').forEach(row=>{
      row.querySelector('[data-wizard-line-amount]').textContent=money(
        Number(row.querySelector('.invoice-edit-qty').value)*Number(row.querySelector('.invoice-edit-price').value)
      );
    });
  };
  const rewardsBtn=$('edit_addRewards');
  if(rewardsBtn)rewardsBtn.onclick=()=>{
    try{
      const c=clientBy($('edit_invoice_clientId')?.value),s=rewardsState(c,state.invoices,state.payments,rewardsToday());
      const rows=readInvoiceEditorItems();
      if(rows.some(l=>String(l.description||'').startsWith('Oasis Rewards ·')))throw Error('Ya añadiste las partidas de fidelidad.');
      const lines=rewardsAsk(s);if(!lines.length)return;
      const box=$('editInvoiceItemsBox');
      [...box.querySelectorAll('[data-invoice-edit-line]')].filter(row=>!row.querySelector('.invoice-edit-desc')?.value.trim()&&!Number(row.querySelector('.invoice-edit-price')?.value)).forEach(row=>row.remove());
      box.insertAdjacentHTML('beforeend',invoiceEditorItemsHtml(lines,true));bindInvoiceEditor(true);
    }catch(err){alert(err.message);}
  };
  const addBtn=$('edit_addInvoiceLine');
  if(addBtn) addBtn.onclick=()=>{
    const box=$('editInvoiceItemsBox'); if(!box)return;
    box.insertAdjacentHTML('beforeend',invoiceEditorItemsHtml([{description:'',qty:1,price:guided?'':0}],guided));
    bindInvoiceEditor(guided);
    if(guided)box.lastElementChild.querySelector('.invoice-edit-desc').focus();
  };
  document.querySelectorAll('[data-remove-invoice-line]').forEach(btn=>btn.onclick=()=>{
    const rows=document.querySelectorAll('[data-invoice-edit-line]');
    const row=btn.closest('[data-invoice-edit-line]');
    if(rows.length>1) row.remove(); else {
      delete row.dataset.originalItem;
      row.querySelectorAll('input,select').forEach(el=>el.value=el.classList.contains('invoice-edit-qty')?'1':'');
    }
    bindInvoiceEditor(guided);
  });
  document.querySelectorAll('[data-invoice-edit-line] .line-number').forEach((label, index)=>label.textContent=index+1);
  document.querySelectorAll('.invoice-edit-desc,.invoice-edit-qty,.invoice-edit-price').forEach(el=>el.oninput=recalc);
  if($('edit_invoice_taxPercent')) $('edit_invoice_taxPercent').oninput=recalc;
  recalc();
}
function inventoryIdentity(name, unit){
  if(!name || name.length>100)throw new Error('Escribe un nombre de hasta 100 caracteres.');
  return encodeURIComponent(name.normalize('NFC').toLowerCase().replace(/\s+/g,' '))+'~'+unit;
}
function inventoryUnitFields(){
  return '<label>Unidad<select data-stock-unit><option value="unidad">Unidad</option><option value="pie">Pie</option><option value="libra">Libra</option><option value="gramo">Gramo</option></select></label>';
}
async function readStock(){
  return stockRows(await getDocs(colPath('inventory')));
}
function stockRows(snap){
  return snap.docs.map(row=>({id:row.id,...row.data()})).filter(row=>!row.archivedAt).sort((a,b)=>a.name.localeCompare(b.name,'es'));
}
function bindInvoiceMaterials(editing){
  editing.materials=[];
  const fields=$('invoiceMaterialsFields'),list=$('invoiceMaterialsList'),open=$('invoiceMaterialsOpen');
  const showMaterials=()=>{
    list.innerHTML=editing.materials.map((line,index)=>`<div>
      ${esc(line.name)} · ${line.used/1000} ${esc(line.unit)} · ${line.bill?'Facturado':'Costo interno'} · Costo ${money(line.cost/100)}
      <button type="button" data-stock-remove="${index}">Quitar</button></div>`).join('');
    list.querySelectorAll('[data-stock-remove]').forEach(button=>button.onclick=()=>{
      editing.materials.splice(Number(button.dataset.stockRemove),1);
      showMaterials();
    });
  };
  open.onclick=async()=>{
    open.disabled=true;
    try{
      const stock=await readStock();
      if(state.editing!==editing)return;
      fields.innerHTML=`<div class="form-grid">
        <label>Buscar inventario<input type="search" data-stock-search placeholder="Nombre del material"></label>
        <label>Material<select data-stock-item></select></label>
        <div data-stock-new><label>Nombre del material<input data-stock-name maxlength="100"></label>
          ${inventoryUnitFields()}<label>Cantidad comprada<input data-stock-received type="number" step="0.001"></label>
          <label>Costo por unidad<input data-stock-cost type="number" step="0.01"></label></div>
        <label>Cantidad usada<input data-stock-used type="number" step="0.001" value="1"></label>
        <label>En la factura<select data-stock-bill><option value="internal">Costo interno</option><option value="bill">Cobrar por separado</option></select></label>
        <label data-stock-sale hidden>Precio de venta por unidad<input data-stock-price type="number" step="0.01"></label>
        <button type="button" data-stock-add>Agregar a la factura</button>
        <button type="button" data-stock-close>Cerrar selector</button>
        <p data-stock-error role="alert"></p></div>`;
      const field=name=>fields.querySelector('[data-stock-'+name+']');
      const populate=()=>{
        const query=field('search').value.trim().toLocaleLowerCase('es');
        const matches=stock.filter(row=>row.name.toLocaleLowerCase('es').includes(query));
        field('item').innerHTML=matches.map(row=>`<option value="${esc(row.id)}">${esc(row.name)} · ${row.units/1000} ${esc(row.unit)} disponibles</option>`).join('')+
          '<option value="">Crear material</option>';
        field('new').hidden=Boolean(field('item').value);
      };
      field('search').oninput=populate;
      field('item').onchange=()=>field('new').hidden=Boolean(field('item').value);
      field('bill').onchange=()=>field('sale').hidden=field('bill').value!=='bill';
      field('close').onclick=()=>{fields.replaceChildren();open.focus();};
      field('add').onclick=()=>{
        try{
          const existing=stock.find(row=>row.id===field('item').value);
          const unit=existing?.unit||field('unit').value;
          const name=existing?.name||field('name').value.trim();
          const id=existing?.id||inventoryIdentity(name,unit);
          if(editing.materials.some(line=>line.id===id))throw Error('Quita la partida anterior para cambiar su cantidad.');
          if(!existing&&stock.some(row=>inventoryIdentity(row.name,row.unit)===id||row.id===id))throw Error('El material ya existe. Selecciónalo en el buscador.');
          const used=inventoryQuantity(field('used').value);
          const received=existing?0:inventoryQuantity(field('received').value);
          const unitCost=existing?0:inventoryCents(field('cost').value);
          const bill=field('bill').value==='bill';
          const price=bill?inventoryCents(field('price').value):0;
          const source=existing||receiveStock({name,unit,units:0,value:0},received,unitCost);
          const {cost}=consumeStock(source,used);
          editing.materials.push({id,name,unit,used,received,unitCost,bill,price,cost});
          showMaterials();
          fields.replaceChildren();
          open.focus();
        }catch(error){field('error').textContent=error.message;}
      };
      populate();
      field('search').focus();
    }catch(error){if(state.editing===editing)fields.textContent='Inventario no disponible: '+error.message;}
    finally{open.disabled=false;}
  };
}

async function saveInvoiceWithInventory(payload,materials){
  const owner=uid();
  const invoice=doc(colPath('invoices'));
  const refs=materials.map(line=>docPath('inventory',line.id));
  const number=await nextInvoiceNumber(db,owner,state.invoices,payload.date);
  return runTransaction(db,async tx=>{
    const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
    materials.forEach((line,index)=>{
      const saved=snapshots[index].data();
      if(saved?.archivedAt)throw Error(line.name+' está archivado. Quita el material de la factura.');
      if(saved&&saved.name!==line.name)throw Error('Cambió el nombre de '+line.name+'. Vuelve a seleccionar el material.');
      if(line.received&&saved)throw Error(line.name+' ya existe. Selecciónalo desde el buscador.');
      if(!line.received&&!saved)throw Error(line.name+' ya no está disponible.');
      const current=saved||receiveStock({name:line.name,unit:line.unit,units:0,value:0},line.received,line.unitCost);
      const {stock,cost}=consumeStock(current,line.used);
      if(cost!==line.cost)throw Error('Cambió el costo de '+line.name+'. Quita el material y vuelve a seleccionarlo para revisar el margen.');
      tx.set(refs[index],{...stock,updatedAt:serverTimestamp()},{merge:true});
    });
    tx.set(invoice,{...payload,number,inventoryUsage:materials,
      materialCost:materials.reduce((sum,line)=>sum+line.cost,0)/100,
      createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
    return invoice;
  });
}

async function cancelInvoiceInventory(id){
  const owner=uid();
  const invoice=doc(db,'users',owner,'invoices',id);
  const current=(await getDoc(invoice)).data();
  if(!current||current.status==='Cancelada')return;
  const returns=[];
  for(const line of current.inventoryUsage||[]){
    const answer=prompt(`Cantidad de ${line.name} devuelta al inventario (máximo ${line.used/1000} ${line.unit}). Escribe 0 si sigue instalado.`,'0');
    if(answer===null)return;
    if(answer.trim()==='0')continue;
    const units=inventoryQuantity(answer);
    if(units>line.used)throw Error('La devolución supera la cantidad utilizada.');
    returns.push({id:line.id,name:line.name,units,cost:Math.round(line.cost*units/line.used)});
  }
  const refs=returns.map(line=>doc(db,'users',owner,'inventory',line.id));
  await runTransaction(db,async tx=>{
    const snapshot=await tx.get(invoice);
    if(!snapshot.exists()||snapshot.data().status==='Cancelada')return;
    const stocks=await Promise.all(refs.map(ref=>tx.get(ref)));
    returns.forEach((line,index)=>{
      const stock=stocks[index].data();
      if(!stock)throw Error('Falta el registro de inventario de '+line.name+'.');
      tx.update(refs[index],{units:stock.units+line.units,value:stock.value+line.cost,updatedAt:serverTimestamp()});
    });
    tx.update(invoice,{status:'Cancelada',voidedAt:serverTimestamp(),updatedAt:serverTimestamp(),
      inventoryReturns:returns.map(({id,units,cost})=>({id,units,cost}))});
  });
}

let stopPurchaseInventory;
let currentInventoryRows=[];
let inventoryCatalog=new Map();
let inventoryReceipts=null;
let inventoryHistoryError='';
const inventoryDateFormat=new Intl.DateTimeFormat('es-PR',{
  dateStyle:'short',timeStyle:'short',timeZone:'America/Puerto_Rico'
});
const inventoryQuantityFormat=new Intl.NumberFormat('es-PR',{maximumFractionDigits:3});

function inventoryMovements(receipts,invoices,catalog){
  const movements=[];
  function add(itemId,source,type,units,timestamp,reference){
    const item=catalog.get(itemId);
    const millis=timestamp?.toMillis?.();
    movements.push({
      name:source.name||item?.name||'Material sin nombre',
      unit:source.unit||item?.unit||'',
      type,units,reference,
      millis:Number.isFinite(millis)?millis:null
    });
  }
  for(const receipt of receipts){
    const type=receipt.type==='cost-adjustment'?'Ajuste de costo':
      receipt.type==='adjustment-out'?'Salida manual':'Entrada por compra';
    add(receipt.itemId,receipt,type,receipt.units,receipt.createdAt,receipt.reference);
  }
  for(const invoice of invoices){
    const usage=invoice.inventoryUsage||[];
    const reference=invoice.number?'Factura '+invoice.number:'Factura';
    for(const line of usage){
      if(line.received>0)add(line.id,line,'Entrada por compra',line.received,invoice.createdAt,reference);
      if(line.used>0)add(line.id,line,'Salida por factura',line.used,invoice.createdAt,reference);
    }
    for(const line of invoice.inventoryReturns||[]){
      if(line.units>0)add(line.id,usage.find(item=>item.id===line.id)||line,'Entrada por devolución',
        line.units,invoice.voidedAt,reference);
    }
  }
  return movements.sort((a,b)=>(b.millis??-Infinity)-(a.millis??-Infinity));
}

function renderInventoryMovements(){
  const container=$('inventoryMovementList');
  if(inventoryHistoryError){container.textContent=inventoryHistoryError;return;}
  if(!inventoryReceipts){container.textContent='Cargando movimientos…';return;}
  const movements=inventoryMovements(inventoryReceipts,state.invoices,inventoryCatalog);
  container.innerHTML=table(['Fecha y hora','Material','Movimiento','Cantidad','Referencia'],
    movements.map(row=>`<tr>
      <td>${esc(row.millis===null?'Sin fecha registrada':inventoryDateFormat.format(row.millis))}</td>
      <td>${esc(row.name)}</td><td>${esc(row.type)}</td>
      <td>${row.type==='Ajuste de costo'?'—':esc(inventoryQuantityFormat.format(row.units/1000)+' '+row.unit)}</td>
      <td>${esc(row.reference||'—')}</td></tr>`));
}
function refreshInventoryMaterialPicker(){
  const results=$('inventoryMaterialResults');
  const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  const search=normalize($('inventoryMaterialSearch').value);
  if(!search){results.replaceChildren();return;}
  const matches=currentInventoryRows.filter(row=>normalize(row.name).includes(search));
  const controls=matches.map(row=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.inventoryChoice=row.id;
    button.textContent=`${row.name} · ${row.units/1000} ${row.unit}`;
    return button;
  });
  results.replaceChildren(...(controls.length?controls:['No hay coincidencias. Puedes escribir el nombre en Material para crear uno nuevo.']));
}
function syncPurchaseInventory(){
  const list=$('inventoryReceiptList');
  if(!auth.currentUser || state.activeView!=='inventory' || lockedModule('inventory')){
    stopPurchaseInventory?.();
    stopPurchaseInventory=null;
    currentInventoryRows=[];
    inventoryCatalog.clear();
    inventoryReceipts=null;
    inventoryHistoryError='';
    $('inventoryMovementList').replaceChildren();
    list.textContent='';
    return;
  }
  renderInventoryMovements();
  if(stopPurchaseInventory)return;
  const owner=uid();
  refreshInventoryMaterialPicker();
  list.textContent='Cargando existencias…';
  const stopStock=onSnapshot(colPath('inventory'),snapshot=>{
    if(uid()!==owner)return;
    inventoryCatalog=new Map(snapshot.docs.map(row=>[row.id,row.data()]));
    renderInventoryMovements();
    const stock=currentInventoryRows=stockRows(snapshot);
    refreshInventoryMaterialPicker();
    list.innerHTML=stock.length?table(['Material','Disponibles','Costo promedio','Acciones'],stock.map(row=>
      `<tr><td>${esc(row.name)}</td><td>${row.units/1000} ${esc(row.unit)}</td><td>${row.units?money(row.value*10/row.units):'—'}</td><td><button type="button" data-stock-action="receive" data-stock-id="${esc(row.id)}">Registrar compra</button> <button type="button" data-stock-action="remove" data-stock-id="${esc(row.id)}">Registrar salida</button> <button type="button" data-stock-action="revalue" data-stock-id="${esc(row.id)}">Editar costo</button> <button type="button" data-stock-action="rename" data-stock-id="${esc(row.id)}">Editar nombre</button> <button type="button" data-stock-action="archive" data-stock-id="${esc(row.id)}">Archivar</button></td></tr>`)):'Todavía no hay materiales registrados.';
  },error=>{if(uid()===owner)list.textContent='Inventario no disponible: '+error.message;});
  const stopReceipts=onSnapshot(colPath('inventoryReceipts'),snapshot=>{
    if(uid()!==owner)return;
    inventoryReceipts=snapshot.docs.map(row=>row.data({serverTimestamps:'estimate'}));
    renderInventoryMovements();
  },error=>{
    if(uid()!==owner)return;
    inventoryHistoryError='No se pudo cargar el historial: '+error.message;
    renderInventoryMovements();
  });
  stopPurchaseInventory=()=>{stopStock();stopReceipts();};
}

function bindInventoryReceipts(){
  const form=$('inventoryReceiptForm');
  if(!form)return;
  form.querySelector('[data-stock-receipt-unit]').innerHTML=inventoryUnitFields();
  const status=$('inventoryReceiptStatus');
  const dialog=$('inventoryReceiptDialog');
  const errorMessage=$('inventoryReceiptError');
  const cancel=$('cancelInventoryReceipt');
  const button=form.querySelector('[type=submit]');
  const unitField=form.querySelector('[data-stock-unit]');
  const title=$('inventoryReceiptTitle');
  const costLabel=$('inventoryReceiptCostLabel');
  const referenceLabel=$('inventoryReceiptReferenceLabel');
  let selectedStock=null;
  let removing=false;
  let revaluing=false;
  let renaming=false;
  const quantityLabel=$('inventoryReceiptQuantityLabel');
  const picker=$('inventoryMaterialPicker');
  const materialSearch=$('inventoryMaterialSearch');
  const materialResults=$('inventoryMaterialResults');
  function selectStock(stock){
    selectedStock=stock;
    form.elements.material.value=stock?.name||'';
    form.elements.material.readOnly=Boolean(stock);
    unitField.value=stock?.unit||'unidad';
    unitField.disabled=Boolean(stock);
  }
  materialSearch.oninput=()=>{
    if(selectedStock)selectStock(null);
    refreshInventoryMaterialPicker();
  };
  materialResults.onclick=event=>{
    const choice=event.target.closest('[data-inventory-choice]');
    const stock=choice&&currentInventoryRows.find(row=>row.id===choice.dataset.inventoryChoice);
    if(!stock)return;
    selectStock(stock);
    materialSearch.value=stock.name;
    materialResults.replaceChildren();
    form.elements.quantity.focus();
  };

  function resetMovement(){
    selectedStock=null;
    removing=revaluing=renaming=false;
    referenceLabel.hidden=form.elements.reference.disabled=false;
    unitField.closest('label').hidden=false;
    form.reset();
    picker.hidden=false;
    refreshInventoryMaterialPicker();
    quantityLabel.hidden=form.elements.quantity.disabled=false;
    form.elements.material.readOnly=false;
    unitField.disabled=false;
    costLabel.hidden=false;
    form.elements.cost.disabled=false;
    form.elements.reference.required=false;
    referenceLabel.firstElementChild.textContent='Referencia de compra';
    title.textContent='Añadir material';
    button.textContent='Registrar entrada';
    errorMessage.textContent='';
  }
  $('inventoryReceiptList').addEventListener('click',async event=>{
    const action=event.target.closest('[data-stock-action]');
    if(!action || action.disabled || dialog.open)return;
    const stock=currentInventoryRows.find(row=>row.id===action.dataset.stockId);
    if(!stock)return;
    if(action.dataset.stockAction==='archive'){
      if(!confirm('¿Archivar '+stock.name+'? Se quitará de la lista y de los selectores. Sus existencias e historial se conservarán.'))return;
      action.disabled=true;
      try{
        const ref=docPath('inventory',stock.id);
        await runTransaction(db,async tx=>{
          const current=(await tx.get(ref)).data();
          if(!current)throw Error('El material ya no existe.');
          if(!current.archivedAt)tx.update(ref,{archivedAt:serverTimestamp(),updatedAt:serverTimestamp()});
        });
        status.textContent='Material archivado.';
      }catch(error){status.textContent='No se pudo archivar: '+error.message;}
      finally{action.disabled=false;}
      return;
    }
    resetMovement();
    picker.hidden=true;
    selectStock(stock);
    removing=action.dataset.stockAction==='remove';
    revaluing=action.dataset.stockAction==='revalue';
    renaming=action.dataset.stockAction==='rename';
    if(renaming){
      form.elements.material.readOnly=false;
      unitField.closest('label').hidden=true;
      referenceLabel.hidden=form.elements.reference.disabled=true;
    }
    quantityLabel.hidden=form.elements.quantity.disabled=revaluing||renaming;
    costLabel.hidden=form.elements.cost.disabled=removing||renaming;
    form.elements.reference.required=removing||revaluing;
    referenceLabel.firstElementChild.textContent=removing?'Motivo de la salida':revaluing?'Motivo del ajuste':'Referencia de compra';
    title.textContent=renaming?'Editar nombre':removing?'Registrar salida':revaluing?'Editar costo':'Registrar compra';
    button.textContent=renaming?'Guardar nombre':removing?'Guardar salida':revaluing?'Guardar costo':'Registrar entrada';
    dialog.showModal();
    (renaming?form.elements.material:revaluing?form.elements.cost:form.elements.quantity).focus();
  });
  cancel.onclick=()=>dialog.close();
  dialog.oncancel=event=>{if(button.disabled)event.preventDefault();};
  dialog.onclose=resetMovement;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled)return;
    errorMessage.textContent='';
    status.textContent='';
    button.disabled=cancel.disabled=true;
    try{
      const name=form.elements.material.value.trim(),unit=form.querySelector('[data-stock-unit]').value;
      const identity=inventoryIdentity(name,unit);
      const match=currentInventoryRows.find(row=>row.id!==selectedStock?.id&&inventoryIdentity(row.name,row.unit)===identity);
      if(renaming){
        if(match)throw Error('Ya existe un material con ese nombre y unidad.');
        const ref=docPath('inventory',selectedStock.id);
        await runTransaction(db,async tx=>{
          const current=(await tx.get(ref)).data();
          if(!current||current.archivedAt)throw Error('El material ya no está disponible.');
          tx.update(ref,{name,updatedAt:serverTimestamp()});
        });
        dialog.close();
        status.textContent='Nombre actualizado.';
        return;
      }
      const id=selectedStock?.id||match?.id||identity;
      const units=revaluing?0:inventoryQuantity(form.elements.quantity.value);
      const cents=removing?0:inventoryCents(form.elements.cost.value);
      const reference=form.elements.reference.value.trim();
      if((removing||revaluing)&&!reference)throw new Error('Indica el motivo del movimiento.');
      const ref=docPath('inventory',id),receipt=doc(colPath('inventoryReceipts'));
      await runTransaction(db,async tx=>{
        const saved=(await tx.get(ref)).data();
        if(saved?.archivedAt)throw Error('Ese material está archivado.');
        if(selectedStock&&!saved)throw Error('El material ya no está disponible.');
        if(!selectedStock&&saved&&inventoryIdentity(saved.name,saved.unit)!==identity)throw Error('El material cambió de nombre. Selecciónalo en el buscador.');
        const current=saved||{name,unit,units:0,value:0};
        if(revaluing&&!current.units)throw new Error('El material no tiene unidades disponibles. Registra el costo al recibir la próxima compra.');
        const movement=revaluing?{stock:{...current,value:Math.round(current.units*cents/1000)}}:
          removing?consumeStock(current,units):{stock:receiveStock(current,units,cents)};
        tx.set(ref,{...movement.stock,updatedAt:serverTimestamp()},{merge:true});
        tx.set(receipt,{itemId:id,name:current.name,unit:current.unit,units,reference,createdAt:serverTimestamp(),
          ...(revaluing?{type:'cost-adjustment',unitCost:cents,previousValue:current.value,newValue:movement.stock.value}:
            removing?{type:'adjustment-out',cost:movement.cost}:{unitCost:cents})});
      });
      form.reset();
      dialog.close();
      status.textContent=revaluing?'Costo actualizado.':removing?'Salida registrada.':'Entrada registrada.';
    }catch(error){errorMessage.textContent='No se registró el movimiento: '+error.message;}
    finally{button.disabled=cancel.disabled=false;}
  };
}
bindInventoryReceipts();

function newInvoiceWizardHtml(inv,items){
  return `<ol class="invoice-steps" aria-label="Pasos de la factura">
    ${['Cliente y fechas','Partidas','Revisar y guardar'].map((label,index)=>`<li><span>${index+1}</span>${label}</li>`).join('')}
  </ol>
  <section data-invoice-step>
    <h3 tabindex="-1">Cliente y fechas</h3>
    <div class="wizard-customer-fields">
      ${searchableClientSelect('Cliente','edit_invoice_clientId','',{})}
      <label>Fecha de factura<input id="edit_invoice_date" type="date" value="${esc(inv.date)}"></label>
      <label>Vencimiento<input id="edit_invoice_dueDate" type="date" value="${esc(inv.dueDate)}"></label>
    </div>
  </section>
  <section data-invoice-step hidden>
    <div class="wizard-section-head"><h3 tabindex="-1">Partidas</h3><button id="edit_addInvoiceLine" type="button">+ Añadir partida</button></div>
    <button id="edit_addRewards" type="button">+ Mantenimiento Oasis Rewards</button><div id="editInvoiceItemsBox" class="wizard-items">${invoiceEditorItemsHtml(items,true)}</div>
    <button id="invoiceMaterialsOpen" type="button">+ Añadir material</button>
    <div id="invoiceMaterialsList"></div><div id="invoiceMaterialsFields"></div>
    <label class="wizard-tax">IVU %<input id="edit_invoice_taxPercent" type="number" min="0" step="0.01" value="${esc(profile().tax??0)}"></label>
  </section>
  <section data-invoice-step hidden>
    <h3 tabindex="-1">Revisar factura</h3>
    <div id="invoiceWizardReview"></div>
    <details class="wizard-notes"><summary>Notas y términos de pago</summary>
      <label>Costo directo de la factura (USD, sin IVU)
        <input id="edit_invoice_directCost" type="number" min="0" step="0.01" placeholder="Opcional">
      </label>
      <label>Notas<textarea id="edit_invoice_notes" rows="2"></textarea></label>
      <label>Términos y condiciones<textarea id="edit_invoice_terms" rows="2">Pago según acuerdo.</textarea></label>
    </details>
  </section>
  <p id="invoiceWizardError" class="wizard-error" role="alert" hidden></p>`;
}
function readNewInvoiceCustomer(){
  const client=clientBy($('edit_invoice_clientId').value);
  const date=$('edit_invoice_date').value;
  const dueDate=$('edit_invoice_dueDate').value;
  if(!client.id)throw new Error('Selecciona un cliente.');
  if(!date || !dueDate)throw new Error('Completa la fecha de factura y su vencimiento.');
  if(dueDate<date)throw new Error('El vencimiento debe ser igual o posterior a la fecha de la factura.');
  return {client,date,dueDate};
}
function readNewInvoiceItems(){
  const materials=state.editing.materials||[];
  const items=readInvoiceEditorItems().filter(item=>item.description||item.price||item.laborCategory);
  items.push(...materials.filter(line=>line.bill).map(line=>({description:line.name,qty:line.used/1000,price:line.price/100,inventoryItemId:line.id})));
  const taxPercent=Number($('edit_invoice_taxPercent').value||0);
  if(!Number.isFinite(taxPercent)||taxPercent<0)throw new Error('Indica un porcentaje de IVU válido.');
  if(!items.length)throw new Error('Añade al menos una partida a la factura.');
  if(items.some(item=>!item.description||!Number.isFinite(item.qty)||item.qty<=0||!Number.isFinite(item.price)||item.price<0)){
    throw new Error('Revisa la descripción, cantidad y precio de cada partida.');
  }
  const totals=invoiceEditorTotals(items,taxPercent);
  const round=value=>Math.round((value+Number.EPSILON)*100)/100;
  const subtotal=round(totals.subtotal);
  const ivu=round(totals.ivu);
  return {items,taxPercent,subtotal,ivu,total:round(subtotal+ivu)};
}
function bindNewInvoiceWizard(modal,save){
  const form=$('editForm');
  const next=$('editSave');
  const back=$('editInvoiceBack');
  const error=$('invoiceWizardError');
  const panels=[...form.querySelectorAll('[data-invoice-step]')];
  const steps=[...form.querySelectorAll('.invoice-steps li')];
  let step=0;
  const setError=message=>{
    error.textContent=message;
    error.hidden=!message;
  };
  const showStep=index=>{
    step=index;
    setError('');
    panels.forEach((panel,i)=>panel.hidden=i!==index);
    steps.forEach((item,i)=>{
      item.classList.toggle('complete',i<index);
      if(i===index)item.setAttribute('aria-current','step');
      else item.removeAttribute('aria-current');
    });
    back.hidden=index===0;
    next.textContent=['Continuar','Revisar factura','Guardar factura'][index];
    modal.scrollTop=0;
    panels[index].querySelector('h3').focus();
  };
  const advance=async()=>{
    if(state.editing?.savingInvoice)return;
    try{
      if(step===0){
        readNewInvoiceCustomer();
        showStep(1);
      }else if(step===1){
        const invalid=panels[1].querySelector('input:invalid');
        if(invalid){invalid.reportValidity();return;}
        const {client,date,dueDate}=readNewInvoiceCustomer();
        const {items,subtotal,ivu,total}=readNewInvoiceItems();
        const materialCost=(state.editing.materials||[]).reduce((sum,line)=>sum+line.cost,0)/100;
        $('invoiceWizardReview').innerHTML=`
          <dl class="wizard-review-client"><div><dt>Cliente</dt><dd>${esc(client.name)}</dd></div>
            <div><dt>Fecha</dt><dd>${esc(niceDate(date))}</dd></div><div><dt>Vencimiento</dt><dd>${esc(niceDate(dueDate))}</dd></div></dl>
          <ul class="wizard-review-items">${items.map(item=>`<li><div><strong>${esc(item.description)}</strong>
            <span>${esc(laborCategories[item.laborCategory]||'Materiales u otros cargos')} · ${item.qty} × ${money(item.price)}</span></div>
            <strong>${money(item.qty*item.price)}</strong></li>`).join('')}</ul>
          <dl class="wizard-review-totals"><div><dt>Subtotal</dt><dd>${money(subtotal)}</dd></div>
            <div><dt>IVU</dt><dd>${money(ivu)}</dd></div><div><dt>Total</dt><dd>${money(total)}</dd></div>
            ${state.editing.materials?.length?`<div><dt>Costo de materiales</dt><dd>${money(materialCost)}</dd></div><div><dt>Margen después de materiales, sin IVU</dt><dd>${money(subtotal-materialCost)}</dd></div>`:''}</dl>`;
        showStep(2);
      }else await save();
    }catch(err){setError(err.message);}
  };
  back.onclick=()=>{if(step&&!state.editing?.savingInvoice)showStep(step-1);};
  next.onclick=advance;
  form.onsubmit=event=>{event.preventDefault();advance();};
  modal.onkeydown=event=>{
    if(event.key==='Escape'){event.preventDefault();closeEditModal();return;}
    if(event.key!=='Tab')return;
    const focusable=[...modal.querySelectorAll('button:not([disabled]),input,select,textarea,summary')]
      .filter(element=>element.getClientRects().length);
    const first=focusable[0],last=focusable.at(-1);
    if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus();}
  };
  showStep(0);
}
function editInvoiceRecord(id){
  const creating=!id;
  const inv=creating?{date:today(),dueDate:plusDays(15)}:state.invoices.find(x=>x.id===id);
  if(!inv)return;
  if(creating&&!canCreate('invoices')){alert('Límite de facturas alcanzado.');show('plans');return;}
  const m=ensureEditModal();
  const editing={c:'invoices',id};
  state.editing=editing;
  const paid=creating?0:invoicePaid(inv);
  const totals=invoiceTotals(inv);
  const items=creating?[{description:'',qty:1,price:''}]:(Array.isArray(inv.items)&&inv.items.length)?inv.items:[{description:inv.serviceTitle||'Servicio',qty:1,price:totals.subtotal||inv.total||0}];
  const originalClientId=inv.clientId||'';
  const originalClientName=creating?'':invoiceClientName(inv);
  const originalTitle=[inv.serviceTitle,inv.serviceType,inv.invoiceType].map(value=>String(value||'').trim()).find(Boolean)||'';
  m.querySelector('.edit-head .pill').textContent=creating?'Facturación':'Editar';
  $('editTitle').textContent=creating?'Nueva factura':`Editar factura ${inv.number||''}`;
  const saveButton=$('editSave');
  saveButton.textContent=creating?'Guardar factura':'Guardar cambios';
  $('editForm').innerHTML=creating?newInvoiceWizardHtml(inv,items):`
    <div class="wide paid-invoice-editor-note"><b>${paid>0?'Esta factura tiene pagos registrados.':'Edición completa de factura'}</b><span>Los cobros asociados no se eliminarán. Al cambiar el total, el balance y el estado se recalcularán automáticamente.</span></div>
     ${input('Número de factura','edit_invoice_number','text',inv.number||'')}
    ${input('Fecha','edit_invoice_date','date',inv.date||today())}
    ${input('Vencimiento','edit_invoice_dueDate','date',inv.dueDate||'')}
    ${searchableClientSelect('Cliente','edit_invoice_clientId',originalClientId,{name:originalClientName})}
    ${input('Título de la factura','edit_invoice_serviceTitle','text',originalTitle,'wide')}
    <div class="wide"><div class="invoice-edit-head"><label>Partidas de la factura</label><button id="edit_addInvoiceLine" type="button" class="ghost">+ Añadir partida</button></div><div id="editInvoiceItemsBox" class="service-lines">${invoiceEditorItemsHtml(items)}</div></div>
    ${input('IVU %','edit_invoice_taxPercent','number',Number(inv.taxPercent??profile().tax??0))}
    ${input('Subtotal','edit_invoice_subtotal','number',totals.subtotal,'','readonly')}
    ${input('IVU','edit_invoice_ivu','number',totals.ivu,'','readonly')}
    ${input('Total','edit_invoice_total','number',totals.total,'','readonly')}
    ${creating?'':`<div><label>Pagado</label><div id="edit_invoice_paid" class="invoice-edit-money" data-value="${paid}">${money(paid)}</div></div>
    <div><label>Balance resultante</label><div id="edit_invoice_balance" class="invoice-edit-money">${money(invoiceBalance(inv))}</div></div>
    <div><label>Estado resultante</label><div id="edit_invoice_result_status" class="invoice-edit-money">${invoiceStatus(inv)}</div></div>`}
    <label>Costo directo de la factura (USD, sin IVU)
      <input id="edit_invoice_directCost" type="number" min="0" step="0.01" value="${esc(inv.directCost ?? '')}" placeholder="Opcional">
    </label>
    <div class="wide"><label>Notas</label><textarea id="edit_invoice_notes" rows="3">${esc(inv.notes||'')}</textarea></div>
    <div class="wide"><label>Términos y condiciones</label><textarea id="edit_invoice_terms" rows="3">${esc(inv.terms||inv.conditions||'Pago según acuerdo.')}</textarea></div>`;
  document.querySelectorAll('[data-invoice-edit-line]').forEach((row,index)=>{row.dataset.originalItem=JSON.stringify(items[index]);});
  const save=async()=>{
    if(editing.savingInvoice)return;
    try{
      if($('edit_invoice_clientIdSearch')?.dataset.unselected)throw Error('Selecciona un cliente de los resultados.');
      const selectedClientId=$('edit_invoice_clientId').value;
      const {client,date,dueDate}=creating?readNewInvoiceCustomer():{
        client:clientBy(selectedClientId),
        date:$('edit_invoice_date').value,
        dueDate:$('edit_invoice_dueDate').value
      };
      const draft=creating?readNewInvoiceItems():{items:readInvoiceEditorItems(),taxPercent:Number($('edit_invoice_taxPercent').value||0)};
      const {items:newItems,taxPercent}=draft;
      if(!newItems.length)throw new Error('Añade al menos una partida a la factura.');
      const calculated=creating?{...draft,discount:0}:invoiceEditorTotals(newItems,taxPercent);
      const unchangedAmounts=!creating && taxPercent===totals.taxPercent && newItems.length===items.length &&
        newItems.every((item,index)=>item.qty===Number(items[index].qty??1) && item.price===Number(items[index].price??0));
      const {subtotal,discount,ivu,total}=unchangedAmounts
        ? {...totals,discount:Number(inv.discount||0)} : calculated;
      const status=creating?'Pendiente':unchangedAmounts || ['Cancelada','Borrador'].includes(inv.status)
        ? inv.status||'Pendiente' : (total<=paid?'Pagada':paid>0?'Parcial':'Pendiente');
      const title=creating?newItems[0].description:$('edit_invoice_serviceTitle').value.trim();
      const clientChanged=creating||selectedClientId!==originalClientId;
      const selectedName=String(client.name||'').trim();
      if(clientChanged && (!client.id||!selectedName))throw new Error('Selecciona un cliente válido.');
      const costInput=$('edit_invoice_directCost');
      const directCost=costInput.value===''?null:costInput.valueAsNumber;
      if(directCost!==null && (!costInput.validity.valid || !Number.isSafeInteger(Math.round(directCost*100)))){
        throw new Error('Indica un costo directo válido, con hasta dos decimales.');
      }
      const payload={
        date,dueDate,
        ...(directCost!==(inv.directCost??null)?{directCost}:{}),
        ...(clientChanged ? {clientId:client.id,clientName:selectedName} : {}),
        ...(!clientChanged && !String(inv.clientName||'').trim() && selectedName ? {clientName:selectedName} : {}),
        ...(creating || (title && title!==originalTitle) ? {serviceTitle:title} : {}),
        items:newItems,subtotal,discount,ivu,tax:ivu,taxPercent,total,status,
        notes:$('edit_invoice_notes').value,terms:$('edit_invoice_terms').value
      };
      editing.savingInvoice=true;
      saveButton.disabled=true;
      if(creating){
        const ref=editing.materials?.length?await saveInvoiceWithInventory(payload,editing.materials):await add('invoices',payload);
        if(!ref){editing.savingInvoice=false;closeEditModal();return;}
      }else{
        await updateDoc(docPath('invoices',id),{
          ...payload,number:$('edit_invoice_number').value.trim(),updatedAt:serverTimestamp()
        });
      }
      editing.savingInvoice=false;
      closeEditModal();
      if(creating){openBilling();$('newInvoice').focus();}
    }catch(err){if(creating)throw err;alert(err.message||err);}
    finally{editing.savingInvoice=false;saveButton.disabled=false;}
  };
  saveButton.onclick=save;
  $('editForm').onsubmit=event=>{event.preventDefault();save();};
  ['edit_invoice_subtotal','edit_invoice_ivu','edit_invoice_total'].forEach(x=>{const el=$(x);if(el){el.readOnly=true;el.tabIndex=-1;}});
  bindClientCombo('edit_invoice_clientId',{invoice:true});
  bindInvoiceEditor(creating);
  m.classList.remove('hidden');
  if(creating){
    m.classList.add('invoice-wizard');
    const panel=m.querySelector('.edit-panel');
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-modal','true');
    panel.setAttribute('aria-labelledby','editTitle');
    bindNewInvoiceWizard(m,save);
    if($('invoiceMaterialsOpen'))bindInvoiceMaterials(editing);
  }
}
async function editRecord(c,id){
  if(c==='purchases') return editPurchaseOrder(id);
  if(c==='services') return editServiceRecord(id);
  if(c==='quotes') return editQuoteRecord(id);
  if(c==='invoices') return editInvoiceRecord(id);
  const arr=state[c]||[],original=arr.find(x=>x.id===id); if(!original)return;
  const r=normalizeEditRecord(c,original);
  const m=ensureEditModal(); state.editing={c,id};
  $('editTitle').textContent=`Editar ${TITLES[c]||c}`;
  const keys=editKeys(c,r);
  $('editForm').innerHTML=keys.map(k=>editFieldHtml(c,k,r[k])).join('') || '<p class="muted">No hay campos editables.</p>';
  if(c==='payments'){
    $('editForm').insertAdjacentHTML('beforeend',`<div data-payment-reference hidden>
      <label for="edit_payment_reference"><span></span></label>
      <input id="edit_payment_reference" type="text" maxlength="120" autocomplete="off" value="${esc(r.reference||'')}">
    </div>`);
    $('edit_method').onchange=()=>{
      $('edit_payment_reference').value=$('edit_method').value===r.method?r.reference||'':'';
      showPaymentReference($('edit_payment_reference'),$('edit_method').value);
    };
    $('edit_method').onchange();
  }
  $('editSave').onclick=async()=>{
    try{
      const data={};
      for(const k of keys){const v=readEditValue(k,r[k]); if(v!==undefined)data[k]=v;}
      if(data.clientId){const cl=clientBy(data.clientId); data.clientName=cl.name||data.clientName||'';}
      if(data.assetId!==undefined){const a=assetBy(data.assetId); data.assetName=a.id?assetName(a):'';}
      if(data.teamId!==undefined){const t=teamBy(data.teamId); data.teamName=t.name||'';}
      if(data.assignedVehicleId!==undefined){const v=assetBy(data.assignedVehicleId); data.assignedVehicleName=v.id?assetName(v):'';}
      if(data.supplierId){const s=supplierBy(data.supplierId); data.supplierName=s.name||data.supplierName||'';}
      if(data.purchaseId){const p=state.purchases.find(x=>x.id===data.purchaseId)||{}; data.purchaseNumber=p.number||p.reference||'';}
      if(data.invoiceId){const inv=state.invoices.find(x=>x.id===data.invoiceId)||{}; data.invoiceNumber=inv.number||'';}
      if(c==='payments'){
        const method=data.method ?? r.method;
        const value=$('edit_payment_reference').value;
        if(method!==r.method || r.reference || value.trim()){
          data.reference=readPaymentReference(method,value);
        }
      }
      data.updatedAt=serverTimestamp();
      await updateDoc(docPath(c,id),data);
      closeEditModal();
    }catch(err){alert(err.message||err);}
  };
  m.classList.remove('hidden');
}
async function createInvoice(serviceId){
  const s=state.services.find(x=>x.id===serviceId); if(!s)return;
  const existing=serviceInvoice(s);
  if(existing){previewInvoice(existing.id);return;}
  if(s.status!=='Completado')return alert('Completa el servicio antes de facturarlo.');
  if(!canCreate('invoices')){alert('Límite de facturas alcanzado.');show('plans');return;}
  const serviceItems = service => service.items?.length ? service.items : [{description:serviceTitle(service),qty:1,price:serviceSubtotal(service)}];
  const sourceItems=serviceItems(s);
  const items=await classifyInvoiceLabor(sourceItems,esc,money);
  if(!items)return;
  try{
    const invoiceId='service-'+s.id;
    const number=await nextInvoiceNumber(db,uid(),state.invoices,today());
    await runTransaction(db,async tx=>{
      const sr=docPath('services',s.id),ir=docPath('invoices',invoiceId);
      const [serviceSnap,invoiceSnap]=await Promise.all([tx.get(sr),tx.get(ir)]);
      if(invoiceSnap.exists())return;
      if(!serviceSnap.exists())throw new Error('El servicio ya no existe.');
      const fresh={...serviceSnap.data(),id:s.id};
      if(fresh.invoiceId)throw new Error('Este servicio ya tiene factura. Recarga el listado.');
      if(fresh.status!=='Completado')throw new Error('Completa el servicio antes de facturarlo.');
      if(JSON.stringify(serviceItems(fresh))!==JSON.stringify(sourceItems))throw new Error('Las partidas del servicio cambiaron. Revisa el servicio y vuelve a facturarlo.');
      const totals=invoiceTotalsFromService(fresh);
      tx.set(ir,{number,date:today(),serviceId:s.id,workOrderNumber:workOrderNumber(fresh),clientId:fresh.clientId,clientName:fresh.clientName,serviceTitle:serviceTitle(fresh),items,fields:fresh.fields||[],...totals,status:'Pendiente',dueDate:plusDays(15),notes:fresh.completion?.report||'',terms:'Pago según acuerdo.',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      tx.update(sr,{status:'Facturado',invoiceId,invoicedAt:serverTimestamp(),updatedAt:serverTimestamp()});
    });
    show('billing');
  }catch(e){alert('No se pudo facturar: '+e.message);}
}
function docHeader(title){const p=profile(),logo=p.logoPdf||p.logoDashboard;return `<div class="doc-page"><div class="doc-body"><div class="doc-head">${logo?`<img class="doc-logo" src="${logo}">`:''}<div class="doc-title">${esc(p.businessName||'Empresa')}</div><div>${esc(p.address||'')}</div><div>${esc(p.phone||'')} ${p.email?' · '+esc(p.email):''} ${p.web?' · '+esc(p.web):''}</div><div>${p.merchant?'Registro: '+esc(p.merchant):''}</div></div><h2 style="text-align:center">${esc(title)}</h2>`;}
function docFooter(){const p=profile();return `</div><div class="doc-foot">${esc(p.businessName||'Empresa')}</div></div>`;}
function niceDate(v){if(!v)return'';const parts=String(v).split('-');if(parts.length===3){const d=new Date(Number(parts[0]),Number(parts[1])-1,Number(parts[2]));return d.toLocaleDateString('es-PR',{year:'numeric',month:'long',day:'numeric'});}return String(v);}
function statusText(bal,paid){return bal<=0?'Pagada':paid>0?'Parcial':'Pendiente';}
function invoiceDocFooter(label,number){const p=profile();return `</div><div class="clean-doc-footer">${esc(p.businessName||'Empresa')} · ${esc(label||'DOCUMENTO')} ${esc(number||'')}</div></div>`;}
function businessDocumentHtml({label,number,date,validLabel,validDate,status,clientName,client,items,totals,paid,balance,notes,terms}){
  const p=profile(),logo=p.logoPdf||p.logoDashboard;
  const itemCount=(items||[]).length;
  const densityClass=itemCount>=14?' doc-ultra-compact':itemCount>=10?' doc-compact':itemCount>=7?' doc-balanced':'';
  const rows=(items||[]).map(it=>`<tr><td>${esc(it.description||'Servicio')}</td><td>${esc(it.qty||1)}</td><td>${money(it.price||0)}</td><td>${money(Number(it.qty||1)*Number(it.price||0))}</td></tr>`).join('');
  const hasPayment=paid!==undefined||balance!==undefined;
  return `<div class="doc-page clean-business-doc${densityClass}"><div class="doc-body">
    <div class="clean-doc-top">
      <div class="clean-doc-title"><h1>${esc(label)}</h1><p>No.: ${esc(number||'')}</p><p>Fecha: ${esc(date||'')}</p>${status?`<span class="clean-status">${esc(status)}</span>`:''}</div>
      <div class="clean-company">${logo?`<img src="${logo}" class="clean-company-logo">`:''}<h2>${esc(p.businessName||'Empresa')}</h2>${p.address?`<p>${esc(p.address)}</p>`:''}${p.phone?`<p>Tel: ${esc(p.phone)}</p>`:''}${p.email?`<p>Email: ${esc(p.email)}</p>`:''}${p.web?`<p>${esc(p.web)}</p>`:''}</div>
    </div>
    <div class="clean-rule"></div>
    <div class="clean-client-card"><div><b>Cliente</b><p>${esc(clientName||client?.name||'')}</p>${client?.phone?`<p>${esc(client.phone)}</p>`:''}<p>${esc(client?.address||client?.city||'')}</p></div><div><b>${esc(validLabel||'Válida hasta')}</b><p>${esc(validDate||'—')}</p></div></div>
    <table class="clean-items"><thead><tr><th>Descripción</th><th>Cant.</th><th>Precio</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="clean-total-wrap"><div class="clean-total-box"><div><span>Subtotal:</span><strong>${money(totals.subtotal)}</strong></div><div><span>IVU (${Number(totals.taxPercent||0).toFixed(2)}%):</span><strong>${money(totals.ivu)}</strong></div><div class="clean-grand"><span>TOTAL:</span><strong>${money(totals.total)}</strong></div>${hasPayment?`<div><span>Pagado:</span><strong>${money(paid||0)}</strong></div><div class="clean-balance"><span>BALANCE:</span><strong>${money(balance||0)}</strong></div>`:''}</div></div>
    <div class="clean-notes"><section><b>Notas</b><p>${esc(notes||'')}</p></section><section><b>Condiciones</b><p>${esc(terms||'')}</p></section>${p.signature?`<section class="clean-sign"><img src="${p.signature}"><p>Firma autorizada</p></section>`:''}</div>
  `+invoiceDocFooter(label,number);
}
function closeReportWorkspace(){
  const box=document.getElementById('reportWorkspace');
  if(box) box.open=false;
}

function currentWhatsappDocument(){
  const selected=state.previewDocument;
  if(!selected || state.previewHtml!==state.sharedPreviewHtml) return null;
  const row=(selected.type==='invoice'?state.invoices:state.quotes).find(x=>x.id===selected.id);
  return row?{...selected,row}:null;
}
function documentWhatsappPhone(value){
  const raw=String(value||'').trim();
  let digits=raw.replace(/\D/g,'');
  if(digits.startsWith('00')) digits=digits.slice(2);
  if(digits.length===10) digits='1'+digits;
  return /^[1-9]\d{10,14}$/.test(digits)?digits:'';
}
async function sendPreviewWhatsapp(printAlso=false){
  const selected=currentWhatsappDocument();
  if(!selected){alert('Abra una factura o cotización con el botón Ver antes de enviarla.');return;}
  const {type,row}=selected,c=clientBy(row.clientId);
  const phone=documentWhatsappPhone(row.clientPhone||row.phone||c.whatsapp||c.phone);
  if(!phone){alert('El cliente no tiene un teléfono válido. Edite el cliente e incluya el código de país si corresponde.');return;}
  const html=state.previewHtml;
  const origin=previewOrigin;
  const printTab=printAlso?window.open('','_blank'):null;
  if(printAlso&&!printTab){alert('Permita ventanas emergentes para imprimir y abrir WhatsApp.');return;}
  const request=whatsappTab.reserve();
  if(!request){if(printTab)printTab.close();return;}
  const buttons=[$('whatsappPreview'),$('printWhatsappPreview')];
  buttons.forEach(b=>{if(b)b.disabled=true;});
  try{
    const p=profile();
    if(type==='quote'){
      const latest=await getDoc(docPath('quotes',row.id));
      if(!latest.exists())throw new Error('La cotización ya no existe.');
      const current=latest.data();
      if((current.updatedAt?.toMillis?.()??null)!==(row.updatedAt?.toMillis?.()??null)){
        throw new Error('La cotización cambió. Abra nuevamente su vista previa antes de enviarla.');
      }
    }
    if(!c.id)throw new Error('Vincule el documento a un cliente antes de compartir su historial.');
    const portalLink=await syncClientPortal(c.id,{openAfter:false,copyLink:false,notify:false});
    const portalToken=new URL(portalLink).searchParams.get('access');
    await updateDoc(doc(db,'clientPortals',portalToken),{sharedDocument:{type,id:row.id},printHtml:html});
    const link=await shortDocumentLink(portalLink,type,row.id,/oasis/i.test(p.businessName||'')?'https://oasisservicepr.com/f/':undefined);
    const label=type==='invoice'?'factura':'cotización';
    const message=`Hola ${row.clientName||c.name||''}, su ${label} de ${p.businessName||'nuestro negocio'} está disponible.\n\nPuede verla y descargarla aquí:\n${link}\n\nGracias por confiar en nosotros.`;
    request.send('https://wa.me/'+phone+'?text='+encodeURIComponent(message));
    if(printAlso){
      if(state.previewHtml===html) $('printPreview').onclick({printWindow:printTab,html});
      else {printTab.close();alert('WhatsApp está listo. La vista cambió durante el envío; vuelva a abrir el documento para imprimir.');}
    }else returnFromPreview(origin);
  }catch(error){request.cancel();if(printTab)printTab.close();console.error('WhatsApp documento',error);alert('No se pudo preparar el documento. '+(error.message||'Verifique su conexión y vuelva a intentar.'));}
  finally{buttons.forEach(b=>{if(b)b.disabled=false;});}
}

async function generatePreviewPdf(html){
  if(!window.html2canvas||!window.jspdf?.jsPDF)throw new Error('Motor PDF no disponible');
  const host=document.createElement('div');
  host.style.cssText='position:fixed;left:-12000px;top:0;width:816px;background:#fff;z-index:-1;pointer-events:none;';
  host.innerHTML=html;document.body.appendChild(host);
  try{
    const page=host.querySelector('.doc-page')||host.firstElementChild||host;
    Object.assign(page.style,{boxSizing:'border-box',width:'816px',maxWidth:'816px',margin:'0',boxShadow:'none',border:'0',background:'#fff'});
    await document.fonts?.ready;
    await Promise.all(Array.from(page.querySelectorAll('img')).map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;})));
    const canvas=await window.html2canvas(page,{scale:2,useCORS:true,backgroundColor:'#ffffff',logging:false,windowWidth:816,scrollX:0,scrollY:0});
    const pdf=new window.jspdf.jsPDF({unit:'pt',format:'letter',orientation:'portrait',compress:true});
    const width=pdf.internal.pageSize.getWidth(),height=pdf.internal.pageSize.getHeight(),margin=24;
    const scale=Math.min((width-margin*2)/canvas.width,(height-margin*2)/canvas.height);
    const drawW=canvas.width*scale,drawH=canvas.height*scale;
    pdf.addImage(canvas.toDataURL('image/jpeg',0.96),'JPEG',(width-drawW)/2,margin,drawW,drawH,undefined,'FAST');
    return pdf;
  }finally{host.remove();}
}

function previewInvoice(id){rememberPreviewOrigin();
  state.previewDocument={type:'invoice',id};
  const inv=state.invoices.find(x=>x.id===id);if(!inv)return;const c=clientBy(inv.clientId),totals=invoiceTotals(inv),bal=invoiceBalance(inv),paid=invoicePaid(inv),status=invoiceStatus(inv);
  const items=inv.items&&inv.items.length?inv.items:[{description:inv.serviceTitle||'Servicio',qty:1,price:totals.subtotal}];
  const html=businessDocumentHtml({label:'FACTURA',number:inv.number,date:niceDate(inv.date),validLabel:'Vence',validDate:inv.dueDate?niceDate(inv.dueDate):'—',status,clientName:invoiceClientName(inv),client:c,items,totals,paid,balance:bal,notes:inv.notes||'Gracias por confiar en nuestros servicios.',terms:invoicePaymentTerms(inv,inv.terms||inv.conditions||'Pago a través del método acordado.')});
  state.previewHtml=html;state.sharedPreviewHtml=html;$('reportPreview').innerHTML=html;closeReportWorkspace();show('reports');
}
function previewQuote(id){rememberPreviewOrigin();
  state.previewDocument={type:'quote',id};
  const q=state.quotes.find(x=>x.id===id);if(!q)return;const c=clientBy(q.clientId),totals=quoteTotals(q),items=quoteItemsFallback(q);
  const html=businessDocumentHtml({label:'COTIZACIÓN',number:q.number,date:niceDate(q.date||today()),validLabel:'Válida hasta',validDate:q.validUntil?niceDate(q.validUntil):'—',status:quoteStatus(q),clientName:q.clientName,client:c,items,totals,notes:q.notes||'Cotización profesional sujeta a evaluación final y disponibilidad.',terms:q.terms||'Precios válidos hasta la fecha indicada. Aprobación requerida para iniciar servicio.'});
  state.previewHtml=html;state.sharedPreviewHtml=html;$('reportPreview').innerHTML=html;closeReportWorkspace();show('reports');
}

function previewPaystub(id){rememberPreviewOrigin();
  state.previewDocument=null;
  const pmt=state.payroll.find(x=>x.id===id); if(!pmt) return;
  let html=docHeader('COMPROBANTE DE NÓMINA');
  html+=`<table class="doc-table"><tr><th>Empleado</th><td>${esc(pmt.teamName)}</td></tr><tr><th>Fecha</th><td>${esc(pmt.date)}</td></tr><tr><th>Periodo</th><td>${esc(pmt.period)}</td></tr><tr><th>Bruto</th><td>${money(pmt.gross)}</td></tr><tr><th>Bonos / comisiones</th><td>${money(pmt.bonus)}</td></tr><tr><th>Retenciones</th><td>${money(payrollRetention(pmt))}</td></tr><tr><th>Adelantos</th><td>${money(payrollAdvance(pmt))}</td></tr><tr><th>Otros descuentos</th><td>${money(payrollOtherDeductions(pmt))}</td></tr><tr><th>Total descuentos</th><td>${money(payrollTotalDeductions(pmt))}</td></tr><tr><th>Neto pagado</th><td><b>${money(payrollNet(pmt))}</b></td></tr><tr><th>Método</th><td>${esc(pmt.method)}</td></tr></table>`;
  html+=docFooter(); state.previewHtml=html; $('reportPreview')&&($('reportPreview').innerHTML=html); closeReportWorkspace(); show('reports');
}
function preview(type){rememberPreviewOrigin();state.previewDocument=null;let title={executive:'REPORTE EJECUTIVO',finance:'REPORTE FINANCIERO',receivable:'CUENTAS POR COBRAR',invoices:'REPORTE DE FACTURAS',payments:'REPORTE DE COBROS',payroll:'REPORTE DE NÓMINA',retentions:'REPORTE DE RETENCIONES',suppliers:'REPORTE DE SUPLIDORES',services:'REPORTE DE SERVICIOS',quotes:'REPORTE DE COTIZACIONES',assetsClient:'ACTIVOS POR CLIENTE',assetsStatus:'ACTIVOS POR ESTADO',purchases:'COMPRAS Y CUENTAS POR PAGAR',ops:'REPORTE OPERACIONAL'}[type]||'REPORTE';let html=docHeader(title);if(type==='executive'){html+=`<table class="doc-table"><tr><th>Concepto</th><th>Total</th></tr><tr><td>Clientes</td><td>${state.clients.length}</td></tr><tr><td>Servicios</td><td>${state.services.length}</td></tr><tr><td>Facturado</td><td>${money(sum(state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada'),'total'))}</td></tr><tr><td>Cobrado</td><td>${money(sum(recordedPayments(),'amount'))}</td></tr><tr><td>Nómina pagada</td><td>${money(state.payroll.reduce((a,x)=>a+payrollNet(x),0))}</td></tr><tr><td>Suplidores pagados</td><td>${money(sum(state.supplierPayments,'amount'))}</td></tr></table>`;}else if(type==='finance'){const f=financialSummary();html+=`<table class="doc-table"><tr><th>Indicador</th><th>Total</th></tr><tr><td>Facturado</td><td>${money(f.invoiced)}</td></tr><tr><td>Cobrado</td><td>${money(f.paid)}</td></tr><tr><td>Por cobrar</td><td>${money(f.receivable)}</td></tr><tr><td>Vencido</td><td>${money(f.overdue)}</td></tr><tr><td>Gastos</td><td>${money(f.expenses)}</td></tr><tr><td>Caja neta</td><td>${money(f.net)}</td></tr><tr><td>Ingreso del mes</td><td>${money(f.monthIncome)}</td></tr><tr><td>Gasto del mes</td><td>${money(f.monthExpenses)}</td></tr><tr><td>Neto del mes</td><td>${money(f.monthNet)}</td></tr></table>`;}else if(type==='receivable'){const rows=state.invoices.filter(inv=>invoiceBalance(inv)>0 && invoiceStatus(inv)!=='Cancelada').map(inv=>`<tr><td>${esc(inv.number)}</td><td>${esc(inv.clientName)}</td><td>${esc(inv.dueDate||'—')}</td><td>${money(inv.total)}</td><td>${money(invoicePaid(inv))}</td><td>${money(invoiceBalance(inv))}</td><td>${esc(invoiceStatus(inv))}</td></tr>`).join('');html+=`<table class="doc-table"><tr><th>Factura</th><th>Cliente</th><th>Vence</th><th>Total</th><th>Pagado</th><th>Balance</th><th>Estado</th></tr>${rows}</table>`;}else if(type==='invoices'){html+=`<table class="doc-table"><tr><th>Factura</th><th>Cliente</th><th>Total</th><th>Pagado</th><th>Balance</th><th>Estado</th></tr>${state.invoices.map(x=>`<tr><td>${esc(x.number)}</td><td>${esc(x.clientName)}</td><td>${money(x.total)}</td><td>${money(invoicePaid(x))}</td><td>${money(invoiceBalance(x))}</td><td>${esc(invoiceStatus(x))}</td></tr>`).join('')}</table>`;}else if(type==='payments'){html+=`<table class="doc-table"><tr><th>Fecha</th><th>Factura</th><th>Método</th><th>Monto</th></tr>${state.payments.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.invoiceNumber)}</td><td>${esc(x.method)}</td><td>${money(x.amount)}</td></tr>`).join('')}</table>`;}else if(type==='payroll'){const bruto=sum(state.payroll,'gross'), bonos=sum(state.payroll,'bonus'), ret=state.payroll.reduce((a,x)=>a+payrollRetention(x),0), adv=state.payroll.reduce((a,x)=>a+payrollAdvance(x),0), desc=state.payroll.reduce((a,x)=>a+payrollOtherDeductions(x),0), neto=state.payroll.reduce((a,x)=>a+payrollNet(x),0);html+=`<table class="doc-table"><tr><th>Resumen</th><th>Total</th></tr><tr><td>Bruto</td><td>${money(bruto)}</td></tr><tr><td>Bonos / comisiones</td><td>${money(bonos)}</td></tr><tr><td>Retenciones</td><td>${money(ret)}</td></tr><tr><td>Adelantos</td><td>${money(adv)}</td></tr><tr><td>Otros descuentos</td><td>${money(desc)}</td></tr><tr><td>Neto pagado</td><td><b>${money(neto)}</b></td></tr></table><br><table class="doc-table"><tr><th>Fecha</th><th>Empleado</th><th>Periodo</th><th>Bruto</th><th>Retenciones</th><th>Otros desc.</th><th>Neto</th></tr>${state.payroll.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.teamName)}</td><td>${esc(x.period)}</td><td>${money(x.gross)}</td><td>${money(payrollRetention(x))}</td><td>${money(payrollAdvance(x)+payrollOtherDeductions(x))}</td><td>${money(payrollNet(x))}</td></tr>`).join('')}</table>`;}else if(type==='retentions'){const pending=retentionPendingAmount(), paid=retentionPaidAmount();html+=`<table class="doc-table"><tr><th>Resumen</th><th>Total</th></tr><tr><td>Retenciones pendientes</td><td>${money(pending)}</td></tr><tr><td>Retenciones pagadas</td><td>${money(paid)}</td></tr></table><br><table class="doc-table"><tr><th>Fecha</th><th>Empleado</th><th>Tipo</th><th>Destino</th><th>Monto</th><th>Estado</th><th>Fecha límite</th><th>Pagado</th></tr>${state.payrollRetentions.map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(r.teamName)}</td><td>${esc(r.type)}</td><td>${esc(r.destination)}</td><td>${money(r.amount)}</td><td>${esc(retentionStatus(r))}</td><td>${esc(r.dueDate||'')}</td><td>${esc(r.paidAt||'')}</td></tr>`).join('')}</table>`;}else if(type==='retentions'){
    rows.push(['Fecha','Empleado','Tipo','Destino','Monto','Estado','Fecha límite','Pagado','Referencia']); state.payrollRetentions.forEach(r=>rows.push([r.date,r.teamName,r.type,r.destination,r.amount,retentionStatus(r),r.dueDate||'',r.paidAt||'',r.reference||'']));
  }else if(type==='suppliers'){html+=`<table class="doc-table"><tr><th>Suplidor</th><th>Compras</th><th>Pagado</th><th>Balance</th></tr>${state.suppliers.map(x=>`<tr><td>${esc(x.name)}</td><td>${money(supplierPurchasesTotal(x.id))}</td><td>${money(supplierPaid(x.id))}</td><td>${money(supplierBalance(x.id))}</td></tr>`).join('')}</table>`;}else if(type==='purchases'){html+=`<table class="doc-table"><tr><th>Fecha</th><th>Suplidor</th><th>Concepto</th><th>Total</th><th>Pagado</th><th>Balance</th><th>Estado</th></tr>${state.purchases.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.supplierName)}</td><td>${esc(x.concept)}</td><td>${money(x.total)}</td><td>${money(purchasePaid(x.id))}</td><td>${money(purchaseBalance(x))}</td><td>${esc(purchaseStatus(x))}</td></tr>`).join('')}</table>`;}else if(type==='ops'){const o=operationalSummary();html+=`<table class="doc-table"><tr><th>Indicador</th><th>Total</th></tr><tr><td>Empleados activos</td><td>${o.employees}</td></tr><tr><td>Nómina pendiente</td><td>${money(o.payrollDue)}</td></tr><tr><td>Suplidores</td><td>${o.suppliers}</td></tr><tr><td>Compras registradas</td><td>${o.purchases}</td></tr><tr><td>Cuentas por pagar</td><td>${money(o.purchaseDebt)}</td></tr><tr><td>Compras vencidas</td><td>${money(o.overduePurchases)}</td></tr></table>`;}else if(type==='quotes'){const rows=state.quotes.map(q=>{const t=quoteTotals(q);return `<tr><td>${esc(q.number)}</td><td>${esc(q.clientName)}</td><td>${esc(q.validUntil||'—')}</td><td>${money(t.total)}</td><td>${esc(quoteStatus(q))}</td></tr>`;}).join('');html+=`<table class="doc-table"><tr><th>Cotización</th><th>Cliente</th><th>Válida</th><th>Total</th><th>Estado</th></tr>${rows}</table>`;}else if(type==='assetsClient'){html+=`<table class="doc-table"><tr><th>Cliente</th><th>Activo</th><th>Categoría</th><th>Ubicación</th><th>Estado</th></tr>${state.assets.map(a=>`<tr><td>${esc(a.clientName||'Sin cliente')}</td><td>${esc(assetName(a))}</td><td>${esc(assetCategory(a))}</td><td>${esc(assetLocation(a))}</td><td>${esc(assetStatus(a))}</td></tr>`).join('')}</table>`;}else if(type==='assetsStatus'){const groups={};state.assets.forEach(a=>{const st=assetStatus(a);groups[st]=(groups[st]||0)+1;});html+=`<table class="doc-table"><tr><th>Estado</th><th>Cantidad</th></tr>${Object.entries(groups).map(([st,c])=>`<tr><td>${esc(st)}</td><td>${c}</td></tr>`).join('')}</table>`;}else{html+=`<table class="doc-table"><tr><th>Fecha</th><th>Cliente</th><th>Activo</th><th>Servicio</th><th>Monto</th></tr>${state.services.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.clientName)}</td><td>${esc(x.assetName||'')}</td><td>${esc(serviceTitle(x))}</td><td>${money(serviceAmount(x))}</td></tr>`).join('')}</table>`;}html+=docFooter();state.previewHtml=html;$('reportPreview').innerHTML=html;closeReportWorkspace();}

function backupPayload(){
  const payload={version:'v65',project:'Nexus Business PR',exportedAt:new Date().toISOString(),profile:profile(),data:{}};
  COLS.forEach(c=>payload.data[c]=(state[c]||[]).map(({id,...rest})=>({id,...rest})));
  return payload;
}
function downloadJsonFile(name,payload){
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportBackup(){
  downloadJsonFile(`nexus-business-backup-${today()}.json`,backupPayload());
}
async function importDataPayload(payload){
  const data=payload?.data || payload || {};
  let imported=0;
  if(payload?.profile && confirm('¿Importar también la configuración del negocio?')){
    await setDoc(profRef(),{...payload.profile,updatedAt:serverTimestamp()},{merge:true});
  }
  for(const c of COLS){
    const rows=Array.isArray(data[c])?data[c]:[];
    for(const row of rows){
      const clean={...row};
      const id=clean.id; delete clean.id;
      if(id) await setDoc(docPath(c,id),{...clean,updatedAt:serverTimestamp()},{merge:true});
      else await addDoc(colPath(c),{...clean,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      imported++;
    }
  }
  return imported;
}
async function handleImportFile(input){
  const file=input?.files?.[0]; if(!file) return;
  const status=$('importDataStatus'); if(status) status.textContent='Leyendo archivo...';
  try{
    const text=await file.text();
    const payload=JSON.parse(text);
    const preview=COLS.map(c=>`${c}: ${Array.isArray((payload.data||payload)[c])?(payload.data||payload)[c].length:0}`).join('\n');
    if(!confirm(`Vista previa de importación:\n${preview}\n\n¿Continuar?`)){ if(status) status.textContent='Importación cancelada.'; return; }
    const count=await importDataPayload(payload);
    if(status) status.textContent=`Importación completada: ${count} registros.`;
    alert(`Importación completada: ${count} registros.`);
  }catch(err){console.error(err); if(status) status.textContent='Error importando JSON.'; alert('No se pudo importar el archivo JSON.');}
  finally{ if(input) input.value=''; }
}
async function wipeAllData(){
  if(!confirm('Esta acción borrará TODA la data de esta cuenta: clientes, servicios, cotizaciones, facturas, cobros, seguimientos, compras, nómina y reportes. ¿Continuar?')) return;
  const token=prompt('Para confirmar escribe exactamente: BORRAR');
  if(token!=='BORRAR') return alert('Operación cancelada.');
  if(!confirm('Última confirmación: esta acción no se puede deshacer. Se descargará un backup antes de borrar.')) return;
  exportBackup();
  for(const c of COLS){
    const snap=await getDocs(colPath(c));
    for(const d of snap.docs) await deleteDoc(docPath(c,d.id));
  }
  await setDoc(profRef(),{...defaultProfile(),email:auth.currentUser?.email||profile().email||'',businessName:profile().businessName||'Mi Negocio',industry:profile().industry||'hvac',language:profile().language||'es',plan:profile().plan||'free',planStatus:profile().planStatus||'active',dataWipedAt:serverTimestamp()},{merge:false});
  state.billingFilter='all';state.billingSearch='';
  alert('Data borrada. Se mantuvo la app, el usuario y la configuración base.');
  show('dashboard');
}
function bindDataSettings(){
  const exp=$('exportBackupBtn'); if(exp) exp.onclick=exportBackup;
  const imp=$('importDataFile'); if(imp) imp.onchange=()=>handleImportFile(imp);
  const wipe=$('wipeAllDataBtn'); if(wipe) wipe.onclick=wipeAllData;
}

function fileData(input){return new Promise(res=>{const f=input?.files?.[0];if(!f)return res('');const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(f);});}
async function saveSettings(){const p={...profile()};['businessName','slogan','phone','whatsapp','email','web','address','merchant','representative','tax','transportRatePerMile','transportBaseCharge','dailyGoal','primaryColor','secondaryColor','language','calendarProvider','confirmafyCalendarUrl','googleCalendarUrl'].forEach(k=>p[k]=$('set_'+k)?.value||'');p.industry=$('set_industry').value;p.customServices={...(p.customServices||{})};p.customServices[p.industry]=($('set_services')?.value||'').split('\n').map(x=>x.trim()).filter(Boolean);for(const k of ['logoDashboard','logoPdf','favicon','signature']){const v=await fileData($('set_'+k));if(v)p[k]=v;}if(onboardingProgress()>=50) p.onboardingSkipped=false; await setDoc(profRef(),p,{merge:true});alert(T('Guardado.'));}


function reportRows(type){
  const rows=[];
  if(type==='executive'){
    rows.push(['Concepto','Total'],['Clientes',state.clients.length],['Servicios',state.services.length],['Facturado',sum(state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada'),'total')],['Cobrado',sum(recordedPayments(),'amount')],['Nómina pagada',state.payroll.reduce((a,x)=>a+payrollNet(x),0)],['Suplidores pagados',sum(state.supplierPayments,'amount')]);
  }else if(type==='finance'){
    const f=financialSummary(); rows.push(['Indicador','Total'],['Facturado',f.invoiced],['Cobrado',f.paid],['Por cobrar',f.receivable],['Vencido',f.overdue],['Gastos',f.expenses],['Caja neta',f.net],['Ingreso del mes',f.monthIncome],['Gasto del mes',f.monthExpenses],['Neto del mes',f.monthNet]);
  }else if(type==='receivable'){
    rows.push(['Factura','Cliente','Vence','Total','Pagado','Balance','Estado']); state.invoices.filter(inv=>invoiceBalance(inv)>0 && invoiceStatus(inv)!=='Cancelada').forEach(inv=>rows.push([inv.number,inv.clientName,inv.dueDate||'',inv.total,invoicePaid(inv),invoiceBalance(inv),invoiceStatus(inv)]));
  }else if(type==='invoices'){
    rows.push(['Fecha','Factura','Cliente','Total','Pagado','Balance','Estado']); state.invoices.forEach(x=>rows.push([x.date,x.number,x.clientName,x.total,invoicePaid(x),invoiceBalance(x),invoiceStatus(x)]));
  }else if(type==='payments'){
    rows.push(['Fecha','Factura','Método','Monto']); state.payments.forEach(x=>rows.push([x.date,x.invoiceNumber,x.method,x.amount]));
  }else if(type==='payroll'){
    rows.push(['Fecha','Empleado','Periodo','Bruto','Bonos','Retenciones','Adelantos','Otros descuentos','Neto']); state.payroll.forEach(x=>rows.push([x.date,x.teamName,x.period,x.gross,x.bonus,payrollRetention(x),payrollAdvance(x),payrollOtherDeductions(x),payrollNet(x)]));
  }else if(type==='retentions'){
    rows.push(['Fecha','Empleado','Tipo','Destino','Monto','Estado','Fecha límite','Pagado','Referencia']); state.payrollRetentions.forEach(r=>rows.push([r.date,r.teamName,r.type,r.destination,r.amount,retentionStatus(r),r.dueDate||'',r.paidAt||'',r.reference||'']));
  }else if(type==='suppliers'){
    rows.push(['Suplidor','Compras','Pagado','Balance']); state.suppliers.forEach(x=>rows.push([x.name,supplierPurchasesTotal(x.id),supplierPaid(x.id),supplierBalance(x.id)]));
  }else if(type==='purchases'){
    rows.push(['Fecha','Suplidor','Concepto','Total','Pagado','Balance','Estado']); state.purchases.forEach(x=>rows.push([x.date,x.supplierName,x.concept,x.total,purchasePaid(x.id),purchaseBalance(x),purchaseStatus(x)]));
  }else if(type==='ops'){
    const o=operationalSummary(); rows.push(['Indicador','Total'],['Empleados activos',o.employees],['Nómina pendiente',o.payrollDue],['Suplidores',o.suppliers],['Compras registradas',o.purchases],['Cuentas por pagar',o.purchaseDebt],['Compras vencidas',o.overduePurchases]);
  }else if(type==='quotes'){
    rows.push(['Fecha','Cotización','Cliente','Válida','Total','Estado']); state.quotes.forEach(q=>{const t=quoteTotals(q); rows.push([q.date,q.number,q.clientName,q.validUntil||'',t.total,quoteStatus(q)]);});
  }else if(type==='followups'){
    rows.push(['Fecha','Cliente','Seguimiento','Próxima fecha','Estado']);
    state.followups.forEach(f=>rows.push([f.date,f.clientName,f.title||f.type,f.nextDate||f.dueDate,followupStatus(f)]));
  }else if(type==='assetsClient'){
    rows.push(['Cliente','Activo','Categoría','Ubicación','Estado']); state.assets.forEach(a=>rows.push([a.clientName||'Sin cliente',assetName(a),assetCategory(a),assetLocation(a),assetStatus(a)]));
  }else if(type==='assetsStatus'){
    const groups={}; state.assets.forEach(a=>{const st=assetStatus(a); groups[st]=(groups[st]||0)+1;}); rows.push(['Estado','Cantidad']); Object.entries(groups).forEach(([st,c])=>rows.push([st,c]));
  }else{
    rows.push(['Fecha','Cliente','Activo','Servicio','Monto']); state.services.forEach(x=>rows.push([x.date,x.clientName,x.assetName||'',serviceTitle(x),serviceAmount(x)]));
  }
  return rows;
}
function csvEscape(v){return '"'+String(v??'').replace(/"/g,'""')+'"';}
function exportReportSelection(selection){
  const {key}=selection;
  const csv=reportCsv(selection);
  const blob=new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8;'});
  const a=document.createElement('a');
  const url=URL.createObjectURL(blob);
  a.href=url;
  a.download=`nexus-${key}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),500);
}
function setReportPeriod(){
  const period=$('reportPeriod').value;
  if(period==='custom')return;
  const current=reportLocalDate();
  const [year,month]=current.split('-');
  const from={month:`${year}-${month}-01`,year:`${year}-01-01`};
  $('reportFrom').value=from[period]||'';
  $('reportTo').value=period==='all'?'':current;
  renderReportOverview();
}
function reportLocalDate(){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts();
  return ['year','month','day'].map(key=>parts.find(part=>part.type===key).value).join('-');
}
let reportOverviewMetric='collected';
let reportExportSelection=null;
const reportDetailLabels={
  purchases:'Compras',assetsClient:'Activos',receivable:'Por cobrar',suppliers:'Suplidores',
  payroll:'Nómina',retentions:'Retenciones',quotes:'Cotizaciones',services:'Servicios',followups:'Seguimientos',
  assetsStatus:'Activos por estado',executive:'Ejecutivo',ops:'Operaciones'
};
function reportDetailTable([header,...rows],format=(value)=>value){
  const columns=header.map(value=>`<th scope="col">${esc(value)}</th>`).join('');
  const cells=rows.map(row=>`<tr>${row.map((value,index)=>`<td>${esc(format(value,index))}</td>`).join('')}</tr>`).join('');
  return `<table class="doc-table"><thead><tr>${columns}</tr></thead><tbody>${cells}</tbody></table>`;
}
function renderReportOverview(){
  const root=$('reportOverview');
  reportExportSelection=null;
  const {from,to}=reportRange();
  if(from&&to&&from>to){
    root.innerHTML='<p role="status">La fecha inicial debe ser anterior o igual a la final.</p>';
    return;
  }
  const inPeriod=date=>date&&(!from||date>=from)&&(!to||date<=to);
  const invoices=state.invoices.filter(inv=>!inv.voidedAt&&!/^(cancelad[ao]|anulad[ao])$/i.test(String(inv.status||'').trim()));
  const invoiced=invoices.map(inv=>({
    date:cashDate(inv.date||inv.createdAt),number:inv.number||'',client:inv.clientName||'',status:invoiceStatus(inv),
    subtotal:invoiceTotals(inv).subtotal,tax:invoiceTotals(inv).ivu,amount:inv.total
  })).filter(row=>inPeriod(row.date));
  const datedRecords=[
    ...state.payments,...state.cashflow,...state.payroll,...state.supplierPayments,...state.payrollRetentions
  ];
  const years=new Set(datedRecords.flatMap(row=>[cashDate(row.date),cashDate(row.paidAt)])
    .filter(inPeriod).map(date=>date.slice(0,4)));
  const cash=[...years].flatMap(year=>buildCashLedger(state,`${year}-01-01`).rows).filter(row=>inPeriod(row.date));
  const total=rows=>rows.reduce((sum,row)=>sum+purchaseCents(row.amount),0)/100;
  const income=cash.filter(row=>row.type!=='Gasto');
  const expenses=cash.filter(row=>row.type==='Gasto');
  const collected=income.filter(row=>row.sourceModule==='payments');
  const metrics={
    invoiced:{label:'Facturado',rows:invoiced},collected:{label:'Cobrado de facturas',rows:collected},
    income:{label:'Entradas de caja',rows:income},expenses:{label:'Salidas de caja',rows:expenses}
  };
  const key=reportOverviewMetric;
  const metric=metrics[key];
  const title=metric?.label||reportDetailLabels[key];
  const sortedMetric=metric?[...metric.rows].sort((a,b)=>b.date.localeCompare(a.date)):[];
  const cashOrigins={payments:'Cobros de factura',supplierPayments:'Pagos a suplidores',
    payroll:'Nómina',payrollRetentions:'Retenciones'};
  const detailRows=key==='invoiced'
    ? [['Fecha','Factura','Cliente','Estado','Subtotal','IVU','Total'],...sortedMetric.map(row=>
      [row.date,row.number,row.client,row.status,row.subtotal,row.tax,purchaseCents(row.amount)/100])]
    : metric
      ? [['Fecha','Concepto','Origen','Método','Referencia','Importe'],...sortedMetric.map(row=>
        [row.date,row.concept||'Movimiento',cashOrigins[row.sourceModule]||'Caja manual',
          row.method||'',row.reference||row.stripeChargeId||'',purchaseCents(row.amount)/100])]
      : reportRows(key);
  const datedDetail=!metric && detailRows[0][0]==='Fecha';
  if(datedDetail){
    const filtered=detailRows.slice(1).filter(row=>!from&&!to || inPeriod(cashDate(row[0])));
    filtered.sort((a,b)=>String(cashDate(b[0])).localeCompare(String(cashDate(a[0]))));
    detailRows.splice(1,detailRows.length-1,...filtered);
  }
  const table=reportDetailTable(detailRows,(value,index)=>metric && typeof value==='number'?money(value):value??'');
  const current=['assetsClient','assetsStatus','receivable','suppliers','ops','executive'].includes(key);
  const period=current?'Estado al '+reportLocalDate():`${from||'Desde el inicio'} · ${to||'Todo el historial'}`;
  reportExportSelection={key,title,rows:detailRows,period};
  const disabled=detailRows.length<=1?' disabled':'';
  const months=new Map();
  for(const row of cash){
    const month=row.date.slice(0,7);
    const sums=months.get(month)||[0,0];
    sums[row.type==='Gasto'?1:0]+=purchaseCents(row.amount);
    months.set(month,sums);
  }
  const max=Math.max(1,...[...months.values()].flatMap(pair=>pair.map(Math.abs)));
  const dateLabel=(date,options)=>new Intl.DateTimeFormat('es-PR',{...options,timeZone:'UTC'}).format(new Date(date));
  const trend=[...months].sort(([a],[b])=>a.localeCompare(b)).map(([month,sums])=>`
    <div class="report-month"><strong>${dateLabel(month+'-01',{month:'short',year:'numeric'})}</strong>
    ${sums.map((value,index)=>`<div class="report-bar-row"><span>${index?'Salidas':'Entradas'}</span><span class="report-track" aria-hidden="true"><i class="${index?'out':''}" style="width:${Math.abs(value)*100/max}%"></i></span><b>${money(value/100)}</b></div>`).join('')}</div>`).join('');
  root.innerHTML=`
    <section class="report-insights" aria-label="Resumen financiero">
      <header><div><h2>Resumen financiero</h2><p>${esc(from||'Desde el inicio')} · ${esc(to||'Todo el historial')}</p></div>
      <div class="report-net"><span>Resultado de caja</span><strong>${money(total(income)-total(expenses))}</strong></div></header>
      <div class="report-metrics">${Object.entries(metrics).map(([key,metric])=>`
        <button type="button" data-report-metric="${key}" aria-pressed="${key===reportOverviewMetric}">
          <span>${metric.label}</span><strong>${money(total(metric.rows))}</strong><small>${metric.rows.length} registros · Ver detalle</small>
        </button>`).join('')}</div>
    </section>
    <div class="report-detail-toolbar">
      <div class="report-detail-buttons" role="group" aria-label="Selecciona qué revisar o exportar">
        ${Object.entries(reportDetailLabels).map(([id,label])=>`<button type="button" data-report-metric="${id}" aria-pressed="${id===key}">${esc(label)}</button>`).join('')}
      </div>
      <div class="report-download-actions">
        <strong>Exportar ${esc(title.toLowerCase())}</strong>
        <button type="button" class="primary" data-report-export="csv"${disabled}>CSV</button>
        <button type="button" data-report-export="pdf"${disabled}>PDF</button>
      </div>
    </div>
    <div class="report-analysis">
      <section class="report-chart"><h3>Movimiento de caja por mes</h3><div class="report-chart-content">${trend||'<p>Sin movimientos de caja en este período.</p>'}</div></section>
      <section id="reportBreakdown" class="report-breakdown" tabindex="-1"><h3>${esc(title)}</h3>
        ${key==='assetsClient'||key==='assetsStatus'?'<p>Inventario actual</p>':''}
        ${detailRows.length>1?`<div class="report-breakdown-scroll">${table}</div>`:'<p>Sin registros en esta vista.</p>'}
      </section>
    </div>`;
}
async function downloadReportSelection(format,button){
  const selection=reportExportSelection;
  if(!selection||selection.rows.length<=1||lockedModule('reports'))return;
  if(format==='csv'){exportReportSelection(selection);return;}
  button.disabled=true;
  try{
    const {key}=selection;
    const Pdf=window.jspdf?.jsPDF;
    if(!Pdf)throw Error('Motor PDF no disponible.');
    const pdf=reportPdf(Pdf,selection,{businessName:profile().businessName,generated:reportLocalDate(),money});
    pdf.save(`nexus-${key}.pdf`);
  }catch(error){
    console.error(error);
    alert('No se pudo generar el PDF.');
  }finally{button.disabled=false;}
}

function bindForms(){
  $('clientForm').onsubmit=async e=>{e.preventDefault();const saved=await add('clients',{name:$('cName').value,phone:$('cPhone').value,email:$('cEmail').value,city:$('cCity').value,address:$('cAddress').value,accessNotes:$('cAccessNotes')?.value||'',gpsUrl:$('cGpsUrl')?.value||'',altName:$('cAltName')?.value||'',altPhone:$('cAltPhone')?.value||'',altEmail:$('cAltEmail')?.value||'',tags:readClientTags('cTags'),notes:$('cNotes')?.value||''});if(!saved)return false;e.target.reset();return true;};
  $('serviceForm').onsubmit=async e=>{
    e.preventDefault();
    const c=state.clients.find(x=>x.id===$('sClient').value)||{},t=state.team.find(x=>x.id===$('sTeam').value)||{},a=assetBy($('sAsset')?.value||'');
    if(!validateGroomingPet(c.id,a))return;
    const items=getServiceItems();
    const enteredTitle=($('sTitle')?.value||'').trim();
    const totalFromItems=serviceItemsTotal(items);
    const selectedService=$('sServiceType')?.value||industry().service;
    const title=enteredTitle || items[0]?.description || selectedService;
    const route=transportRouteFromForm();
    const serviceFields=industry().serviceFields.map((_,n)=>$('sF'+n)?.value||'');
    if(!c.id) return alert('Selecciona un cliente para la hoja de servicio.');
    if(!$('sDate').value) return alert('Indica la fecha del servicio.');
    const previous=state.services.find(x=>x.id===state.editingServiceId);
    const linkedInvoice=previous && serviceInvoice(previous);
    const selectedStatus=$('sStatus')?.value||'Pendiente';
    if(selectedStatus==='Facturado' && !linkedInvoice) return alert('Utiliza Facturar después de completar el servicio.');
    const payload={scheduledTime:$('sScheduledTime')?.value||'',workAddress:$('sWorkAddress')?.value.trim()||'',instructions:$('sInstructions')?.value.trim()||'',clientId:c.id||'',clientName:c.name||'',assetId:a.id||'',assetName:a.id?assetName(a):'',teamId:t.id||'',teamName:t.name||'',date:$('sDate').value,status:linkedInvoice?'Facturado':selectedStatus,priority:$('sPriority')?.value||'Normal',serviceType:selectedService,title,amount:totalFromItems>0?totalFromItems:Number($('sAmount').value||0),items,fields:serviceFields,route};
    if(previous && previous.teamId!==payload.teamId)Object.assign(payload,{employeePortalId:'',employeeDispatchKey:'',employeeLastEventId:'',employeeLastAction:'',employeeIssue:null});
    try{
    if(state.editingServiceId){
      await runTransaction(db,async tx=>{
        const ref=docPath('services',state.editingServiceId),snap=await tx.get(ref);
        if(!snap.exists())throw new Error('El servicio ya no existe.');
        const fresh=snap.data();
        tx.update(ref,{...payload,status:fresh.invoiceId||linkedInvoice?'Facturado':payload.status,updatedAt:serverTimestamp()});
      });
      resetServiceEditMode();
    }else{
      if(!await add('services',payload))return false;
    }
    }catch(err){alert('No se pudo guardar el servicio: '+err.message);return;}
    e.target.reset();
    if($('sDate')) $('sDate').value=today();
    setServiceItems([]);
    if(isTransport()) updateTransportTotal();
    return true;
  };
  $('cancelServiceEdit') && ($('cancelServiceEdit').onclick=()=>{ $('serviceForm').reset(); if($('sDate')) $('sDate').value=today(); setServiceItems([]); resetServiceEditMode(); if(isTransport()) updateTransportTotal(); });
  if($('quoteForm')) $('quoteForm').onsubmit=async e=>{e.preventDefault();const c=clientBy($('qClient')?.value||'');if(!c.id)return alert('Selecciona cliente.');const a=assetBy($('qAsset')?.value||'');if(!validateGroomingPet(c.id,a))return;const t=teamBy($('qTeam')?.value||'');const items=getQuoteItems();const subtotal=serviceItemsTotal(items);const ivu=subtotal*taxRate();const payload={clientId:c.id,clientName:c.name,assetId:a.id||'',assetName:a.id?assetName(a):'',teamId:t.id||'',teamName:t.name||'',date:$('qDate').value,validUntil:$('qValid').value,status:$('qStatus').value,priority:$('qPriority').value,serviceType:$('qServiceType').value,title:$('qTitle').value,items,subtotal,ivu,taxPercent:taxPercent(),total:subtotal+ivu,notes:$('qNotes').value,terms:$('qTerms').value,updatedAt:serverTimestamp()};if(state.editingQuoteId){await updateDoc(docPath('quotes',state.editingQuoteId),payload);resetQuoteEditMode();}else if(!await add('quotes',{number:quoteNumber(),...payload}))return false;e.target.reset();setQuoteItems([{description:'',qty:1,price:''}]);return true;};
  if($('cancelQuoteEdit')) $('cancelQuoteEdit').onclick=()=>{resetQuoteEditMode();$('quoteForm')?.reset();setQuoteItems([{description:'',qty:1,price:''}]);};
  $('teamForm').onsubmit=async e=>{e.preventDefault();const v=assetBy($('tAssignedVehicle')?.value||'');const saved=await add('team',{name:$('tName').value,phone:$('tPhone').value,email:$('tEmail').value,personalId:$('tPersonalId')?.value||'',ssn:formatSSNInput($('tSsn')?.value||''),driverLicense:$('tDriverLicense')?.value||'',assignedVehicleId:v.id||'',assignedVehicleName:v.id?assetName(v):'',role:$('tRole').value,status:$('tStatus')?.value||'Activo',salary:Number($('tSalary').value||0),rate:Number($('tRate').value||0),retention:Number($('tRetention').value||0),startDate:$('tStart').value});if(!saved)return false;e.target.reset();return true;};
  $('assetForm').onsubmit=async e=>{e.preventDefault();const c=clientBy($('aClient')?.value||'');if(isGrooming()&&!c.id)return alert('Selecciona el dueño de la mascota.');if(isGrooming()&&!$('aName').value.trim())return alert('Escribe el nombre de la mascota.');const saved=await add('assets',{clientId:c.id||'',clientName:c.name||'',industry:profile().industry||'hvac',name:$('aName').value,category:$('aCategory')?.value||'Mascota',brand:$('aBrand')?.value||'',model:$('aModel')?.value||'',serial:$('aSerial')?.value||'',location:$('aLocation')?.value||'',status:$('aStatus')?.value||'Activo',value:Number($('aValue')?.value||0),date:$('aDate').value,purchaseDate:$('aPurchaseDate')?.value||'',expirationDate:$('aExpiration')?.value||'',warrantyExpirationDate:$('aWarrantyExpiration')?.value||'',nextMaintenanceDate:$('aNextMaintenance')?.value||'',warranty:$('aWarranty')?.value||'',notes:$('aNotes').value,...(isGrooming()?groomingAssetData():{})});if(!saved)return false;e.target.reset();return true;};
  $('supplierForm').onsubmit=async e=>{e.preventDefault();const saved=await add('suppliers',{name:$('supName').value,phone:$('supPhone').value,whatsapp:$('supWhatsapp')?.value||'',email:$('supEmail').value,contact:$('supContact')?.value||'',category:$('supCategory')?.value||'',creditLimit:Number($('supCredit')?.value||0),openingBalance:Number($('supOpening').value||0),fields:industry().supplierFields.map((_,n)=>$('supF'+n)?.value||'')});if(!saved)return false;e.target.reset();return true;};
  bindPaymentWizard($('supplierPaymentForm'),saveGuidedSupplierPayment);
  $('reconcileSupplierPayments').onclick=reconcileGeneralSupplierPayments;
  $('payrollForm').onsubmit=saveGuidedPayroll;
  $('purchaseForm').onsubmit=e=>{e.preventDefault();return savePurchaseOrder(e.target);};
  bindPaymentWizard($('paymentForm'),saveGuidedInvoicePayment);
  $('cashForm').onsubmit=async e=>{e.preventDefault();if(!(Number($('xAmount').value)>0)||!$('xConcept').value.trim())return alert('Escribe un concepto y un monto mayor que cero.');const saved=await add('cashflow',{origin:'manual',date:$('xDate').value,type:$('xType').value,concept:$('xConcept').value,amount:Number($('xAmount').value||0)});if(!saved)return false;e.target.reset();return true;};
  $('saveSettings').onclick=saveSettings;
  $('newInvoice').onclick=()=>editInvoiceRecord();
  $('reportPeriod').onchange=setReportPeriod;
  for(const id of ['reportFrom','reportTo'])$(id).onchange=()=>{
    $('reportPeriod').value='custom';
    renderReportOverview();
  };
  $('reportWorkspace').ontoggle=()=>{if($('reportWorkspace').open)renderReportOverview();};
  $('reportOverview').onclick=event=>{
    const download=event.target.closest('[data-report-export]');
    if(download){downloadReportSelection(download.dataset.reportExport,download);return;}
    const button=event.target.closest('[data-report-metric]');
    if(!button)return;
    reportOverviewMetric=button.dataset.reportMetric;
    renderReportOverview();
    $('reportOverview').querySelector(`[data-report-metric="${reportOverviewMetric}"]`)?.focus();
  };
  setReportPeriod();
  $('printPreview').onclick=(event)=>{const html=event?.html||state.previewHtml||$('reportPreview').innerHTML;const w=event?.printWindow||open('','_blank');if(!w){alert('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes para este sitio e intenta nuevamente.');return;}const preview=state.previewDocument;const origin=previewOrigin;
  const invoiceRef=preview?.type==='invoice' && html===state.sharedPreviewHtml ? docPath('invoices',preview.id) : null;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title></title><link rel="stylesheet" href="styles.css?v=98"><style>@page{size:letter;margin:.38in;}html,body{margin:0!important;padding:0!important;background:#fff!important;width:100%!important;}body{display:block!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}.doc-page{box-sizing:border-box!important;width:100%!important;max-width:none!important;min-height:calc(11in - .76in)!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;transform:none!important;zoom:1!important;display:flex!important;flex-direction:column!important;overflow:visible!important;}.doc-body{flex:1 1 auto!important;padding:0 0 .08in 0!important;}.doc-foot,.clean-doc-footer{position:static!important;margin-top:auto!important;text-align:center!important;}.doc-table,.clean-items{width:100%!important;table-layout:fixed!important;}.clean-items td,.clean-items th{overflow-wrap:anywhere!important;word-break:normal!important;}@media print{html,body{width:100%!important;height:auto!important}.doc-page{page-break-after:auto!important;break-after:auto!important}}</style></head><body>${html}<script>window.addEventListener('load',()=>setTimeout(()=>{window.focus();window.print();},500));<\/script></body></html>`);
    w.addEventListener('afterprint',()=>{
      setTimeout(async()=>{
        window.focus();
        const printed=confirm(invoiceRef?'¿Se imprimió la factura?':'¿Se imprimió el documento?');
        try{if(invoiceRef&&printed)await updateDoc(invoiceRef,{printedAt:serverTimestamp()});}
        catch(error){console.error(error);alert('No se pudo guardar la marca de impresión.');}
        finally{w.close();returnFromPreview(origin);}
      },0);
    },{once:true});
  w.document.close();};
  $('backFromPreview').onclick=()=>returnFromPreview();
  $('whatsappPreview').onclick=()=>sendPreviewWhatsapp();
  $('printWhatsappPreview').onclick=()=>sendPreviewWhatsapp(true);
  $('downloadPreview').onclick=async()=>{const btn=$('downloadPreview');btn.disabled=true;try{const pdf=await generatePreviewPdf(state.previewHtml||$('reportPreview').innerHTML);pdf.save('nexus-documento.pdf');returnFromPreview();}catch(error){console.error(error);alert('No se pudo generar el PDF. Intente nuevamente.');}finally{btn.disabled=false;}};
  if($('sideUpgrade')) $('sideUpgrade').onclick=()=>{if(canUpgradePlan())show('plans');};$('mobileMenu').onclick=()=>document.querySelector('.sidebar').classList.toggle('open');$('logoutBtn').onclick=()=>signOut(auth);if($('globalSearch')) $('globalSearch').oninput=renderGlobalSearch;
}


/* V50 CLEAN: Seguimiento + Report Center por fechas */
function v50PlusMonths(dateString, months=6){
  const base=dateString?new Date(String(dateString)+'T12:00:00'):new Date();
  if(Number.isNaN(base.getTime())) return plusDays(180);
  const day=base.getDate();
  base.setMonth(base.getMonth()+Number(months||6));
  if(base.getDate()<day) base.setDate(0);
  return base.toISOString().slice(0,10);
}
function followupStatus(f){
  const stored=String(f?.status||'').trim();
  if(stored==='Completado' || stored==='Cancelado') return stored;
  const due=String(f?.dueDate||'');
  if(due && due<today()) return 'Vencido';
  if(due && due<=plusDays(14)) return 'Próximo';
  return stored || 'Programado';
}
function followupSummary(){
  const rows=state.followups||[];
  const open=rows.filter(f=>!['Completado','Cancelado'].includes(followupStatus(f)));
  const dueSoon=rows.filter(f=>['Programado','Próximo'].includes(followupStatus(f)) && String(f.dueDate||'')>=today() && String(f.dueDate||'')<=plusDays(14));
  const overdue=rows.filter(f=>followupStatus(f)==='Vencido');
  return {total:rows.length,open:open.length,dueSoon:dueSoon.length,overdue:overdue.length,maintenance:rows.filter(f=>f.type==='Mantenimiento').length,quotes:rows.filter(f=>f.type==='Cotización').length,installations:rows.filter(f=>f.type==='Instalación').length};
}
const OASIS_BOOKING_URL='https://confirmafy.com/oasis-services-pr';
function calendarProvider(){return String(profile().calendarProvider||'confirmafy').toLowerCase();}
function configuredCalendarUrl(){
  const p=profile(), provider=calendarProvider();
  const confirmafy=String(p.confirmafyCalendarUrl||OASIS_BOOKING_URL).trim();
  const google=String(p.googleCalendarUrl||'').trim();
  return provider==='google' ? (google||confirmafy||OASIS_BOOKING_URL) : (confirmafy||google||OASIS_BOOKING_URL);
}
function configuredCalendarLabel(){return calendarProvider()==='google'?'Google Calendar':'Confirmafy';}
function openConfiguredCalendar(){
  const url=configuredCalendarUrl();
  if(!url){alert('Configura primero el enlace del calendario en Configuración.');return;}
  window.open(url,'_blank','noopener');
}
function isQuoteFollowup(f){
  const type=String(f?.type||'').toLowerCase();
  const source=String(f?.sourceType||'').toLowerCase();
  const title=String(f?.title||'').toLowerCase();
  return type.includes('cotiz') || source==='quote' || title.includes('cotiz');
}
function followupMessage(f){
  const c=clientBy(f.clientId||'');
  const name=String(f.clientName||c.name||'').trim();
  if(isGrooming()){
    const pet=assetBy(f.assetId||'');
    return `Hola${name?', '+name:''}. 🐾

Le escribimos de ${profile().businessName||'nuestro grooming'} para dar seguimiento${isQuoteFollowup(f)?' a su cotización':' al grooming de '+(f.assetName||pet.name||'su mascota')}.${f.dueDate?' Próxima fecha: '+f.dueDate+'.':''}

Puede contactarnos para coordinar su próxima cita.

Gracias por su confianza.`;
  }
  if(isQuoteFollowup(f)){
    const quote=state.quotes.find(q=>q.id===f.sourceId) || {};
    const number=String(f.quoteNumber||quote.number||'').trim();
    const reference=number ? ` ${number}` : '';
    return `Hola${name?', '+name:''}. 👋

Le escribimos para dar seguimiento a la cotización${reference} que le enviamos. Deseamos confirmar si pudo revisarla y saber si tiene alguna pregunta, necesita algún ajuste o desea continuar con el servicio.

Quedamos atentos para ayudarle y coordinar los próximos pasos.

Gracias por considerar a Oasis Air Cleaner Services LLC.`;
  }
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const overdue=/^\d{4}-\d{2}-\d{2}$/.test(f.dueDate||'')&&f.dueDate<today&&f.status!=='Completado';
  const business=profile();
  if(followupMaintenanceOffer(f,business,today))return maintenanceRecoveryOffer(name,business.confirmafyCalendarUrl);
  return maintenanceReminder(name,business.confirmafyCalendarUrl,overdue);
}
function followupWhatsappUrl(f){
  const c=clientBy(f.clientId||'');
  const raw=String(c.whatsapp||c.phone||'').replace(/\D/g,'');
  const phone=raw.length===10?'1'+raw:raw;
  return `https://wa.me/${phone}?text=${encodeURIComponent(followupMessage(f))}`;
}
async function sendFollowupWhatsapp(id){
  const f=(state.followups||[]).find(x=>x.id===id); if(!f) return;
  const url=followupWhatsappUrl(f);
  if(!whatsappTab.open(url))return;
  const sentAt=new Date().toISOString();
  await updateDoc(docPath('followups',id),{status:'En espera de ser atendido',sentAt,lastSentAt:sentAt,channel:'WhatsApp',updatedAt:serverTimestamp()}).catch(console.warn);
  if(f.clientId) await updateDoc(docPath('clients',f.clientId),{followupStatus:'En espera de ser atendido',lastFollowupAt:sentAt,updatedAt:serverTimestamp()}).catch(console.warn);
}
async function completeFollowup(id){
  const f=(state.followups||[]).find(x=>x.id===id); if(!f)return;
  await updateDoc(docPath('followups',id),{status:'Completado',completedAt:today(),updatedAt:serverTimestamp()});
  if(String(f.type||'')==='Mantenimiento'){
    const copy={...f,status:'Programado',dueDate:v50PlusMonths(f.dueDate||today(),Number(f.intervalMonths||6)),completedAt:'',note:f.note||'Mantenimiento recurrente estándar cada 6 meses.'};
    delete copy.id; delete copy.createdAt; delete copy.updatedAt;
    await add('followups',copy);
  }
}
async function createMaintenanceFollowupFromService(service){
  if(isGrooming())return;
  if(!service?.id || !canCreate('followups')) return;
  const exists=(state.followups||[]).some(f=>f.sourceId===service.id && f.sourceType==='service' && String(f.type||'')==='Mantenimiento' && followupStatus(f)!=='Cancelado');
  if(exists) return;
  const a=assetBy(service.assetId||'');
  await add('followups',{clientId:service.clientId||'',clientName:service.clientName||'',assetId:service.assetId||'',assetName:service.assetName||assetName(a)||'',sourceType:'service',sourceId:service.id,type:'Mantenimiento',title:'Mantenimiento preventivo 6 meses',dueDate:v50PlusMonths(service.date||today(),6),intervalMonths:6,status:'Programado',priority:'Normal',channel:'WhatsApp',note:'Seguimiento automático estándar: mantenimiento preventivo cada 6 meses.'});
}
async function ensureQuoteFollowup(quote){
  if(!quote?.id || !canCreate('followups')) return;
  const exists=(state.followups||[]).some(f=>f.sourceType==='quote' && f.sourceId===quote.id);
  if(exists) return;
  await add('followups',{clientId:quote.clientId||'',clientName:quote.clientName||'',assetId:quote.assetId||'',assetName:quote.assetName||'',sourceType:'quote',sourceId:quote.id,quoteNumber:quote.number||'',type:'Cotización',title:'Seguimiento de cotización '+(quote.number||''),dueDate:plusDays(2),intervalMonths:0,status:'Programado',priority:quote.priority||'Normal',channel:'WhatsApp',note:'Dar seguimiento a cotización enviada.'});
}

function followupGroup(row){
  const type=String(row.type||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  if(type.includes('mantenimiento') || (isGrooming()&&type.includes('grooming'))) return 'maintenance';
  if(type.includes('cotizacion') || (!type && row.sourceType==='quote')) return 'quotes';
  return 'other';
}
function selectedFollowupGroup(){return ['maintenance','quotes','other'].includes(state.followupGroup)?state.followupGroup:'maintenance';}
function selectedFollowupArchive(){return state.followupArchive==='completed'?'completed':'active';}
function followupInSelectedArchive(row){return (followupStatus(row)==='Completado')===(selectedFollowupArchive()==='completed');}
function followupGroupRows(){return (state.followups||[]).filter(row=>followupGroup(row)===selectedFollowupGroup() && followupInSelectedArchive(row));}
function followupFilterKey(module){return module==='followups'?'followups_'+selectedFollowupGroup()+'_'+selectedFollowupArchive():module;}
function renderFollowupGroups(){
  const box=$('followupGroups'); if(!box)return;
  const selected=selectedFollowupGroup();
  const archive=selectedFollowupArchive();
  const completedCount=(state.followups||[]).filter(row=>followupGroup(row)===selected && followupStatus(row)==='Completado').length;
  const groups=[['maintenance',isGrooming()?'Citas de Grooming':'Mantenimientos'],['quotes','Cotizaciones'],['other','Otros seguimientos']];
  box.innerHTML=groups.map(([key,label])=>`<button type="button" role="tab" aria-selected="${selected===key}" class="${selected===key?'primary':''}" data-followup-group="${key}">${label} (${(state.followups||[]).filter(row=>followupGroup(row)===key && followupInSelectedArchive(row)).length})</button>`).join('');
  box.insertAdjacentHTML('beforeend',`<label style="margin-left:auto">Ver <select id="followupArchive" aria-label="Menú de seguimientos"><option value="active" ${archive==='active'?'selected':''}>Seguimientos activos</option><option value="completed" ${archive==='completed'?'selected':''}>Completados (${completedCount})</option></select></label>`);
  $('followupArchive').onchange=()=>{
    clearTimeout(v66SearchTimers.followups);
    state.followupArchive=$('followupArchive').value;
    v66RenderFollowups();
    v66BindDynamicActions();
  };
  box.querySelectorAll('[data-followup-group]').forEach(button=>button.onclick=()=>{
    clearTimeout(v66SearchTimers.followups);
    state.followupGroup=button.dataset.followupGroup;
    renderFollowupForm();
    v66RenderFollowups();
    v66BindDynamicActions();
  });
}

function renderFollowupForm(){
  if(!$('followupForm')) return;
  const selectedClient=$('fClient')?.value||'';
  const group=selectedFollowupGroup();
  const types=isGrooming()?(group==='quotes'?['Cotización']:group==='maintenance'?['Grooming']:['Cobro','Otro']):group==='maintenance'?['Mantenimiento']:group==='quotes'?['Cotización']:['Instalación','Servicio','Garantía','Cobro','Otro'];
  const title=isGrooming()?(group==='quotes'?'Seguimiento de cotización':group==='maintenance'?'Próxima cita de grooming':'Seguimiento'):group==='maintenance'?'Mantenimiento preventivo 6 meses':group==='quotes'?'Seguimiento de cotización':'Seguimiento';
  const clientsAlphabetical=[...(state.clients||[])]
    .filter(c=>c&&c.id)
    .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'es',{sensitivity:'base',numeric:true}));
  $('followupForm').innerHTML=select('Cliente','fClient',clientsAlphabetical.map(c=>({value:c.id,label:c.name||'Cliente sin nombre'})),selectedClient)+select(isGrooming()?'Mascota':'Activo relacionado','fAsset',[{value:'',label:isGrooming()?'Selecciona mascota':'Sin activo'}].concat(state.assets.filter(a=>!isGrooming()||a.category==='Mascota').map(a=>({value:a.id,label:assetLabel(a)}))),'')+select('Tipo','fType',types.map(x=>({value:x,label:x})),types[0])+input('Título / asunto','fTitle','text',title,'wide')+input('Fecha seguimiento','fDueDate','date',isGrooming()?plusDays(30):group==='maintenance'?v50PlusMonths(today(),6):plusDays(2))+input('Intervalo meses','fInterval','number',isGrooming()?'0':group==='maintenance'?'6':'0')+select('Estado','fStatus',['Programado','Próximo','Completado','Cancelado'].map(x=>({value:x,label:x})),'Programado')+select('Prioridad','fPriority',['Normal','Alta','Urgente'].map(x=>({value:x,label:x})),'Normal')+select('Canal','fChannel',['WhatsApp','Llamada','Email','Visita'].map(x=>({value:x,label:x})),'WhatsApp')+input('Notas','fNote','text','','wide')+'<button class="primary" type="submit">Guardar seguimiento</button>';
}
function renderFollowupsTable(){
  const box=$('followupsTable'); if(!box) return;
  const rows=[...(state.followups||[])].sort((a,b)=>String(a.dueDate||'').localeCompare(String(b.dueDate||''))).map(f=>{
    const c=clientBy(f.clientId||''); const st=followupStatus(f); const phone=c.whatsapp||c.phone||'';
    return `<tr><td><b>${esc(f.dueDate||'')}</b><br><span class="tag">${esc(f.priority||'Normal')}</span></td><td>${esc(f.clientName||c.name||'')}<br><span class="muted">${esc(phone)}</span></td><td>${esc(f.assetName||'')}</td><td><b>${esc(f.title||f.type||'Seguimiento')}</b><br><span class="muted">${esc(f.type||'')}</span></td><td>${statusChip(st)}</td><td>${esc(f.note||'')}</td><td><div class="actions">${phone?`<button data-whatsapp-followup="${f.id}" type="button">WhatsApp</button>`:''}${st!=='Completado'?`<button data-complete-followup="${f.id}" type="button">Completar</button>`:''}${action('followups',f.id)}</div></td></tr>`;
  });
  box.innerHTML=table(['Fecha','Cliente',isGrooming()?'Mascota':'Activo','Seguimiento','Estado','Notas','Acción'],rows);
  document.querySelectorAll('[data-whatsapp-followup]').forEach(b=>b.onclick=()=>{const f=state.followups.find(x=>x.id===b.dataset.whatsappFollowup); if(f) sendFollowupWhatsapp(f.id);});
  document.querySelectorAll('[data-complete-followup]').forEach(b=>b.onclick=()=>completeFollowup(b.dataset.completeFollowup));
}
function bindFollowupForm(){
  if(!$('followupForm') || $('followupForm').dataset.bound==='1') return;
  $('followupForm').dataset.bound='1';
  $('followupForm').onsubmit=async e=>{e.preventDefault();const c=clientBy($('fClient')?.value||''),a=assetBy($('fAsset')?.value||'');if(!validateGroomingPet(c.id,a))return;const saved=await add('followups',{clientId:c.id||'',clientName:c.name||'',assetId:a.id||'',assetName:a.id?assetName(a):'',type:$('fType').value,title:$('fTitle').value,dueDate:$('fDueDate').value,intervalMonths:Number($('fInterval').value||0),status:$('fStatus').value,priority:$('fPriority').value,channel:$('fChannel').value,note:$('fNote').value,sourceType:'manual',sourceId:''});if(!saved)return false;e.target.reset();return true;};
}
function reportRange(){return {from:$('reportFrom')?.value||'',to:$('reportTo')?.value||''};}
function reportDateOf(row,type){
  if(type==='followups') return row.dueDate||row.date||'';
  if(type==='receivable') return row.dueDate||row.date||'';
  if(type==='quotes') return row.date||row.validUntil||'';
  if(type==='assetsClient'||type==='assetsStatus'||type==='suppliers'||type==='ops') return row.date||row.createdAt?.seconds||'';
  return row.date||row.dueDate||row.createdAt?.seconds||'';
}
function inReportRange(row,type){
  const {from,to}=reportRange(); if(!from && !to) return true;
  const value=reportDateOf(row,type);
  const d=cashDate(typeof value==='number'?{seconds:value}:value);
  if(!d)return false;
  if(from && d<from) return false; if(to && d>to) return false; return true;
}
let reportInvoiceSources=null;
function withFilteredState(type,fn){
  const old={services:state.services,quotes:state.quotes,followups:state.followups,invoices:state.invoices,payments:state.payments,payroll:state.payroll,payrollRetentions:state.payrollRetentions,purchases:state.purchases,supplierPayments:state.supplierPayments,cashflow:state.cashflow,assets:state.assets};
  const previousInvoiceSources=reportInvoiceSources;
  const previousPaymentSources=reportPaymentSources;
  reportInvoiceSources=old.invoices;
  reportPaymentSources=old.payments;
  try{
    state.services=old.services.filter(x=>inReportRange(x,'services'));
    state.quotes=old.quotes.filter(x=>inReportRange(x,'quotes'));
    state.followups=old.followups.filter(x=>inReportRange(x,'followups'));
    state.invoices=old.invoices.filter(x=>inReportRange(x,type==='receivable'?'receivable':'invoices'));
    state.payments=old.payments.filter(x=>inReportRange(x,'payments'));
    state.payroll=old.payroll.filter(x=>inReportRange(x,'payroll'));
    state.payrollRetentions=old.payrollRetentions.filter(x=>inReportRange(x,'retentions'));
    state.purchases=old.purchases.filter(x=>inReportRange(x,'purchases'));
    state.supplierPayments=old.supplierPayments.filter(x=>inReportRange(x,'supplierPayments'));
    state.cashflow=old.cashflow.filter(x=>inReportRange(x,'cashflow'));
    return fn();
  }finally{reportInvoiceSources=previousInvoiceSources;reportPaymentSources=previousPaymentSources;Object.assign(state,old);}
}
function selectedReportPeriodHtml(){const {from,to}=reportRange();return (from||to)?`<p><b>Periodo:</b> ${esc(from||'Inicio')} al ${esc(to||'Hoy')}</p>`:'';}
function previewFollowupsReport(){
  let html=docHeader('REPORTE DE SEGUIMIENTO').replace('</h2>','</h2>'+selectedReportPeriodHtml());
  const rows=(state.followups||[]).sort((a,b)=>String(a.dueDate||'').localeCompare(String(b.dueDate||''))).map(f=>`<tr><td>${esc(f.dueDate||'')}</td><td>${esc(f.clientName||'')}</td><td>${esc(f.type||'')}</td><td>${esc(f.title||'')}</td><td>${esc(followupStatus(f))}</td><td>${esc(f.note||'')}</td></tr>`).join('');
  html+=`<table class="doc-table"><tr><th>Fecha</th><th>Cliente</th><th>Tipo</th><th>Seguimiento</th><th>Estado</th><th>Notas</th></tr>${rows}</table>`+docFooter();
  state.previewHtml=html; $('reportPreview').innerHTML=html;
}
const __v50Forms=forms;
forms=function(){__v50Forms();renderFollowupForm();};
const __v50Tables=tables;
tables=function(){__v50Tables();renderFollowupsTable();};
const __v50BindForms=bindForms;
bindForms=function(){__v50BindForms();bindFollowupForm();};
const __v50Kpis=kpis;
kpis=function(){__v50Kpis();const fu=followupSummary();const k=$('kpis');if(k && state.activeView==='dashboard'){k.insertAdjacentHTML('beforeend',`<div class="kpi" onclick="show('followups')"><span>Seguimientos</span><b>${fu.open}</b><small>${fu.dueSoon} próximos · ${fu.overdue} vencidos</small></div>`);}};
const __v50Preview=preview;
preview=function(type){
  if(type==='followups') return withFilteredState(type,previewFollowupsReport);
  return withFilteredState(type,()=>__v50Preview(type));
};
const __v50ReportRows=reportRows;
reportRows=function(type){
  if(type==='followups') return withFilteredState(type,()=>{const rows=[['Fecha','Cliente','Activo','Tipo','Seguimiento','Estado','Prioridad','Canal','Notas']];state.followups.forEach(f=>rows.push([f.dueDate||'',f.clientName||'',f.assetName||'',f.type||'',f.title||'',followupStatus(f),f.priority||'',f.channel||'',f.note||'']));return rows;});
  return withFilteredState(type,()=>__v50ReportRows(type));
};


const __v50Add=add;
add=async function(c,data){
  const ref=await __v50Add(c,data);
  try{
    if(ref?.id && c==='quotes') await ensureQuoteFollowup({...data,id:ref.id});
    if(ref?.id && c==='services' && (data.status==='Completado' || String(data.serviceType||data.title||'').toLowerCase().includes('instal'))) await createMaintenanceFollowupFromService({...data,id:ref.id});
  }catch(e){console.warn('Seguimiento automático no creado:',e);}
  return ref;
};

function authUI(){$('authIndustry').innerHTML=Object.entries(INDUSTRIES).map(([id,x])=>`<option value="${id}">${T(x.name)}</option>`).join('');$('showLogin').onclick=()=>{mode='login';document.querySelectorAll('.register-only').forEach(x=>x.classList.add('hidden'));$('authSubmit').textContent=T('Entrar');$('showLogin').classList.add('active');$('showRegister').classList.remove('active');};$('showRegister').onclick=()=>{mode='register';document.querySelectorAll('.register-only').forEach(x=>x.classList.remove('hidden'));$('authSubmit').textContent=T('Crear cuenta');$('showRegister').classList.add('active');$('showLogin').classList.remove('active');};$('authForm').onsubmit=async e=>{e.preventDefault();$('authMsg').textContent=T('Procesando...');try{if(mode==='register'){const cred=await createUserWithEmailAndPassword(auth,$('authEmail').value,$('authPassword').value);await setDoc(doc(db,'users',cred.user.uid),{...defaultProfile(),businessName:$('authBusiness').value||'Mi Negocio',industry:$('authIndustry').value,email:$('authEmail').value});}else await signInWithEmailAndPassword(auth,$('authEmail').value,$('authPassword').value);$('authMsg').textContent='';}catch(err){$('authMsg').textContent=err.message;}};}
const portalLoadedCollections=new Set();
const portalRequiredCollections=['clients','services','quotes','followups','invoices','payments','assets','contracts'];
const portalPublisher=createPortalSyncScheduler({getState:()=>state,getOwner:()=>uid(),isReady:()=>portalRequiredCollections.every(c=>portalLoadedCollections.has(c)),syncClient:id=>syncClientPortal(id,{openAfter:false,copyLink:false,notify:false}),onError:(e,id)=>console.warn('Portal pendiente de sincronizar:',id,e.code||e.message)});
function scheduleEnabledPortalSync(){portalPublisher.markAll();}
async function load(){portalPublisher.reset();portalLoadedCollections.clear();const loadingOwner=uid();unsub.forEach(x=>x());unsub=[];const snap=await getDoc(profRef());if(uid()!==loadingOwner)return;if(!snap.exists())await setDoc(profRef(),defaultProfile());unsub.push(onSnapshot(profRef(),s=>{if(uid()!==loadingOwner)return;state.profile=s.data()||defaultProfile();scheduleEnabledPortalSync();render();employeeCommand.schedule();}));COLS.forEach(c=>unsub.push(onSnapshot(colPath(c),s=>{if(uid()!==loadingOwner)return;const rows=s.docs.map(d=>({id:d.id,...d.data()}));state[c]=HISTORY_MODULES.has(c)?sortedHistory(rows):rows;portalLoadedCollections.add(c);if(portalRequiredCollections.includes(c))portalPublisher.observe(c,state[c]);portalPublisher.flush();$('syncStatus').textContent=T('Sincronizado');render();if(['team','services','clients','assets'].includes(c))employeeCommand.schedule();},e=>{$('syncStatus').textContent=T('Firebase bloqueado');console.error(e);})));}
let previousAccountId='';
authUI();bindForms();onAuthStateChanged(auth,u=>{if((u?.uid||'')!==previousAccountId){$('stripePanelParking').append($('mStripePanel'));desktopStripe.reset();employeeCommand.reset();stopPurchaseInventory?.();stopPurchaseInventory=null;currentInventoryRows=[];inventoryCatalog.clear();inventoryReceipts=null;inventoryHistoryError='';$('inventoryMovementList').replaceChildren();$('inventoryReceiptList').textContent='';$('inventoryReceiptStatus').textContent='';$('inventoryReceiptForm').reset();$('inventoryReceiptDialog').close();if(activeGuidedForm)closeGuidedForm();for(const id of ['paymentForm','supplierPaymentForm']){const form=$(id);form.replaceChildren();form.dataset.step='0';form.closest('dialog').close();}COLS.forEach(c=>state[c]=[]);state.profile=null;previousAccountId=u?.uid||'';}if(u){$('authScreen').classList.add('hidden');$('appShell').classList.remove('hidden');load();}else{portalPublisher.reset();portalLoadedCollections.clear();employeeCommand.reset();unsub.forEach(stop=>stop());unsub=[];$('authScreen').classList.remove('hidden');$('appShell').classList.add('hidden');}});

/* V66 — Search Center por módulo
   Añade buscadores propios sin eliminar funciones existentes. */
state.moduleFilters = state.moduleFilters || {};
function v66Filter(module){
  module=followupFilterKey(module);
  state.moduleFilters = state.moduleFilters || {};
  state.moduleFilters[module] = state.moduleFilters[module] || {q:'',from:'',to:'',status:'all'};
  return state.moduleFilters[module];
}
function v66DateValue(row,module){
  const value = module==='followups' ? (row.dueDate||row.date) :
    module==='quotes' ? (row.date||row.validUntil) :
    module==='billing' ? (row.date||row.dueDate) :
    module==='purchases' ? (row.date||row.dueDate) :
    module==='team' ? (row.startDate||row.date) :
    (row.date||row.dueDate||row.createdAt?.seconds||'');
  if(typeof value === 'number') return new Date(value*1000).toISOString().slice(0,10);
  return String(value||'').slice(0,10);
}
function v66Status(row,module){
  try{
    if(module==='billing') return invoiceStatus(row);
    if(module==='quotes') return quoteStatus(row);
    if(module==='followups') return followupStatus(row);
    if(module==='purchases') return purchaseStatus(row);
    if(module==='assets') return assetStatus(row);
  }catch(e){}
  return String(row.status||row.type||'').trim();
}
function v66NormalizeSearch(value){
  return String(value ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-zA-Z0-9@.]+/g,' ')
    .toLowerCase().trim();
}
function v66SearchText(row,module){
  const safe = v => String(v ?? '');
  const base = [
    row.number,row.reference,row.invoiceNumber,row.quoteNumber,row.clientName,row.name,row.title,row.concept,row.serviceTitle,
    row.serviceType,row.assetName,row.teamName,row.supplierName,row.phone,row.whatsapp,row.altPhone,row.email,row.altEmail,row.city,row.address,row.status,
    row.note,row.notes,row.terms,row.method,row.amount,row.category,row.location,row.role,row.personalId,row.driverLicense,row.serial,row.vin,row.plate,row.expirationDate,row.warranty
  ];
  if(Array.isArray(row.tags)) base.push(row.tags.join(' '));
  if(Array.isArray(row.fields)) base.push(row.fields.map(f=>typeof f==='object'?Object.values(f).join(' '):f).join(' '));
  if(Array.isArray(row.items)) base.push(row.items.map(i=>[i.description,i.desc,i.name,i.qty,i.price,i.total].join(' ')).join(' '));
  if(row.route) base.push([row.route.origin,row.route.destination,row.route.miles].join(' '));
  if(module==='billing') base.push(clientBy(row.clientId).name,row.invoiceType);
  base.push(v66Status(row,module));
  const raw=base.map(safe).join(' ');
  return v66NormalizeSearch(raw)+' '+raw.replace(/\D/g,'');
}

// Histories use the transaction date, with deterministic ties and undated rows last.
const HISTORY_MODULES = new Set(['billing','invoices','payments','quotes','services','purchases','supplierPayments','payroll','payrollRetentions','cashflow']);
function historyTimestamp(value){
  if(value == null || value === '') return null;
  if(typeof value === 'object'){
    if(typeof value.toMillis === 'function') return value.toMillis();
    if(Number.isFinite(value.seconds)) return value.seconds*1000 + Number(value.nanoseconds||0)/1e6;
    if(value instanceof Date) return Number.isFinite(value.getTime())?value.getTime():null;
    return null;
  }
  if(typeof value === 'number') return Number.isFinite(value)?value:null;
  const text=String(value).trim();
  // Legacy US dates must compare chronologically, never alphabetically.
  const us=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso=us ? `${us[3]}-${us[1].padStart(2,'0')}-${us[2].padStart(2,'0')}` : text;
  const result=Date.parse(iso);
  return Number.isFinite(result)?result:null;
}
function historyNewestFirst(a,b){
  const ad=historyTimestamp(a.date), bd=historyTimestamp(b.date);
  if(ad!==bd) return ad===null?1:bd===null?-1:bd-ad;
  const created=(historyTimestamp(b.createdAt)||0)-(historyTimestamp(a.createdAt)||0);
  return created || String(b.number||b.invoiceNumber||'').localeCompare(String(a.number||a.invoiceNumber||''),'es',{numeric:true})
    || String(a.id||'').localeCompare(String(b.id||''));
}
function sortedHistory(rows){return [...(rows||[])].sort(historyNewestFirst);}

function invoiceMatchesSearch(inv,query,tokens){
  if(!tokens.length) return true;
  const digits=query.replace(/\D/g,'');
  if(digits && /^[\d\s-]+$/.test(query) && String(inv.number||'').replace(/\D/g,'').includes(digits)) return true;
  const hay=v66SearchText(inv,'billing');
  return tokens.every(token=>hay.includes(token));
}
function v66ApplyModuleFilter(rows,module){
  const f=v66Filter(module);
  const q=v66NormalizeSearch(f.q||'');
  const digits=String(f.q||'').replace(/\D/g,'');
  const tokens=q.split(/\s+/).filter(Boolean);
  return (HISTORY_MODULES.has(module)?sortedHistory(rows):[...(rows||[])]).filter(row=>{
    if(module==='billing'){
      if(!invoiceMatchesSearch(row,f.q,tokens)) return false;
    }else{
      const hay=v66SearchText(row,module);
      if(tokens.length && !tokens.every(token=>hay.includes(token))) return false;
      if(digits.length>=3 && !hay.includes(digits)) return false;
    }
    const d=v66DateValue(row,module);
    if(f.from && (!d || d<f.from)) return false;
    if(f.to && (!d || d>f.to)) return false;
    if(f.status && f.status!=='all'){
      const st=v66Status(row,module).toLowerCase();
      if(st!==String(f.status).toLowerCase()) return false;
    }
    return true;
  });
}
function v66UniqueStatuses(rows,module){
  return [...new Set((rows||[]).map(r=>v66Status(r,module)).filter(Boolean))].sort();
}
function v66Toolbar(module,label,placeholder,rows,{dates=true,status=true}={}){
  const f=v66Filter(module);
  const statuses=v66UniqueStatuses(rows,module);
  return `<div class="module-search-bar" data-module-search="${esc(module)}">
    <div class="module-search-title"><b>${esc(label)}</b><small>${rows.length} registros</small></div>
    <input id="${module}Search" type="search" value="${esc(f.q)}" placeholder="${esc(placeholder)}">
    ${dates?`<input id="${module}From" type="date" value="${esc(f.from)}"><input id="${module}To" type="date" value="${esc(f.to)}">`:''}
    ${status&&statuses.length?`<select id="${module}Status"><option value="all">Todos los estados</option>${statuses.map(s=>`<option value="${esc(s)}" ${String(f.status)===String(s)?'selected':''}>${esc(s)}</option>`).join('')}</select>`:''}
    <button type="button" data-clear-module-filter="${esc(module)}">Limpiar</button>
  </div>`;
}
const v66SearchTimers={};
function v68RefreshSearch(module, sourceInput){
  const value=sourceInput?.value ?? v66Filter(module).q ?? '';
  const start=sourceInput?.selectionStart ?? value.length;
  const end=sourceInput?.selectionEnd ?? start;
  v66Filter(module).q=value;
  tables();
  requestAnimationFrame(()=>{
    const replacement=$(module+'Search');
    if(!replacement) return;
    replacement.focus({preventScroll:true});
    try{ replacement.setSelectionRange(start,end); }catch(e){}
  });
}
function v66BindToolbar(module){
  const search=$(module+'Search');
  if(search){
    search.oninput=()=>{
      v66Filter(module).q=search.value;
      clearTimeout(v66SearchTimers[module]);
      v66SearchTimers[module]=setTimeout(()=>v68RefreshSearch(module,search),750);
    };
    search.onkeydown=e=>{
      if(e.key==='Enter'){
        e.preventDefault();
        clearTimeout(v66SearchTimers[module]);
        v68RefreshSearch(module,search);
      }
    };
    search.onsearch=()=>{
      clearTimeout(v66SearchTimers[module]);
      v68RefreshSearch(module,search);
    };
  }
  const bindImmediate=(id,key)=>{const el=$(id);if(!el)return;el.onchange=()=>{v66Filter(module)[key]=el.value;tables();};};
  bindImmediate(module+'From','from'); bindImmediate(module+'To','to'); bindImmediate(module+'Status','status');
  document.querySelectorAll(`[data-clear-module-filter="${module}"]`).forEach(b=>b.onclick=()=>{state.moduleFilters[followupFilterKey(module)]={q:'',from:'',to:'',status:'all'};tables();});
}
const rewardsToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function rewardsDesktopLink(c,s){const digits=String(c.phone||c.whatsapp||'').replace(/\D/g,'');const phone=digits.length===10?'1'+digits:digits;if(!/^1\d{10}$/.test(phone))return '';return 'https://wa.me/'+phone+'?text='+encodeURIComponent(maintenanceReminder(c.name,profile().confirmafyCalendarUrl,s.review));}
function v66RenderClients(){
  const box=$('clientsTable'); if(!box) return;
  const rows=v66ApplyModuleFilter(state.clients,'clients').filter(c=>state.clientRecoveryFilter!=='recover'||clientRecoveryInfo(c,state.services).eligible).slice().sort((a,b)=>String(a.name||'').trim().localeCompare(String(b.name||'').trim(),'es',{sensitivity:'base'}));
  box.innerHTML=v66Toolbar('clients','Buscar clientes','Nombre, teléfono, email, dirección, ciudad o etiqueta...',state.clients,{dates:false,status:false})+
    table(['Cliente','Contacto','Etiquetas','Historial','Acción'],rows.map(c=>{const cs=clientSummary(c);return `<tr><td><b>${esc(c.name)}</b><br><span class="muted">${esc(c.email)} · ${esc(c.city)}</span><br>${clientTagHtml(c)}</td><td>${esc(c.phone)}<br><span class="muted">${esc(c.altName||'')} ${c.altPhone?'· '+esc(c.altPhone):''}</span></td><td>${clientTagHtml(c)||'<span class="muted">Sin etiquetas</span>'}</td><td><b>${cs.assets}</b> activos · <b>${cs.services}</b> servicios<br><span class="muted">Balance ${money(cs.balance)}</span><br><span class="muted">${esc(clientRecoveryInfo(c,state.services).reason)}${c.lastRecoveryPreparedAt?' · Recordatorio preparado: '+esc(String(c.lastRecoveryPreparedAt).slice(0,10)):''}</span></td><td><div class="actions"><button data-client-summary="${c.id}" type="button">Ver historial</button><button data-client-recovery="${c.id}" type="button">Recordar servicio</button><button data-client-portal="${c.id}" type="button">Compartir portal</button>${action('clients',c.id)}</div></td></tr>`;}));
  box.insertAdjacentHTML('afterbegin',rewardsDashboard(state.clients,state.invoices,state.payments,rewardsToday(),esc,rewardsDesktopLink));
  box.querySelector('.search-toolbar, .module-toolbar')?.classList.add('client-outreach-toolbar');
  box.insertAdjacentHTML('afterbegin',`<div class="client-recovery-filter"><label>Mostrar <select id="clientRecoveryFilter"><option value="all" ${state.clientRecoveryFilter!=='recover'?'selected':''}>Todos los clientes</option><option value="recover" ${state.clientRecoveryFilter==='recover'?'selected':''}>Por recuperar</option></select></label><span class="muted">Inactivos, 6+ meses sin servicio o sin servicios completados · ${rows.length} clientes</span></div>`);
  $('clientRecoveryFilter').onchange=e=>{state.clientRecoveryFilter=e.target.value;tables();};
  v66BindToolbar('clients');
}
function v66RenderServices(){
  const box=$('servicesTable'); if(!box)return;
  const rows=v66ApplyModuleFilter(state.services,'services');
  const completed=state.services.filter(s=>s.status==='Completado'&&!serviceInvoice(s)).length;
  box.innerHTML=`<div class="service-command"><b>Centro de mando · Servicios</b><p>Hoja de servicio → Orden de trabajo → Cierre → Factura</p><span>${state.services.filter(s=>!['Completado','Facturado'].includes(s.status)).length} trabajos abiertos · ${completed} listos para facturar</span><p id="employeeSyncStatus" role="status">Los reportes de empleados se sincronizan mientras Nexus esté abierto o al volver a entrar.</p></div>`+
    v66Toolbar('services','Buscar órdenes de trabajo','Cliente, servicio, activo, estado, empleado, fecha...',state.services,{dates:true,status:true})+
    table(['Orden / Fecha','Cliente','Empleado','Trabajo','Estado','Importe','Acciones'],rows.map(s=>{
      const inv=serviceInvoice(s);
      return `<tr><td><b>${esc(workOrderNumber(s))}</b><br>${esc(s.date)} ${esc(s.scheduledTime||'')}<br><span class="tag">${esc(s.priority||'Normal')}</span></td><td>${esc(s.clientName)}</td><td>${esc(s.teamName||'Sin asignar')}</td><td><b>${esc(serviceTitle(s))}</b><br>${esc(s.assetName||'')}<br><span class="muted">${esc(s.instructions||'')}</span>${s.employeeIssue?`<p class="employee-issue">⚠ ${esc(s.employeeIssue.report)}</p>`:''}</td><td>${statusChip(inv?'Facturado':s.status||'Pendiente')}</td><td>${money(serviceAmount(s))}</td><td><div class="actions"><button data-work-order="${s.id}" type="button">Hoja / Orden PDF</button>${s.teamId?`<button data-send-employee="${s.id}" type="button">WhatsApp al empleado</button>`:''}${s.completion?.photos?.length||s.employeeIssue?.photos?.length?`<button data-service-evidence="${s.id}" type="button">Ver evidencias</button>`:''}${!inv&&!['Completado','Facturado'].includes(s.status)?`${s.status==='Pendiente'?`<button data-start-service="${s.id}" type="button">Iniciar</button>`:''}<button data-close-service="${s.id}" type="button">Cerrar servicio</button>`:''}${inv?`<button data-preview-invoice="${inv.id}" type="button">${esc(inv.number)}</button>`:s.status==='Completado'?`<button class="primary" data-invoice="${s.id}" type="button">Facturar</button>`:'<span class="muted">Facturación al completar</span>'}<button data-dup-service="${s.id}" type="button">Duplicar</button>${action('services',s.id)}</div></td></tr>`;
    }));
  v66BindToolbar('services');
  bindEmployeeCommandButtons(box);
  box.querySelectorAll('[data-work-order]').forEach(b=>b.onclick=()=>openWorkOrder(b.dataset.workOrder));
  box.querySelectorAll('[data-start-service]').forEach(b=>b.onclick=()=>startServiceWork(b.dataset.startService));
  box.querySelectorAll('[data-close-service]').forEach(b=>b.onclick=()=>openServiceClosure(b.dataset.closeService));
}
function v66RenderQuotes(){
  const box=$('quotesTable'); if(!box) return;
  const rows=v66ApplyModuleFilter(state.quotes,'quotes');
  box.innerHTML=v66Toolbar('quotes','Buscar cotizaciones','Número COT, cliente, servicio, estado, fecha, monto...',state.quotes,{dates:true,status:true})+
    table(['Fecha','Número','Cliente','Cotización','Estado','Total','Acciones'],rows.map(q=>{const totals=quoteTotals(q), st=quoteStatus(q);return `<tr><td>${esc(q.date||'')}<br><span class="muted">Válida: ${esc(q.validUntil||'')}</span></td><td><b>${esc(q.number||'')}</b></td><td>${esc(q.clientName||'')}<br><span class="muted">${esc(q.assetName||'')}</span></td><td><b>${esc(q.title||q.serviceType||'Cotización')}</b><br><span class="muted">${esc(q.serviceType||'')}</span></td><td>${statusChip(st)}${q.clientDecision?`<br><small>${esc(q.clientDecision.name)} · ${esc(q.clientDecision.at?.toDate?.().toLocaleString('es-PR')||'Respuesta del cliente')}</small><button type="button" data-decision-quote="${esc(q.id)}">Ver respuesta / firma</button>`:''}</td><td><b>${money(totals.total)}</b></td><td><div class="actions"><button type="button" data-contract-quote="${esc(q.id)}">Crear contrato de servicio</button><button data-preview-quote="${q.id}" type="button">Ver</button>${st==='Aprobada'||st==='Enviada'?`<button data-quote-invoice="${q.id}" type="button">Convertir a factura</button>`:''}${action('quotes',q.id)}</div></td></tr>`;}));
  v66BindToolbar('quotes');
}
function v66RenderBilling(){
  const box=$('invoiceTable'); if(!box) return;
  const base=state.invoices.filter(inv=>{
    const st=invoiceStatus(inv), bal=invoiceBalance(inv);
    if(state.billingFilter==='receivable' && bal<=0) return false;
    if(state.billingFilter==='overdue' && st!=='Vencida') return false;
    if(state.billingFilter==='pending' && st!=='Pendiente') return false;
    if(state.billingFilter==='partial' && st!=='Parcial') return false;
    if(state.billingFilter==='paid' && st!=='Pagada') return false;
    if(state.billingFilter==='canceled' && st!=='Cancelada') return false;
    return true;
  });
  const rows=v66ApplyModuleFilter(base,'billing');
  box.innerHTML=v66Toolbar('billing','Buscar facturas','Cliente, número de factura, servicio, estado, fecha, balance...',base,{dates:true,status:true})+
    `<div class="module-filter-chips"><button type="button" onclick="clearBillingFilter()">Todas</button><button type="button" onclick="openBilling('receivable','')">Por cobrar</button><button type="button" onclick="openBilling('overdue','')">Vencidas</button><button type="button" onclick="openBilling('pending','')">Pendientes</button><button type="button" onclick="openBilling('partial','')">Parciales</button><button type="button" onclick="openBilling('paid','')">Pagadas</button></div>`+
    table(['Fecha','Número','Cliente','Servicio','Estado','Total','Pagado','Balance','Acción'],rows.map(inv=>`<tr><td>${esc(inv.date||'')}<br><span class="muted">Vence: ${esc(inv.dueDate||'')}</span></td><td><b>${esc(inv.number||'')}</b><br><small class="muted">${inv.printedAt ? 'Impresa' : 'Sin impresión registrada'}</small></td><td>${esc(invoiceClientName(inv))}</td><td>${esc(inv.serviceTitle||inv.serviceType||inv.invoiceType||'')}</td><td>${statusChip(invoiceStatus(inv))}</td><td>${money(inv.total)}</td><td>${money(invoicePaid(inv.id))}</td><td><b>${money(invoiceBalance(inv))}</b></td><td><div class="actions"><button data-preview-invoice="${inv.id}" type="button">Ver</button><button data-dup-invoice="${inv.id}" type="button">Duplicar</button>${action('invoices',inv.id)}</div></td></tr>`));
  v66BindToolbar('billing');
}

function cashWeekBounds(reference=new Date()){
  const d=new Date(reference); d.setHours(0,0,0,0);
  const day=(d.getDay()+6)%7;
  const start=new Date(d); start.setDate(d.getDate()-day);
  const end=new Date(start); end.setDate(start.getDate()+6);
  const iso=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;
  return {start:iso(start),end:iso(end),startDate:start,endDate:end};
}
function cashSigned(x){return (String(x.type||'').toLowerCase()==='gasto'?-1:1)*Number(x.amount||0);}
function cashCurrentBalance(){return cashLedgerSummary(buildCashLedger({...state,invoices:reportInvoiceSources||state.invoices}).rows,'0000-01-01','9999-12-31',cashDate(new Date())).current;}
function cashWeekData(){
  const f=v66Filter('cashflow'), b=cashWeekBounds(new Date(cashDate(new Date())+'T12:00:00'));
  const year=cashDate(new Date()).slice(0,4),yearStart=year+'-01-01',yearEnd=year+'-12-31';
  const start=(f.from||b.start)<yearStart?yearStart:(f.from||b.start),end=(f.to||b.end)>yearEnd?yearEnd:(f.to||b.end);
  const ledger=buildCashLedger({...state,invoices:reportInvoiceSources||state.invoices}), summary=cashLedgerSummary(ledger.rows,start,end,cashDate(new Date()));
  const days=[];
  const first=new Date(start+'T12:00:00Z'),last=new Date(end+'T12:00:00Z');
  // Keep custom long periods readable; the ledger below retains every movement.
  for(let d=new Date(first);d<=last&&days.length<366;d.setUTCDate(d.getUTCDate()+1)){
    const key=d.toISOString().slice(0,10), ds=cashLedgerSummary(ledger.rows,key,key,key);
    days.push({date:key,label:d.toLocaleDateString('es-PR',{timeZone:'UTC',weekday:'short',day:'numeric'}),...ds});
  }
  const sumMoney=rows=>Math.round(rows.reduce((a,x)=>a+Math.round(Number(x.amount||0)*100),0))/100;
  const collected=sumMoney(summary.period.filter(x=>x.sourceModule==='payments'));
  const receivable=state.invoices.filter(x=>invoiceStatus(x)!=='Cancelada').reduce((a,x)=>a+invoiceBalance(x),0);
  const payable=state.suppliers.reduce((a,x)=>a+Math.max(0,Number(x.openingBalance||0)+supplierPurchasesTotal(x.id)-supplierPaid(x.id)),0);
  return {...summary,start,end,days,collected,ledger,receivable,payable,retentions:retentionPendingAmount()};
}
function renderCashflowModule(){
  const box=$('cashTable'); if(!box)return;
  const w=cashWeekData();
  if(w.start>w.end){box.innerHTML=v66Toolbar('cashflow','Selecciona un período válido','Buscar...',w.ledger.rows,{dates:true,status:true})+'<p role="alert">La fecha inicial debe ser anterior o igual a la fecha final.</p>';v66BindToolbar('cashflow');return;}
  const rows=v66ApplyModuleFilter(w.ledger.rows.filter(x=>x.date&&x.date>=w.start&&x.date<=w.end),'cashflow');
  const origin={payments:'Cobros',supplierPayments:'Pagos suplidores',payroll:'Nómina',payrollRetentions:'Retenciones',cashflow:'Manual / histórico'};
  const metric=(label,value,note,tone='')=>`<article class="cf-stat ${tone}"><span>${label}</span><strong>${money(value)}</strong><small>${note}</small></article>`;
  const dayRows=w.days.map(d=>`<tr><td><b>${esc(d.label)}</b><small>${esc(d.date)}</small></td><td>${money(d.prior)}</td><td class="cf-in">${money(d.income)}</td><td>${money(d.expenses)}</td><td class="${d.net<0?'cf-out':'cf-in'}">${money(d.net)}</td><td><b>${money(d.closing)}</b></td></tr>`);
  const f=v66Filter('cashflow');
  const oldBalance=state.cashflow.filter(x=>cashDate(x.date)>=cashDate(new Date()).slice(0,4)+'-01-01'&&cashDate(x.date)<=cashDate(new Date())).reduce((a,x)=>a+Math.round(cashSigned(x)*100),0)/100;
  box.innerHTML=`<div class="cf-workspace">
    <header class="cf-heading"><div><span class="cf-eyebrow">CONTROL FINANCIERO</span><h3>Resumen de caja</h3><p>Del ${esc(w.start)} al ${esc(w.end)} · Año ${esc(cashDate(new Date()).slice(0,4))}</p></div><div class="cf-period-actions"><button type="button" data-cash-period="week">Esta semana</button><button type="button" data-cash-period="month">Este mes</button></div></header>
    <div class="cf-overview">
      <article class="cf-result"><span>Flujo neto del período</span><strong>${money(w.net)}</strong><p>Entradas menos salidas</p><div class="cf-result-foot"><span>Cobros de clientes <b>${money(w.collected)}</b></span><span>Otros ingresos <b>${money(Math.round((w.income-w.collected)*100)/100)}</b></span></div></article>
      <div class="cf-stats">${metric('Entradas del período',w.income,'Por fecha del cobro','cf-income')}${metric('Salidas del período',w.expenses,'Pagos y gastos registrados','cf-expense')}${metric('Saldo inicial',w.prior,'Acumulado del año en curso')}${metric('Saldo al cierre',w.closing,'Inicial + entradas − salidas','cf-closing')}</div>
    </div>
    <section class="cf-pending"><div><h4>Cuentas pendientes</h4><p>Balances actuales, fuera del flujo del período</p></div><article><span>Por cobrar</span><b>${money(w.receivable)}</b></article><article><span>Por pagar a suplidores</span><b>${money(w.payable)}</b></article><article><span>Retenciones</span><b>${money(w.retentions)}</b></article></section>
    <section class="cf-panel"><div class="cf-panel-heading"><div><h4>Movimientos del período</h4><p>Cada ingreso y gasto con su origen</p></div><span class="cf-count">${rows.length} movimientos</span></div>
      <div class="cf-filters" data-module-search="cashflow"><label class="cf-search">Buscar movimiento<input id="cashflowSearch" type="search" value="${esc(f.q||'')}" placeholder="Concepto, factura o método"></label><label>Desde<input id="cashflowFrom" type="date" min="${cashDate(new Date()).slice(0,4)}-01-01" max="${cashDate(new Date()).slice(0,4)}-12-31" value="${esc(w.start)}"></label><label>Hasta<input id="cashflowTo" type="date" min="${cashDate(new Date()).slice(0,4)}-01-01" max="${cashDate(new Date()).slice(0,4)}-12-31" value="${esc(w.end)}"></label><label>Tipo<select id="cashflowStatus"><option value="all">Todos</option><option value="Ingreso" ${f.status==='Ingreso'?'selected':''}>Entradas</option><option value="Gasto" ${f.status==='Gasto'?'selected':''}>Salidas</option></select></label><button type="button" data-clear-module-filter="cashflow">Restablecer</button></div>
      ${table(['Fecha','Origen','Concepto / método','Entrada','Salida','Saldo acumulado','Acción'],rows.map(x=>`<tr><td>${esc(x.date)}</td><td><span class="cf-origin">${esc(origin[x.origin]||x.origin)}</span></td><td><b>${esc(x.concept)}</b><small>${esc(x.method||'')}</small></td><td class="cf-in">${x.type!=='Gasto'?money(x.amount):'—'}</td><td>${x.type==='Gasto'?money(x.amount):'—'}</td><td><b>${money(x.running)}</b></td><td>${x.derived?`<button type="button" data-cash-origin="${esc(x.sourceModule)}">Ver origen</button>`:action('cashflow',x.id)}</td></tr>`))}
      <footer class="cf-table-note">Los filtros de búsqueda y tipo aplican al detalle. El resumen conserva los totales del período.</footer>
    </section>
    <details class="cf-panel cf-daily"><summary>Cuadre diario <span>${w.days.length} días</span></summary>${table(['Día','Saldo inicial','Entradas','Salidas','Neto','Saldo al cierre'],dayRows)}${w.days.length===366?'<p>Vista limitada a 366 días. El resumen incluye todo el período.</p>':''}</details>
    <details class="cf-panel cf-audit"><summary>Conciliación del historial <span>${w.ledger.issues.length?`${w.ledger.issues.length} por revisar`:'Sin incidencias detectadas'}</span></summary><div class="cf-audit-body"><p>El saldo es contable según los registros de la aplicación; requiere conciliación con las cuentas bancarias.</p><div class="cf-audit-totals">${metric('Registro anterior de caja',oldBalance,'Saldo hasta hoy')}${metric('Saldo por registros de origen',w.current,'Cobros, pagos y movimientos manuales')}${metric('Diferencia de conciliación',Math.round((w.current-oldBalance)*100)/100,'Revisar movimientos históricos')}</div>${w.ledger.issues.length?table(['Fecha','Concepto','Monto','Revisión'],w.ledger.issues.map(x=>`<tr><td>${esc(x.date||'Sin fecha')}</td><td>${esc(x.concept)}</td><td>${money(x.amount)}</td><td>${esc(x.reason)}</td></tr>`)):'<p>No se detectaron movimientos sin coincidencia.</p>'}<p>Los cobros de facturas anuladas o sin vínculo se conservan aquí para revisión y se excluyen de los totales.</p></div></details>
  </div>`;
  v66BindToolbar('cashflow');
  box.querySelectorAll('[data-cash-period]').forEach(button=>button.onclick=()=>{const f=v66Filter('cashflow'),now=cashDate(new Date()),week=cashWeekBounds(new Date(now+'T12:00:00'));f.from=button.dataset.cashPeriod==='month'?now.slice(0,7)+'-01':week.start;f.to=button.dataset.cashPeriod==='month'?now:week.end;tables();});
  box.querySelectorAll('[data-cash-origin]').forEach(b=>b.onclick=()=>show(b.dataset.cashOrigin==='payrollRetentions'?'payroll':b.dataset.cashOrigin));
}
function v66RenderSimpleTables(){
  const render=(boxId,module,label,placeholder,head,rowFn,rows,opts)=>{const box=$(boxId); if(!box)return; const filtered=v66ApplyModuleFilter(rows,module); box.innerHTML=v66Toolbar(module,label,placeholder,rows,opts)+table(head,filtered.map(rowFn)); v66BindToolbar(module);};
  if(isGrooming()){
    render('assetsTable','assets','Buscar mascotas','Nombre, dueño, raza o notas...', ['Mascota','Dueño','Raza / Tamaño','Precauciones','Próxima visita','Historial','Acción'], a=>`<tr><td><b>${esc(a.name)}</b></td><td>${esc(clientBy(a.clientId).name||a.clientName)}</td><td>${esc(a.breed||'—')} · ${esc(a.size||'—')}</td><td>${esc(a.healthNotes||'—')}<br>${esc(a.temperament||'')}</td><td>${esc(a.nextMaintenanceDate||'—')}</td><td>${state.services.filter(x=>x.assetId===a.id).map(x=>esc(x.date)+' · '+esc(serviceTitle(x))).join('<br>')||'Sin servicios'}</td><td>${action('assets',a.id)}</td></tr>`,state.assets.filter(a=>a.category==='Mascota'),{dates:false,status:false});
  }else render('assetsTable','assets','Buscar activos','Cliente, nombre, marca, modelo, serial, ubicación, estado o fecha...', ['Cliente','Activo / Identificación','Ubicación','Fechas importantes','Estado','Valor','Acción'], a=>{const due=a.nextMaintenanceDate||a.warrantyExpirationDate||a.expirationDate||'';const overdue=due&&due<today();const soon=due&&!overdue&&due<=plusDays(30);return `<tr><td>${esc(a.clientName||'Sin cliente')}</td><td><b>${esc(assetName(a))}</b><br><span class="muted">${esc([a.brand,a.model].filter(Boolean).join(' · ')||'Sin marca/modelo')}</span><br><span class="muted">${a.serial?'Serial: '+esc(a.serial):'Sin serial'}</span></td><td>${esc(assetLocation(a)||'—')}</td><td><small>Compra: ${esc(a.purchaseDate||'—')}</small><br><small>Garantía: ${esc(a.warrantyExpirationDate||'—')}</small><br><small class="${overdue?'date-overdue':soon?'date-soon':''}">Próx. mantenimiento: ${esc(a.nextMaintenanceDate||'—')}</small></td><td>${statusChip(assetStatus(a))}</td><td>${money(a.value)}</td><td>${action('assets',a.id)}</td></tr>`;}, state.assets,{dates:true,status:true});
  render('teamTable','team','Buscar equipo','Nombre, teléfono, email, rol, licencia, últimos 4...', ['Nombre','Contacto','Rol','Estado','Asignado','Acción'], t=>`<tr><td><b>${esc(t.name)}</b><br><span class="muted">${esc(t.personalId||'')} ${maskSSN(t.ssn)?'· '+esc(maskSSN(t.ssn)):''}</span></td><td>${esc(t.phone)}<br>${esc(t.email)}</td><td>${esc(t.role)}</td><td>${esc(t.status||'Activo')}</td><td>${esc(t.assignedVehicleName||'')}</td><td><div class="actions"><button data-employee-access="${t.id}" type="button">Perfil / Portal / PIN</button>${action('team',t.id)}</div></td></tr>`, state.team,{dates:true,status:true});
  render('suppliersTable','suppliers','Buscar suplidores','Nombre, contacto, teléfono, categoría...', ['Suplidor','Contacto','Categoría','Crédito','Balance','Acción'], s=>`<tr><td><b>${esc(s.name)}</b><br><span class="muted">${esc(s.email||'')}</span></td><td>${esc(s.phone)}<br>${esc(s.contact||'')}</td><td>${esc(s.category||'')}</td><td>${money(s.creditLimit)}</td><td><b>${money(supplierBalance(s.id))}</b></td><td>${action('suppliers',s.id)}</td></tr>`, state.suppliers,{dates:false,status:false});
  render('purchasesTable','purchases','Buscar compras / CxP','Suplidor, referencia, concepto, estado, fecha...', ['Fecha','Suplidor','Concepto','Vence','Total','Pagado','Balance','Estado','Acción'], p=>`<tr><td>${esc(p.date)}</td><td>${esc(p.supplierName)}</td><td><b>${esc(p.number||p.reference||'')}</b><br><span class="muted">${esc(p.concept)}</span></td><td>${esc(p.dueDate||'—')}</td><td>${money(p.total)}</td><td>${money(purchasePaid(p.id))}</td><td><b>${money(purchaseBalance(p))}</b></td><td>${statusChip(purchaseStatus(p))}</td><td><button type="button" data-purchase-print="${esc(p.id)}">Imprimir orden</button>${action('purchases',p.id)}</td></tr>`, state.purchases,{dates:true,status:true});
  const includesPayment=invoicePaymentFilter(state.invoices);
  render('paymentsTable','payments','Buscar cobros','Factura, método, nota, fecha, monto...', ['Fecha','Factura','Método','Monto','Balance factura','Nota','Acción'], p=>{const inv=state.invoices.find(x=>x.id===p.invoiceId)||{};return `<tr><td>${esc(p.date)}</td><td>${esc(p.invoiceNumber)}</td><td>${esc(p.method)}${p.reference?`<br><small>${esc(p.reference)}</small>`:''}</td><td>${money(p.amount)}</td><td>${inv.id?money(invoiceBalance(inv)):'—'}</td><td>${esc(p.note)}${includesPayment(p)?'':' <small class="muted">Excluido de caja: factura anulada o sin vínculo</small>'}</td><td>${action('payments',p.id)}</td></tr>`;}, state.payments,{dates:true,status:false});
  renderCashflowModule();
  render('supplierPaymentsTable','supplierPayments','Buscar pagos a suplidores','Suplidor, compra, método, fecha...', ['Fecha','Suplidor','Compra / Aplicación','Método','Monto','Nota','Acción'], p=>{const alloc=paymentAllocations(p);const applied=alloc.reduce((a,x)=>a+Number(x.amount||0),0);const label=p.purchaseNumber|| (alloc.length?`General · ${alloc.length} compra(s) · ${money(applied)} aplicado`:'General');return `<tr><td>${esc(p.date)}</td><td>${esc(p.supplierName)}</td><td>${esc(label)}</td><td>${esc(p.method)}</td><td>${money(p.amount)}</td><td>${esc(p.note)}</td><td>${action('supplierPayments',p.id)}</td></tr>`;}, state.supplierPayments,{dates:true,status:false});
  render('payrollTable','payroll','Buscar nómina','Empleado, periodo, método, fecha...', ['Fecha','Empleado','Periodo','Bruto','Deducciones','Neto','Acción'], p=>`<tr><td>${esc(p.date)}</td><td>${esc(p.teamName)}</td><td>${esc(p.period||'')}</td><td>${money(p.gross)}</td><td>${money(p.totalDeductions)}</td><td><b>${money(p.net)}</b></td><td><div class="actions"><button data-paystub="${p.id}" type="button">PDF</button>${action('payroll',p.id)}</div></td></tr>`, state.payroll,{dates:true,status:false});
}
function v66RenderFollowups(){
  const box=$('followupsTable'); if(!box) return;
  renderFollowupGroups();
  const base=followupGroupRows();
  const rows=v66ApplyModuleFilter(base,'followups').sort((a,b)=>String(a.dueDate||'').localeCompare(String(b.dueDate||'')));
  box.innerHTML=v66Toolbar('followups','Buscar seguimientos',isGrooming()?'Cliente, mascota, asunto, estado, fecha...':'Cliente, asunto, activo, estado, fecha...',base,{dates:true,status:true})+
    table(['Fecha','Cliente',isGrooming()?'Mascota':'Activo','Seguimiento','Estado','Notas','Acción'],rows.map(f=>{const c=clientBy(f.clientId||''); const st=followupStatus(f); const phone=c.whatsapp||c.phone||'';return `<tr><td><b>${esc(f.dueDate||'')}</b><br><span class="tag">${esc(f.priority||'Normal')}</span></td><td>${esc(f.clientName||c.name||'')}<br><span class="muted">${esc(phone)}</span></td><td>${esc(f.assetName||'')}</td><td><b>${esc(f.title||f.type||'Seguimiento')}</b><br><span class="muted">${esc(f.type||'')}</span></td><td>${statusChip(st)}</td><td>${esc(f.note||'')}</td><td><div class="actions">${phone?`<button data-whatsapp-followup="${f.id}" type="button">WhatsApp</button>`:''}${st!=='Completado'?`<button data-complete-followup="${f.id}" type="button">Completar</button>`:''}${action('followups',f.id)}</div></td></tr>`;}));
  v66BindToolbar('followups');
}
function v66BindDynamicActions(){
  document.querySelectorAll('[data-invoice]').forEach(b=>b.onclick=()=>createInvoice(b.dataset.invoice));
  document.querySelectorAll('[data-client-summary]').forEach(b=>b.onclick=()=>showClientSummary(b.dataset.clientSummary));
  document.querySelectorAll('[data-dup-service]').forEach(b=>b.onclick=()=>duplicateService(b.dataset.dupService));
  document.querySelectorAll('[data-preview-invoice]').forEach(b=>b.onclick=()=>previewInvoice(b.dataset.previewInvoice));
  document.querySelectorAll('[data-dup-invoice]').forEach(b=>b.onclick=()=>duplicateInvoice(b.dataset.dupInvoice));
  document.querySelectorAll('[data-preview-quote]').forEach(b=>b.onclick=()=>previewQuote(b.dataset.previewQuote));
  document.querySelectorAll('[data-quote-invoice]').forEach(b=>b.onclick=()=>convertQuoteToInvoice(b.dataset.quoteInvoice));
  document.querySelectorAll('[data-paystub]').forEach(b=>b.onclick=()=>previewPaystub(b.dataset.paystub));
  document.querySelectorAll('[data-whatsapp-followup]').forEach(b=>b.onclick=()=>{const f=state.followups.find(x=>x.id===b.dataset.whatsappFollowup); if(f) sendFollowupWhatsapp(f.id);});
  document.querySelectorAll('[data-complete-followup]').forEach(b=>b.onclick=()=>completeFollowup(b.dataset.completeFollowup));
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>remove(...b.dataset.del.split(':')));
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editRecord(...b.dataset.edit.split(':')));
}
function v74CaptureActiveField(){
  const el=document.activeElement;
  if(!el || !el.id || !['INPUT','TEXTAREA','SELECT'].includes(el.tagName)) return null;
  return {
    id:el.id,
    value:'value' in el ? el.value : '',
    start:typeof el.selectionStart==='number' ? el.selectionStart : null,
    end:typeof el.selectionEnd==='number' ? el.selectionEnd : null,
    scrollX:window.scrollX,
    scrollY:window.scrollY
  };
}
function v74RestoreActiveField(snapshot){
  if(!snapshot) return;
  requestAnimationFrame(()=>{
    const el=$(snapshot.id);
    if(!el) return;
    if('value' in el && el.value!==snapshot.value) el.value=snapshot.value;
    try{el.focus({preventScroll:true});}catch(e){el.focus();}
    if(snapshot.start!==null && typeof el.setSelectionRange==='function'){
      try{el.setSelectionRange(snapshot.start,snapshot.end??snapshot.start);}catch(e){}
    }
    window.scrollTo(snapshot.scrollX,snapshot.scrollY);
  });
}
const __v66Tables=tables;
tables=function(){
  return viewMemory.preserve(()=>{
  const active=v74CaptureActiveField();
  __v66Tables();
  v66RenderClients();
  v66RenderServices();
  v66RenderQuotes();
  v66RenderBilling();
  v66RenderSimpleTables();
  bindEmployeeCommandButtons();
  v66RenderFollowups();
  v66BindDynamicActions();
  v74RestoreActiveField(active);
  });
};

/* V66 Dashboard acciones precisas con filtros */
const __v66OpenDashboardAction=openDashboardAction;
openDashboardAction=function(view,filter=''){
  if(view==='billing') return openBilling(filter||'all','');
  if(view==='quotes') { v66Filter('quotes').status = filter==='approved'?'Aprobada':filter==='open'?'Enviada':'all'; return show('quotes'); }
  if(view==='followups') { v66Filter('followups').status = filter==='overdue'?'Vencido':'all'; return show('followups'); }
  return __v66OpenDashboardAction(view,filter);
};

/* V74 — Search Stability: conserva foco, texto y cursor durante renders y sincronizaciones Firebase. */

/* V75 — Dashboard Action Center
   Cada KPI abre el módulo con el filtro exacto que representa. */
function v75ResetModuleFilter(module){
  module=followupFilterKey(module);
  state.moduleFilters = state.moduleFilters || {};
  state.moduleFilters[module] = {q:'',from:'',to:'',status:'all'};
  return state.moduleFilters[module];
}
function v75MonthRange(){
  const d=new Date();
  const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,'0');
  const last=String(new Date(y,d.getMonth()+1,0).getDate()).padStart(2,'0');
  return {from:`${y}-${m}-01`,to:`${y}-${m}-${last}`};
}
function v75OpenDashboardAction(view,filter=''){
  if(view==='billing') return openBilling(filter||'all','');
  if(view==='services'){
    const f=v75ResetModuleFilter('services');
    if(filter==='today') f.from=f.to=today();
    if(filter==='completed') f.status='Completado';
    return show('services');
  }
  if(view==='quotes'){
    const f=v75ResetModuleFilter('quotes');
    if(filter==='open') f.status='Enviada';
    if(filter==='approved') f.status='Aprobada';
    if(filter==='month') Object.assign(f,v75MonthRange());
    return show('quotes');
  }
  if(view==='followups'){
    const f=v75ResetModuleFilter('followups');
    if(filter==='overdue') { f.to=plusDays(-1); }
    if(filter==='today') { f.from=f.to=today(); }
    if(filter==='open') f.status='Pendiente';
    return show('followups');
  }
  if(view==='payments'){
    const f=v75ResetModuleFilter('payments');
    if(filter==='today') f.from=f.to=today();
    return show('payments');
  }
  if(view==='purchases'){
    const f=v75ResetModuleFilter('purchases');
    if(filter==='overdue') f.status='Vencida';
    if(filter==='payable') f.status='Pendiente';
    return show('purchases');
  }
  return show(view||'dashboard');
}
openDashboardAction=v75OpenDashboardAction;

const __v75Kpis=kpis;
kpis=function(){
  __v75Kpis();
  const billed=sum(state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada'),'total');
  const collected=sum(recordedPayments(),'amount');
  const balances=state.invoices.filter(inv=>invoiceStatus(inv)!=='Cancelada').reduce((a,inv)=>a+invoiceBalance(inv),0);
  const q=quoteSummary();
  const fu=followupSummary();
  const cards=[
    {a:'Clientes',b:state.clients.length,view:'clients',filter:''},
    {a:'Servicios hoy',b:state.services.filter(s=>s.date===today()).length,view:'services',filter:'today'},
    {a:'Cotizaciones',b:q.total,view:'quotes',filter:''},
    {a:'COT mes',b:q.month,view:'quotes',filter:'month'},
    {a:'COT abiertas',b:q.open,view:'quotes',filter:'open'},
    {a:'COT aprobadas',b:q.approved,view:'quotes',filter:'approved'},
    {a:'Potencial COT',b:money(q.openValue+q.approvedValue),view:'quotes',filter:'open'},
    {a:'Conversión COT',b:q.conversionRate+'%',view:'quotes',filter:''},
    {a:'Facturado',b:money(billed),view:'billing',filter:'all'},
    {a:'Cobrado',b:money(collected),view:'payments',filter:''},
    {a:'Balance por cobrar',b:money(balances),view:'billing',filter:'receivable'},
    {a:'Seguimientos pendientes',b:fu.open,view:'followups',filter:'open'}
  ];
  const k=$('kpis');
  if(!k || state.activeView!=='dashboard') return;
  k.innerHTML=cards.map(x=>`<button type="button" class="kpi kpi-action" data-kpi-view="${esc(x.view)}" data-kpi-filter="${esc(x.filter||'')}"><span>${T(x.a)}</span><strong>${x.b}</strong><small>Ver registros</small></button>`).join('')+`<button type="button" class="kpi kpi-action calendar-kpi" id="dashboardCalendarBtn"><span>Calendario</span><strong>${esc(configuredCalendarLabel())}</strong><small>Ver calendario configurado</small></button>`;
  document.querySelectorAll('[data-kpi-view]').forEach(b=>b.onclick=()=>v75OpenDashboardAction(b.dataset.kpiView,b.dataset.kpiFilter||''));
  const cal=$('dashboardCalendarBtn'); if(cal) cal.onclick=openConfiguredCalendar;
};


/* V77 — Portal del Cliente
   Publica únicamente una copia sanitizada por cliente mediante un token privado. */
function portalBaseUrl(){
  const url=new URL('./portal/',window.location.href);
  url.search=''; url.hash='';
  return url.toString();
}
function newPortalToken(){
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes=new Uint8Array(12); crypto.getRandomValues(bytes);
  const raw=Array.from(bytes,b=>alphabet[b%alphabet.length]).join('');
  return raw.match(/.{1,4}/g).join('-');
}
function portalInvoiceData(inv){
  const items=(inv.items||[]).map(i=>({description:i.description||i.desc||'',qty:Number(i.qty||1),price:Number(i.price||0)}));
  const subtotal=Number(inv.subtotal ?? items.reduce((a,i)=>a+(i.qty*i.price),0));
  const tax=Number(inv.tax ?? inv.ivu ?? Math.max(0,Number(inv.total||0)-subtotal));
  return {id:inv.id,number:inv.number||'',date:inv.date||'',dueDate:inv.dueDate||'',serviceTitle:inv.serviceTitle||inv.serviceType||'',status:invoiceStatus(inv),subtotal,tax,taxPercent:Number(inv.taxPercent||profile().tax||0),total:Number(inv.total||subtotal+tax),paid:Number(invoicePaid(inv.id)||0),balance:Number(invoiceBalance(inv)||0),items,notes:inv.notes||'',terms:invoicePaymentTerms(inv,inv.terms||inv.conditions||'Pago según acuerdo.'),paymentMethods:invoicePaymentMethods(inv)};
}

function portalQuoteData(q){
  const totals=quoteTotals(q);
  return {revision:q.updatedAt||null,clientDecision:q.clientDecision||null,id:q.id,number:q.number||'',date:q.date||'',validUntil:q.validUntil||'',title:q.title||q.serviceType||'',status:quoteStatus(q),total:Number(totals.total||0),items:(q.items||[]).map(i=>({description:i.description||i.desc||'',qty:Number(i.qty||1),price:Number(i.price||0)})),notes:q.notes||'',terms:q.terms||''};
}
function portalServiceData(s){
  return {id:s.id,date:s.date||'',title:serviceTitle(s),status:s.status||'Pendiente',assetName:s.assetName||'',amount:Number(serviceAmount(s)||0),scheduledTime:s.scheduledTime||'',location:s.workAddress||'',completedAt:s.completion?.date||'',report:s.completion?.report||''};
}
function portalAssetData(a){
  return {id:a.id,name:assetName(a),brand:a.brand||'',model:a.model||'',serial:a.serial||'',location:a.location||'',status:assetStatus(a),purchaseDate:a.purchaseDate||'',warranty:a.warranty||'',warrantyExpiration:a.warrantyExpirationDate||a.warrantyExpiration||a.expirationDate||'',nextMaintenance:a.nextMaintenanceDate||a.nextMaintenance||'',notes:a.notes||a.note||''};
}
function portalMaintenanceData(f){
  const a=state.assets.find(x=>x.id===f.assetId)||{};
  return {id:f.id,dueDate:f.dueDate||'',title:f.title||f.type||'Mantenimiento',type:f.type||'Mantenimiento',status:followupStatus(f),assetId:f.assetId||'',assetName:f.assetName||assetName(a)||'',priority:f.priority||'',note:f.note||''};
}

async function syncClientPortal(clientId,{openAfter=true,copyLink=true,notify=true}={}){
  if(!portalRequiredCollections.every(c=>portalLoadedCollections.has(c)))throw new Error('Espere a que termine la sincronización antes de abrir el portal.');
  const c=clientBy(clientId); if(!c.id){alert('Cliente no encontrado.');return;}
  const token=String(c.portalToken||'').trim()||newPortalToken();
  const p=profile();
  const payload=buildClientPortalPayload({state,client:c,ownerId:uid(),token,
    business:{name:p.businessName||'Nexus Business',slogan:p.slogan||'',phone:p.phone||'',whatsapp:p.whatsapp||'',email:p.email||'',web:p.web||'',address:p.address||'',logo:p.logoDashboard||p.logoPdf||'',calendarLabel:configuredCalendarLabel(),calendarUrl:configuredCalendarUrl()},
    serialize:{invoice:portalInvoiceData,quote:portalQuoteData,service:portalServiceData,asset:portalAssetData,maintenance:portalMaintenanceData,quoteExpiry:quotePortalExpiry}
  });
  await setDoc(doc(db,'clientPortals',token),payload,{mergeFields:Object.keys(payload)});
  if(c.portalToken!==token || !c.portalEnabled) await updateDoc(docPath('clients',c.id),{portalToken:token,portalEnabled:true,portalUpdatedAt:new Date().toISOString()});
  const link=portalBaseUrl()+'?access='+encodeURIComponent(token);
  const copied=copyLink?await copyPortalLink(link):false;
  if(openAfter) window.open(link,'_blank','noopener');
  if(notify&&copyLink){
    if(copied) alert('Portal actualizado.\n\nCódigo privado: '+token+'\n\nEl enlace privado también fue copiado.');
    else window.prompt('Portal actualizado. Código privado: '+token+'\n\nSafari no permitió copiar automáticamente. Copia este enlace:',link);
  }
  return link;
}
async function copyPortalLink(link){
  try{
    if(window.isSecureContext && navigator.clipboard?.writeText){await navigator.clipboard.writeText(link);return true;}
  }catch(e){console.warn('Clipboard API bloqueada:',e);}
  try{
    const area=document.createElement('textarea');
    area.value=link; area.setAttribute('readonly','');
    area.style.position='fixed'; area.style.left='-9999px'; area.style.top='0';
    document.body.appendChild(area); area.focus(); area.select(); area.setSelectionRange(0,area.value.length);
    const ok=document.execCommand('copy'); area.remove(); if(ok) return true;
  }catch(e){console.warn('Copia de respaldo bloqueada:',e);}
  return false;
}
function bindClientPortalButtons(){
  document.querySelectorAll('[data-client-recovery]').forEach(b=>b.onclick=()=>{
    const c=clientBy(b.dataset.clientRecovery);if(!c.id)return;
    showRecoveryDialog({client:c,services:state.services,business:profile(),dialog:serviceDialog,copy:copyPortalLink,whatsapp:whatsappTab,onPrepared:()=>updateDoc(docPath('clients',c.id),{lastRecoveryPreparedAt:new Date().toISOString(),updatedAt:serverTimestamp()})});
  });
  document.querySelectorAll('[data-client-portal]').forEach(b=>b.onclick=async()=>{
    b.disabled=true; const old=b.textContent; b.textContent='Preparando…';
    try{const c=clientBy(b.dataset.clientPortal);const link=await syncClientPortal(c.id,{openAfter:false,copyLink:false,notify:false});showPortalInviteDialog({client:c,business:profile(),link,dialog:serviceDialog,copy:copyPortalLink,whatsapp:whatsappTab});}catch(e){console.error(e);alert('No se pudo crear el portal: '+(e.message||e));}
    finally{b.disabled=false;b.textContent=old;}
  });
}
const __v77BindDynamicActions=v66BindDynamicActions;
v66BindDynamicActions=function(){__v77BindDynamicActions();bindClientPortalButtons();};

/* Servicios: despacho, orden de trabajo y cierre operativo. */
function serviceInvoice(s){return state.invoices.find(i=>i.serviceId===s.id || (s.invoiceId && i.id===s.invoiceId));}
function workOrderNumber(s){return s.workOrderNumber||'OT-'+String(s.id||'').toUpperCase();}
function workOrderSections(s){
  const c=clientBy(s.clientId)||{},a=assetBy(s.assetId)||{};
  const labels=industry().serviceFields;
  const sections=[
    ['PROGRAMACIÓN',`${workOrderNumber(s)}\nFecha: ${s.date||'Por coordinar'} ${s.scheduledTime||''}\nEmpleado: ${s.teamName||'Sin asignar'}\nPrioridad: ${s.priority||'Normal'} · Estado: ${s.status||'Pendiente'}`],
    ['CLIENTE Y UBICACIÓN',`${s.clientName||c.name||''}\nTeléfono: ${c.phone||''}\nDirección: ${s.workAddress||c.address||''}${c.city?' · '+c.city:''}\nAcceso: ${c.accessNotes||'Sin instrucciones adicionales'}${c.altName?'\nContacto alterno: '+c.altName+' '+(c.altPhone||''):''}${c.gpsUrl?'\nGPS: '+c.gpsUrl:''}`],
    ['TRABAJO SOLICITADO',serviceTitle(s)],
    ['EQUIPO', [s.assetName,a.brand,a.model,a.serial?'Serial: '+a.serial:'',a.location].filter(Boolean).join(' · ')||'Sin equipo relacionado'],
    ['INSTRUCCIONES',s.instructions||'Realizar el trabajo indicado y reportar hallazgos antes de autorizar trabajos adicionales.'],
  ];
  const fields=(s.fields||[]).map((v,n)=>v?`${labels[n]||'Detalle'}: ${v}`:'').filter(Boolean);
  if(fields.length)sections.push(['DETALLES TÉCNICOS',fields.join('\n')]);
  if(s.route?.origin||s.route?.destination)sections.push(['RUTA',`${s.route.origin||''} → ${s.route.destination||''}`]);
  if(s.items?.length)sections.push(['ALCANCE / PARTIDAS',s.items.map(it=>`${it.qty??1} × ${it.description||'Servicio'}`).join('\n')]);
  sections.push(['CIERRE DEL SERVICIO',s.completion?`Fecha: ${s.completion.date||''}\nInforme: ${s.completion.report||''}\nMateriales utilizados: ${s.completion.materials||'Ninguno reportado'}\nRecibido por: ${s.completion.receivedBy||'No indicado'}`:'Trabajo realizado: _______________________________________\nHallazgos / materiales: ____________________________________\nHora de inicio: __________ Hora de cierre: __________\nEmpleado: __________________ Cliente: __________________\nFirma empleado: ______________ Firma cliente: ______________']);
  return sections;
}
function serviceDialog(title,body){
  const origin=viewMemory.capture();
  $('serviceCommandDialog')?.remove();
  const dialog=document.createElement('dialog');dialog.id='serviceCommandDialog';dialog.className='service-command-dialog';
  dialog.innerHTML=`<div class="section-head"><h2>${esc(title)}</h2><button type="button" data-close-dialog aria-label="Cerrar">×</button></div>${body}`;
  document.body.appendChild(dialog);
  dialog.querySelector('[data-close-dialog]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{dialog.remove();viewMemory.restore(origin);},{once:true});dialog.showModal();return dialog;
}
function openWorkOrder(id){
  const s=state.services.find(s=>s.id===id);if(!s)return;
  const p=profile(),logo=p.logoPdf||p.logoDashboard;
  const sections=workOrderSections(s);
  const dialog=serviceDialog('Hoja de servicio / Orden de trabajo',`<p class="muted">Exporta el PDF para compartirlo con ${esc(s.teamName||'el empleado')}. Incluye el alcance y espacio para documentar el cierre.</p><div class="actions"><button class="primary" type="button" data-export-order>Exportar PDF</button><button type="button" data-print-order>Imprimir</button></div><div class="work-order-paper"><header>${logo?`<img src="${esc(logo)}" alt="Logo de la empresa">`:''}<h2>${esc(p.businessName||'Empresa')}</h2><p>${esc(p.phone||'')} · ${esc(p.email||'')}</p><h3>ORDEN DE TRABAJO</h3></header>${sections.map(([title,text])=>`<section><h4>${esc(title)}</h4><p>${esc(text)}</p></section>`).join('')}<footer>${esc(workOrderNumber(s))} · Hoja operativa</footer></div>`);
  dialog.querySelector('[data-export-order]').onclick=async e=>{
    const btn=e.currentTarget;btn.disabled=true;btn.textContent='Generando PDF...';
    try{await exportWorkOrderPdf(s);dialog.close();}catch(err){alert('No se pudo exportar la orden: '+err.message);}finally{btn.disabled=false;btn.textContent='Exportar PDF';}
  };
  dialog.querySelector('[data-print-order]').onclick=()=>{
    const w=window.open('','_blank');if(!w)return alert('Permite ventanas emergentes para imprimir.');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(workOrderNumber(s))}</title><style>@page{size:letter;margin:18mm}body{font:12px Arial;color:#172033}header{text-align:center;border-bottom:2px solid #172033}header img{max-width:150px;max-height:85px}h4{margin:18px 0 6px}p{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}section{break-inside:avoid}footer{margin-top:24px;text-align:center}</style></head><body>${dialog.querySelector('.work-order-paper').innerHTML}</body></html>`);
    w.addEventListener('afterprint',()=>setTimeout(()=>{confirm('¿Se imprimió el documento?');w.close();dialog.close();},0),{once:true});
    w.document.close();
    Promise.all([...w.document.images].map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;}))).then(()=>{w.focus();w.print();});
  };
}
async function exportWorkOrderPdf(s){
  if(!window.jspdf?.jsPDF)throw new Error('El generador PDF no está disponible. Recarga la página.');
  const pdf=new window.jspdf.jsPDF({unit:'pt',format:'letter'}),p=profile();
  const left=42,width=528,bottom=728;let y=42;
  const footer=()=>{pdf.setFontSize(8);pdf.setTextColor(100);pdf.text(workOrderNumber(s)+' · '+pdf.getNumberOfPages(),left,756);};
  const line=(text,bold=false)=>{
    pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(bold?11:10);pdf.setTextColor(25,35,50);
    const lines=pdf.splitTextToSize(String(text||'').replace(/→/g,' a '),width);
    for(const value of lines){if(y+14>bottom){footer();pdf.addPage();y=42;}pdf.text(value,left,y);y+=14;}
  };
  const logo=p.logoPdf||p.logoDashboard;
  if(logo){
    const img=new Image();img.crossOrigin='anonymous';img.src=logo;
    await Promise.race([img.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,3000))]);
    if(img.naturalWidth){try{const ratio=Math.min(140/img.naturalWidth,65/img.naturalHeight);pdf.addImage(img,'PNG',left,y,img.naturalWidth*ratio,img.naturalHeight*ratio);y+=img.naturalHeight*ratio+16;}catch(e){console.warn('Logo PDF',e);}}
  }
  line(p.businessName||'Empresa',true);line([p.phone,p.email,p.address].filter(Boolean).join(' · '));y+=10;line('ORDEN DE TRABAJO',true);
  for(const [title,text] of workOrderSections(s)){y+=14;if(y+42>bottom){footer();pdf.addPage();y=42;}line(title,true);line(text);}
  footer();pdf.save(workOrderNumber(s)+'.pdf');
}
function openServiceClosure(id){
  const s=state.services.find(s=>s.id===id);if(!s||serviceInvoice(s))return;
  const dialog=serviceDialog('Cerrar servicio',`<p><b>${esc(workOrderNumber(s))}</b> · ${esc(s.clientName)} · ${esc(s.teamName||'Sin asignar')}</p><p class="muted">Registra el informe del empleado. Al guardar, el servicio quedará listo para facturar.</p><form id="serviceClosureForm" class="form-grid">${input('Fecha de culminación','scDate','date',today())}<div class="wide"><label for="scReport">Trabajo realizado / hallazgos</label><textarea id="scReport" required rows="4" maxlength="12000"></textarea></div><div class="wide"><label for="scMaterials">Materiales utilizados</label><textarea id="scMaterials" rows="2" maxlength="4000"></textarea></div>${input('Recibido por (cliente)','scReceivedBy')}<button type="submit" class="primary">Guardar cierre</button></form>`);
  $('serviceClosureForm').onsubmit=async e=>{
    e.preventDefault();const report=$('scReport').value.trim();if(!report)return alert('Indica el trabajo realizado.');
    const completion={date:$('scDate').value,report,materials:$('scMaterials').value.trim(),receivedBy:$('scReceivedBy').value.trim(),teamId:s.teamId||'',teamName:s.teamName||''};
    if(!completion.date)return alert('Indica la fecha de culminación.');
    const btn=e.target.querySelector('[type=submit]');btn.disabled=true;
    try{
      await runTransaction(db,async tx=>{
        const ref=docPath('services',id),snap=await tx.get(ref);
        if(!snap.exists())throw new Error('El servicio ya no existe.');
        const fresh=snap.data();if(fresh.invoiceId||fresh.status==='Facturado')throw new Error('El servicio ya está facturado.');
        tx.update(ref,{completion,status:'Completado',completedAt:serverTimestamp(),updatedAt:serverTimestamp()});
      });
      dialog.close();
    }catch(err){alert('No se pudo cerrar el servicio: '+err.message);btn.disabled=false;}
  };
}

// Customer decisions are stored on the original quote and synchronized by its existing listener.
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-decision-quote]');if(!button)return;
  const q=state.quotes.find(x=>x.id===button.dataset.decisionQuote),d=q?.clientDecision;if(!d)return;
  const w=window.open('','_blank');if(!w)return;
  w.document.write(`<html lang="es"><meta charset="utf-8"><title>Respuesta de cotización</title><body style="font:16px Arial;padding:32px"><h1>${esc(q.number)}</h1><p>${esc(d.status)} · ${esc(d.name)}</p><p>${esc(d.at?.toDate?.().toLocaleString('es-PR')||'')}</p>${d.signature?`<img alt="Firma del cliente" style="max-width:100%;width:560px" src="${esc(d.signature)}">`:''}<p>${esc(d.reason||'')}</p><button onclick="window.print()">Imprimir / Guardar PDF</button></body></html>`);w.document.close();
});

function quotePortalExpiry(q){return q.validUntil?new Date(q.validUntil+'T23:59:59-04:00'):new Date('2100-01-01T00:00:00Z');}

async function startServiceWork(id){
  try{await runTransaction(db,async tx=>{
    const ref=docPath('services',id),snap=await tx.get(ref);
    if(!snap.exists())throw new Error('El servicio ya no existe.');
    const s=snap.data();if(s.status!=='Pendiente')return;
    if(!s.teamId)throw new Error('Asigna un empleado antes de iniciar el trabajo.');
    if(state.team?.find(t=>t.id===s.teamId)?.status==='Inactivo')throw new Error('El empleado asignado está inactivo.');
    tx.update(ref,{status:'En proceso',startedAt:serverTimestamp(),updatedAt:serverTimestamp()});
  });}catch(e){alert('No se pudo iniciar el servicio: '+e.message);}
}

function bindEmployeeCommandButtons(root=document){
  root.querySelectorAll('[data-employee-access]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await employeeCommand.manage(b.dataset.employeeAccess);}catch(e){alert('No se pudo crear el acceso: '+e.message);}finally{b.disabled=false;}});
  root.querySelectorAll('[data-send-employee]').forEach(b=>b.onclick=async()=>{
    const service=state.services.find(s=>s.id===b.dataset.sendEmployee),team=state.team.find(t=>t.id===service?.teamId);
    const newAccess=!team?.employeePortal?.enabled;
    const request=whatsappTab.reserve();if(!request)return;b.disabled=true;
    try{
      const url=await employeeCommand.dispatch(b.dataset.sendEmployee);
      request.send(url);
      if(newAccess&&team)await employeeCommand.manage(team.id);
    }catch(e){request.cancel();alert('No se pudo preparar la orden: '+e.message);}finally{b.disabled=false;}
  });
  root.querySelectorAll('[data-service-evidence]').forEach(b=>b.onclick=()=>{
    const s=state.services.find(s=>s.id===b.dataset.serviceEvidence);if(!s)return;
    const photos=[...(s.completion?.photos||[]),...(s.employeeIssue?.photos||[])].filter(p=>typeof p==='string'&&/^data:image\/jpeg;base64,/.test(p)&&p.length<=140000);
    serviceDialog('Informe y evidencias',`<p><b>${esc(workOrderNumber(s))}</b> · ${esc(s.teamName||'')}</p><p class="employee-report">${esc(s.completion?.report||s.employeeIssue?.report||'')}</p><div class="employee-evidence">${photos.map(photo=>`<img src="${esc(photo)}" alt="Evidencia del servicio">`).join('')}</div>`);
  });
}

// Open an editable draft; persistence only happens through Guardar contrato.
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-contract-quote]');
  if(button)openContractFromQuote(button.dataset.contractQuote);
});

// One purchase record powers both accounts payable and its printable purchase order.
function purchaseOrderBaseFields(){return select('Suplidor','puSupplier',state.suppliers.map(s=>({value:s.id,label:s.name})))+input('Fecha','puDate','date',today())+input('Vence','puDue','date',plusDays(15))+input('Concepto','puConcept')+input('Referencia / factura','puRef')+input('Subtotal','puSubtotal','number')+input('IVU / impuestos','puTax','number','0')+select('Estado','puStatus',['Pendiente','Parcial','Pagada','Vencida','Cancelada'].map(x=>({value:x,label:x})))+input('Notas','puNote','text','','wide')+'<button class="primary" type="submit">Registrar compra</button>';}
function purchaseField(form,id){return form.querySelector(`[data-purchase-field="${id}"]`)||form.querySelector('#'+id);}
function enhancePurchaseForm(record,form=$('purchaseForm')){
  if(!form)return;
  if(record){
    const fields={puSupplier:record.supplierId,puDate:record.date,puDue:record.dueDate,puConcept:record.concept,puRef:record.reference,puSubtotal:record.subtotal,puTax:record.tax,puStatus:record.status,puNote:record.note};
    Object.entries(fields).forEach(([id,value])=>{const field=purchaseField(form,id);if(field)field.value=value??'';});
  }
  form.insertAdjacentHTML('beforeend',`<div class="wide"><h3>Detalle de la orden de compra</h3><p class="muted">Edita el costo unitario y la cantidad de cada artículo. El subtotal y el total se calculan automáticamente. En compras sin artículos puedes editar el subtotal directamente.</p><div data-purchase-lines></div><button type="button" data-purchase-add>+ Artículo</button><p data-purchase-total aria-live="polite"></p></div>`);
  form.querySelector('[data-purchase-add]').onclick=()=>purchaseOrderLine({},form);
  (record?.items||[]).forEach(item=>purchaseOrderLine(item,form));
  form.dataset.purchaseId=record?.id||'';
  form.querySelector('[type=submit]').textContent=record?'Guardar cambios':'Guardar compra / orden';
  purchaseField(form,'puSubtotal').oninput=()=>updatePurchaseOrderTotal(form);
  purchaseField(form,'puTax').oninput=()=>updatePurchaseOrderTotal(form);
  updatePurchaseOrderTotal(form);
}
function purchaseOrderLine(item={},form=$('purchaseForm')){
  const row=document.createElement('div');row.className='form-grid';row.dataset.purchaseLine='';
  row.innerHTML=`<div><label>Artículo / descripción</label><input data-po-description required value="${esc(item.description||'')}"></div><div><label>Cantidad</label><input data-po-qty type="number" min="0.001" step="any" required value="${esc(item.qty??1)}"></div><div><label>Costo unitario</label><input data-po-price type="number" min="0" step="0.01" required value="${esc(item.price??0)}"></div><button type="button">Quitar</button>`;
  row.querySelector('button').onclick=()=>{row.remove();updatePurchaseOrderTotal(form);};
  row.oninput=()=>updatePurchaseOrderTotal(form);form.querySelector('[data-purchase-lines]').append(row);updatePurchaseOrderTotal(form);
}
function readPurchaseOrderItems(form=$('purchaseForm')){return [...form.querySelectorAll('[data-purchase-line]')].map(row=>({description:row.querySelector('[data-po-description]').value.trim(),qty:Number(row.querySelector('[data-po-qty]').value),price:Number(row.querySelector('[data-po-price]').value)}));}
function updatePurchaseOrderTotal(form=$('purchaseForm')){
  const items=readPurchaseOrderItems(form),subtotal=purchaseField(form,'puSubtotal');
  subtotal.readOnly=items.length>0;
  if(items.length)subtotal.value=(Math.round(items.reduce((n,i)=>n+i.qty*i.price,0)*100)/100).toFixed(2);
  form.querySelector('[data-purchase-total]').textContent='Subtotal: '+money(subtotal.value)+' · IVU / impuestos: '+money(purchaseField(form,'puTax').value)+' · Total: '+money(Math.round((Number(subtotal.value||0)+Number(purchaseField(form,'puTax').value||0))*100)/100);
}
function editPurchaseOrder(id){
  const p=state.purchases.find(p=>p.id===id);if(!p)return;
  $('purchaseEditModal')?.remove();
  const modal=document.createElement('div');modal.id='purchaseEditModal';modal.className='edit-modal';
  modal.innerHTML=`<div class="edit-backdrop" data-purchase-close></div><div class="edit-panel card" role="dialog" aria-modal="true" aria-labelledby="purchaseEditTitle"><div class="edit-head"><h2 id="purchaseEditTitle">Editar compra ${numericPurchaseNumber(p.number)||''}</h2><button type="button" data-purchase-close aria-label="Cerrar">×</button></div><form class="form-grid edit-form"></form><button type="button" data-purchase-close>Cancelar</button></div>`;
  document.body.append(modal);
  const form=modal.querySelector('form');form.innerHTML=purchaseOrderBaseFields();
  form.querySelectorAll('[id]').forEach(field=>{field.dataset.purchaseField=field.id;field.id='purchaseEdit_'+field.id;});
  enhancePurchaseForm(p,form);
  form.onsubmit=event=>{event.preventDefault();savePurchaseOrder(form);};
  modal.querySelectorAll('[data-purchase-close]').forEach(button=>button.onclick=()=>modal.remove());
  modal.addEventListener('keydown',event=>{if(event.key==='Escape')modal.remove();});
  (form.querySelector('[data-po-price]')||purchaseField(form,'puSubtotal')).focus();
}
async function savePurchaseOrder(form){
  const supplier=supplierBy(purchaseField(form,'puSupplier').value);if(!supplier.id)return alert('Selecciona suplidor.');
  const items=readPurchaseOrderItems(form);if(items.some(i=>!i.description||!Number.isFinite(i.qty)||i.qty<=0||!Number.isFinite(i.price)||i.price<0))return alert('Verifica los artículos, cantidades y costos.');
  const subtotal=items.length?Math.round(items.reduce((n,i)=>n+i.qty*i.price,0)*100)/100:Number(purchaseField(form,'puSubtotal').value),tax=Number(purchaseField(form,'puTax').value||0);
  if(!Number.isFinite(subtotal)||subtotal<0||!Number.isFinite(tax)||tax<0||!purchaseField(form,'puDate').value||!purchaseField(form,'puConcept').value.trim())return alert('Completa fecha, concepto y montos válidos.');
  const id=form.dataset.purchaseId;
  const ref=id?docPath('purchases',id):doc(colPath('purchases'));
  const data={supplierId:supplier.id,supplierName:supplier.name,supplierAddress:supplier.address||'',supplierPhone:supplier.phone||'',supplierEmail:supplier.email||'',date:purchaseField(form,'puDate').value,dueDate:purchaseField(form,'puDue').value,concept:purchaseField(form,'puConcept').value.trim(),reference:purchaseField(form,'puRef').value.trim(),items,subtotal,tax,total:Math.round((subtotal+tax)*100)/100,status:purchaseField(form,'puStatus').value,note:purchaseField(form,'puNote').value,updatedAt:serverTimestamp()};
  if(!id&&!canCreate('purchases'))return alert('Has alcanzado el límite de compras de tu plan.');
  const button=form.querySelector('[type=submit]');button.disabled=true;
  try{await persistPurchaseOrder(ref,data);if(form.closest('#purchaseEditModal'))form.closest('#purchaseEditModal').remove();if(form.isConnected)form.reset();render();return true;}catch(error){alert('No se guardó la orden: '+error.message);}finally{if(button.isConnected)button.disabled=false;}
}
async function persistPurchaseOrder(ref,data=null){
  return runTransaction(db,async transaction=>{
    const current=await transaction.get(ref),counter=await transaction.get(profRef());
    if(!data&&!current.exists())throw Error('La compra ya no está disponible.');
    const original=current.data()||{};
    let number=numericPurchaseNumber(original.number);
    if(!number){number=nextPurchaseSequence(counter.data()?.purchaseOrderSequence,state.purchases);transaction.set(profRef(),{purchaseOrderSequence:number},{merge:true});}
    const change={...(data||{}),number:String(number),updatedAt:serverTimestamp()};
    if(original.number&&!numericPurchaseNumber(original.number))change.originalPurchaseNumber=original.number;
    if(!current.exists())change.createdAt=serverTimestamp();
    transaction.set(ref,change,{merge:true});
    return {...original,...change,id:ref.id};
  });
}
async function previewPurchaseOrder(id){
  const selected=state.purchases.find(p=>p.id===id);if(!selected)return;
  try{
    const p=numericPurchaseNumber(selected.number)?selected:await persistPurchaseOrder(docPath('purchases',id));
    const index=state.purchases.findIndex(row=>row.id===id);if(index>=0)state.purchases[index]={...state.purchases[index],...p};
    rememberPreviewOrigin();state.previewDocument=null;
    const html=purchaseOrderHtml(p,profile(),supplierBy(p.supplierId));
    state.previewHtml=html;show('reports');$('reportPreview').innerHTML=html;closeReportWorkspace();
  }catch(error){alert('No se pudo preparar la orden: '+error.message);}
}

document.addEventListener('click',event=>{const button=event.target.closest('[data-purchase-print]');if(button)previewPurchaseOrder(button.dataset.purchasePrint);});
