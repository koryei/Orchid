import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EssentialContactsClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  encodeResourceName,
  type Contact,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://essentialcontacts.test";

const sampleContact: Contact = {
  name: "projects/p1/contacts/c1",
  email: "ops@example.com",
  languageTag: "en",
  notificationCategorySubscriptions: ["SECURITY", "TECHNICAL"],
  validationState: "VALID",
};

describe("SDK endpoint manifest", () => {
  test("declares every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(7);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("essentialcontacts."))).toBe(true);
  });
});

describe("EssentialContactsClient", () => {
  test("lists contacts with paging parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ contacts: [sampleContact], nextPageToken: "next" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const page = await client.listContacts("projects/p1", { pageSize: 5, pageToken: "abc" });
    expect(page.contacts?.length).toBe(1);
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/projects/p1/contacts");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("abc");
  });

  test("creates a contact with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify(sampleContact) }]);
    const client = new EssentialContactsClient({ baseUrl: BASE, fetch });
    const created = await client.createContact("projects/p1", {
      email: "ops@example.com",
      languageTag: "en",
      notificationCategorySubscriptions: ["SECURITY"],
    });
    expect(created.name).toBe("projects/p1/contacts/c1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").email).toBe("ops@example.com");
  });

  test("gets, patches and deletes a single contact", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify(sampleContact) },
      { body: JSON.stringify({ ...sampleContact, languageTag: "fr" }) },
      { body: "{}" },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getContact("projects/p1/contacts/c1");
    const patched = await client.updateContact(
      "projects/p1/contacts/c1",
      { languageTag: "fr" },
      { updateMask: "languageTag" }
    );
    await client.deleteContact("projects/p1/contacts/c1");
    expect(patched.languageTag).toBe("fr");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "DELETE"]);
    const patchUrl = new URL(calls[1]?.url ?? "");
    expect(patchUrl.pathname).toBe("/v1/projects/p1/contacts/c1");
    expect(patchUrl.searchParams.get("updateMask")).toBe("languageTag");
  });

  test("computes contacts for repeated notification categories", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ contacts: [sampleContact] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const computed = await client.computeContacts("organizations/o1", {
      notificationCategories: ["SECURITY", "BILLING"],
    });
    expect(computed.contacts?.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/organizations/o1/contacts:compute");
    expect(url.searchParams.getAll("notificationCategories")).toEqual(["SECURITY,BILLING"]);
  });

  test("sends a test message to the given contacts", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.sendTestMessage("projects/p1", {
      contacts: ["projects/p1/contacts/c1"],
      notificationCategory: "SECURITY",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/contacts:sendTestMessage");
    expect(JSON.parse(calls[0]?.body ?? "{}").notificationCategory).toBe("SECURITY");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "rate limited", headers: { "retry-after": "0" } },
      { body: JSON.stringify(sampleContact) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const contact = await client.getContact("projects/p1/contacts/c1");
    expect(contact.email).toBe("ops@example.com");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: 404, message: "not found" } }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    await expect(client.getContact("projects/p1/contacts/missing")).rejects.toBeInstanceOf(ApiError);
    try {
      await client.getContact("projects/p1/contacts/missing");
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("appends the api key and bearer token", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify(sampleContact) }]);
    const client = createClient({ baseUrl: BASE, fetch, apiKey: "k1", accessToken: "t1" });
    await client.getContact("folders/f1/contacts/c1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k1");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer t1");
  });

  test("rejects CRLF header injection and path traversal", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
    expect(() => encodeResourceName("projects/../../admin")).toThrow();
    expect(() => encodeResourceName("")).toThrow();
    expect(() => buildUrl(BASE, "/v1/{name}", {})).toThrow("Missing path parameter");
    expect(() => buildUrl("ftp://example.com", "/v1/{name}", { name: "projects/p1" })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getContact("projects/p1/contacts/c1")).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one strict tool per endpoint with handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify(sampleContact) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "essentialcontacts_getContact",
      { name: "projects/p1/contacts/c1" },
      context
    );
    expect(result).toEqual(sampleContact);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/contacts/c1");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("essentialcontacts_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("essentialcontacts_getContact", { name: "" }, context)).rejects.toThrow();
    await expect(
      callTool("essentialcontacts_listContacts", { parent: "projects/p1", extra: 1 }, context)
    ).rejects.toThrow();
    await expect(
      callTool("essentialcontacts_createContact", { parent: "projects/p1", contact: { email: "a@b.c" } }, context)
    ).rejects.toThrow();
  });

  test("routes compute and test-message tools to their endpoints", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ contacts: [] }) }, { body: "{}" }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool(
      "essentialcontacts_computeContacts",
      { parent: "folders/f1", notificationCategories: ["ALL"] },
      context
    );
    await callTool(
      "essentialcontacts_sendTestMessage",
      { resource: "folders/f1", request: { contacts: ["folders/f1/contacts/c1"], notificationCategory: "ALL" } },
      context
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/folders/f1/contacts:compute");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/folders/f1/contacts:sendTestMessage");
  });
});
