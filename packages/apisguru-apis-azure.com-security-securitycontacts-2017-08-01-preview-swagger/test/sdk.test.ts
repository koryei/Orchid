import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityContactsClient,
  createClient,
  type FetchLike,
  type SecurityContact,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const CONTACT: SecurityContact = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/securityContacts/default1`,
  name: "default1",
  type: "Microsoft.Security/securityContacts",
  properties: {
    alertNotifications: "On",
    alertsToAdmins: "Off",
    email: "john@contoso.com",
    phone: "(214)275-4038",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      "PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityContactsClient", () => {
  test("listSecurityContacts targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [CONTACT], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SecurityContactsClient({ fetch, token: "secret-token" });
    const result = await client.listSecurityContacts(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/securityContacts`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getSecurityContact resolves the contact name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTACT));
    const client = createClient({ fetch });
    const result = await client.getSecurityContact(SUBSCRIPTION, "default1");
    expect(result).toEqual(CONTACT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/securityContacts/default1`
    );
  });

  test("create and update send JSON bodies with PUT and PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CONTACT) : json({ ...CONTACT, name: "default2" })
    );
    const client = new SecurityContactsClient({ fetch });
    const created = await client.createSecurityContact(SUBSCRIPTION, "default1", CONTACT);
    expect(created).toEqual(CONTACT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONTACT);

    const updated = await client.updateSecurityContact(SUBSCRIPTION, "default2", {
      properties: { email: "chen@contoso.com", alertNotifications: "On", alertsToAdmins: "Off" },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      properties: { email: "chen@contoso.com", alertNotifications: "On", alertsToAdmins: "Off" },
    });
    expect(updated.name).toBe("default2");
  });

  test("deleteSecurityContact resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteSecurityContact(SUBSCRIPTION, "default1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/securityContacts/default1")).toBe(true);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONTACT)
    );
    const client = new SecurityContactsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSecurityContact(SUBSCRIPTION, "default1")).resolves.toEqual(CONTACT);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const failing = new SecurityContactsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSecurityContacts(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, invalid subscription ids, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SecurityContactsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSecurityContact(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getSecurityContact("not-a-guid", "default1")).rejects.toThrow(
      "Invalid subscriptionId"
    );

    const malformed = new SecurityContactsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listSecurityContacts(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new SecurityContactsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("security_contacts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [CONTACT] }));
    const tools = createMcpTools(new SecurityContactsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "security_contacts_list");
    if (!tool) {
      throw new Error("security_contacts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [CONTACT] }));
  });

  test("security_contacts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new SecurityContactsClient({ fetch }));
    const invalid = await server.callTool("security_contacts_get", {
      subscriptionId: SUBSCRIPTION,
      securityContactName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("security_contacts_get", {
      subscriptionId: SUBSCRIPTION,
      securityContactName: "default1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("security_contacts_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTACT));
    const server = createMcpServer(new SecurityContactsClient({ fetch }));
    const result = await server.callTool("security_contacts_create", {
      subscriptionId: SUBSCRIPTION,
      securityContactName: "default1",
      body: CONTACT,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONTACT);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("security_contacts_delete returns null on success", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new SecurityContactsClient({ fetch }));
    const result = await server.callTool("security_contacts_delete", {
      subscriptionId: SUBSCRIPTION,
      securityContactName: "default1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});
