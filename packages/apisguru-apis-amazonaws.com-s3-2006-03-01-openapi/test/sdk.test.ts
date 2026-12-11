import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { S3Client, S3Error, SDK_ENDPOINTS, buildPath, buildUrl, createClient, pathParamNames, splitPath, subresources } from "../src/client";
import { MCP_TOOLS, createMcpServer, listTools } from "../src/mcp";

const SPEC = path.join(process.cwd(), "specs", "valid", "apisguru-apis-amazonaws.com-s3-2006-03-01-openapi.json");
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface Captured {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

function mockClient(status = 200, responseBody = "<ok/>"): { client: S3Client; calls: Captured[] } {
  const calls: Captured[] = [];
  const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const request = input instanceof Request ? input : new Request(input, init);
    calls.push({
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers),
      body: init?.body ? String(init.body) : undefined,
    });
    return new Response(responseBody, { status, headers: { "content-type": "text/xml", etag: "abc123" } });
  }) as typeof fetch;
  return { client: new S3Client({ baseUrl: "https://s3.us-east-1.amazonaws.com", fetch: fakeFetch }), calls };
}

function specEndpoints(): Array<{ method: string; path: string; operationId: string }> {
  const doc = JSON.parse(readFileSync(SPEC, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const out: Array<{ method: string; path: string; operationId: string }> = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op) out.push({ method: m.toUpperCase(), path: p, operationId: op.operationId ?? `${m}_${p}` });
    }
  }
  return out;
}

describe("SDK_ENDPOINTS manifest", () => {
  test("covers 100% of the OpenAPI operations with no duplicates", () => {
    const spec = specEndpoints();
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const missing = spec.filter((e) => !sdkKeys.has(`${e.method} ${e.path}`));
    expect(missing).toEqual([]);
    expect(SDK_ENDPOINTS.length).toBe(spec.length);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
    const specIds = new Set(spec.map((e) => e.operationId));
    for (const endpoint of SDK_ENDPOINTS) expect(specIds.has(endpoint.operationId)).toBe(true);
  });

  test("splits path templates from S3 subresource fragments", () => {
    expect(splitPath("/{Bucket}/{Key}#uploadId")).toEqual({ template: "/{Bucket}/{Key}", fragment: "uploadId" });
    expect(splitPath("/{Bucket}")).toEqual({ template: "/{Bucket}", fragment: "" });
    expect(pathParamNames("/{Bucket}/{Key}#acl")).toEqual(["Bucket", "Key"]);
  });

  test("classifies subresources as query or header members", () => {
    const members = subresources("/{Bucket}/{Key}#x-amz-copy-source&partNumber&uploadId");
    expect(members.map((m) => m.name)).toEqual(["x-amz-copy-source", "partNumber", "uploadId"]);
    expect(members.map((m) => m.header)).toEqual([true, false, false]);
    expect(subresources("/{Bucket}#list-type=2")).toEqual([{ name: "list-type", value: "2", header: false }]);
  });

  test("builds URLs with encoded path params, subresources and query strings", () => {
    const endpoint = SDK_ENDPOINTS.find((e) => e.operationId === "ListParts");
    if (!endpoint) throw new Error("ListParts endpoint missing");
    const url = buildUrl("https://s3.amazonaws.com", endpoint, {
      pathParams: { Bucket: "my-bucket", Key: "dir/report 1.xml" },
      query: { "max-parts": 5, "part-number-marker": undefined },
    });
    expect(url.toString()).toBe("https://s3.amazonaws.com/my-bucket/dir/report%201.xml?uploadId&max-parts=5");
    expect(buildPath("/{Bucket}/{Key}", { Bucket: "b", Key: "a/b" })).toBe("/b/a/b");
    expect(() => buildPath("/{Bucket}/{Key}", { Bucket: "b" })).toThrow("Missing path parameter: Key");
  });
});

describe("S3Client mock HTTP behaviour", () => {
  test("PUT PutObject sends body and headers", async () => {
    const { client, calls } = mockClient(200, "<PutObjectResult/>");
    const result = await client.put("PutObject", {
      pathParams: { Bucket: "demo", Key: "hello.txt" },
      headers: { "content-type": "text/plain" },
      body: "hello world",
    });
    expect(result.status).toBe(200);
    expect(result.operationId).toBe("PutObject");
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://s3.us-east-1.amazonaws.com/demo/hello.txt");
    expect(calls[0]?.body).toBe("hello world");
    expect(calls[0]?.headers["content-type"]).toBe("text/plain");
  });

  test("GET GetObject surfaces response headers and body", async () => {
    const { client, calls } = mockClient(200, "<GetObjectOutput/>");
    const result = await client.get("GetObject", { pathParams: { Bucket: "demo", Key: "a/b.json" } });
    expect(calls[0]?.method).toBe("GET");
    expect(result.headers.etag).toBe("abc123");
    expect(result.body).toBe("<GetObjectOutput/>");
    expect(result.ok).toBe(true);
  });

  test("DELETE DeleteBucket handles an empty 204 response", async () => {
    const { client, calls } = mockClient(204, "");
    const result = await client.del("DeleteBucket", { pathParams: { Bucket: "demo" } });
    expect(calls[0]?.url).toBe("https://s3.us-east-1.amazonaws.com/demo");
    expect(result.status).toBe(204);
    expect(result.body).toBe("");
  });

  test("HEAD HeadBucket returns metadata only", async () => {
    const { client, calls } = mockClient(200, "");
    const result = await client.head("HeadBucket", { pathParams: { Bucket: "demo" } });
    expect(calls[0]?.method).toBe("HEAD");
    expect(result.status).toBe(200);
  });

  test("callOrThrow raises S3Error for 4xx responses", async () => {
    const { client } = mockClient(404, "<Error><Code>NoSuchKey</Code></Error>");
    const error = await client
      .callOrThrow("GetObject", { pathParams: { Bucket: "demo", Key: "missing" } })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(S3Error);
    if (error instanceof S3Error) {
      expect(error.status).toBe(404);
      expect(error.operationId).toBe("GetObject");
      expect(error.body).toContain("NoSuchKey");
    }
  });

  test("CopyObject sends x-amz-copy-source as a header", async () => {
    const { client, calls } = mockClient(200, "<CopyObjectResult/>");
    await client.put("CopyObject", {
      pathParams: { Bucket: "dest", Key: "target.txt" },
      headers: { "x-amz-copy-source": "/src/original.txt" },
    });
    expect(calls[0]?.headers["x-amz-copy-source"]).toBe("/src/original.txt");
    expect(calls[0]?.url).toBe("https://s3.us-east-1.amazonaws.com/dest/target.txt");
  });

  test("createClient defaults to the S3 base URL", () => {
    const client = createClient();
    expect(client.baseUrl).toBe("https://s3.amazonaws.com");
    expect(client.url("ListBuckets").toString()).toBe("https://s3.amazonaws.com/");
  });

  test("aborts requests through AbortSignal", async () => {
    const controller = new AbortController();
    const { client } = mockClient();
    controller.abort();
    const outcome = await client
      .get("ListBuckets", { signal: controller.signal })
      .then(() => "resolved")
      .catch(() => "aborted");
    expect(outcome).toBe("aborted");
  });
});

describe("MCP tool surface", () => {
  test("exposes one strict Zod tool per endpoint with an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.method).toBe("string");
      expect(typeof tool.path).toBe("string");
    }
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of specEndpoints()) expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
  });

  test("rejects invalid input through the Zod schema", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "GetObject");
    if (!tool) throw new Error("GetObject tool missing");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ bucket: "b", key: "k" }).success).toBe(true);
  });

  test("handler performs a real request through the injected client", async () => {
    const { client, calls } = mockClient(200, "<ListBucketResult/>");
    const server = createMcpServer({ client });
    const result = await server.callTool("ListObjectsV2", { bucket: "demo", query: { prefix: "img/" } });
    expect(calls.length).toBe(1);
    expect(calls[0]?.url).toBe("https://s3.us-east-1.amazonaws.com/demo?list-type=2&prefix=img%2F");
    expect(result.body).toBe("<ListBucketResult/>");
  });

  test("handler maps header subresources from tool input", async () => {
    const { client, calls } = mockClient(200, "<CopyObjectResult/>");
    const server = createMcpServer({ client });
    await server.callTool("CopyObject", {
      bucket: "dest",
      key: "target.txt",
      xAmzCopySource: "/src/original.txt",
    });
    expect(calls[0]?.headers["x-amz-copy-source"]).toBe("/src/original.txt");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools fail loudly", async () => {
    const { client } = mockClient();
    const server = createMcpServer({ client });
    await expect(server.callTool("Nope", {})).rejects.toThrow("Unknown MCP tool: Nope");
  });

  test("listTools describes every tool", () => {
    const described = listTools();
    expect(described.length).toBe(MCP_TOOLS.length);
    for (const descriptor of described) expect(descriptor.description.length).toBeGreaterThan(0);
  });
});
