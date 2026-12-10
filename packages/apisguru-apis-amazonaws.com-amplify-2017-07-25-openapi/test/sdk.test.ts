import { describe, expect, test } from "bun:test";
import {
  AmplifyApiError,
  AmplifyClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://amplify.us-east-1.amazonaws.com";

describe("AmplifyClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/apps")).toBe(`${BASE}/apps`);
    expect(new AmplifyClient({ region: "eu-west-1" }).buildUrl("/apps")).toBe(
      "https://amplify.eu-west-1.amazonaws.com/apps"
    );
  });

  test("createApp POSTs JSON to /apps", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ app: { appId: "d1abcdefghijkl", name: "demo" } })
    );
    const client = new AmplifyClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.createApp({ name: "demo", platform: "WEB" });

    expect(res.app?.appId).toBe("d1abcdefghijkl");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/apps`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("demo");
    expect(sent.platform).toBe("WEB");
  });

  test("listApps sends pagination params and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ apps: [], nextToken: "tok-2" }));
    const client = new AmplifyClient({ fetch });

    const res = await client.listApps({ maxResults: 5, nextToken: "tok-1" });

    expect(res.nextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/apps`);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("getBranch interpolates and URL-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ branch: { branchName: "main" } }));
    const client = new AmplifyClient({ fetch });

    await client.getBranch("d1abcdefghijkl", "feature/x");

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/apps/d1abcdefghijkl/branches/feature%2Fx`);
    expect(call.method).toBe("GET");
  });

  test("untagResource keeps tagKeys in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AmplifyClient({ fetch });

    await client.untagResource("arn:aws:amplify:us-east-1:123456789012:apps/d1", ["a", "b"]);

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/tags/arn%3Aaws%3Aamplify%3Aus-east-1%3A123456789012%3Aapps%2Fd1?tagKeys=a&tagKeys=b#tagKeys`
    );
    expect(call.method).toBe("DELETE");
  });

  test("fillPath rejects missing parameters", () => {
    expect(fillPath("/apps/{appId}", { appId: "d1" })).toBe("/apps/d1");
    expect(() => fillPath("/apps/{appId}", {})).toThrow(/Missing path parameter: appId/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/apps", { a: undefined })).toBe("/apps");
    expect(appendQuery("/apps", { a: 1 })).toBe("/apps?a=1");
    expect(appendQuery("/apps?x=0", { a: 1 })).toBe("/apps?x=0&a=1");
    expect(appendQuery("/tags/x#tagKeys", { tagKeys: ["k"] })).toBe("/tags/x?tagKeys=k#tagKeys");
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ app: { appId: "d1abcdefghijkl" } });
    });
    const client = new AmplifyClient({ fetch, maxRetries: 2 });

    const res = await client.getApp("d1abcdefghijkl");

    expect(res.app?.appId).toBe("d1abcdefghijkl");
    expect(calls).toHaveLength(2);
  });

  test("throws AmplifyApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new AmplifyClient({ fetch });

    let caught: unknown;
    try {
      await client.getApp("d1abcdefghijkl");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AmplifyApiError);
    const apiError = caught as AmplifyApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new AmplifyClient({ fetch, maxRetries: 1 });

    await expect(client.getApp("d1abcdefghijkl")).rejects.toBeInstanceOf(AmplifyApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AmplifyClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteApp("d1abcdefghijkl")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AmplifyClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listWebhooks("d1abcdefghijkl")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/apps")).toBe(`${BASE}/apps`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const params = {
      appId: "d1abcdefghijkl",
      branchName: "main",
      jobId: "1",
      environmentName: "dev",
      domainName: "example.com",
      webhookId: "w1",
      artifactId: "a1",
      resourceArn: "arn:aws:amplify:us-east-1:123456789012:apps/d1",
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{(\w+)\}/g, (_m, key: string) => {
        const value = (params as Record<string, string>)[key];
        if (value === undefined) {
          throw new Error(`no fixture for ${key}`);
        }
        return value;
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 37 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(37);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(37);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "DELETE"]).toContain(endpoint.method);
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
    const createApp = findTool("CreateApp");
    expect(createApp).toBeDefined();
    expect(createApp?.inputSchema.safeParse({}).success).toBe(false);
    expect(createApp?.inputSchema.safeParse({ name: "demo" }).success).toBe(true);
    expect(findTool("GetApp")?.inputSchema.safeParse({ appId: "nope" }).success).toBe(false);
    expect(findTool("ListApps")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "not-an-arn" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ branches: [{ branchName: "main" }] }));
    const client = new AmplifyClient({ fetch });

    const res = await callTool("ListBranches", { appId: "d1abcdefghijkl", maxResults: 2 }, client);

    const branches = (res as { branches?: Array<{ branchName?: string }> }).branches ?? [];
    expect(branches[0]?.branchName).toBe("main");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/apps/d1abcdefghijkl/branches?maxResults=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AmplifyClient({ fetch });

    await expect(callTool("CreateApp", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
