import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CREDENTIALS,
  LOCATION,
  NAME_STATUS,
  OPERATIONS,
  REGISTRY,
  REGISTRY_LIST,
  REGISTRY_NAME,
  REGISTRY_PATH,
  RESOURCE_GROUP,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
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

const REGISTRY_PARAMS = { resourceGroupName: RESOURCE_GROUP, registryName: REGISTRY_NAME } as const;
const PROVIDER_PATH = "/providers/Microsoft.ContainerRegistry";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry";
const REGISTRY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${PROVIDER_PATH}/operations`,
      `POST ${SUBSCRIPTION_PATH}/checkNameAvailability`,
      `GET ${SUBSCRIPTION_PATH}/registries`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries`,
      `DELETE ${REGISTRY_TEMPLATE}`,
      `GET ${REGISTRY_TEMPLATE}`,
      `PATCH ${REGISTRY_TEMPLATE}`,
      `PUT ${REGISTRY_TEMPLATE}`,
      `POST ${REGISTRY_TEMPLATE}/listCredentials`,
      `POST ${REGISTRY_TEMPLATE}/regenerateCredential`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(10);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.ContainerRegistry/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("checkNameAvailability posts the request body to the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_STATUS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability({
      name: REGISTRY_NAME,
      type: "Microsoft.ContainerRegistry/registries",
    });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.ContainerRegistry/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: REGISTRY_NAME,
      type: "Microsoft.ContainerRegistry/registries",
    });
  });

  test("listRegistries and listByResourceGroup scope the listing correctly", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRY_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listRegistries();
    expect(all.value).toHaveLength(1);
    const grouped = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(grouped.value?.[0]?.name).toBe(REGISTRY_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.ContainerRegistry/registries`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerRegistry/registries`,
    ]);
  });

  test("getRegistry interpolates resource group and registry name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getRegistry(REGISTRY_PARAMS);
    expect(result.sku).toEqual({ name: "Basic", tier: "Basic" });
    expect(calls[0]?.url.pathname).toBe(REGISTRY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createRegistry sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRY, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createRegistry(REGISTRY_PARAMS, {
      location: LOCATION,
      sku: { name: "Basic" },
      properties: { storageAccount: { name: "mystorageaccount", accessKey: "key" } },
    });
    expect(created.name).toBe(REGISTRY_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: LOCATION,
      sku: { name: "Basic" },
      properties: { storageAccount: { name: "mystorageaccount", accessKey: "key" } },
    });
  });

  test("updateRegistry uses PATCH and deleteRegistry tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(REGISTRY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateRegistry(REGISTRY_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe(LOCATION);
    const deleted = await client.deleteRegistry(REGISTRY_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("listCredentials and regenerateCredential post to the credential sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json(CREDENTIALS));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listCredentials(REGISTRY_PARAMS);
    expect(listed.username).toBe(REGISTRY_NAME);
    const regenerated = await client.regenerateCredential(REGISTRY_PARAMS, { name: "password2" });
    expect(regenerated.passwords?.[1]?.name).toBe("password2");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${REGISTRY_PATH}/listCredentials`,
      `${REGISTRY_PATH}/regenerateCredential`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "password2" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(REGISTRY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRegistry(REGISTRY_PARAMS)).resolves.toEqual(REGISTRY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRegistries().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getRegistry(REGISTRY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRegistries()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/registries")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRegistries({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getRegistry(REGISTRY_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("operations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("registries_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("registries_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      registryName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("registries_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      registryName: REGISTRY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("registries_create, registries_update and registries_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(REGISTRY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, registryName: REGISTRY_NAME };
    const created = await server.callTool("registries_create", {
      ...base,
      registry: {
        location: LOCATION,
        sku: { name: "Basic" },
        properties: { storageAccount: { name: "mystorageaccount", accessKey: "key" } },
      },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(REGISTRY_NAME);
    const updated = await server.callTool("registries_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("registries_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("credential tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(CREDENTIALS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, registryName: REGISTRY_NAME };
    const listed = await server.callTool("registries_list_credentials", base);
    expect(listed.isError).toBeUndefined();
    const regenerated = await server.callTool("registries_regenerate_credential", { ...base, name: "password" });
    expect(regenerated.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${REGISTRY_PATH}/listCredentials`,
      `${REGISTRY_PATH}/regenerateCredential`,
    ]);
  });

  test("checkNameAvailability tool and unknown tools return the expected results", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_STATUS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const checked = await server.callTool("registries_check_name_availability", {
      subscriptionId: SUB_ID,
      name: REGISTRY_NAME,
    });
    expect(checked.isError).toBeUndefined();
    expect(JSON.parse(checked.content[0]?.text ?? "{}").reason).toBe("AlreadyExists");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.ContainerRegistry/checkNameAvailability`
    );
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
