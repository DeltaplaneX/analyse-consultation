// Test E2E de l'app avec Playwright CLI
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  const warnings = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (msg.type() === 'warning') warnings.push(msg.text());
  });
  page.on('pageerror', err => errors.push('PAGEERROR: ' + err.message));

  console.log('1. Navigation vers http://127.0.0.1:3000');
  await page.goto('http://127.0.0.1:3000', { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'test-01-upload.png', fullPage: true });
  console.log('   Screenshot: test-01-upload.png');

  console.log('2. Upload des fichiers');
  const inputs = await page.$$('input[type="file"]');
  console.log('   Inputs trouves:', inputs.length);
  await inputs[0].setInputFiles('C:/Users/Utilisateur/Downloads/projet_analyse_ia/CONSULTATION ES PCLBS.docx');
  await page.waitForTimeout(500);
  await inputs[1].setInputFiles('C:/Users/Utilisateur/Downloads/projet_analyse_ia/PR2603-0003-A-PORT-LORIENT-ES-P2-P3-P4.pdf');
  await page.waitForTimeout(500);

  console.log('3. Lancer analyse');
  await page.click('#btn-analyse');
  await page.waitForTimeout(20000); // Gemma peut être lent

  await page.screenshot({ path: 'test-02-synthese.png', fullPage: true });
  console.log('   Screenshot synthese');

  // Tester chaque page
  const pages = ['ecarts', 'conformites', 'documents', 'bases', 'prix'];
  for (const p of pages) {
    await page.click(`[data-page="${p}"]`);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `test-03-${p}.png`, fullPage: true });
    console.log(`   Screenshot ${p}`);
  }

  // Data check
  const data = await page.evaluate(() => {
    const d = window.App ? window.App.getData() : null;
    if (!d) return { error: 'no data' };
    return {
      hasData: true,
      documents: Array.isArray(d.documents) ? d.documents.length : typeof d.documents,
      ecarts: d.ecarts?.length,
      conformites: d.conformites?.length,
      plusValues: d.plusValues?.length,
      bases: Array.isArray(d.basesDocumentaires) ? d.basesDocumentaires.length : Object.keys(d.basesDocumentaires || {}),
      prix: Array.isArray(d.prix) ? d.prix.length : typeof d.prix,
      aiAnalysis: !!d.aiAnalysis,
      aiProvider: d.aiAnalysis?.provider,
      aiTextLen: d.aiAnalysis?.text?.length || 0
    };
  });
  console.log('4. Data:', JSON.stringify(data, null, 2));

  // Test exports
  console.log('5. Test exports');
  await page.click('[data-page="synthese"]');
  await page.waitForTimeout(500);

  for (const format of ['pdf', 'docx', 'xlsx']) {
    const result = await page.evaluate((f) => {
      try {
        const data = window.App.getData();
        if (f === 'pdf') window.ReportPDF.generate(data);
        if (f === 'docx') window.ReportDOCX.generate(data);
        if (f === 'xlsx') window.ReportXLSX.generate(data);
        return 'OK';
      } catch(e) { return 'ERROR: ' + e.message; }
    }, format);
    console.log(`   ${format}: ${result}`);
    await page.waitForTimeout(1500);
  }

  console.log('\n--- ERREURS CONSOLE ---');
  errors.forEach(e => console.log('  ' + e));
  console.log('\n--- WARNINGS ---');
  warnings.forEach(w => console.log('  ' + w));

  await browser.close();
  console.log('\nTEST TERMINE');
})().catch(e => { console.error('FATAL:', e); process.exit(1); });
