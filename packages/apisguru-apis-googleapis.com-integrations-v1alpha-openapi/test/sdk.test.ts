import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(34);
    expect(new Set(keys).size).toBe(34);
    expect(keys).toContain("GET /v1alpha/callback:generateToken");
    expect(keys).toContain("DELETE /v1alpha/{name}");
    expect(keys).toContain("POST /v1alpha/{parent}/versions:upload");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("connectorPlatformRegions:enumerate hits the documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ regions: ["us-central1"] }));
    const client = new OrchidClient({ fetch });
    const result = await client.integrationsConnectorPlatformRegionsEnumerate();
    expect(result).toEqual({ regions: ["us-central1"] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://integrations.googleapis.com/v1alpha/connectorPlatformRegions:enumerate");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("generateToken forwards every documented query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "ok" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.integrationsCallbackGenerateToken({
      code: "auth-code",
      gcpProjectId: "proj-1",
      product: "IP",
      redirectUri: "https://example.test/cb",
      state: "cfg-1",
      prettyPrint: true,
    });
    expect(result).toEqual({ message: "ok" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/callback:generateToken");
    expect(url.searchParams.get("code")).toBe("auth-code");
    expect(url.searchParams.get("gcpProjectId")).toBe("proj-1");
    expect(url.searchParams.get("product")).toBe("IP");
    expect(url.searchParams.get("redirectUri")).toBe("https://example.test/cb");
    expect(url.searchParams.get("state")).toBe("cfg-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("path parameters keep resource-name segments and the JSON body is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ isCanceled: true }));
    const client = new OrchidClient({ fetch });
    const body = { suspensionResult: "Approved" };
    const result = await client.integrationsProjectsLocationsProductsIntegrationsExecutionsCancel({
      name: "projects/p/locations/l/products/prod/integrations/i/executions/e",
      body,
    });
    expect(result).toEqual({ isCanceled: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v1alpha/projects/p/locations/l/products/prod/integrations/i/executions/e:cancel"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("array query parameters are joined with commas", async () => {
    const { fetch, calls } = mockFetch(() => json({ executions: [] }));
    const client = new OrchidClient({ fetch });
    await client.integrationsProjectsLocationsProductsIntegrationsExecutionsList({
      parent: "projects/p/locations/l",
      filterParamsEventStatuses: ["FAILED", "SUCCEEDED"],
      filterParamsTaskStatuses: ["SUCCEED"],
      pageSize: 10,
      refreshAcl: false,
      truncateParams: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/p/locations/l/executions");
    expect(url.searchParams.get("filterParams.eventStatuses")).toBe("FAILED,SUCCEEDED");
    expect(url.searchParams.get("filterParams.taskStatuses")).toBe("SUCCEED");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("refreshAcl")).toBe("false");
    expect(url.searchParams.get("truncateParams")).toBe("true");
  });

  test("access token is sent as a bearer Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    await client.integrationsProjectsLocationsProductsIntegrationsVersionsUpload({ parent: "projects/p/locations/l" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ regions: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.integrationsConnectorPlatformRegionsEnumerate()).resolves.toEqual({ regions: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.integrationsConnectorPlatformRegionsEnumerate().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.integrationsProjectsLocationsSfdcInstancesSfdcChannelsGet({ name: "sfdc/chan" })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.integrationsConnectorPlatformRegionsEnumerate()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.integrationsConnectorPlatformRegionsEnumerate({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects path traversal segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha/x")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() =>
      safe.integrationsProjectsLocationsSfdcInstancesSfdcChannelsGet({ name: "projects/p/../../etc/passwd" })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.integrationsConnectorPlatformRegionsEnumerate()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(34);
    expect(new Set(keys).size).toBe(34);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
      expect(entry.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("MCP tool endpoints match the SDK endpoint manifest exactly", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcp = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(mcp).toEqual(sdk);
  });

  test("enumerate handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ regions: ["europe-west1"] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "integrations_connectorPlatformRegions_enumerate");
    if (!entry) {
      throw new Error("connector platform regions tool missing");
    }
    const result = await entry.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"regions":["europe-west1"]}');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("integrations_sfdcChannels_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("integrations_sfdcChannels_get", { name: "sfdc/chan" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(34);
  });
});
