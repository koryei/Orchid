import { describe, expect, test } from "bun:test";
import {
  ConnectCasesApiError,
  ConnectCasesClient,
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

const BASE = "https://cases.us-east-1.amazonaws.com";
const DOMAIN_ID = "domain-00000000-1111-2222-3333-444444444444";
const FIELD_ID = "field-abc123";
const CASE_ID = "case-abc123";
const TEMPLATE_ID = "template-abc123";
const LAYOUT_ID = "layout-abc123";
const DOMAIN_ARN = "arn:aws:cases:us-east-1:123456789012:domain/domain-abc123";

describe("ConnectCasesClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/domains")).toBe(`${BASE}/domains`);
    expect(new ConnectCasesClient({ region: "eu-west-1" }).buildUrl("/domains")).toBe(
      "https://cases.eu-west-1.amazonaws.com/domains"
    );
  });

  test("createDomain POSTs the JSON body to /domains", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ domainArn: DOMAIN_ARN, domainId: DOMAIN_ID, domainStatus: "Active" })
    );
    const client = new ConnectCasesClient({ fetch, headers: { "X-Custom": "yes" } });

    const res = await client.createDomain({ name: "support" });

    expect(res.domainId).toBe(DOMAIN_ID);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/domains`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Custom")).toBe("yes");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("support");
  });

  test("getCase POSTs the body and forwards nextToken in the query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ fields: [], templateId: TEMPLATE_ID, nextToken: "t2" })
    );
    const client = new ConnectCasesClient({ fetch });

    const res = await client.getCase(DOMAIN_ID, CASE_ID, {
      fields: [{ id: FIELD_ID }],
      nextToken: "t1",
    });

    expect(res.templateId).toBe(TEMPLATE_ID);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("POST");
    expect(url.pathname).toBe(`/domains/${DOMAIN_ID}/cases/${CASE_ID}`);
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ fields: [{ id: FIELD_ID }], nextToken: "t1" });
  });

  test("deleteDomain escapes the identifier and tolerates an empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ConnectCasesClient({ fetch });

    await client.deleteDomain("domain/with space");

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(new URL(call.url).pathname).toBe("/domains/domain%2Fwith%20space");
  });

  test("createRelatedItem keeps the trailing slash of the spec path", async () => {
    const { fetch, calls } = mockFetch(() => json({ relatedItemId: "rel-1" }));
    const client = new ConnectCasesClient({ fetch });

    await client.createRelatedItem(DOMAIN_ID, CASE_ID, {
      content: { comment: { body: "hi", contentType: "Text/Plain" } },
      type: "Comment",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(
      `/domains/${DOMAIN_ID}/cases/${CASE_ID}/related-items/`
    );
  });

  test("untagResource repeats tagKeys in the query string keeping the fragment", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ConnectCasesClient({ fetch });

    await client.untagResource(DOMAIN_ARN, ["team", "owner"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(DOMAIN_ARN)}?tagKeys=team&tagKeys=owner#tagKeys`
    );
  });

  test("listTemplates forwards pagination and repeated status filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ templates: [{ templateId: TEMPLATE_ID }] }));
    const client = new ConnectCasesClient({ fetch });

    const res = await client.listTemplates(DOMAIN_ID, {
      maxResults: 10,
      nextToken: "t1",
      status: ["Active", "Inactive"],
    });

    expect(res.templates).toHaveLength(1);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("POST");
    expect(url.pathname).toBe(`/domains/${DOMAIN_ID}/templates-list`);
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(url.searchParams.getAll("status")).toEqual(["Active", "Inactive"]);
    expect(call.body).toBeUndefined();
  });

  test("batchPutFieldOptions PUTs options to the field options path", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [] }));
    const client = new ConnectCasesClient({ fetch });

    await client.batchPutFieldOptions(DOMAIN_ID, FIELD_ID, {
      options: [{ active: true, name: "High", value: "high" }],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(new URL(call.url).pathname).toBe(`/domains/${DOMAIN_ID}/fields/${FIELD_ID}/options`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.options as unknown[]).length).toBe(1);
  });

  test("getLayout GETs semantics via POST without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ layoutId: LAYOUT_ID, name: "default" }));
    const client = new ConnectCasesClient({ fetch });

    const res = await client.getLayout(DOMAIN_ID, LAYOUT_ID);

    expect(res.name).toBe("default");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(`/domains/${DOMAIN_ID}/layouts/${LAYOUT_ID}`);
    expect(call.body).toBeUndefined();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tags: { team: "core" } });
    });
    const client = new ConnectCasesClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource(DOMAIN_ARN);

    expect(res.tags?.team).toBe("core");
    expect(calls).toHaveLength(2);
  });

  test("throws ConnectCasesApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new ConnectCasesClient({ fetch });

    let caught: unknown;
    try {
      await client.getDomain(DOMAIN_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ConnectCasesApiError);
    const apiError = caught as ConnectCasesApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.operationId).toBe("GetDomain");
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ConnectCasesClient({ fetch, maxRetries: 1 });

    await expect(client.getTemplate(DOMAIN_ID, TEMPLATE_ID)).rejects.toBeInstanceOf(
      ConnectCasesApiError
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
    const client = new ConnectCasesClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getDomain(DOMAIN_ID)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ConnectCasesClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.searchCases(DOMAIN_ID)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/domains")).toBe(`${BASE}/domains`);
  });

  test("every endpoint path resolves against the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("appendQuery", () => {
  test("drops undefined values and preserves fragments", () => {
    expect(appendQuery("/domains", { a: undefined })).toBe("/domains");
    expect(appendQuery("/domains", { a: "1" })).toBe("/domains?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p#f", { a: ["1", "2"] })).toBe("/p?a=1&a=2#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 30 unique operations covering every spec method", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(30);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST", "PUT"]);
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
    expect(findTool("DeleteDomain")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteDomain")?.inputSchema.safeParse({ domainId: DOMAIN_ID }).success).toBe(
      true
    );
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ arn: 42 }).success).toBe(false);
    expect(findTool("BatchGetField")?.inputSchema.safeParse({ domainId: DOMAIN_ID, fields: [] }).success).toBe(
      false
    );
    expect(
      findTool("ListTemplates")?.inputSchema.safeParse({ domainId: DOMAIN_ID, maxResults: 500 })
        .success
    ).toBe(false);
    expect(findTool("UpdateField")?.inputSchema.safeParse({ domainId: DOMAIN_ID }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ domainId: DOMAIN_ID, name: "support" }));
    const client = new ConnectCasesClient({ fetch });

    const res = await callTool("GetDomain", { domainId: DOMAIN_ID }, client);

    expect((res as { name?: string }).name).toBe("support");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/domains/${DOMAIN_ID}`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConnectCasesClient({ fetch });

    await expect(callTool("UpdateField", { domainId: DOMAIN_ID }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
