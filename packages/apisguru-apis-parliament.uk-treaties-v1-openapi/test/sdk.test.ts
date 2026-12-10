import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { TreatiesClient, TreatiesApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): TreatiesClient {
  return new TreatiesClient({
    baseUrl: "https://treaties-api.parliament.uk",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("TreatiesClient", () => {
  test("getTreaties serialises every filter into the query string", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { items: [], itemsPerPage: 20, totalResults: 0 })
    );
    const client = makeClient(fetch);
    const page = await client.getTreaties({
      SearchText: "climate",
      GovernmentOrganisationId: 7,
      Series: "CountrySeriesMembership",
      ParliamentaryProcess: "Concluded",
      DebateScheduled: true,
      House: "Lords",
      Skip: 0,
      Take: 20,
    });
    expect(page.totalResults).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(url.origin).toBe("https://treaties-api.parliament.uk");
    expect(url.pathname).toBe("/api/Treaty");
    expect(url.searchParams.get("SearchText")).toBe("climate");
    expect(url.searchParams.get("GovernmentOrganisationId")).toBe("7");
    expect(url.searchParams.get("Series")).toBe("CountrySeriesMembership");
    expect(url.searchParams.get("ParliamentaryProcess")).toBe("Concluded");
    expect(url.searchParams.get("DebateScheduled")).toBe("true");
    expect(url.searchParams.get("House")).toBe("Lords");
    expect(url.searchParams.get("Skip")).toBe("0");
    expect(url.searchParams.get("Take")).toBe("20");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTreatyById interpolates the id path parameter", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: { id: "t-1", name: "Treaty of Example" } })
    );
    const client = makeClient(fetch);
    const treaty = await client.getTreatyById("t-1");
    expect(treaty.value?.name).toBe("Treaty of Example");
    expect(calls[0]?.url).toBe("https://treaties-api.parliament.uk/api/Treaty/t-1");
  });

  test("getBusinessItemsByTreatyId hits the nested treaty collection path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        items: [{ value: { id: "b-1", sequence: 1, itemDate: "2024-01-01T00:00:00Z" } }],
        itemsPerPage: 20,
        totalResults: 1,
      })
    );
    const client = makeClient(fetch);
    const items = await client.getBusinessItemsByTreatyId("t-1");
    expect(items.totalResults).toBe(1);
    expect(items.items?.[0]?.value?.sequence).toBe(1);
    expect(calls[0]?.url).toBe("https://treaties-api.parliament.uk/api/Treaty/t-1/BusinessItems");
  });

  test("getBusinessItemById returns the wrapped resource", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: { id: "b-1", stepName: "Laying", sequence: 2, itemDate: "2024-02-02T00:00:00Z" } })
    );
    const client = makeClient(fetch);
    const item = await client.getBusinessItemById("b-1");
    expect(item.value?.stepName).toBe("Laying");
    expect(calls[0]?.url).toBe("https://treaties-api.parliament.uk/api/BusinessItem/b-1");
  });

  test("getOrganisations and getSeriesMemberships read the static collections", async () => {
    const { fetch, calls } = mockTransport((call) =>
      call.url.includes("GovernmentOrganisation")
        ? jsonResponse(200, { items: [{ value: { id: 1, name: "FCDO" } }], itemsPerPage: 20, totalResults: 1 })
        : jsonResponse(200, {
            items: [{ value: { id: 3, description: "Country series" } }],
            itemsPerPage: 20,
            totalResults: 1,
          })
    );
    const client = makeClient(fetch);
    const orgs = await client.getOrganisations();
    const series = await client.getSeriesMemberships();
    expect(orgs.items?.[0]?.value?.name).toBe("FCDO");
    expect(series.items?.[0]?.value?.description).toBe("Country series");
    expect(calls.map((c) => c.url)).toEqual([
      "https://treaties-api.parliament.uk/api/GovernmentOrganisation",
      "https://treaties-api.parliament.uk/api/SeriesMembership",
    ]);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(503, { message: "unavailable" })
        : jsonResponse(200, { items: [], itemsPerPage: 20, totalResults: 0 })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.getTreaties();
    expect(page.totalResults).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0" })
        : jsonResponse(200, { value: { id: "t-1" } })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const treaty = await client.getTreatyById("t-1");
    expect(treaty.value?.id).toBe("t-1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a TreatiesApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Treaty not found", status: 404 }));
    const client = makeClient(fetch);
    const err = await client.getTreatyById("missing").catch((caught: unknown) => caught);
    expect(err instanceof TreatiesApiError).toBe(true);
    const apiError = err as TreatiesApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Treaty not found");
  });

  test("returns undefined for an empty 200 body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.request<undefined>("GET", "/api/Treaty")).resolves.toBeUndefined();
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("missing abort signal"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      });
    const client = new TreatiesClient({
      baseUrl: "https://treaties-api.parliament.uk",
      fetch: hanging as unknown as typeof globalThis.fetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.getTreaties()).rejects.toThrow("aborted by timeout");
  });

  test("propagates transport failures as errors", async () => {
    const failing = async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
      throw new TypeError("network down");
    };
    const client = makeClient(failing as unknown as typeof globalThis.fetch);
    await expect(client.getOrganisations()).rejects.toThrow("network down");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://treaties-api.parliament.uk",
      "/api/Treaty/{id}",
      { id: "treaty 1" },
      { Take: 5, Skip: undefined }
    );
    expect(url).toBe("https://treaties-api.parliament.uk/api/Treaty/treaty%201?Take=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://treaties-api.parliament.uk", "/api/Treaty/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/api/Treaty")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://treaties-api.parliament.uk", "/api/Treaty/{id}")).toThrow();
  });

  test("does not embed CRLF from query values", () => {
    const url = buildUrl("https://treaties-api.parliament.uk", "/api/Treaty", undefined, {
      SearchText: "a\r\nX-Injected: 1",
    });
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

  test("get_treaties handler validates filters and forwards them", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { items: [], itemsPerPage: 20, totalResults: 0 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_treaties", { House: "Commons", Take: 10 }, client);
    expect(result).toEqual({ items: [], itemsPerPage: 20, totalResults: 0 });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("House")).toBe("Commons");
    expect(url.searchParams.get("Take")).toBe("10");
  });

  test("get_treaty_by_id handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: { id: "t-9" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_treaty_by_id", { id: "t-9" }, client);
    expect(result).toEqual({ value: { id: "t-9" } });
    expect(calls[0]?.url).toBe("https://treaties-api.parliament.uk/api/Treaty/t-9");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_treaty_by_id");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "t-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "t-1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ id: "../etc/passwd" }).success).toBe(false);
  });

  test("rejects invalid enum values for treaty filters", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_treaties");
    expect(tool?.inputSchema.safeParse({ House: "Senate" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ParliamentaryProcess: "Maybe" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Take: -1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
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
      expect(ep.method).toBe("GET");
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-parliament.uk-treaties-v1-openapi", "test"))).toBe(true);
  });
});
