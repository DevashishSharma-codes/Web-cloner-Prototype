// backend/server.js

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const puppeteer = require('puppeteer');
const fetch = require('node-fetch');

const { QdrantClient } = require('@qdrant/js-client-rest');
const { OpenAIEmbeddings } = require('@langchain/openai');

require('dotenv').config();

const app = express();
app.use(cors());
app.use(bodyParser.json());

const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL || 'http://localhost:6333',
  apiKey: process.env.QDRANT_API_KEY || undefined,
  checkCompatibility: false, // suppress version check warning
});

const COLLECTION_NAME = process.env.QDRANT_COLLECTION || 'website-cloner';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_API_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

async function scrapeSite(url) {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });

  const html = await page.content();

  const css = await page.evaluate(async () => {
    const hrefs = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(link => link.href);
    const inlineStyles = Array.from(document.querySelectorAll('style')).map(s => s.innerHTML);
    async function fetchCssContents(hrefs) {
      const promises = hrefs.map(href => fetch(href).then(r => r.ok ? r.text() : '').catch(() => ''));
      return (await Promise.all(promises)).join('\n');
    }
    const externalCss = await fetchCssContents(hrefs);
    return externalCss + '\n' + inlineStyles.join('\n');
  });

  const imgUrls = await page.evaluate(() =>
    Array.from(document.querySelectorAll('img'))
      .map(img => img.src)
      .filter(src => !!src)
  );

  await browser.close();
  return { html, css, imgUrls };
}

function splitTextIntoChunks(text, maxLength = 1000) {
  const chunks = [];
  for (let i = 0; i < text.length; i += maxLength) {
    chunks.push(text.slice(i, i + maxLength));
  }
  return chunks;
}

async function embedChunks(chunks) {
  const embedder = new OpenAIEmbeddings({ modelName: 'text-embedding-3-small' });
  const vectors = [];
  for (let i = 0; i < chunks.length; i++) {
    const vector = await embedder.embedQuery(chunks[i]);
    vectors.push({
      id: `vec-${Date.now()}-${i}`,
      vector,
      payload: { text: chunks[i] },
    });
  }
  return vectors;
}

async function upsertVectors(vectors) {
  const vectorSize = vectors?.[0]?.vector.length || 1536;

  const collections = await qdrant.getCollections();
  if (!collections.collections.find(c => c.name === COLLECTION_NAME)) {
    await qdrant.createCollection({
      name: COLLECTION_NAME,
      vectors: {
        size: vectorSize,
        distance: 'Cosine',
      },
    });
  }

  const batchSize = 64;
  for (let i = 0; i < vectors.length; i += batchSize) {
    const batch = vectors.slice(i, i + batchSize);
    await qdrant.upsert({
      collection_name: COLLECTION_NAME,
      points: batch,
    });
  }
}

async function queryRelevantChunks(query, topK = 5) {
  const embedder = new OpenAIEmbeddings({ modelName: 'text-embedding-3-small' });
  const queryVector = await embedder.embedQuery(query);

  const result = await qdrant.search({
    collection_name: COLLECTION_NAME,
    vector: queryVector,
    limit: topK,
    with_payload: true,
  });

  if (!result.result) return [];
  return result.result.map(p => p.payload.text);
}

function cleanCodeSection(text) {
  return text.replace(/``````/g, '$1').trim();
}

function parseCodeSections(text) {
  const htmlMatch = text.match(/--- HTML \(index\.html\) ---\s*([\s\S]*?)\s*--- CSS \(style\.css\) ---/i);
  const cssMatch = text.match(/--- CSS \(style\.css\) ---\s*([\s\S]*?)\s*--- JavaScript \(script\.js\) ---/i);
  const jsMatch = text.match(/--- JavaScript \(script\.js\) ---\s*([\s\S]*)/i);

  return {
    html: htmlMatch ? cleanCodeSection(htmlMatch[1]) : '',
    css: cssMatch ? cleanCodeSection(cssMatch[1]) : '',
    js: jsMatch ? cleanCodeSection(jsMatch[1]) : '',
  };
}

app.post('/api/clone', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'Missing URL parameter.' });

  try {
    const { html, css, imgUrls } = await scrapeSite(url);

    const combinedText = [html, css, imgUrls.join('\n')].join('\n\n');
    const chunks = splitTextIntoChunks(combinedText, 1000);

    const vectors = await embedChunks(chunks);
    await upsertVectors(vectors);

    const relevantChunks = await queryRelevantChunks(url);

    const prompt = `
You are an expert web developer.

Using the relevant data chunks below scraped from a website, generate a pixel-perfect clone with complete and accurate HTML, CSS, and JavaScript.

Relevant chunks:
${relevantChunks.join('\n\n')}

Provide the result EXACTLY with three labeled sections, no explanations or markdown:

--- HTML (index.html) ---
[Full HTML code, with correct image src and links to style.css and script.js]

--- CSS (style.css) ---
[Full CSS styles]

--- JavaScript (script.js) ---
[Full JS code or leave empty if none]

Return only these sections with these exact labels.
`.trim();

    const geminiResponse = await fetch(GEMINI_API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      return res.status(502).json({ error: `Gemini API error: ${errorText}` });
    }

    const geminiData = await geminiResponse.json();
    const rawOutput = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    const sections = parseCodeSections(rawOutput);

    res.json(sections);
  } catch (error) {
    console.error('Error during clone:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
