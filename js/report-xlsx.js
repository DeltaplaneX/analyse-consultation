// Générateur XLSX professionnel — ExcelJS
(function() {
  'use strict';

  async function generate(data) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Analyse Consultation';
    wb.lastModifiedBy = 'Analyse Consultation';
    wb.created = new Date();
    wb.modified = new Date();

    const s = computeStats(data);

    // Styles
    const HDR = {
      font: { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Calibri' },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B82F6' } },
      alignment: { vertical: 'middle', horizontal: 'left', wrapText: true },
      border: { top: { style: 'thin', color: { argb: 'FF94A3B8' } }, bottom: { style: 'thin', color: { argb: 'FF94A3B8' } } }
    };
    const SECTION = {
      font: { bold: true, color: { argb: 'FF111827' }, size: 14, name: 'Calibri' },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } },
      alignment: { vertical: 'middle' }
    };
    const FILLS = {
      ecart: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } },
      partiel: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } },
      info: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } },
      conforme: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } },
      plus: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } }
    };

    // ═══ Onglet 1 : SYNTHESE ═══
    const ws1 = wb.addWorksheet('Synthese', { views: [{ state: 'frozen', ySplit: 3 }] });
    ws1.columns = [{ width: 30 }, { width: 15 }, { width: 50 }];
    ws1.mergeCells('A1:C1');
    ws1.getCell('A1').value = 'Analyse de Consultation - Synthese';
    ws1.getCell('A1').font = { bold: true, size: 18, color: { argb: 'FF111827' } };
    ws1.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
    ws1.getRow(1).height = 30;
    ws1.mergeCells('A2:C2');
    ws1.getCell('A2').value = 'CONFIDENTIEL - Genere localement le ' + new Date().toLocaleDateString('fr-FR');
    ws1.getCell('A2').font = { italic: true, color: { argb: 'FF94A3B8' }, size: 10 };
    ws1.getCell('A2').alignment = { horizontal: 'center' };
    ws1.addRow([]);
    applySectionRow(ws1, ws1.addRow(['Metriques cles', '', '']), SECTION);
    const metrics = [
      ['Ecarts majeurs', s.nbE, 'Exigences non couvertes'],
      ['Ecarts partiels', s.nbP, 'Exigences partiellement adressees'],
      ['Points mineurs', s.nbI, 'Points a preciser'],
      ['Conformites', s.nbC, 'Exigences satisfaites'],
      ['Plus-values', s.nbPV, 'Elements au-dela du CDC'],
      ['Taux de conformite', s.pct + '%', '']
    ];
    metrics.forEach(m => {
      const row = ws1.addRow(m);
      row.getCell(1).font = { bold: true };
      row.getCell(2).font = { bold: true, color: { argb: 'FF3B82F6' }, size: 12 };
      row.getCell(3).font = { color: { argb: 'FF64748B' } };
    });

    // ═══ Onglet 2 : ECARTS ═══
    if (data.ecarts?.length) {
      const ws2 = wb.addWorksheet('Ecarts', { views: [{ state: 'frozen', ySplit: 1 }] });
      ws2.columns = [
        { header: '#', key: 'id', width: 6 },
        { header: 'Severite', key: 'sev', width: 12 },
        { header: 'Categorie', key: 'cat', width: 18 },
        { header: 'Titre', key: 't', width: 40 },
        { header: 'Exigence CDC', key: 'cdc', width: 60 },
        { header: 'Reponse', key: 'rep', width: 60 },
        { header: 'Impact', key: 'impact', width: 50 },
        { header: 'Ref. CDC', key: 'rc', width: 20 },
        { header: 'Ref. Reponse', key: 'rr', width: 20 }
      ];
      applyHeaderStyle(ws2, HDR);
      data.ecarts.forEach(e => {
        const sev = severityLabel(e.severity);
        const row = ws2.addRow({
          id: e.id || '', sev, cat: e.category || '',
          t: e.title || '', cdc: e.cdc || '', rep: e.reponse || '',
          impact: e.impact || '', rc: e.refCdc || '', rr: e.refReponse || ''
        });
        row.alignment = { wrapText: true, vertical: 'top' };
        const fill = sev === 'ECART' ? FILLS.ecart : sev === 'PARTIEL' ? FILLS.partiel : FILLS.info;
        row.eachCell(c => { c.fill = fill; });
        row.getCell(2).font = { bold: true, color: { argb: sev === 'ECART' ? 'FFDC2626' : sev === 'PARTIEL' ? 'FFD97706' : 'FF64748B' } };
        row.height = 60;
      });
      ws2.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 9 } };
    }

    // ═══ Onglet 3 : CONFORMITES ═══
    if (data.conformites?.length) {
      const ws3 = wb.addWorksheet('Conformites', { views: [{ state: 'frozen', ySplit: 1 }] });
      ws3.columns = [
        { header: '#', key: 'id', width: 6 },
        { header: 'Categorie', key: 'cat', width: 18 },
        { header: 'Titre', key: 't', width: 45 },
        { header: 'Detail', key: 'd', width: 70 },
        { header: 'Mentions CDC', key: 'mcdc', width: 14 },
        { header: 'Mentions Rep.', key: 'mrep', width: 14 },
        { header: 'Ref. CDC', key: 'rc', width: 18 }
      ];
      applyHeaderStyle(ws3, HDR);
      data.conformites.forEach(cf => {
        const row = ws3.addRow({
          id: cf.id || '', cat: cf.category || '', t: cf.title || '', d: cf.detail || '',
          mcdc: cf.mentionsCdc || '', mrep: cf.mentionsResp || '', rc: cf.refCdc || ''
        });
        row.alignment = { wrapText: true, vertical: 'top' };
        row.eachCell(c => { c.fill = FILLS.conforme; });
      });
      ws3.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 7 } };
    }

    // ═══ Onglet 4 : PLUS-VALUES ═══
    if (data.plusValues?.length) {
      const ws4 = wb.addWorksheet('Plus-values', { views: [{ state: 'frozen', ySplit: 1 }] });
      ws4.columns = [
        { header: '#', key: 'id', width: 6 },
        { header: 'Titre', key: 't', width: 50 },
        { header: 'Description', key: 'd', width: 100 }
      ];
      applyHeaderStyle(ws4, HDR);
      data.plusValues.forEach((pv, i) => {
        const row = ws4.addRow({
          id: pv.id || 'PV' + (i + 1),
          t: pv.title || '',
          d: pv.description || pv.detail || ''
        });
        row.alignment = { wrapText: true, vertical: 'top' };
        row.eachCell(c => { c.fill = FILLS.plus; });
      });
    }

    // ═══ Onglet 5 : DOCUMENTS ═══
    if (data.documents?.length) {
      const ws5 = wb.addWorksheet('Documents');
      ws5.columns = [
        { header: 'Type', key: 'id', width: 8 },
        { header: 'Nom', key: 'name', width: 50 },
        { header: 'Role', key: 'role', width: 25 },
        { header: 'Pages', key: 'pages', width: 10 },
        { header: 'Description', key: 'desc', width: 50 }
      ];
      applyHeaderStyle(ws5, HDR);
      data.documents.forEach(d => ws5.addRow(d));
    }

    // ═══ Onglet 6 : BASES DOC ═══
    const b = data.basesDocumentaires;
    if (b) {
      const ws6 = wb.addWorksheet('Bases documentaires');
      ws6.columns = [{ width: 30 }, { width: 80 }];
      if (Array.isArray(b)) {
        ws6.getRow(1).values = ['Reference', 'Titre'];
        applyHeaderStyle(ws6, HDR);
        b.forEach(r => ws6.addRow([r.ref || '', r.titre || '']));
      } else {
        const blocks = [
          ['Normes CDC', b.cdcNormes],
          ['Normes Reponse', b.reponseNormes],
          ['Decrets CDC', b.cdcDecrets],
          ['Decrets Reponse', b.reponseDecrets],
          ['Termes techniques CDC', b.cdcTermes],
          ['Termes techniques Reponse', b.reponseTermes]
        ];
        blocks.forEach(([title, items]) => {
          if (!items?.length) return;
          const h = ws6.addRow([title + ' (' + items.length + ')', '']);
          h.getCell(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
          h.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B82F6' } };
          h.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B82F6' } };
          items.forEach(i => {
            const text = typeof i === 'string' ? i : (i.term || i.text || '');
            ws6.addRow(['  •', text]);
          });
          ws6.addRow([]);
        });
      }
    }

    // ═══ Onglet 7 : PRIX ═══
    const prix = data.prix;
    if (prix && (Array.isArray(prix) ? prix.length : true)) {
      const ws7 = wb.addWorksheet('Prix');
      if (Array.isArray(prix)) {
        ws7.columns = [
          { header: '#', key: 'id', width: 8 },
          { header: 'Montant', key: 'montant', width: 20 },
          { header: 'Contexte', key: 'contexte', width: 100 }
        ];
        applyHeaderStyle(ws7, HDR);
        prix.forEach(m => {
          const row = ws7.addRow(m);
          row.getCell(2).font = { bold: true, color: { argb: 'FF059669' } };
        });
      } else if (prix.parEngin) {
        ws7.columns = [
          { header: 'Engin', key: 'nom', width: 35 },
          { header: 'Prix HT', key: 'prix', width: 18 },
          { header: 'Jours', key: 'jours', width: 10 }
        ];
        applyHeaderStyle(ws7, HDR);
        prix.parEngin.forEach(e => {
          const row = ws7.addRow(e);
          row.getCell(2).numFmt = '#,##0 "EUR"';
          row.getCell(2).font = { bold: true };
        });
      }
    }

    // ═══ Onglet 8 : AI ═══
    const ai = data.aiAnalysis;
    if (ai?.text) {
      const ws8 = wb.addWorksheet('Analyse IA');
      ws8.columns = [{ width: 120 }];
      ws8.getCell('A1').value = 'Analyse IA enrichie';
      ws8.getCell('A1').font = { bold: true, size: 16 };
      ws8.getCell('A2').value = 'Fournisseur : ' + (ai.provider || 'inconnu');
      ws8.getCell('A2').font = { italic: true, color: { argb: 'FF64748B' } };
      ws8.addRow([]);
      ai.text.split('\n').forEach(line => {
        const row = ws8.addRow([line]);
        row.alignment = { wrapText: true };
      });
    }

    const buf = await wb.xlsx.writeBuffer();
    download(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'analyse-consultation.xlsx');
  }

  function applyHeaderStyle(ws, style) {
    ws.getRow(1).eachCell(c => {
      c.font = style.font; c.fill = style.fill;
      c.alignment = style.alignment; c.border = style.border;
    });
    ws.getRow(1).height = 24;
  }
  function applySectionRow(ws, row, style) {
    row.eachCell(c => { c.font = style.font; c.fill = style.fill; c.alignment = style.alignment; });
    row.height = 22;
  }
  function severityLabel(s) {
    if (s === 'ecart' || s === 'critique') return 'ECART';
    if (s === 'partiel' || s === 'majeur') return 'PARTIEL';
    return 'MINEUR';
  }
  function computeStats(d) {
    const e = d.ecarts || [], c = d.conformites || [], pv = d.plusValues || [];
    const nbE = e.filter(x => x.severity === 'ecart' || x.severity === 'critique').length;
    const nbP = e.filter(x => x.severity === 'partiel' || x.severity === 'majeur').length;
    const nbI = e.filter(x => x.severity === 'info' || x.severity === 'mineur').length;
    const total = nbE + nbP + nbI + c.length;
    return { nbE, nbP, nbI, nbC: c.length, nbPV: pv.length, pct: total ? Math.round(c.length / total * 100) : 0 };
  }
  function download(blob, name) {
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u; a.download = name;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(u);
  }

  window.ReportXLSX = { generate };
})();
