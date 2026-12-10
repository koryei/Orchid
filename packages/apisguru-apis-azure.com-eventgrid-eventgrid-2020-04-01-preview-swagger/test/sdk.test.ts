import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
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

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique key", () => {
    expect(SDK_ENDPOINTS).toHaveLength(40);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain("GET /providers/Microsoft.EventGrid/operations");
    expect(keys).toContain(
      "POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.EventGrid/topics/write" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.EventGrid/topics/write");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.EventGrid/operations");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("topicsGet builds nested resource paths and sends auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "exampletopic2", location: "westcentralus" }));
    const client = new OrchidClient({ fetch, getAuthHeader: () => "Bearer test-token" });
    const topic = await client.topicsGet(SUB, RG, "exampletopic2");
    expect(topic.name).toBe("exampletopic2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics/exampletopic2`
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("topicsListByResourceGroup forwards $filter and $top query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.topicsListByResourceGroup(SUB, RG, { filter: "contains(name, 'abc')", top: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("contains(name, 'abc')");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
  });

  test("topicsCreateOrUpdate sends a JSON body with the PUT method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "exampletopic1" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.topicsCreateOrUpdate(SUB, RG, "exampletopic1", { location: "westus2" });
    expect(created.name).toBe("exampletopic1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus2" });
  });

  test("eventSubscriptionsGet expands a multi-segment scope without double-encoding", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "examplesubscription1" }));
    const client = new OrchidClient({ fetch });
    const scope = `subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics/exampletopic2`;
    await client.eventSubscriptionsGet(scope, "examplesubscription1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${scope}/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription1`);
    expect(url.pathname).not.toContain("%2F");
  });

  test("domainsDelete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.domainsDelete(SUB, RG, "exampledomain1")).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.topicTypesList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.topicTypesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.topicsGet(SUB, RG, "t")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.topicTypesList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal, missing params and unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "a..b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/{scope}/x", { scope: "a?b" })).toThrow("Unsafe scope parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.topicTypesList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.topicTypesList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(40);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(40);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("topic_types_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Storage.StorageAccounts" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topic_types_list");
    if (!tool) {
      throw new Error("topic_types_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.Storage.StorageAccounts"}]}');
  });

  test("topics_get handler validates required path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "exampletopic2" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_get");
    if (!tool) {
      throw new Error("topics_get tool missing");
    }
    const invalid = await tool.handler({ subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, topicName: "exampletopic2" });
    expect(valid.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/topics/exampletopic2");
  });

  test("domains_delete handler reports an empty success payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("domains_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainName: "exampledomain1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"ok"}');
  });

  test("HTTP failures are reported as tool errors carrying the status", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("topics_list_by_subscription", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(40);
    expect(server.name).toBe("apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger");
  });
});
