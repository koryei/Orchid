import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MediaStoreApiError,
  MediaStoreClient,
  SDK_ENDPOINTS,
  createClient,
  operationPath,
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

const BASE = "https://mediastore.us-east-1.amazonaws.com";

describe("MediaStoreClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new MediaStoreClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://mediastore.eu-west-1.amazonaws.com/"
    );
    expect(new MediaStoreClient({ baseUrl: "https://example.test/api/" }).buildUrl("/x")).toBe(
      "https://example.test/x"
    );
  });

  test("createContainer POSTs to the X-Amz-Target path with AWS JSON headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Container: { Name: "movies", Status: "ACTIVE", ARN: "arn:aws:mediastore:x" } })
    );
    const client = new MediaStoreClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createContainer({
      ContainerName: "movies",
      Tags: [{ Key: "env", Value: "test" }],
    });

    expect(res.Container?.Status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=MediaStore_20170901.CreateContainer`);
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Target")).toBe("MediaStore_20170901.CreateContainer");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ContainerName: "movies",
      Tags: [{ Key: "env", Value: "test" }],
    });
  });

  test("describeContainer omits undefined fields from the body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Container: { Name: "movies", Endpoint: "https://x.mediastore.amazonaws.com" } })
    );
    const client = new MediaStoreClient({ fetch });

    const res = await client.describeContainer({ ContainerName: "movies" });

    expect(res.Container?.Name).toBe("movies");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=MediaStore_20170901.DescribeContainer`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ContainerName: "movies" });
  });

  test("listContainers forwards pagination both in the body and as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Containers: [{ Name: "movies" }], NextToken: "tok-2" })
    );
    const client = new MediaStoreClient({ fetch });

    const res = await client.listContainers({ MaxResults: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=MediaStore_20170901.ListContainers`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ NextToken: "tok-1", MaxResults: 5 });
  });

  test("getContainerPolicy returns the stored policy document", async () => {
    const { fetch, calls } = mockFetch(() => json({ Policy: '{"Version":"2012-10-17"}' }));
    const client = new MediaStoreClient({ fetch });

    const res = await client.getContainerPolicy({ ContainerName: "movies" });

    expect(res.Policy).toBe('{"Version":"2012-10-17"}');
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=MediaStore_20170901.GetContainerPolicy`
    );
  });

  test("putCorsPolicy serialises the CORS rule list", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaStoreClient({ fetch });
    const policy = [{ AllowedOrigins: ["https://example.com"], AllowedHeaders: ["*"] }];

    await client.putCorsPolicy({ ContainerName: "movies", CorsPolicy: policy });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=MediaStore_20170901.PutCorsPolicy`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ContainerName: "movies",
      CorsPolicy: policy,
    });
  });

  test("untagResource sends the tag key list", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaStoreClient({ fetch });

    await client.untagResource({
      Resource: "arn:aws:mediastore:us-east-1:1:container/movies",
      TagKeys: ["priority", "type"],
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=MediaStore_20170901.UntagResource`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Resource: "arn:aws:mediastore:us-east-1:1:container/movies",
      TagKeys: ["priority", "type"],
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Containers: [{ Name: "movies" }] });
    });
    const client = new MediaStoreClient({ fetch, maxRetries: 2 });

    const res = await client.listContainers();

    expect(res.Containers).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("throws MediaStoreApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ContainerInUseException", Message: "not empty" }, 400)
    );
    const client = new MediaStoreClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteContainer({ ContainerName: "movies" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MediaStoreApiError);
    const apiError = caught as MediaStoreApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).Message).toBe("not empty");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MediaStoreClient({ fetch, maxRetries: 1 });

    await expect(
      client.deleteContainerPolicy({ ContainerName: "movies" })
    ).rejects.toBeInstanceOf(MediaStoreApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaStoreClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listContainers()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaStoreClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeContainer({ ContainerName: "movies" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });
});

describe("url helpers", () => {
  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: false })).toBe("/p?a=false");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("operationPath builds the AWS JSON target path", () => {
    expect(operationPath("CreateContainer")).toBe(
      "/#X-Amz-Target=MediaStore_20170901.CreateContainer"
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(21);
    expect(keys.has("POST /#X-Amz-Target=MediaStore_20170901.CreateContainer")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=MediaStore_20170901.ListTagsForResource")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=MediaStore_20170901.UntagResource")).toBe(true);
  });

  test("operationIds are unique and non-empty", () => {
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.method).toBe("POST");
    }
  });

  test("every SDK endpoint path resolves on the configured origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(new URL(client.buildUrl(endpoint.path)).origin).toBe(BASE);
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
    expect(findTool("CreateContainer")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateContainer")?.inputSchema.safeParse({ ContainerName: "movies" }).success
    ).toBe(true);
    expect(findTool("ListContainers")?.inputSchema.safeParse({ MaxResults: 0 }).success).toBe(false);
    expect(findTool("ListContainers")?.inputSchema.safeParse({ MaxResults: 10 }).success).toBe(true);
    expect(findTool("GetContainerPolicy")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("PutCorsPolicy")?.inputSchema.safeParse({ ContainerName: "movies", CorsPolicy: [] })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Container: { Name: "movies", Status: "ACTIVE" } })
    );
    const client = new MediaStoreClient({ fetch });

    const res = await callTool("DescribeContainer", { ContainerName: "movies" }, client);

    const container = (res as { Container?: { Status?: string } }).Container;
    expect(container?.Status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=MediaStore_20170901.DescribeContainer`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaStoreClient({ fetch });

    await expect(callTool("CreateContainer", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
