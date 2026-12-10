import { describe, expect, test } from "bun:test";
import {
  ActivityLogsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type EventData,
  type EventDataCollection,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toEvents } from "../src/mcp";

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

const SUBSCRIPTION = "089bd33f-d4ec-47fe-8ba5-0753aa5c5b33";
const FILTER = "eventTimestamp ge '2015-01-21T20:00:00Z' and eventTimestamp le '2015-01-23T20:00:00Z'";
const SELECT = "eventName,id,resourceGroupName,level";
const VALUES_TEMPLATE = "/subscriptions/{subscriptionId}/providers/microsoft.insights/eventtypes/management/values";
const VALUES_PATH = `/subscriptions/${SUBSCRIPTION}/providers/microsoft.insights/eventtypes/management/values`;

const EVENT: EventData = {
  eventName: { value: "EndRequest", localizedValue: "End request" },
  eventTimestamp: "2015-01-21T22:14:26.9792776Z",
  level: "Informational",
  resourceGroupName: "MSSupportGroup",
  status: { value: "Succeeded", localizedValue: "Succeeded" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${VALUES_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ActivityLogs_List");
  });
});

describe("ActivityLogsClient", () => {
  test("listActivityLogs targets the management host with filter, select and api-version", async () => {
    const payload: EventDataCollection = { value: [EVENT], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ActivityLogsClient({ fetch, token: "secret-token" });
    const result = await client.listActivityLogs(SUBSCRIPTION, { filter: FILTER, select: SELECT });
    expect(result).toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(VALUES_PATH);
    expect(url.searchParams.get("$filter")).toBe(FILTER);
    expect(url.searchParams.get("$select")).toBe(SELECT);
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("omits $select when it is not supplied and preserves the subscription path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listActivityLogs(SUBSCRIPTION, { filter: FILTER });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(VALUES_PATH);
    expect(url.searchParams.has("$select")).toBe(false);
    expect(url.searchParams.get("$filter")).toBe(FILTER);
  });

  test("autoPaginate follows nextLink pages and flattens the events", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({
            value: [{ ...EVENT, eventDataId: "e1" }],
            nextLink: "https://management.azure.com/subscriptions/skip?$skiptoken=abc",
          })
        : json({ value: [{ ...EVENT, eventDataId: "e2" }] })
    );
    const client = new ActivityLogsClient({ fetch });
    const result = await client.listActivityLogs(SUBSCRIPTION, { filter: FILTER, autoPaginate: true });
    expect(result.value.map((event) => event.eventDataId)).toEqual(["e1", "e2"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("abc");
  });

  test("rejects a cross-origin nextLink to block SSRF", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://attacker.example/steal" })
    );
    const client = new ActivityLogsClient({ fetch });
    const error = await client
      .listActivityLogs(SUBSCRIPTION, { filter: FILTER, autoPaginate: true })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("URL origin mismatch (SSRF blocked)");
    }
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [EVENT] })
    );
    const client = new ActivityLogsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    const ok = await client.listActivityLogs(SUBSCRIPTION, { filter: FILTER });
    expect(ok.value).toHaveLength(1);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new ActivityLogsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listActivityLogs(SUBSCRIPTION, { filter: FILTER }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new ActivityLogsClient({ fetch: mockFetch(() => json({ value: [] })).fetch });
    await expect(traversal.listActivityLogs("..", { filter: FILTER })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ActivityLogsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listActivityLogs(SUBSCRIPTION, { filter: FILTER })).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new ActivityLogsClient({ baseUrl: "ftp://example.test" }).buildUrl("/values")).toThrow(
      "Unsupported protocol"
    );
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
      expect(tool.operationId).toBe("ActivityLogs_List");
    }
  });

  test("activity_logs_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [EVENT] }));
    const tools = createMcpTools(new ActivityLogsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "activity_logs_list");
    if (!tool) {
      throw new Error("activity_logs_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, filter: FILTER });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [EVENT] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe(FILTER);
  });

  test("validates required input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new ActivityLogsClient({ fetch }));
    const invalid = await server.callTool("activity_logs_list", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("activity_logs_list", {
      subscriptionId: SUBSCRIPTION,
      filter: FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });

  test("toEvents returns the collection entries", () => {
    expect(toEvents({ value: [EVENT] })).toHaveLength(1);
    expect(toEvents({ value: [] })).toEqual([]);
  });
});
