import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  pathname: string;
  search: URLSearchParams;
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
      pathname: url.pathname,
      search: url.searchParams,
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

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";
const TOPIC_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics/${TOPIC}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(27);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.filter((e) => e.operationId === "Topics_Get")).toEqual([
      {
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_Get",
      },
    ]);
  });
});

describe("OrchidClient", () => {
  test("topicsGet expands path params and sends api-version", async () => {
    const topic = { id: TOPIC_PATH, name: TOPIC, location: "westus2", type: "Microsoft.EventGrid/topics" };
    const { fetch, calls } = mockFetch(() => json(topic));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.topicsGet(SUB, RG, TOPIC);
    expect(result).toEqual(topic);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.pathname).toBe(TOPIC_PATH);
    expect(calls[0]?.search.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("topicsCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC, location: "westus2" }, 201));
    const client = createClient({ fetch });
    const created = await client.topicsCreateOrUpdate(SUB, RG, TOPIC, { location: "westus2" });
    expect(created.location).toBe("westus2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus2" });
  });

  test("topicsUpdate uses PATCH and topicsDelete uses DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: TOPIC, location: "westus2", tags: { tag1: "value1" } }, 201)
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.topicsUpdate(SUB, RG, TOPIC, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    await client.topicsDelete(SUB, RG, TOPIC);
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.pathname).toBe(TOPIC_PATH);
  });

  test("topicsRegenerateKey POSTs the key request and returns the keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ key1: "k1", key2: "k2" }));
    const client = new OrchidClient({ fetch });
    const keys = await client.topicsRegenerateKey(SUB, RG, TOPIC, { keyName: "key1" });
    expect(keys).toEqual({ key1: "k1", key2: "k2" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.pathname).toBe(`${TOPIC_PATH}/regenerateKey`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyName: "key1" });
  });

  test("eventSubscriptionsGet keeps the scope unencoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "examplesubscription1" }));
    const client = new OrchidClient({ fetch });
    await client.eventSubscriptionsGet(`subscriptions/${SUB}/resourceGroups/${RG}`, "examplesubscription1");
    expect(calls[0]?.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription1`
    );
  });

  test("eventSubscriptionsGetFullUrl POSTs to the getFullUrl operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ endpointUrl: "https://requestb.in/15ksip71" }));
    const client = new OrchidClient({ fetch });
    const result = await client.eventSubscriptionsGetFullUrl(`subscriptions/${SUB}`, "examplesubscription3");
    expect(result.endpointUrl).toBe("https://requestb.in/15ksip71");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.pathname.endsWith("/getFullUrl")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.topicsListBySubscription(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 retries are exhausted", async () => {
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

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics")).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/topics", { subscriptionId: ".." })).toThrow(
      "path traversal blocked"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("topics_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC, location: "westus2" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_get");
    if (!tool) {
      throw new Error("topics_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(TOPIC);
    expect(calls[0]?.pathname).toBe(TOPIC_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("topics_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("topics_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });
});
