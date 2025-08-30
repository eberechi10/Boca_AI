// Minimal mock analysis API for MVP
// Usage: npm install express multer cors
// Then run: node server/index.js

const path = require('path');
const dotenv = require('dotenv');
// Load env from server/.env then fallback to project root .env
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();
const express = require('express');
const multer = require('multer');
const cors = require('cors');

const upload = multer({ storage: multer.memoryStorage() });
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;

const CONDITIONS = [
  'pregnancy',
  'anemia',
  'bloodSugar',
  'mentalHealth',
  'skinCondition',
  'eyeHealth',
  'oralHealth',
  'nutritionalStatus'
];

function getDisplayName(key) {
  const map = {
    pregnancy: 'Pregnancy Indicators',
    anemia: 'Anemia Risk',
    bloodSugar: 'Blood Sugar Levels',
    mentalHealth: 'Stress Indicators',
    skinCondition: 'Skin Health',
    eyeHealth: 'Eye Health',
    oralHealth: 'Oral Health',
    nutritionalStatus: 'Nutritional Status'
  };
  return map[key] || key;
}

function getDescription(key) {
  const map = {
    pregnancy: 'Visual cues that may suggest pregnancy',
    anemia: 'Pallor and other visual signs related to anemia',
    bloodSugar: 'Visual indicators possibly correlated with glucose levels',
    mentalHealth: 'Facial expression and posture cues related to stress',
    skinCondition: 'Skin texture and color assessments',
    eyeHealth: 'Eye appearance and potential health indicators',
    oralHealth: 'Lip and oral cavity appearance',
    nutritionalStatus: 'Overall nutritional indicators'
  };
  return map[key] || '';
}

function recommendationsFor(key) {
  const recs = {
    pregnancy: ['Consider a home pregnancy test', 'See a healthcare provider for confirmation'],
    anemia: ['Increase iron-rich foods', 'Get blood work done'],
    bloodSugar: ['Monitor glucose', 'Consult a provider if concerned'],
    mentalHealth: ['Practice stress reduction', 'Consider counseling'],
    skinCondition: ['Maintain skincare routine', 'Consult dermatologist if persistent'],
    eyeHealth: ['Schedule eye exam', 'Reduce screen time'],
    oralHealth: ['Maintain oral hygiene', 'See a dentist for checkup'],
    nutritionalStatus: ['Eat balanced diet', 'Consider supplements if needed']
  };
  return recs[key] || [];
}

function confidenceLevel(conf) {
  if (conf >= 80) return 'high';
  if (conf >= 60) return 'medium';
  return 'low';
}

// Simple mock analysis generator
function mockAnalyze(buffer) {
  // Buffer ignored for mock; generate 2-4 insights randomly
  const insights = [];
  const shuffled = CONDITIONS.sort(() => 0.5 - Math.random());
  const count = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    const key = shuffled[i];
    const conf = Math.round(40 + Math.random() * 55); // 40-95
    insights.push({
      condition: getDisplayName(key),
      conditionKey: key,
      confidence: conf,
      confidenceLevel: confidenceLevel(conf),
      description: getDescription(key),
      recommendations: recommendationsFor(key).slice(0, conf > 80 ? 4 : conf > 60 ? 3 : 2),
      severity: conf > 80 ? 'High' : conf > 60 ? 'Moderate' : 'Low',
      nextSteps: conf > 80 ? ['See provider within 1-2 weeks', 'Monitor symptoms'] : ['Monitor and follow recommendations']
    });
  }

  return {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    imageFile: 'uploaded.jpg',
    insights,
    confidence: Math.round(insights.reduce((s, it) => s + it.confidence, 0) / insights.length)
  };
}

app.post('/api/analyze', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image uploaded' });
    }

    // In a real server, you'd run your ML model here using req.file.buffer
    const result = mockAnalyze(req.file.buffer);

    // Simulate processing delay
    setTimeout(() => {
      res.json(result);
    }, 800);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Analysis failed' });
  }
});

app.get('/', (req, res) => res.json({ status: 'mock-analysis-api', version: '1.0' }));

// Lightweight chat endpoint to simulate AI responses
// Helper: choose provider
function pickProvider() {
  const p = (process.env.LLM_PROVIDER || '').toLowerCase();
  if (p === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (p === 'openai' && process.env.OPENAI_API_KEY) return 'openai';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.OPENAI_API_KEY) return 'openai';
  return null;
}

async function chatWithGemini(message, context) {
  const { GoogleGenerativeAI } = require('@google/generative-ai');
  const apiKey = (process.env.GEMINI_API_KEY || '').replace(/^\s*"|"\s*$/g, '');
  const genAI = new GoogleGenerativeAI(apiKey);
  const preferredModel = process.env.GEMINI_MODEL || 'gemini-1.5-pro';
  let model = genAI.getGenerativeModel({ model: preferredModel });
  const generationConfig = {
    temperature: 0.6,
    topP: 0.9,
    maxOutputTokens: 768
  };
  const sys = [
    'You are a helpful, friendly health-information assistant.',
    'If context is provided (possible findings, confidence), tailor advice to it; otherwise treat it as a general health question.',
    'Write in natural, plain language and keep answers concise (about 4–8 sentences).',
    'Include 2–5 practical steps (bulleted or short lines) when useful.',
    'Briefly cover what it is/means, key signs or considerations, what to do next, and when to seek professional care.',
    'Do NOT diagnose; clearly state uncertainty when needed. Avoid medical jargon unless explained.',
    'If symptoms are severe or urgent (e.g., chest pain, trouble breathing, severe bleeding, confusion), recommend urgent care.'
  ].join(' ');

  const prompt = [
    sys,
    '',
    `User question: ${message}`,
    `Context (JSON): ${JSON.stringify(context || {})}`
  ].join('\n');

  let txt = '';
  try {
    const result = await model.generateContent({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig });
    txt = (result && result.response && typeof result.response.text === 'function') ? result.response.text() : '';
  } catch (e) {
    try {
      // Retry with simple string prompt (older SDK)
      const result = await model.generateContent(prompt);
      txt = (result && result.response && typeof result.response.text === 'function') ? result.response.text() : '';
    } catch (e2) {
      // If model is not accessible, try flash model
      if (preferredModel !== 'gemini-1.5-flash') {
        try {
          model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
          const result = await model.generateContent({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig });
          txt = (result && result.response && typeof result.response.text === 'function') ? result.response.text() : '';
        } catch (e3) {
          try {
            const result = await model.generateContent(prompt);
            txt = (result && result.response && typeof result.response.text === 'function') ? result.response.text() : '';
          } catch (e4) {
            throw e4;
          }
        }
      } else {
        throw e2;
      }
    }
  }
  return (txt || '').trim();
}

// Simple topic detection for general fallback
function detectTopic(text = '') {
  const t = text.toLowerCase();
  if (/(dehydration|hydration|water intake)/.test(t)) return 'hydration';
  if (/(balanced diet|nutrition|nutritious|meal plan|macros|micronutrients)/.test(t)) return 'nutrition';
  if (/(sleep|insomnia|bedtime|circadian)/.test(t)) return 'sleep';
  if (/(stress|anxiety|burnout)/.test(t)) return 'stress';
  if (/(exercise|workout|fitness|activity)/.test(t)) return 'exercise';
  return null;
}

function generalHealthFallback(message) {
  const m = (message || '').toLowerCase().trim();
  // Generic guidance for vague prompts
  if (/(^|\b)(advice me|advise me|help me|what should i do\??|advice please|assist me)(\b|$)/.test(m)) {
    return [
      'I can help with quick, practical next steps. To focus the advice:',
      '• Tell me your main concern (e.g., “low energy 2 weeks”, “frequent headaches”).',
      '• Share key details: when it started, triggers, meds/tests, and any severe symptoms.',
      '• Ask for immediate actions and when to see a clinician.',
      'Examples you can ask now: “signs of dehydration”, “balanced diet tips”, “better sleep”, “stress relief”.\nIf symptoms are severe (chest pain, trouble breathing, confusion), seek urgent care. This is general guidance, not a diagnosis.'
    ].join('\n');
  }
  const topic = detectTopic(m);
  if (topic === 'hydration') {
    return [
      'Signs of dehydration can include thirst, dark yellow urine, dry mouth/lips, fatigue, dizziness, and headache. In kids, look for fewer wet diapers or tears.',
      'What to do:',
      '• Sip water or oral rehydration solution regularly; small, frequent sips if nauseated.',
      '• Include fluids with electrolytes if you’re sweating or unwell.',
      '• Eat water-rich foods (soups, fruits like oranges/watermelon).',
      'Seek care urgently for confusion, fainting, bloody stool, or if symptoms don’t improve—especially in infants/older adults. This is general guidance, not a diagnosis.'
    ].join('\n');
  }
  if (topic === 'nutrition') {
    return [
      'A balanced diet focuses on whole foods, a mix of macronutrients, and enough vitamins/minerals to support energy and health.',
      'Practical tips:',
      '• Build a plate with 1/2 vegetables/fruits, 1/4 lean protein, 1/4 whole grains, plus healthy fats.',
      '• Choose minimally processed foods; aim for fiber (e.g., beans, veggies, whole grains).',
      '• Hydrate through the day; limit sugary drinks and excess alcohol.',
      '• Adjust portions to your activity level and health goals; consult a clinician/dietitian for personal needs.'
    ].join('\n');
  }
  if (topic === 'sleep') {
    return [
      'For better sleep, aim for consistent timing and a calm wind‑down routine.',
      'Steps:',
      '• Keep a fixed sleep/wake schedule—even on weekends.',
      '• Limit screens/caffeine late; dim lights 1–2 hours before bed.',
      '• Make your room cool, dark, and quiet; use a simple pre‑bed routine.',
      '• If trouble persists, talk to a clinician; this is general guidance, not a diagnosis.'
    ].join('\n');
  }
  if (topic === 'stress') {
    return [
      'Stress management works best with small, consistent habits.',
      'Try:',
      '• 4–7–8 breathing or 5‑minute mindful breaks 2–3×/day.',
      '• Short daily walks and regular sleep/wake times.',
      '• Stay connected—talk to someone you trust; consider counseling if it impacts daily life.',
      'Seek urgent help for thoughts of self‑harm. This is general information only.'
    ].join('\n');
  }
  if (topic === 'exercise') {
    return [
      'Aim for regular activity you enjoy; consistency beats intensity at first.',
      'Guidelines:',
      '• Target ~150 minutes/week of moderate aerobic activity, plus 2 days of strength work if able.',
      '• Start small (10–15 minutes) and build gradually to avoid injury.',
      '• Mix cardio, strength, and mobility; listen to your body and rest when needed.',
      'Check with a clinician if you have medical concerns. This is general guidance.'
    ].join('\n');
  }
  return null;
}

async function chatWithOpenAI(message, context) {
  const OpenAI = require('openai');
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: 'You are a helpful health information assistant. Provide clear, concise, non-diagnostic guidance. If symptoms are severe or urgent, advise seeking professional help. Max 6 sentences.' },
      { role: 'user', content: `Question: ${message}\n\nContext: ${JSON.stringify(context || {})}` }
    ],
    temperature: 0.4,
    max_tokens: 400
  });
  const txt = completion.choices?.[0]?.message?.content || '';
  return txt.trim();
}

function heuristicReply(q, ctx) {
  const text = (q || '').toLowerCase();
  if (ctx && ctx.condition) {
    const cond = ctx.condition;
    if (/what|mean|explain/.test(text)) return `The AI detected indicators for ${cond}. This is not a diagnosis. Consider confirming with a clinician.`;
    if (/next|steps|follow/.test(text)) return `Next steps: seek confirmation, discuss with a provider, and follow any recommended tests; specifics depend on ${cond}.`;
    if (/pregn/.test(text)) return 'Confirm with a clinical test, start prenatal vitamins (folic acid), and book an appointment.';
  }
  if (/pregn|pregnancy/.test(text)) return 'Consider confirmation with a provider and start prenatal vitamins with folic acid.';
  if (/anemia|iron/.test(text)) return 'Dietary iron and supplements may help after blood tests confirm anemia—consult your clinician.';
  if (/blood sugar|diabet/.test(text)) return 'Ask your clinician about glucose testing and management options if concerned.';
  if (/stress|anx/.test(text)) return 'Try breathing exercises, regular walks, and good sleep; seek help if severe.';
  return 'I can clarify results and suggest next steps—try asking about a specific finding or what to do next.';
}

app.post('/api/chat', async (req, res) => {
  try {
    const { message, context } = req.body || {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Missing message' });
    }
  const provider = pickProvider();
  console.log('[chat] provider:', provider, 'geminiKey:', !!process.env.GEMINI_API_KEY, 'model:', process.env.GEMINI_MODEL || 'default');
    if (provider === 'gemini') {
      try {
        const reply = await chatWithGemini(message, context);
        if (reply) { res.set('x-llm-provider', 'gemini'); return res.json({ reply, provider: 'gemini' }); }
      } catch (e) { console.warn('Gemini chat failed, falling back:', e.message); }
    } else if (provider === 'openai') {
      try {
        const reply = await chatWithOpenAI(message, context);
        if (reply) { res.set('x-llm-provider', 'openai'); return res.json({ reply, provider: 'openai' }); }
      } catch (e) { console.warn('OpenAI chat failed, falling back:', e.message); }
    }
    // General health fallback for common topics before heuristic
    const general = generalHealthFallback(message);
    if (general) {
      res.set('x-llm-provider', 'general');
      return res.json({ reply: general, provider: 'general' });
    }
    // Heuristic fallback if no provider or provider failed
    await new Promise(r => setTimeout(r, 250));
    res.set('x-llm-provider', 'heuristic');
    return res.json({ reply: heuristicReply(message, context || {}), provider: 'heuristic' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Chat failed' });
  }
});

// Diagnostics endpoint to verify provider wiring
app.get('/api/chat/diag', async (req, res) => {
  const provider = pickProvider();
  const geminiKey = !!process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-1.5-pro (default)';
  const info = { provider, geminiKey, model };
  if (provider === 'gemini' && geminiKey) {
    try {
      // lightweight no-op call to ensure SDK can be constructed
      const { GoogleGenerativeAI } = require('@google/generative-ai');
      const genAI = new GoogleGenerativeAI((process.env.GEMINI_API_KEY || '').replace(/^\s*"|"\s*$/g, ''));
      const mdl = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-1.5-pro' });
      await mdl.generateContent({ contents: [{ role: 'user', parts: [{ text: 'ping' }] }], generationConfig: { maxOutputTokens: 1 } });
      info.canCall = true;
      return res.json(info);
    } catch (e) {
      info.canCall = false;
      info.error = e.message;
      return res.json(info);
    }
  }
  return res.json(info);
});

// In-memory storage for saved conditions (for demo purposes)
let savedConditions = [];

// Get saved conditions
app.get('/api/saved-conditions', (req, res) => {
  res.json({ saved: savedConditions });
});

// Save a condition (body should be JSON with condition fields)
app.post('/api/saved-conditions', (req, res) => {
  try {
    const condition = req.body;
    if (!condition) return res.status(400).json({ error: 'Missing condition body' });

    const key = condition.conditionKey || condition.condition;
    if (!key) return res.status(400).json({ error: 'Condition must include conditionKey or condition' });

    const exists = savedConditions.find(c => (c.conditionKey || c.condition) === key);
    if (!exists) {
      const toSave = { ...condition, savedAt: new Date().toISOString() };
      savedConditions.unshift(toSave);
      // keep max 100
      if (savedConditions.length > 100) savedConditions = savedConditions.slice(0, 100);
      return res.json({ saved: toSave });
    }

    return res.json({ saved: exists });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to save condition' });
  }
});

// Delete saved condition by key
app.delete('/api/saved-conditions/:key', (req, res) => {
  try {
    const key = req.params.key;
    if (!key) return res.status(400).json({ error: 'Missing key' });

    const before = savedConditions.length;
    savedConditions = savedConditions.filter(c => (c.conditionKey || c.condition) !== key);
    const after = savedConditions.length;
    return res.json({ removed: before - after });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to remove saved condition' });
  }
});

app.listen(PORT, () => console.log(`Mock analysis API running on http://localhost:${PORT}`));
