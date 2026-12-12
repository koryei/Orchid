import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, schemaFor } from "../src/mcp";
import { ROWS, REGISTRY_PATH, paramNames, pathArgsOf } from "../src/table";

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

const registry = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.ContainerRegistry/registries/myRegistry",
  location: "westus",
  name: "myRegistry",
  properties: { adminUserEnabled: true, loginServer: "myregistry.azurecr.io", provisioningState: "Succeeded" },
  sku: { name: "Standard", tier: "Standard" },
  type: "Microsoft.ContainerRegistry/registries",
};

const registryPrefix =
  "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.ContainerRegistry/registries/myRegistry";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(27);
    expect(keys).toContain("GET /providers/Microsoft.ContainerRegistry/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/ping"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("table rows drive the manifest and the path helpers", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ROWS.length);
    expect(ROWS.every((row) => typeof row.call === "string" && row.call.length > 0)).toBe(true);
    expect(paramNames(REGISTRY_PATH)).toEqual(["subscriptionId", "resourceGroupName", "registryName"]);
    expect(pathArgsOf(REGISTRY_PATH)).toEqual({
      positional: ["resourceGroupName", "registryName"],
      hasSubscription: true,
    });
    expect(pathArgsOf("/providers/Microsoft.ContainerRegistry/operations")).toEqual({
      positional: [],
      hasSubscription: false,
    });
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "Microsoft.ContainerRegistry/registries/read" }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.ContainerRegistry/registries/read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerRegistry/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkNameAvailability POSTs the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const status = await client.checkNameAvailability({
      name: "myRegistry",
      type: "Microsoft.ContainerRegistry/registries",
    });
    expect(status.nameAvailable).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.ContainerRegistry/checkNameAvailability");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "myRegistry",
      type: "Microsoft.ContainerRegistry/registries",
    });
  });

  test("listRegistries and listRegistriesByResourceGroup target their collections", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [registry] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const all = await client.listRegistries();
    expect(all.value?.[0]?.name).toBe("myRegistry");
    await client.listRegistriesByResourceGroup("rg");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ContainerRegistry/registries"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.ContainerRegistry/registries"
    );
  });

  test("getRegistry sends the bearer token and returns the registry", async () => {
    const { fetch, calls } = mockFetch(() => json(registry));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-123" });
    const result = await client.getRegistry("rg", "myRegistry");
    expect(result.name).toBe("myRegistry");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(registryPrefix);
  });

  test("createRegistry PUTs a JSON body and updateRegistry PATCHes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json(registry, call === 1 ? 201 : 200));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.createRegistry("rg", "myRegistry", { location: "westus", sku: { name: "Standard" } });
    expect(created.name).toBe("myRegistry");
    const updated = await client.updateRegistry("rg", "myRegistry", { tags: { env: "test" } });
    expect(updated.sku?.name).toBe("Standard");
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Standard" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("deleteRegistry resolves void on 204 and importImage posts", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/importImage") ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.deleteRegistry("rg", "myRegistry")).resolves.toBeUndefined();
    await expect(
      client.importImage("rg", "myRegistry", {
        source: { sourceImage: "hello-world:latest", registryUri: "mcr.microsoft.com" },
        targetTags: ["hello-world:latest"],
      })
    ).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${registryPrefix}/importImage`);
  });

  test("credentials, policies and usages are wired to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listCredentials")) {
        return json({ username: "myRegistry", passwords: [{ name: "password", value: "masked" }] });
      }
      if (url.pathname.endsWith("/regenerateCredential")) {
        return json({ username: "myRegistry", passwords: [{ name: "password2", value: "masked" }] });
      }
      if (url.pathname.endsWith("/listPolicies")) {
        return json({ quarantinePolicy: { status: "enabled" }, trustPolicy: { status: "enabled", type: "Notary" } });
      }
      return json({ value: [{ name: "Size", currentValue: 12345678, limit: 107374182400, unit: "Bytes" }] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const credentials = await client.listCredentials("rg", "myRegistry");
    expect(credentials.passwords?.[0]?.name).toBe("password");
    const regenerated = await client.regenerateCredential("rg", "myRegistry", { name: "password2" });
    expect(regenerated.passwords?.[0]?.name).toBe("password2");
    const policies = await client.listPolicies("rg", "myRegistry");
    expect(policies.trustPolicy?.type).toBe("Notary");
    const usages = await client.listUsages("rg", "myRegistry");
    expect(usages.value?.[0]?.limit).toBe(107374182400);
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST", "GET", "GET"]);
  });

  test("updatePolicies posts the policy document", async () => {
    const { fetch, calls } = mockFetch(() => json({ quarantinePolicy: { status: "disabled" } }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.updatePolicies("rg", "myRegistry", { quarantinePolicy: { status: "disabled" } });
    expect(result.quarantinePolicy?.status).toBe("disabled");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${registryPrefix}/updatePolicies`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ quarantinePolicy: { status: "disabled" } });
  });

  test("replications list, get, create, update and delete", async () => {
    const replication = { name: "myReplication", location: "eastus", properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1 || call === 6) {
        return new Response(null, { status: 204 });
      }
      return json(call === 2 ? { value: [replication] } : replication);
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.deleteReplication("rg", "myRegistry", "myReplication");
    const list = await client.listReplications("rg", "myRegistry");
    expect(list.value?.[0]?.name).toBe("myReplication");
    const got = await client.getReplication("rg", "myRegistry", "myReplication");
    expect(got.location).toBe("eastus");
    const created = await client.createReplication("rg", "myRegistry", "myReplication", { location: "eastus" });
    expect(created.name).toBe("myReplication");
    const updated = await client.updateReplication("rg", "myRegistry", "myReplication", { tags: { a: "b" } });
    expect(updated.name).toBe("myReplication");
    await client.deleteReplication("rg", "myRegistry", "myReplication");
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(`${registryPrefix}/replications/myReplication`);
  });

  test("webhooks CRUD, callback config, events and ping", async () => {
    const webhook = { name: "myWebhook", location: "westus", properties: { actions: ["push"], status: "enabled" } };
    const { fetch, calls } = mockFetch((url, _init, call) => {
      if (url.pathname.endsWith("/getCallbackConfig")) {
        return json({ serviceUri: "http://myservice.com", customHeaders: { Authorization: "Basic" } });
      }
      if (url.pathname.endsWith("/listEvents")) {
        return json({ value: [{ id: "event-1" }] });
      }
      if (url.pathname.endsWith("/ping")) {
        return json({ id: "00000000-0000-0000-0000-000000000000" });
      }
      if (url.pathname.endsWith("/webhooks")) {
        return json({ value: [webhook] });
      }
      if (call === 1 || call === 6) {
        return new Response(null, { status: 200 });
      }
      return json(webhook);
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.deleteWebhook("rg", "myRegistry", "myWebhook");
    const list = await client.listWebhooks("rg", "myRegistry");
    expect(list.value?.[0]?.name).toBe("myWebhook");
    const got = await client.getWebhook("rg", "myRegistry", "myWebhook");
    expect(got.name).toBe("myWebhook");
    const created = await client.createWebhook("rg", "myRegistry", "myWebhook", {
      location: "westus",
      properties: { serviceUri: "http://myservice.com", actions: ["push"] },
    });
    expect(created.properties?.actions).toEqual(["push"]);
    const updated = await client.updateWebhook("rg", "myRegistry", "myWebhook", { tags: { a: "b" } });
    expect(updated.name).toBe("myWebhook");
    await client.deleteWebhook("rg", "myRegistry", "myWebhook");
    const callback = await client.getCallbackConfig("rg", "myRegistry", "myWebhook");
    expect(callback.serviceUri).toBe("http://myservice.com");
    const events = await client.listEvents("rg", "myRegistry", "myWebhook");
    expect(events.value?.[0]?.id).toBe("event-1");
    const ping = await client.pingWebhook("rg", "myRegistry", "myWebhook");
    expect(ping.id).toBe("00000000-0000-0000-0000-000000000000");
    expect(calls.map((c) => c.method)).toEqual([
      "DELETE",
      "GET",
      "GET",
      "PUT",
      "PATCH",
      "DELETE",
      "POST",
      "POST",
      "POST",
    ]);
  });

  test("requires a subscription id", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listRegistries()).rejects.toThrow("subscriptionId is required");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRegistries()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ContainerRegistry/operations")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, subscriptionId: "subid", headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects dot-segment path components", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.getRegistry("rg", "..")).rejects.toThrow("Invalid path segment");
    await expect(client.getRegistry("rg", "")).rejects.toThrow("Invalid path segment");
  });

  test("buildUrl blocks cross-origin paths and drops empty query values", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/providers/Microsoft.ContainerRegistry/registries", {
      "api-version": "2017-10-01",
      empty: "",
      missing: undefined,
      count: 2,
    });
    expect(url.toString()).toBe(
      "https://management.azure.com/providers/Microsoft.ContainerRegistry/registries?api-version=2017-10-01&count=2"
    );
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("schemas are generated from each row's path and body fields", () => {
    const get = ROWS.find((row) => row.operationId === "Registries_Get");
    const create = ROWS.find((row) => row.operationId === "Registries_Create");
    if (!get || !create) {
      throw new Error("rows missing");
    }
    expect(schemaFor(get).safeParse({ resourceGroupName: "rg", registryName: "myRegistry" }).success).toBe(true);
    expect(schemaFor(get).safeParse({ resourceGroupName: "rg", registryName: "a" }).success).toBe(false);
    expect(
      schemaFor(create).safeParse({ resourceGroupName: "rg", registryName: "myRegistry", location: "westus" }).success
    ).toBe(false);
  });

  test("registries_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [registry] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "registries_list");
    if (!tool) {
      throw new Error("registries_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("myRegistry");
  });

  test("registries_create forwards the sku body", async () => {
    const { fetch, calls } = mockFetch(() => json(registry, 200));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("registries_create", {
      resourceGroupName: "rg",
      registryName: "myRegistry",
      location: "westus",
      sku: { name: "Basic" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Basic" } });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("registries_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("registries_get", { resourceGroupName: "rg", registryName: "myRegistry" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("webhook ping and callback tools are wired to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ping") ? json({ id: "ping-id" }) : json({ serviceUri: "http://myservice.com" })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const ping = await server.callTool("webhooks_ping", {
      resourceGroupName: "rg",
      registryName: "myRegistry",
      webhookName: "myWebhook",
    });
    expect(ping.isError).toBeUndefined();
    const callback = await server.callTool("webhooks_get_callback_config", {
      resourceGroupName: "rg",
      registryName: "myRegistry",
      webhookName: "myWebhook",
    });
    expect(callback.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/ping")).toBe(true);
  });

  test("delete and import tools execute against the registry path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const deleted = await server.callTool("registries_delete", {
      resourceGroupName: "rg",
      registryName: "myRegistry",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":true}");
    const imported = await server.callTool("registries_import_image", {
      resourceGroupName: "rg",
      registryName: "myRegistry",
      source: { sourceImage: "hello-world:latest" },
    });
    expect(imported.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST"]);
  });

  test("operations tool and unknown tool handling", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ops = await server.callTool("operations_list", {});
    expect(ops.isError).toBeUndefined();
    expect(ops.content[0]?.text).toBe("{\"value\":[]}");
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
