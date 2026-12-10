import { describe, expect, test } from "bun:test";
import {
  CustomerProfilesApiError,
  CustomerProfilesClient,
  DEFAULT_BASE_URL,
  OPERATIONS,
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

function errorMessage(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  throw new Error("expected the call to throw");
}

const BASE = "https://profile.us-east-1.amazonaws.com";
const DOMAIN = "my-domain";
const PROFILE_ID = "0123456789abcdef0123456789abcdef";

describe("CustomerProfilesClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/domains")).toBe(`${BASE}/domains`);
    expect(new CustomerProfilesClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://profile.eu-west-1.amazonaws.com"
    );
  });

  test("createDomain POSTs a JSON body to the templated domain path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DomainName: DOMAIN, DefaultExpirationDays: 30 })
    );
    const client = new CustomerProfilesClient({ fetch, headers: { "X-Amz-Date": "20240101" } });

    const res = await client.createDomain({ DomainName: DOMAIN }, { DefaultExpirationDays: 30 });

    expect(res.DomainName).toBe(DOMAIN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/domains/${DOMAIN}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ DefaultExpirationDays: 30 });
  });

  test("getDomain issues a GET without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ DomainName: DOMAIN }));
    const client = new CustomerProfilesClient({ fetch });

    await client.getDomain({ DomainName: DOMAIN });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(`${BASE}/domains/${DOMAIN}`);
  });

  test("listDomains mirrors pagination into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Items: [], NextToken: "t2" }));
    const client = new CustomerProfilesClient({ fetch });

    const res = await client.listDomains({ "next-token": "t1", "max-results": 5 });

    expect(res.NextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/domains?next-token=t1&max-results=5`);
  });

  test("path parameters are URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerProfilesClient({ fetch });

    await client.getProfileObjectType({ DomainName: "a b/c", ObjectTypeName: "t-1" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/domains/a%20b%2Fc/object-types/t-1`);
  });

  test("requires every templated path parameter", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerProfilesClient({ fetch });

    expect(errorMessage(() => client.getDomain({}))).toMatch(/Missing path parameter: DomainName/);
    expect(calls).toHaveLength(0);
  });

  test("requires the documented request body", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerProfilesClient({ fetch });

    expect(
      errorMessage(() =>
        client.request({ operationId: "CreateDomain", pathParams: { DomainName: DOMAIN } })
      )
    ).toMatch(/requires a request body/);
    expect(calls).toHaveLength(0);
  });

  test("requires required query parameters", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerProfilesClient({ fetch });

    expect(
      errorMessage(() =>
        client.untagResource({ resourceArn: "arn:aws:profile:us-east-1:1:domain/d" }, {})
      )
    ).toMatch(/Missing query parameter: tagKeys/);
    expect(calls).toHaveLength(0);
  });

  test("untagResource sends tagKeys in the query of a DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerProfilesClient({ fetch });
    const arn = "arn:aws:profile:us-east-1:1:domain/d";

    await client.untagResource({ resourceArn: arn }, { tagKeys: "a,b" });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("DELETE");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(arn)}`);
    expect(url.searchParams.get("tagKeys")).toBe("a,b");
  });

  test("PutIntegration uses the PUT verb on the integrations collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ DomainName: DOMAIN }));
    const client = new CustomerProfilesClient({ fetch });

    await client.putIntegration({ DomainName: DOMAIN }, { Uri: "s3://bucket" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/domains/${DOMAIN}/integrations`);
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ DomainName: DOMAIN });
    });
    const client = new CustomerProfilesClient({ fetch, maxRetries: 2 });

    const res = await client.getDomain({ DomainName: DOMAIN });

    expect(res.DomainName).toBe(DOMAIN);
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and gives up after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CustomerProfilesClient({ fetch, maxRetries: 1 });

    await expect(client.getDomain({ DomainName: DOMAIN })).rejects.toBeInstanceOf(
      CustomerProfilesApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("maps documented error statuses to their exception codes", async () => {
    const { fetch } = mockFetch(() => json({ message: "domain missing" }, 481));
    const client = new CustomerProfilesClient({ fetch });

    let caught: unknown;
    try {
      await client.getDomain({ DomainName: DOMAIN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CustomerProfilesApiError);
    const apiError = caught as CustomerProfilesApiError;
    expect(apiError.status).toBe(481);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect(apiError.operationId).toBe("GetDomain");
    expect((apiError.body as JsonObject).message).toBe("domain missing");
  });

  test("prefers an error code carried in the response body", async () => {
    const { fetch } = mockFetch(() => json({ __type: "com.amazon#ThrottlingException" }, 429));
    const client = new CustomerProfilesClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getDomain({ DomainName: DOMAIN });
    } catch (err) {
      caught = err;
    }

    expect((caught as CustomerProfilesApiError).code).toBe("ThrottlingException");
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CustomerProfilesClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getDomain({ DomainName: DOMAIN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CustomerProfilesClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getDomain({ DomainName: DOMAIN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/domains")).toBe(`${BASE}/domains`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, {
        DomainName: DOMAIN,
        CalculatedAttributeName: "ca",
        EventStreamName: "es",
        ObjectTypeName: "ot",
        WorkflowId: PROFILE_ID,
        ProfileId: PROFILE_ID,
        JobId: PROFILE_ID,
        TemplateId: "tpl",
        resourceArn: "arn:aws:profile:us-east-1:1:domain/d",
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("helpers", () => {
  test("appendQuery drops empty values and keeps fragments", () => {
    expect(appendQuery("/domains", { a: undefined })).toBe("/domains");
    expect(appendQuery("/domains", { a: "1" })).toBe("/domains?a=1");
    expect(appendQuery("/x?y=0#frag", { a: "1" })).toBe("/x?y=0&a=1#frag");
    expect(appendQuery("/x", { flag: false })).toBe("/x?flag=false");
  });

  test("fillPath substitutes every placeholder and rejects missing ones", () => {
    expect(fillPath("/a/{X}/b/{Y}", { X: "1", Y: 2 })).toBe("/a/1/b/2");
    expect(() => fillPath("/a/{X}", {})).toThrow(/Missing path parameter: X/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one endpoint per operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(50);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
    }
  });

  test("includes the documented verb collisions on shared paths", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("GET /domains/{DomainName}/matches")).toBe(true);
    expect(keys.has("POST /domains/{DomainName}/matches")).toBe(true);
    expect(keys.has("GET /domains/{DomainName}/integrations")).toBe(true);
    expect(keys.has("POST /domains/{DomainName}/integrations")).toBe(true);
    expect(keys.has("PUT /domains/{DomainName}/integrations")).toBe(true);
    expect(keys.has("POST /domains/{DomainName}/profiles")).toBe(true);
    expect(keys.has("PUT /domains/{DomainName}/profiles")).toBe(true);
    expect(keys.has("POST /domains/{DomainName}/profiles/objects")).toBe(true);
    expect(keys.has("PUT /domains/{DomainName}/profiles/objects")).toBe(true);
    expect(keys.has("GET /domains/{DomainName}")).toBe(true);
    expect(keys.has("PUT /domains/{DomainName}")).toBe(true);
    expect(keys.has("POST /domains/{DomainName}")).toBe(true);
    expect(keys.has("DELETE /domains/{DomainName}")).toBe(true);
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
    const createDomain = findTool("CreateDomain");
    expect(createDomain).toBeDefined();
    expect(createDomain?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createDomain?.inputSchema.safeParse({ DomainName: DOMAIN, body: { DefaultExpirationDays: 1 } })
        .success
    ).toBe(true);

    const untag = findTool("UntagResource");
    expect(
      untag?.inputSchema.safeParse({ resourceArn: "arn:aws:profile:us-east-1:1:domain/d" }).success
    ).toBe(false);

    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ DomainName: DOMAIN }));
    const client = new CustomerProfilesClient({ fetch });

    const res = (await callTool("GetDomain", { DomainName: DOMAIN }, client)) as JsonObject;

    expect(res.DomainName).toBe(DOMAIN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/domains/${DOMAIN}`);
    expect(call.method).toBe("GET");
  });

  test("handler forwards query and body values", async () => {
    const { fetch, calls } = mockFetch(() => json({ Matches: [] }));
    const client = new CustomerProfilesClient({ fetch });

    await callTool(
      "GetSimilarProfiles",
      {
        DomainName: DOMAIN,
        "max-results": 10,
        body: { MatchType: "ML_BASED_MATCHING", SearchKey: "_email", SearchValue: "a@b.c" },
      },
      client
    );

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/domains/${DOMAIN}/matches?max-results=10`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toMatchObject({
      MatchType: "ML_BASED_MATCHING",
      SearchKey: "_email",
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerProfilesClient({ fetch });

    await expect(callTool("GetDomain", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
