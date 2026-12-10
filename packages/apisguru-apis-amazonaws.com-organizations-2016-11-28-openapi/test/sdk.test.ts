import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OrganizationsApiError,
  OrganizationsClient,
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

const BASE = "https://organizations.us-east-1.amazonaws.com";
const TARGET_HEADER = "AWSOrganizationsV20161128";

describe("OrganizationsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=AWSOrganizationsV20161128.ListRoots")).toBe(
      `${BASE}/#X-Amz-Target=AWSOrganizationsV20161128.ListRoots`
    );
    expect(new OrganizationsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://organizations.eu-west-1.amazonaws.com/"
    );
  });

  test("describeAccount POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Account: { Id: "555555555555", Name: "Beta Account", Status: "ACTIVE" } })
    );
    const client = new OrganizationsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeAccount({ AccountId: "555555555555" });

    expect(res.Account?.Name).toBe("Beta Account");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSOrganizationsV20161128.DescribeAccount`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_HEADER}.DescribeAccount`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.AccountId).toBe("555555555555");
  });

  test("listAccounts keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Accounts: [{ Id: "111111111111", Status: "ACTIVE" }], NextToken: "t2" })
    );
    const client = new OrganizationsClient({ fetch });

    const res = await client.listAccounts({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.Accounts?.[0]?.Status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=AWSOrganizationsV20161128.ListAccounts`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.MaxResults).toBe(5);
    expect(sent.NextToken).toBe("t1");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/#X-Amz-Target=Op", { MaxResults: 2 })).toBe(
      "/?MaxResults=2#X-Amz-Target=Op"
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Roots: [{ Id: "r-examplerootid111", Name: "Root" }] });
    });
    const client = new OrganizationsClient({ fetch, maxRetries: 2 });

    const res = await client.listRoots();

    expect(res.Roots?.[0]?.Id).toBe("r-examplerootid111");
    expect(calls).toHaveLength(2);
  });

  test("throws OrganizationsApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new OrganizationsClient({ fetch });

    let caught: unknown;
    try {
      await client.attachPolicy({ PolicyId: "p-examplepolicyid111", TargetId: "r-examplerootid111" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OrganizationsApiError);
    const apiError = caught as OrganizationsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new OrganizationsClient({ fetch, maxRetries: 1 });

    await expect(client.listRoots()).rejects.toBeInstanceOf(OrganizationsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OrganizationsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeOrganization()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AWSOrganizationsV20161128.ListRoots")).toBe(
      `${BASE}/#X-Amz-Target=AWSOrganizationsV20161128.ListRoots`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#${endpoint.path.slice(2)}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 55 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(55);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(55);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSOrganizationsV20161128.")).toBe(true);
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
    expect(findTool("DescribeAccount")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeAccount")?.inputSchema.safeParse({ AccountId: "12345" }).success).toBe(
      false
    );
    expect(
      findTool("DescribeAccount")?.inputSchema.safeParse({ AccountId: "123456789012" }).success
    ).toBe(true);
    expect(findTool("ListRoots")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(
      findTool("ListPolicies")?.inputSchema.safeParse({ Filter: "NOT_A_POLICY_TYPE" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ OrganizationalUnit: { Id: "ou-examplerootid111-exampleouid111", Name: "Accounting" } })
    );
    const client = new OrganizationsClient({ fetch });

    const res = await callTool(
      "DescribeOrganizationalUnit",
      { OrganizationalUnitId: "ou-examplerootid111-exampleouid111" },
      client
    );

    const ou = (res as { OrganizationalUnit?: { Name?: string } }).OrganizationalUnit;
    expect(ou?.Name).toBe("Accounting");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=AWSOrganizationsV20161128.DescribeOrganizationalUnit`
    );
    expect(call.headers.get("X-Amz-Target")).toBe(
      `${TARGET_HEADER}.DescribeOrganizationalUnit`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrganizationsClient({ fetch });

    await expect(callTool("DescribeAccount", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
