import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const SERVICE = { resourceGroupName: "rg-orchid", serviceName: "apim-orchid" };
const SUB = "00000000-0000-0000-0000-000000000000";
const SERVICE_PATH = `/subscriptions/${SUB}/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations calls the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.ApiManagement/service/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual({ value: [{ name: "Microsoft.ApiManagement/service/read" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.ApiManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get fills path templates and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "apim-orchid", location: "westus" }));
    const client = createClient({ fetch, subscriptionId: SUB, accessToken: "test-token" });
    const result = await client.get(SERVICE);
    expect(result).toEqual({ name: "apim-orchid", location: "westus" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SERVICE_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: SERVICE_PATH }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.createOrUpdate(SERVICE, { location: "westus", sku: { name: "Developer", capacity: 1 } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Developer", capacity: 1 },
    });
  });

  test("update and backup use PATCH and POST respectively", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.update(SERVICE, { tags: { env: "test" } });
    await client.backup(SERVICE, {
      storageAccount: "acct",
      accessKey: "key",
      containerName: "container",
      backupName: "backup",
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/backup`);
  });

  test("delete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.delete(SERVICE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("list and listByResourceGroup hit their distinct collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.list(undefined);
    await client.listByResourceGroup({ resourceGroupName: "rg-orchid" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ApiManagement/service`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service`
    );
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ redirectUri: "https://portal" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSsoToken(SERVICE)).resolves.toEqual({ redirectUri: "https://portal" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.applyNetworkConfigurationUpdates(SERVICE, undefined).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.checkNameAvailability(undefined, { name: "apim-orchid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAvailableServiceSkus(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => client.buildUrl("/providers/Microsoft.ApiManagement/operations")).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.list(undefined, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("service tool handler executes the SDK call with path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ redirectUri: "https://portal.test" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "api_management_service_get_sso_token");
    if (!tool) {
      throw new Error("get_sso_token tool missing");
    }
    const result = await tool.handler(SERVICE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"redirectUri\":\"https://portal.test\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/getssotoken`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("api_management_service_get", { resourceGroupName: "rg-orchid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_service_get", SERVICE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("body tools forward the JSON payload and unknown tools error out", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("api_management_service_check_name_availability", {
      body: { name: "apim-orchid" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "apim-orchid" });
    expect(server.listTools()).toHaveLength(13);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
