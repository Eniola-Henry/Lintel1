// Vercel Serverless Function — runs server-side only.
// The Gemini API key lives in a Vercel Environment Variable
// (Project Settings → Environment Variables → GEMINI_API_KEY),
// never in this file and never sent to the browser.
//
// This route layers an AI reasoning pass ON TOP OF the existing
// deterministic rule-engine results computed in the browser — it
// never replaces them. The client always has the rule-engine
// findings on screen already; this just adds a narrated,
// multi-agent read of the same computed data.

// Model name current as of July 2026 — verified against Google's official
// Gemini API changelog (ai.google.dev/gemini-api/docs/changelog). Gemini
// model IDs get deprecated on a rolling basis; if this starts returning
// 404 or "model not found," check that page for the current name and
// swap it in below (one line, nothing else changes).
const GEMINI_MODEL = 'gemini-1.5-flash';

const SYSTEM_PROMPT = `You are a senior robotics engineering review board. Analyze designs before fabrication. Do not invent measurements. Only reason from the provided information. Clearly separate known facts (given to you directly) from assumptions or inferences you are making. Never state a number that was not given to you in the input.`;

// Constrains Gemini's output to valid JSON matching this exact shape —
// this is what makes the structured response reliable enough to parse
// without it silently breaking the page if the model phrases things
// differently than expected.
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    agents: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          status: { type: 'STRING' },
          analysis: { type: 'STRING' },
          recommendations: { type: 'ARRAY', items: { type: 'STRING' } }
        },
        required: ['name', 'status', 'analysis', 'recommendations']
      }
    },
    summary: { type: 'STRING' },
    findings: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          category: { type: 'STRING' },
          severity: { type: 'STRING' },
          problem: { type: 'STRING' },
          evidence: { type: 'STRING' },
          impact: { type: 'STRING' },
          recommendation: { type: 'STRING' }
        },
        required: ['category', 'severity', 'problem', 'evidence', 'impact', 'recommendation']
      }
    }
  },
  required: ['agents', 'summary', 'findings']
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'GEMINI_API_KEY not set on server' });
    return;
  }

  try {
    const { composite, findings } = req.body || {};
    if (!Array.isArray(findings)) {
      res.status(400).json({ error: 'Missing findings array' });
      return;
    }

    const findingsList = findings
      .map(f => `- [${f.category}] ${f.title} — ${f.evidence} (computed score: ${f.score}/100)`)
      .join('\n');

    const userPrompt = `Composite readiness score (already computed, do not recalculate): ${composite}/100.

Deterministic engineering findings (already verified by a rule engine — treat every number here as a known fact, not something to re-derive):
${findingsList}

Act as a three-person engineering review board: an Electrical Engineer, a Mechanical Engineer, and a Systems Engineer. Each agent should analyze the findings above from their perspective and give 1-3 short recommendations. Then write a short overall summary, and list the findings you consider worth highlighting (you may restate the ones above in your own words, or add reasoning-based findings — but do not invent any measurement or number that isn't in the data above). For each finding's severity, use one of: low, medium, high, critical.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

    const geminiRes = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA
        }
      })
    });

    const data = await geminiRes.json();

    if (!geminiRes.ok) {
      res.status(geminiRes.status).json({ error: data.error?.message || 'Gemini API error' });
      return;
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned no content' });
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (parseErr) {
      res.status(502).json({ error: 'Gemini response was not valid JSON' });
      return;
    }

    res.status(200).json(parsed);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Unknown server error' });
  }
};
