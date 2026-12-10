import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATIONS,
  RekognitionApiError,
  RekognitionClient,
  SDK_ENDPOINTS,
  TARGET_PATH_PREFIX,
  createClient,
  targetFor,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin, stableHash } from "../src/http";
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

const BASE = "https://rekognition.us-east-1.amazonaws.com";
const COLLECTION = "my-collection";

describe("RekognitionClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().origin).toBe(BASE);
    expect(new RekognitionClient({ region: "eu-west-1" }).origin).toBe(
      "https://rekognition.eu-west-1.amazonaws.com"
    );
  });

  test("createCollection POSTs the JSON-RPC body with the target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CollectionArn: "arn:aws:rekognition:us-east-1:123456789012:collection/my-collection" })
    );
    const client = new RekognitionClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createCollection({ CollectionId: COLLECTION });

    expect(res.CollectionArn).toContain("collection/my-collection");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("RekognitionService.CreateCollection");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ CollectionId: COLLECTION });
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.hash).toBe("#X-Amz-Target=RekognitionService.CreateCollection");
  });

  test("detectFaces forwards image bytes and attributes", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ FaceDetails: [{ Confidence: 99.1 }], OrientationCorrection: "ROTATE_0" })
    );
    const client = new RekognitionClient({ fetch });

    const res = await client.detectFaces({
      Image: { Bytes: "aGVsbG8=" },
      Attributes: ["DEFAULT", "ALL"],
    });

    expect(res.OrientationCorrection).toBe("ROTATE_0");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Image: { Bytes: "aGVsbG8=" },
      Attributes: ["DEFAULT", "ALL"],
    });
  });

  test("listFaces moves MaxResults and NextToken into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Faces: [{ FaceId: "f1" }], NextToken: "t2" }));
    const client = new RekognitionClient({ fetch });

    const res = await client.listFaces({ CollectionId: COLLECTION, MaxResults: 10, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ CollectionId: COLLECTION });
  });

  test("deleteFaces sends the face id list and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new RekognitionClient({ fetch });

    const res = await client.deleteFaces({ CollectionId: COLLECTION, FaceIds: ["a", "b"] });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("POST");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      CollectionId: COLLECTION,
      FaceIds: ["a", "b"],
    });
  });

  test("compareFaces returns similarity scores for matched faces", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ FaceMatches: [{ Similarity: 97.5, Face: { Confidence: 99.9 } }], UnmatchedFaces: [] })
    );
    const client = new RekognitionClient({ fetch });

    const res = await client.compareFaces({
      SourceImage: { S3Object: { Bucket: "b", Name: "src.jpg" } },
      TargetImage: { S3Object: { Bucket: "b", Name: "dst.jpg" } },
      SimilarityThreshold: 90,
    });

    expect((res.FaceMatches as Array<{ Similarity: number }>)[0]?.Similarity).toBe(97.5);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      SourceImage: { S3Object: { Bucket: "b", Name: "src.jpg" } },
      TargetImage: { S3Object: { Bucket: "b", Name: "dst.jpg" } },
      SimilarityThreshold: 90,
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ CollectionId: COLLECTION });
    });
    const client = new RekognitionClient({ fetch, maxRetries: 2 });

    const res = await client.describeCollection({ CollectionId: COLLECTION });

    expect(res.CollectionId).toBe(COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RekognitionClient({ fetch, maxRetries: 1 });

    await expect(client.listCollections()).rejects.toBeInstanceOf(RekognitionApiError);
    expect(calls).toHaveLength(2);
  });

  test("throws RekognitionApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new RekognitionClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteCollection({ CollectionId: COLLECTION });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RekognitionApiError);
    const apiError = caught as RekognitionApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("rejects unknown operations without hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RekognitionClient({ fetch });

    await expect(client.invoke("NotAnOperation", {})).rejects.toThrow(/Unknown operation/);
    expect(calls).toHaveLength(0);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RekognitionClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.detectLabels({ Image: { Bytes: "aGVsbG8=" } })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RekognitionClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getCelebrityInfo({ Id: "abc" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=RekognitionService.DetectFaces")).toBe(
      `${BASE}/#X-Amz-Target=RekognitionService.DetectFaces`
    );
  });

  test("path helpers encode segments and preserve fragments", () => {
    expect(fillPath("/a/{id}", { id: "../../admin" })).toBe("/a/..%2F..%2Fadmin");
    expect(() => fillPath("/a/{id}", {})).toThrow(/Missing required path parameter/);
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p#frag", { a: "1" })).toBe("/p?a=1#frag");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { keys: ["a", "b"] })).toBe("/p?keys=a&keys=b");
    expect(stableHash("{}")).toBe(stableHash("{}"));
    expect(stableHash("{}")).not.toBe(stableHash('{"a":1}'));
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one unique endpoint per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`${TARGET_PATH_PREFIX}${endpoint.operationId}`);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${targetFor(endpoint.operationId)}`);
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

  test("input schemas accept valid payloads and reject invalid ones", () => {
    const detectFaces = findTool("DetectFaces")?.inputSchema;
    expect(detectFaces?.safeParse({}).success).toBe(false);
    expect(detectFaces?.safeParse({ Image: { Bytes: "aGVsbG8=" } }).success).toBe(true);
    expect(detectFaces?.safeParse({ Image: { Bytes: "x" }, Bogus: 1 }).success).toBe(false);
    const listFaces = findTool("ListFaces")?.inputSchema;
    expect(listFaces?.safeParse({ CollectionId: COLLECTION, MaxResults: 5000 }).success).toBe(false);
    expect(listFaces?.safeParse({ CollectionId: COLLECTION, MaxResults: 10 }).success).toBe(true);
    expect(findTool("AssociateFaces")?.inputSchema.safeParse({ CollectionId: COLLECTION }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Tags: [{ Key: "Team", Value: "platform" }] })
    );
    const client = new RekognitionClient({ fetch });

    const res = await callTool(
      "ListTagsForResource",
      { ResourceArn: "arn:aws:rekognition:us-east-1:123456789012:collection/my-collection" },
      client
    );

    expect((res as { Tags?: Array<{ Value: string }> }).Tags?.[0]?.Value).toBe("platform");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("RekognitionService.ListTagsForResource");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RekognitionClient({ fetch });

    await expect(callTool("DetectFaces", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
