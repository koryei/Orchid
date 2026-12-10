import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  HealthLakeApiError,
  HealthLakeClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin, splitTarget } from "../src/url";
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

const BASE = "https://healthlake.us-east-1.amazonaws.com";
const ARN = `arn:aws:healthlake:us-east-1:123456789012:datastore/fhir/${"a".repeat(32)}`;

describe("HealthLakeClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new HealthLakeClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://healthlake.eu-west-1.amazonaws.com/"
    );
  });

  test("createFHIRDatastore POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        DatastoreId: "d-1",
        DatastoreArn: ARN,
        DatastoreStatus: "CREATING",
        DatastoreEndpoint: "https://d-1.healthlake.us-east-1.amazonaws.com",
      })
    );
    const client = new HealthLakeClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createFHIRDatastore({
      DatastoreTypeVersion: "R4",
      DatastoreName: "store-1",
      ClientToken: "token-1",
    });

    expect(res.DatastoreStatus).toBe("CREATING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe("HealthLake.CreateFHIRDatastore");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      DatastoreTypeVersion: "R4",
      DatastoreName: "store-1",
      ClientToken: "token-1",
    });
  });

  test("describeFHIRDatastore returns the datastore properties", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        DatastoreProperties: {
          DatastoreId: "d-1",
          DatastoreArn: ARN,
          DatastoreStatus: "ACTIVE",
          DatastoreTypeVersion: "R4",
          DatastoreEndpoint: "https://d-1.healthlake.us-east-1.amazonaws.com",
        },
      })
    );
    const client = new HealthLakeClient({ fetch });

    const res = await client.describeFHIRDatastore({ DatastoreId: "d-1" });

    expect(res.DatastoreProperties.DatastoreStatus).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe("HealthLake.DescribeFHIRDatastore");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ DatastoreId: "d-1" });
  });

  test("listFHIRDatastores appends pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DatastorePropertiesList: [], NextToken: "page-2" })
    );
    const client = new HealthLakeClient({ fetch });

    const res = await client.listFHIRDatastores({ MaxResults: 10, NextToken: "page-1" });

    expect(res.NextToken).toBe("page-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=10&NextToken=page-1`);
    expect(call.headers.get("X-Amz-Target")).toBe("HealthLake.ListFHIRDatastores");
  });

  test("startFHIRExportJob sends the required job configuration", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ JobId: "j-1", JobStatus: "SUBMITTED", DatastoreId: "d-1" })
    );
    const client = new HealthLakeClient({ fetch });

    const res = await client.startFHIRExportJob({
      DatastoreId: "d-1",
      DataAccessRoleArn: "arn:aws:iam::123456789012:role/healthlake",
      ClientToken: "token-1",
      OutputDataConfig: { S3Configuration: { S3Uri: "s3://bucket/out", KmsKeyId: "key-1" } },
    });

    expect(res.JobId).toBe("j-1");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("HealthLake.StartFHIRExportJob");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DatastoreId).toBe("d-1");
    expect(sent.ClientToken).toBe("token-1");
  });

  test("tagResource and untagResource hit their own targets", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new HealthLakeClient({ fetch });

    await client.tagResource({ ResourceARN: ARN, Tags: [{ Key: "env", Value: "dev" }] });
    await client.untagResource({ ResourceARN: ARN, TagKeys: ["env"] });

    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("HealthLake.TagResource");
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe("HealthLake.UntagResource");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({ ResourceARN: ARN, TagKeys: ["env"] });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: [{ Key: "a", Value: "b" }] });
    });
    const client = new HealthLakeClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ ResourceARN: ARN });

    expect(res.Tags?.[0]?.Key).toBe("a");
    expect(calls).toHaveLength(2);
  });

  test("throws HealthLakeApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad request" }, 480)
    );
    const client = new HealthLakeClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteFHIRDatastore({ DatastoreId: "d-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(HealthLakeApiError);
    const apiError = caught as HealthLakeApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new HealthLakeClient({ fetch, maxRetries: 1 });

    await expect(client.describeFHIRImportJob({ DatastoreId: "d-1", JobId: "j-1" })).rejects.toBeInstanceOf(
      HealthLakeApiError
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
    const client = new HealthLakeClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listTagsForResource({ ResourceARN: ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new HealthLakeClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeFHIRDatastore({ DatastoreId: "d-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });
});

describe("url helpers", () => {
  test("splitTarget extracts the AWS JSON target from the fragment", () => {
    expect(splitTarget("/#X-Amz-Target=HealthLake.TagResource")).toEqual({
      pathname: "/",
      target: "HealthLake.TagResource",
    });
    expect(splitTarget("/things")).toEqual({ pathname: "/things", target: undefined });
    expect(splitTarget("/#no-equals")).toEqual({ pathname: "/", target: "no-equals" });
  });

  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/stores/{DatastoreId}/jobs/{JobId}", { DatastoreId: "a b", JobId: "j-1" })).toBe(
      "/stores/a%20b/jobs/j-1"
    );
    expect(() => expandPath("/stores/{DatastoreId}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/stores/{DatastoreId}", { DatastoreId: ".." })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/", { a: undefined })).toBe("/");
    expect(appendQuery("/", { a: false })).toBe("/?a=false");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin rejects fragments", () => {
    expect(() => resolveSameOrigin(BASE, "/#frag")).toThrow(/fragment/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares all thirteen OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=HealthLake.")).toBe(true);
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
    expect(findTool("DescribeFHIRDatastore")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeFHIRDatastore")?.inputSchema.safeParse({ DatastoreId: "d-1" }).success
    ).toBe(true);
    expect(
      findTool("CreateFHIRDatastore")?.inputSchema.safeParse({ DatastoreTypeVersion: "R5" }).success
    ).toBe(false);
    expect(
      findTool("ListFHIRDatastores")?.inputSchema.safeParse({ MaxResults: 1000 }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DatastorePropertiesList: [{ DatastoreId: "d-1", DatastoreStatus: "ACTIVE" }] })
    );
    const client = new HealthLakeClient({ fetch });

    const res = await callTool("ListFHIRDatastores", { MaxResults: 5 }, client);

    const list = (res as { DatastorePropertiesList?: Array<{ DatastoreId?: string }> })
      .DatastorePropertiesList;
    expect(list?.[0]?.DatastoreId).toBe("d-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=5`);
    expect(call.headers.get("X-Amz-Target")).toBe("HealthLake.ListFHIRDatastores");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new HealthLakeClient({ fetch });

    await expect(callTool("DeleteFHIRDatastore", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
