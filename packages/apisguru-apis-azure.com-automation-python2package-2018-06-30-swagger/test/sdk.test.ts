import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Module,
  type ModuleListResult,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const MODULE: Module = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/account/python2Packages/flask",
  location: "East US 2",
  name: "flask",
  properties: {
    activityCount: 0,
    creationTime: "2018-07-09T18:07:44.6133333+00:00",
    isComposite: false,
    isGlobal: false,
    provisioningState: "Succeeded",
    sizeInBytes: 91364,
    version: "1.0.2",
  },
  tags: {},
  type: "Microsoft.Automation/AutomationAccounts/Python2Packages",
};

const MODULE_LIST: ModuleListResult = {
  value: [MODULE],
  nextLink: "https://management.azure.com/next?api-version=2018-06-30",
};

const ACCOUNT = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  automationAccountName: "myAutomationAccount33",
};

const PACKAGE = { ...ACCOUNT, packageName: "OmsCompositeResources" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByAutomationAccount hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listByAutomationAccount(ACCOUNT);
    expect(result).toEqual(MODULE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/python2Packages"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-30");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get interpolates and encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.get({ ...PACKAGE, subscriptionId: "sub id", resourceGroupName: "rg name" });
    expect(result).toEqual(MODULE);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20name/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/python2Packages/OmsCompositeResources"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      properties: {
        contentLink: {
          uri: "https://contoso.com/content.zip",
          contentHash: { algorithm: "SHA256", value: "abc" },
          version: "1.0.2",
        },
      },
      tags: { env: "test" },
    };
    const result = await client.createOrUpdate(PACKAGE, body);
    expect(result.name).toBe("flask");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("update issues PATCH with tags only", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE));
    const client = new OrchidClient({ fetch });
    await client.update(PACKAGE, { tags: { owner: "orchid" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { owner: "orchid" } });
  });

  test("delete issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete(PACKAGE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(MODULE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(PACKAGE)).resolves.toEqual(MODULE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByAutomationAccount(ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ResourceNotFound", message: "nope" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(PACKAGE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByAutomationAccount(ACCOUNT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/python2Packages")).toThrow("Unsupported protocol");
    expect(() =>
      client.get({ ...PACKAGE, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByAutomationAccount(ACCOUNT, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(MODULE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "python2_package_list_by_automation_account");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(ACCOUNT);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(MODULE_LIST));
  });

  test("get tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("python2_package_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("python2_package_get", PACKAGE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update tool sends the nested content link", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "python2_package_create_or_update");
    if (!tool) {
      throw new Error("create tool missing");
    }
    const result = await tool.handler({
      ...PACKAGE,
      properties: { contentLink: { uri: "https://contoso.com/pkg.zip" } },
      tags: { a: "b" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { contentLink: { uri: "https://contoso.com/pkg.zip" } },
      tags: { a: "b" },
    });
  });

  test("update tool patches tags and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("python2_package_update", { ...PACKAGE, tags: { k: "v" } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(MODULE));
    expect(calls[0]?.method).toBe("PATCH");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("delete tool deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "python2_package_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler(PACKAGE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
