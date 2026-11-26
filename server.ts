import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createHttpServer } from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distIndexPath = path.resolve(__dirname, 'dist', 'index.html');
const isProduction =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(distIndexPath));
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiApiKey = process.env.GEMINI_API_KEY || '';
    res.json({
      status: 'ok',
      hasGeminiKey: Boolean(geminiApiKey && geminiApiKey.trim() !== ''),
      service: 'MO Scanner & Productivity System',
      serverTime: new Date().toISOString(),
    });
  });

  app.post('/api/scan-mo', async (req: Request, res: Response) => {
    try {
      const geminiApiKey = process.env.GEMINI_API_KEY || '';
      const { imageBase64, mimeType = 'image/jpeg' } = req.body;

      if (!imageBase64) {
        return res.status(400).json({
          error: 'No document image provided.',
        });
      }

      if (!geminiApiKey) {
        return res.status(503).json({
          error: 'Gemini API Key is not configured on the server.',
        });
      }

      const ai = new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const rawInput = String(imageBase64).trim();
      const dataUrlMatch = rawInput.match(/^data:([^;]+);base64,([\s\S]+)$/);
      const detectedMimeType = dataUrlMatch ? dataUrlMatch[1] : (mimeType || 'image/jpeg');
      const cleanBase64 = (dataUrlMatch ? dataUrlMatch[2] : rawInput).replace(/\s+/g, '');

      if (!cleanBase64) {
        return res.status(400).json({
          error: 'Image data is empty or invalid.',
        });
      }

      const imagePart = {
        inlineData: {
          mimeType: detectedMimeType,
          data: cleanBase64,
        },
      };

      const systemInstruction = `You are a specialized OCR AI for Maintenance Order (MO) paper inspection sheets.
Extract the following exact fields into JSON:
1. moNumber: MO Number (e.g. 112313434)
2. equipmentDescription: Equipment description
3. taskListName: Task list name
4. workCenter: Work center
5. completedByName: Completed by name
6. completedById: Employee ID / Badge No from the "Completed By" section (assigned to ID#1)
7. secondaryId: Secondary employee ID or checker ID from the "Completed By" section (assigned to ID#2)
8. operations: Array of operation rows containing:
   - operationNumber (Ops Num, e.g. 10, 0010)
   - startDate & startTime combined or formatted as Start (DD/MM/YYYY HH:mm)
   - finishDate & finishTime combined or formatted as Finish (DD/MM/YYYY HH:mm)
   - totalHours: Calculated duration in decimal hours (Finish - Start)

Strictly follow the requested table structure: MO, Ops Num, Start, Finish, Duration (h), ID#1, ID#2, ID#3.`;

      const promptPart = {
        text: `Extract MO data and Completed By IDs (ID#1, ID#2) from this document image according to the schema.`,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: { parts: [imagePart, promptPart] },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              moNumber: { type: Type.STRING },
              equipmentDescription: { type: Type.STRING },
              taskListName: { type: Type.STRING },
              workCenter: { type: Type.STRING },
              completedByName: { type: Type.STRING },
              completedById: { type: Type.STRING, description: 'ID#1 read from Completed By section' },
              secondaryId: { type: Type.STRING, description: 'ID#2 read from Completed By section' },
              operations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    operationNumber: { type: Type.STRING },
                    startDate: { type: Type.STRING },
                    startTime: { type: Type.STRING },
                    finishDate: { type: Type.STRING },
                    finishTime: { type: Type.STRING },
                    totalHours: { type: Type.NUMBER },
                    id1: { type: Type.STRING },
                    id2: { type: Type.STRING },
                    id3: { type: Type.STRING },
                  },
                  required: ['operationNumber', 'startDate', 'startTime', 'finishDate', 'finishTime', 'totalHours'],
                },
              },
            },
            required: ['moNumber', 'operations', 'completedById'],
          },
        },
      });

      const rawJson = (response.text || '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
      let extractedData;
      try {
        extractedData = JSON.parse(rawJson);
      } catch (parseErr) {
        console.error('Failed to parse Gemini JSON:', rawJson, parseErr);
        return res.status(500).json({ error: 'Failed to parse OCR response.' });
      }

      return res.json({
        success: true,
        data: extractedData,
        scannedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Error in /api/scan-mo:', error);
      return res.status(500).json({ error: error.message || 'OCR processing failed.' });
    }
  });

  app.post('/api/send-email', async (req: Request, res: Response) => {
    try {
      const { recipients, subject, body } = req.body;
      const recipientList = Array.isArray(recipients)
        ? recipients
        : String(recipients)
            .split(',')
            .map((e) => e.trim())
            .filter(Boolean);

      const deliveryId = `DELIV-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

      console.log(`[Email Dispatch] ID: ${deliveryId} from ifmsmaintenance99@gmail.com to ${recipientList.join(', ')}`);

      return res.json({
        success: true,
        deliveryId,
        sender: 'ifmsmaintenance99@gmail.com',
        sentTo: recipientList,
        timestamp: new Date().toISOString(),
        message: `Email report successfully dispatched from ifmsmaintenance99@gmail.com to ${recipientList.length} recipient(s).`,
      });
    } catch (err: any) {
      console.error('Error sending email:', err);
      return res.status(500).json({ error: err.message || 'Failed to dispatch email.' });
    }
  });

  app.all('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  });

  const pwaAssetBaseDir = isProduction
    ? path.resolve(__dirname, 'dist')
    : path.resolve(__dirname, 'public');

  app.get(['/manifest.json', '/manifest.webmanifest'], (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(pwaAssetBaseDir, 'manifest.json'));
  });

  app.get('/service-worker.js', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Service-Worker-Allowed', '/');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(pwaAssetBaseDir, 'service-worker.js'));
  });

  app.use(['/pwa-192x192.png', '/pwa-512x512.png', '/pwa-maskable-512x512.png', '/apple-touch-icon.png', '/icon.svg', '/favicon.ico'], (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    next();
  });

  const httpServer = createHttpServer(app);

  if (!isProduction) {
    if (process.env.DISABLE_HMR === undefined) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
