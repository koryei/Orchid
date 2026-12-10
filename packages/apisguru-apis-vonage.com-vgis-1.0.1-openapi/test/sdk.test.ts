import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Account,
  type FetchLike,
  type User,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const BASE = "https://api.vonage.com/t/vbc.prod/vis/v1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("GET /self/calls/{id}");
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("DELETE /self/calls/{id}/hold");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(20);
  });
});

describe("OrchidClient", () => {
  test("getUser requests /self and decodes the JSON body", async () => {
    const user: User = { id: 522078, firstName: "Robert", status: "ACTIVE" };
    const { fetch, calls } = mockFetch(() => json(user));
    const client = new OrchidClient({ fetch });
    const result = await client.getUser();
    expect(result).toEqual(user);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/self`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAccount hits /self/account", async () => {
    const account: Account = { id: 257073, name: "Vonage", status: "ACTIVE" };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = createClient({ fetch });
    expect(await client.getAccount()).toEqual(account);
    expect(calls[0]?.url).toBe(`${BASE}/self/account`);
  });

  test("listCalls serializes every query filter", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, type: "CALL" }]));
    const client = new OrchidClient({ fetch });
    const activeCalls = await client.listCalls({
      fromDate: 1000,
      toDate: 2000,
      direction: "INBOUND,OUTBOUND",
      states: "ACTIVE",
      offset: 2,
      size: 10,
      order: "DESC",
      sort: "startTime",
    });
    expect(activeCalls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/t/vbc.prod/vis/v1/self/calls");
    expect(url.searchParams.get("fromDate")).toBe("1000");
    expect(url.searchParams.get("toDate")).toBe("2000");
    expect(url.searchParams.get("direction")).toBe("INBOUND,OUTBOUND");
    expect(url.searchParams.get("states")).toBe("ACTIVE");
    expect(url.searchParams.get("offset")).toBe("2");
    expect(url.searchParams.get("size")).toBe("10");
    expect(url.searchParams.get("order")).toBe("DESC");
    expect(url.searchParams.get("sort")).toBe("startTime");
  });

  test("createCall posts a JSON body with Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 7 }], 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createCall({ phoneNumber: "+14155550100" });
    expect(created).toEqual([{ id: 7 }]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ phoneNumber: "+14155550100" });
  });

  test("getCallsCount returns the count envelope", async () => {
    const { fetch } = mockFetch(() => json({ count: 42 }));
    const client = new OrchidClient({ fetch });
    expect(await client.getCallsCount({ states: "ACTIVE" })).toEqual({ count: 42 });
  });

  test("path parameters are URL encoded into the path", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1 }]));
    const client = new OrchidClient({ fetch });
    await client.getCall("abc 123");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/t/vbc.prod/vis/v1/self/calls/abc%20123");
  });

  test("path parameters reject traversal attempts", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.viewWebhook("../admin")).rejects.toThrow("Invalid path parameter");
    expect(calls).toHaveLength(0);
  });

  test("call lifecycle helpers use the documented verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 5 }));
    const client = new OrchidClient({ fetch });
    await client.callAnswer("5");
    await client.callHold("5");
    await client.callUnhold("5");
    await client.callVmTransfer("5");
    await client.callTransfer("5", { phoneNumber: "+14155550101" });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "PUT /t/vbc.prod/vis/v1/self/calls/5/answer",
      "PUT /t/vbc.prod/vis/v1/self/calls/5/hold",
      "DELETE /t/vbc.prod/vis/v1/self/calls/5/hold",
      "PUT /t/vbc.prod/vis/v1/self/calls/5/vmtransfer",
      "POST /t/vbc.prod/vis/v1/self/calls/5/transfer",
    ]);
  });

  test("listEvents and getEventsCount forward filters", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json([{ id: 3 }]) : json({ count: 9 })
    );
    const client = new OrchidClient({ fetch });
    expect(await client.listEvents({ types: "CALL", direction: "INBOUND", size: 5 })).toEqual([{ id: 3 }]);
    expect(await client.getEventsCount({ states: "MISSED" })).toEqual({ count: 9 });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/t/vbc.prod/vis/v1/self/events");
    expect(first.searchParams.get("types")).toBe("CALL");
    expect(first.searchParams.get("direction")).toBe("INBOUND");
    expect(first.searchParams.get("size")).toBe("5");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("states")).toBe("MISSED");
  });

  test("getEvent hits /self/events/{id}", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 11 }]));
    const client = new OrchidClient({ fetch });
    expect(await client.getEvent("11")).toEqual([{ id: 11 }]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/t/vbc.prod/vis/v1/self/events/11");
  });

  test("webhook CRUD round trip", async () => {
    const webhook = { id: "184094", url: "https://example.com" };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 3) {
        return new Response(null, { status: 204 });
      }
      if (call === 5) {
        return json([webhook]);
      }
      return json(webhook);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.createWebhook({ url: "https://example.com", events: ["CALL"] })).toEqual(webhook);
    expect(await client.viewWebhook("184094")).toEqual(webhook);
    await expect(client.destroyWebhook("184094")).resolves.toBeUndefined();
    expect(await client.renewWebhook("184094")).toEqual(webhook);
    expect(await client.listWebhooks()).toEqual([webhook]);
    expect(calls.map((c) => c.method)).toEqual(["POST", "GET", "DELETE", "PUT", "GET"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorMessage: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUser()).resolves.toEqual({ id: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 502 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorMessage: "bad gateway" }, 502));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAccount().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ errorMessage: "bad gateway" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "401" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listWebhooks()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUser()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUser({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/self")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    expect(new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_user handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: 522078 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_user");
    if (!tool) {
      throw new Error("get_user tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":522078}");
  });

  test("create_call validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorMessage: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_call", { phoneNumber: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_call", { phoneNumber: "+14155550100" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("destroy_webhook reports a 204 as OK", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("destroy_webhook", { id: "184094" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
