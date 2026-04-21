/**
 * App.js — SPA router et rendu des pages
 * Utilise les classes CSS definies dans styles.css
 */
(function () {
  'use strict';

  var _data = null;
  var _stats = null;
  var _currentPage = 'upload';
  var _filterSev = 'all';
  var _searchTerm = '';

  // ── Router ──────────────────────────────────────────────────────

  function showPage(page) {
    _currentPage = page;
    document.querySelectorAll('[data-page]').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-page') === page);
      el.style.opacity = (!_data && page === 'upload' && el.getAttribute('data-page') !== 'upload') ? '0.4' : '1';
    });
    var main = document.getElementById('main-content');
    if (!main) return;
    if (page === 'upload') { renderUpload(main); return; }
    if (!_data) return;
    main.innerHTML = '';
    var bar = exportBar();
    main.insertAdjacentHTML('beforeend', bar);
    var content = document.createElement('div');
    main.appendChild(content);
    switch (page) {
      case 'synthese': renderSynthese(content); break;
      case 'ecarts': renderEcarts(content); break;
      case 'conformites': renderConformites(content); break;
      case 'documents': renderDocuments(content); break;
      case 'bases': renderBases(content); break;
      case 'prix': renderPrix(content); break;
    }
  }

  function getData() { return _data; }

  // ── Export Bar ──────────────────────────────────────────────────

  function exportBar() {
    return '<div class="export-bar" style="margin-bottom:24px">' +
      '<button class="export-btn primary" onclick="App._export(\'pdf\')">PDF</button>' +
      '<button class="export-btn" onclick="App._export(\'docx\')">Word</button>' +
      '<button class="export-btn" onclick="App._export(\'xlsx\')">Excel</button>' +
      '<button class="export-btn" onclick="window.print()">Imprimer</button>' +
    '</div>';
  }

  function doExport(format) {
    if (!_data) return;
    try {
      if (format === 'pdf' && window.ReportPDF) window.ReportPDF.generate(_data);
      else if (format === 'docx' && window.ReportDOCX) window.ReportDOCX.generate(_data);
      else if (format === 'xlsx' && window.ReportXLSX) window.ReportXLSX.generate(_data);
    } catch (err) { alert('Erreur export : ' + err.message); }
  }

  // ── Upload Page ────────────────────────────────────────────────

  function renderUpload(el) {
    el.innerHTML =
      '<div class="page-header"><div><h1>Nouvelle analyse</h1><p>Deposez vos documents pour lancer la comparaison</p></div></div>' +
      '<div id="ai-status" class="ai-status"><span class="dot gray"></span><span class="text">Detection IA...</span></div>' +
      '<div class="upload-container">' +
        '<div class="drop-zone" id="drop-cdc"><input type="file" accept=".pdf,.docx" style="display:none"><span class="icon">&#128196;</span><span class="label drop-label">Cahier des charges</span><span class="hint">PDF ou DOCX</span></div>' +
        '<div class="drop-zone" id="drop-response"><input type="file" accept=".pdf,.docx" style="display:none"><span class="icon">&#128203;</span><span class="label drop-label">Reponse technique</span><span class="hint">PDF ou DOCX</span></div>' +
      '</div>' +
      '<div style="margin-bottom:16px"><details><summary style="cursor:pointer;font-size:13px;color:var(--muted)">Cle API Claude (optionnel)</summary>' +
      '<div style="margin-top:8px;display:flex;gap:8px"><input type="password" class="api-key-input" id="input-claude-key" placeholder="sk-ant-..."><button class="export-btn" id="btn-claude-key">Activer</button></div></details></div>' +
      '<button class="analyze-btn" id="btn-analyse" disabled>Selectionner les 2 documents</button>' +
      '<div id="progress-container" class="progress-container" style="display:none"></div>';
    initUpload();
  }

  function initUpload() {
    setupDrop('drop-cdc');
    setupDrop('drop-response');
    var btn = document.getElementById('btn-analyse');
    if (btn) btn.addEventListener('click', startAnalysis);
    var btnKey = document.getElementById('btn-claude-key');
    if (btnKey) btnKey.addEventListener('click', function () {
      var k = document.getElementById('input-claude-key');
      if (k && k.value && window.AIProvider) { window.AIProvider.AIManager.setClaudeKey(k.value); updateAI(); }
    });
    updateAI();
  }

  function setupDrop(id) {
    var zone = document.getElementById(id);
    if (!zone) return;
    var input = zone.querySelector('input[type="file"]');
    zone.addEventListener('dragover', function (e) { e.preventDefault(); zone.classList.add('dragover'); });
    zone.addEventListener('dragleave', function () { zone.classList.remove('dragover'); });
    zone.addEventListener('drop', function (e) { e.preventDefault(); zone.classList.remove('dragover'); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0], zone); });
    if (input) input.addEventListener('change', function () { if (input.files[0]) handleFile(input.files[0], zone); });
    zone.addEventListener('click', function () { if (input) input.click(); });
  }

  function handleFile(file, zone) {
    zone._file = file;
    zone.setAttribute('data-file', 'ready');
    zone.classList.add('has-file');
    var lbl = zone.querySelector('.drop-label');
    if (lbl) lbl.textContent = file.name + ' (' + fmtSize(file.size) + ')';
    checkReady();
  }

  function checkReady() {
    var a = document.getElementById('drop-cdc'), b = document.getElementById('drop-response'), btn = document.getElementById('btn-analyse');
    if (btn) { var ok = a && a._file && b && b._file; btn.disabled = !ok; if (ok) btn.textContent = 'Lancer l\'analyse'; }
  }

  // ── Analysis ───────────────────────────────────────────────────

  async function startAnalysis() {
    var cdc = document.getElementById('drop-cdc'), resp = document.getElementById('drop-response');
    if (!cdc._file || !resp._file) return;
    var prog = document.getElementById('progress-container'), btn = document.getElementById('btn-analyse');
    if (btn) btn.disabled = true;
    try {
      setProgress(prog, 1, 'Extraction du CDC...');
      var cdcData = await window.Extractor.extractDocument(cdc._file);
      setProgress(prog, 2, 'Extraction de la reponse...');
      var respData = await window.Extractor.extractDocument(resp._file);
      setProgress(prog, 3, 'Analyse reglementaire...');
      _data = window.Analyzer.analyzeGaps(cdcData, respData);
      _stats = window.Analyzer.computeStats(_data);
      setProgress(prog, 4, 'Enrichissement IA...');
      try {
        var txt = (cdcData.fullText || cdcData.text || '').substring(0, 2000);
        var rtxt = (respData.fullText || respData.text || '').substring(0, 2000);
        var aiResult = await window.AIProvider.AIManager.analyze('Compare CDC vs Reponse:\nCDC:\n' + txt + '\n\nReponse:\n' + rtxt);
        _data.aiAnalysis = aiResult;
      } catch (_) { _data.aiAnalysis = null; }
      setProgress(prog, 5, 'Analyse terminee !');
      setTimeout(function () { showPage('synthese'); }, 500);
    } catch (err) { alert('Erreur : ' + err.message); if (btn) btn.disabled = false; }
  }

  function setProgress(c, step, msg) {
    if (!c) return;
    c.style.display = 'block';
    c.innerHTML = '';
    for (var i = 1; i <= 5; i++) {
      var d = document.createElement('div');
      d.className = 'step' + (i < step ? ' done' : '') + (i === step ? ' active' : '');
      d.textContent = i === step ? msg : (i < step ? 'Fait' : '...');
      c.appendChild(d);
    }
  }

  async function updateAI() {
    var el = document.getElementById('ai-status');
    if (!el || !window.AIProvider) return;
    try {
      var p = await window.AIProvider.AIManager.detectProviders();
      if (p.ollama) { el.innerHTML = '<span class="dot green"></span><span class="text"><span class="provider">Ollama/Gemma actif</span></span>'; }
      else if (p.claude) { el.innerHTML = '<span class="dot blue"></span><span class="text"><span class="provider">Claude API actif</span></span>'; }
      else { el.innerHTML = '<span class="dot gray"></span><span class="text">Mode rule-based (pas d\'IA locale)</span>'; }
    } catch (_) {}
  }

  // ── Synthese ───────────────────────────────────────────────────

  function renderSynthese(el) {
    var s = _stats;
    var e = _data.ecarts || [];
    var c = _data.conformites || [];
    var nbE = e.filter(function(x){return x.severity==='ecart'}).length;
    var nbP = e.filter(function(x){return x.severity==='partiel'}).length;
    var nbI = e.filter(function(x){return x.severity==='info'}).length;
    var total = nbE + nbP + nbI + c.length;
    var pct = function(n) { return total ? Math.round(n / total * 100) : 0; };

    el.innerHTML =
      '<div class="page-header"><div><h1>Synthese</h1><p>Comparaison CDC vs Reponse technique</p></div></div>' +
      '<div class="stats-grid">' +
        '<div class="stat-card red"><div class="label">Ecarts majeurs</div><div class="value">' + nbE + '</div></div>' +
        '<div class="stat-card yellow"><div class="label">Ecarts partiels</div><div class="value">' + nbP + '</div></div>' +
        '<div class="stat-card blue"><div class="label">Points mineurs</div><div class="value">' + nbI + '</div></div>' +
        '<div class="stat-card green"><div class="label">Conformites</div><div class="value">' + c.length + '</div></div>' +
      '</div>' +
      '<div class="section"><div class="section-header open" onclick="this.classList.toggle(\'open\');this.nextElementSibling.classList.toggle(\'open\')"><h2>Taux de conformite</h2><span class="toggle">&#9660;</span></div>' +
        '<div class="section-body open">' +
          '<div class="progress-bar" style="height:12px;margin-bottom:12px">' +
            '<div class="seg green" style="width:' + pct(c.length) + '%"></div>' +
            '<div class="seg yellow" style="width:' + pct(nbP) + '%"></div>' +
            '<div class="seg red" style="width:' + pct(nbE) + '%"></div>' +
            '<div class="seg gray" style="width:' + pct(nbI) + '%"></div>' +
          '</div>' +
          '<div style="display:flex;gap:20px;font-size:13px;flex-wrap:wrap">' +
            '<span style="color:var(--green)">&#9632; Conforme ' + pct(c.length) + '%</span>' +
            '<span style="color:var(--yellow)">&#9632; Partiel ' + pct(nbP) + '%</span>' +
            '<span style="color:var(--red)">&#9632; Ecart ' + pct(nbE) + '%</span>' +
            '<span style="color:var(--gray)">&#9632; Mineur ' + pct(nbI) + '%</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (nbE > 0 ? '<div class="section"><div class="section-header open" onclick="this.classList.toggle(\'open\');this.nextElementSibling.classList.toggle(\'open\')"><h2>Ecarts prioritaires</h2><span class="toggle">&#9660;</span></div><div class="section-body open">' +
        e.filter(function(x){return x.severity==='ecart'}).map(ecartCard).join('') +
      '</div></div>' : '') +
      (_data.aiAnalysis && _data.aiAnalysis.text ? '<div class="section"><div class="section-header" onclick="this.classList.toggle(\'open\');this.nextElementSibling.classList.toggle(\'open\')"><h2>Analyse IA</h2><span class="toggle">&#9660;</span></div><div class="section-body"><pre style="white-space:pre-wrap;font-size:13px;color:var(--muted)">' + esc(_data.aiAnalysis.text) + '</pre></div></div>' : '');
  }

  // ── Ecarts ─────────────────────────────────────────────────────

  function renderEcarts(el) {
    var e = _data.ecarts || [];
    var filtered = e;
    if (_filterSev !== 'all') filtered = filtered.filter(function(x){return x.severity===_filterSev});
    if (_searchTerm) { var q = _searchTerm; filtered = filtered.filter(function(x){ return (x.title+x.cdc+x.reponse+x.category).toLowerCase().indexOf(q) !== -1; }); }
    var nbE = e.filter(function(x){return x.severity==='ecart'}).length;
    var nbP = e.filter(function(x){return x.severity==='partiel'}).length;
    var nbI = e.filter(function(x){return x.severity==='info'}).length;

    el.innerHTML =
      '<div class="page-header"><div><h1>Ecarts identifies</h1><p>' + e.length + ' points d\'ecart</p></div></div>' +
      '<div class="filter-bar">' +
        '<button class="filter-btn' + (_filterSev==='all'?' active':'') + '" onclick="App._filter(\'all\')">Tous (' + e.length + ')</button>' +
        '<button class="filter-btn' + (_filterSev==='ecart'?' active':'') + '" onclick="App._filter(\'ecart\')">Ecarts (' + nbE + ')</button>' +
        '<button class="filter-btn' + (_filterSev==='partiel'?' active':'') + '" onclick="App._filter(\'partiel\')">Partiels (' + nbP + ')</button>' +
        '<button class="filter-btn' + (_filterSev==='info'?' active':'') + '" onclick="App._filter(\'info\')">Mineurs (' + nbI + ')</button>' +
        '<input class="search-box" placeholder="Rechercher..." value="' + esc(_searchTerm) + '" oninput="App._search(this.value)">' +
      '</div>' +
      (filtered.length === 0 ? '<p style="color:var(--muted)">Aucun ecart trouve.</p>' : filtered.map(ecartFull).join(''));
  }

  function ecartCard(e) {
    var sev = e.severity === 'ecart' ? 'Ecart' : e.severity === 'partiel' ? 'Partiel' : 'Mineur';
    return '<div class="analysis-item ' + e.severity + '">' +
      '<div class="item-header"><div><div class="item-title">#' + e.id + ' — ' + esc(e.title) + '</div><div class="item-ref">' + esc(e.category||'') + '</div></div><span class="badge ' + e.severity + '">' + sev + '</span></div>' +
      (e.impact ? '<p style="font-size:13px;color:var(--muted)">' + esc(e.impact) + '</p>' : '') +
      (e.refCdc ? '<div class="base-doc"><strong>Ref:</strong> ' + esc(e.refCdc) + '</div>' : '') +
    '</div>';
  }

  function ecartFull(e) {
    var sev = e.severity === 'ecart' ? 'Ecart' : e.severity === 'partiel' ? 'Partiel' : 'Mineur';
    return '<div class="analysis-item ' + e.severity + '">' +
      '<div class="item-header"><div><div class="item-title">#' + e.id + ' — ' + esc(e.title) + '</div><div class="item-ref">' + esc(e.category||'') + '</div></div><span class="badge ' + e.severity + '">' + sev + '</span></div>' +
      '<div class="comparison">' +
        '<div class="col"><div class="col-label">Exigence CDC</div><p>' + esc(e.cdc||'—') + '</p></div>' +
        '<div class="col"><div class="col-label">Reponse</div><p>' + esc(e.reponse||'—') + '</p></div>' +
      '</div>' +
      (e.impact ? '<p style="font-size:13px;margin-top:10px"><strong>Impact:</strong> ' + esc(e.impact) + '</p>' : '') +
      '<div class="base-doc"><strong>Ref CDC:</strong> ' + esc(e.refCdc||'') + ' | <strong>Ref Reponse:</strong> ' + esc(e.refReponse||'') + '</div>' +
    '</div>';
  }

  // ── Conformites ────────────────────────────────────────────────

  function renderConformites(el) {
    var c = _data.conformites || [];
    el.innerHTML =
      '<div class="page-header"><div><h1>Points de conformite</h1><p>' + c.length + ' exigences satisfaites</p></div></div>' +
      (c.length === 0 ? '<p style="color:var(--muted)">Aucune conformite identifiee.</p>' :
        c.map(function(item) {
          return '<div class="analysis-item conforme">' +
            '<div class="item-header"><div><div class="item-title">' + esc(item.title) + '</div><div class="item-ref">' + esc(item.category||'') + '</div></div><span class="badge conforme">Conforme</span></div>' +
            '<p style="font-size:13px;color:var(--muted)">' + esc(item.detail || (item.cdcMentions ? 'CDC: ' + item.cdcMentions + ' mentions / Reponse: ' + item.respMentions + ' mentions' : '')) + '</p>' +
          '</div>';
        }).join(''));
  }

  // ── Documents ──────────────────────────────────────────────────

  function renderDocuments(el) {
    var docs = _data.documents || [];
    // Handle both array and object format
    if (!Array.isArray(docs)) docs = [
      { name: docs.cdc ? docs.cdc.filename || 'CDC' : 'CDC', role: 'Cahier des charges', pages: docs.cdc ? docs.cdc.pageCount : '?', desc: '' },
      { name: docs.reponse ? docs.reponse.filename || 'Reponse' : 'Reponse', role: 'Reponse technique', pages: docs.reponse ? docs.reponse.pageCount : '?', desc: '' }
    ];
    var pv = _data.plusValues || [];

    el.innerHTML =
      '<div class="page-header"><div><h1>Documents sources</h1><p>' + docs.length + ' documents analyses</p></div></div>' +
      '<div class="section"><div class="section-body open">' +
        '<table class="doc-table"><thead><tr><th>Document</th><th>Role</th><th>Pages</th></tr></thead><tbody>' +
        docs.map(function(d) { return '<tr><td><strong>' + esc(d.name||'') + '</strong></td><td>' + esc(d.role||'') + '</td><td>' + (d.pages||'?') + '</td></tr>'; }).join('') +
        '</tbody></table>' +
      '</div></div>' +
      (pv.length > 0 ? '<div class="section"><div class="section-header open" onclick="this.classList.toggle(\'open\');this.nextElementSibling.classList.toggle(\'open\')"><h2>Plus-values identifiees (' + pv.length + ')</h2><span class="toggle">&#9660;</span></div><div class="section-body open">' +
        pv.map(function(p) { return '<div class="analysis-item plus"><div class="item-header"><div class="item-title">' + esc(p.title||'') + '</div><span class="badge plus">Plus-value</span></div><p style="font-size:13px;color:var(--muted)">' + esc(p.description||p.detail||'') + '</p></div>'; }).join('') +
      '</div></div>' : '');
  }

  // ── Bases documentaires ────────────────────────────────────────

  function renderBases(el) {
    var b = _data.basesDocumentaires || {};
    // Handle both array and object format
    if (Array.isArray(b)) {
      el.innerHTML =
        '<div class="page-header"><div><h1>Bases documentaires</h1><p>References normatives et reglementaires</p></div></div>' +
        '<div class="section"><div class="section-body open"><table class="doc-table"><thead><tr><th>Reference</th><th>Titre</th><th>Editeur</th><th>Usage</th></tr></thead><tbody>' +
        b.map(function(r) { return '<tr><td><strong>' + esc(r.ref||'') + '</strong></td><td>' + esc(r.titre||'') + '</td><td style="color:var(--muted)">' + esc(r.editeur||'') + '</td><td style="color:var(--muted)">' + esc(r.usage||'') + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>';
    } else {
      el.innerHTML =
        '<div class="page-header"><div><h1>Bases documentaires</h1><p>References extraites des documents</p></div></div>' +
        baseSection('Normes CDC', b.cdcNormes) +
        baseSection('Normes Reponse', b.reponseNormes) +
        baseSection('Decrets CDC', b.cdcDecrets) +
        baseSection('Decrets Reponse', b.reponseDecrets) +
        baseSection('Termes techniques CDC', b.cdcTermes) +
        baseSection('Termes techniques Reponse', b.reponseTermes);
    }
  }

  function baseSection(title, items) {
    return '<div class="section"><div class="section-header open" onclick="this.classList.toggle(\'open\');this.nextElementSibling.classList.toggle(\'open\')"><h2>' + title + ' (' + (items ? items.length : 0) + ')</h2><span class="toggle">&#9660;</span></div>' +
      '<div class="section-body open">' +
      (!items || items.length === 0 ? '<p style="color:var(--muted)">Aucun</p>' :
        '<ul style="list-style:none;padding:0">' + items.map(function(i) { return '<li style="padding:4px 0;font-size:13px;border-bottom:1px solid var(--border)">' + esc(i) + '</li>'; }).join('') + '</ul>') +
      '</div></div>';
  }

  // ── Prix ────────────────────────────────────────────────────────

  function renderPrix(el) {
    var p = _data.prix;
    // Handle array format (from analyzer)
    if (Array.isArray(p)) {
      if (p.length === 0) {
        el.innerHTML = '<div class="page-header"><div><h1>Analyse financiere</h1><p>Decomposition des prix</p></div></div><p style="color:var(--muted)">Aucun montant identifie dans les documents.</p>';
        return;
      }
      el.innerHTML =
        '<div class="page-header"><div><h1>Analyse financiere</h1><p>' + p.length + ' montants identifies</p></div></div>' +
        '<div class="section"><div class="section-body open"><table class="doc-table"><thead><tr><th>#</th><th>Montant</th><th>Contexte</th></tr></thead><tbody>' +
        p.map(function(m) { return '<tr><td>' + esc(m.id||'') + '</td><td><strong>' + esc(m.montant||'') + '</strong></td><td style="color:var(--muted)">' + esc(m.contexte||'') + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>';
    } else if (p && p.global) {
      // Handle object format (with global/parEngin)
      el.innerHTML =
        '<div class="page-header"><div><h1>Analyse financiere</h1><p>Decomposition des prix</p></div></div>' +
        '<div class="stats-grid">' +
          '<div class="stat-card blue"><div class="label">Forfait HT</div><div class="value">' + fmtN(p.global.ht) + '</div></div>' +
          (p.global.options ? '<div class="stat-card yellow"><div class="label">Options</div><div class="value">' + fmtN(p.global.options) + '</div></div>' : '') +
          (p.global.total ? '<div class="stat-card green"><div class="label">Total</div><div class="value">' + fmtN(p.global.total) + '</div></div>' : '') +
        '</div>' +
        (p.parEngin ? '<div class="section"><div class="section-body open"><table class="doc-table"><thead><tr><th>Engin</th><th>Prix HT</th><th>Jours</th></tr></thead><tbody>' +
          p.parEngin.map(function(e) { return '<tr><td><strong>' + esc(e.nom) + '</strong></td><td>' + fmtN(e.prix) + ' EUR</td><td>' + e.jours + 'j</td></tr>'; }).join('') +
        '</tbody></table></div></div>' : '');
    } else {
      el.innerHTML = '<div class="page-header"><div><h1>Analyse financiere</h1></div></div><p style="color:var(--muted)">Aucune donnee financiere.</p>';
    }
  }

  // ── Filter/Search ──────────────────────────────────────────────

  function filter(sev) { _filterSev = sev; if (_currentPage === 'ecarts') showPage('ecarts'); }
  function search(term) { _searchTerm = term.toLowerCase(); if (_currentPage === 'ecarts') { var el = document.querySelector('.page-content') || document.querySelector('#main-content > div:last-child'); if (el) renderEcarts(el); } }

  // ── Helpers ─────────────────────────────────────────────────────

  function esc(s) { return !s ? '' : String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function fmtSize(b) { return b < 1024 ? b+' o' : b < 1048576 ? (b/1024).toFixed(1)+' Ko' : (b/1048576).toFixed(1)+' Mo'; }
  function fmtN(n) { return n != null ? Number(n).toLocaleString('fr-FR') : '—'; }

  // ── Boot ────────────────────────────────────────────────────────

  function boot() {
    document.querySelectorAll('[data-page]').forEach(function(el) {
      el.addEventListener('click', function(e) { e.preventDefault(); showPage(el.getAttribute('data-page')); });
    });
    showPage('upload');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.App = { showPage: showPage, getData: getData, _export: doExport, _filter: filter, _search: search, _startAnalysis: startAnalysis };
})();
