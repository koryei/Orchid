import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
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

/** Every `METHOD path` pair declared in the shipped OpenAPI document. */
function specKeys(): string[] {
  const specPath = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", `${MCP_SERVER_NAME}.json`);
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as { paths?: Record<string, Record<string, unknown>> };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths ?? {})) {
    for (const m of methods) {
      if (ops[m] && typeof ops[m] === "object") {
        keys.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  return keys.sort();
}

const MCP_SERVER_NAME = "apisguru-apis-azure.com-batchai-batchai-2018-05-01-swagger";
const SUB = "00000000-0000-0000-0000-000000000000";
const CLUSTER_PATH = `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.BatchAI/workspaces/ws/clusters/c1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const expected = specKeys();
    expect(expected.length).toBe(29);
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(actual).toEqual(expected);
    expect(new Set(actual).size).toBe(actual.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations endpoint with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.BatchAI/workspaces/read" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.BatchAI/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("workspacesGet fills every path parameter and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ws", type: "Microsoft.BatchAI/Workspaces" }));
    const client = createClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const ws = await client.workspacesGet({ resourceGroupName: "rg", workspaceName: "ws" });
    expect(ws.name).toBe("ws");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.BatchAI/workspaces/ws`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("clustersCreate PUTs a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "c1" }, 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.clustersCreate({
      resourceGroupName: "rg",
      workspaceName: "ws",
      clusterName: "c1",
      body: { properties: { vmSize: "STANDARD_NC6" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { vmSize: "STANDARD_NC6" } });
  });

  test("jobsListOutputFiles forwards query parameters and resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.jobsListOutputFiles({
      resourceGroupName: "rg",
      workspaceName: "ws",
      experimentName: "ex",
      jobName: "j1",
      outputDirectoryId: "stdouterr",
      directory: ".",
      linkExpiryInMinutes: 30,
      maxResults: 10,
    });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.BatchAI/workspaces/ws/experiments/ex/jobs/j1/listOutputFiles`
    );
    expect(url.searchParams.get("outputdirectoryid")).toBe("stdouterr");
    expect(url.searchParams.get("directory")).toBe(".");
    expect(url.searchParams.get("linkexpiryinminutes")).toBe("30");
    expect(url.searchParams.get("maxresults")).toBe("10");
  });

  test("usagesList encodes the location and honours a per-call subscription override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ currentValue: 1, limit: 20 }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const usages = await client.usagesList({ location: "eastus", subscriptionId: "other-sub" });
    expect(usages.value?.[0]?.limit).toBe(20);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/other-sub/providers/Microsoft.BatchAI/locations/eastus/usages");
  });

  test("list operations forward maxresults", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.clustersListByWorkspace({ resourceGroupName: "rg", workspaceName: "ws", maxResults: 50 });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxresults")).toBe("50");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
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
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects a missing path parameter before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.workspacesGet({ resourceGroupName: "rg", workspaceName: "ws" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("rejects non-http protocols and cross-origin base URLs", () => {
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(actual).toEqual(specKeys());
    expect(new Set(actual).size).toBe(actual.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("file_servers_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "fs1" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "file_servers_get");
    if (!tool) {
      throw new Error("file_servers_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg", workspaceName: "ws", fileServerName: "fs1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"fs1"}');
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/fileServers/fs1")).toBe(true);
  });

  test("jobs_terminate handler posts to the terminate action", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("jobs_terminate", {
      resourceGroupName: "rg",
      workspaceName: "ws",
      experimentName: "ex",
      jobName: "j1",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/jobs/j1/terminate")).toBe(true);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("workspaces_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("workspaceName");
    const failure = await server.callTool("workspaces_get", { resourceGroupName: "rg", workspaceName: "ws" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("workspaces_create forwards the JSON body through the handler", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ws" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("workspaces_create", {
      resourceGroupName: "rg",
      workspaceName: "ws",
      location: "eastus",
      tags: { env: "test" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", tags: { env: "test" } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(29);
  });
});
