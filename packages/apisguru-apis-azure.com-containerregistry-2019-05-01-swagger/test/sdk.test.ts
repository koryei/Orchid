import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Registry,
  type RegistryListCredentialsResult,
  type RegistryUsageListResult,
  type Replication,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const REG = "myRegistry";
const BASE = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  registryName: REG,
};

const REGISTRY: Registry = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerRegistry/registries/${REG}`,
  location: "westus",
  name: REG,
  sku: { name: "Standard", tier: "Standard" },
  properties: { adminUserEnabled: true, loginServer: "myregistry.azurecr.io", provisioningState: "Succeeded" },
  type: "Microsoft.ContainerRegistry/registries",
};

const CREDENTIALS: RegistryListCredentialsResult = {
  passwords: [{ name: "password", value: "00000000000000000000000000000000" }],
  username: REG,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain("GET /providers/Microsoft.ContainerRegistry/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/ping"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerRegistry/registries/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerRegistry/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("registriesCheckNameAvailability posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = createClient({ fetch });
    const result = await client.registriesCheckNameAvailability({
      subscriptionId: SUB,
      body: { name: REG, type: "Microsoft.ContainerRegistry/registries" },
    });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ContainerRegistry/checkNameAvailability`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: REG,
      type: "Microsoft.ContainerRegistry/registries",
    });
  });

  test("registriesList and registriesListByResourceGroup use the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [REGISTRY] }));
    const client = new OrchidClient({ fetch });
    await client.registriesList({ subscriptionId: SUB });
    await client.registriesListByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ContainerRegistry/registries`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerRegistry/registries`
    );
  });

  test("registriesGet encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.registriesGet({
      subscriptionId: "sub id",
      resourceGroupName: RG,
      registryName: REG,
    });
    expect(result).toEqual(REGISTRY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/sub%20id/resourceGroups/${RG}/providers/Microsoft.ContainerRegistry/registries/${REG}`
    );
  });

  test("registriesCreate issues PUT with the registry body", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.registriesCreate({ ...BASE, body: { location: "westus", sku: { name: "Basic" } } });
    expect(result.sku.name).toBe("Standard");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Basic" } });
  });

  test("registriesUpdate issues PATCH and registriesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(REGISTRY) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.registriesUpdate({ ...BASE, body: { tags: { env: "test" } } });
    const deleted = await client.registriesDelete(BASE);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("registriesImportImage posts to importImage and returns nothing on 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.registriesImportImage({
      ...BASE,
      body: { source: { sourceImage: "hello-world" }, targetTags: ["repo:tag"] },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/importImage")).toBe(true);
  });

  test("registriesListCredentials and registriesRegenerateCredential return the same envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(CREDENTIALS));
    const client = new OrchidClient({ fetch });
    const listed = await client.registriesListCredentials(BASE);
    const regenerated = await client.registriesRegenerateCredential({ ...BASE, body: { name: "password2" } });
    expect(listed).toEqual(CREDENTIALS);
    expect(regenerated).toEqual(CREDENTIALS);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "password2" });
  });

  test("registriesListUsages issues GET on listUsages", async () => {
    const usages: RegistryUsageListResult = {
      value: [{ currentValue: 2, limit: 10, name: "Webhooks", unit: "Count" }],
    };
    const { fetch, calls } = mockFetch(() => json(usages));
    const client = new OrchidClient({ fetch });
    const result = await client.registriesListUsages(BASE);
    expect(result).toEqual(usages);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listUsages")).toBe(true);
  });

  test("replicationsList, replicationsCreate, replicationsUpdate and replicationsDelete hit replication paths", async () => {
    const replication: Replication = { location: "eastus", name: "myReplication" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(replication)
    );
    const client = new OrchidClient({ fetch });
    const params = { ...BASE, replicationName: "myReplication" };
    await client.replicationsList(BASE);
    await client.replicationsCreate({ ...params, body: replication });
    await client.replicationsUpdate({ ...params, body: { tags: { a: "b" } } });
    await client.replicationsDelete(params);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/replications")).toBe(true);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("PATCH");
    expect(calls[3]?.method).toBe("DELETE");
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/replications/myReplication")).toBe(true);
  });

  test("replicationsGet returns the replication payload", async () => {
    const replication: Replication = {
      location: "eastus",
      name: "myReplication",
      properties: { provisioningState: "Succeeded" },
    };
    const { fetch } = mockFetch(() => json(replication));
    const client = new OrchidClient({ fetch });
    const result = await client.replicationsGet({ ...BASE, replicationName: "myReplication" });
    expect(result).toEqual(replication);
  });

  test("webhooksList, webhooksCreate, webhooksUpdate, webhooksGet and webhooksDelete are wired", async () => {
    const webhook = { location: "westus", name: "myWebhook" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 5 ? new Response(null, { status: 204 }) : json(webhook)
    );
    const client = new OrchidClient({ fetch });
    const params = { ...BASE, webhookName: "myWebhook" };
    await client.webhooksList(BASE);
    await client.webhooksCreate({
      ...params,
      body: { location: "westus", properties: { actions: ["push"], serviceUri: "https://example.test/hook" } },
    });
    await client.webhooksUpdate({ ...params, body: { tags: { a: "b" } } });
    await client.webhooksGet(params);
    await client.webhooksDelete(params);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/webhooks")).toBe(true);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("PATCH");
    expect(calls[3]?.method).toBe("GET");
    expect(calls[4]?.method).toBe("DELETE");
  });

  test("webhooksGetCallbackConfig, webhooksListEvents and webhooksPing post to sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ping") ? json({ id: "event-id" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch });
    const params = { ...BASE, webhookName: "myWebhook" };
    await client.webhooksGetCallbackConfig(params);
    await client.webhooksListEvents(params);
    const pinged = await client.webhooksPing(params);
    expect(pinged).toEqual({ id: "event-id" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/getCallbackConfig")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/listEvents")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/ping")).toBe(true);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(REGISTRY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.registriesGet(BASE)).resolves.toEqual(REGISTRY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ContainerRegistry/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.registriesGet({ ...BASE, registryName: "" })).toThrow("Missing required path parameter");
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.registriesGet(BASE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("keeps every request on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["//evil.example.test/steal", "https://evil.example.test/steal", "/a/../../b"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.hostname).toBe("management.azure.com");
    }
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
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain("GET /providers/Microsoft.ContainerRegistry/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerRegistry/registries/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("registries_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("registries_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("registries_get", BASE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("registries_list_credentials returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CREDENTIALS)).fetch }));
    const ok = await server.callTool("registries_list_credentials", BASE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CREDENTIALS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
  });

  test("webhooks_ping handler posts and serializes the event info", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "00000000-0000-0000-0000-000000000000" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "webhooks_ping");
    if (!tool) {
      throw new Error("webhooks_ping tool missing");
    }
    const result = await tool.handler({ ...BASE, webhookName: "myWebhook" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "00000000-0000-0000-0000-000000000000" }));
    expect(calls[0]?.method).toBe("POST");
  });

  test("registries_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "registries_delete");
    if (!tool) {
      throw new Error("registries_delete tool missing");
    }
    const result = await tool.handler(BASE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
