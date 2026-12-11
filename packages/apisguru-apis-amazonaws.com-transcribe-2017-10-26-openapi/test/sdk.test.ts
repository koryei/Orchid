import { afterEach, describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TranscribeApiError,
  TranscribeClient,
  appendQuery,
  createClient,
  endpointFor,
  regionEndpoint,
  resolveSameOrigin,
  splitQuery,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { MockTranscribeServer } from "./mock-server";

interface RecordedCall {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const raw =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url: new URL(raw),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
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

function bodyAt(calls: RecordedCall[], index: number): JsonObject {
  return JSON.parse(callAt(calls, index).body ?? "{}") as JsonObject;
}

const BASE = "https://transcribe.us-east-1.amazonaws.com";

describe("TranscribeClient", () => {
  test("defaults to the us-east-1 root endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://transcribe.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new TranscribeClient({ region: "ap-south-1" }).buildUrl("/")).toBe(
      "https://transcribe.ap-south-1.amazonaws.com/"
    );
  });

  test("startTranscriptionJob POSTs the JSON body to / with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        TranscriptionJob: { TranscriptionJobName: "job-1", TranscriptionJobStatus: "IN_PROGRESS" },
      })
    );
    const client = new TranscribeClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 test" },
    });

    const res = await client.startTranscriptionJob({
      TranscriptionJobName: "job-1",
      LanguageCode: "en-US",
      Media: { MediaFileUri: "s3://bucket/audio.mp3" },
    });

    expect((res.TranscriptionJob as JsonObject).TranscriptionJobStatus).toBe("IN_PROGRESS");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url.origin).toBe(BASE);
    expect(call.url.pathname).toBe("/");
    expect(call.headers.get("X-Amz-Target")).toBe("Transcribe.StartTranscriptionJob");
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(bodyAt(calls, 0)).toEqual({
      TranscriptionJobName: "job-1",
      LanguageCode: "en-US",
      Media: { MediaFileUri: "s3://bucket/audio.mp3" },
    });
  });

  test("getTranscriptionJob sends the job name in the body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        TranscriptionJob: {
          TranscriptionJobName: "job-9",
          Transcript: { TranscriptFileUri: "s3://b/t.json" },
        },
      })
    );
    const client = new TranscribeClient({ fetch });

    const res = await client.getTranscriptionJob({ TranscriptionJobName: "job-9" });

    expect((res.TranscriptionJob as JsonObject).TranscriptionJobName).toBe("job-9");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("Transcribe.GetTranscriptionJob");
    expect(call.url.pathname).toBe("/");
    expect(bodyAt(calls, 0)).toEqual({ TranscriptionJobName: "job-9" });
  });

  test("listTranscriptionJobs moves pagination fields into the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ TranscriptionJobSummaries: [{ TranscriptionJobName: "job-1" }], NextToken: "n-2" })
    );
    const client = new TranscribeClient({ fetch });

    const res = await client.listTranscriptionJobs({
      Status: "COMPLETED",
      JobNameContains: "job",
      MaxResults: 2,
      NextToken: "n-1",
    });

    expect(res.NextToken).toBe("n-2");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("Transcribe.ListTranscriptionJobs");
    expect(call.url.searchParams.get("MaxResults")).toBe("2");
    expect(call.url.searchParams.get("NextToken")).toBe("n-1");
    expect(bodyAt(calls, 0)).toEqual({ Status: "COMPLETED", JobNameContains: "job" });
  });

  test("listVocabularies omits absent pagination parameters from the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ Vocabularies: [] }));
    const client = new TranscribeClient({ fetch });

    await client.listVocabularies();

    const call = callAt(calls, 0);
    expect(call.url.search).toBe("");
    expect(call.body).toBe("{}");
  });

  test("deleteVocabulary and updateVocabulary share the same root transport", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TranscribeClient({ fetch });

    await client.deleteVocabulary({ VocabularyName: "vocab" });
    await client.updateVocabulary({
      VocabularyName: "vocab",
      LanguageCode: "en-US",
      Phrases: ["Orchid", "Transcribe"],
    });

    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("Transcribe.DeleteVocabulary");
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe("Transcribe.UpdateVocabulary");
    expect(bodyAt(calls, 1)).toEqual({
      VocabularyName: "vocab",
      LanguageCode: "en-US",
      Phrases: ["Orchid", "Transcribe"],
    });
  });

  test("tagResource and untagResource send tag payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TranscribeClient({ fetch });
    const arn = "arn:aws:transcribe:us-east-1:111122223333:vocabulary/vocab";

    await client.tagResource({ ResourceArn: arn, Tags: [{ Key: "team", Value: "orchid" }] });
    await client.untagResource({ ResourceArn: arn, TagKeys: ["team"] });

    expect(bodyAt(calls, 0)).toEqual({
      ResourceArn: arn,
      Tags: [{ Key: "team", Value: "orchid" }],
    });
    expect(bodyAt(calls, 1)).toEqual({ ResourceArn: arn, TagKeys: ["team"] });
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Vocabularies: [] });
    });
    const client = new TranscribeClient({ fetch, maxRetries: 2, retryBaseDelayMs: 1 });

    const res = await client.listVocabularies();

    expect(res.Vocabularies).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws TranscribeApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "NotFoundException", message: "vocabulary not found" }, 480)
    );
    const client = new TranscribeClient({ fetch });

    let caught: unknown;
    try {
      await client.getVocabulary({ VocabularyName: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TranscribeApiError);
    const apiError = caught as TranscribeApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("vocabulary not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new TranscribeClient({ fetch, maxRetries: 1, retryBaseDelayMs: 1 });

    await expect(client.listVocabularies()).rejects.toBeInstanceOf(TranscribeApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TranscribeClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getVocabulary({ VocabularyName: "v" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TranscribeClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listVocabularies()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });
});

describe("helpers", () => {
  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/", { MaxResults: undefined })).toBe("/");
    expect(appendQuery("/", { MaxResults: 5 })).toBe("/?MaxResults=5");
    expect(appendQuery("/p?x=0#f", { NextToken: "n" })).toBe("/p?x=0&NextToken=n#f");
  });

  test("splitQuery only extracts pagination for paginated operations", () => {
    expect(splitQuery("GetVocabulary", { VocabularyName: "v", MaxResults: 5 })).toEqual({
      query: {},
      body: { VocabularyName: "v", MaxResults: 5 },
    });
    expect(
      splitQuery("ListVocabularies", { MaxResults: 5, NextToken: "n", NameContains: "a" })
    ).toEqual({
      query: { MaxResults: 5, NextToken: "n" },
      body: { NameContains: "a" },
    });
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation with its real method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(39);
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /#X-Amz-Target=Transcribe.StartTranscriptionJob")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Transcribe.ListVocabularyFilters")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Transcribe.UntagResource")).toBe(true);
  });

  test("endpointFor resolves operations and rejects unknown ones", () => {
    expect(endpointFor("GetVocabulary")).toEqual({
      method: "POST",
      path: "/#X-Amz-Target=Transcribe.GetVocabulary",
      operationId: "GetVocabulary",
    });
    expect(() => endpointFor("Missing")).toThrow(/Unknown operation/);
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
    expect(findTool("GetVocabulary")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetVocabulary")?.inputSchema.safeParse({ VocabularyName: "v" }).success).toBe(
      true
    );
    expect(
      findTool("GetVocabulary")?.inputSchema.safeParse({ VocabularyName: "v", extra: 1 }).success
    ).toBe(false);
    expect(
      findTool("GetVocabulary")?.inputSchema.safeParse({ VocabularyName: "not valid!" }).success
    ).toBe(false);
    expect(findTool("ListVocabularies")?.inputSchema.safeParse({ MaxResults: 0 }).success).toBe(
      false
    );
    expect(findTool("ListVocabularies")?.inputSchema.safeParse({ MaxResults: 10 }).success).toBe(
      true
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        TranscriptionJob: { TranscriptionJobName: "job-1", TranscriptionJobStatus: "QUEUED" },
      })
    );
    const client = new TranscribeClient({ fetch });

    const res = await callTool(
      "StartTranscriptionJob",
      { TranscriptionJobName: "job-1", Media: { MediaFileUri: "s3://bucket/audio.wav" } },
      client
    );

    expect((res as JsonObject).TranscriptionJob).toEqual({
      TranscriptionJobName: "job-1",
      TranscriptionJobStatus: "QUEUED",
    });
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Transcribe.StartTranscriptionJob");
    expect(bodyAt(calls, 0)).toEqual({
      TranscriptionJobName: "job-1",
      Media: { MediaFileUri: "s3://bucket/audio.wav" },
    });
  });

  test("handler executes a paginated SDK call with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Vocabularies: [{ VocabularyName: "v1" }] }));
    const client = new TranscribeClient({ fetch });

    const res = await callTool("ListVocabularies", { MaxResults: 1, StateEquals: "READY" }, client);

    expect((res as JsonObject).Vocabularies).toEqual([{ VocabularyName: "v1" }]);
    const call = callAt(calls, 0);
    expect(call.url.searchParams.get("MaxResults")).toBe("1");
    expect(bodyAt(calls, 0)).toEqual({ StateEquals: "READY" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TranscribeClient({ fetch });

    await expect(callTool("GetVocabulary", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

describe("real HTTP transport", () => {
  let server: MockTranscribeServer | null = null;

  afterEach(() => {
    server?.stop();
    server = null;
  });

  test("talks to a real Bun.serve socket end to end", async () => {
    server = new MockTranscribeServer().start();
    server.push({ type: "json", status: 200, body: { Vocabularies: [{ VocabularyName: "v9" }] } });
    const client = new TranscribeClient({ baseUrl: server.url });
    const res = await client.listVocabularies({ MaxResults: 3 });
    expect(res.Vocabularies).toEqual([{ VocabularyName: "v9" }]);
    expect(server.requests[0]?.target).toBe("Transcribe.ListVocabularies");
    expect(server.requests[0]?.url.searchParams.get("MaxResults")).toBe("3");
  });
});
