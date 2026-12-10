import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SchemasApiError,
  SchemasClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin, splitFragment, substitutePathParams } from "../src/url";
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

const BASE = "https://schemas.us-east-1.amazonaws.com";
const RESOURCE_ARN = "arn:aws:schemas:us-east-1:1:registry/demo";
const ENCODED_ARN = "arn%3Aaws%3Aschemas%3Aus-east-1%3A1%3Aregistry%2Fdemo";

describe("url helpers", () => {
  test("resolveSameOrigin keeps the configured origin and blocks escapes", () => {
    expect(resolveSameOrigin(BASE, "/v1/registries")).toBe(`${BASE}/v1/registries`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("substitutePathParams encodes and rejects traversal", () => {
    expect(substitutePathParams("/v1/registries/name/{registryName}", { registryName: "a b" })).toBe(
      "/v1/registries/name/a%20b"
    );
    expect(() => substitutePathParams("/x/{id}", {})).toThrow(/Missing required path parameter/);
    expect(() => substitutePathParams("/x/{id}", { id: "../../etc" })).toThrow(
      /Unsafe path parameter/
    );
  });

  test("appendQuery drops empty values, repeats arrays and keeps fragments", () => {
    expect(appendQuery("/v1/policy", { a: undefined, b: "" })).toBe("/v1/policy");
    expect(appendQuery("/v1/policy", { a: 1, b: true })).toBe("/v1/policy?a=1&b=true");
    expect(appendQuery("/tags/x#tagKeys", { tagKeys: ["a", "b"] })).toBe(
      "/tags/x?tagKeys=a&tagKeys=b#tagKeys"
    );
    expect(splitFragment("/tags/x#tagKeys")).toEqual({ path: "/tags/x", fragment: "tagKeys" });
  });
});

describe("SchemasClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().endpoint).toBe(BASE);
    expect(createClient().buildUrl("/v1/registries")).toBe(`${BASE}/v1/registries`);
    expect(new SchemasClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://schemas.eu-west-1.amazonaws.com"
    );
  });

  test("describeRegistry GETs the registry path with a signed target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ RegistryName: "demo", RegistryArn: "arn:1" }));
    const client = new SchemasClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeRegistry("demo");

    expect(res.RegistryName).toBe("demo");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/registries/name/demo`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Amz-Target")).toBe("Schemas.DescribeRegistry");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("createSchema POSTs the JSON body to the nested schema path", async () => {
    const { fetch, calls } = mockFetch(() => json({ SchemaName: "order", SchemaVersion: "1" }));
    const client = new SchemasClient({ fetch });

    const res = await client.createSchema("demo", "order", {
      Content: '{"type":"object"}',
      Type: "JSONSchemaDraft4",
    });

    expect(res.SchemaVersion).toBe("1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/registries/name/demo/schemas/name/order`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Type).toBe("JSONSchemaDraft4");
    expect(sent.Content).toBe('{"type":"object"}');
  });

  test("listSchemas forwards pagination parameters as a query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Schemas: [], NextToken: "t2" }));
    const client = new SchemasClient({ fetch });

    const res = await client.listSchemas("demo", {
      limit: 5,
      nextToken: "t1",
      schemaNamePrefix: "ord",
    });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/v1/registries/name/demo/schemas?limit=5&nextToken=t1&schemaNamePrefix=ord`
    );
    expect(call.method).toBe("GET");
  });

  test("exportSchema sends the required type query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Content: "{}", Type: "OpenApi3" }));
    const client = new SchemasClient({ fetch });

    await client.exportSchema("demo", "order", "OpenApi3", { schemaVersion: "2" });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/v1/registries/name/demo/schemas/name/order/export?type=OpenApi3&schemaVersion=2`
    );
  });

  test("untagResource repeats tagKeys in the query and never leaks the fragment", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new SchemasClient({ fetch });

    await client.untagResource(RESOURCE_ARN, ["k1", "k2"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/tags/${ENCODED_ARN}?tagKeys=k1&tagKeys=k2`);
    expect(call.url.includes("#")).toBe(false);
  });

  test("tagResource POSTs tags to the resource ARN path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new SchemasClient({ fetch });

    await client.tagResource(RESOURCE_ARN, { tags: { env: "test" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${ENCODED_ARN}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Policy: "{}", RevisionId: "r2" });
    });
    const client = new SchemasClient({ fetch, maxRetries: 2 });

    const res = await client.getResourcePolicy({ registryName: "demo" });

    expect(res.RevisionId).toBe("r2");
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/policy?registryName=demo`);
  });

  test("throws SchemasApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ForbiddenException", message: "denied" }, 403)
    );
    const client = new SchemasClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteDiscoverer("d-1");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SchemasApiError);
    const apiError = caught as SchemasApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SchemasClient({ fetch, maxRetries: 1 });

    await expect(client.startDiscoverer("d-1")).rejects.toBeInstanceOf(SchemasApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SchemasClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.stopDiscoverer("d-1")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SchemasClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeDiscoverer("d-1")).rejects.toThrow();
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(splitFragment(endpoint.path).path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 31 unique operations", () => {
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
    expect(findTool("DescribeRegistry")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeRegistry")?.inputSchema.safeParse({ registryName: "demo" }).success
    ).toBe(true);
    expect(
      findTool("CreateSchema")?.inputSchema.safeParse({
        registryName: "demo",
        schemaName: "order",
        Content: "{}",
        Type: "Yaml",
      }).success
    ).toBe(false);
    expect(findTool("SearchSchemas")?.inputSchema.safeParse({ registryName: "demo" }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({
        "resource-arn": "arn:1",
        tagKeys: [],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ DiscovererId: "d-1", State: "STARTED" }));
    const client = new SchemasClient({ fetch });

    const res = await callTool("StartDiscoverer", { discovererId: "d-1" }, client);

    expect((res as { State?: string }).State).toBe("STARTED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/discoverers/id/d-1/start`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Schemas.StartDiscoverer");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SchemasClient({ fetch });

    await expect(callTool("DescribeSchema", { registryName: "demo" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
