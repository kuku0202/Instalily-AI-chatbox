import { buildAgentReply } from "./agent";

const AGENT_URL = process.env.REACT_APP_AGENT_API || "/api/chat";

export const getAIMessage = async (userQuery, history = []) => {
  try {
    const resp = await fetch(AGENT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [...history, { role: "user", content: userQuery }] })
    });

    if (!resp.ok) {
      throw new Error(`Agent request failed: ${resp.status}`);
    }

    const data = await resp.json();
    return data;
  } catch (err) {
    // Fallback to deterministic/local agent so the UI still responds if the proxy/LLM is down.
    console.warn("Falling back to local agent:", err?.message || err);
    return buildAgentReply({ query: userQuery, history });
  }
};
