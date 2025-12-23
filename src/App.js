import React from "react";
import "./App.css";
import ChatWindow from "./components/ChatWindow";

function App() {
  return (
    <div className="App">
      <div className="hero">
        <div className="eyebrow">Instalily AI × PartSelect</div>
        <h1>
          Focused chat agent for <span>Refrigerator + Dishwasher</span> parts
        </h1>
        <p className="lede">
          Purpose-built to answer install, compatibility, and troubleshooting questions without
          wandering off-domain. Bring a model number, part number (PS#), or the symptom you’re
          seeing.
        </p>
        <div className="hero-badges">
          <span>Scope-locked responses</span>
          <span>Product cards + fit checks</span>
          <span>Extensible agent core</span>
        </div>
      </div>

      <ChatWindow />

      <div className="footer-note">
        Demo queries: “How do I install PS11752778?”, “Is PS11752778 compatible with WDT780SAEM1?”,
        “The ice maker on my Whirlpool fridge is not working”.
      </div>
    </div>
  );
}

export default App;
