import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OutpostsApiError,
  OutpostsClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://outposts.us-east-1.amazonaws.com";
const OUTPOST_ID = "op-0123456789abcdef0";
const SITE_ID = "os-0123456789abcdef0";
const ORDER_ID = `oo-${"a".repeat(17)}`;
const RESOURCE_ARN = `arn:aws:outposts:us-east-1:123456789012:outpost/${OUTPOST_ID}`;

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/sites/{SiteId}/address#AddressType")).toEqual({
      path: "/sites/{SiteId}/address",
      fragmentKeys: ["AddressType"],
    });
    expect(splitTemplate("/outposts").fragmentKeys).toEqual([]);
    expect(splitTemplate("/tags/{ResourceArn}#tagKeys").fragmentKeys).toEqual(["tagKeys"]);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/outposts/{OutpostId}", { OutpostId: OUTPOST_ID })).toBe(`/outposts/${OUTPOST_ID}`);
    expect(fillPath("/tags/{ResourceArn}", { ResourceArn: RESOURCE_ARN })).toBe(
      `/tags/${encodeURIComponent(RESOURCE_ARN)}`
    );
    expect(() => fillPath("/outposts/{OutpostId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("op-1")).toBe("op-1");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("%2f")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/outposts", { MaxResults: undefined })).toBe("/outposts");
    expect(appendQuery("/outposts", { MaxResults: 10, NextToken: "tok" })).toBe(
      "/outposts?MaxResults=10&NextToken=tok"
    );
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/outposts")).toBe(`${BASE}/outposts`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("OutpostsClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/outposts")).toBe(`${BASE}/outposts`);
    expect(new OutpostsClient({ region: "eu-west-1" }).buildUrl("/outposts")).toBe(
      "https://outposts.eu-west-1.amazonaws.com/outposts"
    );
  });

  test("createOutpost POSTs the JSON body to /outposts", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Outpost: { OutpostId: OUTPOST_ID, Name: "edge" } }, 200)
    );
    const client = new OutpostsClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createOutpost({ Name: "edge", SiteId: SITE_ID });

    expect(res.Outpost?.OutpostId).toBe(OUTPOST_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/outposts`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("edge");
    expect(sent.SiteId).toBe(SITE_ID);
  });

  test("getOutpost encodes the path parameter and uses GET", async () => {
    const { fetch, calls } = mockFetch(() => json({ Outpost: { OutpostId: OUTPOST_ID } }));
    const client = new OutpostsClient({ fetch });

    const res = await client.getOutpost({ OutpostId: OUTPOST_ID });

    expect(res.Outpost?.OutpostId).toBe(OUTPOST_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/outposts/${OUTPOST_ID}`);
  });

  test("listOutposts expands array filters into repeated query keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ Outposts: [], NextToken: "next" }));
    const client = new OutpostsClient({ fetch });

    const res = await client.listOutposts({
      MaxResults: 5,
      LifeCycleStatusFilter: ["ACTIVE", "PENDING"],
    });

    expect(res.NextToken).toBe("next");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/outposts");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.getAll("LifeCycleStatusFilter")).toEqual(["ACTIVE", "PENDING"]);
  });

  test("getSiteAddress requires AddressType and puts it in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ SiteId: SITE_ID, AddressType: "OPERATING_ADDRESS" }));
    const client = new OutpostsClient({ fetch });

    await client.getSiteAddress({ SiteId: SITE_ID, AddressType: "OPERATING_ADDRESS" });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/sites/${SITE_ID}/address`);
    expect(url.searchParams.get("AddressType")).toBe("OPERATING_ADDRESS");
  });

  test("untagResource sends tagKeys as repeated query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OutpostsClient({ fetch });

    await client.untagResource({ ResourceArn: RESOURCE_ARN, tagKeys: ["env", "team"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("updateSite PATCHes only the mutable body fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ Site: { SiteId: SITE_ID } }));
    const client = new OutpostsClient({ fetch });

    await client.updateSite({ SiteId: SITE_ID, Name: "renamed" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(new URL(call.url).pathname).toBe(`/sites/${SITE_ID}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Name: "renamed" });
  });

  test("cancelOrder POSTs to the cancel sub-path without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OutpostsClient({ fetch });

    await client.cancelOrder({ OrderId: ORDER_ID });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/orders/${ORDER_ID}/cancel`);
    expect(call.body).toBeUndefined();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Outposts: [] });
    });
    const client = new OutpostsClient({ fetch, maxRetries: 2 });

    const res = await client.listOutposts();

    expect(res.Outposts).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws OutpostsApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new OutpostsClient({ fetch });

    let caught: unknown;
    try {
      await client.getSite({ SiteId: SITE_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OutpostsApiError);
    const apiError = caught as OutpostsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new OutpostsClient({ fetch, maxRetries: 1 });

    await expect(client.listSites()).rejects.toBeInstanceOf(OutpostsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OutpostsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listOrders()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OutpostsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listCatalogItems()).rejects.toThrow();
  });

  test("rejects CRLF injection in caller supplied headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OutpostsClient({ fetch });

    await expect(
      client.getSite({ SiteId: SITE_ID }, { headers: { "X-Evil": "a\r\nInjected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        OrderId: ORDER_ID,
        OutpostId: OUTPOST_ID,
        SiteId: SITE_ID,
        CatalogItemId: "OR-ABCDEFG",
        ConnectionId: "conn",
        ResourceArn: RESOURCE_ARN,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 26 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(26);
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
    expect(findTool("GetOutpost")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetOrder")?.inputSchema.safeParse({ OrderId: "not-an-order" }).success).toBe(false);
    expect(findTool("GetCatalogItem")?.inputSchema.safeParse({ CatalogItemId: "nope" }).success).toBe(false);
    expect(findTool("GetSiteAddress")?.inputSchema.safeParse({ SiteId: SITE_ID }).success).toBe(false);
    expect(
      findTool("GetSiteAddress")?.inputSchema.safeParse({
        SiteId: SITE_ID,
        AddressType: "OPERATING_ADDRESS",
      }).success
    ).toBe(true);
    expect(findTool("CreateOutpost")?.inputSchema.safeParse({ Name: "n" }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Outposts: [{ OutpostId: OUTPOST_ID }] }));
    const client = new OutpostsClient({ fetch });

    const res = await callTool("ListOutposts", { MaxResults: 1 }, client);

    expect((res as { Outposts?: unknown[] }).Outposts).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/outposts?MaxResults=1`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OutpostsClient({ fetch });

    await expect(callTool("GetOrder", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
