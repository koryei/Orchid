import { describe, expect, test } from "bun:test";
import {
  BEARER_HEADER,
  DEFAULT_BASE_URL,
  METHODS,
  SDK_ENDPOINTS,
  SsoApiError,
  SsoClient,
  appendQuery,
  createClient,
  defaultBaseUrl,
  encodePathParam,
  endpointPath,
  fillPath,
  resolveSameOrigin,
  splitTemplate,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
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

const BASE = "https://portal.sso.us-east-1.amazonaws.com";
const ACCOUNT = "123456789012";
const ROLE = "Administrator";

describe("URL helpers", () => {
  test("splitTemplate separates header parameters from query keys", () => {
    expect(splitTemplate("/logout#x-amz-sso_bearer_token")).toEqual({
      path: "/logout",
      queryKeys: [],
      headers: { "x-amz-sso_bearer_token": "" },
    });
    expect(splitTemplate("/assignment/roles#x-amz-sso_bearer_token&account_id")).toEqual({
      path: "/assignment/roles",
      queryKeys: ["account_id"],
      headers: { "x-amz-sso_bearer_token": "" },
    });
    expect(
      splitTemplate("/federation/credentials#role_name&account_id&x-amz-sso_bearer_token")
    ).toEqual({
      path: "/federation/credentials",
      queryKeys: ["role_name", "account_id"],
      headers: { "x-amz-sso_bearer_token": "" },
    });
    expect(splitTemplate("/logout")).toEqual({ path: "/logout", queryKeys: [], headers: {} });
    expect(splitTemplate("/a#k=v")).toEqual({ path: "/a", queryKeys: [], headers: { k: "v" } });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/accounts/{id}", { id: "a1" })).toBe("/accounts/a1");
    expect(() => fillPath("/accounts/{id}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/assignment/accounts", { next_token: undefined })).toBe(
      "/assignment/accounts"
    );
    expect(appendQuery("/assignment/accounts", { max_result: 5 })).toBe(
      "/assignment/accounts?max_result=5"
    );
    expect(appendQuery("/x", { k: ["a", "b"] })).toBe("/x?k=a&k=b");
    expect(appendQuery("/x?a=1", { b: 2 })).toBe("/x?a=1&b=2");
    expect(appendQuery("/x#frag", { b: 2 })).toBe("/x?b=2#frag");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/logout")).toBe(`${BASE}/logout`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SsoClient", () => {
  test("defaults to the documented us-east-1 portal endpoint", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/logout")).toBe(`${BASE}/logout`);
    expect(new SsoClient({ region: "eu-west-1" }).buildUrl("/logout")).toBe(
      "https://portal.sso.eu-west-1.amazonaws.com/logout"
    );
    expect(defaultBaseUrl("cn-north-1", "amazonaws.com.cn")).toBe(
      "https://portal.sso.cn-north-1.amazonaws.com.cn"
    );
  });

  test("listAccounts sends query parameters and the bearer header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ accountList: [{ accountId: ACCOUNT, accountName: "prod" }], nextToken: "t2" })
    );
    const client = new SsoClient({ fetch, accessToken: "tok-1" });

    const res = await client.listAccounts({ max_result: 10 });

    expect(res.accountList).toHaveLength(1);
    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/assignment/accounts?max_result=10`);
    expect(call.headers.get(BEARER_HEADER)).toBe("tok-1");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("listAccountRoles sends the account id and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ roleList: [{ roleName: ROLE, accountId: ACCOUNT }], nextToken: "n1" })
    );
    const client = new SsoClient({ fetch, accessToken: "tok" });

    const res = await client.listAccountRoles({ accountId: ACCOUNT, next_token: "p1" });

    expect(res.roleList?.[0]?.roleName).toBe(ROLE);
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/assignment/roles");
    expect(url.searchParams.get("account_id")).toBe(ACCOUNT);
    expect(url.searchParams.get("next_token")).toBe("p1");
  });

  test("getRoleCredentials sends role_name and account_id", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        roleCredentials: {
          accessKeyId: "AKIA",
          secretAccessKey: "secret",
          sessionToken: "session",
          expiration: 1_700_000_000_000,
        },
      })
    );

    const res = await createClient({ fetch }).getRoleCredentials({
      roleName: ROLE,
      accountId: ACCOUNT,
    });

    expect(res.roleCredentials?.accessKeyId).toBe("AKIA");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/federation/credentials");
    expect(url.searchParams.get("role_name")).toBe(ROLE);
    expect(url.searchParams.get("account_id")).toBe(ACCOUNT);
    expect(url.searchParams.get(BEARER_HEADER)).toBeNull();
  });

  test("getRoleCredentials refuses to run without the account id", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsoClient({ fetch });

    await expect(
      client.getRoleCredentials({ roleName: ROLE, accountId: "" })
    ).rejects.toThrow(/Missing required query parameter: account_id/);
    expect(calls).toHaveLength(0);
  });

  test("logout POSTs the logout path and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));

    const res = await createClient({ fetch }).logout();

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).url).toBe(`${BASE}/logout`);
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ accountList: [] });
    });
    const client = new SsoClient({ fetch, maxRetries: 2 });

    const res = await client.listAccounts();

    expect(res.accountList).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws SsoApiError with the parsed body on a 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "Invalid token", __type: "InvalidRequestException" }, 480)
    );

    let caught: unknown;
    try {
      await createClient({ fetch }).listAccounts();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SsoApiError);
    const apiError = caught as SsoApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("Invalid token");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SsoClient({ fetch, maxRetries: 1 });

    await expect(client.logout()).rejects.toBeInstanceOf(SsoApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SsoClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listAccounts()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SsoClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listAccounts()).rejects.toThrow();
  });

  test("setAccessToken updates the bearer header and per-call headers win", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsoClient({ fetch });
    client.setAccessToken("tok-2");

    await client.listAccounts({}, { headers: { [BEARER_HEADER]: "override" } });

    expect(callAt(calls, 0).headers.get(BEARER_HEADER)).toBe("override");
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const url = new URL(client.buildUrl(fillPath(parts.path, {})));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 4 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(4);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(METHODS[endpoint.operationId as "Logout"]);
      expect(endpoint.path).toBe(endpointPath(endpoint.operationId as "Logout"));
    }
    expect(METHODS.Logout).toBe("POST");
    expect(METHODS.ListAccounts).toBe("GET");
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
    expect(findTool("GetRoleCredentials")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetRoleCredentials")?.inputSchema.safeParse({ roleName: ROLE, accountId: "nope" })
        .success
    ).toBe(false);
    expect(
      findTool("GetRoleCredentials")?.inputSchema.safeParse({ roleName: ROLE, accountId: ACCOUNT })
        .success
    ).toBe(true);
    expect(findTool("ListAccounts")?.inputSchema.safeParse({ max_result: 500 }).success).toBe(false);
    expect(findTool("Logout")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ roleList: [{ roleName: ROLE }] }));
    const client = new SsoClient({ fetch, accessToken: "tok-3" });

    const res = await callTool("ListAccountRoles", { accountId: ACCOUNT }, client);

    expect((res as { roleList?: Array<{ roleName?: string }> }).roleList?.[0]?.roleName).toBe(ROLE);
    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("account_id")).toBe(ACCOUNT);
    expect(callAt(calls, 0).headers.get(BEARER_HEADER)).toBe("tok-3");
  });

  test("Logout handler POSTs and accepts a per-call bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsoClient({ fetch });

    await callTool("Logout", { bearerToken: "tok-4" }, client);

    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 0).url).toBe(`${BASE}/logout`);
    expect(callAt(calls, 0).headers.get(BEARER_HEADER)).toBe("tok-4");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsoClient({ fetch });

    await expect(callTool("GetRoleCredentials", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("getSharedClient memoizes the default client", () => {
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
