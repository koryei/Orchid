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

const scope = { subscriptionId: "subid", resourceGroupName: "rg", accountName: "sampleacct" };

const sample: Record<string, string> = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  accountName: "sampleacct",
  applicationName: "app",
  versionName: "1.0",
  certificateName: "SHA1-a3d1c5",
  poolName: "pool1",
  locationName: "japaneast",
};

function methodName(operationId: string): string {
  return operationId.replace(/_(\w)/g, (_m, c: string) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase());
}

function expectedPath(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_m, name: string) => encodeURIComponent(sample[name] ?? ""));
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toContain("GET /providers/Microsoft.Batch/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/stopResize"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("the generated method names are unique and callable", () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    const names = SDK_ENDPOINTS.map((entry) => methodName(entry.operationId));
    expect(new Set(names).size).toBe(35);
    for (const name of names) {
      expect(typeof (client as unknown as Record<string, unknown>)[name]).toBe("function");
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Batch/batchAccounts/read" }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Batch/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("batchAccountGet encodes path segments and forwards the bearer token", async () => {
    const account = { name: "sampleacct", location: "japaneast" };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = createClient({ fetch, tokenProvider: () => "token-123" });
    const result = await client.batchAccountGet(scope);
    expect(result).toEqual(account);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("path parameters are percent-encoded so traversal cannot escape the template", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.poolGet({ ...scope, poolName: "../../secrets" });
    const url = new URL(calls[0]?.url ?? "");
    const segments = url.pathname.split("/");
    expect(segments.includes("..")).toBe(false);
    expect(segments.includes("secrets")).toBe(false);
    expect(url.pathname.endsWith("/pools/..%2F..%2Fsecrets")).toBe(true);
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.poolGet({ ...scope, poolName: "" })).rejects.toThrow("Missing path parameter: poolName");
    expect(calls).toHaveLength(0);
  });

  test("list operations forward maxresults, $select and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.certificateListByBatchAccount(scope, {
      maxresults: 10,
      select: "properties/format",
      filter: "properties/provisioningState eq 'Failed'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/certificates")).toBe(true);
    expect(url.searchParams.get("maxresults")).toBe("10");
    expect(url.searchParams.get("$select")).toBe("properties/format");
    expect(url.searchParams.get("$filter")).toBe("properties/provisioningState eq 'Failed'");
  });

  test("JSON bodies are serialized with a content type and If-Match header", async () => {
    const pool = { name: "testpool", properties: { vmSize: "STANDARD_D4" } };
    const { fetch, calls } = mockFetch(() => json(pool));
    const client = new OrchidClient({ fetch });
    const result = await client.poolUpdate({ ...scope, poolName: "testpool" }, pool, { ifMatch: "*" });
    expect(result).toEqual(pool);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(pool);
  });

  test("If-None-Match and api-version overrides are forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.batchAccountGet(scope, { ifNoneMatch: "etag-1", apiVersion: "2020-01-01" });
    expect(calls[0]?.headers.get("If-None-Match")).toBe("etag-1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("204 responses decode to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.batchAccountSynchronizeAutoStorageKeys(scope)).resolves.toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ accountQuota: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.locationGetQuotas({ subscriptionId: "subid", locationName: "japaneast" })
    ).resolves.toEqual({ accountQuota: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries network failures and then surfaces the error", async () => {
    let call = 0;
    const fetchImpl: FetchLike = async () => {
      call += 1;
      throw new Error("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).rejects.toThrow("socket hang up");
    expect(call).toBe(3);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.batchAccountGetKeys(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.batchAccountGet(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps a non-JSON error body as text", async () => {
    const { fetch } = mockFetch(() => new Response("gateway timeout", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("gateway timeout");
    }
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Batch/operations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList({ ifMatch: "a\r\nX-Injected: 1" })).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(35);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every path parameter of the document becomes a required schema field", () => {
    for (const tool of MCP_TOOLS) {
      const names = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      const shape = (tool.inputSchema as unknown as { shape: Record<string, unknown> }).shape;
      for (const name of names) {
        expect(Object.keys(shape)).toContain(name);
      }
      expect(tool.inputSchema.safeParse({}).success).toBe(names.length === 0);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("pool_create handler validates input and serializes the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testpool" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("pool_create", {
      ...scope,
      poolName: "testpool",
      body: { properties: { vmSize: "STANDARD_D4" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { vmSize: "STANDARD_D4" } });
  });

  test("application_list forwards the list query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_list", { ...scope, maxresults: 5, filter: "a eq 'b'" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("a eq 'b'");
  });

  test("handlers report invalid input and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("batch_account_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("batch_account_get", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });
});

describe("Full operation coverage", () => {
  test("every MCP handler issues its method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    expect(tools).toHaveLength(35);
    for (const tool of tools) {
      const input: Record<string, unknown> = {};
      for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
        input[match[1] ?? ""] = sample[match[1] ?? ""];
      }
      if ((tool.inputSchema as unknown as { shape: Record<string, unknown> }).shape.body) {
        input.body = { any: "payload" };
      }
      const before = calls.length;
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(calls.length).toBe(before + 1);
      const call = calls[calls.length - 1];
      expect(call?.method).toBe(tool.method);
      expect(new URL(call?.url ?? "").pathname).toBe(expectedPath(tool.path));
    }
  });

  test("every SDK method resolves to the same path as its manifest row", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const methods = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const entry of SDK_ENDPOINTS) {
      const name = methodName(entry.operationId);
      const method = methods[name];
      if (!method) {
        throw new Error(`missing SDK method ${name}`);
      }
      const params: Record<string, string> = {};
      for (const match of entry.path.matchAll(/\{([^}]+)\}/g)) {
        params[match[1] ?? ""] = sample[match[1] ?? ""] ?? "";
      }
      const args: unknown[] = entry.path.includes("{") ? [params] : [];
      const tool = MCP_TOOLS.find((candidate) => candidate.operationId === entry.operationId);
      const shape = (tool?.inputSchema as unknown as { shape: Record<string, unknown> } | undefined)?.shape ?? {};
      if (shape.maxresults) {
        args.push({});
      }
      if (shape.body) {
        args.push({});
      }
      await method.apply(client, args);
      const call = calls[calls.length - 1];
      expect(call?.method).toBe(entry.method);
      expect(new URL(call?.url ?? "").pathname).toBe(expectedPath(entry.path));
    }
    expect(calls).toHaveLength(35);
  });

  test("large list payloads are passed through untouched", async () => {
    const big = { value: Array.from({ length: 500 }, (_v, i) => ({ id: `pool-${i}` })) };
    const { fetch } = mockFetch(() => json(big));
    const client = new OrchidClient({ fetch });
    const result = await client.poolListByBatchAccount(scope);
    expect(result.value).toHaveLength(500);
  });

  test("every operation surfaces a server error as ApiError", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const tools = createMcpTools(client);
    for (const tool of tools) {
      const input: Record<string, unknown> = {};
      for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
        input[match[1] ?? ""] = sample[match[1] ?? ""];
      }
      if ((tool.inputSchema as unknown as { shape: Record<string, unknown> }).shape.body) {
        input.body = {};
      }
      const result = await tool.handler(input);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("400:")).toBe(true);
    }
  });
});
