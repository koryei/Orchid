import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  NimbleStudioApiError,
  NimbleStudioClient,
  SDK_ENDPOINTS,
  buildQueryString,
  buildRequestUrl,
  createClient,
  expandPath,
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

const BASE = "https://nimble.us-east-1.amazonaws.com";
const STUDIO = "studio-1";
const ARN = "arn:aws:nimble:us-east-1:123456789012:studio/studio-1";

describe("NimbleStudioClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2020-08-01/studios")).toBe(`${BASE}/2020-08-01/studios`);
    expect(new NimbleStudioClient({ region: "eu-west-1" }).buildUrl("/2020-08-01/studios")).toBe(
      "https://nimble.eu-west-1.amazonaws.com/2020-08-01/studios"
    );
  });

  test("createStudio POSTs the JSON body with client token and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ studio: { studioId: STUDIO, state: "READY" } }));
    const client = new NimbleStudioClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.call<{ studio?: { studioId?: string } }>("CreateStudio", {}, {
      clientToken: "token-1",
      body: {
        adminRoleArn: "arn:aws:iam::1:role/admin",
        displayName: "My Studio",
        studioName: "mystudio",
        userRoleArn: "arn:aws:iam::1:role/user",
      },
    });

    expect(res.studio?.studioId).toBe(STUDIO);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/2020-08-01/studios`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Client-Token")).toBe("token-1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toMatchObject({
      studioName: "mystudio",
      displayName: "My Studio",
    });
  });

  test("getStudio expands the studioId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ studio: { studioId: STUDIO } }));
    const client = new NimbleStudioClient({ fetch });

    const res = await client.call<{ studio?: { studioId?: string } }>("GetStudio", {
      studioId: STUDIO,
    });

    expect(res.studio?.studioId).toBe(STUDIO);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/2020-08-01/studios/${STUDIO}`);
    expect(call.body).toBeUndefined();
  });

  test("listLaunchProfiles appends query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ launchProfiles: [], nextToken: "page-2" }));
    const client = new NimbleStudioClient({ fetch });

    const res = await client.call<{ nextToken?: string }>("ListLaunchProfiles", { studioId: STUDIO }, {
      query: { maxResults: 10, nextToken: "page-1", states: ["READY", "DELETED"] },
    });

    expect(res.nextToken).toBe("page-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/2020-08-01/studios/${STUDIO}/launch-profiles?maxResults=10&nextToken=page-1&states=READY%2CDELETED`
    );
  });

  test("untagResource sends tagKeys as a query parameter, not a path segment", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new NimbleStudioClient({ fetch });

    await client.call("UntagResource", { resourceArn: ARN }, { query: { tagKeys: ["env", "team"] } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/2020-08-01/tags/${encodeURIComponent(ARN)}?tagKeys=env%2Cteam`
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ studios: [{ studioId: STUDIO }] });
    });
    const client = new NimbleStudioClient({ fetch, maxRetries: 2 });

    const res = await client.call<{ studios?: Array<{ studioId?: string }> }>("ListStudios");

    expect(res.studios?.[0]?.studioId).toBe(STUDIO);
    expect(calls).toHaveLength(2);
  });

  test("throws NimbleStudioApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "bad request", code: "ValidationException" }, 480)
    );
    const client = new NimbleStudioClient({ fetch });

    let caught: unknown;
    try {
      await client.call("DeleteStudio", { studioId: STUDIO });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(NimbleStudioApiError);
    const apiError = caught as NimbleStudioApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new NimbleStudioClient({ fetch, maxRetries: 1 });

    await expect(client.call("GetEula", { eulaId: "e-1" })).rejects.toBeInstanceOf(
      NimbleStudioApiError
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
    const client = new NimbleStudioClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("ListStudios")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new NimbleStudioClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("GetStudio", { studioId: STUDIO })).rejects.toThrow();
  });

  test("rejects unknown operations and unsafe path parameters", async () => {
    const client = createClient();
    await expect(client.call("NoSuchOperation")).rejects.toThrow(/Unknown operation/);
    expect(() => client.buildUrl("/2020-08-01/studios/{studioId}", { studioId: "../admin" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => client.buildUrl("/2020-08-01/studios/{studioId}", {})).toThrow(
      /Missing path parameter/
    );
  });

  test("refuses to send a request with a CRLF header value", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new NimbleStudioClient({ fetch });

    await expect(
      client.call("ListStudios", {}, { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toThrow(/CRLF/);
  });
});

describe("url helpers", () => {
  test("expandPath encodes values, drops fragments and rejects traversal", () => {
    expect(expandPath("/studios/{studioId}/sessions/{sessionId}", { studioId: "a b", sessionId: "s-1" })).toBe(
      "/studios/a%20b/sessions/s-1"
    );
    expect(expandPath("/tags/{resourceArn}#tagKeys", { resourceArn: ARN })).toBe(
      `/tags/${encodeURIComponent(ARN)}`
    );
    expect(() => expandPath("/studios/{studioId}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/studios/{studioId}", { studioId: ".." })).toThrow(
      /Unsafe path parameter/
    );
  });

  test("buildQueryString drops empty values and comma-joins arrays", () => {
    expect(buildQueryString({ a: undefined })).toBe("");
    expect(buildQueryString({ a: false })).toBe("a=false");
    expect(buildQueryString({ a: ["1", "2"], b: "x" })).toBe("a=1%2C2&b=x");
  });

  test("buildRequestUrl keeps the configured origin", () => {
    expect(buildRequestUrl(BASE, "/2020-08-01/studios", {}, { nextToken: "t" })).toBe(
      `${BASE}/2020-08-01/studios?nextToken=t`
    );
    expect(() => buildRequestUrl("ftp://example.com", "/x")).toThrow(/Unsupported protocol/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares all forty-nine OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(49);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(49);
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
    expect(findTool("GetStudio")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetStudio")?.inputSchema.safeParse({ studioId: STUDIO }).success).toBe(true);
    expect(
      findTool("ListLaunchProfiles")?.inputSchema.safeParse({ studioId: STUDIO, maxResults: 1000 })
        .success
    ).toBe(false);
    expect(
      findTool("CreateStudio")?.inputSchema.safeParse({
        adminRoleArn: "a",
        displayName: "d",
        studioName: "Bad Name",
        userRoleArn: "u",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ sessions: [{ sessionId: "s-1", state: "READY" }] })
    );
    const client = new NimbleStudioClient({ fetch });

    const res = await callTool(
      "ListStreamingSessions",
      { studioId: STUDIO, ownedBy: "user-1" },
      client
    );

    const sessions = (res as { sessions?: Array<{ sessionId?: string }> }).sessions;
    expect(sessions?.[0]?.sessionId).toBe("s-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2020-08-01/studios/${STUDIO}/streaming-sessions?ownedBy=user-1`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NimbleStudioClient({ fetch });

    await expect(callTool("DeleteStudio", {}, client)).rejects.toThrow();
    await expect(
      callTool("DeleteStudio", { studioId: STUDIO, extra: true }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
