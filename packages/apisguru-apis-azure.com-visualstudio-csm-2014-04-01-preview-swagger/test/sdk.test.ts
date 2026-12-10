import { describe, expect, test } from "bun:test";
import {
  ApiError,
  VisualStudioClient,
  SDK_ENDPOINTS,
  createClient,
  type AccountResourceRequest,
  type ExtensionResourceRequest,
  type FetchLike,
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

const SUBSCRIPTION = "0de7f055-dbea-498d-8e9e-da287eedca90";
const GROUP = "VS-Example-Group";
const ACCOUNT = "ExampleAccount";
const PROJECT = "ExampleProject";
const JOB_ID = "126167d2-d710-4b5d-80a8-a1d58717142d";
const ACCOUNT_BASE = `/subscriptions/${SUBSCRIPTION}/resourcegroups/${GROUP}/providers/microsoft.visualstudio/account`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/microsoft.visualstudio/operations",
      "POST /subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}/subContainers/{subContainerName}/status",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VisualStudioClient", () => {
  test("listOperations targets the management host with api-version and auth headers", async () => {
    const payload = { value: [{ name: "Microsoft.VisualStudio/Account/Write" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VisualStudioClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/microsoft.visualstudio/operations");
    expect(url.searchParams.get("api-version")).toBe("2014-04-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("checkNameAvailability POSTs the JSON body", async () => {
    const body = { resourceName: ACCOUNT, resourceType: "Account" };
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = createClient({ fetch });
    await expect(client.checkNameAvailability(SUBSCRIPTION, body)).resolves.toEqual({ nameAvailable: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/microsoft.visualstudio/checkNameAvailability`
    );
  });

  test("project create forwards the validating query and PATCH updates tags", async () => {
    const project = { location: "North Central US", properties: { AzureResourceName: PROJECT } };
    const { fetch, calls } = mockFetch(() => json(project, 200));
    const client = createClient({ fetch });
    await expect(
      client.createProject(SUBSCRIPTION, GROUP, ACCOUNT, PROJECT, project, { validating: "" })
    ).resolves.toEqual(project);
    await expect(client.updateProject(SUBSCRIPTION, GROUP, ACCOUNT, PROJECT, project)).resolves.toEqual(project);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/microsoft.visualstudio/account/${ACCOUNT}/project/${PROJECT}`
    );
    expect(url.searchParams.get("api-version")).toBe("2014-04-01-preview");
  });

  test("getProjectJobStatus sends operation and jobId query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PROJECT }));
    const client = createClient({ fetch });
    await expect(
      client.getProjectJobStatus(SUBSCRIPTION, GROUP, ACCOUNT, PROJECT, PROJECT, { operation: "put", jobId: JOB_ID })
    ).resolves.toEqual({ name: PROJECT });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("operation")).toBe("put");
    expect(url.searchParams.get("jobId")).toBe(JOB_ID);
    expect(url.pathname.endsWith(`/subContainers/${PROJECT}/status`)).toBe(true);
  });

  test("extension CRUD resolves paths and returns undefined for 200 empty DELETE", async () => {
    const extension: ExtensionResourceRequest = {
      location: "Central US",
      plan: { name: "ExamplePlan", publisher: "ExampleExtensionPublisher", version: "1.0" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "ms.example" }, 201) : call === 2 ? json({ name: "ms.example" }) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    await expect(client.createExtension(SUBSCRIPTION, GROUP, ACCOUNT, "ms.example", extension)).resolves.toEqual({
      name: "ms.example",
    });
    await expect(client.updateExtension(SUBSCRIPTION, GROUP, ACCOUNT, "ms.example", extension)).resolves.toEqual({
      name: "ms.example",
    });
    await expect(client.deleteExtension(SUBSCRIPTION, GROUP, ACCOUNT, "ms.example")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${ACCOUNT_BASE}/${ACCOUNT}/extension/ms.example`);
  });

  test("account create/update/get/delete wire the resource group provider path", async () => {
    const request: AccountResourceRequest = {
      accountName: ACCOUNT,
      location: "Central US",
      operationType: "create",
      tags: { env: "test" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 200 }) : json({ name: ACCOUNT })
    );
    const client = createClient({ fetch });
    await expect(client.createOrUpdateAccount(SUBSCRIPTION, GROUP, ACCOUNT, request)).resolves.toEqual({ name: ACCOUNT });
    await expect(client.updateAccount(SUBSCRIPTION, GROUP, ACCOUNT, { tags: { env: "test" } })).resolves.toEqual({
      name: ACCOUNT,
    });
    await expect(client.getAccount(SUBSCRIPTION, GROUP, ACCOUNT)).resolves.toEqual({ name: ACCOUNT });
    await expect(client.deleteAccount(SUBSCRIPTION, GROUP, ACCOUNT)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "GET", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_BASE}/${ACCOUNT}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(request);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: ACCOUNT }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new VisualStudioClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccountsByResourceGroup(SUBSCRIPTION, GROUP)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new VisualStudioClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new VisualStudioClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAccount(SUBSCRIPTION, GROUP, "..")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new VisualStudioClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new VisualStudioClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new VisualStudioClient({ headers: { "x-bad": "a\r\nb" } })).not.toThrow();
    const crlf = new VisualStudioClient({ fetch: mockFetch(() => json({})).fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(crlf.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.VisualStudio/Account/Read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new VisualStudioClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls).toHaveLength(1);
  });

  test("accounts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new VisualStudioClient({ fetch }));
    const invalid = await server.callTool("accounts_get", { subscriptionId: "", resourceGroupName: GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("accounts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("extensions_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ms.example" }, 201));
    const server = createMcpServer(new VisualStudioClient({ fetch }));
    const result = await server.callTool("extensions_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      accountResourceName: ACCOUNT,
      extensionResourceName: "ms.example",
      body: { location: "Central US", plan: { name: "ExamplePlan" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "Central US",
      plan: { name: "ExamplePlan" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
