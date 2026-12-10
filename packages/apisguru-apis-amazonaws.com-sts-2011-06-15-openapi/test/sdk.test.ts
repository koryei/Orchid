/**
 * SDK and MCP server tests for the STS package, driven by a stateful mock
 * HTTP transport so no network access is required.
 */
import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, STS_ACTIONS, StsClient, StsError, createClient } from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { mockFetch } from "./mock";

const ASSUME_ROLE_XML = `<AssumeRoleResponse xmlns="https://sts.amazonaws.com/doc/2011-06-15/">
  <AssumeRoleResult>
    <AssumedRoleUser>
      <AssumedRoleId>ARO123EXAMPLE123:Bob</AssumedRoleId>
      <Arn>arn:aws:sts::123456789012:assumed-role/demo/Bob</Arn>
    </AssumedRoleUser>
    <Credentials>
      <AccessKeyId>ASIAIOSFODNN7EXAMPLE</AccessKeyId>
      <SecretAccessKey>wJalrXUtnFEMI/K7MDENG/bPxRfiCYzEXAMPLEKEY</SecretAccessKey>
      <SessionToken>AQoDYXdzEPT//example</SessionToken>
      <Expiration>2011-07-15T23:28:33.359Z</Expiration>
    </Credentials>
    <PackedPolicySize>8</PackedPolicySize>
    <SourceIdentity>alice</SourceIdentity>
  </AssumeRoleResult>
  <ResponseMetadata><RequestId>c6104cbe-af31-11e0-8154-cbc7ccf896c7</RequestId></ResponseMetadata>
</AssumeRoleResponse>`;

const CALLER_IDENTITY_XML = `<GetCallerIdentityResponse xmlns="https://sts.amazonaws.com/doc/2011-06-15/">
  <GetCallerIdentityResult>
    <Arn>arn:aws:sts::123456789012:federated-user/my-federated-user-name</Arn>
    <UserId>123456789012:my-federated-user-name</UserId>
    <Account>123456789012</Account>
  </GetCallerIdentityResult>
  <ResponseMetadata><RequestId>01234567-89ab-cdef-0123-456789abcdef</RequestId></ResponseMetadata>
</GetCallerIdentityResponse>`;

const ERROR_XML = `<ErrorResponse xmlns="https://sts.amazonaws.com/doc/2011-06-15/">
  <Error><Type>Sender</Type><Code>RegionDisabledException</Code>
  <Message>STS is not activated in this region</Message></Error>
  <RequestId>01234567-89ab-cdef-0123-456789abcdef</RequestId>
</ErrorResponse>`;

describe("SDK_ENDPOINTS", () => {
  test("covers every operation with both GET and POST", () => {
    expect(STS_ACTIONS).toHaveLength(8);
    expect(SDK_ENDPOINTS).toHaveLength(16);
    for (const action of STS_ACTIONS) {
      const path = `/#Action=${action}`;
      expect(SDK_ENDPOINTS.some((e) => e.method === "GET" && e.path === path)).toBe(true);
      expect(SDK_ENDPOINTS.some((e) => e.method === "POST" && e.path === path)).toBe(true);
    }
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(16);
  });
});

describe("StsClient", () => {
  test("assumeRole GET serialises query parameters and parses the XML response", async () => {
    const mock = mockFetch([{ body: ASSUME_ROLE_XML }]);
    const client = createClient({
      fetch: mock.fetchImpl,
      authParams: { "X-Amz-Algorithm": "AWS4-HMAC-SHA256" },
    });
    const result = await client.assumeRole({
      RoleArn: "arn:aws:iam::123456789012:role/demo",
      RoleSessionName: "Bob",
      DurationSeconds: 3600,
      Tags: [{ Key: "Department", Value: "Marketing" }],
      PolicyArns: [{ arn: "arn:aws:iam::123456789012:policy/session" }],
    });

    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://sts.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("Action")).toBe("AssumeRole");
    expect(url.searchParams.get("Version")).toBe("2011-06-15");
    expect(url.searchParams.get("RoleArn")).toBe("arn:aws:iam::123456789012:role/demo");
    expect(url.searchParams.get("RoleSessionName")).toBe("Bob");
    expect(url.searchParams.get("DurationSeconds")).toBe("3600");
    expect(url.searchParams.get("Tags.member.Key")).toBe("Department");
    expect(url.searchParams.get("Tags.member.Value")).toBe("Marketing");
    expect(url.searchParams.get("PolicyArns.member.arn")).toBe(
      "arn:aws:iam::123456789012:policy/session"
    );
    expect(url.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");

    expect(result.Credentials?.AccessKeyId).toBe("ASIAIOSFODNN7EXAMPLE");
    expect(result.Credentials?.Expiration).toBe("2011-07-15T23:28:33.359Z");
    expect(result.AssumedRoleUser?.AssumedRoleId).toBe("ARO123EXAMPLE123:Bob");
    expect(result.PackedPolicySize).toBe(8);
    expect(result.SourceIdentity).toBe("alice");
    expect(result.RequestId).toBe("c6104cbe-af31-11e0-8154-cbc7ccf896c7");
  });

  test("assumeRolePost sends a namespaced XML body and no query payload", async () => {
    const mock = mockFetch([{ body: ASSUME_ROLE_XML }]);
    const client = new StsClient({ fetch: mock.fetchImpl });
    await client.assumeRolePost({
      RoleArn: "arn:aws:iam::123456789012:role/demo",
      RoleSessionName: "Bob",
      Policy: '{"Version":"2012-10-17"}',
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("text/xml; charset=utf-8");
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("Action")).toBe("AssumeRole");
    expect(url.searchParams.get("Version")).toBe("2011-06-15");
    expect(url.searchParams.has("RoleArn")).toBe(false);
    const body = call?.body ?? "";
    expect(
      body.startsWith('<AssumeRoleRequest xmlns="https://sts.amazonaws.com/doc/2011-06-15/">')
    ).toBe(true);
    expect(body).toContain("<RoleArn>arn:aws:iam::123456789012:role/demo</RoleArn>");
    expect(body).toContain("<RoleSessionName>Bob</RoleSessionName>");
    expect(body).toContain("<Policy>{&quot;Version&quot;:&quot;2012-10-17&quot;}</Policy>");
  });

  test("getCallerIdentity parses account, ARN and user id", async () => {
    const mock = mockFetch([{ body: CALLER_IDENTITY_XML }]);
    const client = createClient({ fetch: mock.fetchImpl });
    const result = await client.getCallerIdentity();
    expect(result.Account).toBe("123456789012");
    expect(result.Arn).toBe("arn:aws:sts::123456789012:federated-user/my-federated-user-name");
    expect(result.UserId).toBe("123456789012:my-federated-user-name");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("non-2xx responses raise StsError with the documented code", async () => {
    const mock = mockFetch([{ status: 403, body: ERROR_XML }]);
    const client = createClient({ fetch: mock.fetchImpl, maxRetries: 0 });
    const failure = client.getSessionToken({ DurationSeconds: 900 });
    await expect(failure).rejects.toBeInstanceOf(StsError);
    await expect(failure).rejects.toMatchObject({
      status: 403,
      code: "RegionDisabledException",
    });
  });

  test("retryable responses are retried and the following success is returned", async () => {
    const mock = mockFetch([
      { status: 503, headers: { "Retry-After": "0" } },
      { body: CALLER_IDENTITY_XML },
    ]);
    const client = createClient({ fetch: mock.fetchImpl, maxRetries: 1 });
    const result = await client.getCallerIdentity();
    expect(result.Account).toBe("123456789012");
    expect(mock.calls).toHaveLength(2);
  });

  test("header values containing CRLF are rejected before the request is sent", async () => {
    const mock = mockFetch([{ body: CALLER_IDENTITY_XML }]);
    const client = createClient({ fetch: mock.fetchImpl });
    await expect(
      client.getCallerIdentity({}, { headers: { "X-Test": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls).toHaveLength(0);
  });

  test("buildUrl refuses to escape the configured origin", () => {
    const client = createClient({ baseUrl: "https://sts.amazonaws.com" });
    expect(client.buildUrl("/#Action=GetCallerIdentity")).toBe(
      "https://sts.amazonaws.com/#Action=GetCallerIdentity"
    );
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(
      "Refusing to send a request to a foreign origin"
    );
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI operation with a Zod schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools()).toHaveLength(16);
  });

  test("rejects input that violates the strict input schema", () => {
    const tool = findTool("AssumeRoleGet");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ RoleArn: "too-short", RoleSessionName: "x" });
    expect(parsed?.success).toBe(false);
    expect(findTool("DoesNotExist")).toBeUndefined();
  });

  test("handler executes the SDK call for the matching endpoint", async () => {
    const mock = mockFetch([{ body: CALLER_IDENTITY_XML }]);
    const client = createClient({ fetch: mock.fetchImpl });
    const output = await callTool("GetCallerIdentityGet", {}, client);
    expect((output as { Account?: string }).Account).toBe("123456789012");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("Action")).toBe("GetCallerIdentity");
  });

  test("POST tool sends an XML body through the SDK", async () => {
    const mock = mockFetch([{ body: ASSUME_ROLE_XML }]);
    const client = createClient({ fetch: mock.fetchImpl });
    const output = await callTool(
      "AssumeRolePost",
      { RoleArn: "arn:aws:iam::123456789012:role/demo", RoleSessionName: "Bob" },
      client
    );
    expect((output as { PackedPolicySize?: number }).PackedPolicySize).toBe(8);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toContain("<AssumeRoleRequest");
  });

  test("unknown tool names fail loudly", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow("Unknown MCP tool: Nope");
  });
});
