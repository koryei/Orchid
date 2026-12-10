import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OpenSearchServerlessApiError,
  OpenSearchServerlessClient,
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

const BASE = "https://aoss.us-east-1.amazonaws.com";
const ARN = "arn:aws:aoss:us-east-1:123456789012:collection/abc123";
const TARGET = (op: string): string => `/#X-Amz-Target=OpenSearchServerless.${op}`;
const TARGET_WITH_QUERY = (op: string, qs: string): string =>
  `/?${qs}#X-Amz-Target=OpenSearchServerless.${op}`;

describe("OpenSearchServerlessClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new OpenSearchServerlessClient({ region: "eu-west-1" }).origin).toBe(
      "https://aoss.eu-west-1.amazonaws.com"
    );
  });

  test("listCollections POSTs to its target with pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ collectionSummaries: [], nextToken: "t2" }));
    const client = new OpenSearchServerlessClient({ fetch });

    const res = await client.listCollections(
      { collectionFilters: { status: "ACTIVE" } },
      { maxResults: 5, nextToken: "t1" }
    );

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}${TARGET_WITH_QUERY("ListCollections", "maxResults=5&nextToken=t1")}`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("OpenSearchServerless.ListCollections");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ collectionFilters: { status: "ACTIVE" } });
  });

  test("getAccountSettings sends an empty JSON object body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ accountSettingsDetail: { capacityLimits: { maxIndexingCapacityInOCU: 4 } } })
    );
    const client = new OpenSearchServerlessClient({ fetch });

    const res = await client.getAccountSettings();

    expect((res.accountSettingsDetail as JsonObject).capacityLimits).toEqual({
      maxIndexingCapacityInOCU: 4,
    });
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET("GetAccountSettings")}`);
    expect(call.body).toBe("{}");
  });

  test("createCollection forwards the request body verbatim", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ createCollectionDetail: { id: "abc123", status: "CREATING" } })
    );
    const client = new OpenSearchServerlessClient({ fetch });

    const res = await client.createCollection({ name: "prod-search", type: "SEARCH" });

    expect((res.createCollectionDetail as JsonObject).status).toBe("CREATING");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      name: "prod-search",
      type: "SEARCH",
    });
  });

  test("listAccessPolicies keeps pagination in the query and type in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessPolicySummaries: [] }));
    const client = new OpenSearchServerlessClient({ fetch });

    await client.listAccessPolicies({ type: "data" }, { maxResults: 20 });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}${TARGET_WITH_QUERY("ListAccessPolicies", "maxResults=20")}`
    );
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ type: "data" });
  });

  test("untagResource sends tag keys in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OpenSearchServerlessClient({ fetch });

    await client.untagResource({ resourceArn: ARN, tagKeys: ["a", "b"] });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET("UntagResource")}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ resourceArn: ARN, tagKeys: ["a", "b"] });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ collectionDetails: [] });
    });
    const client = new OpenSearchServerlessClient({ fetch, maxRetries: 2 });

    const res = await client.batchGetCollection({ ids: ["abc123"] });

    expect(res.collectionDetails).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws OpenSearchServerlessApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OpenSearchServerlessClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteCollection({ id: "abc123" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OpenSearchServerlessApiError);
    const apiError = caught as OpenSearchServerlessApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new OpenSearchServerlessClient({ fetch, maxRetries: 1 });

    await expect(client.getPoliciesStats()).rejects.toBeInstanceOf(OpenSearchServerlessApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OpenSearchServerlessClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getAccessPolicy({ name: "pol-1", type: "data" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OpenSearchServerlessClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.createCollection({ name: "prod-search" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 31 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(31);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=OpenSearchServerless.")).toBe(true);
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
    expect(findTool("GetSecurityConfig")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetSecurityConfig")?.inputSchema.safeParse({ id: "saml/1/OKTA" }).success).toBe(
      true
    );
    expect(findTool("ListCollections")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("BatchGetCollection")?.inputSchema.safeParse({ ids: ["AB"] }).success).toBe(
      false
    );
    expect(
      findTool("GetAccessPolicy")?.inputSchema.safeParse({ name: "p", type: "data" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [{ key: "team", value: "obs" }] }));
    const client = new OpenSearchServerlessClient({ fetch });

    const res = (await callTool("ListTagsForResource", { resourceArn: ARN }, client)) as {
      tags?: Array<{ key: string; value: string }>;
    };

    expect(res.tags?.[0]?.key).toBe("team");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}${TARGET("ListTagsForResource")}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ resourceArn: ARN });
  });

  test("handler omits undefined optional fields from the body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OpenSearchServerlessClient({ fetch });

    await callTool("CreateCollection", { name: "prod-search" }, client);

    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ name: "prod-search" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OpenSearchServerlessClient({ fetch });

    await expect(callTool("GetSecurityConfig", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
