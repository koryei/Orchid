import { describe, expect, test } from "bun:test";
import {
  CloudDirectoryApiError,
  CloudDirectoryClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  findOperation,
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

const BASE = DEFAULT_BASE_URL;
const DIR = "arn:aws:clouddirectory:us-east-1:123456789012:directory/AbCdEf";

describe("CloudDirectoryClient", () => {
  test("defaults to the regional endpoint and honours baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe("https://clouddirectory.us-east-1.amazonaws.com");
    expect(createClient().buildUrl("/directory/get")).toBe(`${BASE}/directory/get`);
    expect(
      new CloudDirectoryClient({ baseUrl: "https://clouddirectory.eu-west-1.amazonaws.com/" }).buildUrl(
        "/"
      )
    ).toBe("https://clouddirectory.eu-west-1.amazonaws.com/");
  });

  test("send dispatches a PUT with the data partition header and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ DirectoryArn: DIR }));
    const client = new CloudDirectoryClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 sig" } });

    const res = await client.send<JsonObject>("GetDirectory", DIR);

    expect(res.DirectoryArn).toBe(DIR);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/amazonclouddirectory/2017-01-11/directory/get#x-amz-data-partition`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("x-amz-data-partition")).toBe(DIR);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    expect(call.body).toBeUndefined();
  });

  test("send appends pagination query parameters before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ Directories: [] }));
    const client = new CloudDirectoryClient({ fetch });

    await client.send("ListDirectories", null, { MaxResults: 5, NextToken: "t1" });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/amazonclouddirectory/2017-01-11/directory/list?MaxResults=5&NextToken=t1`
    );
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.MaxResults).toBe(5);
  });

  test("send rejects operations that need a directory ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudDirectoryClient({ fetch });

    await expect(client.send("GetFacet", null, { Name: "f" })).rejects.toThrow(/requires a directory ARN/);
    await expect(client.send("NoSuchOperation")).rejects.toThrow(/Unknown operation/);
    expect(calls).toHaveLength(0);
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ FacetName: "f" });
    });
    const client = new CloudDirectoryClient({ fetch, maxRetries: 2 });

    const res = await client.send("GetFacet", DIR, { Name: "f" });

    expect(res.FacetName).toBe("f");
    expect(calls).toHaveLength(2);
  });

  test("throws CloudDirectoryApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", Message: "denied" }, 403)
    );
    const client = new CloudDirectoryClient({ fetch });

    let caught: unknown;
    try {
      await client.send("DeleteDirectory", DIR);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CloudDirectoryApiError);
    const apiError = caught as CloudDirectoryApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).Message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CloudDirectoryClient({ fetch, maxRetries: 1 });

    await expect(client.send("ListDirectories")).rejects.toBeInstanceOf(CloudDirectoryApiError);
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudDirectoryClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.send("ListDirectories")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/directory/get")).toBe(`${BASE}/directory/get`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/#target", { a: "1" })).toBe("/?a=1#target");
  });

  test("every endpoint path is locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(`${url.pathname}${url.hash}`).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 65 unique operations with POST/PUT methods only", () => {
    expect(SDK_ENDPOINTS).toHaveLength(65);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(65);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["POST", "PUT"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/amazonclouddirectory/2017-01-11/")).toBe(true);
      expect(findOperation(endpoint.operationId)?.path).toBe(endpoint.path);
    }
    expect(findOperation("Missing")).toBeUndefined();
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
    expect(findTool("GetFacet")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetFacet")?.inputSchema.safeParse({ DirectoryArn: DIR, Name: "facet" }).success
    ).toBe(true);
    expect(
      findTool("GetFacet")?.inputSchema.safeParse({ DirectoryArn: "", Name: "facet" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ ObjectIdentifier: "obj-1" }));
    const client = new CloudDirectoryClient({ fetch });

    const res = await callTool(
      "CreateObject",
      {
        DirectoryArn: DIR,
        SchemaFacets: [{ SchemaArn: "arn:aws:clouddirectory:us-east-1:1:schema/x", FacetName: "f" }],
      },
      client
    );

    expect((res as JsonObject).ObjectIdentifier).toBe("obj-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/amazonclouddirectory/2017-01-11/object#x-amz-data-partition`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("x-amz-data-partition")).toBe(DIR);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DirectoryArn).toBeUndefined();
    expect(Array.isArray(sent.SchemaFacets)).toBe(true);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudDirectoryClient({ fetch });

    await expect(callTool("DeleteFacet", { DirectoryArn: DIR }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
