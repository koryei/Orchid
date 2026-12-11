import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATIONS,
  SDK_ENDPOINTS,
  SesApiError,
  SesClient,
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

const BASE = "https://email.us-east-1.amazonaws.com";

describe("SesClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().origin).toBe(BASE);
    expect(new SesClient({ region: "eu-west-1" }).buildUrl("/v2/email/account")).toBe(
      "https://email.eu-west-1.amazonaws.com/v2/email/account"
    );
  });

  test("getAccount sends a GET to /v2/email/account with default headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ SendingEnabled: true }));
    const client = new SesClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.getAccount();

    expect(res.SendingEnabled).toBe(true);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v2/email/account`);
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(call.body).toBeUndefined();
  });

  test("createConfigurationSet posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SesClient({ fetch });

    await client.createConfigurationSet({ ConfigurationSetName: "orders" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe("/v2/email/configuration-sets");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ConfigurationSetName: "orders" });
  });

  test("path parameters are substituted and percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SesClient({ fetch });

    await client.getContact({
      ContactListName: "my list",
      EmailAddress: "a+b@example.com",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(
      "/v2/email/contact-lists/my%20list/contacts/a%2Bb%40example.com"
    );
  });

  test("query parameters expand arrays and skip undefined values", async () => {
    const { fetch, calls } = mockFetch(() => json({ BlacklistReport: {} }));
    const client = new SesClient({ fetch });

    await client.getBlacklistReports({ BlacklistItemNames: ["1.2.3.4", "5.6.7.8"] });
    await client.listConfigurationSets({ NextToken: undefined, PageSize: 5 });

    const first = new URL(callAt(calls, 0).url);
    expect(first.searchParams.getAll("BlacklistItemNames")).toEqual(["1.2.3.4", "5.6.7.8"]);
    const second = new URL(callAt(calls, 1).url);
    expect(second.searchParams.get("NextToken")).toBeNull();
    expect(second.searchParams.get("PageSize")).toBe("5");
  });

  test("the documentation fragment of an OpenAPI path is never sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [] }));
    const client = new SesClient({ fetch });

    await client.listTagsForResource({ ResourceArn: "arn:aws:ses:us-east-1:1:identity/x" });

    const call = callAt(calls, 0);
    expect(call.url).not.toContain("#");
    expect(new URL(call.url).pathname).toBe("/v2/email/tags");
  });

  test("retries on 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ ConfigurationSets: [] });
    });
    const client = new SesClient({ fetch, maxRetries: 2 });

    const res = await client.listConfigurationSets();

    expect(res.ConfigurationSets).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws SesApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new SesClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.listConfigurationSets();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SesApiError);
    const apiError = caught as SesApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text when the response is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("<ok/>", { status: 200 }));
    const client = new SesClient({ fetch });

    const raw: unknown = await client.getAccount();

    expect(raw).toBe("<ok/>");
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v2/email/account")).toBe(`${BASE}/v2/email/account`);
  });

  test("rejects a missing path parameter", () => {
    expect(() => fillPath("/a/{Missing}", {})).toThrow(/Missing path parameter/);
  });

  test("honours an already aborted external signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SesClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getAccount()).rejects.toThrow();
  });

  test("call dispatches by operation id and rejects unknown ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ MessageId: "m-1" }));
    const client = new SesClient({ fetch });

    await client.call("SendEmail", { body: { Content: {} } });

    expect(callAt(calls, 0).method).toBe("POST");
    expect(new URL(callAt(calls, 0).url).pathname).toBe("/v2/email/outbound-emails");
    expect(() => client.call("Nope")).toThrow(/Unknown operation/);
  });
});

describe("appendQuery", () => {
  test("writes scalars and repeats arrays", () => {
    const url = new URL(`${BASE}/x`);
    appendQuery(url, { A: "1", B: [1, 2], C: undefined, D: true });
    expect(url.searchParams.get("A")).toBe("1");
    expect(url.searchParams.getAll("B")).toEqual(["1", "2"]);
    expect(url.searchParams.get("C")).toBeNull();
    expect(url.searchParams.get("D")).toBe("true");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(keys).toContain("POST /v2/email/outbound-emails");
    expect(keys).toContain("GET /v2/email/account");
    expect(keys).toContain("PUT /v1/email/identities/{EmailIdentity}/dkim/signing");
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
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
    expect(findTool("GET_GetEmailIdentity")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GET_GetEmailIdentity")?.inputSchema.safeParse({ EmailIdentity: "a@b.c" }).success
    ).toBe(true);
    expect(
      findTool("POST_SendEmail")?.inputSchema.safeParse({ body: { Destination: {} } }).success
    ).toBe(false);
    expect(
      findTool("POST_SendEmail")?.inputSchema.safeParse({ body: { Content: {} } }).success
    ).toBe(true);
    expect(findTool("POST_SendEmail")?.inputSchema.safeParse({ Extra: 1 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ EmailIdentities: [] }));
    const client = new SesClient({ fetch });

    const res = await callTool("GET_ListEmailIdentities", { PageSize: 10 }, client);

    expect((res as JsonObject).EmailIdentities).toEqual([]);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).searchParams.get("PageSize")).toBe("10");
  });

  test("handler forwards path parameters and the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ MessageId: "m-2" }));
    const client = new SesClient({ fetch });

    const res = await callTool(
      "POST_SendEmail",
      { body: { FromEmailAddress: "a@b.c", Content: { Simple: {} } } },
      client
    );

    expect((res as JsonObject).MessageId).toBe("m-2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      FromEmailAddress: "a@b.c",
      Content: { Simple: {} },
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SesClient({ fetch });

    await expect(callTool("GET_GetEmailIdentity", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
