import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Webhook,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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
  automationAccountName: "myAutomationAccount33",
};
const webhookName = "TestWebhook";
const collectionTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/webhooks";
const generateUriTemplate = `${collectionTemplate}/generateUri`;
const itemTemplate = `${collectionTemplate}/{webhookName}`;
const base =
  "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/webhooks";

const sampleWebhook: Webhook = {
  id: `${base}/${webhookName}`,
  name: webhookName,
  type: "Microsoft.Automation/AutomationAccounts/Webhooks",
  properties: {
    isEnabled: true,
    runbook: { name: "TestRunbook" },
    uri: "",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${collectionTemplate}`,
      `POST ${generateUriTemplate}`,
      `DELETE ${itemTemplate}`,
      `GET ${itemTemplate}`,
      `PATCH ${itemTemplate}`,
      `PUT ${itemTemplate}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listWebhooks hits the collection path with api-version and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleWebhook], nextLink: "next" }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.listWebhooks({ ...scope, filter: "name eq 'x'" });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(base);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("generateUri POSTs to the generateUri path and returns the string payload", async () => {
    const { fetch, calls } = mockFetch(() => json("https://events.azure-automation.net/webhooks?token=abc"));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const uri = await client.generateUri({ ...scope, apiVersion: "2020-01-01" });
    expect(uri).toBe("https://events.azure-automation.net/webhooks?token=abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${base}/generateUri`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getWebhook encodes the webhook name", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWebhook));
    const client = new OrchidClient({ fetch });
    const result = await client.getWebhook({ ...scope, webhookName: "a b/c" });
    expect(result.name).toBe(webhookName);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/a%20b%2Fc`);
  });

  test("createOrUpdateWebhook PUTs the JSON body and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWebhook, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      name: webhookName,
      properties: { expiryTime: "2018-03-29T22:18:13.7002872+00:00", runbook: { name: "TestRunbook" } },
    };
    const created = await client.createOrUpdateWebhook({ ...scope, webhookName, body });
    expect(created.id).toBe(sampleWebhook.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateWebhook PATCHes update parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWebhook));
    const client = new OrchidClient({ fetch });
    const body = { name: webhookName, properties: { isEnabled: false } };
    await client.updateWebhook({ ...scope, webhookName, body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteWebhook resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteWebhook({ ...scope, webhookName });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/${webhookName}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(sampleWebhook)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getWebhook({ ...scope, webhookName })).resolves.toEqual(sampleWebhook);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWebhook({ ...scope, webhookName }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listWebhooks(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getWebhook({ ...scope, webhookName })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getWebhook({ ...scope, webhookName }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/webhooks")).toThrow("Unsupported protocol");
    const strict = new OrchidClient();
    expect(() => strict.getWebhook({ ...scope, webhookName: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listWebhooks(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${collectionTemplate}`,
      `POST ${generateUriTemplate}`,
      `GET ${itemTemplate}`,
      `PUT ${itemTemplate}`,
      `PATCH ${itemTemplate}`,
      `DELETE ${itemTemplate}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("webhook_list_by_automation_account handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleWebhook] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "webhook_list_by_automation_account");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { value: Webhook[] };
    expect(parsed.value[0]?.id).toBe(sampleWebhook.id);
  });

  test("webhook_generate_uri returns the generated uri text", async () => {
    const { fetch, calls } = mockFetch(() => json("https://events.azure-automation.net/webhooks?token=xyz"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("webhook_generate_uri", scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("https://events.azure-automation.net/webhooks?token=xyz");
    expect(calls[0]?.method).toBe("POST");
  });

  test("webhook_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleWebhook, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("webhook_create_or_update", { ...scope, webhookName });
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("webhook_create_or_update", {
      ...scope,
      webhookName,
      body: {
        name: webhookName,
        properties: { expiryTime: "2018-03-29T22:18:13.7002872+00:00", runbook: { name: "TestRunbook" } },
      },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");

    const failing = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ code: "Bad" }, 400)).fetch }));
    const failure = await failing.callTool("webhook_get", { ...scope, webhookName });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("webhook_update and webhook_delete handlers plus unknown tools", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(sampleWebhook)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("webhook_update", {
      ...scope,
      webhookName,
      body: { properties: { isEnabled: false } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("webhook_delete", { ...scope, webhookName });
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
