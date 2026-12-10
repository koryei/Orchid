import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ErrorGroup,
  type FetchLike,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /v1beta1/{groupName}",
      "PUT /v1beta1/{name}",
      "DELETE /v1beta1/{projectName}/events",
      "GET /v1beta1/{projectName}/events",
      "POST /v1beta1/{projectName}/events:report",
      "GET /v1beta1/{projectName}/groupStats",
    ]);
    expect(new Set(keys).size).toBe(6);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("clouderrorreporting."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getGroup encodes the group name and hits the expected path", async () => {
    const group: ErrorGroup = { groupId: "g1", name: "projects/p/groups/g1", resolutionStatus: "OPEN" };
    const { fetch, calls } = mockFetch(() => json(group));
    const client = new OrchidClient({ fetch });
    const result = await client.getGroup("projects/my-project/groups/g1");
    expect(result).toEqual(group);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://clouderrorreporting.googleapis.com/v1beta1/projects/my-project/groups/g1"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateGroup sends a JSON PUT body and forwards global query params", async () => {
    const updated: ErrorGroup = { groupId: "g1", resolutionStatus: "RESOLVED" };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.updateGroup(
      "projects/p/groups/g1",
      { resolutionStatus: "RESOLVED" },
      { prettyPrint: true, alt: "json" }
    );
    expect(result).toEqual(updated);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ resolutionStatus: "RESOLVED" });
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/groups/g1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("deleteEvents issues a DELETE and decodes an empty object", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteEvents("projects/my-project");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://clouderrorreporting.googleapis.com/v1beta1/projects/my-project/events"
    );
  });

  test("listEvents maps filters onto the documented query names", async () => {
    const payload = { errorEvents: [{ message: "boom" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listEvents("projects/p", {
      groupId: "g1",
      pageSize: 5,
      pageToken: "tok",
      resourceType: "gce_instance",
      service: "api",
      version: "v1",
      period: "PERIOD_1_DAY",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/events");
    expect(url.searchParams.get("groupId")).toBe("g1");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("serviceFilter.resourceType")).toBe("gce_instance");
    expect(url.searchParams.get("serviceFilter.service")).toBe("api");
    expect(url.searchParams.get("serviceFilter.version")).toBe("v1");
    expect(url.searchParams.get("timeRange.period")).toBe("PERIOD_1_DAY");
  });

  test("reportEvent posts the payload to the custom :report verb", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.reportEvent("projects/p", {
      message: "Error: boom\n  at main",
      serviceContext: { service: "api", version: "v1" },
    });
    expect(result).toEqual({});
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://clouderrorreporting.googleapis.com/v1beta1/projects/p/events:report"
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      message: "Error: boom\n  at main",
      serviceContext: { service: "api", version: "v1" },
    });
  });

  test("listGroupStats repeats exploded array parameters", async () => {
    const payload = { errorGroupStats: [{ count: "3" }], timeRangeBegin: "2024-01-01T00:00:00Z" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listGroupStats("projects/5551234", {
      groupId: ["g1", "g2"],
      order: "COUNT_DESC",
      alignment: "ALIGNMENT_EQUAL_AT_END",
      pageSize: 10,
      timedCountDuration: "3600s",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/5551234/groupStats");
    expect(url.searchParams.getAll("groupId")).toEqual(["g1", "g2"]);
    expect(url.searchParams.get("order")).toBe("COUNT_DESC");
    expect(url.searchParams.get("alignment")).toBe("ALIGNMENT_EQUAL_AT_END");
    expect(url.searchParams.get("timedCountDuration")).toBe("3600s");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" })
        : json({ groupId: "g" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGroup("projects/p/groups/g")).resolves.toEqual({ groupId: "g" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.deleteEvents("projects/p").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listEvents("projects/p")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGroup("projects/p/groups/g")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listGroupStats("projects/p", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => safe.getGroup("projects/p/groups/..")).toThrow("Path traversal segment rejected");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1beta1/{groupName}",
      "PUT /v1beta1/{name}",
      "DELETE /v1beta1/{projectName}/events",
      "GET /v1beta1/{projectName}/events",
      "POST /v1beta1/{projectName}/events:report",
      "GET /v1beta1/{projectName}/groupStats",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("projects_groups_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ groupId: "g1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "projects_groups_get");
    if (!tool) {
      throw new Error("projects_groups_get tool missing");
    }
    const result = await tool.handler({ groupName: "projects/p/groups/g1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"groupId":"g1"}');
  });

  test("projects_group_stats_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("projects_group_stats_list", { projectName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("projects_group_stats_list", {
      projectName: "projects/p",
      pageSize: 5,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("projects_events_report forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_events_report", {
      projectName: "projects/p",
      body: { message: "boom" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ message: "boom" });
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
