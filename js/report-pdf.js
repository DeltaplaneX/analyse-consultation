// Générateur PDF professionnel — jsPDF + autoTable
(function() {
  'use strict';

  const C = {
    primary: [59, 130, 246], dark: [17, 24, 39], muted: [100, 116, 139],
    red: [239, 68, 68], yellow: [245, 158, 11], green: [34, 197, 94],
    blue: [59, 130, 246], gray: [148, 163, 184], light: [241, 245, 249]
  };

  function generate(data) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const stats = computeStats(data);

    renderCoverPage(doc, data, W, H);
    renderTableOfContents(doc, data, W);
    renderExecutiveSummary(doc, data, stats, W);
    renderDocumentsSection(doc, data, W);
    renderEcartsSection(doc, data, W, H);
    renderConformitesSection(doc, data, W);
    renderPlusValuesSection(doc, data, W);
    renderBasesSection(doc, data, W);
    renderPrixSection(doc, data, W);
    renderAISection(doc, data, W);
    renderFooters(doc, W, H);
    doc.save('rapport-analyse-consultation.pdf');
  }

  function renderCoverPage(doc, data, W, H) {
    doc.setFillColor(...C.dark);
    doc.rect(0, 0, W, H, 'F');
    doc.setFillColor(...C.primary);
    doc.rect(0, 60, W, 2, 'F');
    doc.rect(0, 95, W, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(32);
    doc.setFont('helvetica', 'bold');
    doc.text('Analyse de', W / 2, 80, { align: 'center' });
    doc.text('Consultation', W / 2, 92, { align: 'center' });
    doc.setFontSize(14);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...C.gray);
    doc.text('Rapport de conformite CDC / Reponse technique', W / 2, 108, { align: 'center' });
    doc.setFontSize(11);
    doc.text(new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }), W / 2, 125, { align: 'center' });
    doc.setFillColor(127, 29, 29);
    doc.roundedRect(W / 2 - 35, 140, 70, 14, 4, 4, 'F');
    doc.setTextColor(252, 165, 165);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('CONFIDENTIEL', W / 2, 149, { align: 'center' });
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...C.gray);
    doc.text('Genere localement — Aucune donnee transmise sur le reseau', W / 2, 165, { align: 'center' });
    if (data.documents && data.documents.length) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(200, 200, 200);
      doc.text('Documents analyses :', W / 2, 185, { align: 'center' });
      data.documents.forEach((d, i) => {
        doc.setFontSize(9);
        doc.text('• ' + (d.name || ''), W / 2, 193 + i * 6, { align: 'center' });
      });
    }
  }

  function renderTableOfContents(doc, data, W) {
    doc.addPage();
    addPageTitle(doc, 'Table des matieres', 20);
    const items = [
      ['1.', 'Synthese executive', '3'],
      ['2.', 'Documents sources', '4'],
      ['3.', 'Ecarts identifies', '5']
    ];
    if (data.conformites?.length) items.push(['4.', 'Points de conformite', '-']);
    if (data.plusValues?.length) items.push(['5.', 'Plus-values', '-']);
    if (data.basesDocumentaires) items.push(['6.', 'Bases documentaires', '-']);
    if (data.prix) items.push(['7.', 'Analyse financiere', '-']);
    if (data.aiAnalysis) items.push(['8.', 'Analyse IA enrichie', '-']);
    doc.autoTable({
      startY: 40, body: items, theme: 'plain', bodyStyles: { fontSize: 11 },
      columnStyles: {
        0: { cellWidth: 15, fontStyle: 'bold', textColor: C.primary },
        1: { cellWidth: 130 },
        2: { cellWidth: 20, halign: 'right', textColor: C.muted }
      },
      margin: { left: 25, right: 25 }
    });
  }

  function renderExecutiveSummary(doc, data, stats, W) {
    doc.addPage();
    addPageTitle(doc, '1. Synthese executive', 20);
    const cards = [
      { label: 'Ecarts majeurs', value: stats.nbE, color: C.red },
      { label: 'Ecarts partiels', value: stats.nbP, color: C.yellow },
      { label: 'Points mineurs', value: stats.nbI, color: C.gray },
      { label: 'Conformites', value: stats.nbC, color: C.green },
      { label: 'Plus-values', value: stats.nbPV, color: C.blue },
      { label: 'Taux conformite', value: stats.pct + '%', color: C.primary }
    ];
    const cardW = 28, cardH = 22, gap = 3;
    const totalW = cards.length * cardW + (cards.length - 1) * gap;
    const startX = (W - totalW) / 2;
    cards.forEach((card, i) => {
      const x = startX + i * (cardW + gap);
      doc.setFillColor(...C.light);
      doc.roundedRect(x, 40, cardW, cardH, 2, 2, 'F');
      doc.setDrawColor(...card.color);
      doc.setLineWidth(0.5);
      doc.line(x, 40, x + cardW, 40);
      doc.setTextColor(...card.color);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(String(card.value), x + cardW / 2, 52, { align: 'center' });
      doc.setFontSize(7);
      doc.setTextColor(...C.muted);
      doc.setFont('helvetica', 'normal');
      doc.text(card.label, x + cardW / 2, 58, { align: 'center' });
    });
    let y = 75;
    doc.setFontSize(10);
    doc.setTextColor(...C.dark);
    doc.setFont('helvetica', 'bold');
    doc.text('Taux de conformite global', 20, y);
    y += 6;
    const barW = W - 40, barH = 8;
    doc.setFillColor(230, 230, 230);
    doc.rect(20, y, barW, barH, 'F');
    const pct = parseInt(stats.pct) || 0;
    doc.setFillColor(...(pct >= 70 ? C.green : pct >= 40 ? C.yellow : C.red));
    doc.rect(20, y, barW * pct / 100, barH, 'F');
    doc.setFontSize(9);
    doc.setTextColor(...C.muted);
    doc.text(stats.nbC + ' conformites sur ' + (stats.nbC + stats.nbE + stats.nbP + stats.nbI) + ' points verifies', 20, y + 14);
    y += 24;
    doc.setFontSize(11);
    doc.setTextColor(...C.dark);
    doc.setFont('helvetica', 'bold');
    doc.text('Points critiques a retenir', 20, y);
    y += 6;
    const critiques = (data.ecarts || []).filter(e => e.severity === 'ecart' || e.severity === 'critique').slice(0, 5);
    if (critiques.length === 0) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(...C.green);
      doc.text('Aucun ecart critique identifie.', 20, y);
    } else {
      doc.autoTable({
        startY: y,
        head: [['#', 'Titre', 'Impact']],
        body: critiques.map(e => [e.id || '', trunc(e.title || '', 60), trunc(e.impact || '', 80)]),
        theme: 'grid',
        headStyles: { fillColor: C.red, fontSize: 9 },
        bodyStyles: { fontSize: 8 },
        columnStyles: { 0: { cellWidth: 12 }, 1: { cellWidth: 70 } },
        margin: { left: 20, right: 20 }
      });
    }
  }

  function renderDocumentsSection(doc, data, W) {
    doc.addPage();
    addPageTitle(doc, '2. Documents sources', 20);
    const docs = data.documents || [];
    if (!docs.length) {
      doc.setFontSize(10);
      doc.setTextColor(...C.muted);
      doc.text('Aucun document analyse.', 20, 40);
      return;
    }
    doc.autoTable({
      startY: 40,
      head: [['Type', 'Nom du fichier', 'Role', 'Pages', 'Description']],
      body: docs.map(d => [d.id || '-', d.name || '', d.role || '', d.pages || '?', d.desc || '']),
      theme: 'grid',
      headStyles: { fillColor: C.primary, fontSize: 9 },
      bodyStyles: { fontSize: 8 },
      columnStyles: { 0: { cellWidth: 15, fontStyle: 'bold' }, 3: { cellWidth: 15, halign: 'center' } },
      margin: { left: 20, right: 20 }
    });
  }

  function renderEcartsSection(doc, data, W, H) {
    doc.addPage();
    addPageTitle(doc, '3. Ecarts identifies', 20);
    const ecarts = data.ecarts || [];
    if (!ecarts.length) {
      doc.setFontSize(10);
      doc.setTextColor(...C.green);
      doc.text('Aucun ecart identifie dans la reponse.', 20, 40);
      return;
    }
    doc.autoTable({
      startY: 40,
      head: [['#', 'Severite', 'Categorie', 'Titre', 'Impact']],
      body: ecarts.map(e => [e.id || '-', severityLabel(e.severity), e.category || '', trunc(e.title || '', 50), trunc(e.impact || '', 60)]),
      theme: 'grid',
      headStyles: { fillColor: C.primary, fontSize: 8 },
      bodyStyles: { fontSize: 7 },
      columnStyles: { 0: { cellWidth: 10 }, 1: { cellWidth: 18 }, 2: { cellWidth: 22 }, 3: { cellWidth: 55 }, 4: { cellWidth: 65 } },
      didParseCell: function(dt) {
        if (dt.section === 'body' && dt.column.index === 1) {
          const v = dt.cell.raw;
          dt.cell.styles.fontStyle = 'bold';
          dt.cell.styles.textColor = v === 'ECART' ? C.red : v === 'PARTIEL' ? C.yellow : C.gray;
        }
      },
      margin: { left: 20, right: 20 }
    });
    doc.addPage();
    addPageTitle(doc, 'Detail des ecarts', 20);
    let y = 40;
    ecarts.forEach((e, idx) => {
      if (y > H - 60) { doc.addPage(); y = 20; }
      const sev = severityLabel(e.severity);
      const color = sev === 'ECART' ? C.red : sev === 'PARTIEL' ? C.yellow : C.gray;
      doc.setFillColor(...color);
      doc.rect(20, y, 2, 6, 'F');
      doc.setFontSize(11);
      doc.setTextColor(...C.dark);
      doc.setFont('helvetica', 'bold');
      doc.text((e.id || '#' + (idx + 1)) + ' — ' + (e.title || ''), 26, y + 4);
      doc.setFontSize(7);
      doc.setFillColor(...color);
      doc.roundedRect(W - 40, y - 1, 22, 6, 2, 2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.text(sev, W - 29, y + 3, { align: 'center' });
      if (e.category) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(...C.muted);
        doc.text(e.category, 26, y + 10);
      }
      y += 14;
      doc.autoTable({
        startY: y,
        body: [
          ['Exigence CDC', e.cdc || '—'],
          ['Reponse', e.reponse || '—'],
          ['Impact', e.impact || '—'],
          ['References', 'CDC : ' + (e.refCdc || '—') + '  |  Reponse : ' + (e.refReponse || '—')]
        ],
        theme: 'plain',
        bodyStyles: { fontSize: 8, cellPadding: 3 },
        columnStyles: { 0: { cellWidth: 30, fontStyle: 'bold', textColor: C.muted, valign: 'top' }, 1: { valign: 'top' } },
        margin: { left: 26, right: 20 }
      });
      y = doc.lastAutoTable.finalY + 8;
    });
  }

  function renderConformitesSection(doc, data, W) {
    const confs = data.conformites || [];
    if (!confs.length) return;
    doc.addPage();
    addPageTitle(doc, '4. Points de conformite', 20);
    doc.setFontSize(10);
    doc.setTextColor(...C.muted);
    doc.text(confs.length + ' exigences satisfaites par la reponse.', 20, 32);
    doc.autoTable({
      startY: 40,
      head: [['#', 'Categorie', 'Titre', 'Detail', 'Ref']],
      body: confs.map(c => [c.id || '-', c.category || '', trunc(c.title || '', 45), trunc(c.detail || '', 80), c.refCdc || '']),
      theme: 'grid',
      headStyles: { fillColor: C.green, fontSize: 9 },
      bodyStyles: { fontSize: 7 },
      columnStyles: { 0: { cellWidth: 12 }, 1: { cellWidth: 22 }, 2: { cellWidth: 50 } },
      margin: { left: 20, right: 20 }
    });
  }

  function renderPlusValuesSection(doc, data, W) {
    const pv = data.plusValues || [];
    if (!pv.length) return;
    doc.addPage();
    addPageTitle(doc, '5. Plus-values identifiees', 20);
    doc.setFontSize(10);
    doc.setTextColor(...C.muted);
    doc.text(pv.length + ' elements apportes par le prestataire au-dela du CDC.', 20, 32);
    doc.autoTable({
      startY: 40,
      head: [['#', 'Titre', 'Description']],
      body: pv.map((p, i) => [p.id || 'PV' + (i + 1), trunc(p.title || '', 50), trunc(p.description || p.detail || '', 120)]),
      theme: 'grid',
      headStyles: { fillColor: C.blue, fontSize: 9 },
      bodyStyles: { fontSize: 8 },
      columnStyles: { 0: { cellWidth: 15, fontStyle: 'bold' }, 1: { cellWidth: 55 } },
      margin: { left: 20, right: 20 }
    });
  }

  function renderBasesSection(doc, data, W) {
    const b = data.basesDocumentaires;
    if (!b) return;
    doc.addPage();
    addPageTitle(doc, '6. Bases documentaires', 20);
    let y = 40;
    if (Array.isArray(b)) {
      doc.autoTable({
        startY: y,
        head: [['Reference', 'Titre', 'Editeur', 'Usage']],
        body: b.map(r => [r.ref || '', r.titre || '', r.editeur || '', r.usage || '']),
        theme: 'grid',
        headStyles: { fillColor: C.primary, fontSize: 9 },
        bodyStyles: { fontSize: 8 },
        margin: { left: 20, right: 20 }
      });
    } else {
      const blocks = [
        ['Normes referencees dans le CDC', b.cdcNormes],
        ['Normes referencees dans la reponse', b.reponseNormes],
        ['Decrets CDC', b.cdcDecrets],
        ['Decrets Reponse', b.reponseDecrets],
        ['Termes techniques CDC', b.cdcTermes],
        ['Termes techniques Reponse', b.reponseTermes]
      ];
      const H = doc.internal.pageSize.getHeight();
      blocks.forEach(([title, items]) => {
        if (!items || !items.length) return;
        if (y > H - 40) { doc.addPage(); addPageTitle(doc, '6. Bases documentaires (suite)', 20); y = 40; }
        doc.setFontSize(10);
        doc.setTextColor(...C.dark);
        doc.setFont('helvetica', 'bold');
        doc.text(title + ' (' + items.length + ')', 20, y);
        y += 5;
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...C.muted);
        const text = items.map(i => typeof i === 'string' ? i : (i.term || i.text || JSON.stringify(i))).join(' • ');
        const lines = doc.splitTextToSize(text, W - 40);
        for (let i = 0; i < lines.length; i++) {
          if (y > H - 20) { doc.addPage(); addPageTitle(doc, '6. Bases documentaires (suite)', 20); y = 40; doc.setFontSize(8); doc.setTextColor(...C.muted); }
          doc.text(lines[i], 20, y);
          y += 4;
        }
        y += 6;
      });
    }
  }

  function renderPrixSection(doc, data, W) {
    const p = data.prix;
    if (!p || (Array.isArray(p) && !p.length)) return;
    doc.addPage();
    addPageTitle(doc, '7. Analyse financiere', 20);
    if (Array.isArray(p)) {
      doc.autoTable({
        startY: 40,
        head: [['#', 'Montant', 'Contexte']],
        body: p.map(m => [m.id || '', m.montant || '', trunc(m.contexte || '', 120)]),
        theme: 'grid',
        headStyles: { fillColor: C.primary, fontSize: 9 },
        bodyStyles: { fontSize: 8 },
        columnStyles: { 0: { cellWidth: 12 }, 1: { cellWidth: 30, fontStyle: 'bold', textColor: C.green } },
        margin: { left: 20, right: 20 }
      });
    } else if (p.parEngin) {
      doc.autoTable({
        startY: 40,
        head: [['Engin', 'Prix HT', 'Jours']],
        body: p.parEngin.map(e => [e.nom || '', fmt(e.prix) + ' EUR', (e.jours || '') + 'j']),
        theme: 'grid',
        headStyles: { fillColor: C.primary, fontSize: 9 },
        bodyStyles: { fontSize: 9 },
        margin: { left: 20, right: 20 }
      });
    }
  }

  function renderAISection(doc, data, W) {
    const ai = data.aiAnalysis;
    if (!ai || !ai.text) return;
    const H = doc.internal.pageSize.getHeight();
    doc.addPage();
    addPageTitle(doc, '8. Analyse IA enrichie', 20);
    doc.setFontSize(9);
    doc.setTextColor(...C.muted);
    doc.text('Fournisseur : ' + (ai.provider || 'inconnu'), 20, 32);
    doc.setFontSize(10);
    doc.setTextColor(...C.dark);
    const lines = doc.splitTextToSize(ai.text, W - 40);
    const lineHeight = 4.5;
    const bottomMargin = 20;
    let y = 42;
    for (let i = 0; i < lines.length; i++) {
      if (y > H - bottomMargin) {
        doc.addPage();
        addPageTitle(doc, '8. Analyse IA (suite)', 20);
        y = 32;
        doc.setFontSize(10);
        doc.setTextColor(...C.dark);
      }
      doc.text(lines[i], 20, y);
      y += lineHeight;
    }
  }

  function renderFooters(doc, W, H) {
    const total = doc.internal.getNumberOfPages();
    for (let i = 2; i <= total; i++) {
      doc.setPage(i);
      doc.setFontSize(7);
      doc.setTextColor(...C.muted);
      doc.setFont('helvetica', 'normal');
      doc.text('CONFIDENTIEL — Document genere localement', 20, H - 8);
      doc.text('Page ' + (i - 1) + ' / ' + (total - 1), W - 20, H - 8, { align: 'right' });
      doc.setDrawColor(...C.primary);
      doc.setLineWidth(0.3);
      doc.line(20, H - 12, W - 20, H - 12);
    }
  }

  function addPageTitle(doc, title, y) {
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...C.dark);
    doc.text(title, 20, y);
    doc.setDrawColor(...C.primary);
    doc.setLineWidth(0.8);
    doc.line(20, y + 3, 80, y + 3);
  }
  function severityLabel(s) {
    if (s === 'ecart' || s === 'critique') return 'ECART';
    if (s === 'partiel' || s === 'majeur') return 'PARTIEL';
    return 'MINEUR';
  }
  function trunc(s, m) { return !s ? '' : (s.length > m ? s.slice(0, m) + '…' : s); }
  function fmt(n) { return n != null ? Number(n).toLocaleString('fr-FR') : '-'; }
  function computeStats(d) {
    const e = d.ecarts || [], c = d.conformites || [], pv = d.plusValues || [];
    const nbE = e.filter(x => x.severity === 'ecart' || x.severity === 'critique').length;
    const nbP = e.filter(x => x.severity === 'partiel' || x.severity === 'majeur').length;
    const nbI = e.filter(x => x.severity === 'info' || x.severity === 'mineur').length;
    const total = nbE + nbP + nbI + c.length;
    return { nbE, nbP, nbI, nbC: c.length, nbPV: pv.length, pct: total ? Math.round(c.length / total * 100) : 0 };
  }

  window.ReportPDF = { generate };
})();
