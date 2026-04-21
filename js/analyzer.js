/**
 * Analyzer - Rule-based consultation analysis module
 * Parses document sections, extracts key terms, and performs
 * gap analysis between a CDC (Cahier des Charges) and a Response.
 */
(function () {
  'use strict';

  // ── Section Parsing ──────────────────────────────────────────────

  /**
   * Parse document text into numbered sections.
   * Recognizes patterns like "1 -", "4-1", "4.1", "Etape 1", "Article 3", etc.
   * @param {string} text - Full document text
   * @returns {Array<{id: string, title: string, content: string}>}
   */
  function parseSections(text) {
    if (!text) return [];

    var lines = text.split('\n');
    var sections = [];
    var current = null;

    // Patterns for section headers
    var sectionPatterns = [
      /^(\d+)\s*[-.:]\s*(.+)/,              // "1 - Objet" or "1. Objet"
      /^(\d+[-_.]\d+)\s*[-.:]\s*(.+)/,      // "4-1 Domaine" or "4.1 Domaine"
      /^(\d+[-_.]\d+[-_.]\d+)\s*[-.:]\s*(.+)/, // "4.1.2 Sous-section"
      /^(?:Etape|ETAPE|Phase|PHASE)\s+(\d+)\s*[-.:]\s*(.+)/i, // "Etape 1 - ..."
      /^(?:Article|ARTICLE|Chapitre|CHAPITRE)\s+(\d+)\s*[-.:]\s*(.+)/i, // "Article 3 - ..."
      /^(?:Lot|LOT)\s+(\d+)\s*[-.:]\s*(.+)/i // "Lot 2 - ..."
    ];

    lines.forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) return;

      var matched = false;
      for (var i = 0; i < sectionPatterns.length; i++) {
        var m = trimmed.match(sectionPatterns[i]);
        if (m) {
          if (current) {
            sections.push(current);
          }
          current = {
            id: m[1].trim(),
            title: m[2].trim(),
            content: ''
          };
          matched = true;
          break;
        }
      }

      if (!matched && current) {
        current.content += (current.content ? '\n' : '') + trimmed;
      }
    });

    if (current) {
      sections.push(current);
    }

    return sections;
  }

  // ── Key Term Extraction ──────────────────────────────────────────

  /**
   * Extract key terms from text: norms, decrees, financial amounts, technical terms.
   * @param {string} text
   * @returns {{normes: string[], decrets: string[], montants: string[], termesTechniques: string[]}}
   */
  function extractKeyTerms(text) {
    if (!text) return { normes: [], decrets: [], montants: [], termesTechniques: [] };

    var upper = text.toUpperCase();

    // ISO / NF / EN / FEM norms
    var normPattern = /(?:ISO|NF|EN|FEM|AFNOR|CEI|IEC)\s*[\w\s]*\d[\d\-.:\/]*/gi;
    var normMatches = text.match(normPattern) || [];
    var normes = _unique(normMatches.map(function (n) { return n.trim(); }));

    // Decrees, arretes, circulaires
    var decretPattern = /(?:D[eE]cret|Arr[eE]t[eE]|Circulaire|Directive|R[eE]glement)\s*(?:n[o\u00b0]?\s*)?[\d\-\/]+(?:\s+du\s+[\d\/\-\s\w]+)?/gi;
    var decretMatches = text.match(decretPattern) || [];
    var decrets = _unique(decretMatches.map(function (d) { return d.trim(); }));

    // Financial amounts (euros)
    var montantPattern = /[\d\s.,]+\s*(?:\u20ac|euros?|EUR|HT|TTC|k\u20ac|M\u20ac)/gi;
    var montantMatches = text.match(montantPattern) || [];
    var montants = _unique(montantMatches.map(function (m) { return m.trim(); }));

    // Technical terms
    var technicalTerms = [
      'AMDEC', 'ACFM', 'CND', 'MFL', 'TOFD', 'IRIS', 'LRUT',
      'RBI', 'EMAT', 'HAZOP', 'SIL', 'SIF', 'API', 'ASME',
      'CODAP', 'CODETI', 'DESP', 'ESP', 'DREAL', 'COFRAC',
      'END', 'ZAT', 'PWHT', 'WPS', 'QMOS', 'QS', 'ATEX',
      'EDF', 'SNCF', 'RATP', 'GRTgaz', 'GRDF',
      'radiographie', 'ultrasons', 'magnetoscopie', 'ressuage',
      'soudure', 'corrosion', 'fatigue', 'fluage',
      'pression', 'temperature', 'debit', 'vibration'
    ];

    var termesTechniques = technicalTerms.filter(function (term) {
      return upper.indexOf(term.toUpperCase()) !== -1;
    });

    return {
      normes: normes,
      decrets: decrets,
      montants: montants,
      termesTechniques: termesTechniques
    };
  }

  // ── Gap Analysis ─────────────────────────────────────────────────

  /**
   * French consultation checklist items for gap analysis.
   */
  var CHECKLIST = [
    { id: 'C01', category: 'Perimetre', title: 'Definition du perimetre et des lots', keywords: ['perimetre', 'lot', 'scope', 'etendue', 'limite'] },
    { id: 'C02', category: 'Technique', title: 'Specifications techniques detaillees', keywords: ['specification', 'technique', 'exigence', 'performance', 'critere'] },
    { id: 'C03', category: 'Normes', title: 'Conformite aux normes et reglementations', keywords: ['norme', 'iso', 'nf', 'en', 'reglementation', 'certification'] },
    { id: 'C04', category: 'Delais', title: 'Planning et delais d\'execution', keywords: ['planning', 'delai', 'calendrier', 'duree', 'echeance', 'jalon'] },
    { id: 'C05', category: 'Qualite', title: 'Plan qualite et assurance qualite', keywords: ['qualite', 'assurance', 'controle', 'plan qualite', 'paq'] },
    { id: 'C06', category: 'Securite', title: 'Hygiene, securite et environnement (HSE)', keywords: ['securite', 'hse', 'prevention', 'risque', 'epi', 'environnement'] },
    { id: 'C07', category: 'Personnel', title: 'Qualifications et competences du personnel', keywords: ['qualification', 'competence', 'habilitation', 'certification', 'formation'] },
    { id: 'C08', category: 'Moyens', title: 'Moyens materiels et equipements', keywords: ['materiel', 'equipement', 'outillage', 'moyen', 'ressource'] },
    { id: 'C09', category: 'Livrables', title: 'Documents et livrables attendus', keywords: ['livrable', 'document', 'rapport', 'dossier', 'rendu'] },
    { id: 'C10', category: 'Prix', title: 'Structure de prix et conditions financieres', keywords: ['prix', 'cout', 'tarif', 'devis', 'financier', 'facturation'] }
  ];

  /**
   * Perform gap analysis between CDC data and Response data.
   * @param {Object} cdcData - Extracted CDC document data (must have fullText)
   * @param {Object} responseData - Extracted Response document data (must have fullText)
   * @returns {{documents: Object, ecarts: Array, conformites: Array, plusValues: Array, basesDocumentaires: Object, prix: Array}}
   */
  function analyzeGaps(cdcData, responseData) {
    var cdcText = (cdcData.fullText || '').toLowerCase();
    var respText = (responseData.fullText || '').toLowerCase();

    var cdcTerms = extractKeyTerms(cdcData.fullText || '');
    var respTerms = extractKeyTerms(responseData.fullText || '');

    var ecarts = [];
    var conformites = [];
    var ecartId = 1;

    // Check each checklist item
    CHECKLIST.forEach(function (item) {
      var cdcMentions = _countKeywords(cdcText, item.keywords);
      var respMentions = _countKeywords(respText, item.keywords);

      if (cdcMentions > 0 && respMentions === 0) {
        // Present in CDC but absent from response
        ecarts.push({
          id: 'E' + String(ecartId++).padStart(2, '0'),
          severity: 'ecart',
          category: item.category,
          title: item.title + ' - Non adresse dans la reponse',
          cdc: 'Exige dans le CDC (' + cdcMentions + ' mention(s))',
          reponse: 'Absent de la reponse',
          impact: 'Non-conformite potentielle : element requis non couvert',
          refCdc: _findReference(cdcData.fullText, item.keywords),
          refReponse: ''
        });
      } else if (cdcMentions > 0 && respMentions < cdcMentions / 2) {
        // Partially addressed
        ecarts.push({
          id: 'E' + String(ecartId++).padStart(2, '0'),
          severity: 'partiel',
          category: item.category,
          title: item.title + ' - Partiellement adresse',
          cdc: 'Detaille dans le CDC (' + cdcMentions + ' mention(s))',
          reponse: 'Partiellement couvert (' + respMentions + ' mention(s))',
          impact: 'Risque de couverture insuffisante',
          refCdc: _findReference(cdcData.fullText, item.keywords),
          refReponse: _findReference(responseData.fullText, item.keywords)
        });
      } else if (cdcMentions > 0 && respMentions >= cdcMentions / 2) {
        // Conformant
        conformites.push({
          id: item.id,
          category: item.category,
          title: item.title,
          cdcMentions: cdcMentions,
          respMentions: respMentions,
          status: 'conforme'
        });
      }
    });

    // Cross-check norms: norms in CDC but not in response
    var missingNorms = cdcTerms.normes.filter(function (norm) {
      var normUp = norm.toUpperCase();
      return !respTerms.normes.some(function (rn) {
        return rn.toUpperCase() === normUp;
      });
    });

    if (missingNorms.length > 0) {
      ecarts.push({
        id: 'E' + String(ecartId++).padStart(2, '0'),
        severity: 'partiel',
        category: 'Normes',
        title: 'Normes du CDC non referencees dans la reponse',
        cdc: 'Normes exigees : ' + missingNorms.join(', '),
        reponse: 'Ces normes ne sont pas mentionnees',
        impact: 'Risque de non-conformite reglementaire',
        refCdc: '',
        refReponse: ''
      });
    }

    // Detect plus-values: items in response but not strongly in CDC
    var plusValues = [];
    var respSections = parseSections(responseData.fullText || '');
    respSections.forEach(function (section) {
      var sectionLower = section.content.toLowerCase();
      var inCdc = _countKeywords(cdcText, [section.title.toLowerCase()]);
      if (inCdc === 0 && section.content.length > 100) {
        plusValues.push({
          title: section.title,
          description: section.content.substring(0, 200) + '...',
          type: 'Valeur ajoutee'
        });
      }
    });

    // Additional norms in response not in CDC
    var extraNorms = respTerms.normes.filter(function (norm) {
      var normUp = norm.toUpperCase();
      return !cdcTerms.normes.some(function (cn) {
        return cn.toUpperCase() === normUp;
      });
    });

    if (extraNorms.length > 0) {
      plusValues.push({
        title: 'Normes supplementaires proposees',
        description: extraNorms.join(', '),
        type: 'Normes'
      });
    }

    // Extract prices from response
    var prix = respTerms.montants.map(function (m, idx) {
      return {
        id: 'P' + String(idx + 1).padStart(2, '0'),
        montant: m,
        contexte: _findContext(responseData.fullText, m)
      };
    });

    // Build bases documentaires
    var basesDocumentaires = {
      cdcNormes: cdcTerms.normes,
      cdcDecrets: cdcTerms.decrets,
      cdcTermes: cdcTerms.termesTechniques,
      reponseNormes: respTerms.normes,
      reponseDecrets: respTerms.decrets,
      reponseTermes: respTerms.termesTechniques
    };

    return {
      documents: [
        { id: 'CDC', name: cdcData.filename || 'Cahier des charges', role: 'Cahier des charges', pages: String(cdcData.pageCount || '?'), desc: 'Document de consultation' },
        { id: 'REP', name: responseData.filename || 'Reponse technique', role: 'Reponse technique', pages: String(responseData.pageCount || '?'), desc: 'Offre du prestataire' }
      ],
      ecarts: ecarts,
      conformites: conformites,
      plusValues: plusValues,
      basesDocumentaires: basesDocumentaires,
      prix: prix
    };
  }

  // ── Compute Statistics ───────────────────────────────────────────

  /**
   * Compute summary statistics from analysis results.
   * @param {Object} results - Output from analyzeGaps
   * @returns {{totalEcarts: number, critiques: number, majeurs: number, mineurs: number, conformites: number, plusValues: number, tauxConformite: string}}
   */
  function computeStats(results) {
    var critiques = results.ecarts.filter(function (e) { return e.severity === 'ecart'; }).length;
    var majeurs = results.ecarts.filter(function (e) { return e.severity === 'partiel'; }).length;
    var mineurs = results.ecarts.filter(function (e) { return e.severity === 'info'; }).length;
    var total = CHECKLIST.length;
    var conformeCount = results.conformites.length;
    var taux = total > 0 ? Math.round((conformeCount / total) * 100) : 0;

    return {
      totalEcarts: results.ecarts.length,
      critiques: critiques,
      majeurs: majeurs,
      mineurs: mineurs,
      conformites: conformeCount,
      plusValues: results.plusValues.length,
      tauxConformite: taux + '%'
    };
  }

  // ── Helpers ──────────────────────────────────────────────────────

  function _unique(arr) {
    var seen = {};
    return arr.filter(function (item) {
      var key = item.toUpperCase();
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function _countKeywords(text, keywords) {
    var count = 0;
    keywords.forEach(function (kw) {
      var idx = 0;
      var kwLower = kw.toLowerCase();
      while ((idx = text.indexOf(kwLower, idx)) !== -1) {
        count++;
        idx += kwLower.length;
      }
    });
    return count;
  }

  function _findReference(text, keywords) {
    if (!text) return '';
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var lineLower = lines[i].toLowerCase();
      for (var j = 0; j < keywords.length; j++) {
        if (lineLower.indexOf(keywords[j].toLowerCase()) !== -1) {
          return lines[i].trim().substring(0, 120);
        }
      }
    }
    return '';
  }

  function _findContext(text, term) {
    if (!text || !term) return '';
    var idx = text.indexOf(term);
    if (idx === -1) return '';
    var start = Math.max(0, idx - 60);
    var end = Math.min(text.length, idx + term.length + 60);
    return '...' + text.substring(start, end).replace(/\n/g, ' ').trim() + '...';
  }

  // Expose on window
  window.Analyzer = {
    parseSections: parseSections,
    extractKeyTerms: extractKeyTerms,
    analyzeGaps: analyzeGaps,
    computeStats: computeStats
  };
})();
