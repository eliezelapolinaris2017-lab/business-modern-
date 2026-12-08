export function paymentReferenceLabel(method) {
  if(method==='Cheque')return 'Número de cheque';
  if(method==='ATH Móvil')return 'Número de transacción de ATH Móvil';
  return '';
}

export function showPaymentReference(field, method) {
  const label=paymentReferenceLabel(method);
  field.closest('[data-payment-reference]').hidden=!label;
  field.labels[0].querySelector('span').textContent=label;
  field.required=Boolean(label);
  field.disabled=!label;
}

export function readPaymentReference(method, value) {
  const label=paymentReferenceLabel(method);
  if(!label)return '';
  const reference=String(value??'').trim();
  if(!reference)throw Error('Ingresa el '+label.toLowerCase()+'.');
  return reference;
}
