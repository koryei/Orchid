import { describe, expect, test } from "bun:test";
import {
  DataExchangeApiError,
  DataExchangeClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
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

const BASE = "https://dataexchange.us-east-1.amazonaws.com";

describe("DataExchangeClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1/data-sets")).toBe(`${BASE}/v1/data-sets`);
    expect(new DataExchangeClient({ region: "eu-west-1" }).buildUrl("/v1/jobs")).toBe(
      "https://dataexchange.eu-west-1.amazonaws.com/v1/jobs"
    );
  });

  test("createDataSet POSTs JSON to /v1/data-sets", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "ds-1", Name: "demo" }, 201));
    const client = new DataExchangeClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256" },
    });

    const res = await client.createDataSet({
      AssetType: "S3_SNAPSHOT",
      Description: "a data set",
      Name: "demo",
      Tags: { team: "data" },
    });

    expect(res.Id).toBe("ds-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/data-sets`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("demo");
    expect(sent.AssetType).toBe("S3_SNAPSHOT");
  });

  test("listDataSets sends pagination params and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ DataSets: [], NextToken: "tok-2" }));
    const client = new DataExchangeClient({ fetch });

    const res = await client.listDataSets({ maxResults: 5, nextToken: "tok-1", origin: "OWNED" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/v1/data-sets`);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
    expect(url.searchParams.get("origin")).toBe("OWNED");
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("getAsset interpolates and URL-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "a-1" }));
    const client = new DataExchangeClient({ fetch });

    await client.getAsset("ds/1", "rev 2", "asset/3");

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/data-sets/ds%2F1/revisions/rev%202/assets/asset%2F3`);
    expect(call.method).toBe("GET");
  });

  test("untagResource keeps tagKeys in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DataExchangeClient({ fetch });

    await client.untagResource("arn:aws:dataexchange:us-east-1:123456789012:data-sets/ds-1", ["a", "b"]);

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/tags/arn%3Aaws%3Adataexchange%3Aus-east-1%3A123456789012%3Adata-sets%2Fds-1?tagKeys=a&tagKeys=b#tagKeys`
    );
    expect(call.method).toBe("DELETE");
  });

  test("sendApiAsset sets exchange headers and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Body: "ok", ResponseHeaders: { x: "y" } }));
    const client = new DataExchangeClient({ fetch });

    const res = await client.sendApiAsset(
      {
        assetId: "asset-1",
        dataSetId: "ds-1",
        revisionId: "rev-1",
        httpMethod: "GET",
        path: "/things",
        queryStringParameters: { limit: "1" },
      },
      { Body: "{}" }
    );

    expect(res.Body).toBe("ok");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/v1?limit=1#x-amzn-dataexchange-asset-id&x-amzn-dataexchange-data-set-id&x-amzn-dataexchange-revision-id`
    );
    expect(call.headers.get("x-amzn-dataexchange-asset-id")).toBe("asset-1");
    expect(call.headers.get("x-amzn-dataexchange-data-set-id")).toBe("ds-1");
    expect(call.headers.get("x-amzn-dataexchange-revision-id")).toBe("rev-1");
    expect(call.headers.get("x-amzn-dataexchange-http-method")).toBe("GET");
    expect(call.headers.get("x-amzn-dataexchange-path")).toBe("/things");
  });

  test("fillPath rejects missing parameters", () => {
    expect(fillPath("/v1/jobs/{JobId}", { JobId: "j1" })).toBe("/v1/jobs/j1");
    expect(() => fillPath("/v1/jobs/{JobId}", {})).toThrow(/Missing path parameter: JobId/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/v1/jobs", { a: undefined })).toBe("/v1/jobs");
    expect(appendQuery("/v1/jobs", { a: 1 })).toBe("/v1/jobs?a=1");
    expect(appendQuery("/v1/jobs?x=0", { a: 1 })).toBe("/v1/jobs?x=0&a=1");
    expect(appendQuery("/tags/x#tagKeys", { tagKeys: ["k"] })).toBe("/tags/x?tagKeys=k#tagKeys");
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Id: "ds-1" });
    });
    const client = new DataExchangeClient({ fetch, maxRetries: 2 });

    const res = await client.getDataSet("ds-1");

    expect(res.Id).toBe("ds-1");
    expect(calls).toHaveLength(2);
  });

  test("throws DataExchangeApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "bad input" }, 400));
    const client = new DataExchangeClient({ fetch });

    let caught: unknown;
    try {
      await client.getDataSet("ds-1");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DataExchangeApiError);
    const apiError = caught as DataExchangeApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).Message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new DataExchangeClient({ fetch, maxRetries: 1 });

    await expect(client.getJob("j1")).rejects.toBeInstanceOf(DataExchangeApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DataExchangeClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteDataSet("ds-1")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DataExchangeClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listJobs()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v1/data-sets")).toBe(`${BASE}/v1/data-sets`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const params: Record<string, string> = {
      JobId: "j1",
      DataSetId: "ds-1",
      RevisionId: "rev-1",
      AssetId: "asset-1",
      EventActionId: "ea-1",
      ResourceArn: "arn:aws:dataexchange:us-east-1:123456789012:data-sets/ds-1",
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{(\w+)\}/g, (_m, key: string) => {
        const value = params[key];
        if (value === undefined) {
          throw new Error(`no fixture for ${key}`);
        }
        return value;
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 29 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(29);
    const operationIds = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(operationIds.size).toBe(29);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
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
    const createDataSet = findTool("CreateDataSet");
    expect(createDataSet).toBeDefined();
    expect(createDataSet?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createDataSet?.inputSchema.safeParse({
        AssetType: "S3_SNAPSHOT",
        Description: "d",
        Name: "n",
      }).success
    ).toBe(true);
    expect(
      createDataSet?.inputSchema.safeParse({ AssetType: "NOPE", Description: "d", Name: "n" }).success
    ).toBe(false);
    expect(findTool("ListDataSets")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ ResourceArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("RevokeRevision")?.inputSchema.safeParse({ RevocationComment: "short" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Assets: [{ Id: "asset-1" }] }));
    const client = new DataExchangeClient({ fetch });

    const res = await callTool(
      "ListRevisionAssets",
      { DataSetId: "ds-1", RevisionId: "rev-1", maxResults: 2 },
      client
    );

    const assets = (res as { Assets?: Array<{ Id?: string }> }).Assets ?? [];
    expect(assets[0]?.Id).toBe("asset-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/data-sets/ds-1/revisions/rev-1/assets?maxResults=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DataExchangeClient({ fetch });

    await expect(callTool("CreateDataSet", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
