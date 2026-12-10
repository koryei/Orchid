import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TerminalManagementClient,
  TerminalManagementError,
  createClient,
} from "../src/client";
import type { AssignTerminalsRequest, GetTerminalDetailsRequest } from "../src/client";
import { MCP_TOOLS, createMcpTools, findTool, getTerminalsUnderAccountInput } from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS = [
  { method: "POST", path: "/assignTerminals", operationId: "post-assignTerminals" },
  { method: "POST", path: "/findTerminal", operationId: "post-findTerminal" },
  { method: "POST", path: "/getStoresUnderAccount", operationId: "post-getStoresUnderAccount" },
  { method: "POST", path: "/getTerminalDetails", operationId: "post-getTerminalDetails" },
  { method: "POST", path: "/getTerminalsUnderAccount", operationId: "post-getTerminalsUnderAccount" },
];

const assignRequest: AssignTerminalsRequest = {
  companyAccount: "YOUR_COMPANY_ACCOUNT",
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  store: "YOUR_STORE",
  terminals: ["P400Plus-275479597"],
};

const detailsRequest: GetTerminalDetailsRequest = { terminal: "M400-401972715" };

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path, operationId: e.operationId }))).toEqual(
      SPEC_ENDPOINTS
    );
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("TerminalManagementClient", () => {
  test("assignTerminals posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ results: { "P400Plus-275479597": "Done" } }), captured),
    });
    const result = await client.assignTerminals(assignRequest);
    expect(result.results["P400Plus-275479597"]).toBe("Done");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/assignTerminals`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(assignRequest);
  });

  test("honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new TerminalManagementClient({
      baseUrl: "https://example.test/postfmapi/terminal/v1/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ companyAccount: "C", terminal: "M400-401972715" }), captured),
    });
    const result = await client.findTerminal({ terminal: "M400-401972715" });
    expect(result.companyAccount).toBe("C");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/postfmapi/terminal/v1/findTerminal");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("getStoresUnderAccount and getTerminalsUnderAccount hit their own paths", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        (record) =>
          record.url.endsWith("/getStoresUnderAccount")
            ? jsonResponse({ stores: [{ store: "YOUR_STORE", status: "Active" }] })
            : jsonResponse({ companyAccount: "C", merchantAccounts: [{ merchantAccount: "M", stores: [] }] }),
        captured
      ),
    });
    const stores = await client.getStoresUnderAccount({ companyAccount: "C" });
    expect(stores.stores?.[0]?.store).toBe("YOUR_STORE");
    const terminals = await client.getTerminalsUnderAccount({ companyAccount: "C", merchantAccount: "M" });
    expect(terminals.merchantAccounts?.[0]?.merchantAccount).toBe("M");
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "getStoresUnderAccount",
      "getTerminalsUnderAccount",
    ]);
  });

  test("throws TerminalManagementError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400, message: "Invalid request" }, 400)),
    });
    const error = await client.getTerminalDetails(detailsRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TerminalManagementError);
    const err = error as TerminalManagementError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 503 responses honouring Retry-After and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3
            ? jsonResponse({ message: "unavailable" }, 503, { "Retry-After": "0" })
            : jsonResponse({ companyAccount: "C", terminal: "M400-401972715", terminalStatus: "OnlineToday" }),
        captured
      ),
    });
    const result = await client.getTerminalDetails(detailsRequest);
    expect(result.terminalStatus).toBe("OnlineToday");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.getTerminalDetails(detailsRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TerminalManagementError);
    expect((error as TerminalManagementError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getTerminalDetails(detailsRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.getTerminalDetails(detailsRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TerminalManagementError);
    expect((error as TerminalManagementError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.getTerminalDetails(detailsRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TerminalManagementError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getTerminalDetails(detailsRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TerminalManagementError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("assignTerminals handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ results: { "P400Plus-275479597": "AssignmentScheduled" } }), captured),
    });
    const tool = tools.find((t) => t.name === "assignTerminals");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      companyAccount: "YOUR_COMPANY_ACCOUNT",
      merchantInventory: true,
      terminals: ["P400Plus-275479597"],
    })) as { results: Record<string, string> };
    expect(result.results["P400Plus-275479597"]).toBe("AssignmentScheduled");
    expect(captured.length).toBe(1);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      companyAccount: "YOUR_COMPANY_ACCOUNT",
      merchantInventory: true,
      terminals: ["P400Plus-275479597"],
    });
  });

  test("getTerminalsUnderAccount handler forwards store filters", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ companyAccount: "C", merchantAccounts: [] }), captured),
    });
    const tool = tools.find((t) => t.name === "getTerminalsUnderAccount");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      companyAccount: "C",
      merchantAccount: "M",
      store: "S1",
    })) as { companyAccount: string };
    expect(result.companyAccount).toBe("C");
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      companyAccount: "C",
      merchantAccount: "M",
      store: "S1",
    });
  });

  test("strict schema rejects unknown keys, missing fields and invalid values", () => {
    expect(getTerminalsUnderAccountInput.safeParse({}).success).toBe(false);
    expect(getTerminalsUnderAccountInput.safeParse({ companyAccount: "", extra: true }).success).toBe(false);
    expect(getTerminalsUnderAccountInput.safeParse({ companyAccount: "C", unknownField: 1 }).success).toBe(false);
    expect(getTerminalsUnderAccountInput.safeParse({ companyAccount: "C" }).success).toBe(true);
    expect(getTerminalsUnderAccountInput.safeParse({ companyAccount: "C", store: "S", merchantAccount: "M" }).success).toBe(
      true
    );
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(5);
    expect(findTool("getTerminalDetails")?.path).toBe("/getTerminalDetails");
    expect(findTool("missing")).toBeUndefined();
  });
});
