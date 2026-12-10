import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PeopleClient, PeopleApiError, SDK_ENDPOINTS, buildUrl, encodePathValue } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

interface ClientExtras {
  maxRetries?: number;
  baseDelayMs?: number;
  apiKey?: string;
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: ClientExtras = {}): PeopleClient {
  return new PeopleClient({
    baseUrl: "https://people.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    apiKey: extra.apiKey,
  });
}

describe("PeopleClient", () => {
  test("contactGroupsList issues a bearer-authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { contactGroups: [], totalItems: 0 }));
    const client = makeClient(fetch);
    const result = await client.contactGroupsList({ pageSize: 5, syncToken: "sync-1" });
    expect(result.totalItems).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://people.googleapis.com/v1/contactGroups?pageSize=5&syncToken=sync-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("contactGroupsCreate sends a JSON body and returns the created group", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { resourceName: "contactGroups/9", name: "friends" })
    );
    const client = makeClient(fetch);
    const group = await client.contactGroupsCreate({ contactGroup: { name: "friends" } });
    expect(group.name).toBe("friends");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://people.googleapis.com/v1/contactGroups");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ contactGroup: { name: "friends" } });
  });

  test("peopleGet interpolates a hierarchical resource name into the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { resourceName: "people/me" }));
    const client = makeClient(fetch);
    const person = await client.peopleGet("people/me", { personFields: "names,emailAddresses" });
    expect(person.resourceName).toBe("people/me");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://people.googleapis.com/v1/people/me?personFields=names%2CemailAddresses");
  });

  test("peopleConnectionsList appends repeated array query values", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { connections: [], totalPeople: 0 }));
    const client = makeClient(fetch);
    await client.peopleConnectionsList("people/me", {
      sources: ["READ_SOURCE_TYPE_CONTACT", "READ_SOURCE_TYPE_PROFILE"],
      requestSyncToken: true,
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/people/me/connections");
    expect(url.searchParams.getAll("sources")).toEqual([
      "READ_SOURCE_TYPE_CONTACT",
      "READ_SOURCE_TYPE_PROFILE",
    ]);
    expect(url.searchParams.get("requestSyncToken")).toBe("true");
  });

  test("peopleDeleteContact tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.peopleDeleteContact("people/42")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://people.googleapis.com/v1/people/42:deleteContact");
  });

  test("contactGroupsMembersModify posts to the members:modify path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { notFoundResourceNames: [] }));
    const client = makeClient(fetch);
    const result = await client.contactGroupsMembersModify("contactGroups/7", {
      resourceNamesToAdd: ["people/1"],
    });
    expect(result.notFoundResourceNames).toEqual([]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://people.googleapis.com/v1/contactGroups/7/members:modify");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ resourceNamesToAdd: ["people/1"] });
  });

  test("sends the configured API key as a query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { apiKey: "api-key-123" });
    await client.peopleSearchContacts({ query: "ada" });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("key")).toBe("api-key-123");
    expect(url.searchParams.get("query")).toBe("ada");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { people: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.peopleListDirectoryPeople({ readMask: "names" });
    expect(result.people).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a PeopleApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Requested entity was not found.", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.peopleGet("people/missing").catch((e: unknown) => e);
    expect(err instanceof PeopleApiError).toBe(true);
    const apiError = err as PeopleApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Requested entity was not found.");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new PeopleClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.peopleGet("people/me");
    await client.peopleGet("people/me");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new PeopleClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.peopleGet("people/me")).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path segments and appends query strings", () => {
    const url = buildUrl("https://people.googleapis.com", "/v1/{resourceName}", { resourceName: "people/42" }, {
      limit: 10,
      cursor: undefined,
    });
    expect(url).toBe("https://people.googleapis.com/v1/people/42?limit=10");
  });

  test("encodes reserved characters inside a path segment", () => {
    const url = buildUrl("https://people.googleapis.com", "/v1/{resourceName}", { resourceName: "contactGroups/a b" });
    expect(url).toBe("https://people.googleapis.com/v1/contactGroups/a%20b");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://people.googleapis.com", "/v1/{resourceName}", { resourceName: "people/../admin" })).toThrow();
    expect(() => buildUrl("https://people.googleapis.com", "/v1/{resourceName}", { resourceName: ".." })).toThrow();
    expect(() => buildUrl("https://people.googleapis.com", "/v1/{resourceName}", { resourceName: "people//x" })).toThrow();
  });

  test("rejects backslashes, percent escapes and CRLF in path parameters", () => {
    expect(() => encodePathValue("people\\42")).toThrow();
    expect(() => encodePathValue("people%2f42")).toThrow();
    expect(() => encodePathValue("people/42\r\nX-Injected: 1")).toThrow();
    expect(() => encodePathValue("")).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/people/me")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://people.googleapis.com", "/v1/{resourceName}/connections")).toThrow(
      "Missing required path parameter: resourceName"
    );
  });

  test("never emits CR or LF into the query string", () => {
    const url = buildUrl("https://people.googleapis.com", "/v1/people/me", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("every tool name is unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(MCP_TOOLS_BY_NAME.size).toBe(MCP_TOOLS.length);
  });

  test("contact_groups_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { contactGroups: [{ name: "friends" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("contact_groups_list", { pageSize: 10 }, client);
    expect(result).toEqual({ contactGroups: [{ name: "friends" }] });
    expect(calls[0]?.url).toBe("https://people.googleapis.com/v1/contactGroups?pageSize=10");
  });

  test("people_create_contact handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { resourceName: "people/1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "people_create_contact",
      { personFields: "names", body: { names: [{ givenName: "Ada" }] } },
      client
    );
    expect(result).toEqual({ resourceName: "people/1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://people.googleapis.com/v1/people:createContact?personFields=names");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ names: [{ givenName: "Ada" }] });
  });

  test("people_update_contact_photo handler interpolates the resource name and posts the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { person: { resourceName: "people/5" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "people_update_contact_photo",
      { resourceName: "people/5", body: { photoBytes: "cGhvdG8=" } },
      client
    );
    expect(result).toEqual({ person: { resourceName: "people/5" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://people.googleapis.com/v1/people/5:updateContactPhoto");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ photoBytes: "cGhvdG8=" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("people_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceName: "people/me", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceName: "people/me" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("covers all 23 operations of the People API v1 document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-people-v1-openapi", "test"))).toBe(true);
  });
});
