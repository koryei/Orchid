import { describe, expect, test } from "bun:test";
import {
  IdentityStoreApiError,
  IdentityStoreClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  endpointPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/client";
import { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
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

const BASE = "https://identitystore.us-east-1.amazonaws.com";
const STORE = "d-1234567890";
const USER_ID = "11111111-2222-3333-4444-555555555555";
const GROUP_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

describe("URL helpers", () => {
  test("splitTemplate turns the X-Amz-Target fragment into a header", () => {
    expect(splitTemplate("/#X-Amz-Target=AWSIdentityStore.ListUsers")).toEqual({
      path: "/",
      queryKeys: [],
      headers: { "X-Amz-Target": "AWSIdentityStore.ListUsers" },
    });
    expect(splitTemplate("/finding/{id}#analyzerArn").queryKeys).toEqual(["analyzerArn"]);
    expect(splitTemplate("/analyzer")).toEqual({ path: "/analyzer", queryKeys: [], headers: {} });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/users/{id}", { id: "u1" })).toBe("/users/u1");
    expect(() => fillPath("/users/{id}", {})).toThrow(/Missing required path/);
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
    expect(appendQuery("/", { MaxResults: undefined })).toBe("/");
    expect(appendQuery("/", { MaxResults: 5 })).toBe("/?MaxResults=5");
    expect(appendQuery("/", { tagKeys: ["a", "b"] })).toBe("/?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("IdentityStoreClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new IdentityStoreClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://identitystore.eu-west-1.amazonaws.com/"
    );
  });

  test("listUsers POSTs to the root with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Users: [{ UserId: USER_ID, IdentityStoreId: STORE }] })
    );
    const client = new IdentityStoreClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.listUsers({ IdentityStoreId: STORE, MaxResults: 10 });

    expect(res.Users).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=10`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSIdentityStore.ListUsers");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.IdentityStoreId).toBe(STORE);
    expect(sent.MaxResults).toBeUndefined();
  });

  test("createUser forwards the whole body and returns the new ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ UserId: USER_ID, IdentityStoreId: STORE }));

    const res = await createClient({ fetch }).createUser({
      IdentityStoreId: STORE,
      UserName: "jdoe",
      DisplayName: "John Doe",
      Emails: [{ Value: "jdoe@example.com", Primary: true }],
    });

    expect(res.UserId).toBe(USER_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe("AWSIdentityStore.CreateUser");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.UserName).toBe("jdoe");
    expect((sent.Emails as unknown[]).length).toBe(1);
  });

  test("describeGroup and describeGroupMembership target their own operations", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.headers.get("X-Amz-Target") === "AWSIdentityStore.DescribeGroup"
        ? json({ GroupId: GROUP_ID, IdentityStoreId: STORE })
        : json({ MembershipId: "m1", GroupId: GROUP_ID, IdentityStoreId: STORE, MemberId: {} })
    );
    const client = new IdentityStoreClient({ fetch });

    const group = await client.describeGroup({ IdentityStoreId: STORE, GroupId: GROUP_ID });
    const membership = await client.describeGroupMembership({
      IdentityStoreId: STORE,
      MembershipId: "m1",
    });

    expect(group.GroupId).toBe(GROUP_ID);
    expect(membership.MembershipId).toBe("m1");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("AWSIdentityStore.DescribeGroup");
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe(
      "AWSIdentityStore.DescribeGroupMembership"
    );
  });

  test("isMemberInGroups sends the member and group ids", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Results: [{ GroupId: GROUP_ID, MembershipExists: true }] })
    );

    const res = await createClient({ fetch }).isMemberInGroups({
      IdentityStoreId: STORE,
      MemberId: { UserId: USER_ID },
      GroupIds: [GROUP_ID],
    });

    expect(res.Results[0]?.MembershipExists).toBe(true);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect((sent.GroupIds as string[])[0]).toBe(GROUP_ID);
    expect((sent.MemberId as JsonObject).UserId).toBe(USER_ID);
  });

  test("listGroupMemberships keeps pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ GroupMemberships: [], NextToken: "t2" }));

    const res = await createClient({ fetch }).listGroupMemberships({
      IdentityStoreId: STORE,
      GroupId: GROUP_ID,
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.GroupId).toBe(GROUP_ID);
    expect(sent.NextToken).toBeUndefined();
  });

  test("deleteUser returns the empty response body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));

    const res = await createClient({ fetch }).deleteUser({ IdentityStoreId: STORE, UserId: USER_ID });

    expect(res).toEqual({});
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("AWSIdentityStore.DeleteUser");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Groups: [] });
    });
    const client = new IdentityStoreClient({ fetch, maxRetries: 2 });

    const res = await client.listGroups({ IdentityStoreId: STORE });

    expect(res.Groups).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws IdentityStoreApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );

    let caught: unknown;
    try {
      await createClient({ fetch }).updateUser({
        IdentityStoreId: STORE,
        UserId: USER_ID,
        Operations: [{ AttributePath: "displayName" }],
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IdentityStoreApiError);
    const apiError = caught as IdentityStoreApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IdentityStoreClient({ fetch, maxRetries: 1 });

    await expect(
      client.getUserId({ IdentityStoreId: STORE, AlternateIdentifier: {} })
    ).rejects.toBeInstanceOf(IdentityStoreApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IdentityStoreClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listUsers({ IdentityStoreId: STORE })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IdentityStoreClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listGroups({ IdentityStoreId: STORE })).rejects.toThrow();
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
  test("declares 19 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(endpointPath(endpoint.operationId as "CreateGroup"));
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("DescribeGroup")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeGroup")?.inputSchema.safeParse({ IdentityStoreId: "nope", GroupId: GROUP_ID })
        .success
    ).toBe(false);
    expect(
      findTool("DescribeGroup")?.inputSchema.safeParse({ IdentityStoreId: STORE, GroupId: GROUP_ID })
        .success
    ).toBe(true);
    expect(
      findTool("ListUsers")?.inputSchema.safeParse({ IdentityStoreId: STORE, MaxResults: 500 }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ GroupId: GROUP_ID, IdentityStoreId: STORE }));
    const client = new IdentityStoreClient({ fetch });

    const res = await callTool("CreateGroup", { IdentityStoreId: STORE, DisplayName: "eng" }, client);

    expect((res as { GroupId?: string }).GroupId).toBe(GROUP_ID);
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("AWSIdentityStore.CreateGroup");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DisplayName).toBe("eng");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IdentityStoreClient({ fetch });

    await expect(callTool("DescribeGroup", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("getSharedClient memoizes the default client", () => {
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
