import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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

const specPath = new URL(
  "../../../specs/valid/apisguru-apis-vtex.local-profile-system-1.0-openapi.json",
  import.meta.url
);

interface SpecEndpoint {
  method: string;
  path: string;
  operationId: string;
}

function specEndpoints(): SpecEndpoint[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: SpecEndpoint[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      const op = ops[method];
      if (op) {
        out.push({ method: method.toUpperCase(), path, operationId: op.operationId ?? "" });
      }
    }
  }
  return out;
}

const PROFILE = "70caf394-8534-447e-a0ca-1803c669c771";
const ADDRESS = "bf82180e-cf9e-4089-9af6-ae1518555992";
const VERSION = "86dfae79-1d23-43f2-a643-2fc8f1839461";
const PROSPECT = "51clk394-8534-447e-a0ca-1803p669c987";
const BASE = "https://vtex.local/api/storage/profile-system";

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations with matching operationIds", () => {
    const expected = specEndpoints()
      .map((entry) => `${entry.method} ${entry.path}`)
      .sort();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(actual).toEqual(expected);
    expect(SDK_ENDPOINTS).toHaveLength(27);
    for (const entry of SDK_ENDPOINTS) {
      const match = specEndpoints().find(
        (spec) => spec.method === entry.method && spec.path === entry.path
      );
      expect(match?.operationId).toBe(entry.operationId);
    }
  });
});

describe("OrchidClient", () => {
  test("createClientProfile posts the JSON body with TTL and auth headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: PROFILE, document: { firstName: "John" } }, 201)
    );
    const client = new OrchidClient({ fetch, appKey: "key", appToken: "token" });
    const created = await client.createClientProfile({ firstName: "John" }, { ttl: 365 });

    expect(created.id).toBe(PROFILE);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/api/storage/profile-system/profiles");
    expect(url.searchParams.get("ttl")).toBe("365");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(call?.headers.get("X-VTEX-API-AppToken")).toBe("token");
    expect(call?.body).toBe('{"firstName":"John"}');
  });

  test("getProfile substitutes the path parameter and forwards alternativeKey", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: PROFILE }]));
    const client = createClient({ fetch });
    const profiles = await client.getProfile(PROFILE, { alternativeKey: "email" });

    expect(profiles).toEqual([{ id: PROFILE }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${new URL(BASE).pathname}/profiles/${PROFILE}`);
    expect(url.searchParams.get("alternativeKey")).toBe("email");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateClientProfile patches fields and deleteClientProfile handles 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: PROFILE }, 200) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateClientProfile(PROFILE, { lastName: "Gomes" }, { ttl: 10 });
    expect(updated.id).toBe(PROFILE);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("ttl")).toBe("10");
    expect(calls[0]?.method).toBe("PATCH");

    const deleted = await client.deleteClientProfile(PROFILE);
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${new URL(BASE).pathname}/profiles/${PROFILE}`
    );
  });

  test("address operations target version and unmask routes with reason", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: ADDRESS }));
    const client = new OrchidClient({ fetch });
    await client.getAddressByVersion(PROFILE, ADDRESS, VERSION, { reason: "data-validation" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${new URL(BASE).pathname}/profiles/${PROFILE}/addresses/${ADDRESS}/versions/${VERSION}`
    );
    expect(url.searchParams.get("reason")).toBe("data-validation");
  });

  test("purchase information and prospect operations hit their documented routes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 5 ? new Response(null, { status: 204 }) : json([{ id: PROSPECT }])
    );
    const client = new OrchidClient({ fetch });
    await client.getPurchaseInformation(PROFILE);
    await client.createPurchaseInformation(PROFILE, { total: 10 });
    await client.getUnmaskedProspect(PROSPECT, { reason: "audit" });
    await client.createProspect({ email: "j@example.com" });
    await client.getUnmaskedPurchaseInformation(PROFILE);
    await client.deletePurchaseInformation(PROFILE);

    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${new URL(BASE).pathname}/profiles/${PROFILE}/purchase-info`,
      `POST ${new URL(BASE).pathname}/profiles/${PROFILE}/purchase-info`,
      `GET ${new URL(BASE).pathname}/prospects/${PROSPECT}/unmask`,
      `POST ${new URL(BASE).pathname}/prospects`,
      `GET ${new URL(BASE).pathname}/profiles/${PROFILE}/purchase-info/unmask`,
      `DELETE ${new URL(BASE).pathname}/profiles/${PROFILE}/purchase-info`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json([{ id: PROFILE }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProfile(PROFILE)).resolves.toEqual([{ id: PROFILE }]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProspect(PROSPECT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getProfile(PROFILE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProspect(PROSPECT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getProfile(PROFILE, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks SSRF, path traversal and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/prospects")).toThrow("Unsupported protocol");

    const traversal = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getProfile("../prospects")).rejects.toThrow("Path traversal");

    const injectable = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      appKey: "key\r\nX-Evil: 1",
    });
    await expect(injectable.getProspect(PROSPECT)).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const expected = specEndpoints()
      .map((entry) => `${entry.method} ${entry.path}`)
      .sort();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(actual).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("get_profile handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: PROFILE }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_profile");
    if (!tool) {
      throw new Error("get_profile tool missing");
    }
    const result = await tool.handler({ profileId: PROFILE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`[{"id":"${PROFILE}"}]`);
    expect(new URL(calls[0]?.url ?? "").pathname).toContain(PROFILE);
  });

  test("create_client_address validates the address schema strictly", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: ADDRESS }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_client_address", {
      profileId: PROFILE,
      body: { postalCode: "20200-000" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const valid = await server.callTool("create_client_address", {
      profileId: PROFILE,
      body: {
        postalCode: "20200-000",
        countryName: "Brasil",
        administrativeAreaLevel1: "RJ",
        locality: "Locality",
        localityAreaLevel1: "locality area",
        route: "51",
        streetNumber: "999",
      },
    });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_prospect", { prospectId: PROSPECT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-vtex.local-profile-system-1.0-openapi");
  });
});
