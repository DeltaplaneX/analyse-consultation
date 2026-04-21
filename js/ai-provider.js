/**
 * AIProvider - AI enrichment module for consultation analysis
 * Supports Ollama (local, gemma3:4b) and Claude (Anthropic API).
 * Provides automatic detection, fallback, and key management.
 */
(function () {
  'use strict';

  var OLLAMA_URL = 'http://localhost:11434';
  var OLLAMA_MODEL = 'gemma4:e2b';
  var CLAUDE_URL = 'https://api.anthropic.com/v1/messages';
  var CLAUDE_MODEL = 'claude-sonnet-4-20250514';
  var STORAGE_KEY = 'analyse_claude_api_key';

  // ── Ollama Provider ──────────────────────────────────────────────

  var OllamaProvider = {
    name: 'Ollama (local)',

    /**
     * Check if Ollama is available on localhost.
     * @returns {Promise<boolean>}
     */
    isAvailable: async function () {
      try {
        var controller = new AbortController();
        var timeoutId = setTimeout(function () { controller.abort(); }, 3000);
        var resp = await fetch(OLLAMA_URL + '/api/tags', { signal: controller.signal });
        clearTimeout(timeoutId);
        return resp.ok;
      } catch (_e) {
        return false;
      }
    },

    /**
     * Send an analysis request to Ollama.
     * @param {string} prompt - The analysis prompt
     * @returns {Promise<string>} The generated text
     */
    analyze: async function (prompt) {
      var controller = new AbortController();
      var timeoutId = setTimeout(function () { controller.abort(); }, 180000);

      try {
        var resp = await fetch(OLLAMA_URL + '/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: OLLAMA_MODEL,
            prompt: _buildFrenchPrompt(prompt),
            stream: false,
            options: {
              temperature: 0.3,
              num_predict: 2048
            }
          })
        });

        clearTimeout(timeoutId);

        if (!resp.ok) {
          throw new Error('Ollama a retourne le code ' + resp.status);
        }

        var data = await resp.json();
        return data.response || '';
      } catch (err) {
        clearTimeout(timeoutId);
        if (err.name === 'AbortError') {
          throw new Error('Ollama : delai d\'attente depasse (180s)');
        }
        throw err;
      }
    }
  };

  // ── Claude Provider ──────────────────────────────────────────────

  var ClaudeProvider = {
    name: 'Claude (Anthropic)',

    /**
     * Check if a Claude API key is available.
     * @returns {Promise<boolean>}
     */
    isAvailable: async function () {
      var key = _getClaudeKey();
      return !!key && key.startsWith('sk-ant-');
    },

    /**
     * Send an analysis request to Claude.
     * @param {string} prompt - The analysis prompt
     * @returns {Promise<string>} The generated text
     */
    analyze: async function (prompt) {
      var key = _getClaudeKey();
      if (!key) {
        throw new Error('Cle API Claude non configuree. Utilisez AIManager.setClaudeKey().');
      }

      var resp = await fetch(CLAUDE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: CLAUDE_MODEL,
          max_tokens: 4096,
          messages: [
            {
              role: 'user',
              content: _buildFrenchPrompt(prompt)
            }
          ]
        })
      });

      if (!resp.ok) {
        var errBody = await resp.text();
        throw new Error('Claude API erreur ' + resp.status + ': ' + errBody);
      }

      var data = await resp.json();
      if (data.content && data.content.length > 0) {
        return data.content[0].text || '';
      }
      return '';
    }
  };

  // ── AI Manager ───────────────────────────────────────────────────

  var AIManager = {
    /**
     * Detect which AI providers are available.
     * @returns {Promise<{ollama: boolean, claude: boolean, available: boolean}>}
     */
    detectProviders: async function () {
      var ollamaOk = await OllamaProvider.isAvailable();
      var claudeOk = await ClaudeProvider.isAvailable();
      return {
        ollama: ollamaOk,
        claude: claudeOk,
        available: ollamaOk || claudeOk
      };
    },

    /**
     * Run AI analysis with automatic provider selection and fallback.
     * Prefers Ollama (free, local), falls back to Claude.
     * @param {string} prompt
     * @returns {Promise<{provider: string, text: string}>}
     */
    analyze: async function (prompt) {
      var providers = await this.detectProviders();

      // Try Ollama first (free, local)
      if (providers.ollama) {
        try {
          var text = await OllamaProvider.analyze(prompt);
          return { provider: OllamaProvider.name, text: text };
        } catch (err) {
          console.warn('Ollama echoue, tentative Claude :', err.message);
        }
      }

      // Fallback to Claude
      if (providers.claude) {
        try {
          var text2 = await ClaudeProvider.analyze(prompt);
          return { provider: ClaudeProvider.name, text: text2 };
        } catch (err) {
          throw new Error('Claude echoue : ' + err.message);
        }
      }

      throw new Error(
        'Aucun fournisseur IA disponible. ' +
        'Lancez Ollama localement ou configurez une cle API Claude.'
      );
    },

    /**
     * Store Claude API key in sessionStorage.
     * @param {string} key
     */
    setClaudeKey: function (key) {
      if (key && key.startsWith('sk-ant-')) {
        sessionStorage.setItem(STORAGE_KEY, key);
      } else {
        throw new Error('Cle API invalide. Elle doit commencer par "sk-ant-".');
      }
    },

    /**
     * Remove stored Claude API key.
     */
    clearClaudeKey: function () {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  };

  // ── Helpers ──────────────────────────────────────────────────────

  function _getClaudeKey() {
    return sessionStorage.getItem(STORAGE_KEY) || '';
  }

  function _buildFrenchPrompt(content) {
    return (
      'Tu es un expert en analyse de consultations industrielles et marches publics en France. ' +
      'Analyse le contenu suivant en francais. Sois precis, structure et factuel. ' +
      'Identifie les ecarts, les points de conformite, et les plus-values. ' +
      'Reponds exclusivement en francais.\n\n' +
      content
    );
  }

  // Expose on window
  window.AIProvider = {
    OllamaProvider: OllamaProvider,
    ClaudeProvider: ClaudeProvider,
    AIManager: AIManager
  };
})();
