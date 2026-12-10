import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  PollyApiError,
  PollyClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  endpointFor,
  expandPath,
  regionEndpoint,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://polly.us-east-1.amazonaws.com";

describe("PollyClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://polly.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl("/v1/voices")).toBe(`${BASE}/v1/voices`);
    expect(new PollyClient({ region: "eu-west-1" }).buildUrl("/v1/voices")).toBe(
      "https://polly.eu-west-1.amazonaws.com/v1/voices"
    );
  });

  test("describeVoices GETs /v1/voices with query filters and no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Voices: [{ Id: "Joanna", LanguageCode: "en-US", Gender: "Female" }] })
    );
    const client = new PollyClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 test" } });

    const res = await client.describeVoices({ Engine: "neural", LanguageCode: "en-US" });

    expect(res.Voices?.[0]?.Id).toBe("Joanna");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/voices?Engine=neural&LanguageCode=en-US`);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
  });

  test("synthesizeSpeech POSTs the JSON body to /v1/speech", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AudioStream: "SUQz", ContentType: "audio/mpeg", RequestCharacters: 11 })
    );
    const client = new PollyClient({ fetch });

    const res = await client.synthesizeSpeech({
      OutputFormat: "mp3",
      Text: "Hello world",
      VoiceId: "Joanna",
    });

    expect(res.ContentType).toBe("audio/mpeg");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/speech`);
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      OutputFormat: "mp3",
      Text: "Hello world",
      VoiceId: "Joanna",
    });
  });

  test("getLexicon GETs the encoded lexicon path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Lexicon: { Name: "example", Content: "<lexicon/>" }, LexiconAttributes: { Size: 9 } })
    );
    const client = new PollyClient({ fetch });

    const res = await client.getLexicon({ LexiconName: "example" });

    expect(res.LexiconAttributes?.Size).toBe(9);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/lexicons/example`);
  });

  test("putLexicon PUTs the content and deleteLexicon DELETEs the same path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PollyClient({ fetch });

    await client.putLexicon({ LexiconName: "example", Content: "<lexicon/>" });
    await client.deleteLexicon({ LexiconName: "example" });

    const put = callAt(calls, 0);
    expect(put.method).toBe("PUT");
    expect(put.url).toBe(`${BASE}/v1/lexicons/example`);
    expect(JSON.parse(put.body ?? "{}")).toEqual({ Content: "<lexicon/>" });
    const del = callAt(calls, 1);
    expect(del.method).toBe("DELETE");
    expect(del.url).toBe(`${BASE}/v1/lexicons/example`);
    expect(del.body).toBeUndefined();
  });

  test("startSpeechSynthesisTask POSTs to the tasks collection", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ SynthesisTask: { TaskId: "t-1", TaskStatus: "scheduled" } })
    );
    const client = new PollyClient({ fetch });

    const res = await client.startSpeechSynthesisTask({
      OutputFormat: "mp3",
      OutputS3BucketName: "my-bucket",
      Text: "Hello",
      VoiceId: "Joanna",
    });

    expect(res.SynthesisTask?.TaskId).toBe("t-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/synthesisTasks`);
    expect(JSON.parse(call.body ?? "{}").OutputS3BucketName).toBe("my-bucket");
  });

  test("getSpeechSynthesisTask and listSpeechSynthesisTasks paginate", async () => {
    let page = 0;
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.includes("/v1/synthesisTasks/")) {
        return json({ SynthesisTask: { TaskId: "t-1", TaskStatus: "completed" } });
      }
      page += 1;
      if (page === 1) {
        return json({ SynthesisTasks: [{ TaskId: "t-1" }], NextToken: "n-2" });
      }
      return json({ SynthesisTasks: [{ TaskId: "t-2" }] });
    });
    const client = new PollyClient({ fetch });

    const task = await client.getSpeechSynthesisTask({ TaskId: "t-1" });
    const first = await client.listSpeechSynthesisTasks({ MaxResults: 1, Status: "completed" });
    const second = await client.listSpeechSynthesisTasks({ NextToken: first.NextToken });

    expect(task.SynthesisTask?.TaskStatus).toBe("completed");
    expect(first.NextToken).toBe("n-2");
    expect(second.SynthesisTasks?.[0]?.TaskId).toBe("t-2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/synthesisTasks/t-1`);
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/v1/synthesisTasks?MaxResults=1&Status=completed`
    );
    expect(callAt(calls, 2).url).toBe(`${BASE}/v1/synthesisTasks?NextToken=n-2`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Lexicons: [] });
    });
    const client = new PollyClient({ fetch, maxRetries: 2 });

    const res = await client.listLexicons();

    expect(res.Lexicons).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws PollyApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "LexiconNotFoundException", message: "lexicon not found" }, 480)
    );
    const client = new PollyClient({ fetch });

    let caught: unknown;
    try {
      await client.getLexicon({ LexiconName: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PollyApiError);
    const apiError = caught as PollyApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("lexicon not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PollyClient({ fetch, maxRetries: 1 });

    await expect(client.listLexicons()).rejects.toBeInstanceOf(PollyApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PollyClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.synthesizeSpeech({ OutputFormat: "mp3", Text: "hi", VoiceId: "Joanna" })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PollyClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeVoices()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v1/voices")).toBe(`${BASE}/v1/voices`);
  });
});

describe("path and query helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/v1/lexicons/{LexiconName}", { LexiconName: "abc" })).toBe(
      "/v1/lexicons/abc"
    );
    expect(() => expandPath("/v1/lexicons/{LexiconName}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/v1/lexicons/{LexiconName}", { LexiconName: ".." })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/v1/lexicons/{LexiconName}", { LexiconName: "a/b" })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/v1/voices", { Engine: undefined })).toBe("/v1/voices");
    expect(appendQuery("/v1/voices", { Engine: "neural" })).toBe("/v1/voices?Engine=neural");
    expect(appendQuery("/p?x=0#f", { NextToken: "n" })).toBe("/p?x=0&NextToken=n#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation with its real method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("DELETE /v1/lexicons/{LexiconName}")).toBe(true);
    expect(keys.has("GET /v1/lexicons/{LexiconName}")).toBe(true);
    expect(keys.has("PUT /v1/lexicons/{LexiconName}")).toBe(true);
    expect(keys.has("GET /v1/voices")).toBe(true);
    expect(keys.has("GET /v1/synthesisTasks/{TaskId}")).toBe(true);
    expect(keys.has("GET /v1/lexicons")).toBe(true);
    expect(keys.has("GET /v1/synthesisTasks")).toBe(true);
    expect(keys.has("POST /v1/synthesisTasks")).toBe(true);
    expect(keys.has("POST /v1/speech")).toBe(true);
  });

  test("endpointFor resolves operations and rejects unknown ones", () => {
    expect(endpointFor("SynthesizeSpeech")).toEqual({
      method: "POST",
      path: "/v1/speech",
      operationId: "SynthesizeSpeech",
    });
    expect(() => endpointFor("Missing" as "SynthesizeSpeech")).toThrow(/Unknown operation/);
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas are strict and reject invalid payloads", () => {
    expect(findTool("SynthesizeSpeech")?.inputSchema.safeParse({ text: "hi" }).success).toBe(false);
    expect(
      findTool("SynthesizeSpeech")?.inputSchema.safeParse({
        outputFormat: "mp3",
        text: "hi",
        voiceId: "Joanna",
      }).success
    ).toBe(true);
    expect(
      findTool("SynthesizeSpeech")?.inputSchema.safeParse({
        outputFormat: "mp3",
        text: "hi",
        voiceId: "Joanna",
        unexpected: 1,
      }).success
    ).toBe(false);
    expect(
      findTool("GetLexicon")?.inputSchema.safeParse({ lexiconName: "not valid!" }).success
    ).toBe(false);
    expect(
      findTool("ListSpeechSynthesisTasks")?.inputSchema.safeParse({ maxResults: 0 }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AudioStream: "SUQz", ContentType: "audio/mpeg", RequestCharacters: 2 })
    );
    const client = new PollyClient({ fetch });

    const res = await callTool(
      "SynthesizeSpeech",
      { outputFormat: "mp3", text: "hi", voiceId: "Joanna" },
      client
    );

    expect((res as { ContentType?: string }).ContentType).toBe("audio/mpeg");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/speech`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      OutputFormat: "mp3",
      Text: "hi",
      VoiceId: "Joanna",
    });
  });

  test("handler executes a path-parameterised SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ SynthesisTask: { TaskId: "t-9" } }));
    const client = new PollyClient({ fetch });

    const res = await callTool("GetSpeechSynthesisTask", { taskId: "t-9" }, client);

    expect((res as { SynthesisTask?: { TaskId?: string } }).SynthesisTask?.TaskId).toBe("t-9");
    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/synthesisTasks/t-9`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PollyClient({ fetch });

    await expect(callTool("GetLexicon", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
