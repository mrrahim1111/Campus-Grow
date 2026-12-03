// Server-only AI Provider Abstraction Layer
// Inspects configured environment credentials and routes requests safely without exposing keys to the browser.

export type AIProviderId = "gemini" | "openai" | "anthropic" | "builtin";

export type AITaskCapability =
  | "mentor_chat"
  | "project_plan"
  | "project_generate"
  | "project_edit"
  | "project_debug";

export interface AIModelDescriptor {
  id: string;
  provider: AIProviderId;
  label: string;
  capabilityTier: "standard" | "reasoning";
  supportsStreaming: boolean;
  configured: boolean;
  creditMultiplier: number;
}

export interface AIChatMessageInput {
  role: "user" | "assistant";
  content: string;
}

export interface AICompletionOptions {
  systemInstruction: string;
  messages: AIChatMessageInput[];
  preferredModelId?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface AICompletionResult {
  text: string;
  provider: AIProviderId;
  model: string;
  tokensInput: number;
  tokensOutput: number;
  finishReason: string;
}

function getGeminiKey(): string | undefined {
  const k = process.env.GEMINI_API_KEY?.trim();
  return k && !k.startsWith("your_") ? k : undefined;
}

function getOpenAIKey(): string | undefined {
  const k = process.env.OPENAI_API_KEY?.trim();
  return k && !k.startsWith("your_") && !k.startsWith("sk-placeholder") ? k : undefined;
}

function getAnthropicKey(): string | undefined {
  const k = process.env.ANTHROPIC_API_KEY?.trim();
  return k && !k.startsWith("your_") ? k : undefined;
}

/**
 * Returns ONLY genuinely configured models plus the deterministic built-in engine.
 * Never claims unconfigured third-party models are active.
 */
export function getConfiguredModels(): AIModelDescriptor[] {
  const hasGemini = Boolean(getGeminiKey());
  const hasOpenAI = Boolean(getOpenAIKey());
  const hasAnthropic = Boolean(getAnthropicKey());

  const models: AIModelDescriptor[] = [];

  if (hasGemini) {
    models.push(
      {
        id: "gemini-3.5-flash-lite",
        provider: "gemini",
        label: "Gemini 3.5 Flash-Lite",
        capabilityTier: "standard",
        supportsStreaming: true,
        configured: true,
        creditMultiplier: 1,
      },
      {
        id: "gemini-3-flash-preview",
        provider: "gemini",
        label: "Gemini 3 Flash",
        capabilityTier: "reasoning",
        supportsStreaming: true,
        configured: true,
        creditMultiplier: 2,
      }
    );
  }

  if (hasOpenAI) {
    models.push(
      {
        id: "gpt-4o-mini",
        provider: "openai",
        label: "GPT-4o Mini",
        capabilityTier: "standard",
        supportsStreaming: true,
        configured: true,
        creditMultiplier: 1,
      },
      {
        id: "gpt-4o",
        provider: "openai",
        label: "GPT-4o",
        capabilityTier: "reasoning",
        supportsStreaming: true,
        configured: true,
        creditMultiplier: 2,
      }
    );
  }

  if (hasAnthropic) {
    models.push({
      id: "claude-3-5-sonnet-latest",
      provider: "anthropic",
      label: "Claude 3.5 Sonnet",
      capabilityTier: "reasoning",
      supportsStreaming: true,
      configured: true,
      creditMultiplier: 2,
    });
  }

  models.push({
    id: "campusgrow-engine-v2",
    provider: "builtin",
    label: "CampusGrow Built-in Engineering Engine",
    capabilityTier: "standard",
    supportsStreaming: true,
    configured: true,
    creditMultiplier: 1,
  });

  return models;
}

export function resolveModel(preferredModelId?: string): AIModelDescriptor {
  const configured = getConfiguredModels();
  if (preferredModelId) {
    const match = configured.find((m) => m.id === preferredModelId);
    if (match) return match;
  }
  return configured[0];
}

export async function generateCompletion(
  options: AICompletionOptions
): Promise<AICompletionResult> {
  const model = resolveModel(options.preferredModelId);

  if (model.provider === "gemini") {
    return callGemini(model.id, options);
  }
  if (model.provider === "openai") {
    return callOpenAI(model.id, options);
  }
  if (model.provider === "anthropic") {
    return callAnthropic(model.id, options);
  }

  throw new Error("NO_EXTERNAL_PROVIDER_CONFIGURED");
}

async function callGemini(
  modelId: string,
  options: AICompletionOptions
): Promise<AICompletionResult> {
  const apiKey = getGeminiKey();
  if (!apiKey) throw new Error("GEMINI_API_KEY_MISSING");

  const contents = options.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: options.systemInstruction }] },
        generationConfig: {
          temperature: options.temperature ?? 0.4,
          maxOutputTokens: options.maxTokens ?? 4096,
          ...(options.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      }),
    }
  );

  if (res.status === 429) {
    throw new Error("PROVIDER_RATE_LIMITED");
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`GEMINI_HTTP_${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("GEMINI_EMPTY_RESPONSE");
  }

  const usage = data?.usageMetadata || {};
  return {
    text,
    provider: "gemini",
    model: modelId,
    tokensInput: Number(usage.promptTokenCount || 0),
    tokensOutput: Number(usage.candidatesTokenCount || 0),
    finishReason: data?.candidates?.[0]?.finishReason || "STOP",
  };
}

async function callOpenAI(
  modelId: string,
  options: AICompletionOptions
): Promise<AICompletionResult> {
  const apiKey = getOpenAIKey();
  if (!apiKey) throw new Error("OPENAI_API_KEY_MISSING");

  const messages = [
    { role: "system", content: options.systemInstruction },
    ...options.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelId,
      messages,
      temperature: options.temperature ?? 0.4,
      max_tokens: options.maxTokens ?? 4096,
      ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (res.status === 429) throw new Error("PROVIDER_RATE_LIMITED");
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OPENAI_HTTP_${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("OPENAI_EMPTY_RESPONSE");

  return {
    text,
    provider: "openai",
    model: modelId,
    tokensInput: Number(data?.usage?.prompt_tokens || 0),
    tokensOutput: Number(data?.usage?.completion_tokens || 0),
    finishReason: data?.choices?.[0]?.finish_reason || "stop",
  };
}

async function callAnthropic(
  modelId: string,
  options: AICompletionOptions
): Promise<AICompletionResult> {
  const apiKey = getAnthropicKey();
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY_MISSING");

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: modelId,
      system: options.systemInstruction,
      messages: options.messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: options.temperature ?? 0.4,
      max_tokens: options.maxTokens ?? 4096,
    }),
  });

  if (res.status === 429) throw new Error("PROVIDER_RATE_LIMITED");
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`ANTHROPIC_HTTP_${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.content?.[0]?.text;
  if (!text) throw new Error("ANTHROPIC_EMPTY_RESPONSE");

  return {
    text,
    provider: "anthropic",
    model: modelId,
    tokensInput: Number(data?.usage?.input_tokens || 0),
    tokensOutput: Number(data?.usage?.output_tokens || 0),
    finishReason: data?.stop_reason || "end_turn",
  };
}

/**
 * Streams plain text/markdown responses from configured external providers when available.
 */
export async function* streamTextFromProvider(
  options: AICompletionOptions
): AsyncGenerator<{ chunk?: string; result?: AICompletionResult }> {
  const model = resolveModel(options.preferredModelId);

  if (model.provider === "gemini") {
    const apiKey = getGeminiKey();
    if (!apiKey) throw new Error("GEMINI_API_KEY_MISSING");

    const contents = options.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          systemInstruction: { parts: [{ text: options.systemInstruction }] },
          generationConfig: {
            temperature: options.temperature ?? 0.6,
            maxOutputTokens: options.maxTokens ?? 2048,
          },
        }),
      }
    );

    if (!res.ok || !res.body) {
      throw new Error(`GEMINI_STREAM_HTTP_${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";
    let tokensInput = 0;
    let tokensOutput = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const raw = line.slice(6).trim();
        if (!raw || raw === "[DONE]") continue;
        try {
          const parsed = JSON.parse(raw);
          const partText = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (partText) {
            fullText += partText;
            yield { chunk: partText };
          }
          if (parsed?.usageMetadata) {
            tokensInput = Number(parsed.usageMetadata.promptTokenCount || tokensInput);
            tokensOutput = Number(parsed.usageMetadata.candidatesTokenCount || tokensOutput);
          }
        } catch {
          // Ignore partial JSON frames
        }
      }
    }

    yield {
      result: {
        text: fullText,
        provider: "gemini",
        model: model.id,
        tokensInput,
        tokensOutput,
        finishReason: "STOP",
      },
    };
    return;
  }

  if (model.provider === "openai") {
    const apiKey = getOpenAIKey();
    if (!apiKey) throw new Error("OPENAI_API_KEY_MISSING");

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model.id,
        stream: true,
        messages: [
          { role: "system", content: options.systemInstruction },
          ...options.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
        temperature: options.temperature ?? 0.6,
        max_tokens: options.maxTokens ?? 2048,
      }),
    });

    if (!res.ok || !res.body) {
      throw new Error(`OPENAI_STREAM_HTTP_${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const raw = line.slice(6).trim();
        if (!raw || raw === "[DONE]") continue;
        try {
          const parsed = JSON.parse(raw);
          const delta = parsed?.choices?.[0]?.delta?.content;
          if (delta) {
            fullText += delta;
            yield { chunk: delta };
          }
        } catch {
          // Ignore partial SSE JSON
        }
      }
    }

    yield {
      result: {
        text: fullText,
        provider: "openai",
        model: model.id,
        tokensInput: 0,
        tokensOutput: Math.ceil(fullText.length / 4),
        finishReason: "stop",
      },
    };
    return;
  }

  // Anthropic non-streaming fallback or explicit error for built-in
  if (model.provider === "anthropic") {
    const completion = await callAnthropic(model.id, options);
    const words = completion.text.split(/(\s+)/);
    for (let i = 0; i < words.length; i += 6) {
      yield { chunk: words.slice(i, i + 6).join("") };
    }
    yield { result: completion };
    return;
  }

  throw new Error("NO_EXTERNAL_PROVIDER_CONFIGURED");
}
