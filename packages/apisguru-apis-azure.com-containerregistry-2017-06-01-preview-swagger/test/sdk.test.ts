import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Registry,
  type RegistryListCredentialsResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const REGISTRY: Registry = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ContainerRegistry/registries/myRegistry",
  location: "westus",
  name: "myRegistry",
  properties: { adminUserEnabled: true, loginServer: "myregistry.azurecr.io", provisioningState: "Succeeded" },
  sku: { name: "Managed_Standard", tier: "Managed" },
  type: "Microsoft.ContainerRegistry/registries",
};

const CREDENTIALS: RegistryListCredentialsResult = {
  passwords: [{ name: "password", value: "0000" }],
  username: "myRegistry",
};

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", registryName: "myRegistry" };
const WEBHOOK_SCOPE = { ...SCOPE, webhookName: "myWebhook" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the container registry spec", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /providers/Microsoft.ContainerRegistry/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability"
    );
    expect(keys).toContain("PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/ping"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with the api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerRegistry/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerRegistry/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("registriesListByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [REGISTRY] }));
    const client = createClient({ fetch });
    const result = await client.registriesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      apiVersion: "2017-06-01-preview",
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.ContainerRegistry/registries"
    );
  });

  test("registriesCreate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRY, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.registriesCreate({
      ...SCOPE,
      body: { location: "westus", sku: { name: "Managed_Standard" } },
    });
    expect(result.sku.name).toBe("Managed_Standard");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Managed_Standard" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ContainerRegistry/registries/myRegistry"
    );
  });

  test("registriesRegenerateCredential posts the password name", async () => {
    const { fetch, calls } = mockFetch(() => json(CREDENTIALS));
    const client = new OrchidClient({ fetch });
    const result = await client.registriesRegenerateCredential({ ...SCOPE, body: { name: "password2" } });
    expect(result.username).toBe("myRegistry");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/regenerateCredential")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "password2" });
  });

  test("registriesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.registriesDelete(SCOPE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(REGISTRY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.registriesGet(SCOPE)).resolves.toEqual(REGISTRY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.webhooksList(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.replicationsGet({ ...SCOPE, replicationName: "myReplication" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.registriesListUsages(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, unsupported protocols and CRLF headers", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/registries")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ fetch: mockFetch(() => json({})).fetch }).registriesGet({
      subscriptionId: "",
      resourceGroupName: "rg",
      registryName: "myRegistry",
    })).toThrow("Missing required path parameter");
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    return expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(24);
    expect(keys.has("GET /providers/Microsoft.ContainerRegistry/operations")).toBe(true);
    expect(keys.has("PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}")).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerRegistry/registries/read" }] };
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("webhooks_ping validates input, then reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("webhooks_ping", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("webhooks_ping", WEBHOOK_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/webhooks/myWebhook/ping")).toBe(true);
  });

  test("registries_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(REGISTRY)).fetch }));
    const ok = await server.callTool("registries_get", SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(REGISTRY));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });

  test("registries_delete serializes the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "registries_delete");
    if (!tool) {
      throw new Error("registries_delete tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
