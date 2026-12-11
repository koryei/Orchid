import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TwinMakerApiError,
  TwinMakerClient,
  appendQuery,
  createClient,
  resolveSameOrigin,
  segment,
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

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

function parseBody(call: RecordedCall): JsonObject {
  return JSON.parse(call.body ?? "{}") as JsonObject;
}

const BASE = "https://iottwinmaker.us-east-1.amazonaws.com";

describe("TwinMakerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new TwinMakerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://iottwinmaker.eu-west-1.amazonaws.com/"
    );
  });

  test("createEntity POSTs JSON to the workspace entity collection", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ entityId: "e-1", arn: "arn:entity", state: "ACTIVE" })
    );
    const client = new TwinMakerClient({ fetch, headers: { Authorization: "AWS4 sig" } });

    const res = await client.createEntity("ws-1", {
      entityName: "Boiler 1",
      description: "demo",
      tags: { env: "prod" },
    });

    expect(res.entityId).toBe("e-1");
    expect(res.state).toBe("ACTIVE");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workspaces/ws-1/entities`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4 sig");
    expect(parseBody(call).entityName).toBe("Boiler 1");
  });

  test("getEntity issues a GET with no request body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ entityId: "e-9", entityName: "Pump", workspaceId: "ws-1" })
    );
    const client = new TwinMakerClient({ fetch });

    const res = await client.getEntity("ws-1", "e-9");

    expect(res.entityName).toBe("Pump");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/workspaces/ws-1/entities/e-9`);
    expect(call.body).toBeUndefined();
  });

  test("deleteEntity forwards isRecursive as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ state: "DELETING" }));
    const client = new TwinMakerClient({ fetch });

    const res = await client.deleteEntity("ws-1", "e-9", { isRecursive: true });

    expect(res.state).toBe("DELETING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/workspaces/ws-1/entities/e-9?isRecursive=true`);
  });

  test("listWorkspaces keeps pagination on the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ workspaceSummaries: [{ workspaceId: "ws-1" }], nextToken: "n2" })
    );
    const client = new TwinMakerClient({ fetch });

    const res = await client.listWorkspaces({}, { maxResults: "5", nextToken: "n1" });

    expect(res.nextToken).toBe("n2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workspaces-list?maxResults=5&nextToken=n1`);
    expect(call.method).toBe("POST");
  });

  test("untagResource encodes repeated tagKeys and keeps the literal path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TwinMakerClient({ fetch });

    await client.untagResource({ resourceARN: "arn:aws:iottwinmaker:r", tagKeys: ["a", "b"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags?resourceARN=arn%3Aaws%3Aiottwinmaker%3Ar&tagKeys=a&tagKeys=b#resourceARN&tagKeys`
    );
    expect(call.body).toBeUndefined();
  });

  test("updatePricingPlan sends the pricing mode", async () => {
    const { fetch, calls } = mockFetch(() => json({ currentPricingPlan: { pricingMode: "BASIC" } }));
    const client = new TwinMakerClient({ fetch });

    const res = await client.updatePricingPlan({ pricingMode: "BASIC" });

    expect(res.currentPricingPlan).toEqual({ pricingMode: "BASIC" });
    expect(parseBody(callAt(calls, 0))).toEqual({ pricingMode: "BASIC" });
    expect(callAt(calls, 0).url).toBe(`${BASE}/pricingplan`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ workspaceId: "ws-1" });
    });
    const client = new TwinMakerClient({ fetch, maxRetries: 2 });

    const res = await client.getWorkspace("ws-1");

    expect(res.workspaceId).toBe("ws-1");
    expect(calls).toHaveLength(2);
  });

  test("throws TwinMakerApiError with the parsed body on a 482 resource-not-found", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "gone" }, 482)
    );
    const client = new TwinMakerClient({ fetch });

    let caught: unknown;
    try {
      await client.getScene("ws-1", "missing");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TwinMakerApiError);
    const apiError = caught as TwinMakerApiError;
    expect(apiError.status).toBe(482);
    expect((apiError.body as JsonObject).message).toBe("gone");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new TwinMakerClient({ fetch, maxRetries: 1 });

    await expect(client.deleteWorkspace("ws-1")).rejects.toBeInstanceOf(TwinMakerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TwinMakerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getPricingPlan()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getWorkspace("ws-1")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/pricingplan")).toBe(`${BASE}/pricingplan`);
  });

  test("segment percent-encodes path parameters and rejects empty ones", () => {
    expect(segment("a/b")).toBe("a%2Fb");
    expect(() => segment("..")).toThrow(/dot segment/);
    expect(() => segment("")).toThrow(/must not be empty/);
  });

  test("appendQuery preserves the fragment and expands arrays", () => {
    expect(appendQuery("/tags#frag", { a: undefined })).toBe("/tags#frag");
    expect(appendQuery("/tags#frag", { a: "1" })).toBe("/tags?a=1#frag");
    expect(appendQuery("/tags?x=0#frag", { k: ["1", "2"] })).toBe("/tags?x=0&k=1&k=2#frag");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 34 unique operations covering every spec path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(34);
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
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
    expect(findTool("GetEntity")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetEntity")?.inputSchema.safeParse({ workspaceId: "ws", entityId: "e" }).success
    ).toBe(true);
    expect(findTool("UpdatePricingPlan")?.inputSchema.safeParse({ pricingMode: "FREE" }).success).toBe(
      false
    );
    expect(findTool("UpdatePricingPlan")?.inputSchema.safeParse({ pricingMode: "BASIC" }).success).toBe(
      true
    );
    expect(findTool("TagResource")?.inputSchema.safeParse({ resourceARN: "arn:r" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ sceneId: "s-3", contentLocation: "s3://b/c" }));
    const client = new TwinMakerClient({ fetch });

    const res = await callTool("GetScene", { workspaceId: "ws-1", sceneId: "s-3" }, client);

    expect((res as JsonObject).sceneId).toBe("s-3");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workspaces/ws-1/scenes/s-3`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TwinMakerClient({ fetch });

    await expect(callTool("GetEntity", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
