import { describe, expect, it } from "bun:test";
import {
  ApiError,
  IntelligenceClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  createServiceSchema,
  listTranscriptSchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

const SERVICE_SID = `GA${"a".repeat(32)}`;
const TRANSCRIPT_SID = `GT${"b".repeat(32)}`;
const OPERATOR_SID = `LY${"c".repeat(32)}`;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const service = {
  account_sid: `AC${"d".repeat(32)}`,
  date_created: "2024-01-01T00:00:00Z",
  friendly_name: "support-calls",
  language_code: "en-US",
  sid: SERVICE_SID,
  unique_name: "support-calls",
  version: 1,
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /v2/Services",
      "POST /v2/Services",
      "DELETE /v2/Services/{Sid}",
      "GET /v2/Services/{Sid}",
      "POST /v2/Services/{Sid}",
      "GET /v2/Transcripts",
      "POST /v2/Transcripts",
      "DELETE /v2/Transcripts/{Sid}",
      "GET /v2/Transcripts/{Sid}",
      "GET /v2/Transcripts/{Sid}/Media",
      "GET /v2/Transcripts/{TranscriptSid}/OperatorResults",
      "GET /v2/Transcripts/{TranscriptSid}/OperatorResults/{OperatorSid}",
      "GET /v2/Transcripts/{TranscriptSid}/Sentences",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("IntelligenceClient", () => {
  it("lists services with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ meta: { page: 0, page_size: 2 }, services: [service] }),
    );
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch });

    const page = await client.listService({ PageSize: 2, PageToken: "tok" });

    expect(page.services?.[0]?.sid).toBe(SERVICE_SID);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://intelligence.example.test/v2/Services?PageSize=2&PageToken=tok");
    expect(call?.body).toBeUndefined();
  });

  it("creates a service with a form-encoded body and basic auth", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(service, { status: 201 }));
    const client = new IntelligenceClient({
      baseUrl: "https://intelligence.example.test",
      auth: { username: "AC123", password: "secret" },
      fetch,
    });

    const created = await client.createService({
      UniqueName: "support-calls",
      AutoTranscribe: true,
      WebhookHttpMethod: "POST",
    });

    expect(created.sid).toBe(SERVICE_SID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("UniqueName")).toBe("support-calls");
    expect(form.get("AutoTranscribe")).toBe("true");
    expect(form.get("WebhookHttpMethod")).toBe("POST");
  });

  it("fetches, updates and deletes a service by SID", async () => {
    const { fetch, calls } = mockFetch((req) =>
      req.method === "DELETE" ? new Response(null, { status: 204 }) : jsonResponse(service),
    );
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch });

    const fetched = await client.fetchService(SERVICE_SID);
    const updated = await client.updateService(SERVICE_SID, { FriendlyName: "renamed" });
    const deleted = await client.deleteService(SERVICE_SID);

    expect(fetched.sid).toBe(SERVICE_SID);
    expect(updated.friendly_name).toBe("support-calls");
    expect(deleted).toBeUndefined();
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      `GET https://intelligence.example.test/v2/Services/${SERVICE_SID}`,
      `POST https://intelligence.example.test/v2/Services/${SERVICE_SID}`,
      `DELETE https://intelligence.example.test/v2/Services/${SERVICE_SID}`,
    ]);
    expect(new URLSearchParams(calls[1]?.body ?? "").get("FriendlyName")).toBe("renamed");
  });

  it("creates a transcript and JSON-encodes the channel object", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ sid: TRANSCRIPT_SID, status: "queued" }, { status: 202 }),
    );
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch });

    const transcript = await client.createTranscript({
      ServiceSid: SERVICE_SID,
      Channel: { media_properties: { source_sid: "media-1" } },
    });

    expect(transcript.sid).toBe(TRANSCRIPT_SID);
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("ServiceSid")).toBe(SERVICE_SID);
    expect(JSON.parse(form.get("Channel") ?? "{}")).toEqual({
      media_properties: { source_sid: "media-1" },
    });
  });

  it("fetches media, operator results and sentences for a transcript", async () => {
    const { fetch, calls } = mockFetch((req) => {
      if (req.url.includes("/Media")) return jsonResponse({ media_url: "https://media.test/1.mp3" });
      if (req.url.includes("/OperatorResults/")) return jsonResponse({ operator_sid: OPERATOR_SID });
      if (req.url.includes("/OperatorResults"))
        return jsonResponse({ operator_results: [{ operator_sid: OPERATOR_SID }] });
      return jsonResponse({ sentences: [{ sentence_index: 0, transcript: "hello" }] });
    });
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch });

    const media = await client.fetchMedia(TRANSCRIPT_SID, { Redacted: true });
    const results = await client.listOperatorResult(TRANSCRIPT_SID, { PageSize: 5 });
    const result = await client.fetchOperatorResult(TRANSCRIPT_SID, OPERATOR_SID);
    const sentences = await client.listSentence(TRANSCRIPT_SID, { Redacted: false });

    expect(media.media_url).toBe("https://media.test/1.mp3");
    expect(results.operator_results?.[0]?.operator_sid).toBe(OPERATOR_SID);
    expect(result.operator_sid).toBe(OPERATOR_SID);
    expect(sentences.sentences?.[0]?.transcript).toBe("hello");
    expect(calls[0]?.url).toBe(
      `https://intelligence.example.test/v2/Transcripts/${TRANSCRIPT_SID}/Media?Redacted=true`,
    );
    expect(calls[1]?.url).toBe(
      `https://intelligence.example.test/v2/Transcripts/${TRANSCRIPT_SID}/OperatorResults?PageSize=5`,
    );
    expect(calls[3]?.url).toBe(
      `https://intelligence.example.test/v2/Transcripts/${TRANSCRIPT_SID}/Sentences?Redacted=false`,
    );
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ message: "unavailable" }), { status: 503 })
        : jsonResponse({ transcripts: [] }),
    );
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch, baseDelayMs: 1 });

    const page = await client.listTranscript();

    expect(page.transcripts).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ sentences: [] }),
    );
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch, baseDelayMs: 1 });

    const page = await client.listSentence(TRANSCRIPT_SID);

    expect(page.sentences).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ code: 20404, message: "The requested resource was not found" }), {
        status: 404,
      }),
    );
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch, baseDelayMs: 1 });

    const error = await client.fetchTranscript(TRANSCRIPT_SID).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe("The requested resource was not found");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://intelligence.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.listService().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs and path parameters", async () => {
    const client = createClient({ baseUrl: "ftp://intelligence.example.test" });
    const protocolError = await client.listService().catch((err: unknown) => err);
    expect((protocolError as Error).message).toContain("Unsupported protocol");

    const safeClient = createClient({ baseUrl: "https://intelligence.example.test" });
    const pathError = await safeClient.fetchService("../admin").catch((err: unknown) => err);
    expect((pathError as Error).message).toContain("Unsafe path parameter");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ services: [] }));
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("list_service", { PageSize: 10 });

    expect(result).toEqual({ services: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://intelligence.example.test/v2/Services?PageSize=10");
  });

  it("passes Sid path parameters through the handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(service));
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch });

    const result = await callTool(client, "fetch_service", { Sid: SERVICE_SID });

    expect(result).toEqual(service);
    expect(calls[0]?.url).toBe(`https://intelligence.example.test/v2/Services/${SERVICE_SID}`);
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://intelligence.example.test", fetch });

    const error = await callTool(client, "list_transcript", { PageSize: 5000 }).catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://intelligence.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("enforces strict schemas for tool inputs", () => {
    expect(createServiceSchema.safeParse({ UniqueName: "svc" }).success).toBe(true);
    expect(createServiceSchema.safeParse({}).success).toBe(false);
    expect(createServiceSchema.safeParse({ UniqueName: "svc", WebhookHttpMethod: "PUT" }).success).toBe(
      false,
    );
    expect(listTranscriptSchema.safeParse({ ServiceSid: SERVICE_SID, Page: 0 }).success).toBe(true);
    expect(listTranscriptSchema.safeParse({ ServiceSid: "not-a-sid" }).success).toBe(false);
    expect(listTranscriptSchema.safeParse({ Page: -1 }).success).toBe(false);
  });
});
