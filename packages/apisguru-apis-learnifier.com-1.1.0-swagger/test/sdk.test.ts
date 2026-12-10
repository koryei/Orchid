import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const EXPECTED_ENDPOINTS = [
  "GET /coursedesigns",
  "GET /extorgunit",
  "GET /extparticipation",
  "GET /extproject",
  "GET /extuser",
  "GET /globalusergroups",
  "GET /globalusergroups/{groupid}/members",
  "GET /orgunits",
  "POST /orgunits",
  "GET /orgunits/{orgid}",
  "PATCH /orgunits/{orgid}",
  "GET /orgunits/{orgid}/projects",
  "POST /orgunits/{orgid}/projects",
  "DELETE /orgunits/{orgid}/projects/{projectid}",
  "GET /orgunits/{orgid}/projects/{projectid}",
  "PATCH /orgunits/{orgid}/projects/{projectid}",
  "GET /orgunits/{orgid}/projects/{projectid}/participants",
  "POST /orgunits/{orgid}/projects/{projectid}/participants",
  "DELETE /orgunits/{orgid}/projects/{projectid}/participants/${participantId}",
  "POST /orgunits/{orgid}/projects/{projectid}/participants/${participantId}/activate",
  "POST /orgunits/{orgid}/projects/{projectid}/participants/${participantId}/loginlink",
  "GET /orgunits/{orgid}/projects/{projectid}/teammembers",
  "GET /orgunits/{orgid}/usergroups",
  "POST /orgunits/{orgid}/usergroups",
  "GET /orgunits/{orgid}/usergroups/{groupid}",
  "GET /orgunits/{orgid}/usergroups/{groupid}/members",
  "POST /orgunits/{orgid}/usergroups/{groupid}/members",
  "DELETE /orgunits/{orgid}/usergroups/{groupid}/members/{uuid}",
  "GET /users",
  "POST /users",
  "GET /users/{userid}",
  "PATCH /users/{userid}",
  "GET /users/{userid}/pic?key={APIKEY}",
  "GET /users/{userid}/projectParticipations",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrgUnits hits GET /orgunits and decodes the payload", async () => {
    const payload = { orgUnits: [{ id: 12, name: "Sample Corp", type: "client" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrgUnits();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://learnifier.com/orgunits");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOrgUnitByExternalId sends the extid query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, type: "client" }));
    const client = createClient({ fetch });
    const result = await client.getOrgUnitByExternalId("ext-42");
    expect(result.id).toBe(7);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/extorgunit");
    expect(url.searchParams.get("extid")).toBe("ext-42");
  });

  test("path parameters are encoded and interpolated including ${participantId}", async () => {
    const { fetch, calls } = mockFetch(() => json({ link: "http://www.example.com/login/1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.participantLoginLink(1, 2, 3);
    expect(result.link).toBe("http://www.example.com/login/1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://learnifier.com/orgunits/1/projects/2/participants/3/loginlink"
    );
  });

  test("missing path parameters are rejected before any request", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() =>
      client.buildUrl("/orgunits/{orgid}/projects/{projectid}", { path: { orgid: 1 } })
    ).toThrow("Missing path parameter: projectid");
    expect(calls).toHaveLength(0);
  });

  test("POST bodies are JSON encoded with the content type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ouId: 99 }));
    const client = new OrchidClient({ fetch });
    const created = await client.addOrgUnit({ displayName: "Sample Corp" });
    expect(created.ouId).toBe(99);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ displayName: "Sample Corp" }));
  });

  test("PATCH and DELETE operations use the right verbs and resolve to void", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteProject(1, 2)).resolves.toBeUndefined();
    await expect(client.updateUser("u-1", { displayName: "Jane Doe" })).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "DELETE /orgunits/1/projects/2",
      "PATCH /users/u-1",
    ]);
  });

  test("listUsers forwards limit and offset query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.listUsers({ limit: 10, offset: 20 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("20");
  });

  test("getUserProfilePicture embeds the API key in the path and returns the raw response", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("png-bytes", { status: 200, headers: { "Content-Type": "image/png" } })
    );
    const client = new OrchidClient({ fetch });
    const response = await client.getUserProfilePicture("u-1", "secret-key");
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("png-bytes");
    expect(calls[0]?.url).toBe("https://learnifier.com/users/u-1/pic?key=secret-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ orgUnits: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOrgUnits()).resolves.toEqual({ orgUnits: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser("u-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOrgUnits()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOrgUnits({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/users")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    const error = await client.listUsers().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Invalid CRLF sequence in header value");
    }
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names.filter((name, index) => names.indexOf(name) === index)).toHaveLength(names.length);
  });

  test("list_org_units handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ orgUnits: [{ id: 1, type: "client" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_org_units");
    if (!tool) {
      throw new Error("list_org_units tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"orgUnits":[{"id":1,"type":"client"}]}');
  });

  test("get_user handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_user", { userid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_user", { userid: "u-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("body-carrying tools forward the parsed body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ groupId: 55 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_user_group", {
      orgid: 3,
      body: { name: "Foo" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://learnifier.com/orgunits/3/usergroups");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Foo" }));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
