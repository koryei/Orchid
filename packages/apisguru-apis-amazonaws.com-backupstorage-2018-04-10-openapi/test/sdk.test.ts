import { describe, expect, test } from "bun:test";
import {
  BackupStorageApiError,
  BackupStorageClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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

const BASE = "https://backupstorage.us-east-1.amazonaws.com";

describe("BackupStorageClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/restore-jobs/j1/objects/list")).toBe(
      `${BASE}/restore-jobs/j1/objects/list`
    );
    expect(new BackupStorageClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://backupstorage.eu-west-1.amazonaws.com/"
    );
  });

  test("deleteObject sends DELETE to the encoded object path without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new BackupStorageClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    await client.deleteObject({ jobId: "job 1", objectName: "a/b.bin" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/backup-jobs/job%201/object/a%2Fb.bin`);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("startObject sends the JSON body with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ UploadId: "up-1" }));
    const client = new BackupStorageClient({ fetch });

    const res = await client.startObject({
      jobId: "job-1",
      objectName: "obj-1",
      ThrowOnDuplicate: true,
    });

    expect(res.UploadId).toBe("up-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ThrowOnDuplicate: true });
  });

  test("listObjects puts filters and pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ ObjectList: [], NextToken: "t2" }));
    const client = new BackupStorageClient({ fetch });

    const res = await client.listObjects({
      jobId: "job-1",
      startingObjectName: "a",
      maxResults: 5,
      nextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/restore-jobs/job-1/objects/list?starting-object-name=a&max-results=5&next-token=t1`
    );
  });

  test("putChunk keeps the selector fragment after the query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ChunkChecksum: "cs", ChunkChecksumAlgorithm: "SHA256" })
    );
    const client = new BackupStorageClient({ fetch });

    const res = await client.putChunk({
      jobId: "job-1",
      uploadId: "up-1",
      chunkIndex: 0,
      length: 3,
      checksum: "abc",
      checksumAlgorithm: "SHA256",
      Data: "aGVsbG8=",
    });

    expect(res.ChunkChecksumAlgorithm).toBe("SHA256");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/backup-jobs/job-1/chunk/up-1/0?length=3&checksum=abc&checksum-algorithm=SHA256#length&checksum&checksum-algorithm`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Data: "aGVsbG8=" });
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ MetadataBlob: "bWV0YQ==" });
    });
    const client = new BackupStorageClient({ fetch, maxRetries: 2 });

    const res = await client.getObjectMetadata({ jobId: "job-1", objectToken: "tok" });

    expect(res.MetadataBlob).toBe("bWV0YQ==");
    expect(calls).toHaveLength(2);
  });

  test("throws BackupStorageApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "IllegalArgumentException", message: "bad input" }, 400)
    );
    const client = new BackupStorageClient({ fetch });

    let caught: unknown;
    try {
      await client.getChunk({ jobId: "job-1", chunkToken: "tok" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BackupStorageApiError);
    const apiError = caught as BackupStorageApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new BackupStorageClient({ fetch, maxRetries: 1 });

    await expect(
      client.putObject({ jobId: "job-1", objectName: "obj", InlineChunk: "ZGF0YQ==" })
    ).rejects.toBeInstanceOf(BackupStorageApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BackupStorageClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.notifyObjectComplete({
      jobId: "job-1",
      uploadId: "up-1",
      checksum: "abc",
      checksumAlgorithm: "SUMMARY",
    })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/restore-jobs/j/objects/list")).toBe(
      `${BASE}/restore-jobs/j/objects/list`
    );
  });

  test("fillPath encodes every parameter and rejects missing values", () => {
    expect(fillPath("/a/{x}/b/{y}", { x: "one two", y: 3 })).toBe("/a/one%20two/b/3");
    expect(() => fillPath("/a/{x}", {})).toThrow(/Missing required path parameter/);
    expect(() => fillPath("/a/{x}", { x: "" })).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and keeps fragments last", () => {
    expect(appendQuery("/p#f", { a: undefined })).toBe("/p#f");
    expect(appendQuery("/p#f", { a: "1" })).toBe("/p?a=1#f");
    expect(appendQuery("/p?x=0#f", { a: 1 })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/plain", { a: true })).toBe("/plain?a=true");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 9 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(9);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, {
        jobId: "j",
        objectName: "o",
        objectToken: "o",
        chunkToken: "c",
        uploadId: "u",
        chunkIndex: 0,
      });
      const url = new URL(client.buildUrl(filled));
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
    expect(findTool("DeleteObject")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DeleteObject")?.inputSchema.safeParse({ jobId: "j", objectName: "o" }).success
    ).toBe(true);
    expect(findTool("PutChunk")?.inputSchema.safeParse({ jobId: "j" }).success).toBe(false);
    expect(findTool("ListObjects")?.inputSchema.safeParse({ jobId: "j", maxResults: 500 }).success)
      .toBe(false);
    expect(
      findTool("ListObjects")?.inputSchema.safeParse({
        jobId: "j",
        createdBefore: "2024-01-01T00:00:00Z",
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ChunkList: [{ Index: 0, ChunkToken: "ct" }], NextToken: "n" })
    );
    const client = new BackupStorageClient({ fetch });

    const res = await callTool("ListChunks", { jobId: "j", objectToken: "o", maxResults: 2 }, client);

    const out = res as { ChunkList: Array<{ ChunkToken: string }> };
    expect(out.ChunkList[0]?.ChunkToken).toBe("ct");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/restore-jobs/j/chunks/o/list?max-results=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BackupStorageClient({ fetch });

    await expect(callTool("PutObject", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
