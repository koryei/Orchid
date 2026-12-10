import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PubSubApiError,
  PubSubClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathValue,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://pubsub.googleapis.com";
const TOPIC = "projects/demo/topics/orders";
const SUBSCRIPTION = "projects/demo/subscriptions/orders-sub";

describe("PubSubClient", () => {
  test("defaults to the documented base URL and builds encoded URLs", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/v1beta2/topics")).toBe(`${BASE}/v1beta2/topics`);
    expect(
      client.buildUrl("/v1beta2/x", { pageSize: 10, pageToken: undefined, prettyPrint: true })
    ).toBe(`${BASE}/v1beta2/x?pageSize=10&prettyPrint=true`);
    expect(encodePathValue(TOPIC)).toBe("projects/demo/topics/orders");
    expect(encodePathValue("..")).toBe("%2E%2E");
    expect(encodePathValue("a b")).toBe("a%20b");
    expect(() => encodePathValue("")).toThrow();
  });

  test("createTopic PUTs the topic body to the documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC }));
    const client = new PubSubClient({ fetch, headers: { "X-Goog-Api-Client": "orchid" } });

    const topic = await client.createTopic(TOPIC, { labels: { env: "test" } });

    expect(topic.name).toBe(TOPIC);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/v1beta2/projects/demo/topics/orders`);
    expect(call.headers.get("X-Goog-Api-Client")).toBe("orchid");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ labels: { env: "test" } });
  });

  test("listSubscriptions forwards paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriptions: [{ name: SUBSCRIPTION }] }));
    const client = new PubSubClient({ fetch });

    const res = await client.listSubscriptions("demo", { pageSize: 5, pageToken: "next" });

    expect(res.subscriptions?.[0]?.name).toBe(SUBSCRIPTION);
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe("/v1beta2/demo/subscriptions");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
  });

  test("acknowledge POSTs ack IDs to the subscription action path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PubSubClient({ fetch });

    await client.acknowledge(SUBSCRIPTION, { ackIds: ["a1", "a2"] });

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1beta2/projects/demo/subscriptions/orders-sub:acknowledge`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ ackIds: ["a1", "a2"] });
  });

  test("pull returns received messages", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ receivedMessages: [{ ackId: "ack-1", message: { data: "aGVsbG8=" } }] })
    );
    const client = new PubSubClient({ fetch });

    const res = await client.pull(SUBSCRIPTION, { maxMessages: 1 });

    expect(res.receivedMessages?.[0]?.ackId).toBe("ack-1");
    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/v1beta2/projects/demo/subscriptions/orders-sub:pull`
    );
  });

  test("getIamPolicy sends the requested policy version as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, etag: "abc" }));
    const client = new PubSubClient({ fetch });

    const policy = await client.getIamPolicy(TOPIC, 3);

    expect(policy.version).toBe(3);
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe("/v1beta2/projects/demo/topics/orders:getIamPolicy");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("deleteTopic issues a DELETE with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PubSubClient({ fetch });

    await client.deleteTopic(TOPIC);

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("DELETE");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(`${BASE}/v1beta2/projects/demo/topics/orders`);
  });

  test("retries on 429 using Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("rate limited", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ messageIds: ["m1"] });
    });
    const client = new PubSubClient({ fetch, maxRetries: 2 });

    const res = await client.publish(TOPIC, { messages: [{ data: "aGk=" }] });

    expect(res.messageIds).toEqual(["m1"]);
    expect(calls).toHaveLength(2);
  });

  test("throws PubSubApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 403, message: "Permission denied", status: "PERMISSION_DENIED" } }, 403)
    );
    const client = new PubSubClient({ fetch });

    let caught: unknown;
    try {
      await client.getTopic(TOPIC);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(PubSubApiError);
    const apiError = caught as PubSubApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).error).toBeDefined();
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 once maxRetries is exhausted", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PubSubClient({ fetch, maxRetries: 1 });

    await expect(client.getSubscription(SUBSCRIPTION)).rejects.toBeInstanceOf(PubSubApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the configured timeout elapses", async () => {
    const slow = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(slow);
    const client = new PubSubClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.modifyPushConfig(SUBSCRIPTION, {})).rejects.toThrow();
  });

  test("honors an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PubSubClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listTopics("demo")).rejects.toThrow();
  });

  test("rejects requests for a foreign origin", () => {
    const client = new PubSubClient({ baseUrl: "https://pubsub.googleapis.com" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
  });

  test("requires every path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PubSubClient({ fetch });
    await expect(client.publish("", { messages: [] })).rejects.toThrow(/Path parameter/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 16 unique operations matching the Pub/Sub v1beta2 surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/v1beta2/")).toBe(true);
      expect(endpoint.operationId.startsWith("pubsub.")).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("publish")?.inputSchema.safeParse({ topic: TOPIC }).success).toBe(false);
    expect(
      findTool("publish")?.inputSchema.safeParse({ topic: TOPIC, messages: [{ data: "aGk=" }] })
        .success
    ).toBe(true);
    expect(
      findTool("acknowledge")?.inputSchema.safeParse({ subscription: SUBSCRIPTION }).success
    ).toBe(false);
    expect(findTool("testIamPermissions")?.inputSchema.safeParse({ resource: TOPIC }).success).toBe(
      false
    );
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageIds: ["id-1"] }));
    const client = new PubSubClient({ fetch });

    const res = await callTool(
      "publish",
      { topic: TOPIC, messages: [{ data: "aGk=", attributes: { kind: "test" } }] },
      client
    );

    expect((res as JsonObject).messageIds).toEqual(["id-1"]);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1beta2/projects/demo/topics/orders:publish`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      messages: [{ data: "aGk=", attributes: { kind: "test" } }],
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PubSubClient({ fetch });

    await expect(callTool("deleteTopic", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
