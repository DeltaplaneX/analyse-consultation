# Analyse de Consultation — IA locale

Outil web local d'analyse comparative entre un Cahier des Charges (CDC) et une Réponse technique (offre de prestataire). 100% navigateur + IA locale via Ollama/Gemma.

## Fonctionnalités

- **Upload drag-and-drop** : CDC (DOCX/PDF) + Réponse (PDF/DOCX)
- **Analyse rule-based** : détection écarts, conformités, plus-values, prix, normes (ISO, FEM, NF, décrets)
- **IA locale** : enrichissement via Ollama + Gemma 4 E2B (ou Claude API optionnelle)
- **Dashboard** : 7 pages (Synthèse, Écarts, Conformités, Documents, Bases documentaires, Analyse financière)
- **Export professionnel** : PDF (8 sections), Word (docx), Excel (8 onglets)
- **Confidentialité** : aucune donnée transmise hors du navigateur

## Stack

- Frontend : HTML/CSS/JS vanilla (single-page app)
- Libs : pdf.js, mammoth.js, jsPDF+autoTable, docx, ExcelJS
- Backend local : Node.js (serve.js)
- IA : Ollama (localhost:11434) + Gemma 4 E2B

## Installation

```bash
# Dépendances
npm install

# Optionnel : IA locale
ollama pull gemma4:e2b

# Démarrer
node serve.js 3000
```

Ouvre http://127.0.0.1:3000

## Test

```bash
node test-app.js
```

## Déploiement Vercel

```bash
vercel deploy
```

Configuration dans `vercel.json` (SPA static).

## Confidentialité

- Tout le traitement des documents s'effectue dans le navigateur du client
- L'IA locale (Ollama) tourne sur la machine
- Si Claude API est activée, la clé est stockée en session uniquement
- Aucune donnée n'est envoyée à Vercel/serveur tiers
