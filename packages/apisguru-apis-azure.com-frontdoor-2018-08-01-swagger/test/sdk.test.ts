import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FrontDoorClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUB = "subid";
const RG = "rg1";
const FD = "frontDoor1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("POST /providers/Microsoft.Network/checkFrontDoorNameAvailability");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FrontDoorClient", () => {
  test("listFrontDoors hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: FD }] }));
    const client = new FrontDoorClient({ fetch, token: "secret-token" });
    const result = await client.listFrontDoors(SUB);
    expect(result.value).toEqual([{ name: FD }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/frontDoors`);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getFrontDoor interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: FD, location: "westus" }));
    const client = createClient({ fetch });
    const door = await client.getFrontDoor(SUB, RG, FD);
    expect(door.location).toBe("westus");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/frontDoors/${FD}`
    );
  });

  test("createOrUpdateFrontDoor serialises the JSON body with PUT", async () => {
    const body = { location: "westus", properties: { friendlyName: "demo" } };
    const { fetch, calls } = mockFetch(() => json({ name: FD, location: "westus" }));
    const client = new FrontDoorClient({ fetch });
    await client.createOrUpdateFrontDoor(SUB, RG, FD, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteFrontDoor resolves with undefined on 204 and retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "down" }, 503) : new Response(null, { status: 204 })
    );
    const client = new FrontDoorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.deleteFrontDoor(SUB, RG, FD)).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ customDomainValidated: true })
    );
    const client = new FrontDoorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.validateCustomDomain(SUB, RG, FD, { hostName: "www.contoso.com" });
    expect(result.customDomainValidated).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "nope" }, 400));
    const client = new FrontDoorClient({ fetch, maxRetries: 3 });
    const error = await client.purgeContent(SUB, RG, FD, { contentPaths: ["/*"] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ code: "BadRequest", message: "nope" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FrontDoorClient({ fetch, maxRetries: 0 });
    await expect(client.listFrontDoors(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FrontDoorClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listFrontDoors(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new FrontDoorClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Network/checkFrontDoorNameAvailability")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new FrontDoorClient();
    expect(() => httpClient.getFrontDoor("", RG, FD)).toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new FrontDoorClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listFrontDoors(SUB)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true, subscriptionId: SUB }).success).toBe(false);
    }
  });

  test("front_doors_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: FD }] }));
    const tools = createMcpTools(new FrontDoorClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "front_doors_list");
    if (!entry) {
      throw new Error("front_doors_list tool missing");
    }
    const result = await entry.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: FD }] }));
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "bad token" }, 401));
    const server = createMcpServer(new FrontDoorClient({ fetch }));
    const invalid = await server.callTool("front_doors_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("front_doors_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      frontDoorName: FD,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new FrontDoorClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
