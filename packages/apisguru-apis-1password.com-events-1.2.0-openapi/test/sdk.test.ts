import { describe, expect, it } from "bun:test";
import {
  ApiError,
  EventsClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  eventsRequestSchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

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

const auditPage = {
  cursor: "next-page",
  has_more: true,
  items: [
    {
      action: "share",
      actor_uuid: "56YE2TYN2VFYRLNSHKPW5NVT5E",
      object_type: "item",
      timestamp: "2020-06-11T16:32:50-03:00",
      uuid: "56YE2TYN2VFYRLNSHKPW5NVT5E",
    },
  ],
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /api/auth/introspect",
      "POST /api/v1/auditevents",
      "POST /api/v1/itemusages",
      "POST /api/v1/signinattempts",
      "GET /api/v2/auth/introspect",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("EventsClient", () => {
  it("posts the cursor body to /api/v1/auditevents and returns the page", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(auditPage));
    const client = createClient({ baseUrl: "https://events.example.test", token: "jwt-sa", fetch });

    const page = await client.getAuditEvents({ cursor: "abc" });

    expect(page.has_more).toBe(true);
    expect(page.items?.[0]?.action).toBe("share");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://events.example.test/api/v1/auditevents");
    expect(call?.headers.get("Authorization")).toBe("Bearer jwt-sa");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ cursor: "abc" });
  });

  it("awaits an async token provider for each request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ features: ["auditevents"], issued_at: "2020-06-11T16:32:50-03:00", uuid: "u-1" }),
    );
    const client = new EventsClient({
      baseUrl: "https://events.example.test",
      token: async () => {
        issued += 1;
        return `token-${issued}`;
      },
      fetch,
    });

    const info = await client.getAuthIntrospectV2();

    expect(info.uuid).toBe("u-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://events.example.test/api/v2/auth/introspect");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ Error: { Message: "unavailable" } }), { status: 503 })
        : jsonResponse({ cursor: "", has_more: false, items: [] }),
    );
    const client = createClient({ baseUrl: "https://events.example.test", fetch, baseDelayMs: 1 });

    const page = await client.getItemUsages({ limit: 100, start_time: "2021-06-11T16:32:50-03:00" });

    expect(page.items).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe("https://events.example.test/api/v1/itemusages");
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ cursor: "c2", has_more: false, items: [] }),
    );
    const client = createClient({ baseUrl: "https://events.example.test", fetch, baseDelayMs: 1 });

    const page = await client.getSignInAttempts({ cursor: "c1" });

    expect(page.cursor).toBe("c2");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ Error: { Message: "invalid token" } }), { status: 401 }),
    );
    const client = createClient({ baseUrl: "https://events.example.test", fetch, baseDelayMs: 1 });

    const error = await client.getAuditEvents({ cursor: "abc" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("invalid token");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://events.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.getAuthIntrospect().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://events.example.test" });

    const error = await client.getAuthIntrospect().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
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
    const { fetch, calls } = mockFetch(() => jsonResponse({ cursor: "z", has_more: false, items: [] }));
    const client = createClient({ baseUrl: "https://events.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("get_audit_events", { cursor: "start" });

    expect(result).toEqual({ cursor: "z", has_more: false, items: [] });
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ cursor: "start" });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://events.example.test", fetch });

    const error = await callTool(client, "get_item_usages", { limit: 5000 }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://events.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("accepts both cursor and reset-cursor bodies", () => {
    expect(eventsRequestSchema.safeParse({ cursor: "abc" }).success).toBe(true);
    expect(eventsRequestSchema.safeParse({ limit: 100, start_time: "2021-06-11T16:32:50-03:00" }).success).toBe(
      true,
    );
    expect(eventsRequestSchema.safeParse({ limit: 0 }).success).toBe(false);
    expect(eventsRequestSchema.safeParse({ limit: 100, start_time: "not-a-date" }).success).toBe(false);
  });
});
