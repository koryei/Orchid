import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ActivationResource,
  type ActivationResourcesPage,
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

const ACTIVATION: ActivationResource = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.AzureBridge.Admin/activations/default",
  location: "local",
  name: "default",
  type: "Microsoft.AzureBridge.Admin/activations",
  properties: {
    displayName: "Azure Stack Activation",
    expiration: "9999-12-30T15:59:59",
    marketplaceSyndicationEnabled: true,
    provisioningState: "Succeeded",
    usageReportingEnabled: true,
  },
};

const PAGE: ActivationResourcesPage = { value: [ACTIVATION], nextLink: undefined };

const PARAMS = { subscriptionId: "sub", resourceGroup: "azurestack", activationName: "default" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("activationsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.activationsList({ subscriptionId: "sub", resourceGroup: "rg name" });
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg%20name/providers/Microsoft.AzureBridge.Admin/activations"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("activationsList follows nextLink and forwards $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = createClient({ fetch });
    await client.activationsList({
      subscriptionId: "sub",
      resourceGroup: "rg",
      nextLink: "https://adminmanagement.local.azurestack.external/subscriptions/sub/next?page=2",
      filter: "name eq 'default'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub/next");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("name eq 'default'");
  });

  test("activationsGet uses GET on the item path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTIVATION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.activationsGet(PARAMS);
    expect(result).toEqual(ACTIVATION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourcegroups/azurestack/providers/Microsoft.AzureBridge.Admin/activations/default"
    );
  });

  test("activationsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...ACTIVATION, properties: { provisioningState: "Running" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.activationsCreateOrUpdate({
      ...PARAMS,
      body: { displayName: "Azure Stack Activation", provisioningState: "Starting" },
    });
    expect(result.properties?.provisioningState).toBe("Running");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(
      JSON.stringify({ displayName: "Azure Stack Activation", provisioningState: "Starting" })
    );
  });

  test("activationsDelete issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.activationsDelete(PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACTIVATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.activationsGet(PARAMS)).resolves.toEqual(ACTIVATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .activationsList({ subscriptionId: "s", resourceGroup: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.activationsGet(PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.activationsGet(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.activationsGet({ subscriptionId: "", resourceGroup: "rg", activationName: "default" })
    ).toThrow("Missing required path parameter");
    expect(() =>
      client.activationsGet({ subscriptionId: "sub", resourceGroup: "rg", activationName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects off-origin URLs and unsupported base protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://evil.test/activations")).toThrow("URL origin mismatch");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/activations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.activationsGet(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.activationsGet(PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("activations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "activations_list");
    if (!tool) {
      throw new Error("activations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroup: "rg" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE));
    expect(calls[0]?.method).toBe("GET");
  });

  test("activations_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("activations_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("activations_get", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("activations_create_or_update sends the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTIVATION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("activations_create_or_update", {
      ...PARAMS,
      body: { displayName: "Azure Stack Activation" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACTIVATION));
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ displayName: "Azure Stack Activation" }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("activations_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "activations_delete");
    if (!tool) {
      throw new Error("activations_delete tool missing");
    }
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
