import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MultipleActivationKey,
  type MultipleActivationKeyList,
  type OperationList,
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
    calls.push({
      url: url.toString(),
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

const KEY_PATH =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.WindowsESU/multipleActivationKeys/server08-key-2019";

const MAK_KEY: MultipleActivationKey = {
  id: KEY_PATH,
  location: "East US",
  name: "server08-key-2019",
  properties: {
    agreementNumber: "1a2b45ag",
    expirationDate: "2020-11-21T21:12:26+00:00",
    installedServerNumber: 100,
    isEligible: true,
    multipleActivationKey: "aaaaa-bbbbb-ccccc-ddddd-eeeee",
    osType: "WindowsServer2008",
    provisioningState: "Succeeded",
    supportType: "SupplementalServicing",
  },
  type: "Microsoft.WindowsESU/multipleActivationKeys",
};

const KEY_LIST: MultipleActivationKeyList = { value: [MAK_KEY] };

const OPERATIONS: OperationList = {
  value: [
    {
      display: {
        description: "List MAK keys.",
        operation: "List MAK keys",
        provider: "Microsoft Windows Extended Security Updates",
        resource: "multipleActivationKey",
      },
      name: "Microsoft.WindowsESU/multipleActivationKeys/Read",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.WindowsESU/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.WindowsESU/multipleActivationKeys",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.WindowsESU/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-09-16-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("multipleActivationKeysList targets the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY_LIST));
    const client = createClient({ fetch });
    const result = await client.multipleActivationKeysList({ subscriptionId: "sub id" });
    expect(result).toEqual(KEY_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.WindowsESU/multipleActivationKeys");
    expect(url.searchParams.get("api-version")).toBe("2019-09-16-preview");
  });

  test("multipleActivationKeysListByResourceGroup includes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY_LIST));
    const client = new OrchidClient({ fetch });
    await client.multipleActivationKeysListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg one",
      apiVersion: "2019-09-16",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.WindowsESU/multipleActivationKeys"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-09-16");
  });

  test("multipleActivationKeysGet uses GET and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(MAK_KEY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.multipleActivationKeysGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
    });
    expect(result).toEqual(MAK_KEY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(KEY_PATH);
  });

  test("multipleActivationKeysCreate issues PUT with the JSON body", async () => {
    const accepted: MultipleActivationKey = {
      ...MAK_KEY,
      properties: { ...MAK_KEY.properties, provisioningState: "Accepted" },
    };
    const { fetch, calls } = mockFetch(() => json(accepted, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.multipleActivationKeysCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
      body: {
        location: "East US",
        properties: { osType: "WindowsServer2008", isEligible: true, installedServerNumber: 100 },
      },
    });
    expect(result.properties?.provisioningState).toBe("Accepted");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US",
      properties: { osType: "WindowsServer2008", isEligible: true, installedServerNumber: 100 },
    });
  });

  test("multipleActivationKeysUpdate issues PATCH with tags", async () => {
    const tagged: MultipleActivationKey = { ...MAK_KEY, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.multipleActivationKeysUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("multipleActivationKeysDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.multipleActivationKeysDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(MAK_KEY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.multipleActivationKeysGet({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        multipleActivationKeyName: "server08-key-2019",
      })
    ).resolves.toEqual(MAK_KEY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and normalizes relative paths", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.WindowsESU/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("providers/Microsoft.WindowsESU/operations", {
      "api-version": "2019-09-16-preview",
      empty: "",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.WindowsESU/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-09-16-preview");
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(KEY_LIST)).fetch });
    await expect(client.multipleActivationKeysList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF sequences in header values", async () => {
    const client = new OrchidClient({
      accessToken: "bad\ntoken",
      maxRetries: 0,
      fetch: mockFetch(() => json(OPERATIONS)).fetch,
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
    expect(keys).toHaveLength(7);
    expect(keys).toContain("GET /providers/Microsoft.WindowsESU/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("multiple_activation_keys_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("multiple_activation_keys_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("multiple_activation_keys_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("multiple_activation_keys_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(KEY_LIST)).fetch }));
    const ok = await server.callTool("multiple_activation_keys_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(KEY_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("multiple_activation_keys_create rejects an invalid body and forwards a valid one", async () => {
    const { fetch, calls } = mockFetch(() => json(MAK_KEY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("multiple_activation_keys_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
      body: { location: "East US", properties: { installedServerNumber: 9999 } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("multiple_activation_keys_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
      body: { location: "East US", properties: { osType: "Windows7" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("multiple_activation_keys_update and delete handlers reach the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(MAK_KEY) : new Response(null, { status: 204 })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const update = tools.find((entry) => entry.name === "multiple_activation_keys_update");
    const remove = tools.find((entry) => entry.name === "multiple_activation_keys_delete");
    if (!update || !remove) {
      throw new Error("update/delete tools missing");
    }
    const updated = await update.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
      body: { tags: { tag1: "value1" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(updated.content[0]?.text).toBe(JSON.stringify(MAK_KEY));
    const deleted = await remove.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      multipleActivationKeyName: "server08-key-2019",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });
});
