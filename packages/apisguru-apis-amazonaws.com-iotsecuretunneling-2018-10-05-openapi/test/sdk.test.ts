import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IotSecureTunnelingApiError,
  IotSecureTunnelingClient,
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

const BASE = "https://api.tunneling.iot.us-east-1.amazonaws.com";

describe("IotSecureTunnelingClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new IotSecureTunnelingClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://api.tunneling.iot.eu-west-1.amazonaws.com/"
    );
  });

  test("openTunnel POSTs JSON with the X-Amz-Target header and returns tokens", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ tunnelId: "t-1", tunnelArn: "arn:tunnel", sourceAccessToken: "src-token" })
    );
    const client = new IotSecureTunnelingClient({ fetch, headers: { Authorization: "AWS4 sig" } });

    const res = await client.openTunnel({
      description: "demo",
      destinationConfig: { thingName: "thing-1", services: ["SSH"] },
    });

    expect(res.tunnelId).toBe("t-1");
    expect(res.sourceAccessToken).toBe("src-token");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=IoTSecuredTunneling.OpenTunnel`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("IoTSecuredTunneling.OpenTunnel");
    expect(call.headers.get("Authorization")).toBe("AWS4 sig");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.destinationConfig as JsonObject).thingName).toBe("thing-1");
  });

  test("describeTunnel sends the tunnel id and reads the tunnel payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ tunnel: { tunnelId: "t-9", status: "OPEN" } })
    );
    const client = new IotSecureTunnelingClient({ fetch });

    const res = await client.describeTunnel({ tunnelId: "t-9" });

    expect(res.tunnel?.status).toBe("OPEN");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=IoTSecuredTunneling.DescribeTunnel`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tunnelId: "t-9" });
  });

  test("listTunnels keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ tunnelSummaries: [{ tunnelId: "t-1" }], nextToken: "n2" })
    );
    const client = new IotSecureTunnelingClient({ fetch });

    const res = await client.listTunnels({ maxResults: 5, nextToken: "n1" });

    expect(res.nextToken).toBe("n2");
    expect(res.tunnelSummaries?.[0]?.tunnelId).toBe("t-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=5&nextToken=n1#X-Amz-Target=IoTSecuredTunneling.ListTunnels`
    );
  });

  test("closeTunnel forwards the delete flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotSecureTunnelingClient({ fetch });

    await client.closeTunnel({ tunnelId: "t-1", delete: true });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=IoTSecuredTunneling.CloseTunnel`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tunnelId: "t-1", delete: true });
  });

  test("tagResource and untagResource hit their own targets", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotSecureTunnelingClient({ fetch });

    await client.tagResource({ resourceArn: "arn:r", tags: [{ key: "k", value: "v" }] });
    await client.untagResource({ resourceArn: "arn:r", tagKeys: ["k"] });

    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=IoTSecuredTunneling.TagResource`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/#X-Amz-Target=IoTSecuredTunneling.UntagResource`);
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({
      resourceArn: "arn:r",
      tagKeys: ["k"],
    });
  });

  test("rotateTunnelAccessToken returns the rotated tokens", async () => {
    const { fetch, calls } = mockFetch(() => json({ destinationAccessToken: "dst-token" }));
    const client = new IotSecureTunnelingClient({ fetch });

    const res = await client.rotateTunnelAccessToken({ tunnelId: "t-1", clientMode: "DESTINATION" });

    expect(res.destinationAccessToken).toBe("dst-token");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=IoTSecuredTunneling.RotateTunnelAccessToken`
    );
  });

  test("listTagsForResource returns the tag list", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [{ key: "env", value: "prod" }] }));
    const client = new IotSecureTunnelingClient({ fetch });

    const res = await client.listTagsForResource({ resourceArn: "arn:r" });

    expect(res.tags?.[0]?.value).toBe("prod");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=IoTSecuredTunneling.ListTagsForResource`
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tunnelId: "t-2" });
    });
    const client = new IotSecureTunnelingClient({ fetch, maxRetries: 2 });

    const res = await client.openTunnel({});

    expect(res.tunnelId).toBe("t-2");
    expect(calls).toHaveLength(2);
  });

  test("throws IotSecureTunnelingApiError with the parsed body on a 480 resource-not-found", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "gone" }, 480)
    );
    const client = new IotSecureTunnelingClient({ fetch });

    let caught: unknown;
    try {
      await client.describeTunnel({ tunnelId: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IotSecureTunnelingApiError);
    const apiError = caught as IotSecureTunnelingApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("gone");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IotSecureTunnelingClient({ fetch, maxRetries: 1 });

    await expect(client.closeTunnel({ tunnelId: "t-1" })).rejects.toBeInstanceOf(
      IotSecureTunnelingApiError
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
    const client = new IotSecureTunnelingClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listTunnels({})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotSecureTunnelingClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.tagResource({ resourceArn: "arn:r", tags: [{ key: "a", value: "b" }] })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=IoTSecuredTunneling.OpenTunnel")).toBe(
      `${BASE}/#X-Amz-Target=IoTSecuredTunneling.OpenTunnel`
    );
  });

  test("appendQuery preserves the target fragment", () => {
    expect(appendQuery("/#X-Amz-Target=A.B", { a: undefined })).toBe("/#X-Amz-Target=A.B");
    expect(appendQuery("/#X-Amz-Target=A.B", { a: "1" })).toBe("/?a=1#X-Amz-Target=A.B");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 8 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(8);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=IoTSecuredTunneling.")).toBe(true);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=IoTSecuredTunneling.${endpoint.operationId}`);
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
    expect(findTool("CloseTunnel")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CloseTunnel")?.inputSchema.safeParse({ tunnelId: "t-1" }).success).toBe(true);
    expect(
      findTool("CloseTunnel")?.inputSchema.safeParse({ tunnelId: "bad id!" }).success
    ).toBe(false);
    expect(findTool("ListTunnels")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("OpenTunnel")?.inputSchema.safeParse({ tags: [] }).success).toBe(false);
    expect(
      findTool("RotateTunnelAccessToken")?.inputSchema.safeParse({
        tunnelId: "t-1",
        clientMode: "BOTH",
      }).success
    ).toBe(false);
    expect(findTool("TagResource")?.inputSchema.safeParse({ resourceArn: "arn:r" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ tunnel: { tunnelId: "t-3", status: "CLOSED" } })
    );
    const client = new IotSecureTunnelingClient({ fetch });

    const res = await callTool("DescribeTunnel", { tunnelId: "t-3" }, client);

    const tunnel = (res as { tunnel?: { tunnelId?: string } }).tunnel;
    expect(tunnel?.tunnelId).toBe("t-3");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=IoTSecuredTunneling.DescribeTunnel`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotSecureTunnelingClient({ fetch });

    await expect(callTool("CloseTunnel", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
