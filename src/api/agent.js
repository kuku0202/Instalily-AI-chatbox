import { partsCatalog } from "../data/catalog";
import { troubleshootingGuides } from "../data/troubleshooting";

const domainPattern =
  /(dishwasher|dish washer|fridge|refrigerator|freezer|ice maker|part|model|rack|spray arm|water valve)/i;

const normalize = (text = "") => text.toLowerCase().trim();

const extractPartNumber = (text) => {
  const match = text.match(/ps\d+/i);
  if (!match) return null;
  const needle = match[0].toLowerCase();
  return (
    partsCatalog.find(
      (part) => part.partNumber.toLowerCase() === needle
    ) || null
  );
};

const extractModelNumber = (text) => {
  // Normalize punctuation to spaces so trailing ?/.! don't block matches
  const sanitized = text.replace(/[^A-Za-z0-9-]/g, " ");
  const matches = sanitized.match(/\b[A-Z0-9-]{3,}\d[A-Z0-9-]*\b/gi) || [];

  const candidate = matches.find((m) => !m.toUpperCase().startsWith("PS"));
  return candidate ? candidate.toUpperCase() : null;
};

const matchTroubleshooting = (text) => {
  const lower = normalize(text);
  if (lower.includes("ice maker")) return troubleshootingGuides["ice maker not working"];
  if (lower.includes("rack") || lower.includes("adjuster"))
    return troubleshootingGuides["dishwasher rack issues"];
  if (lower.includes("not clean") || lower.includes("not cleaning") || lower.includes("spray"))
    return troubleshootingGuides["dishwasher not cleaning"];
  if (lower.includes("frost") || lower.includes("ice build") || lower.includes("iced"))
    return troubleshootingGuides["frost buildup"];
  return null;
};

const rankPartsBySymptoms = (text, applianceHint) => {
  const lower = normalize(text);
  const keywords = lower.split(/[^a-z0-9]+/).filter(Boolean);

  return [...partsCatalog]
    .map((part) => {
      const haystack = `${part.description} ${part.symptoms.join(" ")} ${part.appliance}`.toLowerCase();
      const score =
        keywords.reduce((acc, word) => (haystack.includes(word) ? acc + 1 : acc), 0) +
        (applianceHint && haystack.includes(applianceHint.toLowerCase()) ? 2 : 0);
      return { part, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ part }) => part);
};

const summarizePart = (part, model, includeCompatibility = true) => {
  const compatible =
    model &&
    part.compatibleModels?.some((m) => m.toUpperCase() === model.toUpperCase());

  const compatibilityNote =
    includeCompatibility &&
    (model
      ? compatible
        ? `• Confirmed fit for model ${model}.`
        : `• I don't see ${model} in my quick list. If it's a Whirlpool/KitchenAid dish model, there's still a high chance it fits—share the full model tag to be sure.`
      : `• Tell me your full model number and I’ll double-check fit.`);

  return [
    `**${part.name} — ${part.partNumber}**`,
    `• Appliance: ${part.appliance} | Brand: ${part.brand}`,
    `• Use cases: ${part.symptoms.slice(0, 2).join("; ")}`,
    `• Install time: ${part.installTime}; tools: ${part.tools.join(", ")}`,
    compatibilityNote
  ]
    .filter(Boolean)
    .join("\n");
};

const makeQuickReplies = ({ part, model, guideMatched }) => {
  const replies = [
    "What tools do I need?",
    "Show me a compatible part for my model",
    "Connect me to order support"
  ];

  if (part) {
    replies.unshift(`Show install steps for ${part.partNumber}`);
    replies.unshift(`Check ${part.partNumber} with my model`);
  }

  if (model) {
    replies.push(`Is PS11752778 compatible with ${model}?`);
  }

  if (guideMatched && guideMatched.parts?.length) {
    replies.unshift(`Add ${guideMatched.parts[0]} to cart`);
  }

  return [...new Set(replies)].slice(0, 6);
};

export const buildAgentReply = ({ query, history = [] }) => {
  const lower = normalize(query);

  const partFromQuery = extractPartNumber(query);
  const model = extractModelNumber(query);
  const guide = matchTroubleshooting(query);
  const applianceHint =
    lower.includes("dishwasher") || lower.includes("dish washer")
      ? "dishwasher"
      : lower.includes("fridge") || lower.includes("refrigerator") || lower.includes("freezer")
      ? "refrigerator"
      : null;

  if (!domainPattern.test(lower) && !partFromQuery && !model) {
    return {
      role: "assistant",
      intent: "guardrail",
      content:
        "I'm focused on PartSelect help for **refrigerator and dishwasher** parts. Tell me a model number, part number (PS#), or symptom you're seeing."
    };
  }

  if (partFromQuery) {
    const isModelFit =
      model &&
      partFromQuery.compatibleModels?.some((m) => m.toUpperCase() === model.toUpperCase());

    const wantsInstall =
      /install|step|how do i/i.test(lower) || lower.startsWith("how to") || lower.includes("install steps");

    const compatibilityLine = model
      ? isModelFit
        ? `• ✅ Confirmed fit for model **${model}**.`
        : `• ⚠️ I don't see **${model}** in my quick list—share the full tag and I'll double-check.`
      : `• Tell me your full model number and I’ll double-check fit.`;

    if (wantsInstall && partFromQuery.steps?.length) {
      return {
        role: "assistant",
        intent: "install_steps",
        content: [
          `Install steps for **${partFromQuery.partNumber} (${partFromQuery.name})**`,
          compatibilityLine,
          "",
          ...partFromQuery.steps.map((step, idx) => `${idx + 1}. ${step}`)
        ]
          .filter(Boolean)
          .join("\n"),
        parts: [partFromQuery],
        quickReplies: [
          `Check ${partFromQuery.partNumber} with my model`,
          "What tools do I need?",
          "I need order support"
        ]
      };
    }

    const contentLines = [
      `Here's what I have for **${partFromQuery.partNumber} (${partFromQuery.name})**.`,
      summarizePart(partFromQuery, model, false),
      compatibilityLine,
      `• Availability: ${partFromQuery.availability} | Price: $${partFromQuery.price}`,
      `• Steps (concise): ${partFromQuery.steps[0]}`
    ];

    return {
      role: "assistant",
      intent: "part_lookup",
      content: contentLines.join("\n"),
      parts: [partFromQuery],
      quickReplies: makeQuickReplies({ part: partFromQuery, model })
    };
  }

  if (guide) {
    const candidateParts =
      guide.parts
        ?.map((p) => partsCatalog.find((part) => part.partNumber === p))
        .filter(Boolean) || [];

    const content = [
      guide.summary,
      "",
      "Quick checks:",
      ...guide.steps.map((step, idx) => `${idx + 1}. ${step}`)
    ].join("\n");

    return {
      role: "assistant",
      intent: "troubleshooting",
      content,
      parts: candidateParts,
      quickReplies: makeQuickReplies({ part: candidateParts[0], model, guideMatched: guide })
    };
  }

  if (model) {
    const matches = partsCatalog.filter((part) =>
      part.compatibleModels?.some((m) => m.toUpperCase() === model.toUpperCase())
    );

    const content = matches.length
      ? `I found parts we already fit-checked for **${model}**. Tell me the symptom and I'll pinpoint the best one.`
      : `Thanks for the model **${model}**. Tell me what's happening (e.g., "ice maker not working", "rack keeps dropping") and I'll pick the best part.`;

    return {
      role: "assistant",
      intent: "model_intake",
      content,
      parts: matches,
      quickReplies: makeQuickReplies({ model })
    };
  }

  const ranked = rankPartsBySymptoms(query, applianceHint);

  if (ranked.length) {
    return {
      role: "assistant",
      intent: "symptom_match",
      content:
        "Here are high-likelihood fixes based on what you described. Share your full model number to lock compatibility.",
      parts: ranked,
      quickReplies: makeQuickReplies({ part: ranked[0], model })
    };
  }

  return {
    role: "assistant",
    intent: "clarify",
    content:
      "I can help with PartSelect refrigerator or dishwasher parts. Give me a model number, part number (PS#), or the symptom (e.g., \"ice maker not working\", \"rack keeps dropping\").",
    quickReplies: ["How can I install PS11752778?", "Is PS11752778 compatible with WDT780SAEM1?"]
  };
};
