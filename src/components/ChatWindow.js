import React, { useState, useEffect, useRef } from "react";
import "./ChatWindow.css";
import { getAIMessage } from "../api/api";
import { addToCart, getOrderStatus } from "../api/cart";
import { marked } from "marked";

const starterPrompts = [
  "Is PS11752778 compatible with WDT780SAEM1?",
  "The ice maker on my Whirlpool fridge stopped working.",
  "How do I install part PS11752778?",
  "My dishwasher rack keeps dropping on one side."
];

const formatMarkdown = (content) =>
  marked.parse(content || "").replace(/<p>|<\/p>/g, "");

const ProductCard = ({ part, onSend, onAddToCart, onOrderStatus }) => (
  <div className="product-card">
    <div className="product-top">
      <div>
        <div className="pill">{part.appliance}</div>
        <div className="pill subtle">{part.brand}</div>
      </div>
      <div className="price">${part.price}</div>
    </div>
    <div className="product-name">{part.name}</div>
    <div className="product-meta">
      <span className="pn">{part.partNumber}</span>
      <span>• {part.installTime}</span>
      <span>• {part.availability}</span>
    </div>
    <div className="product-copy">{part.description}</div>
    <div className="product-tags">
      {part.symptoms?.slice(0, 3).map((tag) => (
        <span key={tag} className="tag">
          {tag}
        </span>
      ))}
    </div>
    {part.media?.thumb && (
      <div className="product-media">
        <img src={part.media.thumb} alt={part.name} />
      </div>
    )}
    <div className="product-actions">
      <button onClick={() => onSend(`Show install steps for ${part.partNumber}`)}>
        Install steps
      </button>
      <button
        className="ghost"
        onClick={() => onSend(`Is ${part.partNumber} compatible with my model?`)}
      >
        Check compatibility
      </button>
      <button onClick={() => onAddToCart(part.partNumber)}>Add to cart</button>
      <button className="ghost" onClick={() => onOrderStatus("PS-DEMO-001")}>
        Order status
      </button>
    </div>
  </div>
);

function ChatWindow() {
  const defaultMessage = [
    {
      role: "assistant",
      content:
        "Hi, I'm the Instalily x PartSelect helper. I only handle **refrigerator and dishwasher** parts. Drop a part number (PS#), your model, or the symptom you're seeing.",
      quickReplies: ["Share my model number", "I need order support", starterPrompts[0]]
    }
  ];

  const [messages, setMessages] = useState(defaultMessage);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking]);

  const handleSend = async (textOverride) => {
    const value = (textOverride ?? input).trim();
    if (!value) return;

    const userMessage = { role: "user", content: value };
    const history = [...messages, userMessage];
    setMessages(history);
    setInput("");
    setIsThinking(true);

    try {
      const aiMessage = await getAIMessage(value, history);
      setMessages((prev) => [...history, aiMessage]);
    } catch (err) {
      setMessages((prev) => [
        ...history,
        {
          role: "assistant",
          content: "I hit a snag reaching the agent logic. Try again or refresh."
        }
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleAddToCart = async (partNumber) => {
    try {
      await addToCart(partNumber, 1);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Added **${partNumber}** to your cart. Want to check out or add more items?`
        }
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Could not add to cart right now. Try again."
        }
      ]);
    }
  };

  const handleOrderStatus = async (orderId) => {
    try {
      const status = await getOrderStatus(orderId);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Order ${orderId}: ${status.status || "Unknown"}${
            status.eta ? ` • ETA: ${status.eta}` : ""
          }`
        }
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Could not fetch order status. Try again." }
      ]);
    }
  };

  return (
    <div className="chat-shell">
      <div className="prompt-bar">
        {starterPrompts.map((prompt) => (
          <button key={prompt} onClick={() => handleSend(prompt)}>
            {prompt}
          </button>
        ))}
      </div>
      <div className="messages-container">
        {messages.map((message, index) => (
          <div key={index} className={`${message.role}-message-container`}>
            {message.content && (
              <div className={`message ${message.role}-message`}>
                <div
                  dangerouslySetInnerHTML={{
                    __html: formatMarkdown(message.content)
                  }}
                ></div>
              </div>
            )}

            {message.parts?.length ? (
              <div className="product-grid">
                {message.parts.map((part) => (
                  <ProductCard
                    key={part.partNumber}
                    part={part}
                    onSend={handleSend}
                    onAddToCart={handleAddToCart}
                    onOrderStatus={handleOrderStatus}
                  />
                ))}
              </div>
            ) : null}

            {message.quickReplies?.length ? (
              <div className="quick-replies">
                {message.quickReplies.map((reply) => (
                  <button key={reply} onClick={() => handleSend(reply)}>
                    {reply}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}

        {isThinking && (
          <div className="assistant-message-container">
            <div className="message assistant-message typing">Thinking...</div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="input-area">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a dishwasher or refrigerator part..."
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <button className="send-button" onClick={() => handleSend()}>
          Send
        </button>
      </div>
    </div>
  );
}

export default ChatWindow;
