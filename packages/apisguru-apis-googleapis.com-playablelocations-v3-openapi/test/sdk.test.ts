import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : "",
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v3:logImpressions",
      "POST /v3:logPlayerReports",
      "POST /v3:samplePlayableLocations",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("playablelocations."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("samplePlayableLocations posts JSON and decodes the typed response", async () => {
    const payload = {
      locationsPerGameObjectType: {
        "1": { locations: [{ name: "locations/abc", centerPoint: { latitude: 1.5, longitude: 2.5 } }] },
      },
      ttl: "600s",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.samplePlayableLocations({
      areaFilter: { s2CellId: "0x89c2593d85b2d6c1" },
      criteria: [{ gameObjectType: 1, filter: { maxLocationCount: 10 } }],
    });
    expect(result.ttl).toBe("600s");
    expect(result.locationsPerGameObjectType?.["1"]?.locations?.[0]?.name).toBe("locations/abc");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://playablelocations.googleapis.com/v3:samplePlayableLocations");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      areaFilter: { s2CellId: "0x89c2593d85b2d6c1" },
      criteria: [{ gameObjectType: 1, filter: { maxLocationCount: 10 } }],
    });
  });

  test("logImpressions forwards common query parameters and the client API key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.logImpressions(
      {
        requestId: "req-1",
        impressions: [{ locationName: "locations/xyz", impressionType: "PRESENTED", gameObjectType: 2 }],
        clientInfo: { platform: "ANDROID", applicationVersion: "1.2.3" },
      },
      { prettyPrint: true, quotaUser: "team-a", alt: "json" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3:logImpressions");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("team-a");
    expect(url.searchParams.get("alt")).toBe("json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.requestId).toBe("req-1");
    expect(sent.impressions[0].impressionType).toBe("PRESENTED");
  });

  test("logPlayerReports honours a per-call key override and bearer token header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "client-key", bearerToken: "tok-123" });
    await client.logPlayerReports(
      {
        requestId: "req-2",
        playerReports: [
          {
            locationName: "locations/xyz",
            reasonDetails: "closed",
            reasons: ["PERMANENTLY_CLOSED"],
            languageCode: "en-US",
          },
        ],
      },
      { key: "call-key" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ttl: "1s" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.samplePlayableLocations({});
    expect(result.ttl).toBe("1s");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.logImpressions({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.logPlayerReports({})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.samplePlayableLocations({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.logImpressions({}, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and neutralizes hostile paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3:logImpressions")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("//evil.test/v3:logImpressions").href).toBe(
      "https://example.test/evil.test/v3:logImpressions"
    );
    expect(client.buildUrl("..\\..\\etc\\passwd").href).toBe("https://example.test/etc/passwd");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.logImpressions({})).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v3:logImpressions",
      "POST /v3:logPlayerReports",
      "POST /v3:samplePlayableLocations",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sample_playable_locations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ ttl: "300s" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sample_playable_locations");
    if (!tool) {
      throw new Error("sample_playable_locations tool missing");
    }
    const result = await tool.handler({
      body: { areaFilter: { s2CellId: "0x1" }, criteria: [{ gameObjectType: 3 }] },
      fields: "ttl",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"ttl\":\"300s\"}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("fields")).toBe("ttl");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.criteria[0].gameObjectType).toBe(3);
  });

  test("log_impressions handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("log_impressions", { body: { impressions: [{ nope: 1 }] } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("log_impressions", {
      body: { requestId: "r", impressions: [{ locationName: "locations/a" }] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("log_player_reports rejects more than 50 reports per call", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const reports = Array.from({ length: 51 }, (_value, index) => ({ locationName: `locations/${index}` }));
    const result = await server.callTool("log_player_reports", { body: { playerReports: reports } });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
