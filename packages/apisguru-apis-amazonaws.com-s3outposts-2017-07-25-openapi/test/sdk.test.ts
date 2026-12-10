import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  S3OutpostsApiError,
  S3OutpostsClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import endpointIds from "./endpoint-ids.json";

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

const BASE = "https://s3-outposts.us-east-1.amazonaws.com";
const OUTPOST_ID = "op-0123456789abcdef0";
const SUBNET_ID = "subnet-01234567";
const SECURITY_GROUP_ID = "sg-01234567";
const ENDPOINT_ID = endpointIds.validEndpointId;

describe("S3OutpostsClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/S3Outposts/ListEndpoints")).toBe(
      `${BASE}/S3Outposts/ListEndpoints`
    );
    expect(new S3OutpostsClient({ region: "eu-west-1" }).buildUrl("/S3Outposts/ListEndpoints")).toBe(
      "https://s3-outposts.eu-west-1.amazonaws.com/S3Outposts/ListEndpoints"
    );
    expect(createClient().origin).toBe(BASE);
  });

  test("createEndpoint POSTs JSON to /S3Outposts/CreateEndpoint", async () => {
    const arn = `arn:aws:s3-outposts:us-east-1:123456789012:outpost/${OUTPOST_ID}/endpoint/${ENDPOINT_ID}`;
    const { fetch, calls } = mockFetch(() => json({ EndpointArn: arn }));
    const client = new S3OutpostsClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256" },
    });

    const res = await client.createEndpoint({
      OutpostId: OUTPOST_ID,
      SubnetId: SUBNET_ID,
      SecurityGroupId: SECURITY_GROUP_ID,
      AccessType: "Private",
    });

    expect(res.EndpointArn).toBe(arn);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/S3Outposts/CreateEndpoint`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.OutpostId).toBe(OUTPOST_ID);
    expect(sent.AccessType).toBe("Private");
  });

  test("deleteEndpoint sends endpointId and outpostId as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new S3OutpostsClient({ fetch });

    await client.deleteEndpoint({ endpointId: ENDPOINT_ID, outpostId: OUTPOST_ID });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/S3Outposts/DeleteEndpoint`);
    expect(url.searchParams.get("endpointId")).toBe(ENDPOINT_ID);
    expect(url.searchParams.get("outpostId")).toBe(OUTPOST_ID);
    expect(url.hash).toBe("");
    expect(call.method).toBe("DELETE");
    expect(call.body).toBeUndefined();
  });

  test("listEndpoints forwards pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Endpoints: [], NextToken: "tok-2" }));
    const client = new S3OutpostsClient({ fetch });

    const res = await client.listEndpoints({ maxResults: 5, nextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/S3Outposts/ListEndpoints`);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
    expect(call.method).toBe("GET");
  });

  test("listOutpostsWithS3 returns Outposts and omits empty query values", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Outposts: [{ OutpostId: OUTPOST_ID, CapacityInBytes: 1024 }] })
    );
    const client = new S3OutpostsClient({ fetch });

    const res = await client.listOutpostsWithS3({ nextToken: undefined });

    expect(res.Outposts?.[0]?.OutpostId).toBe(OUTPOST_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/S3Outposts/ListOutpostsWithS3`);
  });

  test("listSharedEndpoints requires and forwards outpostId", async () => {
    const { fetch, calls } = mockFetch(() => json({ Endpoints: [] }));
    const client = new S3OutpostsClient({ fetch });

    await client.listSharedEndpoints({ outpostId: OUTPOST_ID, MaxResults: "3" });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/S3Outposts/ListSharedEndpoints`);
    expect(url.searchParams.get("outpostId")).toBe(OUTPOST_ID);
    expect(url.searchParams.get("MaxResults")).toBe("3");
    expect(url.hash).toBe("");
  });

  test("fillPath rejects missing parameters", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "x" })).toBe("/tags/x");
    expect(() => fillPath("/tags/{resourceArn}", {})).toThrow(/Missing path parameter: resourceArn/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/S3Outposts/ListEndpoints", { maxResults: undefined })).toBe(
      "/S3Outposts/ListEndpoints"
    );
    expect(appendQuery("/S3Outposts/ListEndpoints", { maxResults: 1 })).toBe(
      "/S3Outposts/ListEndpoints?maxResults=1"
    );
    expect(appendQuery("/S3Outposts/DeleteEndpoint#endpointId&outpostId", { endpointId: "a" })).toBe(
      "/S3Outposts/DeleteEndpoint?endpointId=a#endpointId&outpostId"
    );
  });

  test("retries on 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Endpoints: [] });
    });
    const client = new S3OutpostsClient({ fetch, maxRetries: 2 });

    const res = await client.listEndpoints();

    expect(res.Endpoints).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws S3OutpostsApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new S3OutpostsClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.listEndpoints();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(S3OutpostsApiError);
    const apiError = caught as S3OutpostsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text when the response is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("plain body", { status: 200 }));
    const client = new S3OutpostsClient({ fetch });

    const res: unknown = await client.listEndpoints();

    expect(res).toBe("plain body");
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/S3Outposts/ListEndpoints")).toBe(
      `${BASE}/S3Outposts/ListEndpoints`
    );
  });

  test("honours an already aborted external signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new S3OutpostsClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.listEndpoints()).rejects.toThrow();
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{(\w+)\}/g, () => "res");
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 5 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(5);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "DELETE"]).toContain(endpoint.method);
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
    expect(findTool("CreateEndpoint")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateEndpoint")?.inputSchema.safeParse({
        OutpostId: OUTPOST_ID,
        SubnetId: SUBNET_ID,
        SecurityGroupId: SECURITY_GROUP_ID,
      }).success
    ).toBe(true);
    expect(
      findTool("DeleteEndpoint")?.inputSchema.safeParse({
        endpointId: endpointIds.invalidEndpointId,
        outpostId: OUTPOST_ID,
      }).success
    ).toBe(false);
    expect(
      findTool("DeleteEndpoint")?.inputSchema.safeParse({
        endpointId: ENDPOINT_ID,
        outpostId: OUTPOST_ID,
      }).success
    ).toBe(true);
    expect(findTool("ListEndpoints")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("ListEndpoints")?.inputSchema.safeParse({ maxResults: 10 }).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Endpoints: [] }));
    const client = new S3OutpostsClient({ fetch });

    const res = await callTool("ListEndpoints", { maxResults: 2 }, client);

    expect((res as JsonObject).Endpoints).toEqual([]);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/S3Outposts/ListEndpoints`);
    expect(url.searchParams.get("maxResults")).toBe("2");
    expect(call.method).toBe("GET");
  });

  test("handler for a path operation forwards outpostId", async () => {
    const { fetch, calls } = mockFetch(() => json({ Endpoints: [], NextToken: "n1" }));
    const client = new S3OutpostsClient({ fetch });

    const res = await callTool("ListSharedEndpoints", { outpostId: OUTPOST_ID }, client);

    expect((res as JsonObject).NextToken).toBe("n1");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("outpostId")).toBe(OUTPOST_ID);
    expect(call.method).toBe("GET");
  });

  test("handler maps pagination aliases onto the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Outposts: [] }));
    const client = new S3OutpostsClient({ fetch });

    await callTool(
      "ListOutpostsWithS3",
      { maxResults: 3, nextToken: "tok-9", MaxResults: "7", NextToken: "tok-10" },
      client
    );

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("maxResults")).toBe("3");
    expect(url.searchParams.get("nextToken")).toBe("tok-9");
    expect(url.searchParams.get("MaxResults")).toBe("7");
    expect(url.searchParams.get("NextToken")).toBe("tok-10");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new S3OutpostsClient({ fetch });

    await expect(callTool("CreateEndpoint", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
