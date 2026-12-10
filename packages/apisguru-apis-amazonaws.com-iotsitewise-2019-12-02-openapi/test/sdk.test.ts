import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IoTSiteWiseApiError,
  IoTSiteWiseClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import {
  appendQuery,
  buildUrl,
  encodePathParam,
  fillPath,
  pathParamNames,
  resolveSameOrigin,
  splitTemplate,
} from "../src/url";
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://iotsitewise.us-east-1.amazonaws.com";
const ASSET_ID = "12345678-1234-1234-1234-123456789012";
const PROPERTY_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const PROJECT_ID = "11111111-2222-3333-4444-555555555555";

const sampleParams: Record<string, string | number> = {
  assetId: ASSET_ID,
  propertyId: PROPERTY_ID,
  projectId: PROJECT_ID,
  portalId: PROJECT_ID,
  accessPolicyId: ASSET_ID,
  assetModelId: ASSET_ID,
  dashboardId: ASSET_ID,
  gatewayId: ASSET_ID,
  jobId: ASSET_ID,
  capabilityNamespace: "iotsitewise:opcuacollector:1",
  alias: "/company/windfarm/3/turbine/7/temperature",
  resourceArn: "arn:aws:iotsitewise:us-east-1:123456789012:asset/1",
  tagKeys: "env",
  aggregateTypes: "AVERAGE",
  resolution: "1m",
  startDate: "2024-01-01T00:00:00Z",
  endDate: "2024-01-02T00:00:00Z",
  startTimeInSeconds: 1,
  endTimeInSeconds: 2,
  quality: "GOOD",
  intervalInSeconds: 60,
  type: "LINEAR_INTERPOLATION",
  traversalType: "PATH_TO_ROOT",
};

describe("URL helpers", () => {
  test("splitTemplate separates the documented keys after the hash", () => {
    expect(splitTemplate("/dashboards#projectId")).toEqual({
      path: "/dashboards",
      fragmentKeys: ["projectId"],
    });
    expect(splitTemplate("/assets").fragmentKeys).toEqual([]);
    expect(splitTemplate("/tags#resourceArn&tagKeys").fragmentKeys).toEqual(["resourceArn", "tagKeys"]);
  });

  test("pathParamNames lists every placeholder", () => {
    expect(pathParamNames("/assets/{assetId}/properties/{propertyId}")).toEqual(["assetId", "propertyId"]);
    expect(pathParamNames("/logging")).toEqual([]);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/assets/{assetId}", { assetId: ASSET_ID })).toBe(`/assets/${ASSET_ID}`);
    expect(() => fillPath("/assets/{assetId}", {})).toThrow(/Missing required path parameter/);
  });

  test("encodePathParam rejects traversal, separators and control characters", () => {
    expect(encodePathParam("gateway-1")).toBe("gateway-1");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a/b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/assets", { nextToken: undefined, maxResults: null })).toBe("/assets");
    expect(appendQuery("/assets", { maxResults: 50, filter: "ALL" })).toBe("/assets?maxResults=50&filter=ALL");
    expect(appendQuery("/properties/aggregates", { aggregateTypes: ["AVERAGE", "MAXIMUM"] })).toBe(
      "/properties/aggregates?aggregateTypes=AVERAGE&aggregateTypes=MAXIMUM"
    );
  });

  test("buildUrl throws for a missing documented query key", () => {
    expect(() => buildUrl(BASE, "/dashboards#projectId")).toThrow(/Missing required query parameter/);
    expect(buildUrl(BASE, "/dashboards#projectId", { projectId: PROJECT_ID })).toBe(
      `${BASE}/dashboards?projectId=${PROJECT_ID}`
    );
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/assets")).toBe(`${BASE}/assets`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("IoTSiteWiseClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/assets")).toBe(`${BASE}/assets`);
    expect(new IoTSiteWiseClient({ region: "eu-west-1" }).buildUrl("/assets")).toBe(
      "https://iotsitewise.eu-west-1.amazonaws.com/assets"
    );
  });

  test("createAsset POSTs the JSON body to /assets", async () => {
    const { fetch, calls } = mockFetch(() => json({ assetId: ASSET_ID, assetName: "pump" }, 202));
    const client = new IoTSiteWiseClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createAsset({ assetName: "pump", assetModelId: ASSET_ID });

    expect(res.assetId).toBe(ASSET_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/assets`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.assetName).toBe("pump");
    expect(sent.assetModelId).toBe(ASSET_ID);
  });

  test("describeAssetProperty fills both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ assetId: ASSET_ID }));
    const client = new IoTSiteWiseClient({ fetch });

    await client.describeAssetProperty({ assetId: ASSET_ID, propertyId: PROPERTY_ID });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/assets/${ASSET_ID}/properties/${PROPERTY_ID}`);
  });

  test("listAssets forwards query parameters and drops undefined ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ assetSummaries: [] }));
    const client = new IoTSiteWiseClient({ fetch });

    await client.listAssets({ filter: "TOP_LEVEL", maxResults: 10, nextToken: undefined });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/assets");
    expect(url.searchParams.get("filter")).toBe("TOP_LEVEL");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.has("nextToken")).toBe(false);
  });

  test("tagResource sends the ARN as query and the tags as body", async () => {
    const arn = "arn:aws:iotsitewise:us-east-1:123456789012:asset/1";
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IoTSiteWiseClient({ fetch });

    await client.tagResource({ resourceArn: arn, tags: { env: "prod" } });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("POST");
    expect(url.pathname).toBe("/tags");
    expect(url.searchParams.get("resourceArn")).toBe(arn);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).tags).toEqual({ env: "prod" });
  });

  test("untagResource expands repeated tagKeys and uses DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IoTSiteWiseClient({ fetch });

    await client.untagResource({ resourceArn: "arn:aws:iotsitewise:::asset/1", tagKeys: ["env", "team"] });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("DELETE");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("getAssetPropertyAggregates rejects a missing required query key", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new IoTSiteWiseClient({ fetch });

    await expect(
      client.getAssetPropertyAggregates({ aggregateTypes: ["AVERAGE"], resolution: "1m" })
    ).rejects.toThrow(/Missing required query parameter: startDate/);
  });

  test("retries a 429 response honouring Retry-After", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ assetSummaries: [] });
    });
    const client = new IoTSiteWiseClient({ fetch, maxRetries: 2 });

    const res = await client.listAssets();

    expect(res.assetSummaries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws IoTSiteWiseApiError with the parsed body on a 403 and does not retry", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new IoTSiteWiseClient({ fetch, maxRetries: 3 });

    let caught: unknown;
    try {
      await client.describeAsset({ assetId: ASSET_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IoTSiteWiseApiError);
    const apiError = caught as IoTSiteWiseApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IoTSiteWiseClient({ fetch, maxRetries: 1 });

    await expect(client.describePortal({ portalId: PROJECT_ID })).rejects.toBeInstanceOf(IoTSiteWiseApiError);
    expect(calls).toHaveLength(2);
  });

  test("rejects CRLF in caller supplied headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new IoTSiteWiseClient({ fetch, maxRetries: 0 });

    await expect(client.listAssets({}, { headers: { "X-Test": "a\r\nInjected: 1" } })).rejects.toThrow(
      /Invalid CRLF sequence/
    );
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IoTSiteWiseClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listAssets()).rejects.toThrow();
  });

  test("an empty 204 body resolves to an empty object", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IoTSiteWiseClient({ fetch });

    const res = await client.deleteGateway({ gatewayId: ASSET_ID });

    expect(res).toEqual({});
  });

  test("every declared endpoint resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = client.buildUrl(endpoint.path, sampleParams);
      expect(url.includes("{")).toBe(false);
      expect(new URL(url).origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one unique entry per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(73);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(73);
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
    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);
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
    expect(findTool("DescribeAsset")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeAsset")?.inputSchema.safeParse({ assetId: "not-a-uuid" }).success).toBe(false);
    expect(findTool("DescribeAsset")?.inputSchema.safeParse({ assetId: ASSET_ID }).success).toBe(true);
    expect(findTool("ListAssetRelationships")?.inputSchema.safeParse({ assetId: ASSET_ID }).success).toBe(false);
    expect(
      findTool("ListAssetRelationships")?.inputSchema.safeParse({ assetId: ASSET_ID, traversalType: "PATH_TO_ROOT" })
        .success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ assetId: ASSET_ID, assetName: "pump" }));
    const client = new IoTSiteWiseClient({ fetch });

    const res = await callTool("DescribeAsset", { assetId: ASSET_ID }, client);

    expect((res as JsonObject).assetName).toBe("pump");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/assets/${ASSET_ID}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IoTSiteWiseClient({ fetch });

    await expect(callTool("DescribeAsset", { assetId: "nope" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
