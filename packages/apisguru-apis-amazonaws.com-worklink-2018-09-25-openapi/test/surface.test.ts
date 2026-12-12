import { describe, expect, test } from "bun:test";
import { WorklinkClient, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

const BASE = "https://worklink.us-east-1.amazonaws.com";
const FLEET_ARN = "arn:aws:worklink:us-east-1:123456789012:fleet/abcdef0123456789";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(body: unknown = {}): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SAMPLES: Record<string, unknown> = {
  FleetArn: FLEET_ARN,
  ResourceArn: FLEET_ARN,
  DomainName: "internal.example.com",
  DisplayName: "Acme",
  AcmCertificateArn: FLEET_ARN,
  AuthorizationProviderId: "provider-1",
  AuthorizationProviderType: "SAML",
  Certificate: "-----BEGIN CERTIFICATE-----",
  DeviceCaCertificate: "-----BEGIN CERTIFICATE-----",
  DeviceId: "device-1",
  WebsiteCaId: "ca-1",
  NextToken: "tok-1",
  MaxResults: 5,
  Tags: { team: "platform" },
  tagKeys: ["team"],
  FleetName: "acme-fleet",
  IdentityProviderType: "SAML",
  IdentityProviderSamlMetadata: "<EntityDescriptor/>",
  AuditStreamArn: "arn:aws:kinesis:us-east-1:123456789012:stream/AmazonWorkLink-audit",
  VpcId: "vpc-12345678",
  SubnetIds: ["subnet-12345678"],
  SecurityGroupIds: ["sg-12345678"],
  Username: "alice",
  OptimizeForEndUserLocation: true,
};

describe("MCP resource handlers", () => {
  test("every tool handler dispatches one request to its own endpoint", async () => {
    for (const tool of MCP_TOOLS) {
      const { fetch, calls } = mockFetch({});
      const client = new WorklinkClient({ fetch });
      await callTool(tool.name, SAMPLES, client);
      expect(calls).toHaveLength(1);
      const call = calls[0];
      expect(call?.method).toBe(tool.method);
      expect(new URL(call?.url ?? BASE).origin).toBe(BASE);
      expect(new URL(call?.url ?? BASE).pathname.startsWith("/")).toBe(true);
    }
  });

  test("TagResource forwards the resource ARN and the tag map", async () => {
    const { fetch, calls } = mockFetch({});
    const client = new WorklinkClient({ fetch });

    await callTool("TagResource", { ResourceArn: FLEET_ARN, Tags: { team: "platform" } }, client);

    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${BASE}/tags/${encodeURIComponent(FLEET_ARN)}`);
    expect((JSON.parse(call?.body ?? "{}") as JsonObject).Tags).toEqual({ team: "platform" });
  });

  test("UntagResource repeats the tag keys in the query before the fragment", async () => {
    const { fetch, calls } = mockFetch({});
    const client = new WorklinkClient({ fetch });

    await callTool("UntagResource", { ResourceArn: FLEET_ARN, tagKeys: ["team", "env"] }, client);

    const call = calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.url).toBe(
      `${BASE}/tags/${encodeURIComponent(FLEET_ARN)}?tagKeys=team&tagKeys=env#tagKeys`
    );
  });

  test("a paged operation echoes NextToken and MaxResults into the query", async () => {
    const { fetch, calls } = mockFetch({ NextToken: "tok-2" });
    const client = new WorklinkClient({ fetch });

    await callTool(
      "ListWebsiteCertificateAuthorities",
      { FleetArn: FLEET_ARN, MaxResults: 3, NextToken: "tok-1" },
      client
    );

    const call = calls[0];
    expect(call?.url).toBe(`${BASE}/listWebsiteCertificateAuthorities?NextToken=tok-1&MaxResults=3`);
    expect((JSON.parse(call?.body ?? "{}") as JsonObject).MaxResults).toBe(3);
  });

  test("a non-retryable service error surfaces as a redacted API error", async () => {
    const impl = (async (): Promise<Response> =>
      new Response('{"__type":"AccessDeniedException","message":"Bearer abcdefghijklmnop"}', {
        status: 403,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof globalThis.fetch;
    const client = new WorklinkClient({ fetch: impl, maxRetries: 0 });
    await expect(callTool("ListFleets", {}, client)).rejects.toThrow(/rejected input/);
  });
});

describe("MCP schemas", () => {
  test("only the field-less tools accept an empty input", () => {
    const empty = MCP_TOOLS.filter((tool) => tool.inputSchema.safeParse({}).success);
    expect(empty.map((tool) => tool.name).sort()).toEqual(["ListFleets"]);
  });

  test("optional fields are rejected when their type is wrong", () => {
    const listDomains = findTool("ListDomains");
    expect(listDomains?.inputSchema.safeParse({ FleetArn: FLEET_ARN, MaxResults: "ten" }).success).toBe(
      false
    );
    expect(
      listDomains?.inputSchema.safeParse({ FleetArn: FLEET_ARN, MaxResults: 10, NextToken: "t" })
        .success
    ).toBe(true);
    expect(
      findTool("CreateFleet")?.inputSchema.safeParse({ FleetName: "acme-fleet", Tags: { a: "b" } })
        .success
    ).toBe(true);
    expect(
      findTool("CreateFleet")?.inputSchema.safeParse({ FleetName: "acme-fleet", Tags: { a: 1 } })
        .success
    ).toBe(false);
  });

  test("oversized required strings are rejected before any request", async () => {
    const { fetch, calls } = mockFetch({});
    const client = new WorklinkClient({ fetch });
    await expect(callTool("DeleteFleet", { FleetArn: "a".repeat(4096) }, client)).rejects.toThrow(
      /rejected input/
    );
    expect(calls).toHaveLength(0);
  });
});
