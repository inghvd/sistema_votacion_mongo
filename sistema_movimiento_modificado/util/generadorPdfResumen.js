const PDFDocument = require('pdfkit');

const COLOR = [225, 29, 72];
const GRIS = [110, 110, 110];
const NEGRO = [40, 40, 40];

module.exports = async function generarPdfResumen(reportData, opts, res) {
    opts = opts || {};
    const doc = new PDFDocument({ size: 'A4', margins: { top: 40, bottom: 50, left: 40, right: 40 } });
    doc.pipe(res);

    const X = 40;
    const W = doc.page.width - 80;
    const fecha = new Date().toLocaleDateString('es-PY');

    doc.fillColor(COLOR).fontSize(15).font('Helvetica-Bold')
        .text(opts.movimientoNombre || 'SISTEMA DE CANDIDATOS', X, 40, { width: W, align: 'center' });
    doc.moveDown(0.3).fontSize(8.5).fillColor(GRIS)
        .text('ELECCIONES NACIONALES Y DEPARTAMENTALES', X, doc.y, { width: W, align: 'center' });
    doc.moveDown(0.5);
    doc.moveTo(X, doc.y).lineTo(X + W, doc.y).strokeColor(COLOR).lineWidth(1.4).stroke();
    doc.moveDown(0.8);

    doc.fillColor(NEGRO).fontSize(12).font('Helvetica-Bold')
        .text('REPORTE GENERAL DE LISTAS', X, doc.y, { width: W, align: 'center' });
    doc.moveDown(0.8);

    const cols = [
        { t: 'C.I. N°', w: 80 },
        { t: 'NOMBRE DEL ENCARGADO', w: 215 },
        { t: 'PROPIETARIO', w: 120 },
        { t: 'N° ADHERENTES', w: 100 }
    ];

    function encabezadoTabla() {
        const y = doc.y;
        doc.rect(X, y, W, 18).fill(COLOR);
        let cx = X;
        cols.forEach((c, i) => {
            doc.fillColor('white').fontSize(8).font('Helvetica-Bold')
                .text(c.t, cx + 4, y + 5, { width: c.w - 8, lineBreak: false, align: i === 3 ? 'center' : 'left' });
            cx += c.w;
        });
        doc.y = y + 18;
    }

    encabezadoTabla();

    let totalAdherentes = 0;
    (reportData || []).forEach((r, idx) => {
        const n = Number(r.get('totalAdherentes') || 0);
        totalAdherentes += n;
        const celdas = [r.ci || '', r.nombreCompleto || '', (r.Usuario && r.Usuario.username) || opts.username || '', String(n)];
        doc.font('Helvetica').fontSize(8.5);
        const altos = celdas.map((t, i) => doc.heightOfString(t, { width: cols[i].w - 8 }));
        const h = Math.max(18, Math.max(...altos) + 8);

        if (doc.y + h > doc.page.height - 60) {
            doc.addPage();
            encabezadoTabla();
        }

        const yy = doc.y;
        if (idx % 2 === 1) doc.rect(X, yy, W, h).fill([246, 240, 241]);

        let cx = X;
        celdas.forEach((t, i) => {
            doc.fillColor(NEGRO).fontSize(8.5).font('Helvetica')
                .text(t, cx + 4, yy + 5, { width: cols[i].w - 8, align: i === 3 ? 'center' : 'left' });
            cx += cols[i].w;
        });
        doc.y = yy + h;
        doc.moveTo(X, doc.y).lineTo(X + W, doc.y).strokeColor([220, 220, 220]).lineWidth(0.5).stroke();
    });

    const yy = doc.y + 6;
    doc.rect(X, yy, W, 22).fill([40, 40, 40]);
    doc.fillColor('white').fontSize(9).font('Helvetica-Bold')
        .text('TOTAL DE LISTAS: ' + (reportData || []).length, X + 8, yy + 6, { width: W / 2 - 8 });
    doc.text('TOTAL DE ADHERENTES: ' + totalAdherentes, X + W / 2, yy + 6, { width: W / 2 - 8, align: 'right' });
    doc.y = yy + 30;

    const rango = doc.bufferedPageRange();
    for (let i = rango.start; i < rango.start + rango.count; i++) {
        doc.switchToPage(i);
        doc.fontSize(7.5).fillColor(GRIS)
            .text('Generado el ' + fecha + '  -  Pagina ' + (i + 1) + ' de ' + rango.count, X, doc.page.height - 45, { width: W, align: 'center' });
    }
    doc.end();
};
