import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const scope = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  automationAccountName: "myAutomationAccount18",
};

const credential = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount18/credentials/myCredential",
  name: "myCredential",
  properties: {
    creationTime: "2017-03-26T21:04:10.27+00:00",
    description: "my description goes here",
    lastModifiedTime: "2017-03-26T21:04:16.423+00:00",
    userName: "mylingaiah",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/credentials",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/credentials/{credentialName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/credentials/{credentialName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/credentials/{credentialName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/credentials/{credentialName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCredentials expands path parameters and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [credential], nextLink: "next" }));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const page = await client.listCredentials(scope, { skip: 100 });
    expect(page.value?.[0]?.name).toBe("myCredential");
    expect(page.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount18/credentials"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(url.searchParams.get("$skip")).toBe("100");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCredential returns the credential payload", async () => {
    const { fetch, calls } = mockFetch(() => json(credential));
    const client = createClient({ fetch });
    const result = await client.getCredential({ ...scope, credentialName: "myCredential" });
    expect(result).toEqual(credential);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/credentials/myCredential")).toBe(true);
  });

  test("createOrUpdateCredential sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(credential));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateCredential(
      { ...scope, credentialName: "myCredential" },
      {
        name: "myCredential",
        properties: { userName: "mylingaiah", password: "secret", description: "d" },
      }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "myCredential",
      properties: { userName: "mylingaiah", password: "secret", description: "d" },
    });
  });

  test("updateCredential sends a JSON PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json(credential));
    const client = new OrchidClient({ fetch });
    await client.updateCredential(
      { ...scope, credentialName: "myCredential" },
      { name: "myCredential", properties: { description: "updated" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "myCredential",
      properties: { description: "updated" },
    });
  });

  test("deleteCredential resolves on a 200 response with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteCredential({ ...scope, credentialName: "myCredential" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(credential)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCredential({ ...scope, credentialName: "myCredential" })).resolves.toEqual(
      credential
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCredential({ ...scope, credentialName: "x" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCredential({ ...scope, credentialName: "x" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCredentials(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getCredential({ ...scope, credentialName: "x" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/credentials", {}, {})).toThrow("Unsupported protocol");
    const evil = new OrchidClient({ baseUrl: "https://management.azure.com@evil.test" });
    expect(() => evil.buildUrl("/credentials", {}, {})).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(credential));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getCredential({ ...scope, credentialName: "x" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("rejects missing required path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/credentials", {}, {})).toThrow(
      "Missing required parameter: subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("credential_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(credential));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "credential_get");
    if (!tool) {
      throw new Error("credential_get tool missing");
    }
    const result = await tool.handler({ ...scope, credentialName: "myCredential" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(credential);
  });

  test("credential_list_by_automation_account forwards skip and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("credential_list_by_automation_account", {
      ...scope,
      skip: 200,
      apiVersion: "2015-10-31",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skip")).toBe("200");
  });

  test("credential_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("credential_create_or_update", {
      ...scope,
      credentialName: "myCredential",
      body: { name: "myCredential", properties: { userName: "u" } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("credential_create_or_update", {
      ...scope,
      credentialName: "myCredential",
      body: { name: "myCredential", properties: { userName: "u", password: "p" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("credential_update and credential_delete handlers execute", async () => {
    const { fetch, calls } = mockFetch(() => json(credential));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("credential_update", {
      ...scope,
      credentialName: "myCredential",
      body: { properties: { description: "next" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("credential_delete", {
      ...scope,
      credentialName: "myCredential",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted myCredential");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
