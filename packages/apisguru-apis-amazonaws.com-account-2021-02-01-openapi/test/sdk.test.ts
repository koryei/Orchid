import { describe, expect, test } from "bun:test";
import {
  AccountApiError,
  AccountClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://account.us-east-1.amazonaws.com";

describe("AccountClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listRegions")).toBe(`${BASE}/listRegions`);
    expect(new AccountClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://account.eu-west-1.amazonaws.com/"
    );
  });

  test("getContactInformation POSTs JSON and returns the parsed contact", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ContactInformation: { FullName: "Ada Lovelace", CountryCode: "GB" } })
    );
    const client = new AccountClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getContactInformation({ AccountId: "123456789012" });

    expect(res.ContactInformation?.FullName).toBe("Ada Lovelace");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/getContactInformation`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.AccountId).toBe("123456789012");
  });

  test("listRegions keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Regions: [{ RegionName: "us-east-1", RegionOptStatus: "ENABLED" }], NextToken: "t2" })
    );
    const client = new AccountClient({ fetch });

    const res = await client.listRegions({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.Regions?.[0]?.RegionOptStatus).toBe("ENABLED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/listRegions?MaxResults=5&NextToken=t1`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/listRegions", { a: undefined })).toBe("/listRegions");
    expect(appendQuery("/listRegions", { a: "1" })).toBe("/listRegions?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ RegionName: "us-east-1", RegionOptStatus: "ENABLED" });
    });
    const client = new AccountClient({ fetch, maxRetries: 2 });

    const res = await client.getRegionOptStatus({ RegionName: "us-east-1" });

    expect(res.RegionOptStatus).toBe("ENABLED");
    expect(calls).toHaveLength(2);
  });

  test("throws AccountApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new AccountClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteAlternateContact({ AlternateContactType: "BILLING" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AccountApiError);
    const apiError = caught as AccountApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AccountClient({ fetch, maxRetries: 1 });

    await expect(
      client.enableRegion({ RegionName: "af-south-1" })
    ).rejects.toBeInstanceOf(AccountApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AccountClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.disableRegion({ RegionName: "us-west-1" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AccountClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.putAlternateContact({
        AlternateContactType: "SECURITY",
        EmailAddress: "security@example.com",
        Name: "Security",
        PhoneNumber: "+1 555 0100",
        Title: "CISO",
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listRegions")).toBe(`${BASE}/listRegions`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 9 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(9);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    expect(findTool("GetAlternateContact")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetAlternateContact")?.inputSchema.safeParse({
        AlternateContactType: "BILLING",
        AccountId: "123456789012",
      }).success
    ).toBe(true);
    expect(
      findTool("GetAlternateContact")?.inputSchema.safeParse({
        AlternateContactType: "BILLING",
        AccountId: "12345",
      }).success
    ).toBe(false);
    expect(findTool("ListRegions")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(
      findTool("PutAlternateContact")?.inputSchema.safeParse({
        AlternateContactType: "SECURITY",
        EmailAddress: "not-an-email",
        Name: "Security",
        PhoneNumber: "+15550100",
        Title: "CISO",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AlternateContact: { Name: "Billing Team", AlternateContactType: "BILLING" } })
    );
    const client = new AccountClient({ fetch });

    const res = await callTool(
      "GetAlternateContact",
      { AlternateContactType: "BILLING" },
      client
    );

    const contact = (res as { AlternateContact?: { Name?: string } }).AlternateContact;
    expect(contact?.Name).toBe("Billing Team");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/getAlternateContact`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccountClient({ fetch });

    await expect(callTool("GetRegionOptStatus", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
