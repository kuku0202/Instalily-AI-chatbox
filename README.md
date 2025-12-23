# Instalily x PartSelect case study

Focused chat agent that answers refrigerator + dishwasher part questions with a scoped, product-forward UI.

## Run locally (LLM-backed)
```bash
npm install

# In one terminal: start the agent proxy (requires ANTHROPIC_API_KEY)
ANTHROPIC_API_KEY=sk-... npm run agent

# In another terminal: start the React client
REACT_APP_AGENT_API=http://localhost:4000/api/chat npm start
```

The app runs at http://localhost:3000 and calls the proxy at http://localhost:4000/api/chat.

### Optional: Pinecone + OpenAI retrieval
Set these env vars before `npm run agent` to use a real vector index:
- `PINECONE_API_KEY=...`
- `PINECONE_INDEX=...` (pre-built index with PartSelect docs: metadata.title, metadata.content, metadata.partNumber)
- `OPENAI_API_KEY=...` (for embeddings)
If these are absent, the server falls back to local TF-IDF retrieval over the bundled catalog/troubleshooting files.

## What’s included
- Scope-locked chat experience: the agent only responds to refrigerator/dishwasher parts and steers back when off-topic.
- Product cards in-line: part number, price, availability, install time, and symptom tags.
- Quick actions: starter prompts, one-click follow-ups, install steps, and compatibility checks.
- Guardrails + compatibility: regex detection for PS# part numbers and model numbers with explicit fit messaging.
- Deterministic agent core: a lightweight catalog and troubleshooting brain that is easy to extend with real retrieval/LLM calls.
- Cart + order stubs: add-to-cart and order-status endpoints/buttons wired to demo handlers.

## Agent architecture (LLM-backed)
- `server.js`: lightweight Node proxy hitting Anthropic (Claude 3.5) with grounding context from catalog/troubleshooting data; exposes POST `/api/chat`.
- `server.js` retrieval: tf-idf cosine over catalog + troubleshooting to ground responses before calling the LLM; optionally Pinecone + OpenAI embeddings if env vars are set.
- `server.js` cart/order: demo endpoints `/api/cart/add`, `/api/cart`, `/api/order-status`.
- `src/api/api.js`: frontend client that calls the proxy; honors `REACT_APP_AGENT_API`.
- `src/api/cart.js`: frontend helpers for cart and order status.
- `src/data/catalog.js`: curated sample catalog (incl. PS11752778, WDT780SAEM1 fit list) with install steps, tools, symptoms.
- `src/data/troubleshooting.js`: guided playbooks for common issues (ice maker not working, rack issues, frost build-up).
- `src/api/agent.js`: legacy deterministic agent (kept for reference; now bypassed by the proxy call).
- `src/components/ChatWindow.js`: chat UI, cards, quick replies, “thinking” state.

## Extending
- Swap `getAIMessage` to call a backend endpoint that orchestrates an LLM + vector search over the full PartSelect catalog.
- Expand `catalog.js` with real SKUs and images; keep the shape to preserve card rendering.
- Add order operations (auth, order status, add-to-cart) by piping button actions to backend mutations.
