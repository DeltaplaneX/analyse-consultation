// Générateur de rapport DOCX professionnel
(function() {
  'use strict';

  async function generate(data) {
    const D = window.docx || docx;
    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, HeadingLevel, ShadingType, BorderStyle, PageBreak } = D;
    const dateStr = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
    const s = computeStats(data);
    const c = [];

    // PAGE DE GARDE
    c.push(emptyLine(10));
    c.push(new Paragraph({ children: [new TextRun({ text: 'Analyse de Consultation', bold: true, size: 64, font: 'Calibri', color: '111827' })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
    c.push(new Paragraph({ children: [new TextRun({ text: 'Rapport de conformite CDC / Reponse technique', size: 28, color: '64748B', font: 'Calibri' })], alignment: AlignmentType.CENTER, spacing: { after: 400 } }));
    c.push(new Paragraph({ children: [new TextRun({ text: dateStr, size: 24, color: '94A3B8', font: 'Calibri' })], alignment: AlignmentType.CENTER, spacing: { after: 400 } }));
    c.push(new Paragraph({ children: [new TextRun({ text: 'CONFIDENTIEL', bold: true, size: 28, color: 'EF4444', font: 'Calibri' })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
    c.push(new Paragraph({ children: [new TextRun({ text: 'Genere localement — Aucune donnee transmise sur le reseau', italics: true, size: 18, color: '94A3B8' })], alignment: AlignmentType.CENTER, spacing: { after: 400 } }));
    if (data.documents?.length) {
      c.push(p('Documents analyses :', true));
      data.documents.forEach(d => c.push(p('  • ' + (d.name || ''))));
    }
    c.push(new Paragraph({ children: [new PageBreak()] }));

    // 1. SYNTHESE
    c.push(h1('1. Synthese executive'));
    c.push(p('Cette analyse compare le Cahier des charges (CDC) a la reponse technique fournie par le prestataire, selon une checklist de conformite reglementaire et methodologique.'));
    c.push(emptyLine(1));
    c.push(metricTable([
      ['Ecarts majeurs', s.nbE, 'Exigences non couvertes par la reponse'],
      ['Ecarts partiels', s.nbP, 'Exigences partiellement adressees'],
      ['Points mineurs', s.nbI, 'Points a preciser au contrat'],
      ['Conformites', s.nbC, 'Exigences pleinement satisfaites'],
      ['Plus-values', s.nbPV, 'Elements apportes au-dela du CDC'],
      ['Taux de conformite', s.pct + '%', 'Pourcentage de points conformes']
    ]));

    // Points critiques
    const critiques = (data.ecarts || []).filter(e => e.severity === 'ecart' || e.severity === 'critique').slice(0, 5);
    if (critiques.length) {
      c.push(emptyLine(1));
      c.push(h2('Points critiques a retenir'));
      critiques.forEach(e => {
        c.push(p(`• ${e.id || ''} — ${e.title || ''}`, true));
        if (e.impact) c.push(p('  Impact : ' + e.impact));
      });
    }
    c.push(new Paragraph({ children: [new PageBreak()] }));

    // 2. DOCUMENTS
    c.push(h1('2. Documents sources'));
    const docs = data.documents || [];
    if (docs.length) {
      c.push(table(
        ['Type', 'Nom du fichier', 'Role', 'Pages'],
        docs.map(d => [d.id || '', d.name || '', d.role || '', String(d.pages || '?')])
      ));
    } else c.push(p('Aucun document analyse.'));
    c.push(new Paragraph({ children: [new PageBreak()] }));

    // 3. ECARTS
    c.push(h1('3. Ecarts identifies'));
    const ecarts = data.ecarts || [];
    if (!ecarts.length) {
      c.push(p('Aucun ecart identifie dans la reponse.', false, '22C55E'));
    } else {
      c.push(p(ecarts.length + ' ecart(s) identifie(s) par rapport aux exigences du CDC.'));
      c.push(emptyLine(1));
      // Tableau recap
      c.push(table(
        ['#', 'Severite', 'Categorie', 'Titre'],
        ecarts.map(e => [e.id || '', severityLabel(e.severity), e.category || '', e.title || ''])
      ));
      c.push(emptyLine(2));
      c.push(h2('Detail des ecarts'));
      ecarts.forEach(e => {
        const sev = severityLabel(e.severity);
        const color = sev === 'ECART' ? 'EF4444' : sev === 'PARTIEL' ? 'F59E0B' : '94A3B8';
        c.push(new Paragraph({
          children: [
            new TextRun({ text: '[' + sev + '] ', bold: true, color: color, size: 22 }),
            new TextRun({ text: (e.id || '') + ' — ' + (e.title || ''), bold: true, size: 22 })
          ],
          spacing: { before: 200, after: 100 }
        }));
        if (e.category) c.push(p('Categorie : ' + e.category, false, '94A3B8'));
        c.push(p('Exigence CDC : ', true));
        c.push(p('  ' + (e.cdc || '—')));
        c.push(p('Reponse : ', true));
        c.push(p('  ' + (e.reponse || '—')));
        if (e.impact) {
          c.push(p('Impact : ', true));
          c.push(p('  ' + e.impact));
        }
        c.push(p('Ref. CDC : ' + (e.refCdc || '—') + '  |  Ref. Reponse : ' + (e.refReponse || '—'), false, '94A3B8'));
      });
    }
    c.push(new Paragraph({ children: [new PageBreak()] }));

    // 4. CONFORMITES
    const confs = data.conformites || [];
    if (confs.length) {
      c.push(h1('4. Points de conformite'));
      c.push(p(confs.length + ' exigence(s) satisfaite(s) par la reponse.'));
      confs.forEach(cf => {
        c.push(new Paragraph({
          children: [new TextRun({ text: '✓ ' + (cf.title || ''), bold: true, color: '22C55E', size: 22 })],
          spacing: { before: 150, after: 50 }
        }));
        if (cf.category) c.push(p('Categorie : ' + cf.category, false, '94A3B8'));
        if (cf.detail) c.push(p('  ' + cf.detail));
        if (cf.refCdc) c.push(p('Ref : ' + cf.refCdc, false, '94A3B8'));
      });
      c.push(new Paragraph({ children: [new PageBreak()] }));
    }

    // 5. PLUS-VALUES
    const pv = data.plusValues || [];
    if (pv.length) {
      c.push(h1('5. Plus-values identifiees'));
      c.push(p(pv.length + ' element(s) apporte(s) par le prestataire au-dela du CDC.'));
      pv.forEach((v, i) => {
        c.push(new Paragraph({
          children: [new TextRun({ text: '★ ' + (v.title || 'Plus-value ' + (i + 1)), bold: true, color: '3B82F6', size: 22 })],
          spacing: { before: 150, after: 50 }
        }));
        if (v.description || v.detail) c.push(p('  ' + (v.description || v.detail)));
      });
      c.push(new Paragraph({ children: [new PageBreak()] }));
    }

    // 6. BASES DOCUMENTAIRES
    const b = data.basesDocumentaires;
    if (b) {
      c.push(h1('6. Bases documentaires'));
      if (Array.isArray(b)) {
        c.push(table(
          ['Reference', 'Titre', 'Editeur', 'Usage'],
          b.map(r => [r.ref || '', r.titre || '', r.editeur || '', r.usage || ''])
        ));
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
          c.push(h2(title + ' (' + items.length + ')'));
          items.forEach(i => {
            const text = typeof i === 'string' ? i : (i.term || i.text || JSON.stringify(i));
            c.push(p('  • ' + text));
          });
        });
      }
      c.push(new Paragraph({ children: [new PageBreak()] }));
    }

    // 7. PRIX
    const prix = data.prix;
    if (prix && (Array.isArray(prix) ? prix.length : true)) {
      c.push(h1('7. Analyse financiere'));
      if (Array.isArray(prix)) {
        c.push(p(prix.length + ' montant(s) identifie(s) dans les documents.'));
        c.push(table(
          ['#', 'Montant', 'Contexte'],
          prix.map(m => [m.id || '', m.montant || '', (m.contexte || '').slice(0, 100)])
        ));
      } else if (prix.parEngin) {
        c.push(table(
          ['Engin', 'Prix HT', 'Jours'],
          prix.parEngin.map(e => [e.nom || '', fmt(e.prix) + ' EUR', (e.jours || '') + 'j'])
        ));
      }
      c.push(new Paragraph({ children: [new PageBreak()] }));
    }

    // 8. AI
    const ai = data.aiAnalysis;
    if (ai?.text) {
      c.push(h1('8. Analyse IA enrichie'));
      c.push(p('Fournisseur : ' + (ai.provider || 'inconnu'), false, '94A3B8'));
      c.push(emptyLine(1));
      ai.text.split('\n').forEach(line => c.push(p(line || ' ')));
    }

    // Footer
    c.push(emptyLine(2));
    c.push(new Paragraph({
      children: [new TextRun({ text: 'Document genere localement — CONFIDENTIEL — Aucune donnee transmise sur le reseau', italics: true, size: 16, color: '94A3B8' })],
      alignment: AlignmentType.CENTER
    }));

    const d = new Document({
      creator: 'Analyse Consultation',
      title: 'Rapport d\'analyse de consultation',
      styles: {
        default: { document: { run: { font: 'Calibri', size: 20 } } }
      },
      sections: [{ children: c }]
    });

    const blob = await Packer.toBlob(d);
    download(blob, 'rapport-analyse-consultation.docx');
  }

  // Helpers docx
  function p(text, bold, color) {
    const D = window.docx || docx;
    return new D.Paragraph({
      children: [new D.TextRun({ text: text || '', size: 20, bold: !!bold, color: color || '000000', font: 'Calibri' })],
      spacing: { after: 80 }
    });
  }
  function emptyLine(n) {
    const D = window.docx || docx;
    return new D.Paragraph({ children: [new D.TextRun({ text: '' })], spacing: { after: n * 100 } });
  }
  function h1(text) {
    const D = window.docx || docx;
    return new D.Paragraph({
      children: [new D.TextRun({ text, bold: true, size: 32, color: '111827', font: 'Calibri' })],
      spacing: { before: 400, after: 200 },
      border: { bottom: { color: '3B82F6', size: 12, style: D.BorderStyle.SINGLE, space: 1 } }
    });
  }
  function h2(text) {
    const D = window.docx || docx;
    return new D.Paragraph({
      children: [new D.TextRun({ text, bold: true, size: 24, color: '3B82F6', font: 'Calibri' })],
      spacing: { before: 300, after: 150 }
    });
  }
  function table(headers, rows) {
    const D = window.docx || docx;
    const headRow = new D.TableRow({
      tableHeader: true,
      children: headers.map(t => new D.TableCell({
        children: [new D.Paragraph({ children: [new D.TextRun({ text: t, bold: true, color: 'FFFFFF', size: 18, font: 'Calibri' })] })],
        shading: { type: D.ShadingType.SOLID, color: '3B82F6' }
      }))
    });
    const bodyRows = rows.map(r => new D.TableRow({
      children: r.map(cell => new D.TableCell({
        children: [new D.Paragraph({ children: [new D.TextRun({ text: String(cell == null ? '' : cell), size: 18, font: 'Calibri' })] })]
      }))
    }));
    return new D.Table({ rows: [headRow, ...bodyRows], width: { size: 100, type: D.WidthType.PERCENTAGE } });
  }
  function metricTable(rows) {
    const D = window.docx || docx;
    return new D.Table({
      rows: rows.map(([label, value, desc]) => new D.TableRow({
        children: [
          new D.TableCell({
            children: [new D.Paragraph({ children: [new D.TextRun({ text: label, bold: true, size: 20 })] })],
            width: { size: 30, type: D.WidthType.PERCENTAGE }
          }),
          new D.TableCell({
            children: [new D.Paragraph({ children: [new D.TextRun({ text: String(value), bold: true, color: '3B82F6', size: 24 })] })],
            width: { size: 15, type: D.WidthType.PERCENTAGE }
          }),
          new D.TableCell({
            children: [new D.Paragraph({ children: [new D.TextRun({ text: desc || '', color: '64748B', size: 18 })] })]
          })
        ]
      })),
      width: { size: 100, type: D.WidthType.PERCENTAGE }
    });
  }

  function severityLabel(s) {
    if (s === 'ecart' || s === 'critique') return 'ECART';
    if (s === 'partiel' || s === 'majeur') return 'PARTIEL';
    return 'MINEUR';
  }
  function fmt(n) { return n != null ? Number(n).toLocaleString('fr-FR') : '-'; }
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

  window.ReportDOCX = { generate };
})();
