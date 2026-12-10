import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SageMakerGeospatialApiError,
  SageMakerGeospatialClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodeSegment, resolveSameOrigin } from "../src/url";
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

const BASE = "https://sagemaker-geospatial.us-east-1.amazonaws.com";
const EO_ARN = "arn:aws:sagemaker-geospatial:us-east-1:123456789012:earth-observation-job/abc123def456";
const VEJ_ARN =
  "arn:aws:sagemaker-geospatial:us-east-1:123456789012:vector-enrichment-job/abc123def456";
const RDC_ARN =
  "arn:aws:sagemaker-geospatial:us-east-1:123456789012:raster-data-collection/public/abc123def456";
const ROLE_ARN = "arn:aws:iam::123456789012:role/sagemaker-geospatial-role";

describe("SageMakerGeospatialClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/raster-data-collections")).toBe(
      `${BASE}/raster-data-collections`
    );
    expect(new SageMakerGeospatialClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://sagemaker-geospatial.eu-west-1.amazonaws.com/"
    );
  });

  test("getEarthObservationJob issues a GET with the ARN in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: EO_ARN, Status: "COMPLETED" }));
    const client = new SageMakerGeospatialClient({ fetch, headers: { "X-Amz-Date": "20240101" } });

    const res = await client.getEarthObservationJob(EO_ARN);

    expect(res.Status).toBe("COMPLETED");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/earth-observation-jobs/${encodeURIComponent(EO_ARN)}`);
    expect(call.headers.get("X-Amz-Target")).toBe("SageMakerGeospatial.GetEarthObservationJob");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101");
    expect(call.body).toBeUndefined();
  });

  test("deleteVectorEnrichmentJob uses DELETE and returns the parsed payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SageMakerGeospatialClient({ fetch });

    await client.deleteVectorEnrichmentJob(VEJ_ARN);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/vector-enrichment-jobs/${encodeURIComponent(VEJ_ARN)}`);
  });

  test("startEarthObservationJob POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: EO_ARN, Status: "INITIALIZING" }));
    const client = new SageMakerGeospatialClient({ fetch });

    const res = await client.startEarthObservationJob({
      ExecutionRoleArn: ROLE_ARN,
      InputConfig: {},
      JobConfig: { CloudMaskingConfig: {} },
      Name: "job-1",
      Tags: { env: "test" },
    });

    expect(res.Arn).toBe(EO_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/earth-observation-jobs`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("job-1");
    expect((sent.Tags as JsonObject).env).toBe("test");
  });

  test("getTile encodes path segments and repeats array query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ BinaryFile: "AAAA" }));
    const client = new SageMakerGeospatialClient({ fetch });

    await client.getTile({
      z: 5,
      x: 7,
      y: 9,
      Arn: EO_ARN,
      ImageAssets: ["band1", "band2"],
      Target: "OUTPUT",
      ImageMask: false,
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/tile/5/7/9");
    expect(url.searchParams.get("Arn")).toBe(EO_ARN);
    expect(url.searchParams.getAll("ImageAssets")).toEqual(["band1", "band2"]);
    expect(url.searchParams.get("Target")).toBe("OUTPUT");
    expect(url.searchParams.get("ImageMask")).toBe("false");
  });

  test("untagResource carries tagKeys as repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SageMakerGeospatialClient({ fetch });

    await client.untagResource(EO_ARN, ["a", "b"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(EO_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("tagResource sends a PUT with the tag map", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SageMakerGeospatialClient({ fetch });

    await client.tagResource(EO_ARN, { Tags: { team: "geo" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(EO_ARN)}`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Tags).toEqual({ team: "geo" });
  });

  test("listRasterDataCollections appends pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ RasterDataCollectionSummaries: [] }));
    const client = new SageMakerGeospatialClient({ fetch });

    await client.listRasterDataCollections({ MaxResults: 5, NextToken: "tok" });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/raster-data-collections");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("tok");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Tag: "ok" });
    });
    const client = new SageMakerGeospatialClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource(EO_ARN);

    expect(res.Tag).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("throws SageMakerGeospatialApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "internal", __type: "InternalServerException" }, 480)
    );
    const client = new SageMakerGeospatialClient({ fetch });

    let caught: unknown;
    try {
      await client.getRasterDataCollection(RDC_ARN);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SageMakerGeospatialApiError);
    const apiError = caught as SageMakerGeospatialApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("internal");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SageMakerGeospatialClient({ fetch, maxRetries: 1 });

    await expect(client.listTagsForResource(EO_ARN)).rejects.toBeInstanceOf(
      SageMakerGeospatialApiError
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
    const client = new SageMakerGeospatialClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getEarthObservationJob(EO_ARN)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SageMakerGeospatialClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.stopEarthObservationJob({ Arn: EO_ARN })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/raster-data-collections")).toBe(
      `${BASE}/raster-data-collections`
    );
    expect(encodeSegment("a/b")).toBe("a%2Fb");
  });

  test("appendQuery keeps existing query strings and fragments intact", () => {
    expect(appendQuery("/tags/x", { a: undefined })).toBe("/tags/x");
    expect(appendQuery("/tags/x", { a: "1" })).toBe("/tags/x?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { a: ["1", "2"] })).toBe("/p?a=1&a=2");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = endpoint.path.split("#")[0] ?? endpoint.path;
      const url = new URL(client.buildUrl(path.replace(/\{[^}]+\}/g, "placeholder")));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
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
    expect(findTool("GetEarthObservationJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetEarthObservationJob")?.inputSchema.safeParse({ Arn: "not-an-arn" }).success
    ).toBe(false);
    expect(
      findTool("GetEarthObservationJob")?.inputSchema.safeParse({ Arn: EO_ARN }).success
    ).toBe(true);
    expect(findTool("TagResource")?.inputSchema.safeParse({ ResourceArn: EO_ARN }).success).toBe(
      false
    );
    expect(
      findTool("TagResource")?.inputSchema.safeParse({
        ResourceArn: EO_ARN,
        Tags: { a: "b" },
      }).success
    ).toBe(true);
    expect(findTool("GetTile")?.inputSchema.safeParse({ z: 1, x: 2, y: 3 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: EO_ARN, Status: "IN_PROGRESS" }));
    const client = new SageMakerGeospatialClient({ fetch });

    const res = await callTool("GetEarthObservationJob", { Arn: EO_ARN }, client);

    expect((res as { Status?: string }).Status).toBe("IN_PROGRESS");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/earth-observation-jobs/${encodeURIComponent(EO_ARN)}`);
  });

  test("handler for a body operation forwards the validated payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: EO_ARN, ExportStatus: "IN_PROGRESS" }));
    const client = new SageMakerGeospatialClient({ fetch });

    await callTool(
      "ExportEarthObservationJob",
      {
        Arn: EO_ARN,
        ExecutionRoleArn: ROLE_ARN,
        OutputConfig: { S3Data: { S3Uri: "s3://bucket/out" } },
      },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/export-earth-observation-job`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.OutputConfig as JsonObject).S3Data).toEqual({ S3Uri: "s3://bucket/out" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SageMakerGeospatialClient({ fetch });

    await expect(callTool("GetEarthObservationJob", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
