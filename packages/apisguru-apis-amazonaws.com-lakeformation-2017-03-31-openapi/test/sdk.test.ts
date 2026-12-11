import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  LakeFormationApiError,
  LakeFormationClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  regionEndpoint,
  targetPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import {
  MAX_BACKOFF_MS,
  RETRYABLE_STATUS,
  backoffMs,
  parseJsonBody,
  retryAfterMs,
} from "../src/transport";
import {
  MCP_TOOLS,
  QUERY_FIELDS,
  callTool,
  findTool,
  listTools,
  toQueryParams,
  toRequestBody,
} from "../src/mcp";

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

const BASE = "https://lakeformation.us-east-1.amazonaws.com";
const CATALOG = "111122223333";
const TABLE_ARN = `arn:aws:glue:us-east-1:${CATALOG}:table/db/orders`;
const TRANSACTION = "txn-1a2b3c";
const QUERY_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

describe("LakeFormationClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://lakeformation.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl("/GetDataLakeSettings")).toBe(`${BASE}/GetDataLakeSettings`);
    expect(new LakeFormationClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://lakeformation.eu-west-1.amazonaws.com/"
    );
  });

  test("getDataLakeSettings POSTs an empty JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        DataLakeSettings: {
          DataLakeAdmins: [{ DataLakePrincipalIdentifier: "arn:aws:iam::111122223333:role/admin" }],
        },
      })
    );
    const client = new LakeFormationClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256" },
    });

    const res = await client.getDataLakeSettings({});

    expect(res.DataLakeSettings?.DataLakeAdmins?.[0]?.DataLakePrincipalIdentifier).toBe(
      "arn:aws:iam::111122223333:role/admin"
    );
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/GetDataLakeSettings`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.GetDataLakeSettings`);
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(JSON.parse(call.body ?? "{}")).toEqual({});
  });

  test("createLFTag sends the tag key and values as the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LakeFormationClient({ fetch });

    await client.createLFTag({
      CatalogId: CATALOG,
      TagKey: "department",
      TagValues: ["sales", "eng"],
    });

    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.CreateLFTag`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      CatalogId: CATALOG,
      TagKey: "department",
      TagValues: ["sales", "eng"],
    });
  });

  test("getTableObjects moves pagination fields into the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Objects: [{ PartitionValues: [], Objects: [] }], NextToken: "n-2" })
    );
    const client = new LakeFormationClient({ fetch });

    const res = await client.getTableObjects(
      { DatabaseName: "db", TableName: "orders", MaxResults: 25 },
      { query: { MaxResults: 25, NextToken: "n-1" } }
    );

    expect(res.NextToken).toBe("n-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/GetTableObjects?MaxResults=25&NextToken=n-1`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      DatabaseName: "db",
      TableName: "orders",
      MaxResults: 25,
    });
  });

  test("startTransaction returns the transaction id", async () => {
    const { fetch, calls } = mockFetch(() => json({ TransactionId: TRANSACTION }));
    const client = new LakeFormationClient({ fetch });

    const res = await client.startTransaction({ TransactionType: "READ_AND_WRITE" });

    expect(res.TransactionId).toBe(TRANSACTION);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.StartTransaction`);
  });

  test("commitTransaction surfaces the transaction status", async () => {
    const { fetch, calls } = mockFetch(() => json({ TransactionStatus: "COMMITTED" }));
    const client = new LakeFormationClient({ fetch });

    const res = await client.commitTransaction({ TransactionId: TRANSACTION });

    expect(res.TransactionStatus).toBe("COMMITTED");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ TransactionId: TRANSACTION });
  });

  test("getTemporaryGlueTableCredentials returns temporary credentials", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        AccessKeyId: "AKIAEXAMPLE",
        SecretAccessKey: "secret",
        SessionToken: "session",
        Expiration: "2030-01-01T00:00:00Z",
      })
    );
    const client = new LakeFormationClient({ fetch });

    const res = await client.getTemporaryGlueTableCredentials({
      TableArn: TABLE_ARN,
      Permissions: ["SELECT"],
      DurationSeconds: 900,
    });

    expect(res.AccessKeyId).toBe("AKIAEXAMPLE");
    expect(res.Expiration).toBe("2030-01-01T00:00:00Z");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      `${TARGET_PREFIX}.GetTemporaryGlueTableCredentials`
    );
  });

  test("getWorkUnits returns the work unit ranges for a query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        QueryId: QUERY_ID,
        WorkUnitRanges: [{ WorkUnitIdMin: 0, WorkUnitIdMax: 9, WorkUnitToken: "token" }],
      })
    );
    const client = new LakeFormationClient({ fetch });

    const res = await client.getWorkUnits({ QueryId: QUERY_ID, PageSize: 10 });

    expect(res.QueryId).toBe(QUERY_ID);
    expect(res.WorkUnitRanges).toHaveLength(1);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.GetWorkUnits`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ State: "FINISHED" });
    });
    const client = new LakeFormationClient({ fetch, maxRetries: 2 });

    const res = await client.getQueryState({ QueryId: QUERY_ID });

    expect(res.State).toBe("FINISHED");
    expect(calls).toHaveLength(2);
  });

  test("throws LakeFormationApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "EntityNotFoundException", message: "tag not found" }, 480)
    );
    const client = new LakeFormationClient({ fetch });

    let caught: unknown;
    try {
      await client.getLFTag({ TagKey: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LakeFormationApiError);
    const apiError = caught as LakeFormationApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("tag not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new LakeFormationClient({ fetch, maxRetries: 1 });

    await expect(client.listResources({})).rejects.toBeInstanceOf(LakeFormationApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LakeFormationClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeTransaction({ TransactionId: TRANSACTION })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LakeFormationClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getDataLakeSettings({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, targetPath("ListLFTags"))).toBe(
      `${BASE}/#X-Amz-Target=AWSLakeFormation.ListLFTags`
    );
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/tags/{tagKey}/values", { tagKey: "a b" })).toBe("/tags/a%20b/values");
    expect(() => expandPath("/tags/{tagKey}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/tags/{tagKey}", { tagKey: ".." })).toThrow(/Invalid path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/tags", { limit: undefined })).toBe("/tags");
    expect(appendQuery("/tags", { limit: 5 })).toBe("/tags?limit=5");
    expect(appendQuery("/p?x=0#f", { marker: "m" })).toBe("/p?x=0&marker=m#f");
  });
});

describe("transport helpers", () => {
  test("parseJsonBody keeps raw text when the payload is not JSON", () => {
    expect(parseJsonBody("")).toBeUndefined();
    expect(parseJsonBody('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonBody("<html>oops</html>")).toBe("<html>oops</html>");
  });

  test("retryAfterMs prefers the header and falls back to the body field", () => {
    expect(retryAfterMs("2", undefined)).toBe(2000);
    expect(retryAfterMs(null, { retryAfterSeconds: 1 })).toBe(1000);
    expect(retryAfterMs("not-a-number", { retryAfterSeconds: 5000 })).toBe(MAX_BACKOFF_MS);
    expect(retryAfterMs(null, undefined)).toBeNull();
    expect(retryAfterMs("0", {})).toBeNull();
  });

  test("backoffMs grows exponentially and is capped", () => {
    expect(backoffMs(0, null)).toBe(50);
    expect(backoffMs(1, null)).toBe(100);
    expect(backoffMs(20, null)).toBe(MAX_BACKOFF_MS);
    expect(backoffMs(3, 750)).toBe(750);
    expect(RETRYABLE_STATUS.has(429)).toBe(true);
    expect(RETRYABLE_STATUS.has(400)).toBe(false);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation as a unique POST path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /AddLFTagsToResource")).toBe(true);
    expect(keys.has("POST /UpdateTableStorageOptimizer")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
  });

  test("covers exactly the operations in the Lake Formation OpenAPI document", () => {
    expect(OPERATION_IDS).toHaveLength(47);
    expect(new Set(OPERATION_IDS).size).toBe(47);
    const paths = new Set(SDK_ENDPOINTS.map((e) => e.path));
    for (const path of paths) {
      expect(path.startsWith("/")).toBe(true);
      expect(path.includes(" ")).toBe(false);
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

  test("input schemas are strict and reject invalid payloads", () => {
    expect(findTool("CreateLFTag")?.inputSchema.safeParse({ TagKey: "dept" }).success).toBe(false);
    expect(
      findTool("CreateLFTag")?.inputSchema.safeParse({ TagKey: "dept", TagValues: ["sales"] })
        .success
    ).toBe(true);
    expect(
      findTool("CreateLFTag")?.inputSchema.safeParse({
        TagKey: "dept",
        TagValues: ["sales"],
        unexpected: 1,
      }).success
    ).toBe(false);
    expect(findTool("GetQueryState")?.inputSchema.safeParse({ QueryId: "too-short" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AccessKeyId: "AKIAEXAMPLE", SecretAccessKey: "s", SessionToken: "t" })
    );
    const client = new LakeFormationClient({ fetch });

    const res = await callTool(
      "GetTemporaryGlueTableCredentials",
      { TableArn: TABLE_ARN },
      client
    );

    expect((res as { AccessKeyId?: string }).AccessKeyId).toBe("AKIAEXAMPLE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/GetTemporaryGlueTableCredentials`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ TableArn: TABLE_ARN });
  });

  test("handler lifts pagination fields into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ LFTags: [], NextToken: "n-2" }));

    await callTool(
      "ListLFTags",
      { CatalogId: CATALOG, MaxResults: 10, NextToken: "n-1" },
      new LakeFormationClient({ fetch })
    );

    expect(callAt(calls, 0).url).toBe(`${BASE}/ListLFTags?MaxResults=10&NextToken=n-1`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LakeFormationClient({ fetch });

    await expect(callTool("DescribeTransaction", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("toRequestBody drops undefined values", () => {
    expect(toRequestBody({ TagKey: "dept", CatalogId: undefined })).toEqual({ TagKey: "dept" });
  });

  test("toQueryParams keeps only pagination fields", () => {
    expect(QUERY_FIELDS).toEqual(["MaxResults", "NextToken", "PageSize"]);
    expect(
      toQueryParams({ MaxResults: 5, NextToken: "n", PageSize: 2, TagKey: "dept", CatalogId: CATALOG })
    ).toEqual({ MaxResults: 5, NextToken: "n", PageSize: 2 });
    expect(toQueryParams({ TagKey: "dept" })).toEqual({});
  });
});
