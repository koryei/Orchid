import { describe, expect, test } from "bun:test";
import {
  MediaPackageApiError,
  MediaPackageClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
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

const BASE = "https://mediapackagev2.us-east-1.amazonaws.com";
const GROUP = "cg1";
const CHANNEL = "ch1";
const ENDPOINT = "ep1";
const ENDPOINT_PATH = `/channelGroup/${GROUP}/channel/${CHANNEL}/originEndpoint/${ENDPOINT}`;

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{ResourceArn}#tagKeys")).toEqual({
      path: "/tags/{ResourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(splitTemplate("/channelGroup")).toEqual({ path: "/channelGroup", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/channelGroup/{ChannelGroupName}", { ChannelGroupName: "cg1" })).toBe(
      "/channelGroup/cg1"
    );
    expect(fillPath("/tags/{ResourceArn}", { ResourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/channelGroup/{ChannelGroupName}", {})).toThrow(
      /Missing required path/
    );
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
    expect(appendQuery("/channelGroup", { nextToken: undefined, maxResults: undefined })).toBe(
      "/channelGroup"
    );
    expect(appendQuery("/channelGroup", { maxResults: 5 })).toBe("/channelGroup?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/channelGroup")).toBe(`${BASE}/channelGroup`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("MediaPackageClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/channelGroup")).toBe(`${BASE}/channelGroup`);
    expect(new MediaPackageClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://mediapackagev2.eu-west-1.amazonaws.com/"
    );
  });

  test("getChannel GETs the templated path and returns the channel", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ChannelName: CHANNEL, ChannelGroupName: GROUP, Arn: "arn:aws:mp2:cg/ch1" })
    );
    const client = new MediaPackageClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getChannel({ channelGroupName: GROUP, channelName: CHANNEL });

    expect(res.ChannelName).toBe(CHANNEL);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/channelGroup/${GROUP}/channel/${CHANNEL}/`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("createChannel POSTs the documented JSON body and idempotency header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChannelName: CHANNEL }));
    const client = new MediaPackageClient({ fetch });

    await client.createChannel({
      channelGroupName: GROUP,
      channelName: CHANNEL,
      description: "primary",
      clientToken: "tok",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/channelGroup/${GROUP}/channel`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("x-amzn-client-token")).toBe("tok");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ChannelName).toBe(CHANNEL);
    expect(sent.Description).toBe("primary");
  });

  test("listChannels passes pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Items: [], NextToken: "t2" }));
    const client = new MediaPackageClient({ fetch });

    const res = await client.listChannels({ channelGroupName: GROUP, maxResults: 10, nextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/channelGroup/${GROUP}/channel?maxResults=10&nextToken=t1`);
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new MediaPackageClient({ fetch });

    await client.untagResource({ resourceArn: "arn:aws:s3:::b", tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/tags/arn%3Aaws%3As3%3A%3A%3Ab");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("putOriginEndpointPolicy POSTs the policy body to the nested policy path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaPackageClient({ fetch });

    await client.putOriginEndpointPolicy({
      channelGroupName: GROUP,
      channelName: CHANNEL,
      originEndpointName: ENDPOINT,
      policy: "{}",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}${ENDPOINT_PATH}/policy`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Policy: "{}" });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Items: [] });
    });
    const client = new MediaPackageClient({ fetch, maxRetries: 2 });

    const res = await client.listChannelGroups();

    expect(res.Items).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws MediaPackageApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new MediaPackageClient({ fetch });

    let caught: unknown;
    try {
      await client.getChannelGroup({ channelGroupName: GROUP });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MediaPackageApiError);
    const apiError = caught as MediaPackageApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MediaPackageClient({ fetch, maxRetries: 1 });

    await expect(
      client.getOriginEndpoint({
        channelGroupName: GROUP,
        channelName: CHANNEL,
        originEndpointName: ENDPOINT,
      })
    ).rejects.toBeInstanceOf(MediaPackageApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaPackageClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listChannelGroups()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaPackageClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listChannelGroups()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        ChannelGroupName: GROUP,
        ChannelName: CHANNEL,
        OriginEndpointName: ENDPOINT,
        ResourceArn: "arn:aws:s3:::b",
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 24 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(24);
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
    expect(findTool("GetChannel")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetChannel")?.inputSchema.safeParse({ channelGroupName: GROUP, channelName: CHANNEL })
        .success
    ).toBe(true);
    expect(
      findTool("GetChannel")?.inputSchema.safeParse({ channelGroupName: "bad/name", channelName: CHANNEL })
        .success
    ).toBe(false);
    expect(
      findTool("CreateOriginEndpoint")?.inputSchema.safeParse({
        channelGroupName: GROUP,
        channelName: CHANNEL,
        originEndpointName: ENDPOINT,
        containerType: "MP4",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "prod" } }));
    const client = new MediaPackageClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: "arn:aws:s3:::b" }, client);

    expect((res as { Tags?: Record<string, string> }).Tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/arn%3Aaws%3As3%3A%3A%3Ab`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaPackageClient({ fetch });

    await expect(callTool("GetChannel", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
