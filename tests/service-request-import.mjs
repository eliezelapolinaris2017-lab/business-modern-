import assert from 'node:assert/strict';
import { exportServiceRequest, findRequestClient, parseServiceRequest, serviceRequestNotes } from '../service-request-import.js';

const legacy = `*SOLICITUD DE SERVICIO - OASIS*

*Cliente:* Ana Ejemplo
*Número de teléfono:* +1 (787) 555-0100
*Pueblo:* San Juan
*Dirección completa:* Calle Ejemplo 123
Urb. Ejemplo, PR 00924
*Propiedad:* Casa
*Cliente existente:* No
*¿Cómo se enteró de nosotros?:* Redes sociales
*Servicio:* Mantenimiento preventivo
*Equipo:* Mini Split
*Cantidad de unidades:* 1
*Capacidad aproximada:* 18,000 BTU
*Funcionando:* Sí

⚠️ DEPÓSITO OBLIGATORIO PARA CLIENTES NUEVOS
Pagar con tarjeta.
Cuestionario completado y enviado a Oasis.`;
const data = parseServiceRequest(legacy);
assert.equal(data.address, 'Calle Ejemplo 123\nUrb. Ejemplo, PR 00924');
assert.equal(data.referralSource, 'Redes sociales');
assert.equal(data.working, 'Sí');
assert.match(serviceRequestNotes(data), /Capacidad aproximada: 18,000 BTU/);
assert.doesNotMatch(serviceRequestNotes(data), /Pagar con tarjeta/);
assert.deepEqual(parseServiceRequest(exportServiceRequest(data)), data);

const english = parseServiceRequest(`OASIS SERVICE REQUEST
Customer: Test Name
Phone number: 787-555-0199
Location link or coordinates: https://maps.example/spot
Apartment, access instructions, or reference: Side entrance
Service: Repair / Diagnostic
Equipment: Central unit
Cooling: Cooling poorly
Error code: E1
Problem: Leaks
Only in the afternoon.
OASIS/NEXUS v1
MANDATORY DEPOSIT FOR NEW CUSTOMERS`);
assert.equal(english.problem, 'Leaks\nOnly in the afternoon.');
assert.equal(english.location, 'https://maps.example/spot');
assert.equal(english.access, 'Side entrance');
assert.deepEqual(parseServiceRequest(exportServiceRequest(english)), english);
assert.equal(findRequestClient([{name:'Ya registrado', whatsapp:'787.555.0100'}], data.phone)?.name, 'Ya registrado');
assert.equal(findRequestClient([{email:'EXAMPLE@example.com'}], '787-555-0101', 'example@example.com')?.email, 'EXAMPLE@example.com');
assert.equal(findRequestClient([{phone:'787-555-0100'}], english.phone), null);
assert.throws(() => parseServiceRequest(legacy + '\n' + legacy), /mensaje completo/);
assert.throws(() => parseServiceRequest(legacy.replace('555-0100', '555')), /teléfono válido/);
assert.throws(() => parseServiceRequest('Hola'), /mensaje completo/);
console.log('PASS Oasis request import, bilingual WhatsApp, text export, and duplicate contact matching');
