import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  Route53DomainsApiError,
  Route53DomainsClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiResult,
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

/** Reads one field of a response body without trusting its shape. */
function field(body: ApiResult, key: string): unknown {
  return body[key];
}

/** Reads one field of a response array element. */
function item(value: unknown, index: number): ApiResult {
  const list = Array.isArray(value) ? value : [];
  const entry = list[index];
  return entry !== null && typeof entry === "object" ? (entry as ApiResult) : {};
}

const BASE = "https://route53domains.us-east-1.amazonaws.com";
const CONTACT = {
  FirstName: "Ada",
  LastName: "Lovelace",
  ContactType: "PERSON" as const,
  AddressLine1: "1 Analytical Way",
  City: "London",
  CountryCode: "GB",
  ZipCode: "EC1A 1BB",
  PhoneNumber: "+44.2079460000",
  Email: "ada@example.com",
};

describe("Route53DomainsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=Route53Domains_v20140515.ListDomains")).toBe(
      `${BASE}/#X-Amz-Target=Route53Domains_v20140515.ListDomains`
    );
    expect(new Route53DomainsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://route53domains.eu-west-1.amazonaws.com/"
    );
  });

  test("registerDomain POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ OperationId: "op-1" }));
    const client = new Route53DomainsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.registerDomain({
      DomainName: "example.com",
      DurationInYears: 1,
      AdminContact: CONTACT,
      RegistrantContact: CONTACT,
      TechContact: CONTACT,
    });

    expect(field(res, "OperationId")).toBe("op-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Route53Domains_v20140515.RegisterDomain`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "Route53Domains_v20140515.RegisterDomain"
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DomainName).toBe("example.com");
    expect(sent.DurationInYears).toBe(1);
  });

  test("listDomains keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ Domains: [], NextPageMarker: "next-2" }));
    const client = new Route53DomainsClient({ fetch });

    const res = await client.listDomains({ MaxItems: 5, Marker: "page-1" });

    expect(field(res, "NextPageMarker")).toBe("next-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxItems=5&Marker=page-1#X-Amz-Target=Route53Domains_v20140515.ListDomains`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("Route53Domains_v20140515.ListDomains");
  });

  test("getOperationDetail sends the operation selector and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ OperationId: "op-9", Status: "SUCCESSFUL" }));
    const client = new Route53DomainsClient({ fetch });

    const res = await client.getOperationDetail({ OperationId: "op-9" });

    expect(field(res, "Status")).toBe("SUCCESSFUL");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=Route53Domains_v20140515.GetOperationDetail`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ OperationId: "op-9" });
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ TagList: [{ Key: "team", Value: "platform" }] });
    });
    const client = new Route53DomainsClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForDomain({ DomainName: "example.com" });

    expect(item(field(res, "TagList"), 0).Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws Route53DomainsApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInput", message: "bad domain" }, 400)
    );
    const client = new Route53DomainsClient({ fetch });

    let caught: unknown;
    try {
      await client.getDomainDetail({ DomainName: "example.com" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Route53DomainsApiError);
    const apiError = caught as Route53DomainsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidInput");
    expect((apiError.body as JsonObject).message).toBe("bad domain");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new Route53DomainsClient({ fetch, maxRetries: 1 });

    await expect(
      client.renewDomain({ DomainName: "example.com", CurrentExpiryYear: 2030 })
    ).rejects.toBeInstanceOf(Route53DomainsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Route53DomainsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.updateTagsForDomain({ DomainName: "example.com", TagsToUpdate: [{ Key: "k", Value: "v" }] })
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
    const client = new Route53DomainsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteDomain({ DomainName: "example.com" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Route53Domains_v20140515.ViewBilling")).toBe(
      `${BASE}/#X-Amz-Target=Route53Domains_v20140515.ViewBilling`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=Route53Domains_v20140515.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 34 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    expect(OPERATION_IDS).toHaveLength(34);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(34);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=Route53Domains_v20140515.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    expect(findTool("RegisterDomain")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("RegisterDomain")?.inputSchema.safeParse({
        DomainName: "example.com",
        DurationInYears: 1,
        AdminContact: CONTACT,
        RegistrantContact: CONTACT,
        TechContact: CONTACT,
      }).success
    ).toBe(true);
    expect(findTool("DeleteDomain")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CheckDomainAvailability")?.inputSchema.safeParse({ DomainName: "example.com" })
        .success
    ).toBe(true);
    expect(findTool("ListDomains")?.inputSchema.safeParse({ MaxItems: 5000 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Domains: [{ DomainName: "example.com", AutoRenew: true }] })
    );
    const client = new Route53DomainsClient({ fetch });

    const res = (await callTool("ListDomains", { MaxItems: 2 }, client)) as ApiResult;

    expect(item(field(res, "Domains"), 0).DomainName).toBe("example.com");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxItems=2#X-Amz-Target=Route53Domains_v20140515.ListDomains`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Route53Domains_v20140515.ListDomains");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53DomainsClient({ fetch });

    await expect(callTool("GetOperationDetail", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
