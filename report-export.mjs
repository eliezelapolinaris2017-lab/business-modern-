const amountColumn = /^(Importe|Subtotal|IVU|Total|Pagado|Balance|Monto|Compras|Bruto|Bonos|Retenciones|Adelantos|Otros descuentos|Neto)$/;
const mixedReports = new Set(['executive', 'ops', 'finance']);

export function reportExportData({key, rows}) {
  const [headers, ...detail] = rows;
  const amountIndices = headers.flatMap((name, index) =>
    !mixedReports.has(key) && amountColumn.test(name) &&
    detail.some(row => typeof row[index] === 'number') ? [index] : []);
  const totals = headers.map((_, index) => amountIndices.includes(index)
    ? detail.reduce((sum, row) => sum + Math.round(Number(row[index] || 0) * 100), 0) / 100
    : '');
  return {headers, detail, amountIndices, totals};
}

export function reportCsv(selection) {
  const {headers, detail, amountIndices, totals} = reportExportData(selection);
  const records = [['Núm.', 'Tipo de fila', 'Período', ...headers],
    ...detail.map((row, index) => [index+1, 'Detalle', selection.period, ...row])];
  if(amountIndices.length)records.push(['', 'Total general', selection.period, ...totals]);
  const cell = value => {
    let text = String(value ?? '');
    if(typeof value === 'string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(text))text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  return records.map(row => row.map(cell).join(',')).join('\r\n');
}

export function reportPdf(Pdf, selection, {businessName, generated, money}) {
  const {headers, detail, amountIndices, totals} = reportExportData(selection);
  const landscape = headers.length > 6;
  const pdf = new Pdf({unit:'pt', format:'letter', orientation:landscape?'landscape':'portrait', compress:true});
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const edge = 36;
  const usable = width - edge * 2;
  const columns = ['Núm.', ...headers];
  const weights = columns.map((heading, index) => index === 0 ? 0.52
    : /^(Cliente|Concepto|Suplidor|Empleado|Servicio|Activo|Referencia)/.test(heading) ? 1.55 : 1);
  const unit = usable / weights.reduce((sum, weight) => sum + weight, 0);
  const sizes = weights.map(weight => weight * unit);
  const lefts = sizes.map((_, index) => edge + sizes.slice(0, index).reduce((sum, size) => sum + size, 0));
  const line = 12;
  const bottom = height - 64;
  let y;
  let pageFirst;
  let pageLast;
  const ranges = [];
  const period = selection.period;
  const formatRow = row => row.map((value,index) => value === '' || value == null ? ''
    : amountIndices.includes(index) ? money(Number(value)) : String(value));

  function wrapped(values, bold = false) {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(9);
    return values.map((value,index) => pdf.splitTextToSize(String(value ?? ''), sizes[index]-12));
  }

  function draw(cells, {background, foreground, bold = false} = {}) {
    const rowHeight = 12 + Math.max(1, ...cells.map(cell => cell.length))*line;
    if(background)pdf.setFillColor(...background).rect(edge, y, usable, rowHeight, 'F');
    pdf.setTextColor(...(foreground || [28,43,62]));
    pdf.setFont('helvetica', bold?'bold':'normal').setFontSize(9);
    cells.forEach((cell,index) => {
      const numeric = index === 0 || amountIndices.includes(index-1);
      if(cell.length)pdf.text(cell, numeric?lefts[index]+sizes[index]-6:lefts[index]+6, y+14,
        {align:numeric?'right':'left',lineHeightFactor:line/9});
    });
    pdf.setDrawColor(220,229,238).line(edge, y+rowHeight, width-edge, y+rowHeight);
    y += rowHeight;
  }

  function startPage() {
    pdf.setFillColor(17,41,68).rect(0, 0, width, 96, 'F');
    pdf.setTextColor(224,237,248).setFont('helvetica','normal').setFontSize(11);
    pdf.text(pdf.splitTextToSize(businessName || 'Nexus Suite',usable).slice(0,1),edge,29);
    pdf.setTextColor(255,255,255).setFont('helvetica','bold').setFontSize(23);
    pdf.text(selection.title,edge,58);
    pdf.setFont('helvetica','normal').setFontSize(10);
    pdf.text(period,edge,79);
    y = 114;
    if(!ranges.length){
      pdf.setTextColor(28,43,62).setFont('helvetica','bold').setFontSize(11);
      pdf.text(`Detalle del reporte · ${detail.length} registros`,edge,y+14);
      y += 28;
    }
    pageFirst = null;
    pageLast = null;
    draw(wrapped(columns,true),{background:[29,57,86],foreground:[255,255,255],bold:true});
  }

  function nextPage() {
    ranges.push([pageFirst,pageLast]);
    pdf.addPage();
    startPage();
  }

  startPage();
  detail.forEach((row,index) => {
    let cells = wrapped([index+1,...formatRow(row)]);
    const maxLines = Math.max(...cells.map(cell => cell.length));
    if(12 + maxLines*line > bottom-y && pageFirst !== null)nextPage();
    while(cells.some(cell => cell.length)){
      const capacity = Math.floor((bottom-y-12)/line);
      if(capacity<1){nextPage();continue;}
      draw(cells.map(cell => cell.slice(0,capacity)),{background:index%2?[243,247,251]:null});
      pageFirst ??= index+1;
      pageLast = index+1;
      cells = cells.map(cell => cell.slice(capacity));
      if(cells.some(cell => cell.length))nextPage();
    }
  });
  if(amountIndices.length){
    const cells = wrapped(['',...formatRow(totals)],true);
    const required = 30 + Math.max(...cells.map(cell=>cell.length))*line;
    if(bottom-y<required)nextPage();
    pdf.setTextColor(28,43,62).setFont('helvetica','bold').setFontSize(10);
    pdf.text('Totales del reporte',edge,y+14);
    y += 18;
    draw(cells,{background:[226,237,247],bold:true});
  }
  ranges.push([pageFirst,pageLast]);
  ranges.forEach(([first,last],index) => {
    pdf.setPage(index+1);
    pdf.setDrawColor(201,215,228).line(edge,height-50,width-edge,height-50);
    pdf.setTextColor(61,82,103).setFont('helvetica','normal').setFontSize(9);
    const recordRange = first===null ? 'Totales' : `Registros ${first}–${last} de ${detail.length}`;
    pdf.text(recordRange + ' · Generado ' + generated,edge,height-33);
    pdf.text(`Página ${index+1} de ${ranges.length}`, width-edge,height-33,{align:'right'});
  });
  return pdf;
}
