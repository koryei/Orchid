import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationWhitelistingsClient,
  SDK_ENDPOINTS,
  createClient,
  type AppWhitelistingGroup,
  type AppWhitelistingPutGroupData,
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

const SUBSCRIPTION = "3eeab341-f466-499c-a8be-85427e154baf";
const LOCATION = "centralus";
const GROUP = "ERELGROUP1";

const groupPayload: AppWhitelistingGroup = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/applicationWhitelistings/${GROUP}`,
  location: LOCATION,
  name: GROUP,
  type: "Microsoft.Security/applicationWhitelistings",
  properties: {
    configurationStatus: "Configured",
    enforcementMode: "Audit",
    issues: [],
    recommendationStatus: "Recommended",
    sourceSystem: "Azure_AppLocker",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/applicationWhitelistings",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ApplicationWhitelistingsClient", () => {
  test("listGroups targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [groupPayload] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ApplicationWhitelistingsClient({ fetch, token: "secret-token" });
    const result = await client.listGroups(SUBSCRIPTION, { includePathRecommendations: true, summary: false });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/applicationWhitelistings`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(url.searchParams.get("includePathRecommendations")).toBe("true");
    expect(url.searchParams.get("summary")).toBe("false");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getGroup fills subscription, location and group name segments", async () => {
    const { fetch, calls } = mockFetch(() => json(groupPayload));
    const client = createClient({ fetch });
    const result = await client.getGroup(SUBSCRIPTION, LOCATION, GROUP);
    expect(result).toEqual(groupPayload);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/applicationWhitelistings/${GROUP}`
    );
  });

  test("putGroup sends a JSON body and returns the updated group", async () => {
    const body: AppWhitelistingPutGroupData = {
      enforcementMode: "Audit",
      protectionMode: { exe: "Audit", msi: "None", script: "None" },
      pathRecommendations: [
        {
          action: "Add",
          common: true,
          configurationStatus: "NotConfigured",
          fileType: "Exe",
          path: "C:\\directory\\file.exe",
          type: "File",
          userSids: ["S-1-1-0"],
          usernames: [{ recommendationAction: "Recommended", username: "Everyone" }],
        },
      ],
      vmRecommendations: [{ recommendationAction: "Recommended", resourceId: "/subscriptions/vm1" }],
    };
    const { fetch, calls } = mockFetch(() => json(groupPayload));
    const client = createClient({ fetch });
    const result = await client.putGroup(SUBSCRIPTION, LOCATION, GROUP, body);
    expect(result).toEqual(groupPayload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(groupPayload)
    );
    const client = new ApplicationWhitelistingsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGroup(SUBSCRIPTION, LOCATION, GROUP)).resolves.toEqual(groupPayload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ApplicationWhitelistingsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listGroups(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ApplicationWhitelistingsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getGroup(SUBSCRIPTION, LOCATION, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ApplicationWhitelistingsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listGroups(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ApplicationWhitelistingsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("adaptive_application_controls_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(groupPayload));
    const tools = createMcpTools(new ApplicationWhitelistingsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "adaptive_application_controls_get");
    if (!tool) {
      throw new Error("adaptive_application_controls_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, ascLocation: LOCATION, groupName: GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(groupPayload));
    expect(calls).toHaveLength(1);
  });

  test("adaptive_application_controls_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ApplicationWhitelistingsClient({ fetch }));
    const invalid = await server.callTool("adaptive_application_controls_list", { subscriptionId: "not-a-guid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("adaptive_application_controls_list", { subscriptionId: SUBSCRIPTION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("adaptive_application_controls_put forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(groupPayload));
    const server = createMcpServer(new ApplicationWhitelistingsClient({ fetch }));
    const result = await server.callTool("adaptive_application_controls_put", {
      subscriptionId: SUBSCRIPTION,
      ascLocation: LOCATION,
      groupName: GROUP,
      body: { enforcementMode: "Enforce", protectionMode: { exe: "Enforce" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      enforcementMode: "Enforce",
      protectionMode: { exe: "Enforce" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
