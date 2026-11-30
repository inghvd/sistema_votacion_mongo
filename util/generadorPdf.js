const PDFDocument = require('pdfkit');
const Movimiento = require('../models/Movimiento');
const COLOR = [225, 29, 72], GRIS = [110, 110, 110], NEGRO = [40, 40, 40], BORDE = [130, 130, 130];
const fmtCI = (v) => String(v == null ? '' : v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

module.exports = async function generarPDF(encargado, res) {
    let mov = null;
    try { if (encargado.movimientoId) mov = await Movimiento.findByPk(encargado.movimientoId); } catch (e) {}
    const doc = new PDFDocument({ size: 'A4', margins: { top: 40, bottom: 50, left: 40, right: 40 } });
    doc.pipe(res);
    const X = 40, W = doc.page.width - 80, adh = encargado.adherentes || [];
    const fecha = new Date().toLocaleDateString('es-PY');

    doc.fillColor(COLOR).fontSize(14).font('Helvetica-Bold')
        .text((mov ? mov.nombre : 'SISTEMA DE CANDIDATOS').toUpperCase(), X, 40, { width: W, align: 'center' });
    doc.moveDown(0.3).fontSize(9).fillColor(NEGRO)
        .text(((mov && mov.subtitulo) || 'ELECCIONES NACIONALES Y DEPARTAMENTALES') + ' - ' + fecha, X, doc.y, { width: W, align: 'center' });
    doc.moveDown(0.6).moveTo(X, doc.y).lineTo(X + W, doc.y).strokeColor(COLOR).lineWidth(1.2).stroke().moveDown(0.8);

    doc.fontSize(12).font('Helvetica-Bold').fillColor(NEGRO)
        .text('LISTA DE ADHERENTES', X, doc.y, { width: W, align: 'center' });
    doc.moveDown(0.8);

    doc.fontSize(9).font('Helvetica-Bold')
        .text('ENCARGADO: ' + (encargado.nombreCompleto || '-') + '     C.I. N°: ' + fmtCI(encargado.ci) + '     TELEFONO N°: ' + (encargado.telefono || '-'), X, doc.y, { width: W });
    doc.moveDown(0.4).font('Helvetica')
        .text('DPTO: ' + (encargado.departamento || '-') + '     DISTRITO: ' + (encargado.distrito || '-') + '     LOCAL: ' + (encargado.localVotacionEncargado || '-') + '     MESA N°: ' + (encargado.mesaEncargado || '-'), X, doc.y, { width: W });
    doc.moveDown(0.8);

    const cols = [
        { t: 'C.I. N°', w: 62 },
        { t: 'APELLIDOS Y NOMBRES', w: 148 },
        { t: 'DISTRITO', w: 72 },
        { t: 'LOCAL DE VOTACION', w: 118 },
        { t: 'TELEFONO', w: 65 },
        { t: 'MESA', w: 25 },
        { t: 'VOTO', w: 25 }
    ];

    const verticales = (y, h, color) => {
        let vx = X;
        for (let i = 0; i < cols.length - 1; i++) { vx += cols[i].w; doc.moveTo(vx, y).lineTo(vx, y + h).strokeColor(color).lineWidth(0.5).stroke(); }
    };

    const cabecera = () => {
        const y = doc.y; let cx = X;
        doc.rect(X, y, W, 20).fill(COLOR);
        cols.forEach((c, i) => { doc.fillColor('white').fontSize(7.5).font('Helvetica-Bold').text(c.t, cx + 3, y + 6, { width: c.w - 6, lineBreak: false, align: i >= 5 ? 'center' : 'left' }); cx += c.w; });
        verticales(y, 20, [255, 255, 255]);
        doc.rect(X, y, W, 20).strokeColor(BORDE).lineWidth(0.8).stroke();
        doc.y = y + 20;
    };

    cabecera();
    adh.forEach((a, idx) => {
        const cel = [fmtCI(a.ci), a.nombreCompleto || '', a.distrito || '', a.localVotacion || '', a.telefono || '', String(a.mesa == null ? '' : a.mesa), a.voto ? 'SI' : ''];
        doc.font('Helvetica').fontSize(7.2);
        const h = Math.max(16, Math.max(...cel.map((t, i) => doc.heightOfString(t, { width: cols[i].w - 6 }))) + 6);
        if (doc.y + h > doc.page.height - 70) { doc.addPage(); cabecera(); }
        const yy = doc.y;
        if (idx % 2 === 1) doc.rect(X, yy, W, h).fill([246, 240, 241]);
        let cx = X;
        cel.forEach((t, i) => { doc.fillColor(NEGRO).fontSize(7.2).font('Helvetica').text(t, cx + 3, yy + 4, { width: cols[i].w - 6, align: i >= 5 ? 'center' : 'left' }); cx += cols[i].w; });
        verticales(yy, h, BORDE);
        doc.rect(X, yy, W, h).strokeColor(BORDE).lineWidth(0.5).stroke();
        doc.y = yy + h;
    });

    const yT = doc.y + 8;
    doc.rect(X, yT, W, 22).fill([40, 40, 40]);
    doc.fillColor('white').fontSize(9.5).font('Helvetica-Bold')
        .text('TOTAL LISTA: ' + adh.length, X + 8, yT + 6, { width: W - 16, align: 'right' });
    doc.y = yT + 30;

    const r = doc.bufferedPageRange();
    for (let i = r.start; i < r.start + r.count; i++) {
        doc.switchToPage(i);
        doc.fontSize(7.5).fillColor(GRIS)
            .text((mov ? mov.nombre : '') + '  -  Generado el ' + fecha + '  -  Pagina ' + (i + 1) + ' de ' + r.count, X, doc.page.height - 45, { width: W, align: 'center' });
    }
    doc.end();
};
