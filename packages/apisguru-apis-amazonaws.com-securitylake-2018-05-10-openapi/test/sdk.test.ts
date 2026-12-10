import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SecurityLakeApiError,
  SecurityLakeClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://securitylake.us-east-1.amazonaws.com";
const SUBSCRIBER_ID = "11111111-2222-3333-4444-555555555555";
const RESOURCE_ARN = "arn:aws:securitylake:us-east-1:123456789012:subscriber/a1b2c3";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/v1/tags/{resourceArn}#tagKeys")).toEqual({
      path: "/v1/tags/{resourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(splitTemplate("/v1/datalake")).toEqual({ path: "/v1/datalake", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/v1/subscribers/{subscriberId}", { subscriberId: SUBSCRIBER_ID })).toBe(
      `/v1/subscribers/${SUBSCRIBER_ID}`
    );
    expect(fillPath("/v1/tags/{resourceArn}", { resourceArn: RESOURCE_ARN })).toBe(
      `/v1/tags/${encodeURIComponent(RESOURCE_ARN)}`
    );
    expect(() => fillPath("/v1/tags/{resourceArn}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/v1/subscribers", { nextToken: undefined, maxResults: undefined })).toBe(
      "/v1/subscribers"
    );
    expect(appendQuery("/v1/subscribers", { maxResults: 5 })).toBe("/v1/subscribers?maxResults=5");
    expect(appendQuery("/v1/tags/x", { tagKeys: ["a", "b"] })).toBe("/v1/tags/x?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/v1/datalake")).toBe(`${BASE}/v1/datalake`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SecurityLakeClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1/datalake")).toBe(`${BASE}/v1/datalake`);
    expect(new SecurityLakeClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://securitylake.eu-west-1.amazonaws.com/"
    );
  });

  test("getSubscriber GETs the templated path and returns the subscriber", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ subscriber: { subscriberId: SUBSCRIBER_ID, subscriberName: "s1", sources: [] } })
    );
    const client = new SecurityLakeClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getSubscriber({ subscriberId: SUBSCRIBER_ID });

    expect(res.subscriber?.subscriberName).toBe("s1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/subscribers/${SUBSCRIBER_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("createDataLake POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataLakes: [] }));
    const client = new SecurityLakeClient({ fetch });

    const res = await client.createDataLake({
      configurations: [{ region: "us-east-1" }],
      metaStoreManagerRoleArn: "arn:aws:iam::123456789012:role/glue",
    });

    expect(res.dataLakes).toEqual([]);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/datalake`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.metaStoreManagerRoleArn).toBe("arn:aws:iam::123456789012:role/glue");
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityLakeClient({ fetch });

    await client.untagResource({ resourceArn: RESOURCE_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/v1/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("deleteCustomLogSource forwards sourceVersion as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityLakeClient({ fetch });

    await client.deleteCustomLogSource({ sourceName: "my-source", sourceVersion: "1.0" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/v1/datalake/logsources/custom/my-source?sourceVersion=1.0`);
  });

  test("listSubscribers sends pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscribers: [], nextToken: "t2" }));
    const client = new SecurityLakeClient({ fetch });

    const res = await client.listSubscribers({ maxResults: 10 });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/subscribers?maxResults=10`);
  });

  test("updateSubscriber PUTs the body with the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriber: { subscriberName: "s2" } }));
    const client = new SecurityLakeClient({ fetch });

    await client.updateSubscriber({ subscriberId: SUBSCRIBER_ID, subscriberName: "s2" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/v1/subscribers/${SUBSCRIBER_ID}`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.subscriberName).toBe("s2");
    expect(sent.subscriberId).toBeUndefined();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ dataLakes: [] });
    });
    const client = new SecurityLakeClient({ fetch, maxRetries: 2 });

    const res = await client.listDataLakes();

    expect(res.dataLakes).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws SecurityLakeApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new SecurityLakeClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteSubscriber({ subscriberId: SUBSCRIBER_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SecurityLakeApiError);
    const apiError = caught as SecurityLakeApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SecurityLakeClient({ fetch, maxRetries: 1 });

    await expect(client.getSubscriber({ subscriberId: SUBSCRIBER_ID })).rejects.toBeInstanceOf(
      SecurityLakeApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SecurityLakeClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listDataLakes()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        subscriberId: SUBSCRIBER_ID,
        sourceName: "my-source",
        resourceArn: RESOURCE_ARN,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 31 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(31);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("GetSubscriber")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetSubscriber")?.inputSchema.safeParse({ subscriberId: "not-a-uuid" }).success).toBe(false);
    expect(findTool("GetSubscriber")?.inputSchema.safeParse({ subscriberId: SUBSCRIBER_ID }).success).toBe(true);
    expect(findTool("ListDataLakes")?.inputSchema.safeParse({ regions: ["nope"] }).success).toBe(false);
    expect(findTool("ListDataLakes")?.inputSchema.safeParse({ regions: ["us-east-1"] }).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [{ key: "env", value: "prod" }] }));
    const client = new SecurityLakeClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: RESOURCE_ARN }, client);

    expect((res as { tags?: Array<{ key: string }> }).tags?.[0]?.key).toBe("env");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/tags/${encodeURIComponent(RESOURCE_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityLakeClient({ fetch });

    await expect(callTool("GetSubscriber", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
