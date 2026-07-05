import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Shared Gemini client utility on the server with recommended headers
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // API endpoint for Economic Calendar
  app.get("/api/economic-calendar", async (req, res) => {
    try {
      const clientDate = (req.query.date as string) || new Date().toISOString().split('T')[0];
      
      const prompt = `Search Google for key global high-impact economic calendar events for the week of ${clientDate} (especially around July 2026). Look for major market-moving indicators like US Non-Farm Payrolls (NFP), FOMC interest rate decisions, CPI/Inflation data, GDP releases, and central bank speeches. Return a structured JSON of these events.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dateRange: {
                type: Type.STRING,
                description: "Rentang tanggal rilis data ekonomi tersebut"
              },
              events: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    time: { type: Type.STRING, description: "Waktu rilis, contoh: '19:30 WIB' atau '20:00 GMT+7'" },
                    currency: { type: Type.STRING, description: "Mata uang terdampak, contoh: 'USD', 'EUR', 'GBP', 'JPY'" },
                    event: { type: Type.STRING, description: "Nama indikator atau peristiwa ekonomi" },
                    impact: { type: Type.STRING, description: "Dampak volatilitas: 'HIGH' atau 'MEDIUM'" },
                    forecast: { type: Type.STRING, description: "Nilai perkiraan/konsensus pasar, contoh: '200K' atau '5.25%'" },
                    previous: { type: Type.STRING, description: "Nilai rilis sebelumnya, contoh: '175K' atau '5.50%'" },
                    actual: { type: Type.STRING, description: "Nilai rilis aktual atau '-' jika belum dirilis" },
                    description: { type: Type.STRING, description: "Penjelasan singkat efek volatilitas dan tips trading" }
                  },
                  required: ["time", "currency", "event", "impact", "forecast", "previous", "actual"]
                }
              }
            },
            required: ["dateRange", "events"]
          }
        }
      });

      const text = response.text;
      if (!text) {
        throw new Error("No response text received from Gemini API");
      }

      // Parse and return the JSON
      const calendarData = JSON.parse(text.trim());
      
      // Extract grounding metadata sources
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const sources = chunks ? chunks.map((c: any) => ({
        title: c.web?.title || "Economic Calendar Source",
        url: c.web?.uri || "https://www.google.com"
      })).filter((s: any) => s.url) : [];

      res.json({
        success: true,
        data: calendarData,
        sources: sources
      });

    } catch (error: any) {
      console.error("Error fetching economic calendar:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Gagal mengambil data kalender ekonomi."
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
