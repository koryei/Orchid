import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LogProfilesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LogProfileResource,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "df602c9c-7aa0-407d-a6fb-eb20c8bd1192";
const PROFILE_NAME = "default";

const profile: LogProfileResource = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/microsoft.insights/logprofiles/default`,
  location: "",
  name: "default",
  type: "",
  properties: {
    categories: ["Delete", "Write", "Action"],
    locations: ["global"],
    retentionPolicy: { days: 3, enabled: true },
    serviceBusRuleId: "",
    storageAccountId: `/subscriptions/${SUBSCRIPTION}/resourceGroups/JohnKemTest/providers/Microsoft.Storage/storageAccounts/johnkemtest8162`,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles",
      "DELETE /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      "PATCH /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      "PUT /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("LogProfilesClient", () => {
  test("listLogProfiles targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [profile] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new LogProfilesClient({ fetch, token: "secret-token" });
    const result = await client.listLogProfiles(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/microsoft.insights/logprofiles`);
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getLogProfile encodes the profile name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = createClient({ fetch });
    const result = await client.getLogProfile(SUBSCRIPTION, "my profile");
    expect(result).toEqual(profile);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/microsoft.insights/logprofiles/my%20profile`
    );
  });

  test("createOrUpdateLogProfile sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateLogProfile(SUBSCRIPTION, PROFILE_NAME, profile);
    expect(created).toEqual(profile);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(profile);
  });

  test("updateLogProfile patches only the supplied fields", async () => {
    const patched = { ...profile, tags: { key1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(patched));
    const client = createClient({ fetch });
    const result = await client.updateLogProfile(SUBSCRIPTION, PROFILE_NAME, { tags: { key1: "value1" } });
    expect(result.tags).toEqual({ key1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("deleteLogProfile resolves on 200 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.deleteLogProfile(SUBSCRIPTION, PROFILE_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/microsoft.insights/logprofiles/${PROFILE_NAME}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [profile] })
    );
    const client = new LogProfilesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLogProfiles(SUBSCRIPTION)).resolves.toEqual({ value: [profile] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new LogProfilesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listLogProfiles(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new LogProfilesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getLogProfile(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new LogProfilesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listLogProfiles(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new LogProfilesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("logprofiles_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [profile] }));
    const tools = createMcpTools(new LogProfilesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "logprofiles_list");
    if (!tool) {
      throw new Error("logprofiles_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [profile] });
  });

  test("logprofiles_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new LogProfilesClient({ fetch }));
    const invalid = await server.callTool("logprofiles_get", { subscriptionId: "", logProfileName: PROFILE_NAME });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("logprofiles_get", {
      subscriptionId: SUBSCRIPTION,
      logProfileName: PROFILE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("logprofiles_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(profile));
    const server = createMcpServer(new LogProfilesClient({ fetch }));
    const result = await server.callTool("logprofiles_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      logProfileName: PROFILE_NAME,
      body: profile,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(profile);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
