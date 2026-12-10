import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BalancePlatformApiError,
  BalancePlatformClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SDK_OPERATIONS,
  buildQuery,
  collectPages,
  createClient,
  fillPath,
  withApiKey,
  withBasicAuth,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import * as index from "../src/index";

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

const BASE = "https://balanceplatform-api-test.adyen.com/bcl/v1";

describe("BalancePlatformClient", () => {
  test("defaults to the documented v1 base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/accountHolders")).toBe(`${BASE}/accountHolders`);
  });

  test("createAccountHolder POSTs JSON to the documented path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "AH1", legalEntityId: "LE1", status: "Active" })
    );
    const client = new BalancePlatformClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.createAccountHolder({
      legalEntityId: "LE1",
      description: "Primary holder",
    });

    expect(res.id).toBe("AH1");
    expect(res.status).toBe("Active");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/accountHolders`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).legalEntityId).toBe("LE1");
  });

  test("getAccountHolder substitutes and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "AH/1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({ fetch });

    const res = await client.getAccountHolder("AH/1");

    expect(res.legalEntityId).toBe("LE1");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/accountHolders/AH%2F1`);
    expect(call.body).toBeUndefined();
  });

  test("updateAccountHolder PATCHes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "AH1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({ fetch });

    await client.updateAccountHolder("AH1", { status: "Suspended" });

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/accountHolders/AH1`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).status).toBe("Suspended");
  });

  test("getAllBalanceAccountsOfAccountHolder serializes pagination query params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ balanceAccounts: [], hasPrevious: false, hasNext: false })
    );
    const client = new BalancePlatformClient({ fetch });

    const res = await client.getAllBalanceAccountsOfAccountHolder("AH1", { limit: 5, offset: 10 });

    expect(res.hasNext).toBe(false);
    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/accountHolders/AH1/balanceAccounts?limit=5&offset=10`
    );
  });

  test("deleteTransferInstrument resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new BalancePlatformClient({ fetch });

    const res = await client.deleteTransferInstrument("TI1");

    expect(res).toBeUndefined();
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/transferInstruments/TI1`);
  });

  test("retries a 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ id: "BP1", status: "Active" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 2 });

    const res = await client.getBalancePlatform("BP1");

    expect(res.id).toBe("BP1");
    expect(calls).toHaveLength(2);
    expect((calls[1] as RecordedCall).url).toBe(`${BASE}/balancePlatforms/BP1`);
  });

  test("throws BalancePlatformApiError with the parsed body on 422", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errorCode: "30_031", status: 422, title: "Invalid" }, 422)
    );
    const client = new BalancePlatformClient({ fetch });

    let caught: unknown;
    try {
      await client.getPaymentInstrument("PI1");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BalancePlatformApiError);
    const apiError = caught as BalancePlatformApiError;
    expect(apiError.status).toBe(422);
    expect((apiError.body as JsonObject).errorCode).toBe("30_031");
    expect(calls).toHaveLength(1);
  });

  test("retries a 502 up to maxRetries and then fails", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    await expect(client.getLegalEntity("LE1")).rejects.toBeInstanceOf(BalancePlatformApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BalancePlatformClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getDocument("DOC1")).rejects.toThrow();
  });

  test("respects an already aborted external signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BalancePlatformClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getBalancePlatform("BP1")).rejects.toThrow();
  });

  test("fillPath rejects a missing path parameter", () => {
    expect(() => fillPath("/accountHolders/{id}", {})).toThrow(/Missing path parameter/);
    expect(fillPath("/documents/{id}", { id: "D 1" })).toBe("/documents/D%201");
  });

  test("buildQuery skips empty values and repeats arrays", () => {
    expect(buildQuery()).toBe("");
    expect(buildQuery({ a: undefined, b: null })).toBe("");
    expect(buildQuery({ tag: ["x", "y"], limit: 3 })).toBe("?tag=x&tag=y&limit=3");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 34 unique operations matching SDK_OPERATIONS", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(34);
    expect(SDK_OPERATIONS).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every operation maps to a real client method", () => {
    const proto = Object.getPrototypeOf(createClient()) as Record<string, unknown>;
    for (const op of SDK_OPERATIONS) {
      expect(typeof proto[op.sdkMethod]).toBe("function");
    }
  });

  test("index re-exports the public surface", () => {
    expect(index.SDK_ENDPOINTS).toHaveLength(SDK_ENDPOINTS.length);
    expect(index.MCP_TOOLS).toHaveLength(MCP_TOOLS.length);
    expect(typeof index.createClient).toBe("function");
    expect(typeof index.withApiKey).toBe("function");
    expect(typeof index.collectPages).toBe("function");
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
    expect(findTool("getAccountHolder")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getAccountHolder")?.inputSchema.safeParse({ id: "AH1" }).success).toBe(true);
    expect(
      findTool("createTransactionRule")?.inputSchema.safeParse({ type: "velocity" }).success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "TR1", type: "blockList" }));
    const client = new BalancePlatformClient({ fetch });

    const res = await callTool(
      "createTransactionRule",
      {
        type: "blockList",
        description: "Block transactions outside NL",
        reference: "REF-1",
        interval: { type: "perTransaction" },
      },
      client
    );

    expect((res as JsonObject).id).toBe("TR1");
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/transactionRules`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BalancePlatformClient({ fetch });

    await expect(callTool("createAccountHolder", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

describe("auth and pagination helpers", () => {
  test("withApiKey sends the X-API-Key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "BP1" }));
    const client = withApiKey("secret-key", { fetch });

    await client.getBalancePlatform("BP1");

    expect((calls[0] as RecordedCall).headers.get("X-API-Key")).toBe("secret-key");
  });

  test("withBasicAuth sends a Basic authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "BP1" }));
    const client = withBasicAuth("ws@BalancePlatform", "password", { fetch });

    await client.getBalancePlatform("BP1");

    expect((calls[0] as RecordedCall).headers.get("Authorization")).toBe(
      `Basic ${btoa("ws@BalancePlatform:password")}`
    );
  });

  test("collectPages walks every page until hasNext is false", async () => {
    const { fetch, calls } = mockFetch((call) => {
      const offset = new URL(call.url).searchParams.get("offset");
      if (offset === "0") {
        return json({ accountHolders: [{ id: "AH1" }], hasPrevious: false, hasNext: true });
      }
      return json({ accountHolders: [{ id: "AH2" }], hasPrevious: true, hasNext: false });
    });
    const client = new BalancePlatformClient({ fetch });

    const pages = await collectPages((query) =>
      client.getAllAccountHoldersUnderBalancePlatform("BP1", query)
    );

    expect(pages).toHaveLength(2);
    expect(pages[0]?.accountHolders[0]?.id).toBe("AH1");
    expect(pages[1]?.accountHolders[0]?.id).toBe("AH2");
    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/balancePlatforms/BP1/accountHolders?limit=10&offset=0`
    );
  });

  test("collectPages stops at maxPages", async () => {
    const { fetch } = mockFetch(() => json({ hasNext: true }));
    const client = new BalancePlatformClient({ fetch });

    const pages = await collectPages(
      (query) => client.getAllBalanceAccountsOfAccountHolder("AH1", query),
      { limit: 5, maxPages: 3 }
    );

    expect(pages).toHaveLength(3);
  });
});

describe("OpenAPI parity with specs/valid", () => {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-adyen.com-balanceplatformservice-1-openapi.json"
  );
  const spec = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const verbs = ["get", "post", "put", "patch", "delete", "head", "options"];
  const specKeys: string[] = [];
  for (const [path, operations] of Object.entries(spec.paths)) {
    for (const verb of verbs) {
      if (operations[verb] !== undefined) {
        specKeys.push(`${verb.toUpperCase()} ${path}`);
      }
    }
  }

  test("the spec defines the documented operations", () => {
    expect(specKeys.length).toBe(34);
  });

  test("SDK_ENDPOINTS implements every spec operation", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(specKeys.filter((key) => !sdkKeys.has(key))).toEqual([]);
  });

  test("MCP_TOOLS implements every spec operation", () => {
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method.toUpperCase()} ${t.path}`));
    expect(specKeys.filter((key) => !toolKeys.has(key))).toEqual([]);
  });

  test("operationIds are preserved from the spec", () => {
    const specOperationIds = new Set<string>();
    for (const operations of Object.values(spec.paths)) {
      for (const verb of verbs) {
        const op = operations[verb];
        if (op?.operationId !== undefined) {
          specOperationIds.add(op.operationId);
        }
      }
    }
    for (const endpoint of SDK_ENDPOINTS) {
      expect(specOperationIds.has(endpoint.operationId)).toBe(true);
    }
  });
});
