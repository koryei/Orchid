import { describe, expect, test } from "bun:test";
import { SsoAdminApiError, SsoAdminClient, SDK_ENDPOINTS, endpointPath } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

const INSTANCE = "arn:aws:sso:::instance/ssoins-1234567890abcdef";
const PERMISSION_SET = "arn:aws:sso:::permissionSet/ssoins-1234567890abcdef/ps-1234567890abcdef";
const ACCOUNT = "123456789012";
const PRINCIPAL = "11111111-2222-3333-4444-555555555555";
const REQUEST_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

interface Recorded {
  url: string;
  target: string | null;
  body: string | undefined;
}

function stubFetch(response: () => Response): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      target: headers.get("X-Amz-Target"),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("endpoint table", () => {
  test("every SDK endpoint is also a tool with the same method and path", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(endpointPath(endpoint.operationId));
      expect(findTool(endpoint.operationId)?.path).toBe(endpoint.path);
    }
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("no two operations share an id", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("schema bounds", () => {
  test("ListInstances accepts an empty object and bounded paging", () => {
    const tool = findTool("ListInstances");
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ MaxResults: 1, NextToken: "abc" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ MaxResults: 0 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ MaxResults: 101 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ MaxResults: 1.5 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ NextToken: "x".repeat(2049) }).success).toBe(false);
  });

  test("instance ARN must match the documented shape", () => {
    const tool = findTool("DescribeInstanceAccessControlAttributeConfiguration");
    expect(tool?.inputSchema.safeParse({ InstanceArn: INSTANCE }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ InstanceArn: "arn:aws:sso:::instance/nope" }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ InstanceArn: "file:///etc/passwd" }).success).toBe(false);
  });

  test("account ids, principals and request ids are validated", () => {
    const assignment = findTool("CreateAccountAssignment");
    const base = {
      InstanceArn: INSTANCE,
      PermissionSetArn: PERMISSION_SET,
      TargetId: ACCOUNT,
      TargetType: "AWS_ACCOUNT",
      PrincipalType: "USER",
      PrincipalId: PRINCIPAL,
    };
    expect(assignment?.inputSchema.safeParse(base).success).toBe(true);
    expect(assignment?.inputSchema.safeParse({ ...base, TargetId: "123" }).success).toBe(false);
    expect(assignment?.inputSchema.safeParse({ ...base, TargetType: "OTHER" }).success).toBe(false);
    expect(assignment?.inputSchema.safeParse({ ...base, PrincipalType: "ROLE" }).success).toBe(false);
    expect(assignment?.inputSchema.safeParse({ ...base, PrincipalId: "" }).success).toBe(false);

    const status = findTool("DescribeAccountAssignmentCreationStatus");
    expect(
      status?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        AccountAssignmentCreationRequestId: REQUEST_ID,
      }).success
    ).toBe(true);
    expect(
      status?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        AccountAssignmentCreationRequestId: "x",
      }).success
    ).toBe(false);
  });

  test("tag lists are bounded and tag keys are type-checked", () => {
    const tagResource = findTool("TagResource");
    const tags = Array.from({ length: 51 }, (_item, index) => ({ Key: `k${index}`, Value: "v" }));
    expect(
      tagResource?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        ResourceArn: PERMISSION_SET,
        Tags: tags,
      }).success
    ).toBe(false);
    expect(
      tagResource?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        ResourceArn: PERMISSION_SET,
        Tags: [{ Key: "team", Value: "platform" }],
      }).success
    ).toBe(true);

    const untag = findTool("UntagResource");
    expect(
      untag?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        ResourceArn: PERMISSION_SET,
        TagKeys: [],
      }).success
    ).toBe(false);
    expect(
      untag?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        ResourceArn: PERMISSION_SET,
        TagKeys: ["team"],
      }).success
    ).toBe(true);
  });

  test("optional fields of UpdatePermissionSet are accepted and bounded", () => {
    const tool = findTool("UpdatePermissionSet");
    const base = { InstanceArn: INSTANCE, PermissionSetArn: PERMISSION_SET };
    expect(tool?.inputSchema.safeParse(base).success).toBe(true);
    expect(
      tool?.inputSchema.safeParse({
        ...base,
        Description: "d",
        SessionDuration: "PT1H",
        RelayState: "r",
      }).success
    ).toBe(true);
    expect(tool?.inputSchema.safeParse({ ...base, SessionDuration: "x".repeat(101) }).success).toBe(
      false
    );
  });

  test("ProvisionPermissionSet requires a target type and accepts an optional account", () => {
    const tool = findTool("ProvisionPermissionSet");
    const base = { InstanceArn: INSTANCE, PermissionSetArn: PERMISSION_SET };
    expect(tool?.inputSchema.safeParse(base).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...base, TargetType: "AWS_ACCOUNT" }).success).toBe(true);
    expect(
      tool?.inputSchema.safeParse({
        ...base,
        TargetType: "ALL_PROVISIONED_ACCOUNTS",
        TargetId: ACCOUNT,
      }).success
    ).toBe(true);
  });
});

describe("dispatch and error mapping", () => {
  test("a non-retryable 400 surfaces SsoAdminApiError with its body", async () => {
    const { fetch, calls } = stubFetch(() =>
      json({ __type: "ValidationException", message: "bad arn" }, 400)
    );
    const client = new SsoAdminClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.describePermissionSet({
        InstanceArn: INSTANCE,
        PermissionSetArn: PERMISSION_SET,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SsoAdminApiError);
    expect((caught as SsoAdminApiError).status).toBe(400);
    expect(calls).toHaveLength(1);
  });

  test("a persistent 500 exhausts the retry budget and keeps the last error", async () => {
    const { fetch, calls } = stubFetch(() => new Response("boom", { status: 500 }));
    const client = new SsoAdminClient({ fetch, maxRetries: 2 });

    await expect(client.listInstances()).rejects.toBeInstanceOf(SsoAdminApiError);
    expect(calls).toHaveLength(3);
  });

  test("the target header of a tool call matches its endpoint path", async () => {
    const { fetch, calls } = stubFetch(() => json({ PermissionSets: [] }));
    const client = new SsoAdminClient({ fetch });

    await callTool("ListPermissionSets", { InstanceArn: INSTANCE }, client);

    const target = calls[0]?.target;
    expect(target).toBe("SWBExternalService.ListPermissionSets");
    expect(findTool("ListPermissionSets")?.path).toBe(`/#X-Amz-Target=${target}`);
  });

  test("forwards filter and paging of a status listing", async () => {
    const { fetch, calls } = stubFetch(() => json({ PermissionSetsProvisioningStatus: [] }));
    const client = new SsoAdminClient({ fetch });

    await callTool(
      "ListPermissionSetProvisioningStatus",
      { InstanceArn: INSTANCE, MaxResults: 3, NextToken: "n1", Filter: { Status: "FAILED" } },
      client
    );

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("3");
    expect(url.searchParams.get("NextToken")).toBe("n1");
    const body = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(body.Filter).toEqual({ Status: "FAILED" });
    expect(body.InstanceArn).toBe(INSTANCE);
  });

  test("an unknown tool name is refused without a request", async () => {
    const { fetch, calls } = stubFetch(() => json({}));
    await expect(callTool("NoSuchOperation", {}, new SsoAdminClient({ fetch }))).rejects.toThrow(
      /Unknown MCP tool/
    );
    expect(calls).toHaveLength(0);
  });

  test("a client without configuration still builds the documented origin", () => {
    const client = new SsoAdminClient();
    expect(client.buildUrl("/")).toBe("https://sso.us-east-1.amazonaws.com/");
    expect(new SsoAdminClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://sso.eu-west-1.amazonaws.com/"
    );
    expect(new SsoAdminClient({ baseUrl: "https://example.test/" }).buildUrl("/")).toBe(
      "https://example.test/"
    );
  });
});
