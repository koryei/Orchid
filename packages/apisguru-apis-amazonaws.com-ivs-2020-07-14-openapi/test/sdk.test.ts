import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IvsApiError,
  IvsClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://ivs.us-east-1.amazonaws.com";
const CHANNEL_ARN = "arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG";
const RESOURCE_ARN = "arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG";

describe("IvsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/GetChannel")).toBe(`${BASE}/GetChannel`);
    expect(new IvsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://ivs.eu-west-1.amazonaws.com/"
    );
  });

  test("getChannel POSTs the ARN body and returns the channel", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ channel: { arn: CHANNEL_ARN, name: "prod", latencyMode: "LOW" } })
    );
    const client = new IvsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getChannel({ arn: CHANNEL_ARN });

    expect(res.channel?.name).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/GetChannel`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ arn: CHANNEL_ARN });
  });

  test("createChannel forwards the optional configuration fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ channel: { arn: CHANNEL_ARN }, streamKey: { value: "sk-value" } })
    );
    const client = new IvsClient({ fetch });

    const res = await client.createChannel({ name: "prod", type: "STANDARD", tags: { env: "prod" } });

    expect(res.streamKey?.value).toBe("sk-value");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.name).toBe("prod");
    expect(sent.type).toBe("STANDARD");
    expect(sent.tags).toEqual({ env: "prod" });
  });

  test("listChannels forwards pagination in the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ channels: [{ arn: CHANNEL_ARN }], nextToken: "t2" })
    );
    const client = new IvsClient({ fetch });

    const res = await client.listChannels({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.channels[0]?.arn).toBe(CHANNEL_ARN);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.maxResults).toBe(5);
    expect(sent.nextToken).toBe("t1");
  });

  test("listTagsForResource GETs the encoded tag path without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "obs" } }));
    const client = new IvsClient({ fetch });

    const res = await client.listTagsForResource(RESOURCE_ARN);

    expect(res.tags.team).toBe("obs");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(call.body).toBeUndefined();
  });

  test("untagResource repeats array query values on DELETE before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IvsClient({ fetch });

    await client.untagResource(RESOURCE_ARN, { tagKeys: ["a", "b"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
    expect(url.hash).toBe("#tagKeys");
  });

  test("deleteChannel tolerates the empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IvsClient({ fetch });

    const res = await client.deleteChannel({ arn: CHANNEL_ARN });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/DeleteChannel`);
  });

  test("batchGetChannel sends every ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({ channels: [], errors: [] }));
    const client = new IvsClient({ fetch });

    await client.batchGetChannel({ arns: [CHANNEL_ARN] });

    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ arns: [CHANNEL_ARN] });
  });

  test("putMetadata posts channel ARN and metadata", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IvsClient({ fetch });

    await client.putMetadata({ channelArn: CHANNEL_ARN, metadata: "hello" });

    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      channelArn: CHANNEL_ARN,
      metadata: "hello",
    });
  });

  test("updateChannel sends the mutable channel fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ channel: { arn: CHANNEL_ARN } }));
    const client = new IvsClient({ fetch });

    await client.updateChannel({ arn: CHANNEL_ARN, latencyMode: "NORMAL", authorized: true });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.arn).toBe(CHANNEL_ARN);
    expect(sent.latencyMode).toBe("NORMAL");
    expect(sent.authorized).toBe(true);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/GetChannel", { a: undefined })).toBe("/GetChannel");
    expect(appendQuery("/tags/x#k", { a: "1" })).toBe("/tags/x?a=1#k");
    expect(appendQuery("/tags/x", { keys: ["a", "b"] })).toBe("/tags/x?keys=a&keys=b");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ channel: { arn: CHANNEL_ARN } });
    });
    const client = new IvsClient({ fetch, maxRetries: 2 });

    const res = await client.getChannel({ arn: CHANNEL_ARN });

    expect(res.channel?.arn).toBe(CHANNEL_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws IvsApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new IvsClient({ fetch });

    let caught: unknown;
    try {
      await client.stopStream({ channelArn: CHANNEL_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IvsApiError);
    const apiError = caught as IvsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IvsClient({ fetch, maxRetries: 1 });

    await expect(client.listStreams({})).rejects.toBeInstanceOf(IvsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IvsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getStream({ channelArn: CHANNEL_ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IvsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.createStreamKey({ channelArn: CHANNEL_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/GetStream")).toBe(`${BASE}/GetStream`);
  });

  test("path parameters are encoded so they cannot escape their segment", () => {
    const client = createClient();
    const url = new URL(client.buildUrl(`/tags/${encodeURIComponent("../../admin")}`));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/tags/..%2F..%2Fadmin");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{[^}]+\}/g, "x").replace(/#.*$/, "");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(concrete);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 30 unique operations covering all OpenAPI methods", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(30);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST"]);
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

  test("tool names are unique and match their operationId", () => {
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    const operationIds = new Set<string>(SDK_ENDPOINTS.map((e) => e.operationId));
    for (const name of names) {
      expect(operationIds.has(name)).toBe(true);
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
    expect(findTool("GetChannel")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetChannel")?.inputSchema.safeParse({ arn: CHANNEL_ARN }).success).toBe(true);
    expect(findTool("ListChannels")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("CreateChannel")?.inputSchema.safeParse({ latencyMode: "ULTRA" }).success).toBe(
      false
    );
    expect(findTool("BatchGetChannel")?.inputSchema.safeParse({ arns: [] }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "obs" } }));
    const client = new IvsClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: RESOURCE_ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.team).toBe("obs");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(RESOURCE_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IvsClient({ fetch });

    await expect(callTool("GetChannel", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
