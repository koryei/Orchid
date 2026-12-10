import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUBSCRIPTION = "0de7f055-dbea-498d-8e9e-da287eedca90";
const GROUP = "VS-Example-Group";

function client(fetch: FetchLike, extra: { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient({ fetch, subscriptionId: extra.subscriptionId ?? SUBSCRIPTION, maxRetries: 0 });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(15);
    expect(keys).toContain("GET /providers/microsoft.visualstudio/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList expands the URL and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.VisualStudio/Account/Read" }] }));
    const result = await client(fetch).operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.VisualStudio/Account/Read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/microsoft.visualstudio/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsCheckNameAvailability posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, message: "ok" }));
    const result = await client(fetch).accountsCheckNameAvailability({
      resourceName: "ExampleAccount",
      resourceType: "account",
    });
    expect(result.nameAvailable).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/microsoft.visualstudio/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      resourceName: "ExampleAccount",
      resourceType: "account",
    });
  });

  test("projectListByAccountResource keeps the camelCase resourceGroups segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await client(fetch).projectListByAccountResource(GROUP, "ExampleAccount");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/microsoft.visualstudio/account/ExampleAccount/project`
    );
  });

  test("projectsCreate sends validating query and the project body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ExampleProject" }));
    await client(fetch).projectsCreate(GROUP, "ExampleAccount", "ExampleProject", { location: "Central US" }, {
      query: { validating: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname.endsWith("/project/ExampleProject")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "Central US" });
  });

  test("projectsGet and projectsUpdate hit the same path with distinct verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ExampleProject" }));
    const sdk = client(fetch);
    await sdk.projectsGet(GROUP, "ExampleAccount", "ExampleProject");
    await sdk.projectsUpdate(GROUP, "ExampleAccount", "ExampleProject", { tags: { NewTag: "NewTagValue" } });
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(new URL(calls[1]?.url ?? "").pathname);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { NewTag: "NewTagValue" } });
  });

  test("extension create/get/delete use the resourcegroups segment", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response("", { status: 200 }) : json({ name: "ms.example" })
    );
    const sdk = client(fetch);
    await sdk.extensionsCreate(GROUP, "ExampleAccount", "ms.example", { location: "Central US" });
    await sdk.extensionsGet(GROUP, "ExampleAccount", "ms.example");
    await sdk.extensionsDelete(GROUP, "ExampleAccount", "ms.example");
    expect(calls.map((c) => c.method)).toEqual(["PUT", "GET", "DELETE"]);
    const expected = `/subscriptions/${SUBSCRIPTION}/resourcegroups/${GROUP}/providers/microsoft.visualstudio/account/ExampleAccount/extension/ms.example`;
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(expected);
    }
  });

  test("accountsCreateOrUpdate sends a bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Example" }));
    const sdk = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, accessToken: "secret-token", maxRetries: 0 });
    await sdk.accountsCreateOrUpdate(GROUP, "Example", { accountName: "Example" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("accountsDelete resolves without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    await expect(client(fetch).accountsDelete(GROUP, "Example")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const sdk = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 2 });
    await expect(sdk.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const sdk = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 1 });
    const error = await sdk.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const sdk = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(sdk.accountsGet(GROUP, "Example")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch).operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const sdk = new OrchidClient({ maxRetries: 0 });
    expect(() => sdk.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Missing path parameter");
    expect(() => sdk.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "abc" })).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const sdk = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(sdk.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.VisualStudio/Account/Write" }] }));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.VisualStudio/Account/Write"}]}');
  });

  test("accounts_get handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(client(fetch));
    const failure = await server.callTool("accounts_get", { resourceGroupName: GROUP, resourceName: "Example" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("accounts_get handler validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Example" }));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("accounts_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("extensions_create handler forwards the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ms.example" }));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("extensions_create", {
      resourceGroupName: GROUP,
      accountResourceName: "ExampleAccount",
      extensionResourceName: "ms.example",
      body: { location: "Central US" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "Central US" });
  });

  test("unknown tools return an error result while the catalogue stays complete", async () => {
    const server = createMcpServer(client(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
    expect(createClient().baseUrl).toBe("https://management.azure.com");
  });
});
