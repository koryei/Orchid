import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const RG = "testrg123";
const WS = "workspaces123";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/resyncKeys"
    );
    expect(keys).toContain("DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("workspacesGet resolves the workspace path and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WS, type: "Microsoft.MachineLearningServices/workspaces" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const workspace = await client.workspacesGet({ resourceGroupName: RG, workspaceName: WS });
    expect(workspace.name).toBe(WS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MachineLearningServices/workspaces/${WS}`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("workspacesListBySubscription supports skip tokens and per-call api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: WS }], nextLink: "next" }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const page = await client.workspacesListBySubscription({ skipToken: "token-1", apiVersion: "2020-01-01" });
    expect(page.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.MachineLearningServices/workspaces`);
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("machineLearningComputeDelete sends underlyingResourceAction query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.machineLearningComputeDelete({
      resourceGroupName: RG,
      workspaceName: WS,
      computeName: "compute123",
      underlyingResourceAction: "Detach",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MachineLearningServices/workspaces/${WS}/computes/compute123`
    );
    expect(url.searchParams.get("underlyingResourceAction")).toBe("Detach");
  });

  test("workspacesCreateOrUpdate serialises the JSON body with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WS }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.workspacesCreateOrUpdate(
      { resourceGroupName: RG, workspaceName: WS },
      { location: "eastus", properties: { friendlyName: "demo" } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as { location?: string };
    expect(sent.location).toBe("eastus");
  });

  test("quotasList encodes the location and targets the Quotas path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ limit: 48 }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const quotas = await client.quotasList({ location: "eastus" });
    expect(quotas.value?.[0]?.limit).toBe(48);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.MachineLearningServices/locations/eastus/Quotas`
    );
  });

  test("machineLearningComputeListKeys posts without a body and decodes secrets", async () => {
    const { fetch, calls } = mockFetch(() => json({ computeType: "AKS", imagePullSecretName: "secret" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const secrets = await client.machineLearningComputeListKeys({
      resourceGroupName: RG,
      workspaceName: WS,
      computeName: "compute123",
    });
    expect(secrets.computeType).toBe("AKS");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/computes/compute123/listKeys")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.usagesList({ location: "eastus" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(
      client.workspacesListKeys({ resourceGroupName: RG, workspaceName: WS })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.workspacesGet(
        { resourceGroupName: RG, workspaceName: WS },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/operations")).toThrow("Unsupported protocol");
    const traversal = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => traversal.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch");
  });

  test("requires a subscription id before dispatching", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.workspacesGet({ resourceGroupName: RG, workspaceName: WS })).toThrow(
      "Missing subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.MachineLearningServices/workspaces/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Microsoft.MachineLearningServices/workspaces/read");
  });

  test("workspaces_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("workspaces_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workspaces_get", { resourceGroupName: RG, workspaceName: WS });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("machine_learning_compute_update forwards the scale settings body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "compute123" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("machine_learning_compute_update", {
      resourceGroupName: RG,
      workspaceName: WS,
      computeName: "compute123",
      body: { properties: { scaleSettings: { maxNodeCount: 4 } } },
    });
    expect(result.isError).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}") as { properties?: { scaleSettings?: { maxNodeCount?: number } } };
    expect(sent.properties?.scaleSettings?.maxNodeCount).toBe(4);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
