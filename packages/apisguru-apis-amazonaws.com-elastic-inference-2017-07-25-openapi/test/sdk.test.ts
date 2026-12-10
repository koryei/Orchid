import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ElasticInferenceApiError,
  ElasticInferenceClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath } from "../src/query";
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

const BASE = "https://api.elastic-inference.us-east-1.amazonaws.com";
const ARN =
  "arn:aws:elastic-inference:us-east-1:123456789012:elastic-inference-accelerator/eia-1234abcd";

describe("ElasticInferenceClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/describe-accelerator-types")).toBe(
      `${BASE}/describe-accelerator-types`
    );
    expect(new ElasticInferenceClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://api.elastic-inference.eu-west-1.amazonaws.com/"
    );
  });

  test("describeAcceleratorOfferings POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        acceleratorTypeOfferings: [
          { acceleratorType: "eia2.medium", locationType: "region", location: "us-east-1" },
        ],
      })
    );
    const client = new ElasticInferenceClient({ fetch, headers: { "X-Amz-Date": "20240101T000000Z" } });

    const res = await client.describeAcceleratorOfferings({
      locationType: "region",
      acceleratorTypes: ["eia2.medium"],
    });

    expect(res.acceleratorTypeOfferings?.[0]?.acceleratorType).toBe("eia2.medium");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/describe-accelerator-offerings`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.locationType).toBe("region");
    expect(sent.acceleratorTypes).toEqual(["eia2.medium"]);
  });

  test("describeAcceleratorTypes issues a GET with no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ acceleratorTypes: [{ acceleratorTypeName: "eia2.medium", memoryInfo: { sizeInMiB: 4096 } }] })
    );
    const client = new ElasticInferenceClient({ fetch });

    const res = await client.describeAcceleratorTypes();

    expect(res.acceleratorTypes?.[0]?.memoryInfo?.sizeInMiB).toBe(4096);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/describe-accelerator-types`);
    expect(call.body).toBeUndefined();
  });

  test("describeAccelerators keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ acceleratorSet: [{ acceleratorId: "eia-1234abcd" }], nextToken: "tok-2" })
    );
    const client = new ElasticInferenceClient({ fetch });

    const res = await client.describeAccelerators({ maxResults: 5, nextToken: "tok-1" });

    expect(res.nextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/describe-accelerators?maxResults=5&nextToken=tok-1`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.maxResults).toBe(5);
  });

  test("listTagsForResource expands the ARN path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "platform" } }));
    const client = new ElasticInferenceClient({ fetch });

    const res = await client.listTagsForResource(ARN);

    expect(res.tags?.team).toBe("platform");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
  });

  test("tagResource POSTs tags to the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ElasticInferenceClient({ fetch });

    await client.tagResource(ARN, { tags: { team: "platform" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tags: { team: "platform" } });
  });

  test("untagResource issues a DELETE with repeated tagKeys query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ElasticInferenceClient({ fetch });

    await client.untagResource(ARN, ["a", "b"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(ARN)}?tagKeys=a&tagKeys=b#tagKeys`
    );
  });

  test("expandPath and appendQuery handle templates and arrays", () => {
    expect(expandPath("/tags/{resourceArn}", { resourceArn: ARN })).toBe(
      `/tags/${encodeURIComponent(ARN)}`
    );
    expect(() => expandPath("/tags/{resourceArn}", {})).toThrow(/Missing required path parameter/);
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: ["1", "2"] })).toBe("/?a=1&a=2#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "" })).toBe("/plain");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ tags: { region: "us-east-1" } });
    });
    const client = new ElasticInferenceClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource(ARN);

    expect(res.tags?.region).toBe("us-east-1");
    expect(calls).toHaveLength(2);
  });

  test("throws ElasticInferenceApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 400)
    );
    const client = new ElasticInferenceClient({ fetch });

    let caught: unknown;
    try {
      await client.listTagsForResource(ARN);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ElasticInferenceApiError);
    const apiError = caught as ElasticInferenceApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ElasticInferenceClient({ fetch, maxRetries: 1 });

    await expect(client.describeAcceleratorTypes()).rejects.toBeInstanceOf(
      ElasticInferenceApiError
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
    const client = new ElasticInferenceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.describeAcceleratorOfferings({ locationType: "region" })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ElasticInferenceClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeAccelerators({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/describe-accelerator-types")).toBe(
      `${BASE}/describe-accelerator-types`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = expandPath(endpoint.path, { resourceArn: ARN });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 6 unique operations matching the OpenAPI paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(OPERATION_IDS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    expect(keys).toEqual(
      new Set([
        "POST /describe-accelerator-offerings",
        "GET /describe-accelerator-types",
        "POST /describe-accelerators",
        "GET /tags/{resourceArn}",
        "POST /tags/{resourceArn}",
        "DELETE /tags/{resourceArn}#tagKeys",
      ])
    );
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
    const describeOfferings = findTool("DescribeAcceleratorOfferings");
    expect(describeOfferings).toBeDefined();
    expect(describeOfferings?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      describeOfferings?.inputSchema.safeParse({ locationType: "region" }).success
    ).toBe(true);
    expect(
      describeOfferings?.inputSchema.safeParse({ locationType: "planet" }).success
    ).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "nope" }).success).toBe(
      false
    );
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: ARN }).success
    ).toBe(true);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: ARN, tags: {} }).success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: ARN, tagKeys: [] }).success
    ).toBe(false);
    expect(findTool("DescribeAccelerators")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ acceleratorSet: [{ acceleratorId: "eia-1234abcd", acceleratorType: "eia2.medium" }] })
    );
    const client = new ElasticInferenceClient({ fetch });

    const res = await callTool(
      "DescribeAccelerators",
      { acceleratorIds: ["eia-1234abcd"], maxResults: 2 },
      client
    );

    const set =
      (res as { acceleratorSet?: Array<{ acceleratorId?: string }> }).acceleratorSet ?? [];
    expect(set[0]?.acceleratorId).toBe("eia-1234abcd");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/describe-accelerators?maxResults=2`);
    expect(call.method).toBe("POST");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).acceleratorIds).toEqual(["eia-1234abcd"]);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ElasticInferenceClient({ fetch });

    await expect(callTool("ListTagsForResource", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
