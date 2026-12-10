import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerRegistryClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Registry,
  type RegistryListResult,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-registry";
const REGISTRY = "myregistry";
const REGISTRY_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerRegistry/registries/${REGISTRY}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/getCredentials",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/regenerateCredentials",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ContainerRegistryClient", () => {
  test("checkNameAvailability posts the JSON body with api-version on the management host", async () => {
    const payload = { nameAvailable: true, message: "available" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ContainerRegistryClient({ fetch, token: "secret-token" });
    const result = await client.checkNameAvailability(SUBSCRIPTION, {
      name: REGISTRY,
      type: "Microsoft.ContainerRegistry/registries",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ContainerRegistry/checkNameAvailability`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-06-27-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      name: REGISTRY,
      type: "Microsoft.ContainerRegistry/registries",
    });
  });

  test("listRegistries and listRegistriesByResourceGroup decode paginated results", async () => {
    const page: RegistryListResult = { value: [{ name: REGISTRY, location: "westus" }], nextLink: "next-page" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = createClient({ fetch });
    await expect(client.listRegistries(SUBSCRIPTION)).resolves.toEqual(page);
    await expect(client.listRegistriesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(page);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ContainerRegistry/registries`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerRegistry/registries`
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("GET");
  });

  test("registry CRUD helpers hit the same resource path with distinct methods", async () => {
    const registry: Registry = {
      location: "westus",
      name: REGISTRY,
      properties: { storageAccount: { name: "sa", accessKey: "key" } },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(registry)
    );
    const client = new ContainerRegistryClient({ fetch });

    await expect(client.getRegistryProperties(SUBSCRIPTION, RESOURCE_GROUP, REGISTRY)).resolves.toEqual(
      registry
    );
    await expect(
      client.createOrUpdateRegistry(SUBSCRIPTION, RESOURCE_GROUP, REGISTRY, registry)
    ).resolves.toEqual(registry);
    await expect(
      client.updateRegistry(SUBSCRIPTION, RESOURCE_GROUP, REGISTRY, { tags: { env: "test" } })
    ).resolves.toEqual(registry);
    await expect(client.deleteRegistry(SUBSCRIPTION, RESOURCE_GROUP, REGISTRY)).resolves.toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.pathname).toBe(REGISTRY_PATH);
      expect(url.searchParams.get("api-version")).toBe("2016-06-27-preview");
    }
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("credential operations post to their sub-paths and return the admin credentials", async () => {
    const credentials = { username: "admin", password: "p@ss" };
    const { fetch, calls } = mockFetch(() => json(credentials));
    const client = new ContainerRegistryClient({ fetch });
    await expect(client.getCredentials(SUBSCRIPTION, RESOURCE_GROUP, REGISTRY)).resolves.toEqual(credentials);
    await expect(client.regenerateCredentials(SUBSCRIPTION, RESOURCE_GROUP, REGISTRY)).resolves.toEqual(
      credentials
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/getCredentials`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/regenerateCredentials`);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const registries: RegistryListResult = { value: [{ name: REGISTRY, location: "westus" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(registries)
    );
    const client = new ContainerRegistryClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRegistries(SUBSCRIPTION)).resolves.toEqual(registries);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ContainerRegistryClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listRegistries(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing path params, malformed JSON and unsafe base URLs", async () => {
    const traversal = new ContainerRegistryClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getCredentials(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getCredentials(SUBSCRIPTION, "", REGISTRY)).rejects.toThrow(
      "Missing path parameter: resourceGroupName"
    );

    const malformed = new ContainerRegistryClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listRegistries(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ContainerRegistryClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new ContainerRegistryClient().buildUrl("/providers", { apiVersion: "x" })).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("registries_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: REGISTRY }] }));
    const tools = createMcpTools(new ContainerRegistryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "registries_list");
    if (!tool) {
      throw new Error("registries_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${REGISTRY}"}]}`);
  });

  test("registries_get_properties validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ContainerRegistryClient({ fetch }));
    const invalid = await server.callTool("registries_get_properties", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("registries_get_properties", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("registries_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: REGISTRY, location: "westus" }));
    const server = createMcpServer(new ContainerRegistryClient({ fetch }));
    const result = await server.callTool("registries_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
      body: { location: "westus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });

    const deleteResult = await server.callTool("registries_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY,
    });
    expect(deleteResult.isError).toBeUndefined();
    expect(deleteResult.content[0]?.text).toBe("null");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
