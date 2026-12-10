import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  NetworkManagerApiError,
  NetworkManagerClient,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/http";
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

const BASE = "https://networkmanager.us-east-1.amazonaws.com";
const GN = "global-network-0123456789abcdef0";
const ATTACHMENT = "attachment-0123456789abcdef0";
const CORE = "core-network-0123456789abcdef0";

describe("NetworkManagerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/global-networks")).toBe(`${BASE}/global-networks`);
    expect(new NetworkManagerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://networkmanager.eu-west-1.amazonaws.com/"
    );
  });

  test("createGlobalNetwork POSTs a JSON body to /global-networks", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ GlobalNetwork: { GlobalNetworkId: GN, Description: "edge" } })
    );
    const client = new NetworkManagerClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createGlobalNetwork({ body: { Description: "edge" } });

    expect((res.GlobalNetwork as JsonObject).GlobalNetworkId).toBe(GN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/global-networks`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Description: "edge" });
  });

  test("getDevices fills path params and keeps query params in the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ Devices: [], NextToken: "tok-2" }));
    const client = new NetworkManagerClient({ fetch });

    const res = await client.getDevices({
      path: { globalNetworkId: GN },
      query: { siteId: "site-1", maxResults: 5, deviceIds: ["device-a", "device-b"] },
    });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/global-networks/${GN}/devices?siteId=site-1&maxResults=5&deviceIds=device-a&deviceIds=device-b`
    );
    expect(call.body).toBeUndefined();
  });

  test("deleteAttachment sends DELETE with a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Attachment: { AttachmentId: ATTACHMENT } }));
    const client = new NetworkManagerClient({ fetch });

    await client.deleteAttachment({ path: { attachmentId: ATTACHMENT } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/attachments/${ATTACHMENT}`);
  });

  test("disassociateLink keeps the fragment selector while appending query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ LinkAssociation: { LinkId: "link-1" } }));
    const client = new NetworkManagerClient({ fetch });

    await client.disassociateLink({
      path: { globalNetworkId: GN },
      query: { deviceId: "device-1", linkId: "link-1" },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/global-networks/${GN}/link-associations?deviceId=device-1&linkId=link-1#deviceId&linkId`
    );
  });

  test("getNetworkRoutes posts the route table identifier as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ NetworkRoutes: [] }));
    const client = new NetworkManagerClient({ fetch });

    await client.getNetworkRoutes({
      path: { globalNetworkId: GN },
      body: { RouteTableIdentifier: { TransitGatewayRouteTableArn: "arn:aws:ec2:us-east-1:1:tgw-rtb/1" } },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/global-networks/${GN}/network-routes`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      RouteTableIdentifier: { TransitGatewayRouteTableArn: "arn:aws:ec2:us-east-1:1:tgw-rtb/1" },
    });
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ GlobalNetworks: [] });
    });
    const client = new NetworkManagerClient({ fetch, maxRetries: 2 });

    await client.describeGlobalNetworks();

    expect(calls).toHaveLength(2);
  });

  test("throws NetworkManagerApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad id" }, 400)
    );
    const client = new NetworkManagerClient({ fetch });

    let caught: unknown;
    try {
      await client.getCoreNetwork({ path: { coreNetworkId: CORE } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(NetworkManagerApiError);
    const apiError = caught as NetworkManagerApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new NetworkManagerClient({ fetch, maxRetries: 1 });

    await expect(client.getCoreNetwork({ path: { coreNetworkId: CORE } })).rejects.toBeInstanceOf(
      NetworkManagerApiError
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
    const client = new NetworkManagerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listCoreNetworks()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new NetworkManagerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listPeerings()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/core-networks")).toBe(`${BASE}/core-networks`);
  });

  test("every endpoint is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const names = [...endpoint.path.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1] ?? "");
      const path = fillPath(endpoint.path, Object.fromEntries(names.map((n) => [n, "x-1"])));
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
    }
    expect(findEndpoint("ListAttachments")?.method).toBe("GET");
    expect(findEndpoint("Nope")).toBeUndefined();
  });

  test("call rejects unknown operation ids", () => {
    expect(() => createClient().call("NotAnOperation")).toThrow(/Unknown operation/);
  });
});

describe("http helpers", () => {
  test("fillPath substitutes and encodes placeholders", () => {
    expect(fillPath("/a/{id}/b", { id: "x y" })).toBe("/a/x%20y/b");
    expect(() => fillPath("/a/{id}", {})).toThrow(/Missing path parameter/);
  });

  test("appendQuery drops empty values and repeats arrays", () => {
    expect(appendQuery("/p", { a: undefined, b: "" })).toBe("/p");
    expect(appendQuery("/p", { a: "1", b: ["2", "3"] })).toBe("/p?a=1&b=2&b=3");
    expect(appendQuery("/p#frag", { a: "1" })).toBe("/p?a=1#frag");
    expect(appendQuery("/p?x=0#frag", { a: true })).toBe("/p?x=0&a=true#frag");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 85 operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(85);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(85);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST"]);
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

  test("input schemas require path parameters and reject unknown keys", () => {
    const getDevices = findTool("GetDevices");
    expect(getDevices).toBeDefined();
    expect(getDevices?.inputSchema.safeParse({}).success).toBe(false);
    expect(getDevices?.inputSchema.safeParse({ path: { globalNetworkId: GN } }).success).toBe(true);
    expect(getDevices?.inputSchema.safeParse({ path: {}, extra: 1 }).success).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({
        path: { resourceArn: "arn:aws:networkmanager:us-east-1:1:x" },
      }).success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({
        path: { resourceArn: "arn:aws:networkmanager:us-east-1:1:x" },
        tagKeys: ["team"],
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Sites: [{ SiteId: "site-1" }], NextToken: "n" }));
    const client = new NetworkManagerClient({ fetch });

    const res = await callTool(
      "GetSites",
      { path: { globalNetworkId: GN }, query: { maxResults: 2 } },
      client
    );

    const sites = (res as { Sites?: Array<{ SiteId?: string }> }).Sites ?? [];
    expect(sites[0]?.SiteId).toBe("site-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/global-networks/${GN}/sites?maxResults=2`);
  });

  test("handler forwards required query extras and validates before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkManagerClient({ fetch });

    await callTool(
      "DisassociateLink",
      { path: { globalNetworkId: GN }, deviceId: "device-1", linkId: "link-1" },
      client
    );
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/global-networks/${GN}/link-associations?deviceId=device-1&linkId=link-1#deviceId&linkId`
    );

    await expect(callTool("GetDevices", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
