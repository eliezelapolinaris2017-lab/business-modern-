// Quantities use thousandths of the selected unit. Stock value is in cents.
export function inventoryQuantity(value) {
  const quantity = Number(value);
  const units = Math.round(quantity * 1000);
  if (!Number.isSafeInteger(units) || units < 1 || units / 1000 !== quantity) {
    throw new Error('Indica una cantidad positiva con hasta tres decimales.');
  }
  return units;
}

export function inventoryCents(value) {
  const price = Number(value);
  const cents = Math.round(price * 100);
  if (value === '' || !Number.isSafeInteger(cents) || cents < 0 || cents / 100 !== price) {
    throw new Error('Indica un costo o precio válido con hasta dos decimales.');
  }
  return cents;
}

export function receiveStock(stock, units, cents) {
  return {...stock, units: stock.units + units,
    value: stock.value + Math.round(units * cents / 1000)};
}

export function consumeStock(stock, units) {
  if (units > stock.units) throw new Error('Existencia insuficiente para ' + stock.name + '.');
  const cost = Math.round(stock.value * units / stock.units);
  return {stock: {...stock, units: stock.units - units, value: stock.value - cost}, cost};
}
