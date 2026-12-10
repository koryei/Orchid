import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BusinessRegistriesClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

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

describe("SDK endpoint manifest", () => {
  test("declares 74 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS.length).toBe(74);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(74);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("MCP tools cover every SDK endpoint exactly", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) expect(mcpKeys.has(key)).toBe(true);
  });
});

describe("BusinessRegistriesClient", () => {
  test("sends the api key header and lists business names", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([{ id: "b1", name: "XYZ" }]) }]);
    const client = createClient({ baseUrl: "https://sandbox.abr.test", apiKey: "secret-key", fetch });
    const names = await client.listBusinessNames();
    expect(names.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/business-names");
    expect(calls[0]?.headers.get("apikey")).toBe("secret-key");
  });

  test("passes individual filter query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([]) }]);
    const client = new BusinessRegistriesClient({ baseUrl: "https://sandbox.abr.test", fetch });
    await client.listIndividuals({ dateOfBirth: "1979-01-13", placeOfBirth: "Tamworth" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/individuals");
    expect(url.searchParams.get("dateOfBirth")).toBe("1979-01-13");
    expect(url.searchParams.get("placeOfBirth")).toBe("Tamworth");
  });

  test("creates an individual with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ id: "p1" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.abr.test", fetch });
    const created = await client.createIndividual({ dateOfBirth: "1979-01-13", placeOfBirth: "Tamworth" });
    expect(created.id).toBe("p1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").placeOfBirth).toBe("Tamworth");
  });

  test("builds nested resource paths for addresses and roles", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ id: "a1" }) },
      { body: JSON.stringify({ id: "r1" }) },
      { body: "" },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.abr.test", fetch });
    await client.getIndividualAddress("p1", "a1");
    await client.updateOrganisationRole("o1", "r1", { relatedPartyId: "p2", relationshipType: "Employment" });
    await client.deleteIndividualLicense("p1", "prod1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/individuals/p1/addresses/a1");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/organisations/o1/roles/r1");
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/individuals/p1/licenses/prod1");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "p 1" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.abr.test", fetch });
    await client.getOrganisation("p 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/organisations/p%201");
    expect(() =>
      buildUrl("https://sandbox.abr.test", "/organisations/{partyId}", { partyId: "../admin" })
    ).toThrow();
    expect(() => buildUrl("https://sandbox.abr.test", "/organisations/{partyId}", {})).toThrow();
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify([{ id: "g1", gender: "Male" }]) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.abr.test", fetch, baseDelayMs: 1 });
    const genders = await client.listGenders();
    expect(genders.length).toBe(1);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ code: "404", status: "NOT_FOUND" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.abr.test", fetch, baseDelayMs: 1 });
    const failure = client.getIndividual("missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ apiKey: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: "https://sandbox.abr.test", fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listLicenses()).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes a strict schema and handler for every tool", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "p1", placeOfBirth: "Tamworth" }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.abr.test", fetch });
    const result = await callTool("ato_individualGet", { partyId: "p1" }, context);
    expect(result).toEqual({ id: "p1", placeOfBirth: "Tamworth" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/individuals/p1");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://sandbox.abr.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("ato_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("ato_individualGet", { partyId: "" }, context)).rejects.toThrow();
    await expect(callTool("ato_listGenders", { extra: 1 }, context)).rejects.toThrow();
  });

  test("creates an organisation role through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ id: "r1" }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.abr.test", fetch });
    const created = await callTool(
      "organisationRoleCreate",
      { partyId: "o1", body: { relatedPartyId: "p1", relationshipType: "Directorship" } },
      context
    );
    expect(created).toEqual({ id: "r1" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/organisations/o1/roles");
  });
});
