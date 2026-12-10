import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  EntitlementsApiError,
  EntitlementsClient,
  SDK_ENDPOINTS,
  createClient,
  endpointForRegion,
  splitTarget,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, collectAllEntitlements, findTool, listTools } from "../src/mcp";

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

const BASE = "https://entitlement.marketplace.us-east-1.amazonaws.com";
const TARGET_PATH = "/#X-Amz-Target=AWSMPEntitlementService.GetEntitlements";

const ENTITLEMENT = {
  ProductCode: "prod-1",
  Dimension: "SEATS",
  CustomerIdentifier: "cust-1",
  Value: { IntegerValue: 10 },
  ExpirationDate: "2030-01-01T00:00:00Z",
};

describe("EntitlementsClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(endpointForRegion("eu-west-2")).toBe(
      "https://entitlement.marketplace.eu-west-2.amazonaws.com"
    );
    expect(endpointForRegion("cn-north-1")).toBe(
      "https://entitlement.marketplace.cn-north-1.amazonaws.com.cn"
    );
    expect(new EntitlementsClient({ region: "ap-south-1" }).buildUrl("/")).toBe(
      "https://entitlement.marketplace.ap-south-1.amazonaws.com/"
    );
  });

  test("getEntitlements POSTs JSON to the target path with X-Amz-Target", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Entitlements: [ENTITLEMENT], NextToken: "next" })
    );
    const client = new EntitlementsClient({ fetch, headers: { "X-Amz-Security-Token": "sess" } });

    const res = await client.getEntitlements({
      ProductCode: "prod-1",
      Filter: { DIMENSION: ["SEATS"] },
      MaxResults: 50,
    });

    expect(res.NextToken).toBe("next");
    expect(res.Entitlements?.[0]?.Value?.IntegerValue).toBe(10);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSMPEntitlementService.GetEntitlements");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ProductCode).toBe("prod-1");
    expect(sent.MaxResults).toBe(50);
  });

  test("splitTarget separates the wire path from the target header value", () => {
    expect(splitTarget(TARGET_PATH)).toEqual({
      requestPath: "/",
      target: "AWSMPEntitlementService.GetEntitlements",
    });
    expect(splitTarget("/#Other")).toEqual({ requestPath: "/#Other" });
    expect(splitTarget("/plain")).toEqual({ requestPath: "/plain" });
    expect(createClient().requestUrl(TARGET_PATH)).toBe(`${BASE}/`);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1", b: 2 })).toBe("/p?a=1&b=2");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Entitlements: [ENTITLEMENT] });
    });
    const client = new EntitlementsClient({ fetch, maxRetries: 2 });

    const res = await client.getEntitlements({ ProductCode: "prod-1" });

    expect(res.Entitlements).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new EntitlementsClient({ fetch, maxRetries: 1 });

    await expect(client.getEntitlements({ ProductCode: "prod-1" })).rejects.toBeInstanceOf(
      EntitlementsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("surfaces each documented error response as EntitlementsApiError", async () => {
    for (const status of [400, 429, 500]) {
      const { fetch } = mockFetch(() => json({ message: `boom-${status}` }, status));
      const client = new EntitlementsClient({ fetch, maxRetries: 0 });
      let caught: unknown;
      try {
        await client.getEntitlements({ ProductCode: "prod-1" });
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(EntitlementsApiError);
      const apiError = caught as EntitlementsApiError;
      expect(apiError.status).toBe(status);
      expect((apiError.body as JsonObject).message).toBe(`boom-${status}`);
    }
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EntitlementsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getEntitlements({ ProductCode: "prod-1" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EntitlementsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getEntitlements({ ProductCode: "prod-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("iterateEntitlements follows NextToken across pages", async () => {
    const pages = [
      { Entitlements: [ENTITLEMENT], NextToken: "p2" },
      { Entitlements: [{ ...ENTITLEMENT, Dimension: "STORAGE" }] },
    ];
    let index = 0;
    const { fetch, calls } = mockFetch(() => {
      const page = pages[index] ?? {};
      index += 1;
      return json(page);
    });
    const client = new EntitlementsClient({ fetch });

    const seen: string[] = [];
    for await (const page of client.iterateEntitlements({ ProductCode: "prod-1" })) {
      for (const entry of page) {
        seen.push(entry.Dimension ?? "");
      }
    }

    expect(seen).toEqual(["SEATS", "STORAGE"]);
    expect(calls).toHaveLength(2);
    const second = JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject;
    expect(second.NextToken).toBe("p2");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the single documented POST operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint.method).toBe("POST");
    expect(endpoint.path).toBe(TARGET_PATH);
    expect(endpoint.operationId).toBe("GetEntitlements");
    const url = new URL(createClient().requestUrl(endpoint.path));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/");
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
    expect(listed).toHaveLength(1);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schema rejects invalid payloads", () => {
    const schema = findTool("GetEntitlements")?.inputSchema;
    expect(schema?.safeParse({}).success).toBe(false);
    expect(schema?.safeParse({ ProductCode: "" }).success).toBe(false);
    expect(schema?.safeParse({ ProductCode: "prod-1", NextToken: "  " }).success).toBe(false);
    expect(schema?.safeParse({ ProductCode: "prod-1", Filter: { DIMENSION: [] } }).success).toBe(
      false
    );
    expect(schema?.safeParse({ ProductCode: "prod-1", MaxResults: 1.5 }).success).toBe(false);
    expect(
      schema?.safeParse({
        ProductCode: "prod-1",
        Filter: { CUSTOMER_IDENTIFIER: ["cust-1"], DIMENSION: ["SEATS"] },
        MaxResults: 10,
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Entitlements: [ENTITLEMENT] }));
    const client = new EntitlementsClient({ fetch });

    const res = await callTool("GetEntitlements", { ProductCode: "prod-1" }, client);

    const entitlements = (res as { Entitlements?: Array<{ Dimension?: string }> }).Entitlements;
    expect(entitlements?.[0]?.Dimension).toBe("SEATS");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EntitlementsClient({ fetch });

    await expect(callTool("GetEntitlements", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("collectAllEntitlements flattens every page", async () => {
    const pages = [{ Entitlements: [ENTITLEMENT], NextToken: "p2" }, { Entitlements: [] }];
    let index = 0;
    const { fetch } = mockFetch(() => {
      const page = pages[index] ?? {};
      index += 1;
      return json(page);
    });
    const client = new EntitlementsClient({ fetch });

    const all = await collectAllEntitlements({ ProductCode: "prod-1" }, client);

    expect(all).toHaveLength(1);
    expect(all[0]?.CustomerIdentifier).toBe("cust-1");
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
