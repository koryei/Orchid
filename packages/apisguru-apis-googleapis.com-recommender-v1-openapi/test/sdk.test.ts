import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { RecommenderApiError, RecommenderClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): RecommenderClient {
  return new RecommenderClient({
    baseUrl: "https://recommender.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 15_000,
  });
}

const REC_NAME =
  "projects/123/locations/global/recommenders/google.compute.instance.MachineTypeRecommender/recommendations/abc";
const INSIGHT_PARENT = "projects/123/locations/global/insightTypes/google.compute.instance.MachineTypeInsight";

describe("RecommenderClient", () => {
  test("getRecommendation issues a bearer-authenticated GET on the resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: REC_NAME, priority: "P1" }));
    const client = makeClient(fetch);
    const rec = await client.getRecommendation(REC_NAME);
    expect(rec.priority).toBe("P1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://recommender.googleapis.com/v1/${REC_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("updateRecommenderConfig sends a JSON body plus query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { displayName: "renamed", revisionId: "abc12345" }));
    const client = makeClient(fetch);
    const configName = "projects/123/locations/global/recommenders/google.compute.instance.MachineTypeRecommender/config";
    const updated = await client.updateRecommenderConfig(
      configName,
      { displayName: "renamed" },
      { updateMask: "displayName", validateOnly: true }
    );
    expect(updated.revisionId).toBe("abc12345");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      `https://recommender.googleapis.com/v1/${configName}?updateMask=displayName&validateOnly=true`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "renamed" });
  });

  test("markInsightAccepted posts to the markAccepted custom verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: INSIGHT_PARENT }));
    const client = makeClient(fetch);
    await client.markInsightAccepted(INSIGHT_PARENT, { etag: "abc", stateMetadata: { applied: "true" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://recommender.googleapis.com/v1/${INSIGHT_PARENT}:markAccepted`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ etag: "abc", stateMetadata: { applied: "true" } });
  });

  test("markRecommendationClaimed, Failed, Succeeded and Dismissed hit distinct custom verbs", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: REC_NAME }));
    const client = makeClient(fetch);
    await client.markRecommendationClaimed(REC_NAME, { etag: "e1" });
    await client.markRecommendationFailed(REC_NAME, { etag: "e2" });
    await client.markRecommendationSucceeded(REC_NAME, { etag: "e3" });
    await client.markRecommendationDismissed(REC_NAME, { etag: "e4" });
    expect(calls.map((c) => c.url)).toEqual([
      `https://recommender.googleapis.com/v1/${REC_NAME}:markClaimed`,
      `https://recommender.googleapis.com/v1/${REC_NAME}:markFailed`,
      `https://recommender.googleapis.com/v1/${REC_NAME}:markSucceeded`,
      `https://recommender.googleapis.com/v1/${REC_NAME}:markDismissed`,
    ]);
    expect(calls.every((c) => c.method === "POST")).toBe(true);
  });

  test("listRecommendations forwards filter, pageSize and pageToken", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { recommendations: [{ name: REC_NAME }], nextPageToken: "" }));
    const client = makeClient(fetch);
    const parent = "projects/123/locations/global/recommenders/google.compute.instance.MachineTypeRecommender";
    const page = await client.listRecommendations(parent, {
      filter: "stateInfo.state = ACTIVE",
      pageSize: 25,
      pageToken: "tok",
      prettyPrint: false,
    });
    expect(page.recommendations).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://recommender.googleapis.com/v1/${parent}/recommendations?filter=stateInfo.state+%3D+ACTIVE&pageSize=25&pageToken=tok&prettyPrint=false`
    );
  });

  test("listInsights returns an empty body as undefined without throwing", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    const result = await client.listInsights(INSIGHT_PARENT, { pageSize: 5 });
    expect(result).toBeUndefined();
    expect(calls[0]?.url).toBe(`https://recommender.googleapis.com/v1/${INSIGHT_PARENT}/insights?pageSize=5`);
  });

  test("retries a 429 with Retry-After and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: { code: 429 } }, { "Retry-After": "0" }) : jsonResponse(200, { name: REC_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const rec = await client.getRecommendation(REC_NAME);
    expect(rec.name).toBe(REC_NAME);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a RecommenderApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(403, { error: { code: 403, message: "Permission denied", status: "PERMISSION_DENIED" } }));
    const client = makeClient(fetch);
    const err = await client.getRecommendation(REC_NAME).catch((e: unknown) => e);
    expect(err instanceof RecommenderApiError).toBe(true);
    const apiError = err as RecommenderApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Permission denied");
  });

  test("does not retry a non-retryable 404", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { error: { code: 404 } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getRecommendation(REC_NAME)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new RecommenderClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listInsights(INSIGHT_PARENT);
    await client.listRecommendations(INSIGHT_PARENT);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const slowFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new RecommenderClient({ fetch: slowFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getRecommendation(REC_NAME)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("preserves resource-name slashes while encoding query values", () => {
    const url = buildUrl(
      "https://recommender.googleapis.com",
      "/v1/{parent}/insights",
      { parent: INSIGHT_PARENT },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe(`https://recommender.googleapis.com/v1/${INSIGHT_PARENT}/insights?pageSize=10`);
  });

  test("encodes unsafe path segments", () => {
    const url = buildUrl("https://recommender.googleapis.com", "/v1/{name}", { name: "projects/a b/locations/global" });
    expect(url).toBe("https://recommender.googleapis.com/v1/projects/a%20b/locations/global");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://recommender.googleapis.com", "/v1/{name}", { name: "../../admin" })).toThrow();
  });

  test("rejects backslashes and control characters in path parameters", () => {
    expect(() => buildUrl("https://recommender.googleapis.com", "/v1/{name}", { name: "a\\b" })).toThrow();
    expect(() => buildUrl("https://recommender.googleapis.com", "/v1/{name}", { name: "a\r\nb" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow();
  });

  test("rejects a missing path parameter", () => {
    expect(() => buildUrl("https://recommender.googleapis.com", "/v1/{name}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_recommendation handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: REC_NAME }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_recommendation", { name: REC_NAME }, client);
    expect(result).toEqual({ name: REC_NAME });
    expect(calls[0]?.url).toBe(`https://recommender.googleapis.com/v1/${REC_NAME}`);
  });

  test("update_recommender_config validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { displayName: "cfg" }));
    const client = makeClient(fetch);
    const configName = "projects/123/locations/global/recommenders/r/config";
    const result = await callMcpTool(
      "update_recommender_config",
      { name: configName, body: { displayName: "cfg" }, validateOnly: true },
      client
    );
    expect(result).toEqual({ displayName: "cfg" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`https://recommender.googleapis.com/v1/${configName}?validateOnly=true`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "cfg" });
  });

  test("list_recommendations handler forwards pagination arguments", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { recommendations: [] }));
    const client = makeClient(fetch);
    const parent = "projects/123/locations/global/recommenders/r";
    await callMcpTool("list_recommendations", { parent, pageSize: 2 }, client);
    expect(calls[0]?.url).toBe(`https://recommender.googleapis.com/v1/${parent}/recommendations?pageSize=2`);
  });

  test("mark_recommendation_claimed handler posts the etag body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: REC_NAME }));
    const client = makeClient(fetch);
    await callMcpTool("mark_recommendation_claimed", { name: REC_NAME, body: { etag: "e1" } }, client);
    expect(calls[0]?.url).toBe(`https://recommender.googleapis.com/v1/${REC_NAME}:markClaimed`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ etag: "e1" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_insights");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: INSIGHT_PARENT, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: INSIGHT_PARENT, pageSize: 3 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
    expect(SDK_ENDPOINTS).toHaveLength(9);
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-recommender-v1-openapi", "test"))).toBe(true);
  });
});
