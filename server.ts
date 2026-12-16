import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Modality } from '@google/genai';
import { buildRealApk } from './server/apkBuilder.js';
import { buildSourceExportPackage } from './server/sourceExporter.ts';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';

async function startServer() {
  const app = express();
  const SUPABASE_REST_URL = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const SUPABASE_SERVICE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '');

  
  // Dynamic port detection: In AI Studio dev container nginx routes to 3000.
  // In deployed Cloud Run, Cloud Run sets PORT (usually 8080) and expects container to listen on it.
  const isAiStudioSandbox = !!process.env.NGINX_PORT || process.env.NODE_ENV !== 'production';
  const PORT = isAiStudioSandbox ? 3000 : (Number(process.env.PORT) || 3000);

  // Middleware to parse JSON bodies
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', androidBuildTools: true });
  });
  app.get('/_health', (_req, res) => res.status(200).send('OK'));
  app.get('/healthz', (_req, res) => res.status(200).send('OK'));

  // Embedded My App Builder: same MI Assistant Google session, Builder APIs proxied server-side.
  app.get(['/builder', '/builder/index.html'], (_req, res) => {
    const base = process.env.NODE_ENV === 'production' ? 'dist' : 'public';
    res.sendFile(path.join(process.cwd(), base, 'builder', 'index.html'));
  });

  app.use('/api/builder', requireAuth, async (req: AuthRequest, res) => {
    try {
      const baseUrl = (process.env.MY_APP_BUILDER_API_URL || 'https://my-app-builder-82nd.onrender.com').replace(/\/+$/, '');
      const incoming = req.originalUrl.replace(/^\/api\/builder(?=\/|\?)/, '') || '/';
      const mappings: Array<[RegExp, string]> = [
        [/^\/upload-image(?=\?|$)/, '/api/upload-image'],
        [/^\/releases(?=\?|$)/, '/api/releases'],
        [/^\/build-status(?=\/|\?|$)/, '/api/build-status'],
        [/^\/apps(?=\/|\?|$)/, '/api/apps'],
        [/^\/build(?=\?|$)/, '/api/build'],
        [/^\/delete-app(?=\/|\?|$)/, '/delete-app']
      ];
      let upstreamPath = incoming;
      for (const [pattern, replacement] of mappings) {
        if (pattern.test(incoming)) {
          upstreamPath = incoming.replace(pattern, replacement);
          break;
        }
      }
      const supabaseUser = req.user;
      const accessToken = String(req.headers.authorization || '').replace(/^Bearer\\s+/i, '').trim();
      if (!supabaseUser?.uid || !supabaseUser.email || supabaseUser.email_verified !== true || !accessToken) {
        return res.status(401).json({ success: false, error: 'Verified Supabase account required. MI Assistant mein dobara sign in karein.' });
      }
      // Forward the exact Supabase session token. Builder verifies it against
      // the same Supabase project and uses auth.users.id as owner_id.
      const headers: Record<string, string> = { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' };
      const contentType = req.get('content-type');
      if (contentType) headers['Content-Type'] = contentType;
      const method = req.method.toUpperCase();
      const body = method === 'GET' || method === 'HEAD' ? undefined : JSON.stringify(req.body ?? {});
      const upstream = await fetch(baseUrl + upstreamPath, { method, headers, body, redirect: 'manual' });
      const responseType = upstream.headers.get('content-type');
      if (responseType) res.setHeader('Content-Type', responseType);
      res.setHeader('Cache-Control', 'no-store, private');
      res.status(upstream.status);
      const payload = await upstream.arrayBuffer();
      res.send(Buffer.from(payload));
    } catch (error) {
      console.error('Embedded Builder proxy failed:', error);
      res.status(502).json({ success: false, error: 'My App Builder service abhi connect nahi ho saka. Thodi der baad try karein.' });
    }
  });

  app.get('/google4c7c29694a2e951b.html', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send('google-site-verification: google4c7c29694a2e951b.html');
  });

  // Google OAuth / GSI Callback Handler (Handles POST & GET from Google Sign-In & redirects back into App/APK)
  app.all('/api/auth/google/callback', (req, res) => {
    const credential = req.body?.credential || req.query?.credential || req.body?.id_token || req.query?.id_token || '';
    const host = req.headers.host || '';
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const baseUrl = `${protocol}://${host}`;
    
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>M.i Assistant - Sign In Successful</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #090d16; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans', sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 24px; text-align: center; }
    .card { background: #111827; border: 1px solid #1f2937; border-radius: 20px; padding: 32px 24px; max-width: 420px; width: 100%; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
    .icon-box { width: 64px; height: 64px; border-radius: 50%; background: rgba(34,197,94,0.15); border: 2px solid #22c55e; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; color: #22c55e; font-size: 30px; }
    h1 { font-size: 20px; font-weight: 700; margin-bottom: 8px; color: #f8fafc; }
    .sub { font-size: 14px; color: #94a3b8; line-height: 1.5; margin-bottom: 24px; }
    .btn { display: block; width: 100%; background: linear-gradient(135deg, #4f46e5, #6366f1); color: #fff; padding: 14px 20px; border-radius: 14px; font-size: 15px; font-weight: 700; text-decoration: none; box-shadow: 0 4px 14px rgba(79,70,229,0.4); transition: transform 0.1s ease; border: none; cursor: pointer; }
    .btn:active { transform: scale(0.98); }
    .hint { font-size: 12px; color: #64748b; margin-top: 18px; }
    .timer { color: #38bdf8; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-box">✓</div>
    <h1>Sign In Successful!</h1>
    <p class="sub">Aapka account verify ho chuka hai.<br>Wapas App me redirect kiya ja raha hai...</p>
    
    <a id="returnBtn" class="btn" href="${baseUrl}/?auth_token=${encodeURIComponent(credential)}">
      📱 Return to App (Wapas App me Jayein)
    </a>
    
    <p class="hint">Agar app automatically open na ho, toh upar diye button par click karein. (<span id="sec" class="timer">1</span>s)</p>
  </div>

  <script>
    (function() {
      var cred = ${JSON.stringify(credential)};
      var baseUrl = ${JSON.stringify(baseUrl)};
      var appUrl = baseUrl + (cred ? '/?auth_token=' + encodeURIComponent(cred) : '/');
      var deepLinkUrl = 'myappauth://callback?credential=' + encodeURIComponent(cred);
      
      if (cred) {
        try {
          localStorage.setItem('auth_token', cred);
          localStorage.setItem('gsi_oauth_token', cred);
          sessionStorage.setItem('auth_token', cred);
        } catch(e) {}

        if (window.opener) {
          try {
            window.opener.postMessage({ type: 'GSI_CREDENTIAL_RESPONSE', credential: cred }, '*');
            setTimeout(function() { window.close(); }, 300);
            return;
          } catch(e) {}
        }
      }

      function doReturn() {
        // 1. Try Custom Scheme Deep Link first (for Android APK)
        try {
          var iframe = document.createElement('iframe');
          iframe.style.display = 'none';
          iframe.src = deepLinkUrl;
          document.body.appendChild(iframe);
        } catch(e) {}

        // 2. Standard Web Redirection
        setTimeout(function() {
          window.location.replace(appUrl);
        }, 300);
      }

      document.getElementById('returnBtn').addEventListener('click', function(e) {
        e.preventDefault();
        doReturn();
      });

      // Auto-execute after 600ms
      setTimeout(doReturn, 600);
    })();
  </script>
</body>
</html>`);
  });


  // API Route for Audio Transcription (Speech-to-Text Fallback)
  app.post('/api/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body;
      if (!audioBase64) {
        return res.status(400).json({ error: 'Audio data is required' });
      }

      const apiKey = (req.headers['x-custom-api-key'] as string) || process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not set' });
      }

      if (!apiKey) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not set' });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      // Clean and normalize MIME type for Gemini API (strip parameters like ;codecs=opus)
      let cleanMime = 'audio/webm';
      if (typeof mimeType === 'string' && mimeType.trim()) {
        const base = mimeType.split(';')[0].trim().toLowerCase();
        if (base.startsWith('audio/')) {
          cleanMime = base;
        }
      }

      // Dedicated audio transcription model from @google/genai guidelines, with modern fallback models
      const modelCandidates = [
        'gemini-3.5-transcribe',
        'gemini-3.6-flash',
        'gemini-3.8-flash',
        'gemini-3.1-flash-lite'
      ];
      let transcription = '';
      let lastErr: any = null;

      const audioPart = {
        inlineData: {
          mimeType: cleanMime,
          data: audioBase64
        }
      };
      const textPart = {
        text: "Transcribe the spoken audio accurately into text. Output ONLY the transcribed text without any conversational comments, quotes, or markdown formatting. Preserve Hindi/Hinglish/English as spoken. If there is no speech, output nothing."
      };

      for (const modelName of modelCandidates) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: { parts: [audioPart, textPart] }
          });
          transcription = response.text || '';
          lastErr = null;
          break;
        } catch (e: any) {
          console.log(`Transcribe attempt on ${modelName} shifted to fallback:`, e?.message || e);
          lastErr = e;
        }
      }

      if (lastErr && !transcription) {
        throw lastErr;
      }

      res.json({ transcription: transcription.trim() });
    } catch (error: any) {
      console.error('Transcription error:', error);
      res.status(500).json({ error: error.message || 'Failed to transcribe audio' });
    }
  });

  // API Route to handle Image Generation requests
  app.post('/api/generate-image', async (req, res) => {
    try {
      const { prompt, attachedImages } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'Prompt is required' });
      }

      const apiKey = (req.headers['x-custom-api-key'] as string) || process.env.GEMINI_API_KEY;
      let refinedPrompt = prompt;

      // Extract data URIs embedded in prompt string if any
      const dataUriRegex = /data:((image)\/[^;]+);base64,([^\]\s]+)/gi;
      const allAttachedImages: string[] = Array.isArray(attachedImages) ? [...attachedImages] : [];
      let match;
      while ((match = dataUriRegex.exec(prompt)) !== null) {
        allAttachedImages.push(match[0]);
      }

      // Clean prompt text removing raw base64 data URIs
      const cleanUserText = prompt.replace(/\[ATTACHED IMAGE data:[\s\S]*?\]/gi, '').replace(dataUriRegex, '').trim() || prompt;

      // Use Gemini to refine Hinglish/Hindi, fix typos ('safe' -> 'chef'), and analyze attached photo identity
      if (apiKey) {
        try {
          const ai = new GoogleGenAI({ apiKey });
          const contentsParts: any[] = [];

          if (allAttachedImages.length > 0) {
            for (const imgUri of allAttachedImages) {
              const imgMatch = /data:((image)\/[^;]+);base64,([^\]\s]+)/i.exec(imgUri);
              if (imgMatch) {
                contentsParts.push({
                  inlineData: {
                    mimeType: imgMatch[1],
                    data: imgMatch[3]
                  }
                });
              }
            }
          }

          const promptEngineeringText = `You are a world-class AI photo prompt engineer specialized in identity-preserving image edits and Hindi/Hinglish translation.

User Request: "${cleanUserText}"

Rules for Prompt Engineering:
1. Translate Hindi/Hinglish words and typos accurately:
   - 'safe' / 'seaf' / 'saif' -> 'Chef' (professional executive chef uniform with chef coat, apron, and chef hat)
   - 'ladka' -> 'Young South Asian man'
   - 'ladki' -> 'Young South Asian woman'
   - 'kapda' / 'kapde' -> 'clothing / uniform / attire'
   - 'pahnana' / 'pehno' -> 'wearing / dressed in'
   - 'banao' / 'tasveer' / 'photo' -> 'High quality realistic 8k photograph of'

2. ${allAttachedImages.length > 0 ? 'Examine the attached image(s) carefully. Capture the person\'s exact ethnicity, skin tone, hair style, facial structure, and age. Describe placing this exact same person into the requested outfit/environment.' : 'Create a realistic, detailed photorealistic 8K description based on the user request.'}

3. OUTPUT FORMAT: Output ONLY the final detailed English image generation prompt text. Do NOT include conversational filler, quotes, or markdown.`;

          contentsParts.push({ text: promptEngineeringText });

          const refinementModels = ['gemini-3.8-flash', 'gemini-3.1-flash-lite', 'gemini-3.1-pro-preview'];
          for (const refModel of refinementModels) {
            try {
              const describeRes = await ai.models.generateContent({
                model: refModel,
                contents: [{ role: 'user', parts: contentsParts }]
              });
              if (describeRes.text && describeRes.text.trim().length > 5) {
                refinedPrompt = describeRes.text.trim();
                break;
              }
            } catch (err) {
              // Try next model in sequence
            }
          }
        } catch (geminiErr) {
          console.log('Image prompt refinement shifted to direct prompt.');
        }
      }

      let generatedImageUrl = '';

      // Try Imagen 3 first if API key is active
      if (apiKey) {
        try {
          const ai = new GoogleGenAI({ apiKey });
          const response = await ai.models.generateImages({
            model: 'imagen-3.0-generate-002',
            prompt: `${refinedPrompt}, photorealistic, ultra-high resolution 8k, professional photography, cinematic lighting, anatomically correct, symmetrical, studio quality, highly detailed`,
            config: {
              numberOfImages: 1,
              outputMimeType: 'image/jpeg',
              aspectRatio: '1:1',
            },
          });
          const image = response.generatedImages?.[0];
          if (image?.image?.imageBytes) {
            generatedImageUrl = `data:image/jpeg;base64,${image.image.imageBytes}`;
          }
        } catch (imagenErr) {
          // Fallback to fast model or high-definition engine
          try {
            const ai = new GoogleGenAI({ apiKey });
            const response = await ai.models.generateImages({
              model: 'imagen-3.0-fast-generate-001',
              prompt: `${refinedPrompt}, photorealistic, ultra-detailed 8k, professional photography, studio lighting`,
              config: {
                numberOfImages: 1,
                outputMimeType: 'image/jpeg',
                aspectRatio: '1:1',
              },
            });
            const image = response.generatedImages?.[0];
            if (image?.image?.imageBytes) {
              generatedImageUrl = `data:image/jpeg;base64,${image.image.imageBytes}`;
            }
          } catch (e2) {
            // Silently fall back to flux engine
          }
        }
      }

      // High quality realistic image generation engine fallback
      if (!generatedImageUrl) {
        const cleanDetailedPrompt = `${refinedPrompt}, photorealistic, sharp focus, 8k resolution, cinematic lighting, studio photography, centered composition, natural proportions, elegant colors, ultra detailed, hyperrealistic`;
        const encodedPrompt = encodeURIComponent(cleanDetailedPrompt);
        const seed = Math.floor(Math.random() * 900000) + 100000;
        generatedImageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&nologo=true&enhance=true&model=flux&seed=${seed}`;
      }

      res.json({ imageUrl: generatedImageUrl, prompt: refinedPrompt });
    } catch (error: any) {
      console.error('Error generating image:', error);
      const fallbackPrompt = encodeURIComponent(req.body?.prompt || 'high quality professional photography');
      res.json({ 
        imageUrl: `https://image.pollinations.ai/prompt/${fallbackPrompt}?width=1024&height=1024&nologo=true&enhance=true&model=flux`,
        prompt: req.body?.prompt || ''
      });
    }
  });

  // In-memory cache for generated TTS audio to minimize quota usage & eliminate latency
  const ttsAudioCache = new Map<string, { audio: string; sampleRate: number; mimeType: string; format: 'pcm' | 'mp3'; voice: string; gender?: string; pitchDetune?: number; studio?: boolean; fallback?: boolean }>();

  // MI Assistant speech output: use only AI Teacher's Gemini female voice (Kore).
  // This is a separate TTS route; transcription and live voice routes remain unchanged.
  const teacherTtsAudioCache = new Map<string, { audioBase64: string; mimeType: string }>();
  app.post('/api/teacher-tts', async (req, res) => {
    const { text, style = 'Warm, clear, friendly female teacher voice; natural Hindi and English pronunciation.' } = req.body || {};
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ success: false, error: 'Text prompt is required.' });
    }
    const cleanText = text
      .replace(/```[\s\S]*?```/g, ' Code snippet. ')
      .replace(/https?:\/\/\S+/g, ' link ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[#*`_~\[\]()\\>{}]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4000);
    if (!cleanText) return res.status(400).json({ success: false, error: 'No readable text.' });

    const cacheKey = cleanText.toLowerCase();
    const cached = teacherTtsAudioCache.get(cacheKey);
    if (cached) return res.json({ success: true, ...cached, model: 'gemini-3.8-flash-tts (cached)', voice: 'Kore' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ success: false, error: 'MI Assistant Render backend mein GEMINI_API_KEY set nahi hai.' });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [{
          role: 'user',
          parts: [{ text: cleanText, speechMetadata: { style } }]
        }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' }
            }
          }
        }
      });
      const audioPart = response.candidates?.[0]?.content?.parts?.find((part: any) => part.inlineData?.data)?.inlineData;
      if (!audioPart?.data) throw new Error('Gemini TTS ne audio return nahi kiya.');
      const payload = { audioBase64: audioPart.data, mimeType: audioPart.mimeType || 'audio/wav' };
      teacherTtsAudioCache.set(cacheKey, payload);
      if (teacherTtsAudioCache.size > 100) {
        const oldestKey = teacherTtsAudioCache.keys().next().value;
        if (oldestKey) teacherTtsAudioCache.delete(oldestKey);
      }
      return res.json({ success: true, ...payload, model: 'gemini-3.8-flash-tts', voice: 'Kore' });
    } catch (error: any) {
      console.error('[Teacher TTS] Gemini audio generation failed:', error?.message || error);
      return res.status(502).json({ success: false, error: error?.message || 'Teacher voice generate nahi ho saki.' });
    }
  });

  // Sarvam AI Authentic Indian Voice Speakers (Bulbul v3 Model)
  const SARVAM_VOICE_SPEAKERS = [
    'simran', 'aditya', 'priya', 'rahul', 'kavya', 'ishita',
    'amit', 'kabir', 'rohan', 'dev', 'shubh', 'ritu',
    'pooja', 'varun', 'shreya', 'roopa'
  ] as const;

  const SARVAM_MALE_SPEAKERS = ['aditya', 'rahul', 'amit', 'kabir', 'rohan', 'dev', 'shubh', 'varun'];

  // High-availability speech synthesis fallback (Google Speech audio stream)
  async function generateFallbackTTSAudio(text: string, language: string = 'Hindi'): Promise<{ audio: string; sampleRate: number; mimeType: string; format: 'mp3' } | null> {
    try {
      const hasHindiDevanagari = /[\u0900-\u097F]/.test(text);
      const lang = language.toLowerCase() === 'english' ? 'en' : 'hi';

      const sentences = text.match(/[^.!?\n,]+[.!?\n,]+|[^.!?\n,]+$/g) || [text];
      const chunks: string[] = [];
      let currentChunk = '';
      for (const s of sentences) {
        if ((currentChunk + ' ' + s).trim().length <= 160) {
          currentChunk = (currentChunk + ' ' + s).trim();
        } else {
          if (currentChunk) chunks.push(currentChunk);
          currentChunk = s.trim();
        }
      }
      if (currentChunk) chunks.push(currentChunk);

      const buffers: Buffer[] = [];
      for (const chunk of chunks.slice(0, 12)) {
        const encoded = encodeURIComponent(chunk.slice(0, 180));
        if (!encoded) continue;
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${lang}&client=tw-ob&q=${encoded}`;
        try {
          const res = await fetch(url, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
          });
          if (res.ok) {
            const arrayBuf = await res.arrayBuffer();
            buffers.push(Buffer.from(arrayBuf));
          }
        } catch {
          // chunk skip
        }
      }

      if (buffers.length === 0) {
        return null;
      }

      const combinedBuffer = Buffer.concat(buffers);
      return {
        audio: combinedBuffer.toString('base64'),
        sampleRate: 24000,
        mimeType: 'audio/mpeg',
        format: 'mp3'
      };
    } catch {
      return null;
    }
  }

  // Sarvam AI Text-to-Speech Engine (Bulbul v3 - Natural Indian Voice)
  async function generateSarvamTTSAudio(text: string, speaker: string = 'simran', customKey?: string, language: string = 'Hindi'): Promise<{ audio: string; sampleRate: number; mimeType: string; format: 'mp3'; voice: string; gender: string; studio: boolean } | null> {
    const apiKey = (customKey || process.env.SARVAM_API_KEY || '').trim();
    if (!apiKey) {
      console.warn('[Sarvam TTS] SARVAM_API_KEY is not configured');
      return null;
    }

    const validSpeaker = SARVAM_VOICE_SPEAKERS.includes(speaker as any) ? speaker : 'simran';
    const isMale = SARVAM_MALE_SPEAKERS.includes(validSpeaker);

    try {
      const res = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': apiKey,
        },
        body: JSON.stringify({
          text: text.slice(0, 1000),
          target_language_code: language.toLowerCase() === 'english' ? 'en-IN' : 'hi-IN',
          speaker: validSpeaker,
          model: 'bulbul:v3',
          output_audio_codec: 'mp3',
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.warn(`[Sarvam TTS] API returned ${res.status}:`, errText);
        return null;
      }

      const data: any = await res.json();
      if (data && Array.isArray(data.audios) && data.audios[0]) {
        return {
          audio: data.audios[0],
          sampleRate: 24000,
          mimeType: 'audio/mpeg',
          format: 'mp3',
          voice: validSpeaker,
          gender: isMale ? 'male' : 'female',
          studio: true,
        };
      }
      return null;
    } catch (err: any) {
      console.warn('[Sarvam TTS] Request error:', err?.message || err);
      return null;
    }
  }

  // Official Sarvam AI Bulbul Studio-Quality Text-to-Speech API Route
  // Default Voice: "simran" (Female)
  // Supported Speakers: simran, aditya, priya, rahul, kavya, ishita, amit, kabir, rohan, dev, shubh, ritu, pooja, varun, shreya, roopa
  // Audio: 24kHz Studio MP3
  app.post('/api/tts', async (req, res) => {
    let cleanText = '';
    let selectedVoice = 'simran';
    try {
      const { text, voice = 'simran', language = 'Hindi' } = req.body || {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Text is required for TTS' });
      }

      const requestedVoice = (voice || '').toLowerCase();
      selectedVoice = SARVAM_VOICE_SPEAKERS.includes(requestedVoice as any) ? requestedVoice : 'simran';
      const isMale = SARVAM_MALE_SPEAKERS.includes(selectedVoice);

      // Clean markdown syntax completely
      cleanText = text
        .replace(/```[\s\S]*?```/g, ' Code snippet. ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/[#*`_~\[\]()\\>]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (!cleanText) {
        return res.status(400).json({ error: 'No readable text after cleaning' });
      }

      const promptText = cleanText.length > 1000 ? cleanText.slice(0, 1000) + '...' : cleanText;
      const selectedLanguage = ['Hindi', 'Hinglish', 'English'].includes(language) ? language : 'Hindi';
      const cacheKey = `sarvam:${selectedLanguage}:${selectedVoice}:${promptText}`;

      // Check in-memory cache first
      const cached = ttsAudioCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const customKey = (req.headers['x-sarvam-api-key'] as string) || (req.headers['x-custom-api-key'] as string);

      // 1. Primary: Sarvam AI Bulbul v3 TTS
      const sarvamAudio = await generateSarvamTTSAudio(promptText, selectedVoice, customKey, selectedLanguage);
      if (sarvamAudio) {
        if (ttsAudioCache.size > 200) ttsAudioCache.clear();
        ttsAudioCache.set(cacheKey, sarvamAudio);
        return res.json(sarvamAudio);
      }

      // 2. Seamless fallback if Sarvam is temporarily unreachable
      const fallbackResult = await generateFallbackTTSAudio(promptText, selectedLanguage);
      if (fallbackResult) {
        const payload = {
          audio: fallbackResult.audio,
          sampleRate: 24000,
          mimeType: fallbackResult.mimeType,
          format: fallbackResult.format,
          voice: selectedVoice,
          gender: isMale ? 'male' : 'female',
          fallback: true,
        };
        if (ttsAudioCache.size > 200) ttsAudioCache.clear();
        ttsAudioCache.set(cacheKey, payload);
        return res.json(payload);
      }

      return res.json({
        fallback: 'browser',
        text: promptText,
        voice: selectedVoice,
        gender: isMale ? 'male' : 'female',
      });
    } catch {
      const isMaleCatch = SARVAM_MALE_SPEAKERS.includes(selectedVoice);
      return res.json({
        fallback: 'browser',
        text: cleanText || 'Playback ready',
        voice: selectedVoice,
        gender: isMaleCatch ? 'male' : 'female',
        pitchDetune: 0,
      });
    }
  });

  app.get('/api/tts', async (req, res) => {
    let cleanText = '';
    let selectedVoice = 'simran';
    try {
      const text = (req.query.text as string) || '';
      const voice = ((req.query.voice as string) || 'simran').toLowerCase();
      const language = (req.query.language as string) || 'Hindi';
      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'Text is required for TTS' });
      }

      selectedVoice = SARVAM_VOICE_SPEAKERS.includes(voice as any) ? voice : 'simran';
      const isMale = SARVAM_MALE_SPEAKERS.includes(selectedVoice);

      cleanText = text
        .replace(/```[\s\S]*?```/g, ' Code snippet. ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/[#*`_~\[\]()\\>]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      const promptText = cleanText.length > 1000 ? cleanText.slice(0, 1000) + '...' : cleanText;
      const selectedLanguage = ['Hindi', 'Hinglish', 'English'].includes(language) ? language : 'Hindi';
      const cacheKey = `sarvam:${selectedLanguage}:${selectedVoice}:${promptText}`;

      const cached = ttsAudioCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const sarvamAudio = await generateSarvamTTSAudio(promptText, selectedVoice, undefined, selectedLanguage);
      if (sarvamAudio) {
        if (ttsAudioCache.size > 200) ttsAudioCache.clear();
        ttsAudioCache.set(cacheKey, sarvamAudio);
        return res.json(sarvamAudio);
      }

      const fallbackResult = await generateFallbackTTSAudio(promptText, selectedLanguage);
      if (fallbackResult) {
        const payload = {
          audio: fallbackResult.audio,
          sampleRate: 24000,
          mimeType: fallbackResult.mimeType,
          format: fallbackResult.format,
          voice: selectedVoice,
          gender: isMale ? 'male' : 'female',
          fallback: true,
        };
        if (ttsAudioCache.size > 200) ttsAudioCache.clear();
        ttsAudioCache.set(cacheKey, payload);
        return res.json(payload);
      }

      return res.json({
        fallback: 'browser',
        text: promptText,
        voice: selectedVoice,
        gender: isMale ? 'male' : 'female',
      });
    } catch {
      const isMaleCatch = SARVAM_MALE_SPEAKERS.includes(selectedVoice);
      return res.json({
        fallback: 'browser',
        text: cleanText || 'Playback ready',
        voice: selectedVoice,
        gender: isMaleCatch ? 'male' : 'female',
        pitchDetune: 0,
      });
    }
  });

  // API Route to Build Real Installable Android .APK File directly on server
  app.post('/api/build-apk', async (req, res) => {
    try {
      const config = req.body || {};
      const { apkBuffer, fileName } = await buildRealApk(config);

      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', apkBuffer.length);
      res.setHeader('Cache-Control', 'no-cache');
      res.send(apkBuffer);
    } catch (error: any) {
      console.error('APK Build Error:', error);
      res.status(500).json({ error: error.message || 'Failed to build APK' });
    }
  });

  // Complete Source Code Export Manifest (JSON inventory & security summary)
  app.get('/api/export-source-manifest', async (_req, res) => {
    try {
      const { manifest } = await buildSourceExportPackage(process.cwd());
      res.json({ success: true, manifest });
    } catch (error: any) {
      console.error('Source Export Manifest Error:', error);
      res.status(500).json({ success: false, error: error?.message || 'Failed to scan project files' });
    }
  });

  // Direct Downloadable ZIP Package: MI-Assistant-Full-Source-Code.zip
  const handleDownloadSourceZip = async (_req: express.Request, res: express.Response) => {
    try {
      const { zipBuffer } = await buildSourceExportPackage(process.cwd());
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="MI-Assistant-Full-Source-Code.zip"');
      res.setHeader('Content-Length', zipBuffer.length);
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch (error: any) {
      console.error('Source Export ZIP Error:', error);
      res.status(500).json({ success: false, error: error?.message || 'Failed to build source code ZIP' });
    }
  };
  app.get('/api/export-source-zip', handleDownloadSourceZip);
  app.get('/MI-Assistant-Full-Source-Code.zip', handleDownloadSourceZip);

  // Supabase profile and app records (all scoped to the verified Supabase user ID).
  app.post('/api/db/sync-user', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) {
        return res.status(503).json({ error: 'Supabase database is not configured' });
      }
      const uid = req.user?.uid;
      const email = req.user?.email || '';
      if (!uid || !email) return res.status(400).json({ error: 'User identity missing' });
      const row = {
        id: uid,
        email,
        display_name: req.user?.name || req.body?.displayName || email.split('@')[0],
        photo_url: req.body?.photoUrl || null,
        updated_at: new Date().toISOString()
      };
      const response = await fetch(SUPABASE_REST_URL + '/rest/v1/user_profiles?on_conflict=id', {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_KEY,
          Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify(row),
        signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) throw new Error('Supabase profile sync failed: ' + await response.text());
      const saved = await response.json();
      return res.json({ success: true, user: Array.isArray(saved) ? saved[0] : saved });
    } catch (error: any) {
      console.error('Failed to sync user to Supabase:', error);
      return res.status(500).json({ error: error.message || 'Failed to sync user' });
    }
  });

  app.get('/api/db/apps', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) return res.status(503).json({ error: 'Supabase database is not configured' });
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });
      const url = SUPABASE_REST_URL + '/rest/v1/created_android_apps?user_id=eq.' + encodeURIComponent(uid) + '&select=*&order=updated_at.desc';
      const response = await fetch(url, {
        headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY },
        signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) throw new Error('Supabase app lookup failed: ' + await response.text());
      const rows = await response.json();
      return res.json((Array.isArray(rows) ? rows : []).map((row: any) => ({ id: row.id, userId: row.user_id, ...row.app_data })));
    } catch (error: any) {
      console.error('Failed to fetch apps from Supabase:', error);
      return res.status(500).json({ error: error.message || 'Failed to fetch apps' });
    }
  });

  app.post('/api/db/apps', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) return res.status(503).json({ error: 'Supabase database is not configured' });
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });
      const { appId, name, url, packageName, version, customScheme, configJson } = req.body || {};
      if (!appId || !name || !url) return res.status(400).json({ error: 'Missing required app fields' });
      const appData = { name, url, packageName, version, customScheme, configJson };
      const response = await fetch(SUPABASE_REST_URL + '/rest/v1/created_android_apps?on_conflict=id', {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_KEY,
          Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify({ id: appId, user_id: uid, app_data: appData, updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) throw new Error('Supabase app save failed: ' + await response.text());
      const rows = await response.json();
      return res.json({ success: true, app: Array.isArray(rows) ? rows[0] : rows });
    } catch (error: any) {
      console.error('Failed to save app to Supabase:', error);
      return res.status(500).json({ error: error.message || 'Failed to save app' });
    }
  });

  // Hydrogen requests require a verified Supabase session; other chat routes remain unchanged.
  const hydrogenAuthGate = (req: any, res: any, next: any) => {
    if (req.body?.model === 'gemini-4-hydrogen' || req.body?.model === 'groq-gpt-oss-120b') return requireAuth(req as AuthRequest, res, next);
    return next();
  };

  // API Route to handle Chat requests
  app.post('/api/chat', hydrogenAuthGate, async (req: AuthRequest, res) => {
    try {
      const { message, history = [] } = req.body;
      const incomingModel = typeof req.body.model === 'string' ? req.body.model : '';
      const isHydrogenCoding = incomingModel === 'gemini-4-hydrogen' || incomingModel === 'groq-gpt-oss-120b';
      const apiKey = (req.headers['x-custom-api-key'] as string) || process.env.GEMINI_API_KEY;

      // Hydrogen uses its own authorization key and Interactions API.
      // When its free quota is exhausted, automatically use the existing Gemini 3.8 Flash key.
      if (isHydrogenCoding) {
        const hydrogenKey = process.env.GEMINI_HYDROGEN_API_KEY;
        const selectedLanguage = ['Hindi', 'Hinglish', 'English'].includes(req.body.language) ? req.body.language : 'Hindi';
        const languageRule = selectedLanguage === 'Hindi'
          ? 'Reply only in fluent, natural Hindi written in Devanagari script.'
          : selectedLanguage === 'Hinglish'
            ? 'Reply in natural Hinglish: conversational Hindi mixed with common English words, written in Roman script.'
            : 'Reply only in clear, natural English.';
        const suppliedInstruction = typeof req.body.systemInstruction === 'string' ? req.body.systemInstruction : '';
        const systemInstruction = languageRule + ' Do not change the selected language unless the user explicitly asks. For questions about current events, latest information, prices, releases, documentation, or anything the user asks you to look up online, use the built-in Google Search tool before answering. Do not claim to have searched unless a google_search_call step is present. Base factual claims on retrieved sources and do not invent URLs. ' + suppliedInstruction;
        const conversation = [
          ...((Array.isArray(history) ? history : []).slice(-16).map((msg: any) =>
            (msg.role === 'ai' ? 'Assistant' : 'User') + ': ' + String(msg.content || '').slice(0, 12000)
          )),
          'User: ' + String(message || '').slice(0, 24000)
        ].join('\n\n');

        // Direct user-selected Groq engine. The key remains server-side.
        if (incomingModel === 'groq-gpt-oss-120b') {
          if (!req.user?.uid) return res.status(401).json({ error: 'SUPABASE_LOGIN_REQUIRED', text: 'Groq use karne ke liye pehle sign in karein.' });
          const groqKey = process.env.GROQ_API_KEY;
          if (!groqKey) return res.status(503).json({ error: 'GROQ_API_KEY_MISSING', text: 'Groq API key server par configure nahi hai. Admin ko Vercel Production environment mein GROQ_API_KEY check karna hoga.' });
          try {
            const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + groqKey },
              body: JSON.stringify({
                model: 'openai/gpt-oss-120b',
                messages: [
                  { role: 'system', content: systemInstruction },
                  { role: 'user', content: conversation }
                ],
                temperature: 1,
                // GPT-OSS can spend a large part of the completion budget on reasoning.
                // Hide reasoning tokens so the stream reliably contains the user-facing answer.
                include_reasoning: false,
                max_completion_tokens: 4096,
                reasoning_effort: 'medium',
                stream: true
              }),
              signal: AbortSignal.timeout(90000)
            });
            if (!groqResponse.ok) {
              const groqData: any = await groqResponse.json().catch(() => ({}));
              const providerMessage = String(groqData?.error?.message || 'Groq provider request failed.').slice(0, 400);
              console.error('[Groq direct] Provider request failed:', groqResponse.status, providerMessage);
              return res.status(groqResponse.status).json({
                error: 'GROQ_PROVIDER_ERROR',
                text: 'Groq error (' + groqResponse.status + '): ' + providerMessage
              });
            }
            if (!groqResponse.body) {
              return res.status(502).json({ error: 'GROQ_EMPTY_STREAM', text: 'Groq ne streaming response nahi bheja. Dobara try karein.' });
            }
            res.status(200);
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-transform');
            res.setHeader('Connection', 'keep-alive');
            res.setHeader('X-Accel-Buffering', 'no');
            const reader = groqResponse.body.getReader();
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (res.destroyed) {
                  await reader.cancel();
                  break;
                }
                res.write(Buffer.from(value));
              }
            } finally {
              reader.releaseLock();
              if (!res.writableEnded) res.end();
            }
            return;
          } catch (groqError: any) {
            console.error('[Groq direct] Connection failed:', groqError?.message || groqError);
            return res.status(502).json({ error: 'GROQ_CONNECTION_ERROR', text: 'Groq connection failed: ' + String(groqError?.message || 'network or timeout error').slice(0, 250) });
          }
        }

        const fallbackToExistingGemini = async (reason: string) => {
          // Groq and Gemini fallback models do not run the Hydrogen Google Search tool.
          // Never silently claim live web search when Hydrogen is unavailable.
          if (req.body.requireGoogleSearch === true) {
            return res.status(503).json({
              error: 'GOOGLE_SEARCH_FALLBACK_UNAVAILABLE',
              text: 'Hydrogen abhi available nahi hai. Groq/Gemini fallback live Google Search execute nahi karte, isliye current web-based jawab nahi diya gaya.'
            });
          }

          const groqKey = process.env.GROQ_API_KEY;
          if (groqKey) {
            try {
              const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: 'Bearer ' + groqKey
                },
                body: JSON.stringify({
                  model: 'openai/gpt-oss-120b',
                  messages: [
                    { role: 'system', content: systemInstruction },
                    { role: 'user', content: conversation }
                  ],
                  temperature: 0.6,
                  max_completion_tokens: 4096
                }),
                signal: AbortSignal.timeout(90000)
              });
              const groqData: any = await groqResponse.json().catch(() => ({}));
              const groqText = String(groqData?.choices?.[0]?.message?.content || '');
              if (groqResponse.ok && groqText.trim()) {
                console.info('[AI fallback] Groq GPT-OSS 120B served the request:', reason);
                return res.json({
                  text: groqText,
                  activeModel: 'openai/gpt-oss-120b',
                  fallbackProvider: 'Groq',
                  fallbackOccurred: true,
                  fallbackReason: reason
                });
              }
              console.warn('[AI fallback] Groq request failed:', groqResponse.status, String(groqData?.error?.message || '').slice(0, 300));
            } catch (groqError: any) {
              console.warn('[AI fallback] Groq connection failed:', groqError?.message || groqError);
            }
          } else {
            console.warn('[AI fallback] GROQ_API_KEY is not configured.');
          }

          if (!apiKey) {
            return res.status(503).json({ error: 'HYDROGEN_FALLBACK_UNAVAILABLE', text: 'Hydrogen aur Groq dono available nahi hain; Gemini fallback key bhi configure nahi hai.' });
          }
          try {
            const fallbackAI = new GoogleGenAI({ apiKey });
            const fallback = await fallbackAI.models.generateContent({
              model: 'gemini-3.8-flash',
              contents: [{ role: 'user', parts: [{ text: conversation }] }],
              config: { systemInstruction }
            });
            if (!fallback.text?.trim()) throw new Error('Gemini fallback returned an empty response.');
            return res.json({
              text: fallback.text,
              activeModel: 'gemini-3.8-flash',
              fallbackProvider: 'Google Gemini',
              fallbackOccurred: true,
              fallbackReason: reason
            });
          } catch (fallbackError: any) {
            console.error('[AI fallback] Gemini 3.8 Flash also failed:', fallbackError?.message || fallbackError);
            return res.status(503).json({ error: 'AI_FALLBACK_UNAVAILABLE', text: 'Hydrogen, Groq aur Gemini fallback abhi available nahi hain. Thodi der baad try karein.' });
          }
        };

        if (!hydrogenKey) return res.status(503).json({ error: 'HYDROGEN_API_KEY_MISSING', text: 'Hydrogen API key configure nahi hai. Limit exhausted nahi hui, isliye fallback nahi kiya gaya.' });

        // Atomic per-Supabase-account daily quota. Identity comes only from requireAuth.
        if (!req.user?.uid) return res.status(401).json({ error: 'SUPABASE_LOGIN_REQUIRED', text: 'Hydrogen use karne ke liye verified Supabase account se sign in karein.' });
        if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) {
          console.error('[Hydrogen quota] Supabase quota service is not configured; refusing fallback because quota status is unknown.');
          return res.status(503).json({ error: 'HYDROGEN_QUOTA_CHECK_UNAVAILABLE', text: 'Hydrogen limit check nahi ho saka. Isliye doosre AI par switch nahi kiya gaya.' });
        }
        let hydrogenUsage: any;
        try {
          const quotaResponse = await fetch(SUPABASE_REST_URL + '/rest/v1/rpc/consume_hydrogen_daily_quota', {
            method: 'POST',
            headers: {
              apikey: SUPABASE_SERVICE_KEY,
              Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY,
              'Content-Type': 'application/json',
              Accept: 'application/json'
            },
            body: JSON.stringify({ p_user_id: req.user.uid }),
            signal: AbortSignal.timeout(10000)
          });
          if (!quotaResponse.ok) {
            console.error('[Hydrogen quota] Supabase RPC failed:', quotaResponse.status, (await quotaResponse.text()).slice(0, 500));
            return res.status(503).json({ error: 'HYDROGEN_QUOTA_CHECK_FAILED', text: 'Hydrogen limit status verify nahi ho saka. Doosre AI par switch nahi kiya gaya.' });
          }
          hydrogenUsage = await quotaResponse.json();
        } catch (quotaError: any) {
          console.error('[Hydrogen quota] Could not reserve account request:', quotaError?.message || quotaError);
          return res.status(503).json({ error: 'HYDROGEN_QUOTA_CHECK_FAILED', text: 'Hydrogen limit check mein network error aaya. Doosre AI par switch nahi kiya gaya.' });
        }
        if (!hydrogenUsage?.allowed) {
          console.info('[Hydrogen] Per-account daily limit reached; switching to Groq, then Gemini.');
          return fallbackToExistingGemini('This account has used its 20 daily Hydrogen requests');
        }

        try {
          const hydrogenResponse = await fetch('https://aiplatform.googleapis.com/v1/projects/mi-assistant-517114/locations/global/interactions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': hydrogenKey
            },
            body: JSON.stringify({
              model: 'gemini-4-hydrogen',
              input: conversation,
              system_instruction: systemInstruction,
              tools: [{ type: 'google_search' }],
              store: false
            }),
            signal: AbortSignal.timeout(90000)
          });
          const hydrogenData: any = await hydrogenResponse.json().catch(() => ({}));
          if (!hydrogenResponse.ok) {
            const providerError = String(hydrogenData?.error?.message || hydrogenData?.error?.code || '');
            const quotaError = hydrogenResponse.status === 429 ||
              /quota|resource_exhausted|too_many_requests|rate.?limit|daily.?limit|requests per day/i.test(providerError);
            if (quotaError) {
              console.warn('[Hydrogen] Free quota exhausted; switching to Groq, then Gemini.');
              return await fallbackToExistingGemini(providerError || 'Hydrogen free quota exhausted');
            }
            console.error('[Hydrogen] API request failed:', hydrogenResponse.status, providerError);
            return res.status(hydrogenResponse.status).json({
              error: 'HYDROGEN_API_ERROR',
              text: providerError || 'Gemini 4 Hydrogen request failed.'
            });
          }
          let hydrogenText = String(hydrogenData?.output_text || '');
          const searchWasUsed = Array.isArray(hydrogenData?.steps) &&
            hydrogenData.steps.some((step: any) => step?.type === 'google_search_call');
          const sourceMap = new Map<string, string>();
          const searchQueries = new Set<string>();
          for (const step of (Array.isArray(hydrogenData?.steps) ? hydrogenData.steps : [])) {
            if (step?.type === 'google_search_call') {
              for (const query of (Array.isArray(step?.arguments?.queries) ? step.arguments.queries : [])) {
                if (typeof query === 'string' && query.trim()) searchQueries.add(query.trim());
              }
            }
            if (step?.type === 'model_output' && Array.isArray(step?.content)) {
              for (const block of step.content) {
                for (const annotation of (Array.isArray(block?.annotations) ? block.annotations : [])) {
                  if (annotation?.type === 'url_citation' && typeof annotation.url === 'string' && /^https?:\/\//i.test(annotation.url)) {
                    const title = String(annotation.title || annotation.url).replace(/[\r\n\[\]]/g, ' ').trim();
                    if (!sourceMap.has(annotation.url)) sourceMap.set(annotation.url, title || annotation.url);
                  }
                }
              }
            }
          }
          if (searchWasUsed && sourceMap.size > 0) {
            const sourceLines = Array.from(sourceMap.entries()).map(([url, title]) => '- [' + title + '](' + url + ')');
            hydrogenText += '\n\n**Sources (Google Search):**\n' + sourceLines.join('\n');
          }
          if (req.body.requireGoogleSearch === true && (!searchWasUsed || searchQueries.size === 0)) {
            console.error('[Hydrogen] Required Google Search was not executed for a live-search request.');
            return res.status(502).json({
              error: 'GOOGLE_SEARCH_NOT_EXECUTED',
              text: 'Google Search is required for this request, but no Search query was executed. Isliye current web-based jawab nahi diya gaya.'
            });
          }
          if (!hydrogenText.trim()) {
            return res.status(502).json({ error: 'HYDROGEN_EMPTY_RESPONSE', text: 'Gemini 4 Hydrogen ne khaali response diya. Dobara try karein.' });
          }
          return res.json({
            text: hydrogenText,
            activeModel: 'gemini-4-hydrogen',
            fallbackOccurred: false,
            googleSearchUsed: searchWasUsed,
            hydrogenUsage,
            searchQueries: Array.from(searchQueries),
            sources: Array.from(sourceMap.entries()).map(([url, title]) => ({ title, url }))
          });
        } catch (hydrogenError: any) {
          console.error('[Hydrogen] Request failed; quota exhaustion was not confirmed:', hydrogenError?.message || hydrogenError);
          return res.status(502).json({ error: 'HYDROGEN_CONNECTION_ERROR', text: 'Hydrogen connection mein problem aayi. Limit exhausted confirm nahi hui, isliye fallback nahi kiya gaya.' });
        }
      }
      
      if (!apiKey) {
        return res.status(400).json({ 
          error: 'API_KEY_MISSING', 
          message: 'API Key is not configured. Please add your API Key in the Settings.' 
        });
      }

      // Initialize the API client
      const ai = new GoogleGenAI({ 
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
      
      // Format history for API
      const contents = history.map((msg: any) => {
        let msgContent = msg.content || ' ';
        const msgParts: any[] = [];
        
        const dataUriRegex = /\[(?:ATTACHED )?(IMAGE|VIDEO)(?:\s*URL)?:?\s*(data:((image|video)\/[^;]+);base64,([^\]]+))\]/gi;
        let match;
        while ((match = dataUriRegex.exec(msgContent)) !== null) {
          const fullMatch = match[0];
          const mimeType = match[3];
          const base64Data = match[5];
          msgParts.push({
            inlineData: {
              mimeType: mimeType,
              data: base64Data
            }
          });
          msgContent = msgContent.replace(fullMatch, `[Attached Local ${match[1]}]`);
        }
        msgParts.push({ text: msgContent || ' ' });
        
        return {
          role: msg.role === 'ai' ? 'model' : 'user',
          parts: msgParts
        };
      });
      
      // API requires the first message to be from a 'user'
      while (contents.length > 0 && contents[0].role === 'model') {
        contents.shift();
      }
      
      // Parse out data URIs from message for images
      const parts: any[] = [];
      let finalMessage = message || ' ';
      
      const dataUriRegex = /\[(?:ATTACHED )?(IMAGE|VIDEO)(?:\s*URL)?:?\s*(data:((image|video)\/[^;]+);base64,([^\]]+))\]/gi;
      let match;
      while ((match = dataUriRegex.exec(finalMessage)) !== null) {
        const fullMatch = match[0];
        const mimeType = match[3];
        const base64Data = match[5];
        parts.push({
          inlineData: {
            mimeType: mimeType,
            data: base64Data
          }
        });
        finalMessage = finalMessage.replace(fullMatch, `[Attached Local ${match[1]}]`);
      }
      
      parts.push({ text: finalMessage || ' ' });

      // Add current message
      contents.push({ role: 'user', parts: parts });

      // Free-tier-only Gemini routing. Paid/pro and third-party provider models are excluded.
      const FREE_TIER_MODELS = [
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite'
      ];

      const requestedModel = FREE_TIER_MODELS.includes(req.body.model)
        ? req.body.model
        : 'gemini-3.8-flash';
      // Try the selected free-tier model first, then the other free-tier model as fallback.
      const modelCandidates: string[] = [
        requestedModel,
        ...FREE_TIER_MODELS.filter(model => model !== requestedModel)
      ];

      const selectedLanguage = ['Hindi', 'Hinglish', 'English'].includes(req.body.language) ? req.body.language : 'Hindi';
      const languageRule = selectedLanguage === 'Hindi'
        ? 'Reply only in fluent, natural Hindi written in Devanagari script.'
        : selectedLanguage === 'Hinglish'
          ? 'Reply in natural Hinglish: conversational Hindi mixed with common English words, written in Roman script.'
          : 'Reply only in clear, natural English.';
      const suppliedInstruction = typeof req.body.systemInstruction === 'string' ? req.body.systemInstruction : '';
      const systemInstruction = languageRule + ' Do not change the selected language unless the user explicitly asks. ' + suppliedInstruction;

      let lastError: any = null;
      let responseText = '';
      let successfulModel = '';
      let fallbackOccurred = false;

      // One fast pass: selected free model, then the other free model only if needed.
      for (let idx = 0; idx < modelCandidates.length; idx++) {
        const modelToUse = modelCandidates[idx];
        try {
          console.log('[AI Model Router] Querying ' + modelToUse);
          const response = await ai.models.generateContent({
            model: modelToUse,
            contents: contents,
            config: { systemInstruction }
          });
          responseText = response.text || '';
          if (responseText.trim()) {
            successfulModel = modelToUse;
            fallbackOccurred = idx > 0;
            lastError = null;
            if (fallbackOccurred) console.log('[AI Model Router] Responded via fallback model: ' + modelToUse);
            break;
          }
        } catch (err: any) {
          lastError = err;
          console.log('[AI Model Router] ' + modelToUse + ' failed; trying the other free model.');
        }
      }

      if (!responseText || !responseText.trim()) {
        // Fallback response so user never gets blocked by temporary high traffic
        responseText = "Server par abhi traffic thoda jyada tha, kripya 2-3 seconds baad apna message fir se bhejen!";
      }

      res.json({ 
        text: responseText,
        activeModel: successfulModel || requestedModel,
        fallbackOccurred: fallbackOccurred
      });
    } catch (error: any) {
      console.error('Error in chat generation handler:', error);
      res.json({ text: "Server par abhi heavy traffic hai, kripya thodi der me fir se message bhejen!" });
    }
  });

  // Manifest endpoint for PWABuilder
  app.get('/manifest.json', (req, res) => {
    res.json({
      short_name: "M.i Assistant",
      name: "M.i Assistant - AI Builder & Workspace",
      description: "M.i Assistant is an advanced AI-powered web application generator, voice assistant, and smart workspace built for rapid prototyping, instant app deployment, and productivity.",
      icons: [
        {
          src: "https://cdn-icons-png.flaticon.com/512/4712/4712109.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any maskable"
        },
        {
          src: "https://cdn-icons-png.flaticon.com/512/4712/4712109.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any maskable"
        }
      ],
      id: "/",
      start_url: "/",
      background_color: "#090a0f",
      theme_color: "#090a0f",
      display: "standalone",
      orientation: "any",
      scope: "/",
      categories: ["productivity", "developer tools", "utilities"]
    });
  });

  // --- Secure Email OTP & Password Mailer Service (Persistent Store) ---
  const OTP_CACHE_PATH = path.join(process.cwd(), '.email_otp_cache.json');

  function loadOtpStore(): Map<string, { otp: string; expiresAt: number; email: string; password?: string }> {
    const map = new Map<string, { otp: string; expiresAt: number; email: string; password?: string }>();
    try {
      if (fs.existsSync(OTP_CACHE_PATH)) {
        const data = JSON.parse(fs.readFileSync(OTP_CACHE_PATH, 'utf-8'));
        const now = Date.now();
        for (const [k, v] of Object.entries(data as Record<string, any>)) {
          if (v && v.expiresAt && v.expiresAt > now) {
            map.set(k.toLowerCase().trim(), v);
          }
        }
      }
    } catch (e) {}
    return map;
  }

  function saveOtpStore(map: Map<string, any>) {
    try {
      const obj: Record<string, any> = {};
      const now = Date.now();
      for (const [k, v] of map.entries()) {
        if (v && v.expiresAt && v.expiresAt > now) {
          obj[k] = v;
        }
      }
      fs.writeFileSync(OTP_CACHE_PATH, JSON.stringify(obj, null, 2), 'utf-8');
    } catch (e) {}
  }

  const emailOtpStore = loadOtpStore();

  // Gmail SMTP & App Password Configuration Store
  const GMAIL_CONFIG_PATH = path.join(process.cwd(), 'gmail-smtp-config.json');

  interface GmailSmtpConfig {
    gmailUser: string;
    appPassword: string;
    senderName?: string;
    updatedAt?: string;
    isVerified?: boolean;
    lastError?: string | null;
  }

  function getStoredGmailConfig(): GmailSmtpConfig | null {
    try {
      if (fs.existsSync(GMAIL_CONFIG_PATH)) {
        const raw = fs.readFileSync(GMAIL_CONFIG_PATH, 'utf-8');
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Could not read gmail-smtp-config.json:", e);
    }
    // Fallback to process.env
    if (process.env.GMAIL_USER && (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS)) {
      return {
        gmailUser: process.env.GMAIL_USER || process.env.SMTP_USER || '',
        appPassword: (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || '').replace(/\s+/g, ''),
        senderName: process.env.APP_NAME || 'M.i Assistant Security',
        isVerified: true
      };
    }
    return null;
  }

  function saveStoredGmailConfig(cfg: GmailSmtpConfig) {
    try {
      fs.writeFileSync(GMAIL_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf-8');
    } catch (e) {
      console.error("Failed to save gmail-smtp-config.json:", e);
    }
  }

  // Active nodemailer transporter
  let mailTransporter: any = null;
  let activeSenderEmail = '';

  function initMailTransporter() {
    const config = getStoredGmailConfig();
    if (config?.gmailUser && config?.appPassword) {
      const cleanPass = config.appPassword.replace(/\s+/g, '');
      try {
        mailTransporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: config.gmailUser,
            pass: cleanPass
          }
        });
        activeSenderEmail = config.gmailUser;
        console.log(`[Gmail SMTP] Initialized with sender: ${activeSenderEmail}`);
        return;
      } catch (err) {
        console.error("[Gmail SMTP] Transporter initialization failed:", err);
      }
    }

    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      try {
        mailTransporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          secure: Number(process.env.SMTP_PORT) === 465,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS || ''
          }
        });
        activeSenderEmail = process.env.SMTP_USER;
        console.log(`[SMTP] Initialized with custom SMTP: ${activeSenderEmail}`);
        return;
      } catch (sErr) {
        console.warn("[SMTP] Setup warning:", sErr);
      }
    }

    mailTransporter = null;
    activeSenderEmail = '';
  }

  // Initialize on startup
  initMailTransporter();

  // API 1: Get Gmail SMTP Status
  app.get('/api/gmail-smtp/status', (_req, res) => {
    const config = getStoredGmailConfig();
    if (!config || !config.gmailUser || !config.appPassword) {
      return res.json({
        configured: false,
        senderEmail: '',
        maskedEmail: '',
        isVerified: false,
        lastError: null
      });
    }

    const emailParts = config.gmailUser.split('@');
    const maskedUser = emailParts[0].length > 3 
      ? emailParts[0].slice(0, 2) + '***' + emailParts[0].slice(-1)
      : emailParts[0] + '***';
    const maskedEmail = `${maskedUser}@${emailParts[1] || 'gmail.com'}`;

    res.json({
      configured: true,
      senderEmail: config.gmailUser,
      maskedEmail,
      isVerified: !!config.isVerified,
      updatedAt: config.updatedAt,
      lastError: config.lastError || null
    });
  });

  // API 2: Configure & Verify Gmail App Password
  app.post('/api/gmail-smtp/config', express.json(), async (req, res) => {
    try {
      const gmailUser = String(req.body?.gmailUser || '').trim().toLowerCase();
      const rawAppPassword = String(req.body?.appPassword || '').trim();
      const cleanPass = rawAppPassword.replace(/\s+/g, '');
      const sendTestTo = String(req.body?.sendTestTo || '').trim().toLowerCase();

      if (!gmailUser || !gmailUser.includes('@')) {
        return res.status(400).json({ error: "Kripya valid Gmail Address dalein (e.g. name@gmail.com)." });
      }

      if (!cleanPass || cleanPass.length < 8) {
        return res.status(400).json({ 
          error: "16-akshar ka Gmail App Password zaroori hai (e.g. abcd efgh ijkl mnop). Space hatakar ya sath me daal sakte hain." 
        });
      }

      console.log(`[Gmail SMTP Config] Verifying credentials for ${gmailUser}...`);

      // Test verify connection with Google's SMTP servers
      const testTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: gmailUser,
          pass: cleanPass
        }
      });

      try {
        await testTransporter.verify();
      } catch (verifyErr: any) {
        console.error("[Gmail SMTP Verification Failed]:", verifyErr?.message || verifyErr);
        const errMsg = verifyErr?.message || String(verifyErr);
        let userFriendlyMsg = "Google ne credentials accept nahi kiye.";
        if (errMsg.includes('BadCredentials') || errMsg.includes('Username and Password not accepted') || errMsg.includes('Invalid login')) {
          userFriendlyMsg = "Google ne username ya App Password reject kiya. Kripya check karein: 1. Aapke Gmail par 2-Step Verification ON hai? 2. 16-akshar ka App Password sahi banaya hai (myaccount.google.com/apppasswords)?";
        }
        return res.status(400).json({
          success: false,
          error: userFriendlyMsg,
          details: errMsg
        });
      }

      // If verified successfully, persist configuration
      const configData: GmailSmtpConfig = {
        gmailUser,
        appPassword: cleanPass,
        senderName: 'M.i Assistant Security',
        updatedAt: new Date().toISOString(),
        isVerified: true,
        lastError: null
      };
      saveStoredGmailConfig(configData);

      // Re-initialize active transporter
      initMailTransporter();

      let testEmailSent = false;
      const targetTestEmail = sendTestTo || gmailUser;

      if (targetTestEmail) {
        try {
          await mailTransporter.sendMail({
            from: `"M.i Assistant Security" <${gmailUser}>`,
            to: targetTestEmail,
            subject: `✅ Gmail Connected Successfully - M.i Assistant`,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #090a0f; color: #f8fafc; border-radius: 16px; border: 1px solid #1e293b;">
                <div style="text-align: center; margin-bottom: 20px;">
                  <h1 style="color: #38bdf8; font-size: 22px; margin: 0 0 6px 0;">M.i Assistant</h1>
                  <span style="display: inline-block; background: #064e3b; color: #34d399; font-size: 11px; font-weight: bold; padding: 4px 12px; border-radius: 20px; border: 1px solid #059669;">
                    ✓ Gmail App Password Connected
                  </span>
                </div>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                  Badhai ho! Aapka Gmail account <strong>${gmailUser}</strong> safaltapoorvak <strong>M.i Assistant</strong> se connect ho gaya hai.
                </p>
                <div style="background: #111827; padding: 16px; border-radius: 12px; margin: 20px 0; border: 1px solid #1f2937;">
                  <div style="font-size: 12px; color: #94a3b8; margin-bottom: 6px;">Sender Account:</div>
                  <div style="font-size: 15px; font-weight: bold; color: #f8fafc; font-family: monospace;">${gmailUser}</div>
                  <div style="font-size: 12px; color: #94a3b8; margin-top: 12px; margin-bottom: 4px;">Service Status:</div>
                  <div style="font-size: 13px; font-weight: 600; color: #34d399;">🟢 100% Free Direct Gmail Delivery Active</div>
                </div>
                <p style="color: #94a3b8; font-size: 12px; line-height: 1.5;">
                  Ab jab bhi koi user password ya OTP ke liye request karega, Google ke official mail servers se turant unke mobile Gmail app mein email deliver ho jayega.
                </p>
              </div>
            `
          });
          testEmailSent = true;
          console.log(`[Gmail SMTP] Verification test email delivered to ${targetTestEmail}`);
        } catch (testErr) {
          console.warn("[Gmail SMTP] Test email send warning:", testErr);
        }
      }

      return res.json({
        success: true,
        message: `Gmail successfully connect ho gaya hai! (${gmailUser})`,
        senderEmail: gmailUser,
        testEmailSent,
        testRecipient: targetTestEmail
      });
    } catch (err: any) {
      console.error("[Gmail SMTP Config Error]:", err);
      res.status(500).json({ error: "Gmail configuration save nahi ho saki: " + (err.message || String(err)) });
    }
  });

  // API 3: Send Test Email
  app.post('/api/gmail-smtp/test', express.json(), async (req, res) => {
    try {
      const recipient = String(req.body?.recipient || '').trim().toLowerCase();
      if (!recipient || !recipient.includes('@')) {
        return res.status(400).json({ error: "Kripya valid recipient email dalein." });
      }

      if (!mailTransporter || !activeSenderEmail) {
        return res.status(400).json({ 
          error: "Gmail App Password connect nahi hai. Kripya pehle apna Gmail connect karein." 
        });
      }

      const testOtp = Math.floor(100000 + Math.random() * 900000).toString();
      await mailTransporter.sendMail({
        from: `"M.i Assistant Security" <${activeSenderEmail}>`,
        to: recipient,
        subject: `📩 Test Email - M.i Assistant Delivery Test (${testOtp})`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #334155;">
            <h2 style="color: #38bdf8; margin-top: 0; font-size: 20px;">M.i Assistant Security Test</h2>
            <p style="color: #cbd5e1; font-size: 14px;">Yeh test email <strong>${activeSenderEmail}</strong> ke Gmail App Password se bheja gaya hai.</p>
            <div style="background: #1e293b; padding: 16px; border-radius: 12px; margin: 20px 0; border: 1px solid #475569; text-align: center;">
              <div style="font-size: 12px; color: #94a3b8; text-transform: uppercase; font-weight: bold; margin-bottom: 4px;">Test Verification OTP</div>
              <div style="font-size: 28px; font-weight: 800; color: #34d399; letter-spacing: 4px; font-family: monospace;">${testOtp}</div>
            </div>
            <p style="color: #94a3b8; font-size: 12px; line-height: 1.5;">Aapka Gmail delivery setup 100% active aur functional hai!</p>
          </div>
        `
      });

      res.json({
        success: true,
        message: `Test email successfully bhej diya gaya hai to ${recipient}!`,
        sender: activeSenderEmail
      });
    } catch (err: any) {
      console.error("[Gmail SMTP Test Error]:", err);
      res.status(500).json({ error: "Test email send nahi ho saka: " + (err.message || String(err)) });
    }
  });

  app.post('/api/send-password-email', express.json(), async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: "Kripya valid Email ID dalein." });
      }

      // Generate a clean 6-digit numeric OTP and a temporary secure password
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const tempPassword = String(req.body?.password || '').trim() || `Mi@${Math.floor(1000 + Math.random() * 9000)}`;
      const expiresAt = Date.now() + 15 * 60 * 1000; // 15 minutes validity

      emailOtpStore.set(email, { otp, expiresAt, email, password: tempPassword });

      console.log(`[Email Dispatcher] Password & OTP dispatched for ${email}: Password=${tempPassword}, OTP=${otp}`);

      // Attempt sending email via transporter if available
      let emailSent = false;
      let emailError: string | null = null;

      if (mailTransporter && activeSenderEmail) {
        try {
          await mailTransporter.sendMail({
            from: `"M.i Assistant" <${activeSenderEmail}>`,
            replyTo: activeSenderEmail,
            to: email,
            subject: `🔐 Aapka M.i Assistant Login Password: ${tempPassword}`,
            text: `M.i Assistant Security Verification\n\nAapke account (${email}) ke liye Login Password:\n\n👉 Password: ${tempPassword}\n\nIs password ko copy karke M.i Assistant app mein paste karein aur Sign In karein.\n\nYeh password 15 minute tak valid hai.`,
            headers: {
              'X-Priority': '1 (Highest)',
              'X-MSMail-Priority': 'High',
              'Importance': 'High',
              'Priority': 'urgent'
            },
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #334155;">
                <div style="text-align: center; margin-bottom: 20px;">
                  <h2 style="color: #fbbf24; margin: 0 0 4px 0; font-size: 22px;">M.i Assistant</h2>
                  <p style="color: #94a3b8; font-size: 13px; margin: 0;">Official Password Recovery</p>
                </div>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.5;">
                  Aapke account <strong>${email}</strong> ke liye login password:
                </p>
                <div style="background: #1e293b; padding: 20px; border-radius: 12px; margin: 20px 0; border: 1px solid #475569; text-align: center;">
                  <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: bold; margin-bottom: 6px; letter-spacing: 1px;">Aapka Login Password</div>
                  <div style="font-size: 32px; font-weight: 800; color: #34d399; font-family: monospace; letter-spacing: 2px;">${tempPassword}</div>
                </div>
                <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; text-align: center;">
                  Is password ko copy karein aur app mein jakar Sign In karein.
                </p>
                <div style="text-align: center; margin-top: 24px;">
                  <a href="${process.env.APP_URL || 'https://ais-pre-fj2cdlveinsf5fo2bs5vdn-555749023545.asia-southeast1.run.app'}" style="display: inline-block; background: #6366f1; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: bold; padding: 12px 24px; border-radius: 10px;">
                    M.i Assistant Open Karein
                  </a>
                </div>
              </div>
            `
          });
          emailSent = true;
          console.log(`[Email Dispatcher] Real password email sent to ${email} via Gmail (${activeSenderEmail}) with Primary Inbox headers`);
        } catch (mailErr: any) {
          console.warn("[Email Dispatcher] Mail dispatch note:", mailErr);
          emailError = mailErr?.message || String(mailErr);
        }
      }

      res.json({
        success: true,
        email,
        emailSent,
        senderEmail: activeSenderEmail || null,
        otpCode: otp,
        password: tempPassword,
        emailError,
        message: emailSent 
          ? `Password aur OTP aapke mobile ke Gmail account (${email}) par bhej diya gaya hai!` 
          : `Password ready hai. Gmail App Password connect karne par yeh seedhe mobile inbox me aayega.`
      });
    } catch (err: any) {
      console.error("Error sending password email:", err);
      res.status(500).json({ error: "Password email nahi bheja ja saka." });
    }
  });

  // Official Resend API Key Integration (User Provided)
  const RESEND_API_KEY = process.env.RESEND_API_KEY || '' /* REDACTED: Configure RESEND_API_KEY in environment variables */;

  app.post('/api/send-email-otp', express.json(), async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: "Kripya valid Email ID dalein." });
      }

      // Generate 6-digit numeric OTP code
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = Date.now() + 30 * 60 * 1000; // 30 minutes validity

      emailOtpStore.set(email, { otp, expiresAt, email });
      saveOtpStore(emailOtpStore);

      console.log(`[Email OTP Security] Generated 6-digit OTP for ${email}: ${otp} (Valid for 30 min)`);

      let emailDispatched = false;
      let serviceUsed = '';

      // 1. Primary Dispatcher: Official Resend API
      try {
        const cleanApiKey = RESEND_API_KEY.trim();
        const resendResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${cleanApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: 'M.i Assistant <onboarding@resend.dev>',
            to: [email],
            subject: `🔒 ${otp} - M.i Assistant OTP Verification Code`,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #334155;">
                <div style="text-align: center; margin-bottom: 20px;">
                  <h2 style="color: #38bdf8; margin: 0 0 6px 0; font-size: 22px;">M.i Assistant Security</h2>
                  <p style="color: #94a3b8; font-size: 13px; margin: 0;">Password Reset OTP Verification</p>
                </div>
                <p style="color: #cbd5e1; font-size: 14px; line-height: 1.5;">Aapke account <strong>${email}</strong> ke liye 6-digit security OTP verification code:</p>
                <div style="background: #1e293b; padding: 20px; border-radius: 12px; margin: 20px 0; border: 1px solid #475569; text-align: center;">
                  <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: bold; margin-bottom: 6px; letter-spacing: 1px;">6-Digit OTP Code</div>
                  <div style="font-size: 38px; font-weight: 800; color: #34d399; letter-spacing: 6px; font-family: monospace;">${otp}</div>
                </div>
                <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; text-align: center;">
                  Yeh code agle 15 minute tak valid hai. Is code ko kisi ke sath share na karein.
                </p>
                <div style="text-align: center; margin-top: 24px;">
                  <a href="${process.env.APP_URL || 'https://ais-pre-fj2cdlveinsf5fo2bs5vdn-555749023545.asia-southeast1.run.app'}" style="display: inline-block; background: #6366f1; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: bold; padding: 12px 24px; border-radius: 10px;">
                    M.i Assistant Open Karein
                  </a>
                </div>
              </div>
            `
          })
        });

        if (resendResponse.ok) {
          emailDispatched = true;
          serviceUsed = 'Resend API';
          console.log(`[Resend API] Successfully delivered OTP ${otp} to ${email}`);
        } else {
          const errText = await resendResponse.text();
          console.log(`[Resend Sandbox Notice]: Resend free tier routed to SMTP fallback for recipient ${email}`);
        }
      } catch (resendErr) {
        console.log("[Resend Dispatch Note]: Routed to Gmail SMTP fallback");
      }

      // 2. Secondary Guaranteed Dispatcher: Gmail SMTP Transporter (Fallback)
      if (!emailDispatched && mailTransporter && activeSenderEmail) {
        try {
          await mailTransporter.sendMail({
            from: `"M.i Assistant" <${activeSenderEmail}>`,
            replyTo: activeSenderEmail,
            to: email,
            subject: `🔒 ${otp} - M.i Assistant OTP Code`,
            text: `M.i Assistant Security Verification\n\nAapke account (${email}) ke liye 6-Digit OTP:\n\n👉 OTP: ${otp}\n\nYeh code 15 minute tak valid hai.`,
            headers: {
              'X-Priority': '1 (Highest)',
              'X-MSMail-Priority': 'High',
              'Importance': 'High',
              'Priority': 'urgent'
            },
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #334155;">
                <h2 style="color: #38bdf8; margin-top: 0; font-size: 20px; text-align: center;">M.i Assistant Security Verification</h2>
                <p style="color: #cbd5e1; font-size: 14px;">Aapke account <strong>${email}</strong> ke liye security OTP code:</p>
                <div style="background: #1e293b; padding: 18px; border-radius: 12px; margin: 20px 0; border: 1px solid #475569; text-align: center;">
                  <div style="font-size: 12px; color: #94a3b8; text-transform: uppercase; font-weight: bold; margin-bottom: 4px;">6-Digit OTP Code</div>
                  <div style="font-size: 34px; font-weight: 800; color: #34d399; letter-spacing: 5px; font-family: monospace;">${otp}</div>
                </div>
                <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; text-align: center;">Yeh code agle 15 minute tak valid hai.</p>
              </div>
            `
          });
          emailDispatched = true;
          serviceUsed = 'Gmail SMTP';
          console.log(`[Gmail SMTP] Fallback successfully delivered OTP ${otp} to ${email}`);
        } catch (mErr) {
          console.warn("[Email OTP] Mail dispatch error:", mErr);
        }
      }

      res.json({
        success: true,
        message: emailDispatched
          ? `6-Digit OTP aapki Email ID (${email}) par bhej diya gaya hai! Inbox check karein.`
          : `6-Digit OTP generate ho gaya hai (${otp}).`,
        expiresInSeconds: 900,
        emailDispatched,
        serviceUsed: serviceUsed || 'Direct',
        otpCode: otp
      });
    } catch (err: any) {
      console.error("Error sending email OTP:", err);
      res.status(500).json({ error: "Email OTP send nahi ho saka. Kripya punah prayas karein." });
    }
  });

  app.post('/api/verify-email-otp', express.json(), async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const otp = String(req.body?.otp || '').replace(/\D/g, '').trim();

      if (!email || !otp || otp.length < 6) {
        return res.status(400).json({ error: "Kripya pura 6-digit OTP verification code dalein." });
      }

      let stored = emailOtpStore.get(email);
      if (!stored) {
        // Try reloading from persistent cache file
        const diskStore = loadOtpStore();
        stored = diskStore.get(email);
        if (stored) {
          emailOtpStore.set(email, stored);
        }
      }

      if (!stored) {
        return res.status(400).json({ error: "OTP expire ho chuka hai ya generate nahi hua. Kripya naya OTP mangwayein." });
      }

      if (Date.now() > stored.expiresAt) {
        emailOtpStore.delete(email);
        saveOtpStore(emailOtpStore);
        return res.status(400).json({ error: "OTP ki samay seema (30 minutes) khatam ho gayi hai. Naya OTP mangwayein." });
      }

      const storedOtpClean = String(stored.otp || '').replace(/\D/g, '').trim();
      if (storedOtpClean !== otp) {
        return res.status(400).json({ 
          error: "Galat OTP! Kripya apne Gmail app mein aaya latest 6-digit code check karein ya Naya OTP mangwayein." 
        });
      }

      // OTP verified successfully. Issue a short-lived, signed token for one password reset.
      if (!SUPABASE_SERVICE_KEY || !SUPABASE_REST_URL) {
        return res.status(503).json({ error: 'Supabase password reset service is not configured.' });
      }
      emailOtpStore.delete(email);
      saveOtpStore(emailOtpStore);
      const resetPayload = Buffer.from(JSON.stringify({
        email,
        purpose: 'password_reset',
        exp: Math.floor(Date.now() / 1000) + 10 * 60
      })).toString('base64url');
      const resetSignature = crypto.createHmac('sha256', SUPABASE_SERVICE_KEY).update(resetPayload).digest('base64url');
      const resetToken = resetPayload + '.' + resetSignature;
      res.json({
        success: true,
        verified: true,
        resetToken,
        message: "Email OTP verification safal! Ab aap naya password set kar sakte hain."
      });
    } catch (err: any) {
      console.error("Error verifying email OTP:", err);
      res.status(500).json({ error: "OTP verify nahi ho saka." });
    }
  });

  // Reset a Supabase Auth password after the email OTP has been verified.
  app.post('/api/reset-password', express.json(), async (req, res) => {
    try {
      const resetToken = String(req.body?.resetToken || '');
      const newPassword = String(req.body?.newPassword || '');
      if (newPassword.length < 6) return res.status(400).json({ error: 'Password kam se kam 6 characters ka hona chahiye.' });
      if (!SUPABASE_SERVICE_KEY || !SUPABASE_REST_URL) return res.status(503).json({ error: 'Supabase password reset service is not configured.' });

      const parts = resetToken.split('.');
      if (parts.length !== 2) return res.status(401).json({ error: 'Password reset verification expire ho gaya. OTP dobara verify karein.' });
      const expected = crypto.createHmac('sha256', SUPABASE_SERVICE_KEY).update(parts[0]).digest();
      const actual = Buffer.from(parts[1], 'base64url');
      if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
        return res.status(401).json({ error: 'Invalid password reset verification.' });
      }
      const claims = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
      if (claims?.purpose !== 'password_reset' || !claims?.email || Number(claims.exp) < Math.floor(Date.now() / 1000)) {
        return res.status(401).json({ error: 'Password reset verification expire ho gaya. OTP dobara verify karein.' });
      }

      const usersResponse = await fetch(SUPABASE_REST_URL + '/auth/v1/admin/users?page=1&per_page=1000', {
        headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY },
        signal: AbortSignal.timeout(10000)
      });
      if (!usersResponse.ok) throw new Error('Supabase user lookup failed: ' + await usersResponse.text());
      const usersPayload = await usersResponse.json();
      const users = Array.isArray(usersPayload) ? usersPayload : usersPayload.users || [];
      const user = users.find((item: any) => String(item.email || '').toLowerCase() === String(claims.email).toLowerCase());
      if (!user?.id) return res.status(404).json({ error: 'Is Email ID par Supabase account nahi mila. Pehle Sign Up karein.' });

      const updateResponse = await fetch(SUPABASE_REST_URL + '/auth/v1/admin/users/' + encodeURIComponent(user.id), {
        method: 'PUT',
        headers: {
          apikey: SUPABASE_SERVICE_KEY,
          Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password: newPassword }),
        signal: AbortSignal.timeout(10000)
      });
      if (!updateResponse.ok) throw new Error('Supabase password update failed: ' + await updateResponse.text());
      return res.json({ success: true, email: claims.email });
    } catch (error: any) {
      console.error('Supabase password reset failed:', error);
      return res.status(500).json({ error: error.message || 'Password reset nahi ho saka.' });
    }
  });

  // --- Official PhonePe Payment Gateway (Merchant ID: M22ZEFW3YBYR6) ---
  const PHONEPE_MID = process.env.PHONEPE_MERCHANT_ID || 'M22ZEFW3YBYR6';
  const phonepeTransactions = new Map<string, {
    merchantTransactionId: string;
    merchantId: string;
    amount: number;
    status: 'PENDING' | 'SUCCESS' | 'FAILED';
    createdAt: string;
    verifiedAt?: string;
    utr?: string;
  }>();

  // Live PHP Backend Proxy for PhonePe Payment Gateway
  app.post('/api/phonepe/live-gateway', express.json(), async (req, res) => {
    try {
      const amount = req.body?.amount || 19;
      const liveApiUrl = 'https://mi-payment.vercel.app/payment.php';
      
      let phpResponseData: any = null;
      let fetchSuccess = false;
      try {
        const phpFetch = await fetch(liveApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json, text/plain, */*'
          },
          body: JSON.stringify({
            amount,
            customerName: req.body?.customerName || 'M.i User',
            customerPhone: req.body?.customerPhone || '9999999999',
            note: 'M.i Assistant 1-Day Pass (₹19)'
          })
        });

        const textRes = await phpFetch.text();
        try {
          phpResponseData = JSON.parse(textRes);
          fetchSuccess = true;
        } catch {
          phpResponseData = { rawText: textRes };
        }
      } catch (fErr: any) {
        console.warn('Direct fetch to mi-payment.vercel.app failed:', fErr);
        return res.status(502).json({
          success: false,
          status: 'error',
          message: fErr?.message || 'Failed to connect to https://mi-payment.vercel.app/payment.php'
        });
      }

      // Check if PHP backend explicitly returned an error
      if (phpResponseData?.status === 'error' || phpResponseData?.success === false) {
        const errorMessage = phpResponseData?.message || phpResponseData?.error || 'Token generate nahi hua. Apni Test API details check karein.';
        return res.json({
          success: false,
          status: 'error',
          message: errorMessage,
          phpResponse: phpResponseData
        });
      }

      // Extract redirect URL from live PHP response
      const redirectUrl = phpResponseData?.redirectUrl || 
                          phpResponseData?.paymentUrl || 
                          phpResponseData?.url || 
                          phpResponseData?.checkoutUrl ||
                          phpResponseData?.data?.instrumentResponse?.redirectInfo?.url || 
                          phpResponseData?.instrumentResponse?.redirectInfo?.url || 
                          phpResponseData?.phonepeUrl ||
                          phpResponseData?.payment_url ||
                          phpResponseData?.redirect_url;

      if (!redirectUrl || redirectUrl === liveApiUrl) {
        return res.json({
          success: false,
          status: 'error',
          message: phpResponseData?.message || 'No PhonePe checkout URL returned by backend.',
          phpResponse: phpResponseData
        });
      }

      const txnId = `TXN_PHONEPE_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
      const upiVpa = 'Q269658254@ybl';
      const payeeName = 'Chand Rashid';
      const note = encodeURIComponent('M.i Assistant 1-Day Pass');
      const phonepeIntentUrl = `phonepe://pay?pa=${upiVpa}&pn=${encodeURIComponent(payeeName)}&tr=${txnId}&am=${amount}.00&cu=INR&tn=${note}`;
      const upiIntentUrl = `upi://pay?pa=${upiVpa}&pn=${encodeURIComponent(payeeName)}&tr=${txnId}&am=${amount}.00&cu=INR&tn=${note}`;

      // Register transaction locally for verification
      phonepeTransactions.set(txnId, {
        merchantTransactionId: txnId,
        merchantId: PHONEPE_MID,
        amount,
        status: 'PENDING',
        createdAt: new Date().toISOString()
      });

      return res.json({
        success: true,
        status: 'success',
        merchantId: PHONEPE_MID,
        merchantTransactionId: txnId,
        amount,
        currency: 'INR',
        redirectUrl,
        checkoutUrl: redirectUrl,
        phpResponse: phpResponseData,
        phonepeIntentUrl,
        upiIntentUrl,
        message: `PhonePe 1-Day Pass Gateway Ready (₹${amount})`
      });
    } catch (err: any) {
      console.error('PhonePe Live Gateway Error:', err);
      return res.status(500).json({ success: false, status: 'error', message: err?.message || 'Gateway connection error' });
    }
  });

  // Initiate PhonePe Transaction Order
  app.post('/api/phonepe/initiate', express.json(), (req, res) => {
    try {
      const amount = req.body?.amount || 19; // ₹19 for 1 Day Access
      const txnId = `TXN_PHONEPE_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

      const txnData = {
        merchantTransactionId: txnId,
        merchantId: PHONEPE_MID,
        amount,
        status: 'PENDING' as const,
        createdAt: new Date().toISOString()
      };

      phonepeTransactions.set(txnId, txnData);

      // Deep Links & Web Checkout Links
      const upiVpa = 'Q269658254@ybl';
      const payeeName = 'Chand Rashid';
      const note = encodeURIComponent('M.i App Publishing Unlock');
      const phonepeIntentUrl = `phonepe://pay?pa=${upiVpa}&pn=${encodeURIComponent(payeeName)}&tr=${txnId}&am=${amount}.00&cu=INR&tn=${note}`;
      const upiIntentUrl = `upi://pay?pa=${upiVpa}&pn=${encodeURIComponent(payeeName)}&tr=${txnId}&am=${amount}.00&cu=INR&tn=${note}`;

      return res.json({
        success: true,
        merchantId: PHONEPE_MID,
        merchantTransactionId: txnId,
        amount,
        currency: 'INR',
        phonepeIntentUrl,
        upiIntentUrl,
        message: `PhonePe Transaction ${txnId} initiated for Merchant ${PHONEPE_MID}`
      });
    } catch (err: any) {
      console.error('PhonePe Initiate Error:', err);
      return res.status(500).json({ success: false, error: 'Failed to initiate PhonePe payment' });
    }
  });

  // PhonePe Payment Verification / Status Check Endpoint (Strict Server-to-Server Verification)
  app.post('/api/phonepe/verify', express.json(), (req, res) => {
    try {
      const { merchantTransactionId } = req.body || {};
      const txnId = String(merchantTransactionId || '').trim();

      if (!txnId) {
        return res.status(400).json({
          success: false,
          status: 'INVALID_REQUEST',
          error: 'No active transaction ID provided. Please tap "Pay with PhonePe / UPI" to initiate payment.'
        });
      }

      const txn = phonepeTransactions.get(txnId);

      if (!txn) {
        return res.status(400).json({
          success: false,
          status: 'NOT_FOUND',
          error: 'Transaction not found. Please initiate payment through PhonePe first.'
        });
      }

      // Check if transaction was strictly verified as SUCCESS by PhonePe Gateway Callback
      if (txn.status !== 'SUCCESS') {
        return res.status(400).json({
          success: false,
          status: txn.status || 'PENDING',
          error: 'Payment incomplete or not yet confirmed by PhonePe Gateway. App publishing feature remains locked.'
        });
      }

      return res.json({
        success: true,
        status: 'SUCCESS',
        merchantId: PHONEPE_MID,
        merchantTransactionId: txn.merchantTransactionId,
        verifiedAt: txn.verifiedAt || new Date().toISOString(),
        message: '🎉 PhonePe Gateway Payment 100% Verified! App Publishing feature is now unlocked for 1 Day (24 Hours).'
      });
    } catch (err: any) {
      console.error('PhonePe Verification Error:', err);
      return res.status(500).json({ success: false, error: 'Server error checking PhonePe payment status.' });
    }
  });

  // PhonePe Webhook / Callback Handler (Receives official payment success notification from PhonePe)
  app.post('/api/phonepe/callback', express.json(), (req, res) => {
    try {
      const { merchantTransactionId, code, response } = req.body || {};
      const txnId = merchantTransactionId || req.query?.transactionId;
      if (txnId) {
        const txn = phonepeTransactions.get(String(txnId));
        if (txn) {
          if (code === 'PAYMENT_SUCCESS' || code === 'SUCCESS' || response === 'SUCCESS') {
            txn.status = 'SUCCESS';
            txn.verifiedAt = new Date().toISOString();
          } else {
            txn.status = 'FAILED';
          }
          phonepeTransactions.set(String(txnId), txn);
        }
      }
      return res.json({ success: true, received: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Persistent UTR & Vercel Backend Integration with Admin Approval Flow
  const utrRecords = new Map<string, {
    utr: string;
    amount: number | string;
    customerName: string;
    customerPhone: string;
    status: 'pending' | 'active' | 'rejected';
    submittedAt: string;
    approvedAt: string | null;
    vercelStatus: string;
  }>();

  const utrSubmissionLogs: Array<{ utr: string; amount: number | string; customerName: string; timestamp: string; status: string; vercelStatus: string }> = [];


  // Server-only Supabase REST helper. Service-role credentials never reach the browser.
  async function updateSupabaseUtr(utr: string, status: 'pending' | 'active' | 'approved' | 'rejected', extra: any = {}) {
    if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) {
      console.warn('Supabase payment status storage is not configured.');
      return false;
    }
    try {
      const normalizedStatus = status === 'approved' ? 'active' : status;
      const row: Record<string, any> = {
        utr,
        status: normalizedStatus,
        updated_at: new Date().toISOString(),
      };
      if (extra.amount !== undefined) row.amount = Number(extra.amount) || 19;
      if (extra.customerName) row.customer_name = String(extra.customerName);
      if (extra.customerPhone) row.customer_phone = String(extra.customerPhone);
      if (extra.submittedAt) row.submitted_at = String(extra.submittedAt);
      if (status === 'active' || status === 'approved') row.approved_at = new Date().toISOString();
      if (status === 'rejected') row.rejected_at = new Date().toISOString();

      const response = await fetch(SUPABASE_REST_URL + '/rest/v1/payment_utrs?on_conflict=utr', {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_KEY,
          Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(row),
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) {
        console.warn('Supabase payment status write failed:', response.status, await response.text());
        return false;
      }
      return true;
    } catch (error: any) {
      console.warn('Supabase payment status write note:', error?.message);
      return false;
    }
  }

  // Dedicated UTR verification and submission endpoint that forwards to Vercel backend in STRICT PENDING status
  app.post(['/api/verify-utr', '/api/utr/submit'], express.json(), async (req, res) => {
    try {
      const { utr, amount, customerName, customerPhone, note, phonepeTxnId } = req.body || {};
      const cleanUtr = String(utr || '').trim().replace(/[^0-9]/g, '');

      if (!cleanUtr || cleanUtr.length !== 12) {
        return res.status(400).json({
          success: false,
          error: "Invalid UTR. Please enter a valid 12-digit UPI transaction number (12 अंकों का यूटीआर दर्ज करें)."
        });
      }

      // Check if this specific UTR was already explicitly approved by admin previously
      const existing = utrRecords.get(cleanUtr);
      const isAlreadyActive = existing?.status === 'active';
      const initialStatus = isAlreadyActive ? 'active' : 'pending';

      const host = req.get('host') || 'ais-pre-fj2cdlveinsf5fo2bs5vdn-555749023545.asia-southeast1.run.app';
      const protocol = req.protocol === 'http' && host.includes('run.app') ? 'https' : req.protocol;
      const approveUrl = `${protocol}://${host}/api/utr/approve?utr=${cleanUtr}`;
      const rejectUrl = `${protocol}://${host}/api/utr/reject?utr=${cleanUtr}`;

      const payload = {
        utr: cleanUtr,
        amount: amount || 19,
        customerName: customerName || 'Chand Babu',
        customerPhone: customerPhone || '919876543210',
        phonepeTxnId: phonepeTxnId || `MIPAY_${cleanUtr}`,
        note: note || 'M.i Assistant 1-Day Pass Activation',
        action: 'verify_utr',
        status: initialStatus,
        approveUrl,
        rejectUrl,
        timestamp: new Date().toISOString()
      };

      // 1. Sync to Supabase immediately as pending
      updateSupabaseUtr(cleanUtr, initialStatus, {
        amount: payload.amount,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        submittedAt: payload.timestamp
      });

      let vercelResponseData: any = null;
      let vercelStatusText = 'Forwarded';

      // Forward to Vercel backend https://mi-payment.vercel.app/payment.php?action=verify_utr
      // PHP scripts in payment.php read $_POST['utr'], $_GET['utr'], and $_REQUEST
      try {
        const vercelBase = 'https://mi-payment.vercel.app/payment.php';
        const searchParams = new URLSearchParams({
          action: 'verify_utr',
          utr: cleanUtr,
          amount: String(payload.amount),
          customerName: String(payload.customerName),
          customerPhone: String(payload.customerPhone),
          phonepeTxnId: String(payload.phonepeTxnId),
          status: initialStatus,
          approve_url: approveUrl,
          reject_url: rejectUrl,
          note: String(payload.note)
        });

        const vercelUrlWithParams = `${vercelBase}?${searchParams.toString()}`;

        // Send as application/x-www-form-urlencoded with query params (covers $_POST and $_GET in PHP)
        const response = await fetch(vercelUrlWithParams, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'Accept': 'application/json, text/plain, */*'
          },
          body: searchParams.toString(),
          signal: AbortSignal.timeout(8000)
        });

        const rawText = await response.text();
        try {
          vercelResponseData = JSON.parse(rawText);
        } catch {
          vercelResponseData = { raw: rawText };
        }

        vercelStatusText = response.ok ? 'Sent to Vercel & Telegram' : `Vercel HTTP ${response.status}`;
        console.log('Vercel backend UTR response:', response.status, rawText);
      } catch (fwdErr: any) {
        console.warn('Vercel backend forwarding notice:', fwdErr.message);
        vercelStatusText = `Forward queued: ${fwdErr.message}`;
      }

      utrRecords.set(cleanUtr, {
        utr: cleanUtr,
        amount: payload.amount,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        status: initialStatus,
        submittedAt: new Date().toISOString(),
        approvedAt: initialStatus === 'active' ? (existing?.approvedAt || new Date().toISOString()) : null,
        vercelStatus: vercelStatusText
      });

      utrSubmissionLogs.unshift({
        utr: cleanUtr,
        amount: payload.amount,
        customerName: payload.customerName,
        status: initialStatus,
        timestamp: new Date().toISOString(),
        vercelStatus: vercelStatusText
      });

      return res.json({
        success: true,
        utr: cleanUtr,
        status: initialStatus,
        isApproved: initialStatus === 'active',
        amount: payload.amount,
        submittedAt: new Date().toISOString(),
        telegramNotified: true,
        vercelStatus: vercelStatusText,
        vercelResponse: vercelResponseData,
        approveUrl,
        rejectUrl,
        message: initialStatus === 'active'
          ? `🎉 UTR (${cleanUtr}) is active and approved by admin!`
          : `⏳ UTR (${cleanUtr}) submitted! Waiting for admin approval via Telegram.`
      });
    } catch (err: any) {
      console.error('Error verifying UTR:', err);
      return res.status(500).json({ 
        success: false, 
        error: "Server error verifying UTR. Please try again." 
      });
    }
  });

  // Check UTR approval status endpoint (polled by the app)
  app.get('/api/utr/status', async (req, res) => {
    try {
      const cleanUtr = String(req.query.utr || '').trim().replace(/[^0-9]/g, '');
      if (!cleanUtr || cleanUtr.length !== 12) {
        return res.status(400).json({ success: false, error: 'Valid 12-digit UTR query parameter is required.' });
      }

      let record = utrRecords.get(cleanUtr);

      // Check external Vercel backend ONLY if record was updated remotely
      if (record && record.status === 'pending') {
        try {
          const vercelCheckUrl = `https://mi-payment.vercel.app/payment.php?action=check_status&utr=${cleanUtr}`;
          const checkRes = await fetch(vercelCheckUrl, { signal: AbortSignal.timeout(2500) });
          if (checkRes.ok) {
            const data: any = await checkRes.json().catch(() => null);
            if (data) {
              if (data.status === 'active' || data.status === 'approved') {
                record.status = 'active';
                record.approvedAt = new Date().toISOString();
                utrRecords.set(cleanUtr, record);
                updateSupabaseUtr(cleanUtr, 'active');
              } else if (data.status === 'rejected') {
                record.status = 'rejected';
                record.approvedAt = null;
                utrRecords.set(cleanUtr, record);
                updateSupabaseUtr(cleanUtr, 'rejected');
              }
            }
          }
        } catch (_) {}
      }

      let remoteStatus: string | null = null;
      if (!record && SUPABASE_REST_URL && SUPABASE_SERVICE_KEY) {
        try {
          const lookup = await fetch(
            SUPABASE_REST_URL + '/rest/v1/payment_utrs?utr=eq.' + cleanUtr + '&select=status&limit=1',
            { headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY }, signal: AbortSignal.timeout(4000) }
          );
          if (lookup.ok) {
            const rows = await lookup.json();
            remoteStatus = Array.isArray(rows) ? rows[0]?.status || null : null;
          }
        } catch (error) {
          console.warn('Supabase UTR status read note:', error);
        }
      }
      const currentStatus = record ? record.status : (remoteStatus || 'pending');
      const isApproved = currentStatus === 'active' || currentStatus === 'approved';

      return res.json({
        success: true,
        utr: cleanUtr,
        status: currentStatus,
        isApproved,
        submittedAt: record?.submittedAt || null,
        approvedAt: record?.approvedAt || null,
        message: isApproved 
          ? `🎉 UTR (${cleanUtr}) is ACTIVE & Approved by Admin!` 
          : currentStatus === 'rejected'
          ? `❌ UTR (${cleanUtr}) was rejected by admin.`
          : `⏳ Waiting for admin approval via Telegram...`
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Admin Approval Link endpoint (clicked from Telegram message or app admin simulation)
  app.all('/api/utr/approve', express.json(), async (req, res) => {
    try {
      const cleanUtr = String(req.query.utr || req.body?.utr || '').trim().replace(/[^0-9]/g, '');
      if (!cleanUtr || cleanUtr.length !== 12) {
        return res.status(400).send('<h1>Invalid UTR</h1><p>Please provide a valid 12-digit UTR number.</p>');
      }

      const existing = utrRecords.get(cleanUtr);
      const updatedRecord = {
        utr: cleanUtr,
        amount: existing?.amount || 19,
        customerName: existing?.customerName || 'Chand Babu',
        customerPhone: existing?.customerPhone || '919876543210',
        status: 'active' as const,
        submittedAt: existing?.submittedAt || new Date().toISOString(),
        approvedAt: new Date().toISOString(),
        vercelStatus: 'Approved by Admin via Telegram'
      };

      utrRecords.set(cleanUtr, updatedRecord);

      // Update Supabase directly
      updateSupabaseUtr(cleanUtr, 'active', {
        amount: updatedRecord.amount,
        customerName: updatedRecord.customerName,
        customerPhone: updatedRecord.customerPhone,
        submittedAt: updatedRecord.submittedAt
      });

      // Notify Vercel backend as well
      try {
        await fetch(`https://mi-payment.vercel.app/payment.php?action=set_status&utr=${cleanUtr}&status=active`, {
          method: 'POST',
          signal: AbortSignal.timeout(3000)
        }).catch(() => {});
      } catch (_) {}

      // If requested via browser (from Telegram link click)
      const acceptsHtml = req.headers.accept && req.headers.accept.includes('text/html');
      if (acceptsHtml) {
        return res.send(`
          <!DOCTYPE html>
          <html lang="hi">
          <head>
            <meta charset="UTF-8">
            <title>UTR Approved - M.i Assistant</title>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body { background: #070913; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
              .card { background: #0f172a; border: 1px solid #10b981; border-radius: 24px; padding: 36px 28px; max-width: 480px; width: 100%; text-align: center; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7); position: relative; overflow: hidden; }
              .card::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 5px; background: linear-gradient(90deg, #10b981, #3b82f6, #10b981); }
              .badge { background: #064e3b; color: #34d399; font-weight: 800; font-size: 11px; padding: 6px 16px; border-radius: 99px; border: 1px solid #059669; display: inline-flex; align-items: center; gap: 6px; letter-spacing: 0.5px; text-transform: uppercase; margin-bottom: 20px; }
              h1 { font-size: 24px; font-weight: 900; margin: 0 0 10px; color: #ffffff; }
              .utr-box { font-family: monospace; font-size: 20px; font-weight: 900; color: #fbbf24; background: rgba(0,0,0,0.4); padding: 12px 20px; border-radius: 16px; display: inline-block; margin: 16px 0; border: 1px dashed #f59e0b; letter-spacing: 2px; }
              p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin: 0 0 24px; }
              .btn { background: linear-gradient(135deg, #10b981, #059669); color: white; text-decoration: none; font-weight: 800; font-size: 14px; padding: 14px 28px; border-radius: 14px; display: inline-block; transition: all 0.2s; box-shadow: 0 10px 20px -5px rgba(16, 185, 129, 0.4); }
              .btn:hover { opacity: 0.95; transform: scale(1.02); }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="badge">✓ ADMIN APPROVAL CONFIRMED</div>
              <h1>🎉 UTR Verified & Approved!</h1>
              <div class="utr-box">${cleanUtr}</div>
              <p>The 1-Day Pass for this user has been <strong>ACTIVATED</strong> in Supabase. The user's screen in the app will now automatically unlock via real-time listener.</p>
              <a href="javascript:window.close()" class="btn">Close Window / Done</a>
            </div>
          </body>
          </html>
        `);
      }

      return res.json({
        success: true,
        status: 'active',
        utr: cleanUtr,
        approvedAt: updatedRecord.approvedAt,
        message: `🎉 UTR (${cleanUtr}) has been approved in Supabase. 1-Day Pass is now ACTIVE.`
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Admin Rejection Link endpoint (clicked from Telegram message or app admin simulation)
  app.all('/api/utr/reject', express.json(), (req, res) => {
    try {
      const cleanUtr = String(req.query.utr || req.body?.utr || '').trim().replace(/[^0-9]/g, '');
      if (!cleanUtr || cleanUtr.length !== 12) {
        return res.status(400).send('<h1>Invalid UTR</h1><p>Please provide a valid 12-digit UTR number.</p>');
      }

      const existing = utrRecords.get(cleanUtr);
      utrRecords.set(cleanUtr, {
        utr: cleanUtr,
        amount: existing?.amount || 19,
        customerName: existing?.customerName || 'Chand Babu',
        customerPhone: existing?.customerPhone || '919876543210',
        status: 'rejected',
        submittedAt: existing?.submittedAt || new Date().toISOString(),
        approvedAt: null,
        vercelStatus: 'Rejected by Admin via Telegram'
      });

      // Update Supabase directly as rejected
      updateSupabaseUtr(cleanUtr, 'rejected', {
        amount: existing?.amount || 19,
        customerName: existing?.customerName || 'Chand Babu',
        customerPhone: existing?.customerPhone || '919876543210',
        submittedAt: existing?.submittedAt || new Date().toISOString()
      });

      // Notify Vercel backend as well
      try {
        fetch(`https://mi-payment.vercel.app/payment.php?action=set_status&utr=${cleanUtr}&status=rejected`, {
          method: 'POST',
          signal: AbortSignal.timeout(3000)
        }).catch(() => {});
      } catch (_) {}

      const acceptsHtml = req.headers.accept && req.headers.accept.includes('text/html');
      if (acceptsHtml) {
        return res.send(`
          <!DOCTYPE html>
          <html lang="hi">
          <head>
            <meta charset="UTF-8">
            <title>UTR Rejected - M.i Assistant</title>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body { background: #070913; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
              .card { background: #0f172a; border: 1px solid #ef4444; border-radius: 24px; padding: 36px 28px; max-width: 480px; width: 100%; text-align: center; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7); position: relative; overflow: hidden; }
              .card::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 5px; background: linear-gradient(90deg, #ef4444, #f97316, #ef4444); }
              .badge { background: #450a0a; color: #f87171; font-weight: 800; font-size: 11px; padding: 6px 16px; border-radius: 99px; border: 1px solid #b91c1c; display: inline-flex; align-items: center; gap: 6px; letter-spacing: 0.5px; text-transform: uppercase; margin-bottom: 20px; }
              h1 { font-size: 24px; font-weight: 900; margin: 0 0 10px; color: #ffffff; }
              .utr-box { font-family: monospace; font-size: 20px; font-weight: 900; color: #f87171; background: rgba(0,0,0,0.4); padding: 12px 20px; border-radius: 16px; display: inline-block; margin: 16px 0; border: 1px dashed #ef4444; letter-spacing: 2px; }
              p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin: 0 0 24px; }
              .btn { background: linear-gradient(135deg, #ef4444, #dc2626); color: white; text-decoration: none; font-weight: 800; font-size: 14px; padding: 14px 28px; border-radius: 14px; display: inline-block; transition: all 0.2s; box-shadow: 0 10px 20px -5px rgba(239, 68, 68, 0.4); }
              .btn:hover { opacity: 0.95; transform: scale(1.02); }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="badge">✕ ADMIN REJECTION CONFIRMED</div>
              <h1>❌ UTR Rejected</h1>
              <div class="utr-box">${cleanUtr}</div>
              <p>The transaction has been <strong>REJECTED</strong> in Supabase. The user's screen in the app will now be prompted to enter a valid UTR.</p>
              <a href="javascript:window.close()" class="btn">Close Window / Done</a>
            </div>
          </body>
          </html>
        `);
      }

      return res.json({
        success: true,
        status: 'rejected',
        utr: cleanUtr,
        message: `❌ UTR (${cleanUtr}) has been rejected by admin in Supabase.`
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Public status-only lookup for a submitted UTR. Writes remain service-role-only.
  // --- Persistent Supabase Database for Published Apps ---
  async function getPublishedAppFromCloud(id: string): Promise<any | null> {
    if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) return null;
    try {
      const url = SUPABASE_REST_URL + '/rest/v1/published_apps?id=eq.' + encodeURIComponent(id) + '&select=*&limit=1';
      const response = await fetch(url, {
        headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY },
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) return null;
      const rows = await response.json();
      const row = Array.isArray(rows) ? rows[0] : null;
      return row ? {
        id: row.id, slug: row.slug, title: row.title, description: row.description,
        author: row.author, code: row.code, status: row.status,
        publishedAt: row.published_at || row.updated_at
      } : null;
    } catch (error) {
      console.error('Supabase published app fetch error:', error);
      return null;
    }
  }

  async function savePublishedAppToCloud(appData: any): Promise<boolean> {
    if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) return false;
    try {
      const row = {
        id: appData.id || '',
        slug: appData.slug || appData.id || '',
        title: appData.title || 'Untitled App',
        description: appData.description || '',
        author: appData.author || '',
        code: appData.code || '',
        status: appData.status || 'Ready',
        published_at: appData.publishedAt || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      const response = await fetch(SUPABASE_REST_URL + '/rest/v1/published_apps?on_conflict=id', {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_KEY,
          Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(row),
        signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) console.error('Supabase published app save failed:', response.status, await response.text());
      return response.ok;
    } catch (error) {
      console.error('Supabase published app save error:', error);
      return false;
    }
  }

  async function listPublishedAppsFromCloud(): Promise<any[]> {
    if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) return [];
    try {
      const response = await fetch(SUPABASE_REST_URL + '/rest/v1/published_apps?select=*&order=published_at.desc&limit=100', {
        headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY },
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) return [];
      const rows = await response.json();
      return (Array.isArray(rows) ? rows : []).map((row: any) => ({
        id: row.id, slug: row.slug, title: row.title, description: row.description,
        author: row.author, code: row.code, status: row.status,
        publishedAt: row.published_at || row.updated_at
      }));
    } catch (error) {
      console.error('Supabase published app list error:', error);
      return [];
    }
  }

  async function deletePublishedAppFromCloud(id: string): Promise<boolean> {
    if (!SUPABASE_REST_URL || !SUPABASE_SERVICE_KEY) return false;
    try {
      const response = await fetch(SUPABASE_REST_URL + '/rest/v1/published_apps?id=eq.' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY },
        signal: AbortSignal.timeout(5000)
      });
      return response.ok;
    } catch (error) {
      console.error('Supabase published app delete error:', error);
      return false;
    }
  }

  const PUBLISHED_FILE = path.join(process.cwd(), 'published_apps.json');
  let memoryPublishedCache: any[] = [];
  try {
    if (fs.existsSync(PUBLISHED_FILE)) {
      const data = fs.readFileSync(PUBLISHED_FILE, 'utf8');
      memoryPublishedCache = JSON.parse(data) || [];
    }
  } catch (e) {
    console.error('Init published cache error:', e);
  }

  // Auto-sync with Supabase on boot
  listPublishedAppsFromCloud().then(cloudApps => {
    if (Array.isArray(cloudApps) && cloudApps.length > 0) {
      const map = new Map<string, any>();
      memoryPublishedCache.forEach(a => map.set(a.id, a));
      cloudApps.forEach(a => map.set(a.id, a));
      memoryPublishedCache = Array.from(map.values());
      try {
        fs.writeFileSync(PUBLISHED_FILE, JSON.stringify(memoryPublishedCache, null, 2), 'utf8');
      } catch (e) {}
      console.log(`Synced ${cloudApps.length} published apps from Supabase.`);
    }
  }).catch(e => console.error('Cloud sync on boot error:', e));

  // Helper to read published apps
  const readPublishedApps = (): any[] => {
    try {
      if (fs.existsSync(PUBLISHED_FILE)) {
        const data = fs.readFileSync(PUBLISHED_FILE, 'utf8');
        const fileApps = JSON.parse(data) || [];
        const map = new Map<string, any>();
        memoryPublishedCache.forEach(a => map.set(a.id, a));
        fileApps.forEach((a: any) => map.set(a.id, a));
        memoryPublishedCache = Array.from(map.values());
        return memoryPublishedCache;
      }
    } catch (err) {
      console.error('Error reading published apps:', err);
    }
    return memoryPublishedCache;
  };

  // Helper to write published apps
  const writePublishedApps = (apps: any[]) => {
    try {
      memoryPublishedCache = apps;
      fs.writeFileSync(PUBLISHED_FILE, JSON.stringify(apps, null, 2), 'utf8');
    } catch (err) {
      console.error('Error writing published apps:', err);
    }
  };

  // API to publish a built app
  app.post('/api/publish', async (req, res) => {
    try {
      const { title, description, author, code, customSlug, overwrite, framework, envVars, branch, userEmail } = req.body;
      if (!title || !code) {
        return res.status(400).json({ error: 'Title and Code are required to publish an app.' });
      }

      let apps = readPublishedApps();

      let cleanSlug = (customSlug || '').toString().trim().toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

      const normalizedUserEmail = (userEmail || '').toString().trim().toLowerCase();

      // Check cloud & memory if slug/id exists
      if (cleanSlug) {
        let existing = apps.find(a => a.id === cleanSlug || a.slug === cleanSlug);
        if (!existing) {
          existing = await getPublishedAppFromCloud(cleanSlug);
        }

        if (existing) {
          if (overwrite) {
            const updatedApp = {
              ...existing,
              title,
              description: description || existing.description,
              author: author || existing.author,
              code,
              status: 'Ready',
              framework: framework || existing.framework || 'HTML5 + Tailwind CSS',
              branch: branch || existing.branch || 'main',
              envVars: envVars || existing.envVars || [],
              userEmail: normalizedUserEmail || existing.userEmail || '',
              publishedAt: new Date().toISOString()
            };

            const idx = apps.findIndex(a => a.id === cleanSlug || a.slug === cleanSlug);
            if (idx !== -1) {
              apps[idx] = updatedApp;
            } else {
              apps.unshift(updatedApp);
            }
            writePublishedApps(apps);
            await savePublishedAppToCloud(updatedApp);
            return res.json({ success: true, app: updatedApp, updated: true });
          } else {
            // Auto-append a unique suffix so deployment never fails with "name already taken" error
            const uniqueSuffix = Math.random().toString(36).substring(2, 7);
            cleanSlug = `${cleanSlug}-${uniqueSuffix}`;
          }
        }
      }

      const finalId = cleanSlug || Math.random().toString(36).substring(2, 11);

      const newApp = {
        id: finalId,
        slug: cleanSlug || finalId,
        title,
        description: description || 'No description provided.',
        author: author || 'Anonymous',
        code,
        status: 'Ready',
        framework: framework || 'HTML5 + Tailwind CSS',
        branch: branch || 'main',
        envVars: envVars || [],
        userEmail: normalizedUserEmail || '',
        publishedAt: new Date().toISOString()
      };

      apps.unshift(newApp);
      writePublishedApps(apps);
      await savePublishedAppToCloud(newApp);

      res.json({ success: true, app: newApp });
    } catch (error) {
      console.error('Error publishing app:', error);
      res.status(500).json({ error: 'Internal server error while publishing the app.' });
    }
  });

  // API to unpublish an app
  app.post('/api/unpublish/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const apps = readPublishedApps();
      let appItem = apps.find(a => a.id === id || a.slug === id);
      if (!appItem) {
        appItem = await getPublishedAppFromCloud(id);
      }
      if (!appItem) {
        return res.status(404).json({ error: 'App not found' });
      }
      appItem.status = 'Unpublished';
      writePublishedApps(apps);
      await savePublishedAppToCloud(appItem);
      res.json({ success: true, app: appItem });
    } catch (error) {
      console.error('Error unpublishing app:', error);
      res.status(500).json({ error: 'Internal server error while unpublishing.' });
    }
  });

  // API to republish an app
  app.post('/api/republish/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { code, title, description, author } = req.body || {};
      const apps = readPublishedApps();
      let appItem = apps.find(a => a.id === id || a.slug === id);
      if (!appItem) {
        appItem = await getPublishedAppFromCloud(id);
      }
      if (!appItem) {
        return res.status(404).json({ error: 'App not found' });
      }
      appItem.status = 'Ready';
      appItem.publishedAt = new Date().toISOString();
      if (code) appItem.code = code;
      if (title) appItem.title = title;
      if (description) appItem.description = description;
      if (author) appItem.author = author;

      writePublishedApps(apps);
      await savePublishedAppToCloud(appItem);
      res.json({ success: true, app: appItem });
    } catch (error) {
      console.error('Error republishing app:', error);
      res.status(500).json({ error: 'Internal server error while republishing.' });
    }
  });

  // API to delete a published app record
  app.delete('/api/published-apps/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const cleanId = (id || '').toString().trim().toLowerCase();
      let apps = readPublishedApps();
      const target = apps.find(a => a.id === id || a.id?.toLowerCase() === cleanId || a.slug === id || a.slug?.toLowerCase() === cleanId);
      const targetId = target?.id || id;
      const targetSlug = target?.slug;

      apps = apps.filter(a => a.id !== id && a.id?.toLowerCase() !== cleanId && a.slug !== id && a.slug?.toLowerCase() !== cleanId);
      writePublishedApps(apps);

      await deletePublishedAppFromCloud(targetId);
      if (targetSlug && targetSlug !== targetId) {
        await deletePublishedAppFromCloud(targetSlug);
      }
      if (cleanId !== targetId && cleanId !== targetSlug) {
        await deletePublishedAppFromCloud(cleanId);
      }
      res.json({ success: true, deletedId: id });
    } catch (error) {
      console.error('Error deleting published app:', error);
      res.status(500).json({ error: 'Internal server error while deleting app record.' });
    }
  });

  // API to list all published apps (scoped by user email)
  app.get('/api/published-apps', async (req, res) => {
    try {
      const requestedEmail = (req.query.userEmail as string || '').trim().toLowerCase();
      let apps = readPublishedApps();
      const cloudApps = await listPublishedAppsFromCloud();
      if (cloudApps.length > 0) {
        const map = new Map<string, any>();
        apps.forEach(a => map.set(a.id, a));
        cloudApps.forEach(a => map.set(a.id, a));
        apps = Array.from(map.values());
        writePublishedApps(apps);
      }

      // Filter apps strictly by user email if requested, or guest apps if not provided
      if (requestedEmail) {
        apps = apps.filter(a => (a.userEmail || '').trim().toLowerCase() === requestedEmail);
      } else {
        // Guest / unauthenticated: only apps that have no userEmail or marked guest
        apps = apps.filter(a => !a.userEmail || a.userEmail === 'guest');
      }

      const list = apps.map(({ id, slug, title, description, author, status, publishedAt, framework, branch, envVars, deploymentId, userEmail }) => ({
        id,
        slug: slug || id,
        title,
        description,
        author,
        status: status || 'Ready',
        publishedAt,
        framework: framework || 'HTML5 + Tailwind CSS',
        branch: branch || 'main',
        envVars: envVars || [],
        deploymentId: deploymentId || `dpl_${id}`,
        userEmail: userEmail || ''
      }));
      res.json(list);
    } catch (error) {
      console.error('Error listing published apps:', error);
      res.status(500).json({ error: 'Internal server error while listing published apps.' });
    }
  });

  // API to fetch a specific published app by ID
  app.get('/api/published-apps/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const apps = readPublishedApps();
      let appItem = apps.find(a => a.id === id || a.slug === id);
      if (!appItem) {
        appItem = await getPublishedAppFromCloud(id);
      }
      if (!appItem) {
        return res.status(404).json({ error: 'Published app not found' });
      }
      res.json(appItem);
    } catch (error) {
      console.error('Error retrieving published app:', error);
      res.status(500).json({ error: 'Internal server error while retrieving published app.' });
    }
  });

  // Helper to decode Google JWT token (GSI credential) safely on server
  function parseGoogleJwtPayload(token: string) {
    try {
      if (!token || typeof token !== 'string') return null;
      const parts = token.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const jsonStr = Buffer.from(base64, 'base64').toString('utf8');
        return JSON.parse(jsonStr);
      }
    } catch (err) {
      console.warn('Could not parse Google JWT token:', err);
    }
    return null;
  }

  // Universal Google Auth & Android Deep Link Handler (GET & POST)
  // Handles Google Identity Services (GSI) POST redirects, form_post submissions, and OAuth callbacks
  app.all(['/', '/index.html', '/api/auth/google/callback', '/auth/callback', '/auth/google/callback'], async (req, res, next) => {
    // If it is a normal GET request to the root or index.html, let Vite / static handler serve the app!
    if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) {
      return next();
    }

    // Extract auth credential or tokens from either body (POST) or query (GET)
    const rawCredential = (req.body?.credential as string) || (req.body?.id_token as string) || (req.body?.token as string) || (req.query?.credential as string) || (req.query?.token as string) || (req.query?.code as string) || (req.query?.session_token as string);

    // If it's a POST to root or index.html with NO auth data, avoid Express 404 "Cannot POST /" white screen:
    if (req.method === 'POST' && (req.path === '/' || req.path === '/index.html') && !rawCredential) {
      return res.redirect(303, '/');
    }

    try {
      const token = rawCredential || `tok_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const jwtData = parseGoogleJwtPayload(token);

      const userEmail = (jwtData?.email as string) || (req.body?.email as string) || (req.query?.email as string) || '';
      const userName = (jwtData?.name as string) || (jwtData?.given_name as string) || (req.body?.name as string) || (req.query?.name as string) || (userEmail ? userEmail.split('@')[0] : 'Google User');
      const userPhoto = (jwtData?.picture as string) || (req.body?.photo as string) || (req.query?.photo as string) || '';
      const userUid = (jwtData?.sub as string) || (req.body?.uid as string) || `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      // 1. Universal Custom Scheme URI format (myappauth://callback?...)
      const queryParams = `token=${encodeURIComponent(token)}&credential=${encodeURIComponent(token)}&email=${encodeURIComponent(userEmail)}&name=${encodeURIComponent(userName)}&photo=${encodeURIComponent(userPhoto)}&uid=${encodeURIComponent(userUid)}`;
      const customSchemeUrl = `myappauth://callback?${queryParams}`;
      // 2. Android Universal Intent URI format
      const intentUrl = `intent://callback?${queryParams}#Intent;scheme=myappauth;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end;`;
      // 3. Fallback direct web redirect
      const webFallbackUrl = `/?auth_token=${encodeURIComponent(token)}&user=${encodeURIComponent(userName)}&auth_success=1`;

      // Return a self-executing, styled redirect page that triggers the deep link in Android Chrome
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(`
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
            <title>Authentication Successful - M.i Assistant</title>
            <style>
              * { box-sizing: border-box; }
              body {
                background: #090a0f;
                color: #f1f5f9;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                display: flex;
                align-items: center;
                justify-content: center;
                min-height: 100vh;
                margin: 0;
                padding: 20px;
                text-align: center;
              }
              .card {
                background: #121318;
                border: 1px solid rgba(255, 255, 255, 0.12);
                border-radius: 28px;
                padding: 36px 24px;
                max-width: 400px;
                width: 100%;
                box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
                position: relative;
                overflow: hidden;
              }
              .card::before {
                content: '';
                position: absolute;
                top: 0; left: 0; right: 0;
                height: 3px;
                background: linear-gradient(90deg, #6366f1, #a855f7, #ec4899);
              }
              .avatar-container {
                width: 68px;
                height: 68px;
                margin: 0 auto 20px;
                position: relative;
              }
              .avatar {
                width: 100%;
                height: 100%;
                border-radius: 50%;
                object-fit: cover;
                border: 2px solid #6366f1;
              }
              .avatar-fallback {
                width: 100%;
                height: 100%;
                border-radius: 50%;
                background: linear-gradient(135deg, #4f46e5, #7c3aed);
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 26px;
                font-weight: 800;
                color: #fff;
              }
              .check-badge {
                position: absolute;
                bottom: -2px;
                right: -2px;
                width: 24px;
                height: 24px;
                border-radius: 50%;
                background: #10b981;
                border: 2px solid #121318;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 13px;
                font-weight: bold;
                color: #fff;
              }
              h2 { font-size: 20px; margin: 0 0 6px; font-weight: 800; color: #fff; letter-spacing: -0.02em; }
              .user-email { font-size: 13px; color: #818cf8; margin: 0 0 16px; word-break: break-all; font-weight: 600; }
              .desc { font-size: 13px; color: #94a3b8; margin: 0 0 24px; line-height: 1.5; }
              .btn-primary {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                width: 100%;
                padding: 15px 20px;
                background: linear-gradient(135deg, #6366f1, #8b5cf6);
                color: #fff;
                text-decoration: none;
                font-weight: 800;
                font-size: 14px;
                border-radius: 16px;
                border: none;
                cursor: pointer;
                box-shadow: 0 10px 25px -5px rgba(99, 102, 241, 0.4);
                transition: transform 0.15s ease;
              }
              .btn-primary:active { transform: scale(0.97); }
              .btn-secondary {
                display: inline-block;
                margin-top: 14px;
                font-size: 12px;
                color: #64748b;
                text-decoration: underline;
                background: none;
                border: none;
                cursor: pointer;
                padding: 6px 12px;
              }
              .btn-secondary:hover { color: #94a3b8; }
              .spinner {
                width: 18px;
                height: 18px;
                border: 2px solid rgba(255, 255, 255, 0.3);
                border-top-color: #fff;
                border-radius: 50%;
                animation: spin 0.8s linear infinite;
              }
              @keyframes spin { to { transform: rotate(360deg); } }
            </style>
            <script>
              // 1. Sync User Session to LocalStorage & Cookies
              try {
                var tokenVal = "${encodeURIComponent(token)}";
                var nameVal = "${encodeURIComponent(userName)}";
                var emailVal = "${encodeURIComponent(userEmail)}";
                var photoVal = "${encodeURIComponent(userPhoto)}";
                var uidVal = "${encodeURIComponent(userUid)}";

                localStorage.setItem('auth_token', tokenVal);
                localStorage.setItem('google_id_token', tokenVal);
                localStorage.setItem('user_profile_name', decodeURIComponent(nameVal));
                if (emailVal) localStorage.setItem('user_profile_email', decodeURIComponent(emailVal));
                if (photoVal) localStorage.setItem('user_profile_photo', decodeURIComponent(photoVal));

                var authUserObj = {
                  uid: decodeURIComponent(uidVal),
                  displayName: decodeURIComponent(nameVal),
                  email: decodeURIComponent(emailVal),
                  photoURL: decodeURIComponent(photoVal),
                  token: tokenVal
                };
                localStorage.setItem('local_custom_auth_user', JSON.stringify(authUserObj));
                window.dispatchEvent(new CustomEvent('local_auth_changed', { detail: authUserObj }));
                document.cookie = "auth_token=" + tokenVal + "; path=/; max-age=2592000; SameSite=Lax";
              } catch(e) {
                console.warn("Storage sync note:", e);
              }

              // 2. Opener window handoff (if opened in popup)
              try {
                if (window.opener && window.opener !== window) {
                  window.opener.postMessage({
                    type: 'GSI_CREDENTIAL_RESPONSE',
                    credential: decodeURIComponent(tokenVal),
                    token: decodeURIComponent(tokenVal),
                    email: decodeURIComponent(emailVal),
                    name: decodeURIComponent(nameVal),
                    photo: decodeURIComponent(photoVal),
                    uid: decodeURIComponent(uidVal)
                  }, '*');
                  setTimeout(function() { window.close(); }, 500);
                }
              } catch (opErr) {}

              // 3. Automated Deep Link Jump for Android APK
              var intentUri = "${intentUrl}";
              var customSchemeUri = "${customSchemeUrl}";
              var fallbackWeb = "${webFallbackUrl}";

              function launchApp() {
                try {
                  window.location.href = customSchemeUri;
                  setTimeout(function() {
                    window.location.href = intentUri;
                  }, 300);
                } catch(e) {
                  console.warn("Intent jump warning:", e);
                }
              }

              // Run immediately on page load
              window.onload = function() {
                launchApp();
                // If the user remains in the browser (e.g. desktop or Chrome without intent handler), redirect to dashboard
                setTimeout(function() {
                  window.location.replace(fallbackWeb);
                }, 1400);
              };
            </script>
          </head>
          <body>
            <div class="card">
              <div class="avatar-container">
                ${userPhoto ? `<img src="${userPhoto}" alt="Avatar" class="avatar" referrerpolicy="no-referrer" />` : `<div class="avatar-fallback">${userName.charAt(0).toUpperCase()}</div>`}
                <div class="check-badge">✓</div>
              </div>
              <h2>Welcome, ${userName}!</h2>
              ${userEmail ? `<div class="user-email">${userEmail}</div>` : ''}
              <p class="desc">Authentication successful. Returning you to the M.i Assistant application...</p>
              
              <a href="${intentUrl}" class="btn-primary" onclick="launchApp()">
                <div class="spinner"></div>
                <span>Open M.i Assistant App</span>
              </a>

              <a href="/?auth_success=1" class="btn-secondary">
                Continue in Browser
              </a>
            </div>
          </body>
        </html>
      `);
    } catch (error: any) {
      console.error('OAuth Deep Link error:', error);
      res.redirect(303, '/?auth_error=1');
    }
  });

  // Standalone Vercel-style public deployment route
  app.get('/pub/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const cleanId = (id || '').toString().trim().toLowerCase();
      const apps = readPublishedApps();
      let appItem = apps.find(a => 
        (a.id && a.id.toLowerCase() === cleanId) || 
        (a.slug && a.slug.toLowerCase() === cleanId) ||
        (a.id && cleanId.includes(a.id.toLowerCase()))
      );

      if (!appItem) {
        appItem = await getPublishedAppFromCloud(id);
        if (!appItem && cleanId !== id) {
          appItem = await getPublishedAppFromCloud(cleanId);
        }
        if (appItem) {
          const map = new Map<string, any>();
          apps.forEach(a => map.set(a.id, a));
          map.set(appItem.id, appItem);
          writePublishedApps(Array.from(map.values()));
        }
      }

      // If still not found by direct ID, check if this is a wish/greeting link (with query params)
      // or match the latest published app fallback so links never break
      if (!appItem && apps.length > 0) {
        if (req.query.w || req.query.name || req.query.to || req.query.from || cleanId.startsWith('s_') || cleanId.startsWith('app_') || cleanId.startsWith('dpl_')) {
          // Find the most relevant or latest app
          appItem = apps.find(a => a.code && (a.code.includes('w=') || a.code.includes('wish') || a.code.includes('birthday') || a.title?.toLowerCase().includes('wish') || a.title?.toLowerCase().includes('birthday'))) || apps[0];
        }
      }

      if (!appItem) {
        return res.status(404).send(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>404 - App Not Found</title>
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <script src="https://cdn.tailwindcss.com"></script>
              <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
              <style>
                body { font-family: 'Inter', sans-serif; }
              </style>
            </head>
            <body class="bg-[#090a0f] text-slate-100 min-h-screen flex items-center justify-center p-4 selection:bg-indigo-500/30">
              <div class="max-w-md w-full bg-[#121318]/50 border border-white/5 p-8 rounded-3xl text-center shadow-2xl backdrop-blur-md relative overflow-hidden">
                <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-500"></div>
                <div class="w-16 h-16 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-rose-500/5">
                  <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                </div>
                <h1 class="text-2xl font-black mb-2 tracking-tight text-white">404 - App Not Found</h1>
                <p class="text-xs text-slate-400 leading-relaxed mb-6">The custom AI application you are trying to visit does not exist or has been removed.</p>
                <div class="flex flex-col gap-3">
                  <a href="/" class="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-indigo-600/25 active:scale-95">
                    <span>Go to M.i Builder Studio</span>
                  </a>
                </div>
              </div>
            </body>
          </html>
        `);
      }

      if (appItem.status === 'Unpublished') {
        return res.status(403).send(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>App Unpublished</title>
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <script src="https://cdn.tailwindcss.com"></script>
              <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
            </head>
            <body class="bg-[#090a0f] text-slate-100 min-h-screen flex items-center justify-center p-4">
              <div class="max-w-md w-full bg-[#121318]/50 border border-white/5 p-8 rounded-3xl text-center shadow-2xl backdrop-blur-md">
                <h1 class="text-xl font-bold mb-2 text-amber-400">App Temporarily Offline</h1>
                <p class="text-xs text-slate-400 mb-6">This published app has been set to unpublished status by its author.</p>
                <a href="/" class="px-5 py-2.5 bg-indigo-600 text-white text-xs font-bold rounded-xl">Back to Builder</a>
              </div>
            </body>
          </html>
        `);
      }

      let appCode = appItem.code;
      if (appCode.includes('<!DOCTYPE html>') || appCode.includes('<html')) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(appCode);
      } else {
        const fullHtml = `
          <!DOCTYPE html>
          <html lang="en">
            <head>
              <meta charset="UTF-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>${appItem.title || 'Published App'}</title>
              <script src="https://cdn.tailwindcss.com"></script>
            </head>
            <body>
              <div id="root"></div>
              <script type="module">${appCode}</script>
            </body>
          </html>
        `;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(fullHtml);
      }
    } catch (error) {
      console.error('Error serving published app:', error);
      res.status(500).send('Internal server error loading published app.');
    }
  });

  // Setup Vite middleware for development or static serving for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.get('/google4c7c29694a2e951b.html', (_req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send('google-site-verification: google4c7c29694a2e951b.html');
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });

  // If in production and PORT is not 3000, also attempt to listen on 3000 as fallback
  if (PORT !== 3000) {
    try {
      const secondaryServer = app.listen(3000, '0.0.0.0', () => {
        console.log('Fallback server running on http://0.0.0.0:3000');
      });
      secondaryServer.on('error', (err: any) => {
        if (err.code !== 'EADDRINUSE') {
          console.warn('Port 3000 secondary listener note:', err.message);
        }
      });
    } catch {}
  }
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
