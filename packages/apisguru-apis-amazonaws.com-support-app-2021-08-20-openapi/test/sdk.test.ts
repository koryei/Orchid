import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SupportAppApiError,
  SupportAppClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://supportapp.us-east-1.amazonaws.com";
const ROLE_ARN = "arn:aws:iam::123456789012:role/support-app-role";

describe("SupportAppClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/control/get-account-alias")).toBe(
      `${BASE}/control/get-account-alias`
    );
    expect(new SupportAppClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://supportapp.eu-west-1.amazonaws.com/"
    );
  });

  test("createSlackChannelConfiguration POSTs JSON and returns the parsed result", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SupportAppClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    await client.createSlackChannelConfiguration({
      channelId: "C012ABCDEFG",
      channelRoleArn: ROLE_ARN,
      notifyOnCaseSeverity: "high",
      teamId: "T012ABCDEFG",
      channelName: "support",
      notifyOnResolveCase: true,
    });

    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/control/create-slack-channel-configuration`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.channelId).toBe("C012ABCDEFG");
    expect(sent.notifyOnCaseSeverity).toBe("high");
  });

  test("getAccountAlias and putAccountAlias round-trip the alias payload", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.endsWith("/control/get-account-alias")
        ? json({ accountAlias: "prod-account" })
        : json({})
    );
    const client = new SupportAppClient({ fetch });

    const got = await client.getAccountAlias();
    expect(got.accountAlias).toBe("prod-account");

    await client.putAccountAlias({ accountAlias: "prod-account" });
    const sent = JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject;
    expect(sent.accountAlias).toBe("prod-account");
  });

  test("listSlackChannelConfigurations keeps the pagination token in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        slackChannelConfigurations: [{ channelId: "C1", teamId: "T1" }],
        nextToken: "next-2",
      })
    );
    const client = new SupportAppClient({ fetch });

    const res = await client.listSlackChannelConfigurations({ nextToken: "next-1" });

    expect(res.nextToken).toBe("next-2");
    expect(res.slackChannelConfigurations[0]?.channelId).toBe("C1");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/control/list-slack-channel-configurations?nextToken=next-1`
    );
  });

  test("listSlackWorkspaceConfigurations omits the query when no token is given", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ slackWorkspaceConfigurations: [{ teamId: "T1", teamName: "acme" }] })
    );
    const client = new SupportAppClient({ fetch });

    const res = await client.listSlackWorkspaceConfigurations();

    expect(res.slackWorkspaceConfigurations?.[0]?.teamName).toBe("acme");
    expect(callAt(calls, 0).url).toBe(`${BASE}/control/list-slack-workspace-configurations`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/control/list-slack-channel-configurations", { nextToken: undefined })).toBe(
      "/control/list-slack-channel-configurations"
    );
    expect(appendQuery("/p", { nextToken: "t" })).toBe("/p?nextToken=t");
    expect(appendQuery("/p?x=0#f", { nextToken: "t" })).toBe("/p?x=0&nextToken=t#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ accountType: "management", teamId: "T1" });
    });
    const client = new SupportAppClient({ fetch, maxRetries: 2 });

    const res = await client.registerSlackWorkspaceForOrganization({ teamId: "T1" });

    expect(res.accountType).toBe("management");
    expect(calls).toHaveLength(2);
  });

  test("throws SupportAppApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new SupportAppClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteSlackWorkspaceConfiguration({ teamId: "T1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SupportAppApiError);
    const apiError = caught as SupportAppApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SupportAppClient({ fetch, maxRetries: 1 });

    await expect(client.deleteAccountAlias()).rejects.toBeInstanceOf(SupportAppApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SupportAppClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.updateSlackChannelConfiguration({ channelId: "C1", teamId: "T1" })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SupportAppClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.deleteSlackChannelConfiguration({ channelId: "C1", teamId: "T1" })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/control/get-account-alias")).toBe(
      `${BASE}/control/get-account-alias`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 10 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(10);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/control/")).toBe(true);
    }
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
    expect(findTool("CreateSlackChannelConfiguration")?.inputSchema.safeParse({}).success).toBe(
      false
    );
    expect(
      findTool("CreateSlackChannelConfiguration")?.inputSchema.safeParse({
        channelId: "C1",
        channelRoleArn: ROLE_ARN,
        notifyOnCaseSeverity: "high",
        teamId: "T1",
      }).success
    ).toBe(true);
    expect(
      findTool("UpdateSlackChannelConfiguration")?.inputSchema.safeParse({
        channelId: "C1",
        teamId: "T1",
        notifyOnCaseSeverity: "critical",
      }).success
    ).toBe(false);
    expect(findTool("PutAccountAlias")?.inputSchema.safeParse({ accountAlias: "bad$alias" }).success).toBe(
      false
    );
    expect(
      findTool("DeleteSlackChannelConfiguration")?.inputSchema.safeParse({ channelId: "C1" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ accountAlias: "prod-account" })
    );
    const client = new SupportAppClient({ fetch });

    const res = await callTool("GetAccountAlias", {}, client);

    expect((res as { accountAlias?: string }).accountAlias).toBe("prod-account");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/control/get-account-alias`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SupportAppClient({ fetch });

    await expect(callTool("DeleteSlackWorkspaceConfiguration", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
