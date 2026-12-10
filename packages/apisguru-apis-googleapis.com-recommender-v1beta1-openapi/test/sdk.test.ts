import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  RecommenderClient,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  markClaimedInputSchema,
  recommendationsListInputSchema,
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

const recommendation = {
  name: "projects/123/locations/global/recommenders/google.iam.policy.Recommender/recommendations/abc",
  description: "Remove the unused owner role binding.",
  etag: "\"etag-1\"",
  priority: "P1",
  recommenderSubtype: "REMOVE_ROLE",
  stateInfo: { state: "ACTIVE", stateMetadata: { "applied-by": "test" } },
  targetResources: ["//cloudresourcemanager.googleapis.com/projects/123"],
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /v1beta1/insightTypes",
      "GET /v1beta1/recommenders",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{name}/locations",
      "POST /v1beta1/{name}:markAccepted",
      "POST /v1beta1/{name}:markClaimed",
      "POST /v1beta1/{name}:markDismissed",
      "POST /v1beta1/{name}:markFailed",
      "POST /v1beta1/{name}:markSucceeded",
      "GET /v1beta1/{parent}/insights",
      "GET /v1beta1/{parent}/recommendations",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("RecommenderClient", () => {
  it("gets a recommendation by multi-segment resource name", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(recommendation));
    const client = createClient({ baseUrl: "https://recommender.example.test", token: "ya29.token", fetch });

    const result = await client.getRecommendation(recommendation.name, { prettyPrint: true });

    expect(result.priority).toBe("P1");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(`https://recommender.example.test/v1beta1/${recommendation.name}?prettyPrint=true`);
    expect(call?.headers.get("Authorization")).toBe("Bearer ya29.token");
    expect(call?.body).toBeUndefined();
  });

  it("lists recommendations with filter and pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ nextPageToken: "n2", recommendations: [recommendation] }),
    );
    const client = createClient({ baseUrl: "https://recommender.example.test", apiKey: "k-123", fetch });

    const page = await client.listRecommendations(
      "projects/123/locations/global/recommenders/google.iam.policy.Recommender",
      { filter: "stateInfo.state = ACTIVE", pageSize: 25, pageToken: "n1" },
    );

    expect(page.recommendations?.[0]?.recommenderSubtype).toBe("REMOVE_ROLE");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(
      "/v1beta1/projects/123/locations/global/recommenders/google.iam.policy.Recommender/recommendations",
    );
    expect(url.searchParams.get("filter")).toBe("stateInfo.state = ACTIVE");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("n1");
    expect(url.searchParams.get("key")).toBe("k-123");
  });

  it("patches a recommender config with an update mask", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ name: "projects/123/locations/global/recommenders/x/config", revisionId: "a1b2c3d4" }),
    );
    const client = createClient({ baseUrl: "https://recommender.example.test", fetch });

    const config = await client.updateRecommenderConfig(
      "projects/123/locations/global/recommenders/x/config",
      { displayName: "Tuned" },
      { updateMask: "display_name", validateOnly: true },
    );

    expect(config.revisionId).toBe("a1b2c3d4");
    const call = calls[0];
    expect(call?.method).toBe("PATCH");
    const url = new URL(String(call?.url));
    expect(url.pathname).toBe("/v1beta1/projects/123/locations/global/recommenders/x/config");
    expect(url.searchParams.get("updateMask")).toBe("display_name");
    expect(url.searchParams.get("validateOnly")).toBe("true");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ displayName: "Tuned" });
  });

  it("posts a mark-claimed body to the markClaimed endpoint", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ ...recommendation, stateInfo: { state: "CLAIMED" } }));
    const client = createClient({ baseUrl: "https://recommender.example.test", fetch });

    const updated = await client.markRecommendationClaimed(recommendation.name, {
      etag: "\"etag-1\"",
      stateMetadata: { "claimed-by": "agent" },
    });

    expect(updated.stateInfo?.state).toBe("CLAIMED");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`https://recommender.example.test/v1beta1/${recommendation.name}:markClaimed`);
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      etag: "\"etag-1\"",
      stateMetadata: { "claimed-by": "agent" },
    });
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { code: 503, message: "backend unavailable" } }), { status: 503 })
        : jsonResponse({ insightTypes: [{ name: "google.iam.policy.Insight" }] }),
    );
    const client = createClient({ baseUrl: "https://recommender.example.test", fetch, baseDelayMs: 1 });

    const page = await client.listInsightTypes();

    expect(page.insightTypes?.[0]?.name).toBe("google.iam.policy.Insight");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe("https://recommender.example.test/v1beta1/insightTypes");
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ locations: [{ locationId: "us-east1" }], nextPageToken: "" }),
    );
    const client = createClient({ baseUrl: "https://recommender.example.test", fetch, baseDelayMs: 1 });

    const page = await client.listLocations("projects/123");

    expect(page.locations?.[0]?.locationId).toBe("us-east1");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: 403, message: "permission denied" } }), { status: 403 }),
    );
    const client = createClient({ baseUrl: "https://recommender.example.test", fetch, baseDelayMs: 1 });

    const error = await client.listInsights("projects/123/locations/global/insightTypes/x").catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).message).toBe("permission denied");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://recommender.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.listRecommenders().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://recommender.example.test" });

    const error = await client.listRecommenders().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects path traversal in resource names", async () => {
    const client = createClient({ baseUrl: "https://recommender.example.test" });

    const error = await client.getRecommendation("projects/123/../../secrets").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter segment");
  });

  it("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new RecommenderClient({ baseUrl: "https://recommender.example.test", fetch });

    const error = await client
      .listRecommenders({}, { headers: { "X-Trace": "value\r\nInjected: 1" } })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(new Set(mcpKeys).size).toBe(mcpKeys.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ recommendations: [recommendation] }));
    const client = createClient({ baseUrl: "https://recommender.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("recommendations_list", {
      parent: "projects/123/locations/global/recommenders/x",
      pageSize: 10,
    });

    expect(result).toEqual({ recommendations: [recommendation] });
    expect(calls).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/projects/123/locations/global/recommenders/x/recommendations");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://recommender.example.test", fetch });

    const error = await callTool(client, "recommendation_get", { name: "" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("requires an etag on mark-claimed requests", () => {
    expect(markClaimedInputSchema.safeParse({ name: "projects/1/x", body: {} }).success).toBe(false);
    expect(
      markClaimedInputSchema.safeParse({ name: "projects/1/x", body: { etag: "e" } }).success,
    ).toBe(true);
    expect(
      markClaimedInputSchema.safeParse({ name: "projects/1/x", body: { etag: "e", stateMetadata: { Bad: "k" } } })
        .success,
    ).toBe(false);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://recommender.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("caps the filter length at 500 characters", () => {
    const parent = "projects/1";
    expect(recommendationsListInputSchema.safeParse({ parent, filter: "a".repeat(500) }).success).toBe(true);
    expect(recommendationsListInputSchema.safeParse({ parent, filter: "a".repeat(501) }).success).toBe(false);
  });
});
