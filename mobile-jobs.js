const norm=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
export const localDay=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Puerto_Rico',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
export const addDays=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export const jobInvoice=(job,invoices=[])=>invoices.find(i=>i.serviceId===job.id || (job.invoiceId&&i.id===job.invoiceId));
export function jobStage(job,invoices=[]){
  if(jobInvoice(job,invoices)||job.invoiceId||norm(job.status)==='facturado')return 'billed';
  const s=norm(job.status||job.fields?.[3]);
  if(/^cancelad[oa]$|^anulad[oa]$/.test(s))return 'cancelled';
  if(/^completad[oa]$|^finalizad[oa]$/.test(s))return 'done';
  if(['en proceso','en progreso','iniciado','iniciada'].includes(s))return 'active';
  return 'open';
}
export function jobRows(jobs,invoices,filter,day,query='',clients=[]){
  const byId=new Map(clients.map(c=>[c.id,c]));
  const q=norm(query);return jobs.filter(j=>{
    const stage=jobStage(j,invoices),c=byId.get(j.clientId)||{};
    if(q&&!norm([j.title,j.serviceType,j.clientName,c.name,c.phone,j.date,j.workAddress,c.address,j.workOrderNumber].join(' ')).includes(q))return false;
    if(filter==='today')return j.date===day&&['active','open'].includes(stage);
    if(filter==='upcoming')return stage==='open'&&j.date>day;
    if(filter==='overdue')return stage==='open'&&j.date&&j.date<day;
    if(filter==='active')return stage==='active';
    if(filter==='done')return ['done','billed','cancelled'].includes(stage);
    return ['open','active'].includes(stage);
  }).sort((a,b)=>filter==='done'?String(b.completion?.date||b.date||'').localeCompare(String(a.completion?.date||a.date||'')):String(a.date||'9999').localeCompare(String(b.date||'9999'))||String(a.scheduledTime||a.time||'').localeCompare(String(b.scheduledTime||b.time||'')));
}
export function assertJobAction(job,action,invoices=[]){
  if(!job)throw Error('El trabajo ya no está disponible.');
  const stage=jobStage(job,invoices);
  const allowed={start:['open'],complete:['open','active'],edit:['open','active'],cancel:['open','active'],invoice:['done']};
  if(!allowed[action]?.includes(stage))throw Error('El estado del trabajo cambió. Actualiza el listado.');
}
export function invoiceKind(service){
  const s=norm(service);return s.includes('manten')?'Mantenimiento':s.includes('instal')?'Instalación':s.includes('diagnos')||s.includes('visita tecnica')?'Diagnóstico':s.includes('repar')?'Reparación':'Servicio';
}
export function laborKind(service){return ({Mantenimiento:'maintenance','Instalación':'installation','Diagnóstico':'technicalVisit','Reparación':'other'})[invoiceKind(service)]||'';}
export function jobPayload(input,client){
  if(!client?.id||!client.name)throw Error('Selecciona un cliente.');
  const title=String(input.title||'').trim(),date=String(input.date||'');
  if(!title||title.length>180)throw Error('Indica el trabajo (máximo 180 caracteres).');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)throw Error('Indica una fecha válida.');
  const time=String(input.time||'');if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Indica una hora válida.');
  const amount=Number(input.amount||0);if(!Number.isFinite(amount)||amount<0||amount>1000000)throw Error('Importe estimado inválido.');
  const serviceType=String(input.serviceType||'Servicio');
  return {clientId:client.id,clientName:client.name,title,serviceType,date,scheduledTime:time,workAddress:String(input.address||client.address||client.city||'').trim().slice(0,500),instructions:String(input.notes||'').trim().slice(0,6000),amount,priority:'Normal',items:amount?[{description:title,qty:1,price:amount,laborCategory:laborKind(serviceType)}]:[]};
}
const unescapeICS=s=>s.replace(/\\[nN]/g,'\n').replace(/\\([,;\\])/g,'$1');
export function parseCalendarICS(source){
  if(typeof source!=='string'||source.length>1500000)throw Error('Archivo demasiado grande (máximo 1.5 MB).');
  if(!/BEGIN:VCALENDAR/i.test(source))throw Error('Selecciona un archivo .ics de calendario.');
  const lines=source.replace(/\r\n/g,'\n').replace(/\n[ \t]/g,'').split('\n'),out=[];
  let event=null;
  for(const line of lines){
    if(line==='BEGIN:VEVENT'){event={};continue;}
    if(line==='END:VEVENT'){
      if(event?.uid&&event.date&&event.title&&!event.cancelled&&!event.recurring)out.push(event);
      event=null;continue;
    }
    if(!event)continue;
    const pos=line.indexOf(':');if(pos<0)continue;
    const [name,...params]=line.slice(0,pos).split(';'),value=line.slice(pos+1);
    if(name==='UID')event.uid=value.slice(0,350);
    if(name==='SUMMARY')event.title=unescapeICS(value).slice(0,180);
    if(name==='LOCATION')event.address=unescapeICS(value).slice(0,500);
    if(name==='DESCRIPTION')event.notes=unescapeICS(value).slice(0,6000);
    if(name==='STATUS'&&value==='CANCELLED')event.cancelled=true;
    if(['RRULE','RECURRENCE-ID','RDATE'].includes(name))event.recurring=true;
    if(name==='DTSTART'){
      const m=value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
      if(!m)continue;
      const [,y,mo,d,h,min,sec,z]=m;const date=y+'-'+mo+'-'+d;
      if(!h){event.date=date;event.time='';continue;}
      const tz=params.find(x=>x.startsWith('TZID='))?.slice(5).replace(/^"|"$/g,'');
      if(z){const dt=new Date(date+'T'+h+':'+min+':'+sec+'Z');if(Number.isFinite(dt.getTime())){event.date=localDay(dt);event.time=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Puerto_Rico',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(dt);}}
      else if(!tz||tz==='America/Puerto_Rico'){event.date=date;event.time=h+':'+min;}
      else if(tz==='UTC'||tz==='Etc/UTC'){const dt=new Date(date+'T'+h+':'+min+':'+sec+'Z');if(Number.isFinite(dt.getTime())){event.date=localDay(dt);event.time=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Puerto_Rico',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(dt);}}
    }
  }
  return out.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
}
export async function calendarJobId(event){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(event.uid));return 'calendar-'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}
export function calendarLink(job){
  const date=job.date?.replace(/-/g,'');if(!date)return '';
  const start=job.scheduledTime?.replace(':','');
  const next=addDays(job.date,1).replace(/-/g,'');
  let dates=date+'/'+next;
  if(start){const begin=new Date(job.date+'T'+job.scheduledTime+':00-04:00');const end=new Date(begin.getTime()+3600000);const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace('.000','');dates=stamp(begin)+'/'+stamp(end);}
  return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:job.title||'Trabajo',dates,ctz:'America/Puerto_Rico',location:job.workAddress||'',details:'Orden Nexus: '+job.id}).toString();
}
export async function photoEvidence(files){
  if(files.length>3)throw Error('Selecciona hasta 3 fotos por trabajo.');
  const photos=[];
  for(const file of files){
    if(!file.type.startsWith('image/')||file.size>25000000)throw Error('Usa imágenes de hasta 25 MB.');
    const url=URL.createObjectURL(file);try{
      const image=new Image();image.src=url;await image.decode();
      const canvas=document.createElement('canvas'),scale=Math.min(1,850/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      let data='';for(let quality=.78;quality>=.25;quality-=.1){data=canvas.toDataURL('image/jpeg',quality);if(data.length<=139000)break;}
      if(!data.startsWith('data:image/jpeg;base64,')||data.length>140000)throw Error('No se pudo reducir una foto. Selecciona una imagen más pequeña.');
      photos.push(data);
    }finally{URL.revokeObjectURL(url);}
  }return photos;
}
