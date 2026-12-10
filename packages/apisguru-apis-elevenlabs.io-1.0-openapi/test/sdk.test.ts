import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ElevenLabsClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  sanitizeHeaderValue,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool, VoiceSettingsInput } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function binaryResponse(bytes: number[], status = 200): Response {
  return new Response(new Uint8Array(bytes), {
    status,
    headers: { "Content-Type": "audio/mpeg" },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ detail: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const VOICE = {
  voice_id: "21m00Tcm4TlvDq8ikWAM",
  name: "Rachel",
  samples: [],
  category: "premade",
  fine_tuning: {
    model_id: "eleven_monolingual_v1",
    is_allowed_to_fine_tune: false,
    fine_tuning_requested: false,
    finetuning_state: "not_started",
    verification_attempts: [],
    verification_failures: [],
    verification_attempts_count: 0,
    slice_ids: [],
  },
  labels: { accent: "american" },
  description: "A calm voice",
  preview_url: "https://example.test/preview.mp3",
  available_for_tiers: ["free"],
  settings: { stability: 0.5, similarity_boost: 0.75 },
};

const SUBSCRIPTION = {
  tier: "free",
  character_count: 120,
  character_limit: 10000,
  can_extend_character_limit: false,
  allowed_to_extend_character_limit: false,
  next_character_count_reset_unix: 1700000000,
  voice_limit: 30,
  professional_voice_limit: 1,
  can_extend_voice_limit: false,
  can_use_instant_voice_cloning: true,
  can_use_professional_voice_cloning: false,
  available_models: [
    {
      model_id: "eleven_monolingual_v1",
      display_name: "Eleven English v1",
      supported_language: [{ iso_code: "en", display_name: "English" }],
    },
  ],
  can_use_delayed_payment_methods: false,
  currency: "usd",
  status: "free",
  next_invoice: { amount_due_cents: 0, next_payment_attempt_unix: 0 },
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 19 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(19);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /v1/history")).toBe(true);
    expect(keys.has("DELETE /v1/voices/{voice_id}/samples/{sample_id}")).toBe(true);
    expect(keys.has("POST /v1/voices/{voice_id}/settings/edit")).toBe(true);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest exactly", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path,
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(tool?.operationId).toBe(endpoint.operationId);
    }
  });
});

describe("ElevenLabsClient", () => {
  test("getHistory sends the api key header and parses the payload", async () => {
    const mock = makeFetch([
      jsonResponse({
        history: [
          {
            history_item_id: "h1",
            request_id: "r1",
            voice_id: "v1",
            voice_name: "Rachel",
            text: "hello",
            date_unix: 1690000000,
            character_count_change_from: 0,
            character_count_change_to: 5,
            content_type: "audio/mpeg",
            state: "created",
            settings: {},
            feedback: {
              thumbs_up: true,
              feedback: "great",
              emotions: false,
              inaccurate_clone: false,
              glitches: false,
              audio_quality: true,
              other: false,
            },
          },
        ],
      }),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "xi-secret" });
    const result = await client.getHistory();

    expect(result.history.length).toBe(1);
    expect(result.history[0]?.state).toBe("created");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://api.elevenlabs.io/v1/history");
    expect(call?.headers.get("xi-api-key")).toBe("xi-secret");
  });

  test("getVoice encodes path params and forwards the query flag", async () => {
    const mock = makeFetch([jsonResponse(VOICE)]);
    const client = new ElevenLabsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const voice = await client.getVoice("voice/with space", { with_settings: true });

    expect(voice.name).toBe("Rachel");
    expect(voice.settings.similarity_boost).toBe(0.75);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/voices/voice%2Fwith%20space");
    expect(url.searchParams.get("with_settings")).toBe("true");
  });

  test("deleteSample targets the nested sample path with DELETE", async () => {
    const mock = makeFetch([jsonResponse({ status: "ok" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteSample("v1", "s1");

    expect(result).toEqual({ status: "ok" });
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.url).toBe("https://api.elevenlabs.io/v1/voices/v1/samples/s1");
  });

  test("textToSpeech posts JSON and returns audio bytes", async () => {
    const mock = makeFetch([binaryResponse([1, 2, 3])]);
    const client = createClient({ fetch: mock.fetch });
    const audio = await client.textToSpeech("v1", {
      text: "hello world",
      voice_settings: { stability: 0.4, similarity_boost: 0.8 },
    });

    expect(audio.byteLength).toBe(3);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ text: "hello world", voice_settings: { stability: 0.4, similarity_boost: 0.8 } }));
  });

  test("editVoiceSettings posts the settings body", async () => {
    const mock = makeFetch([jsonResponse({ status: "ok" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.editVoiceSettings("v1", { stability: 0.2, similarity_boost: 0.9 });

    expect(mock.calls[0]?.url).toBe("https://api.elevenlabs.io/v1/voices/v1/settings/edit");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ stability: 0.2, similarity_boost: 0.9 }));
  });

  test("retries a 429 response using Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "slow down" }, 429, { "Retry-After": "0" }),
      jsonResponse(SUBSCRIPTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const subscription = await client.getUserSubscription();

    expect(subscription.status).toBe("free");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse(SUBSCRIPTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const subscription = await client.getUserSubscription();

    expect(subscription.currency).toBe("usd");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 422 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ detail: [{ msg: "invalid", loc: ["body"], type: "value_error" }] }, 422)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getVoice("v1")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getVoices()).rejects.toBeInstanceOf(ApiError);
  });

  test("buildUrl rejects unresolved path tokens and foreign origins", () => {
    expect(() => buildUrl("https://api.test", "/v1/voices/{voice_id}")).toThrow("Unresolved path parameters");
    expect(() => buildUrl("ftp://api.test", "/v1/voices")).toThrow("Unsupported protocol");
    expect(buildUrl("https://api.test", "/v1/voices/{voice_id}", { voice_id: "abc" })).toBe(
      "https://api.test/v1/voices/abc",
    );
  });

  test("sanitizeHeaderValue rejects CRLF injection", () => {
    expect(sanitizeHeaderValue("plain")).toBe("plain");
    expect(() => sanitizeHeaderValue("a\r\nb")).toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("every tool has a strict schema and an executable handler", async () => {
    for (const entry of MCP_TOOLS) {
      const parsed = entry.inputSchema.safeParse({});
      expect(typeof parsed.success).toBe("boolean");
      expect(typeof entry.handler).toBe("function");
    }
    expect(findTool("elevenlabs_get_voices")?.path).toBe("/v1/voices");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("get_voices handler calls the SDK and returns voices", async () => {
    const mock = makeFetch([jsonResponse({ voices: [VOICE] })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "elevenlabs_get_voices");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await entry.handler(parsed.data)) as { voices: { name: string }[] };
    expect(result.voices[0]?.name).toBe("Rachel");
    expect(mock.calls.length).toBe(1);
  });

  test("text_to_speech handler validates input and forwards path params", async () => {
    const mock = makeFetch([binaryResponse([9, 9])]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "elevenlabs_text_to_speech");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ voice_id: "v9", text: "hi" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const audio = (await entry.handler(parsed.data)) as ArrayBuffer;
    expect(audio.byteLength).toBe(2);
    expect(mock.calls[0]?.url).toBe("https://api.elevenlabs.io/v1/text-to-speech/v9");
  });

  test("schemas reject empty and unknown fields", () => {
    expect(VoiceSettingsInput.safeParse({ stability: 0.5, similarity_boost: 0.5 }).success).toBe(true);
    expect(VoiceSettingsInput.safeParse({ stability: 2, similarity_boost: 0.5 }).success).toBe(false);
    expect(VoiceSettingsInput.safeParse({ stability: 0.5, similarity_boost: 0.5, extra: 1 }).success).toBe(false);
    const tool = findTool("elevenlabs_delete_voice");
    expect(tool?.inputSchema.safeParse({ voice_id: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ voice_id: "v1" }).success).toBe(true);
  });
});
