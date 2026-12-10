import { describe, expect, test } from "bun:test";
import vectorDoc from "../fixtures/adversarial_vectors.json";
import {
  ApiError,
  JournyClient,
  SDK_ENDPOINTS,
  createClient,
  type UserPayload,
} from "../src/client.js";
import {
  MCP_TOOLS,
  TrackEventInput,
  TrackingSnippetInput,
  UpsertUserInput,
  createGetTrackingSnippetTool,
  createTrackEventTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  status: number;
  headers: Headers;
  body: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const response = queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      status: response.status,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return response;
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const META = { requestId: "req_1", status: 201 };

const toolEntries: ReadonlyArray<{
  method: string;
  path: string;
  operationId: string;
  handler: unknown;
  inputSchema: { safeParse: unknown };
}> = MCP_TOOLS;

interface VectorResponse {
  status: number;
  headers?: Record<string, string>;
  body?: unknown;
  rawBody?: string;
  delayMs?: number;
}

interface VectorExpected {
  status?: number;
  calls?: number;
  error?: string;
  polluted?: boolean;
  encodedQuery?: boolean;
}

interface Vector {
  id: string;
  kind: string;
  method: string;
  path: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  requestBody?: unknown;
  clientOptions?: { timeoutMs?: number; maxRetries?: number };
  responses: VectorResponse[];
  expected: VectorExpected;
}

const VECTORS: Vector[] = (vectorDoc as unknown as { vectors: Vector[] }).vectors;

function vectorFetch(responses: VectorResponse[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const next: VectorResponse = queue.shift() ?? { status: 500, body: { message: "unexpected call" } };
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      status: next.status,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    if (next.delayMs !== undefined) {
      const delayMs = next.delayMs;
      const signal = init?.signal;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, delayMs);
        signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(new DOMException("The operation was aborted.", "AbortError"));
          },
          { once: true }
        );
      });
    }
    const text = next.rawBody !== undefined ? next.rawBody : next.body === undefined ? "" : JSON.stringify(next.body);
    return new Response(text.length > 0 ? text : null, {
      status: next.status,
      headers: { "Content-Type": "application/json", ...(next.headers ?? {}) },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

async function dispatch(client: JournyClient, vector: Vector): Promise<unknown> {
  switch (`${vector.method} ${vector.path}`) {
    case "GET /validate":
      return client.getValidity();
    case "GET /events":
      return client.getEvents();
    case "GET /properties/users":
      return client.getUserProperties();
    case "GET /properties/accounts":
      return client.getAccountProperties();
    case "GET /segments/accounts":
      return client.getAccountSegments();
    case "GET /segments/users":
      return client.getUserSegments();
    case "GET /tracking/snippet":
      return client.getTrackingSnippet({ domain: vector.query?.domain ?? "acme.com" });
    case "POST /track":
      return client.trackEvent({ identification: { user: { userId: "usr_1" } }, name: "signed_in" });
    case "POST /users/upsert":
      return client.upsertUser(vector.requestBody as UserPayload);
    case "POST /accounts/users/remove":
      return client.removeUserFromAccount({
        account: { accountId: "acc_1" },
        users: [{ identification: { userId: "usr_1" } }],
      });
    default:
      throw new Error(`unmapped vector endpoint ${vector.method} ${vector.path}`);
  }
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 16 journy.io operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("DELETE /accounts");
    expect(keys).toContain("POST /accounts/upsert");
    expect(keys).toContain("POST /accounts/users/add");
    expect(keys).toContain("POST /accounts/users/remove");
    expect(keys).toContain("GET /events");
    expect(keys).toContain("POST /events");
    expect(keys).toContain("POST /link");
    expect(keys).toContain("GET /properties/accounts");
    expect(keys).toContain("GET /properties/users");
    expect(keys).toContain("GET /segments/accounts");
    expect(keys).toContain("GET /segments/users");
    expect(keys).toContain("POST /track");
    expect(keys).toContain("GET /tracking/snippet");
    expect(keys).toContain("DELETE /users");
    expect(keys).toContain("POST /users/upsert");
    expect(keys).toContain("GET /validate");
  });

  test("MCP_TOOLS mirrors every SDK endpoint with schema and handler", () => {
    expect(toolEntries.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = toolEntries.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("JournyClient", () => {
  test("sends the X-Api-Key header and parses the validate response", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: { permissions: ["TrackData", "ReadEvents"] } })]);
    const client = createClient({ apiKey: "secret-key", fetch: mock.fetch });
    const result = await client.getValidity();

    expect(result.data.permissions).toEqual(["TrackData", "ReadEvents"]);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("X-Api-Key")).toBe("secret-key");
    expect(call?.url).toBe("https://api.journy.io/validate");
  });

  test("serialises the track event body as JSON", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, message: "Event will be tracked" })]);
    const client = new JournyClient({ apiKey: "k", fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.trackEvent({
      identification: { user: { userId: "usr_1" }, account: { accountId: "acc_1" } },
      name: "invoice_created",
      metadata: { amount: 100, paid: true },
    });

    expect(result.message).toBe("Event will be tracked");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://example.test/track");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      identification: { user: { userId: "usr_1" }, account: { accountId: "acc_1" } },
      name: "invoice_created",
      metadata: { amount: 100, paid: true },
    });
  });

  test("passes the domain query parameter for the tracking snippet", async () => {
    const mock = makeFetch([
      jsonResponse({ meta: META, data: { domain: "blog.acme.com", snippet: "<script>journy()</script>" } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getTrackingSnippet({ domain: "blog.acme.com" });

    expect(result.data.snippet).toContain("journy()");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tracking/snippet");
    expect(url.searchParams.get("domain")).toBe("blog.acme.com");
  });

  test("returns an array payload from the events listing", async () => {
    const mock = makeFetch([
      jsonResponse({
        meta: { requestId: "req_2", status: 200 },
        data: [{ id: "evt_1", name: "signed_in", group: { id: "grp_1", name: "Auth" } }],
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEvents();

    expect(result.data.length).toBe(1);
    expect(result.data[0]?.group.name).toBe("Auth");
  });

  test("resolves an empty body for the 204 remove-user endpoint", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.removeUserFromAccount({
      account: { accountId: "acc_1" },
      users: [{ identification: { userId: "usr_1" } }],
    });

    expect(result).toBeUndefined();
    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ meta: META, data: { permissions: [] } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getValidity();

    expect(result.data.permissions).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ meta: META, data: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getUserSegments();

    expect(result.data).toEqual([]);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the server message on a 401 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ meta: { requestId: "req_3", status: 401 }, message: "Unauthorised" }, 401),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getAccountProperties().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("Unauthorised");
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAccountSegments()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects header values containing CRLF characters", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nb" } });

    await expect(client.getUserProperties()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("accepts relative base paths and rejects non-http base urls", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: { domain: "acme.com", snippet: "s" } })]);
    const prefixed = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await prefixed.getTrackingSnippet({ domain: "acme.com" });
    expect(mock.calls[0]?.url).toBe("https://example.test/api/tracking/snippet?domain=acme.com");

    const badProtocol = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(badProtocol.getValidity()).rejects.toThrow("Unsupported protocol: file:");
  });
});

describe("adversarial fixture vectors", () => {
  test("every fixture vector replays against the SDK as specified", async () => {
    expect(VECTORS.length).toBeGreaterThanOrEqual(12);
    for (const vector of VECTORS) {
      const mock = vectorFetch(vector.responses);
      const client = createClient({
        fetch: mock.fetch,
        baseDelayMs: 1,
        ...(vector.headers === undefined ? {} : { headers: vector.headers }),
        ...(vector.clientOptions ?? {}),
      });

      const outcome = await dispatch(client, vector).then(
        (value: unknown) => ({ value, error: undefined }),
        (caught: unknown) => ({ value: undefined, error: caught })
      );

      if (vector.expected.calls !== undefined) {
        expect({ id: vector.id, calls: mock.calls.length }).toEqual({ id: vector.id, calls: vector.expected.calls });
      }

      const lastCall = mock.calls[mock.calls.length - 1];
      if (vector.expected.status !== undefined && vector.expected.status < 400) {
        expect({ id: vector.id, error: outcome.error }).toEqual({ id: vector.id, error: undefined });
        expect({ id: vector.id, status: lastCall?.status }).toEqual({ id: vector.id, status: vector.expected.status });
      }
      if (vector.expected.status !== undefined && vector.expected.status >= 400) {
        expect(outcome.error).toBeInstanceOf(ApiError);
        expect({ id: vector.id, status: (outcome.error as ApiError).status }).toEqual({
          id: vector.id,
          status: vector.expected.status,
        });
      }

      if (vector.expected.error === "malformed-json") {
        expect(outcome.error).toBeInstanceOf(ApiError);
        expect((outcome.error as ApiError).message).toStartWith("Malformed JSON response");
      }
      if (vector.expected.error === "crlf") {
        expect(String(outcome.error)).toContain("Invalid CRLF sequence in header value");
      }
      if (vector.expected.error === "aborted") {
        expect((outcome.error as Error).name).toBe("AbortError");
      }

      if (vector.expected.polluted === false) {
        expect(({} as Record<string, unknown>).polluted).toBeUndefined();
      }
      if (vector.expected.encodedQuery === true) {
        const url = new URL(lastCall?.url ?? "");
        expect(url.searchParams.get("domain")).toBe(vector.query?.domain ?? "");
        expect(url.toString()).toContain("%2F");
      }
    }
  });
});

describe("MCP tool handlers", () => {
  test("track_event handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, message: "Event will be tracked" })]);
    const tool = createTrackEventTool({ apiKey: "k", fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      identification: { account: { accountId: "acc_1" } },
      name: "plan_upgraded",
      metadata: { plan: "Pro" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.message).toBe("Event will be tracked");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/track");
  });

  test("get_tracking_snippet handler forwards the domain query parameter", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: { domain: "acme.com", snippet: "s" } })]);
    const tool = createGetTrackingSnippetTool({ fetch: mock.fetch });
    const result = await tool.handler({ domain: "acme.com" });

    expect(result.data.domain).toBe("acme.com");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("domain")).toBe("acme.com");
  });

  test("findTool returns the tool registered for GET /validate", () => {
    const tool = findTool("get_validity");
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/validate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("schemas reject empty and unknown input", () => {
    expect(TrackEventInput.safeParse({ identification: {}, name: "x" }).success).toBe(false);
    expect(TrackEventInput.safeParse({ identification: { user: { email: "a@b.c" } }, name: "" }).success).toBe(false);
    expect(TrackEventInput.safeParse({ identification: { user: { email: "a@b.c" } }, name: "x", extra: 1 }).success).toBe(
      false
    );
    expect(TrackingSnippetInput.safeParse({}).success).toBe(false);
    expect(UpsertUserInput.safeParse({ identification: { userId: "u" }, properties: { age: 26 } }).success).toBe(true);
    expect(UpsertUserInput.safeParse({ identification: { userId: "u" }, properties: { nested: { a: 1 } } }).success).toBe(
      false
    );
  });
});
