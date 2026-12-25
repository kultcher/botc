import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const sourceDir = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(sourceDir, '.env.local') });
dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // API Routes
  app.post('/api/chat', async (req, res) => {
    try {
      const { systemInstruction, history, message } = req.body;
      const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_KEY;
      const model = process.env.OPENROUTER_MODEL || 'qwen/qwen3.7-plus';

      if (!apiKey) {
        return res.status(500).json({ error: 'OPENROUTER_API_KEY is not configured.' });
      }

      console.log(`OpenRouter chat request: model=${model}`);

      const messages = [
        { role: 'system', content: systemInstruction },
        ...(history || []).map((msg: any) => ({
          role: msg.role === 'user' ? 'user' : 'assistant',
          content: msg.content,
        })),
        { role: 'user', content: message },
      ];

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.OPENROUTER_SITE_URL || process.env.APP_URL || 'http://localhost:3000',
          'X-OpenRouter-Title': process.env.OPENROUTER_APP_TITLE || 'Blood on the Clocktower AI',
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: Number(process.env.OPENROUTER_TEMPERATURE || 0.8),
          max_tokens: Number(process.env.OPENROUTER_MAX_TOKENS || 1200),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const errorMessage = data?.error?.message || data?.message || 'OpenRouter request failed.';
        return res.status(response.status).json({ error: errorMessage });
      }

      res.json({ response: data.choices?.[0]?.message?.content || '' });
    } catch (error: any) {
      console.error('Chat error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production serving
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
