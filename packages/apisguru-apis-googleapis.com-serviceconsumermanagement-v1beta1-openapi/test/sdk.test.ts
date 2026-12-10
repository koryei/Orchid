import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceConsumerManagementClient,
  buildUrl,
  createClient,
  encodeResourcePath,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://serviceconsumermanagement.example.test";
const LIMIT_NAME =
  "services/compute.googleapis.com/projects/123/consumerQuotaMetrics/compute.googleapis.com%2Fcpus/limits/%2Fproject%2Fregion";

describe("SDK endpoint manifest", () => {
  test("declares 7 unique operations covering every OpenAPI path method", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(7);
    expect(keys.has("DELETE /v1beta1/{name}")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}")).toBe(true);
    expect(keys.has("PATCH /v1beta1/{name}")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/consumerQuotaMetrics")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/consumerQuotaMetrics:importProducerOverrides")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/producerOverrides")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/producerOverrides")).toBe(true);
  });
});

describe("ServiceConsumerManagementClient", () => {
  test("gets a quota limit with the view query parameter", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: LIMIT_NAME, unit: "1/{project}/{region}" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const limit = await client.getConsumerQuotaLimit(LIMIT_NAME, { view: "FULL" });
    expect(limit.unit).toBe("1/{project}/{region}");
    const first = calls[0];
    expect(first?.method).toBe("GET");
    const url = new URL(first?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${LIMIT_NAME}`);
    expect(url.searchParams.get("view")).toBe("FULL");
  });

  test("lists consumer quota metrics with pagination", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ metrics: [{ metric: "compute.googleapis.com/cpus" }], nextPageToken: "t2" }) },
    ]);
    const client = new ServiceConsumerManagementClient({ baseUrl: BASE, fetch });
    const page = await client.listConsumerQuotaMetrics("services/compute.googleapis.com/projects/123", {
      pageSize: 5,
      pageToken: "t1",
      view: "BASIC",
    });
    expect(page.nextPageToken).toBe("t2");
    expect(page.metrics?.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/services/compute.googleapis.com/projects/123/consumerQuotaMetrics");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("view")).toBe("BASIC");
  });

  test("imports producer overrides with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "operations/abc", done: true }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const operation = await client.importProducerOverrides(
      "services/compute.googleapis.com/projects/123",
      { force: true, inlineSource: { overrides: [{ metric: "compute.googleapis.com/cpus", unit: "1/{project}" }] } },
      { prettyPrint: true }
    );
    expect(operation.done).toBe(true);
    const first = calls[0];
    expect(first?.method).toBe("POST");
    expect(first?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(first?.body ?? "{}").force).toBe(true);
    const url = new URL(first?.url ?? "");
    expect(url.pathname.endsWith(":importProducerOverrides")).toBe(true);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("patches a producer override with update mask and safety checks", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "operations/patch" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const operation = await client.patchProducerOverride(
      `${LIMIT_NAME}/producerOverrides/4a3f2c1d`,
      { overrideValue: "42" },
      { updateMask: "overrideValue", forceOnly: ["LIMIT_DECREASE_BELOW_USAGE"] }
    );
    expect(operation.name).toBe("operations/patch");
    const first = calls[0];
    expect(first?.method).toBe("PATCH");
    expect(JSON.parse(first?.body ?? "{}")).toEqual({ overrideValue: "42" });
    const url = new URL(first?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("overrideValue");
    expect(url.searchParams.get("forceOnly")).toBe("LIMIT_DECREASE_BELOW_USAGE");
  });

  test("retries 429 responses honoring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify({ overrides: [] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.listProducerOverrides("services/x/projects/1");
    expect(result.overrides).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404 } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1, maxRetries: 0 });
    const failure = client.deleteProducerOverride(LIMIT_NAME);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends bearer auth and aborts on timeout", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({}) }]);
    const authed = createClient({ baseUrl: BASE, fetch, accessToken: "secret-token" });
    await authed.getConsumerQuotaLimit(LIMIT_NAME);
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");

    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const slow = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(slow.getConsumerQuotaLimit(LIMIT_NAME)).rejects.toThrow();
  });

  test("rejects CRLF header injection and path traversal", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
    expect(() => encodeResourcePath("services/../../admin")).toThrow();
    expect(() => encodeResourcePath("a\\b")).toThrow();
    expect(() => buildUrl(BASE, "/v1beta1/{name}", {})).toThrow();
  });

  test("encodes resource names while preserving slashes and existing escapes", () => {
    expect(encodeResourcePath("services/a b/limits/%2Fproject")).toBe("services/a%20b/limits/%2Fproject");
    const url = buildUrl(BASE, "/v1beta1/{name}", { name: LIMIT_NAME }, { alt: "json" });
    expect(url.pathname).toBe(`/v1beta1/${LIMIT_NAME}`);
    expect(url.searchParams.get("alt")).toBe("json");
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: LIMIT_NAME, isPrecise: true }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("serviceconsumermanagement_limits_get", { name: LIMIT_NAME, view: "FULL" }, context);
    expect(result).toEqual({ name: LIMIT_NAME, isPrecise: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${LIMIT_NAME}`);
    expect(url.searchParams.get("view")).toBe("FULL");
  });

  test("creates a producer override through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "operations/create" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "serviceconsumermanagement_producerOverrides_create",
      {
        parent: "services/compute.googleapis.com/projects/123",
        force: true,
        override: { metric: "compute.googleapis.com/cpus", overrideValue: "10" },
      },
      context
    );
    expect(result).toEqual({ name: "operations/create" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").overrideValue).toBe("10");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("missing_tool", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("serviceconsumermanagement_limits_get", { name: "" }, context)).rejects.toThrow();
    await expect(
      callTool("serviceconsumermanagement_limits_get", { name: LIMIT_NAME, extra: 1 }, context)
    ).rejects.toThrow();
    await expect(
      callTool("serviceconsumermanagement_importProducerOverrides", { parent: "services/x" }, context)
    ).resolves.toBeDefined();
  });
});
