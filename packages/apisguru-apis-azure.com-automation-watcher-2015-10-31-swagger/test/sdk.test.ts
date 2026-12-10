import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Watcher,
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

const scope = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  automationAccountName: "MyTestAutomationAccount",
};
const watcherName = "MyTestWatcher";
const collectionTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/watchers";
const itemTemplate = `${collectionTemplate}/{watcherName}`;
const base =
  "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/MyTestAutomationAccount/watchers";

const sampleWatcher: Watcher = {
  id: `${base}/${watcherName}`,
  name: watcherName,
  properties: {
    description: "This is a test watcher.",
    executionFrequencyInSeconds: 60,
    scriptName: "MyTestWatcher",
    scriptRunOn: "MyTestHybridWorkerGroup",
    status: "Running",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${collectionTemplate}`,
      `DELETE ${itemTemplate}`,
      `GET ${itemTemplate}`,
      `PATCH ${itemTemplate}`,
      `PUT ${itemTemplate}`,
      `POST ${itemTemplate}/start`,
      `POST ${itemTemplate}/stop`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listWatchers hits the collection path with api-version and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleWatcher], nextLink: "next" }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.listWatchers({ ...scope, filter: "name eq 'x'" });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(base);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("getWatcher encodes the watcher name and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWatcher));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getWatcher({ ...scope, watcherName, apiVersion: "2020-01-01" });
    expect(result.properties?.scriptName).toBe("MyTestWatcher");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${base}/${watcherName}`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("createOrUpdateWatcher PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWatcher, 201));
    const client = new OrchidClient({ fetch });
    const body: Watcher = { location: "westus", properties: { executionFrequencyInSeconds: 60 } };
    const created = await client.createOrUpdateWatcher({ ...scope, watcherName, body });
    expect(created.id).toBe(sampleWatcher.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateWatcher PATCHes the update parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWatcher));
    const client = new OrchidClient({ fetch });
    await client.updateWatcher({ ...scope, watcherName, body: { properties: { executionFrequencyInSeconds: 600 } } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { executionFrequencyInSeconds: 600 } });
  });

  test("deleteWatcher resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteWatcher({ ...scope, watcherName });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/${watcherName}`);
  });

  test("startWatcher and stopWatcher POST to the action sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.startWatcher({ ...scope, watcherName });
    await client.stopWatcher({ ...scope, watcherName });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      `POST ${base}/${watcherName}/start`,
      `POST ${base}/${watcherName}/stop`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(sampleWatcher)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getWatcher({ ...scope, watcherName })).resolves.toEqual(sampleWatcher);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWatcher({ ...scope, watcherName }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listWatchers(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getWatcher({ ...scope, watcherName })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getWatcher({ ...scope, watcherName }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/watchers")).toThrow("Unsupported protocol");
    const strict = new OrchidClient();
    expect(() => strict.getWatcher({ ...scope, watcherName: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listWatchers(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${collectionTemplate}`,
      `GET ${itemTemplate}`,
      `PUT ${itemTemplate}`,
      `PATCH ${itemTemplate}`,
      `DELETE ${itemTemplate}`,
      `POST ${itemTemplate}/start`,
      `POST ${itemTemplate}/stop`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("watcher_list_by_automation_account handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleWatcher] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "watcher_list_by_automation_account");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { value: Watcher[] };
    expect(parsed.value[0]?.id).toBe(sampleWatcher.id);
  });

  test("watcher_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWatcher, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("watcher_create_or_update", { ...scope, watcherName });
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("watcher_create_or_update", {
      ...scope,
      watcherName,
      body: { properties: { executionFrequencyInSeconds: 60 } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");

    const failing = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ code: "Bad" }, 400)).fetch }));
    const failure = await failing.callTool("watcher_get", { ...scope, watcherName });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("watcher_update, watcher_delete, watcher_start, watcher_stop handlers, and unknown tools", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch((url) => (url.pathname.endsWith("/start") || url.pathname.endsWith("/stop") ? new Response(null, { status: 200 }) : url.pathname.endsWith("/watchers") ? new Response(null, { status: 200 }) : json(sampleWatcher))).fetch })
    );
    const updated = await server.callTool("watcher_update", {
      ...scope,
      watcherName,
      body: { properties: { executionFrequencyInSeconds: 600 } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("watcher_delete", { ...scope, watcherName });
    expect(deleted.content[0]?.text).toBe("deleted");
    const started = await server.callTool("watcher_start", { ...scope, watcherName });
    expect(started.content[0]?.text).toBe("started");
    const stopped = await server.callTool("watcher_stop", { ...scope, watcherName });
    expect(stopped.content[0]?.text).toBe("stopped");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
