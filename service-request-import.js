const fields = [
  ['name', 'Cliente', 'Customer'],
  ['phone', 'Número de teléfono', 'Phone number'],
  ['email', 'Correo electrónico', 'Email'],
  ['city', 'Pueblo', 'Municipality'],
  ['address', 'Dirección completa', 'Complete address'],
  ['location', 'Enlace de ubicación o coordenadas', 'Location link or coordinates'],
  ['access', 'Apartamento, acceso o referencia', 'Apartment, access instructions, or reference'],
  ['property', 'Propiedad', 'Property'],
  ['existing', 'Cliente existente', 'Existing customer'],
  ['referralSource', 'Cómo se enteró de nosotros', 'How did you hear about us'],
  ['service', 'Servicio', 'Service'],
  ['equipment', 'Equipo', 'Equipment'],
  ['quantity', 'Cantidad de unidades', 'Number of units'],
  ['capacity', 'Capacidad aproximada', 'Approximate capacity'],
  ['turnsOn', 'Enciende', 'Turns on'],
  ['cooling', 'Enfría', 'Cooling'],
  ['errorCode', 'Código de error', 'Error code'],
  ['problem', 'Problema', 'Problem'],
  ['working', 'Funcionando', 'Working'],
  ['hasUnit', 'Ya tiene equipo', 'Already has unit'],
  ['voltage', 'Voltaje del equipo', 'Unit voltage'],
  ['installationType', 'Tipo de instalación', 'Installation type'],
  ['sameProperty', 'Misma propiedad', 'Same property'],
  ['details', 'Detalles', 'Details'],
  ['oasisRewards', 'Oasis Rewards']
];

const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[¿?*]/g, '').trim();
const fieldByLabel = new Map(fields.flatMap(([key, ...labels]) =>
  labels.map(label => [normalize(label), key])));

export function requestPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
}

export function parseServiceRequest(input) {
  if (input.length > 16000) throw Error('La solicitud supera el tamaño permitido.');
  const lines = input.replace(/[\u200e\u200f]/g, '').split(/\r\n?|\n/);
  const headings = lines.flatMap((line, index) =>
    ['solicitud de servicio - oasis', 'oasis service request'].includes(normalize(line)) ? [index] : []);
  if (headings.length !== 1) throw Error('Copia un mensaje completo de «Solicitud de servicio» de Oasis.');
  const data = {};
  let current;
  for (const raw of lines.slice(headings[0] + 1)) {
    const line = raw.trim();
    const normalized = normalize(line);
    if (normalized.startsWith('oasis/nexus ') || normalized.includes('deposito obligatorio para clientes nuevos') ||
        normalized.includes('mandatory deposit for new customers') ||
        normalized.startsWith('cuestionario completado') || normalized.startsWith('questionnaire completed')) break;
    const match = line.match(/^\*?([^:]+):\*?\s*(.*)$/);
    const key = match && fieldByLabel.get(normalize(match[1]));
    if (key) {
      if (Object.hasOwn(data, key)) throw Error('La solicitud tiene un campo repetido. Revisa el mensaje copiado.');
      current = key;
      data[key] = match[2];
    } else if (current && line) {
      data[current] += (data[current] ? '\n' : '') + line;
    }
  }
  if (!data.name?.trim() || requestPhone(data.phone).length !== 10 || !data.service?.trim()) {
    throw Error('La solicitud debe incluir el nombre, un teléfono válido y el servicio.');
  }
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));
}

export function serviceRequestNotes(data) {
  return fields.slice(5).filter(([key]) => data[key])
    .map(([key, label]) => label + ': ' + data[key]).join('\n');
}

export function exportServiceRequest(data) {
  const lines = fields.filter(([key]) => data[key])
    .map(([key, label]) => label + ': ' + data[key]);
  return ['SOLICITUD DE SERVICIO - OASIS', '', ...lines, '', 'OASIS/NEXUS v1'].join('\n');
}

export function findRequestClient(clients, phone, email) {
  const digits = requestPhone(phone);
  const address = String(email || '').trim().toLowerCase();
  return clients.find(client =>
    (digits && [client.phone, client.whatsapp].some(value => requestPhone(value) === digits)) ||
    (address && String(client.email || '').trim().toLowerCase() === address)) || null;
}

// Only explicit acceptance from the bilingual questionnaire counts as consent.
export function acceptedOasisRewards(data) {
  return ['si, acepto las condiciones y deseo participar','yes, i accept the terms and wish to join'].includes(normalize(String(data?.oasisRewards || '')));
}
