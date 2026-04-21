/**
 * Extractor - Document text extraction module
 * Handles PDF and DOCX file parsing in the browser.
 * Relies on window.pdfjsLib and window.mammoth loaded externally.
 */
(function () {
  'use strict';

  // Configure PDF.js worker
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.mjs';
  }

  /**
   * Detect file type from filename and optional MIME type.
   * @param {string} filename
   * @param {string} [mimeType]
   * @returns {{ type: 'pdf'|'docx'|'unknown', extension: string }}
   */
  function detectFileType(filename, mimeType) {
    const ext = (filename || '').split('.').pop().toLowerCase();
    if (ext === 'pdf' || mimeType === 'application/pdf') {
      return { type: 'pdf', extension: 'pdf' };
    }
    if (
      ext === 'docx' ||
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      return { type: 'docx', extension: 'docx' };
    }
    return { type: 'unknown', extension: ext };
  }

  /**
   * Extract text from a PDF file using pdf.js.
   * @param {ArrayBuffer} buffer - The file contents as ArrayBuffer
   * @param {string} filename - Original filename
   * @returns {Promise<{filename: string, pages: Array<{num: number, text: string}>, fullText: string, pageCount: number}>}
   */
  async function extractPDF(buffer, filename) {
    if (!window.pdfjsLib) {
      throw new Error('pdf.js n\'est pas charge. Incluez pdfjs-dist avant d\'utiliser l\'extracteur.');
    }

    const uint8 = new Uint8Array(buffer);
    const loadingTask = window.pdfjsLib.getDocument({ data: uint8 });
    const pdf = await loadingTask.promise;

    const pages = [];
    const textParts = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items.map(function (item) {
        return item.str;
      });
      const pageText = strings.join(' ').replace(/\s+/g, ' ').trim();
      pages.push({ num: i, text: pageText });
      textParts.push(pageText);
    }

    return {
      filename: filename,
      pages: pages,
      fullText: textParts.join('\n\n'),
      pageCount: pdf.numPages
    };
  }

  /**
   * Extract text from a DOCX file using mammoth.
   * @param {ArrayBuffer} buffer - The file contents as ArrayBuffer
   * @param {string} filename - Original filename
   * @returns {Promise<{filename: string, html: string, fullText: string, sections: Array<{title: string, content: string}>, pageCount: number}>}
   */
  async function extractDOCX(buffer, filename) {
    if (!window.mammoth) {
      throw new Error('mammoth.js n\'est pas charge. Incluez mammoth avant d\'utiliser l\'extracteur.');
    }

    const htmlResult = await window.mammoth.convertToHtml({ arrayBuffer: buffer });
    const textResult = await window.mammoth.extractRawText({ arrayBuffer: buffer });

    const html = htmlResult.value || '';
    const fullText = textResult.value || '';

    // Parse sections from headings in the HTML
    var sections = [];
    var tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;

    var headings = tempDiv.querySelectorAll('h1, h2, h3, h4, h5, h6');
    if (headings.length > 0) {
      headings.forEach(function (heading, idx) {
        var title = heading.textContent.trim();
        var contentParts = [];
        var sibling = heading.nextElementSibling;

        while (sibling && !/^H[1-6]$/i.test(sibling.tagName)) {
          contentParts.push(sibling.textContent.trim());
          sibling = sibling.nextElementSibling;
        }

        sections.push({
          title: title,
          content: contentParts.join('\n')
        });
      });
    } else {
      // No headings found: treat the entire text as one section
      sections.push({
        title: 'Document complet',
        content: fullText
      });
    }

    // Estimate page count (~3000 chars per page)
    var estimatedPages = Math.max(1, Math.ceil(fullText.length / 3000));

    return {
      filename: filename,
      html: html,
      fullText: fullText,
      sections: sections,
      pageCount: estimatedPages
    };
  }

  /**
   * High-level extraction entry point.
   * Detects file type and delegates to the appropriate extractor.
   * @param {File} file - The browser File object
   * @returns {Promise<Object>} Extracted document data
   */
  async function extractDocument(file) {
    var detected = detectFileType(file.name, file.type);
    var buffer = await file.arrayBuffer();

    switch (detected.type) {
      case 'pdf':
        return await extractPDF(buffer, file.name);
      case 'docx':
        return await extractDOCX(buffer, file.name);
      default:
        throw new Error('Format de fichier non supporte : ' + detected.extension +
          '. Seuls les PDF et DOCX sont acceptes.');
    }
  }

  // Expose on window
  window.Extractor = {
    extractPDF: extractPDF,
    extractDOCX: extractDOCX,
    detectFileType: detectFileType,
    extractDocument: extractDocument
  };
})();
