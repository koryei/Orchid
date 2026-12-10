import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const base = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  automationAccountName: "myAutomationAccount33",
};

const ACCOUNT_PREFIX =
  "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33";

const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${ACCOUNT_TEMPLATE}/agentRegistrationInformation`,
      `POST ${ACCOUNT_TEMPLATE}/agentRegistrationInformation/regenerateKey`,
      `GET ${ACCOUNT_TEMPLATE}/nodes`,
      `DELETE ${ACCOUNT_TEMPLATE}/nodes/{nodeId}`,
      `GET ${ACCOUNT_TEMPLATE}/nodes/{nodeId}`,
      `PATCH ${ACCOUNT_TEMPLATE}/nodes/{nodeId}`,
      `GET ${ACCOUNT_TEMPLATE}/nodes/{nodeId}/reports`,
      `GET ${ACCOUNT_TEMPLATE}/nodes/{nodeId}/reports/{reportId}`,
      `GET ${ACCOUNT_TEMPLATE}/nodes/{nodeId}/reports/{reportId}/content`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("agentRegistrationInformationGet builds the ARM URL with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "reg-1", endpoint: "https://example.test/accounts/1" }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const reg = await client.agentRegistrationInformationGet(base);
    expect(reg.id).toBe("reg-1");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${ACCOUNT_PREFIX}/agentRegistrationInformation`);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("agentRegistrationInformationRegenerateKey posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: { primary: "new", secondary: "old" } }));
    const client = createClient({ fetch });
    const result = await client.agentRegistrationInformationRegenerateKey({
      ...base,
      body: { keyName: "primary" },
    });
    expect(result.keys?.primary).toBe("new");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(`${ACCOUNT_PREFIX}/agentRegistrationInformation/regenerateKey`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ keyName: "primary" });
    expect(call.headers.get("Content-Type")).toBe("application/json");
  });

  test("dscNodeListByAutomationAccount forwards the $filter query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ nodeId: "nodeId", status: "Pending" }] }));
    const client = new OrchidClient({ fetch, apiVersion: "2015-10-31" });
    const nodes = await client.dscNodeListByAutomationAccount({ ...base, filter: "status eq 'Pending'" });
    expect(nodes.value?.[0]?.nodeId).toBe("nodeId");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`${ACCOUNT_PREFIX}/nodes`);
    expect(url.searchParams.get("$filter")).toBe("status eq 'Pending'");
  });

  test("dscNodeGet, dscNodeDelete and dscNodeUpdate use the node-scoped methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return json({ nodeId: "node-1" });
      if (init?.method === "PATCH") return json({ nodeId: "node-1", status: "Compliant" });
      return json({ nodeId: "node-1", ip: "10.0.0.1" });
    });
    const client = new OrchidClient({ fetch });
    const got = await client.dscNodeGet({ ...base, nodeId: "node-1" });
    const updated = await client.dscNodeUpdate({
      ...base,
      nodeId: "node-1",
      body: { nodeConfiguration: { name: "SetupServer.localhost" } },
    });
    const deleted = await client.dscNodeDelete({ ...base, nodeId: "node-1" });
    expect(got.ip).toBe("10.0.0.1");
    expect(updated.status).toBe("Compliant");
    expect(deleted.nodeId).toBe("node-1");
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PREFIX}/nodes/node-1`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ nodeConfiguration: { name: "SetupServer.localhost" } });
  });

  test("nodeReportsGet and nodeReportsGetContent target the report sub-resources", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/content") ? json({ status: "Compliant" }) : json({ reportId: "report-1", status: "Compliant" })
    );
    const client = new OrchidClient({ fetch });
    const report = await client.nodeReportsGet({ ...base, nodeId: "node-1", reportId: "report-1" });
    const content = await client.nodeReportsGetContent({ ...base, nodeId: "node-1", reportId: "report-1" });
    expect(report.reportId).toBe("report-1");
    expect(content.status).toBe("Compliant");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `${ACCOUNT_PREFIX}/nodes/node-1/reports/report-1`,
      `${ACCOUNT_PREFIX}/nodes/node-1/reports/report-1/content`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.nodeReportsListByNode({ ...base, nodeId: "node-1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error: unknown = await client.dscNodeGet({ ...base, nodeId: "node-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized", message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.dscNodeListByAutomationAccount(base)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("/nodes/{nodeId}", { nodeId: "../escape" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/nodes/{nodeId}", {})).toThrow("Missing required path parameter");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/nodes")).toThrow("Unsupported protocol");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.dscNodeGet({ ...base, nodeId: "node-1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.dscNodeGet({ ...base, nodeId: "node-1" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("dsc_node_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ nodeId: "node-1", status: "Pending" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dsc_node_get");
    if (!tool) throw new Error("dsc_node_get tool missing");
    const result = await tool.handler({ ...base, nodeId: "node-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ nodeId: "node-1", status: "Pending" }));
  });

  test("regenerate key handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("agent_registration_information_regenerate_key", { ...base, body: { keyName: "nope" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("agent_registration_information_regenerate_key", {
      ...base,
      body: { keyName: "secondary" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
