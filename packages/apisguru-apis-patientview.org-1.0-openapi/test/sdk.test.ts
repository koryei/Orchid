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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(15);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("POST /auth/login");
    expect(keys).toContain("DELETE /auth/logout/{token}");
    expect(keys).toContain("GET /auth/{token}/basicuserinformation");
    expect(keys).toContain("GET /patient/{userId}/basic");
    expect(keys).toContain("GET /patientmanagement/diagnoses");
    expect(keys).toContain("GET /patientmanagement/lookuptypes");
    expect(keys).toContain("POST /patientmanagement/validate");
    expect(keys).toContain("GET /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}");
    expect(keys).toContain("POST /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}");
    expect(keys).toContain(
      "POST /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}/surgeries"
    );
    expect(keys).toContain("GET /user/{userId}/availableobservationheadings");
    expect(keys).toContain("GET /user/{userId}/observations");
    expect(keys).toContain("GET /user/{userId}/observations/{code}");
    expect(keys).toContain("GET /user/{userId}/observations/{code}/patiententered");
    expect(keys).toContain("GET /user/{userId}/patiententeredobservationheadings");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("logIn posts credentials as JSON to /auth/login", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "tok-1", expiration: "2030-01-01T00:00:00Z" }));
    const client = new OrchidClient({ fetch });
    const session = await client.logIn({ username: "alice", password: "s3cret" });
    expect(session.token).toBe("tok-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://www.patientview.org/auth/login");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ username: "alice", password: "s3cret" });
  });

  test("sends the X-Auth-Token header on authenticated calls", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, username: "alice" }));
    const client = createClient({ fetch, token: "tok-1" });
    const user = await client.getBasicUserInformation("tok-1");
    expect(user.username).toBe("alice");
    expect(calls[0]?.url).toBe("https://www.patientview.org/auth/tok-1/basicuserinformation");
    expect(calls[0]?.headers.get("X-Auth-Token")).toBe("tok-1");
  });

  test("logOut issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.logOut("tok-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://www.patientview.org/auth/logout/tok-1");
  });

  test("getObservationsByCodes serialises repeated code params and paging", async () => {
    const page = { data: [], totalElements: 0, totalPages: 0 };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    const result = await client.getObservationsByCodes({
      userId: 42,
      code: ["HB", "CRE"],
      limit: 25,
      offset: 50,
      orderDirection: "DESC",
    });
    expect(result.totalElements).toBe(0);
    expect(result.totalPages).toBe(0);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/user/42/observations");
    expect(url.searchParams.getAll("code")).toEqual(["HB", "CRE"]);
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("offset")).toBe("50");
    expect(url.searchParams.get("orderDirection")).toBe("DESC");
  });

  test("patient management paths interpolate all three identifiers", async () => {
    const record = { groupCode: "UNIT1", identifier: "1234" };
    const { fetch, calls } = mockFetch(() => json(record));
    const client = new OrchidClient({ fetch });
    const loaded = await client.getPatientManagement({ userId: 1, groupId: 2, identifierId: 3 });
    expect(loaded.groupCode).toBe("UNIT1");
    expect(calls[0]?.url).toBe("https://www.patientview.org/patientmanagement/1/group/2/identifier/3");
    expect(calls[0]?.method).toBe("GET");
  });

  test("savePatientManagementSurgeries posts the payload to the surgeries path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, token: "tok-1" });
    await client.savePatientManagementSurgeries(
      { userId: 1, groupId: 2, identifierId: 3 },
      { groupCode: "UNIT1", identifier: "1234" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://www.patientview.org/patientmanagement/1/group/2/identifier/3/surgeries"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ groupCode: "UNIT1", identifier: "1234" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPatientManagementDiagnoses()).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPatientManagementLookupTypes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBasicPatientDetails(1)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAvailableObservationHeadings(9)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/user/{userId}/observations/{code}", { userId: 1, code: "../../admin" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/user/{userId}/basic")).toThrow("Missing required path parameter");
  });

  test("rejects unsafe base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/auth/login")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getPatientManagementDiagnoses()).rejects.toThrow("Invalid CRLF sequence");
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
      client.getPatientEnteredObservationHeadings(1, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(15);
    expect(new Set(keys).size).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("log_in handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "tok-9" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "log_in");
    if (!tool) {
      throw new Error("log_in tool missing");
    }
    const result = await tool.handler({ username: "alice", password: "pw" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"token":"tok-9"}');
    expect(calls[0]?.url).toBe("https://www.patientview.org/auth/login");
  });

  test("log_out handler returns a confirmation and hits the token path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("log_out", { token: "tok-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"loggedOut":true}');
    expect(calls[0]?.url).toBe("https://www.patientview.org/auth/logout/tok-1");
  });

  test("get_observations_by_codes validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_observations_by_codes", { userId: 1, code: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_observations_by_codes", {
      userId: 1,
      code: ["HB"],
      limit: 10,
      offset: 0,
      orderDirection: "ASC",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("save_patient_management handler forwards key and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("save_patient_management", {
      userId: 5,
      groupId: 6,
      identifierId: 7,
      groupCode: "UNIT1",
      identifier: "999",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"saved":true}');
    expect(calls[0]?.url).toBe("https://www.patientview.org/patientmanagement/5/group/6/identifier/7");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ groupCode: "UNIT1", identifier: "999" });
  });

  test("unknown tools return an error result and listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
