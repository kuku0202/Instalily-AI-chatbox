const express = require("express");
const cors = require("cors");
const { Anthropic } = require("@anthropic-ai/sdk");
const { partsCatalog } = require("./src/data/catalog");
const { troubleshootingGuides } = require("./src/data/troubleshooting");
const { Pinecone } = require("@pinecone-database/pinecone");
const { OpenAIEmbeddings } = require("langchain/embeddings/openai");

const app = express();
const port = process.env.PORT || 4000;
const anthropicKey = process.env.ANTHROPIC_API_KEY;
const pineconeKey = process.env.PINECONE_API_KEY;
const pineconeIndexName = process.env.PINECONE_INDEX;
const openaiKey = process.env.OPENAI_API_KEY;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// In-memory cart & orders (demo)
const cart = [];
const orders = {
  "PS-DEMO-001": {
    status: "Shipped",
    eta: "2 business days",
    items: [{ partNumber: "PS11752778", qty: 1 }]
  }
};

const client = anthropicKey ? new Anthropic({ apiKey: anthropicKey }) : null;

// Optional Pinecone-backed retrieval
const usePinecone = pineconeKey && pineconeIndexName && openaiKey;
const pinecone = usePinecone ? new Pinecone({ apiKey: pineconeKey }) : null;
const embedder = usePinecone ? new OpenAIEmbeddings({ openAIApiKey: openaiKey }) : null;

// --- lightweight retrieval (tf-idf cosine) over catalog + troubleshooting ---
const tokenize = (text = "") =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);

const docs = [
  ...partsCatalog.map((p) => ({
    id: p.partNumber,
    kind: "part",
    title: `${p.name} (${p.partNumber})`,
    text: [
      p.description,
      p.symptoms.join(" "),
      p.steps.join(" "),
      p.appliance,
      p.brand,
      p.compatibleModels?.join(" ") || ""
    ].join(" "),
    raw: p
  })),
  ...Object.entries(troubleshootingGuides).map(([key, guide]) => ({
    id: key,
    kind: "guide",
    title: key,
    text: [guide.summary, guide.steps.join(" ")].join(" "),
    raw: guide
  }))
];

const buildTfidfIndex = (documents) => {
  const df = {};
  const tf = documents.map((d) => {
    const tokens = tokenize(d.text);
    const counts = {};
    tokens.forEach((t) => {
      counts[t] = (counts[t] || 0) + 1;
    });
    Object.keys(counts).forEach((t) => {
      df[t] = (df[t] || 0) + 1;
    });
    return counts;
  });
  const N = documents.length;
  const idf = Object.fromEntries(
    Object.entries(df).map(([term, count]) => [term, Math.log((1 + N) / (1 + count)) + 1])
  );
  return { tf, idf };
};

const { tf: docTf, idf } = buildTfidfIndex(docs);

const cosineSim = (a, b) => {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const terms = new Set([...Object.keys(a), ...Object.keys(b)]);
  terms.forEach((t) => {
    const va = a[t] || 0;
    const vb = b[t] || 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  });
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
};

const vectorize = (counts) => {
  const vec = {};
  Object.entries(counts).forEach(([t, c]) => {
    vec[t] = c * (idf[t] || 0);
  });
  return vec;
};

const docVectors = docTf.map((counts) => vectorize(counts));

const retrieve = (query, k = 5) => {
  const qCounts = {};
  tokenize(query).forEach((t) => {
    qCounts[t] = (qCounts[t] || 0) + 1;
  });
  const qVec = vectorize(qCounts);
  return docs
    .map((d, idx) => ({ doc: d, score: cosineSim(qVec, docVectors[idx]) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
};

const buildContext = (query) => {
  const retrieved = retrieve(query);
  const lines = retrieved.map(
    ({ doc, score }) =>
      `[${doc.kind}] ${doc.title} (score: ${score.toFixed(2)}): ${doc.text.slice(0, 400)}`
  );
  return lines.join("\n");
};

const buildVectorContext = async (query) => {
  if (!usePinecone) return null;
  const index = pinecone.Index(pineconeIndexName);
  const vector = await embedder.embedQuery(query);
  const results = await index.query({
    vector,
    topK: 5,
    includeMetadata: true
  });
  const lines =
    results.matches?.map((m) => {
      const meta = m.metadata || {};
      return `[vector] ${meta.title || meta.partNumber || "doc"} (score: ${m.score.toFixed(
        2
      )}): ${meta.content?.slice(0, 400) || ""}`;
    }) || [];
  return lines.join("\n");
};

app.post("/api/chat", async (req, res) => {
  if (!client) {
    return res.status(500).json({
      error:
        "Missing ANTHROPIC_API_KEY. Set it in the environment before starting the server (e.g., ANTHROPIC_API_KEY=sk-... node server.js)."
    });
  }

  const { messages = [] } = req.body || {};
  const userText = messages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join("\n\n");

  let retrievalContext = buildContext(userText);
  if (usePinecone) {
    try {
      const vectorCtx = await buildVectorContext(userText);
      if (vectorCtx) retrievalContext = vectorCtx;
    } catch (err) {
      console.warn("Vector retrieval failed, falling back to tf-idf:", err.message);
    }
  }

  try {
    const resp = await client.messages.create({
      model: "claude-3-5-sonnet-20240620",
      max_tokens: 512,
      temperature: 0.3,
      system: [
        "You are the PartSelect chat agent focused ONLY on refrigerator and dishwasher parts.",
        "You must stay on-domain: part compatibility, installation, troubleshooting, and order support.",
        "If asked something outside this scope, politely redirect.",
        "Use the provided retrieval context to ground answers.",
        "If a model number matches a part's compatibleModels, state compatibility explicitly.",
        "If you lack data for a SKU, ask for a model/part number or redirect to order support."
      ].join("\n"),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Retrieved context:\n" + retrievalContext },
            { type: "text", text: "User conversation:\n" + userText }
          ]
        }
      ]
    });

    const content = resp.content?.map((c) => c.text).join("\n") || "I couldn't generate a reply.";
    res.json({ role: "assistant", content });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "LLM call failed", detail: err.message });
  }
});

// --- cart + order stubs ---
app.post("/api/cart/add", (req, res) => {
  const { partNumber, quantity = 1 } = req.body || {};
  if (!partNumber) return res.status(400).json({ error: "partNumber required" });
  cart.push({ partNumber, quantity });
  return res.json({ ok: true, cart });
});

app.get("/api/cart", (_req, res) => {
  res.json({ cart });
});

app.post("/api/order-status", (req, res) => {
  const { orderId } = req.body || {};
  if (!orderId) return res.status(400).json({ error: "orderId required" });
  const order = orders[orderId] || { status: "Not found" };
  res.json(order);
});

app.listen(port, () => {
  console.log(`Agent server listening on http://localhost:${port}`);
});
