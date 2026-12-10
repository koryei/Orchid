import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { BulkexportsClient, SDK_ENDPOINTS, TwilioApiError, buildUrl, toBase64 } from "../src/client";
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
  return { fetch: fetchImpl as unknown as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): BulkexportsClient {
  return new BulkexportsClient({
    baseUrl: "https://bulkexports.twilio.com",
    accountSid: "AC00000000000000000000000000000000",
    authToken: "test-auth-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 5_000,
  });
}

describe("BulkexportsClient", () => {
  test("fetchExport issues a basic-authenticated GET on the Export path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { resource_type: "Messages", url: "https://bulkexports.twilio.com/v1/Exports/Messages" })
    );
    const client = makeClient(fetch);
    const exported = await client.fetchExport("Messages");
    expect(exported.resource_type).toBe("Messages");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://bulkexports.twilio.com/v1/Exports/Messages");
    expect(calls[0]?.headers.get("Authorization")).toBe(
      `Basic ${toBase64("AC00000000000000000000000000000000:test-auth-token")}`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fetchExportConfiguration reads the nested configuration resource", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { enabled: true, webhook_method: "POST", webhook_url: "https://example.com/hook" })
    );
    const client = makeClient(fetch);
    const config = await client.fetchExportConfiguration("Calls");
    expect(config.enabled).toBe(true);
    expect(calls[0]?.url).toBe("https://bulkexports.twilio.com/v1/Exports/Calls/Configuration");
  });

  test("updateExportConfiguration posts an urlencoded form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { enabled: false, resource_type: "Messages" }));
    const client = makeClient(fetch);
    const updated = await client.updateExportConfiguration("Messages", {
      Enabled: false,
      WebhookMethod: "POST",
      WebhookUrl: "https://example.com/hook",
    });
    expect(updated.enabled).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(String(calls[0]?.body)).toBe("Enabled=false&WebhookMethod=POST&WebhookUrl=https%3A%2F%2Fexample.com%2Fhook");
  });

  test("listDay forwards pagination query parameters and returns meta", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        days: [{ day: "2023-01-01", size: 1024, resource_type: "Messages" }],
        meta: { page: 0, page_size: 50, key: "days" },
      })
    );
    const client = makeClient(fetch);
    const page = await client.listDay("Messages", { PageSize: 50, Page: 0 });
    expect(page.days?.[0]?.size).toBe(1024);
    expect(page.meta?.key).toBe("days");
    expect(calls[0]?.url).toBe("https://bulkexports.twilio.com/v1/Exports/Messages/Days?PageSize=50&Page=0");
  });

  test("fetchDay surfaces a 307 redirect as redirect_to", async () => {
    const { fetch, calls } = mockTransport(
      () =>
        new Response(null, {
          status: 307,
          headers: { Location: "https://bulkexports.twilio.com/files/Messages/2023-01-01.json" },
        })
    );
    const client = makeClient(fetch);
    const instance = await client.fetchDay("Messages", "2023-01-01");
    expect(instance.redirect_to).toBe("https://bulkexports.twilio.com/files/Messages/2023-01-01.json");
    expect(calls[0]?.url).toBe("https://bulkexports.twilio.com/v1/Exports/Messages/Days/2023-01-01");
  });

  test("createExportCustomJob posts the required fields as a form", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(201, { job_sid: `JS${"a".repeat(32)}`, friendly_name: "nightly", start_day: "2023-01-01" })
    );
    const client = makeClient(fetch);
    const job = await client.createExportCustomJob("Messages", {
      StartDay: "2023-01-01",
      EndDay: "2023-01-02",
      FriendlyName: "nightly",
    });
    expect(job.friendly_name).toBe("nightly");
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.body)).toBe("StartDay=2023-01-01&EndDay=2023-01-02&FriendlyName=nightly");
  });

  test("listExportCustomJob returns the jobs array", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { jobs: [{ job_sid: "JS1" }], meta: { page: 0 } }));
    const client = makeClient(fetch);
    const page = await client.listExportCustomJob("Calls", { PageToken: "PA_next" });
    expect(page.jobs).toHaveLength(1);
    expect(page.meta?.page).toBe(0);
  });

  test("fetchJob interpolates the JobSid path parameter", async () => {
    const jobSid = `JS${"b".repeat(32)}`;
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { job_sid: jobSid, resource_type: "Messages" }));
    const client = makeClient(fetch);
    const job = await client.fetchJob(jobSid);
    expect(job.job_sid).toBe(jobSid);
    expect(calls[0]?.url).toBe(`https://bulkexports.twilio.com/v1/Exports/Jobs/${jobSid}`);
  });

  test("deleteJob accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteJob(`JS${"c".repeat(32)}`)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { resource_type: "Messages" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const exported = await client.fetchExport("Messages");
    expect(exported.resource_type).toBe("Messages");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { enabled: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const config = await client.fetchExportConfiguration("Messages");
    expect(config.enabled).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a TwilioApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: 20404, message: "The requested resource was not found", status: 404 })
    );
    const client = makeClient(fetch);
    const err = await client.fetchExport("Unknown").catch((caught: unknown) => caught);
    expect(err instanceof TwilioApiError).toBe(true);
    const apiError = err as TwilioApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { code: number }).code).toBe(20404);
  });

  test("returns raw text for a malformed JSON body", async () => {
    const { fetch } = mockTransport(() => new Response('{"truncated": ', { status: 200 }));
    const client = makeClient(fetch);
    const result = await client.request<unknown>("GET", "/v1/Exports");
    expect(result).toBe('{"truncated": ');
  });

  test("aborts a hung request through the AbortController timeout", async () => {
    const hanging = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof globalThis.fetch;
    const client = makeClient(hanging, { timeoutMs: 5 });
    await expect(client.fetchExport("Messages")).rejects.toThrow("aborted");
  });

  test("refreshes credentials through getCredentials for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new BulkexportsClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { accountSid: "AC1", authToken: `token-${counter}` };
      },
    });
    await client.fetchExport("Messages");
    await client.fetchExport("Messages");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${toBase64("AC1:token-1")}`);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${toBase64("AC1:token-2")}`);
  });

  test("sends no Authorization header when no credentials are configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new BulkexportsClient({ fetch, maxRetries: 0 });
    await client.fetchExport("Messages");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://bulkexports.twilio.com",
      "/v1/Exports/{ResourceType}/Days",
      { ResourceType: "Messages" },
      { PageSize: 10, PageToken: undefined }
    );
    expect(url).toBe("https://bulkexports.twilio.com/v1/Exports/Messages/Days?PageSize=10");
  });

  test("encodes spaces in path parameters", () => {
    const url = buildUrl("https://bulkexports.twilio.com", "/v1/Exports/{ResourceType}", { ResourceType: "a b" });
    expect(url).toBe("https://bulkexports.twilio.com/v1/Exports/a%20b");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://bulkexports.twilio.com", "/v1/Exports/{ResourceType}", { ResourceType: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/Exports")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://bulkexports.twilio.com", "/v1/Exports/{ResourceType}/Days")).toThrow(
      "Missing required path parameter: ResourceType"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://bulkexports.twilio.com", "/v1/Exports", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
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

  test("fetch_export handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { resource_type: "Messages" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("fetch_export", { ResourceType: "Messages" }, client);
    expect(result).toEqual({ resource_type: "Messages" });
    expect(calls[0]?.url).toBe("https://bulkexports.twilio.com/v1/Exports/Messages");
  });

  test("list_day handler forwards pagination", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { days: [], meta: { page: 2 } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_day", { ResourceType: "Calls", PageSize: 100, Page: 2 }, client);
    expect(result).toEqual({ days: [], meta: { page: 2 } });
    expect(calls[0]?.url).toBe("https://bulkexports.twilio.com/v1/Exports/Calls/Days?PageSize=100&Page=2");
  });

  test("create_export_custom_job handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { job_sid: "JS1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_export_custom_job",
      { ResourceType: "Messages", body: { StartDay: "2023-01-01", EndDay: "2023-01-02", FriendlyName: "j" } },
      client
    );
    expect(result).toEqual({ job_sid: "JS1" });
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.body)).toBe("StartDay=2023-01-01&EndDay=2023-01-02&FriendlyName=j");
  });

  test("update_export_configuration handler posts the form", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { enabled: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "update_export_configuration",
      { ResourceType: "Messages", body: { Enabled: true, WebhookMethod: "GET" } },
      client
    );
    expect(result).toEqual({ enabled: true });
    expect(String(calls[0]?.body)).toBe("Enabled=true&WebhookMethod=GET");
  });

  test("fetch_job handler interpolates the JobSid", async () => {
    const jobSid = `JS${"d".repeat(32)}`;
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { job_sid: jobSid }));
    const client = makeClient(fetch);
    const result = await callMcpTool("fetch_job", { JobSid: jobSid }, client);
    expect(result).toEqual({ job_sid: jobSid });
    expect(calls[0]?.url).toBe(`https://bulkexports.twilio.com/v1/Exports/Jobs/${jobSid}`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("fetch_export");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ResourceType: "Messages", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ResourceType: "Messages" }).success).toBe(true);
  });

  test("rejects an out-of-range PageSize and a malformed JobSid", () => {
    expect(
      MCP_TOOLS_BY_NAME.get("list_day")?.inputSchema.safeParse({ ResourceType: "Messages", PageSize: 5000 }).success
    ).toBe(false);
    expect(MCP_TOOLS_BY_NAME.get("delete_job")?.inputSchema.safeParse({ JobSid: "../../etc/passwd" }).success).toBe(
      false
    );
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("security regressions", () => {
  test("refuses CR/LF in configured headers", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new BulkexportsClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.fetchExport("Messages")).rejects.toThrow("CR or LF");
  });

  test("form encoding does not pollute Object.prototype", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const payload = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    await client.request<unknown>("POST", "/v1/Exports", { form: payload });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("SSRF via baseUrl is blocked for non-http protocols", () => {
    expect(() => buildUrl("gopher://evil.test", "/v1/Exports")).toThrow();
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("toBase64 encodes UTF-8 input", () => {
    expect(toBase64("AC:token")).toBe("QUM6dG9rZW4=");
    expect(toBase64("€")).toBe("4oKs");
    expect(toBase64("a")).toBe("YQ==");
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-twilio.com-twilio_bulkexports_v1-1.55.0-openapi", "test"))
    ).toBe(true);
  });
});
