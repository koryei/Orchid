import { describe, expect, test } from "bun:test";
import {
  SsoAdminApiError,
  SsoAdminClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  OPERATION_IDS,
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

function sentBody(call: RecordedCall): JsonObject {
  return JSON.parse(call.body ?? "{}") as JsonObject;
}

const BASE = "https://sso.us-east-1.amazonaws.com";
const INSTANCE = "arn:aws:sso:::instance/ssoins-1234567890abcdef";
const PERMISSION_SET = "arn:aws:sso:::permissionSet/ssoins-1234567890abcdef/ps-1234567890abcdef";
const ACCOUNT = "123456789012";
const PRINCIPAL = "11111111-2222-3333-4444-555555555555";
const MANAGED_POLICY = "arn:aws:iam::aws:policy/ReadOnlyAccess";
const REQUEST_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

describe("URL helpers", () => {
  test("splitTemplate turns the X-Amz-Target fragment into a header", () => {
    expect(splitTemplate("/#X-Amz-Target=SWBExternalService.ListInstances")).toEqual({
      path: "/",
      queryKeys: [],
      headers: { "X-Amz-Target": "SWBExternalService.ListInstances" },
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
    expect(appendQuery("/", { TagKeys: ["a", "b"] })).toBe("/?TagKeys=a&TagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SsoAdminClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new SsoAdminClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://sso.eu-west-1.amazonaws.com/"
    );
  });

  test("listPermissionSets POSTs to the root with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ PermissionSets: [PERMISSION_SET] }));
    const client = new SsoAdminClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.listPermissionSets({ InstanceArn: INSTANCE, MaxResults: 10 });

    expect(res.PermissionSets).toEqual([PERMISSION_SET]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=10`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("SWBExternalService.ListPermissionSets");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const body = sentBody(call);
    expect(body.InstanceArn).toBe(INSTANCE);
    expect(body.MaxResults).toBeUndefined();
  });

  test("createPermissionSet forwards the whole body and returns the permission set", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ PermissionSet: { Name: "admin", PermissionSetArn: PERMISSION_SET } })
    );

    const res = await createClient({ fetch }).createPermissionSet({
      InstanceArn: INSTANCE,
      Name: "admin",
      Description: "Full access",
      SessionDuration: "PT1H",
      Tags: [{ Key: "team", Value: "platform" }],
    });

    expect(res.PermissionSet?.Name).toBe("admin");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe("SWBExternalService.CreatePermissionSet");
    const body = sentBody(call);
    expect(body.Name).toBe("admin");
    expect((body.Tags as unknown[]).length).toBe(1);
  });

  test("createAccountAssignment and deleteAccountAssignment target their own operations", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.headers.get("X-Amz-Target") === "SWBExternalService.CreateAccountAssignment"
        ? json({ AccountAssignmentCreationStatus: { Status: "IN_PROGRESS", RequestId: REQUEST_ID } })
        : json({ AccountAssignmentDeletionStatus: { Status: "SUCCEEDED", RequestId: REQUEST_ID } })
    );
    const client = new SsoAdminClient({ fetch });
    const assignment = {
      InstanceArn: INSTANCE,
      TargetId: ACCOUNT,
      TargetType: "AWS_ACCOUNT" as const,
      PermissionSetArn: PERMISSION_SET,
      PrincipalType: "USER" as const,
      PrincipalId: PRINCIPAL,
    };

    const created = await client.createAccountAssignment(assignment);
    const deleted = await client.deleteAccountAssignment(assignment);

    expect(created.AccountAssignmentCreationStatus?.Status).toBe("IN_PROGRESS");
    expect(deleted.AccountAssignmentDeletionStatus?.Status).toBe("SUCCEEDED");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "SWBExternalService.CreateAccountAssignment"
    );
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe(
      "SWBExternalService.DeleteAccountAssignment"
    );
    expect(sentBody(callAt(calls, 0)).PrincipalId).toBe(PRINCIPAL);
  });

  test("listAccountAssignments keeps pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ AccountAssignments: [], NextToken: "t2" }));

    const res = await new SsoAdminClient({ fetch }).listAccountAssignments({
      InstanceArn: INSTANCE,
      AccountId: ACCOUNT,
      PermissionSetArn: PERMISSION_SET,
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    const body = sentBody(call);
    expect(body.AccountId).toBe(ACCOUNT);
    expect(body.NextToken).toBeUndefined();
  });

  test("listTagsForResource sends only NextToken as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "k", Value: "v" }] }));

    await new SsoAdminClient({ fetch }).listTagsForResource({
      InstanceArn: INSTANCE,
      ResourceArn: PERMISSION_SET,
      NextToken: "cursor",
    });

    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("NextToken")).toBe("cursor");
    expect(sentBody(callAt(calls, 0)).ResourceArn).toBe(PERMISSION_SET);
  });

  test("attachManagedPolicyToPermissionSet returns the empty response body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));

    const res = await new SsoAdminClient({ fetch }).attachManagedPolicyToPermissionSet({
      InstanceArn: INSTANCE,
      PermissionSetArn: PERMISSION_SET,
      ManagedPolicyArn: MANAGED_POLICY,
    });

    expect(res).toEqual({});
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "SWBExternalService.AttachManagedPolicyToPermissionSet"
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Instances: [] });
    });
    const client = new SsoAdminClient({ fetch, maxRetries: 2 });

    const res = await client.listInstances();

    expect(res.Instances).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws SsoAdminApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );

    let caught: unknown;
    try {
      await new SsoAdminClient({ fetch }).describePermissionSet({
        InstanceArn: INSTANCE,
        PermissionSetArn: PERMISSION_SET,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SsoAdminApiError);
    const apiError = caught as SsoAdminApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SsoAdminClient({ fetch, maxRetries: 1 });

    await expect(client.listInstances()).rejects.toBeInstanceOf(SsoAdminApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SsoAdminClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listPermissionSets({ InstanceArn: INSTANCE })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SsoAdminClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listInstances()).rejects.toThrow();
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
  test("declares 37 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(37);
    expect(OPERATION_IDS).toHaveLength(37);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(37);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(endpointPath(endpoint.operationId as "ListInstances"));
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

  test("every operation id has exactly one tool named after it", () => {
    for (const operationId of OPERATION_IDS) {
      expect(findTool(operationId)).toBeDefined();
    }
    expect(MCP_TOOLS.map((tool) => tool.name).sort()).toEqual([...OPERATION_IDS].sort());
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
    const describePermissionSet = findTool("DescribePermissionSet");
    expect(describePermissionSet?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      describePermissionSet?.inputSchema.safeParse({ InstanceArn: "nope", PermissionSetArn: PERMISSION_SET })
        .success
    ).toBe(false);
    expect(
      describePermissionSet?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        PermissionSetArn: PERMISSION_SET,
      }).success
    ).toBe(true);
    expect(
      findTool("ListPermissionSets")?.inputSchema.safeParse({ InstanceArn: INSTANCE, MaxResults: 500 })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ PermissionSet: { Name: "eng" } }));
    const client = new SsoAdminClient({ fetch });

    const res = await callTool(
      "CreatePermissionSet",
      { InstanceArn: INSTANCE, Name: "eng", SessionDuration: "PT2H" },
      client
    );

    expect((res as { PermissionSet?: { Name?: string } }).PermissionSet?.Name).toBe("eng");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("SWBExternalService.CreatePermissionSet");
    expect(sentBody(call).SessionDuration).toBe("PT2H");
  });

  test("handler forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ PermissionSets: [], NextToken: "n2" }));
    const client = new SsoAdminClient({ fetch });

    await callTool("ListPermissionSets", { InstanceArn: INSTANCE, MaxResults: 2, NextToken: "n1" }, client);

    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("MaxResults")).toBe("2");
    expect(url.searchParams.get("NextToken")).toBe("n1");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsoAdminClient({ fetch });

    await expect(callTool("DescribePermissionSet", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("getSharedClient memoizes the default client", () => {
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
