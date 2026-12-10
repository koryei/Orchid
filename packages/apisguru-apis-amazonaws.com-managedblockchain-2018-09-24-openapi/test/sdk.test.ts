import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ManagedBlockchainApiError,
  ManagedBlockchainClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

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

const BASE = "https://managedblockchain.us-east-1.amazonaws.com";
const NETWORK = "n-ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const MEMBER = "m-ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const NODE = "nd-ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ACCESSOR = "ac-ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const PROPOSAL = "p-ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ARN = "arn:aws:managedblockchain:us-east-1:111122223333:network/n-ABCDEFGHIJKLMNOPQRSTUVWXYZ";

describe("URL helpers", () => {
  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/networks/{networkId}", { networkId: NETWORK })).toBe(`/networks/${NETWORK}`);
    expect(fillPath("/tags/{resourceArn}", { resourceArn: ARN })).toBe(
      `/tags/${encodeURIComponent(ARN)}`
    );
    expect(() => fillPath("/networks/{networkId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control characters", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/networks", { maxResults: undefined })).toBe("/networks");
    expect(appendQuery("/networks", { maxResults: 5 })).toBe("/networks?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/networks")).toBe(`${BASE}/networks`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("ManagedBlockchainClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/networks")).toBe(`${BASE}/networks`);
    expect(new ManagedBlockchainClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://managedblockchain.eu-west-1.amazonaws.com/"
    );
  });

  test("createNetwork POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ NetworkId: NETWORK, MemberId: MEMBER }));
    const client = new ManagedBlockchainClient({
      fetch,
      headers: { "X-Amz-Security-Token": "s" },
    });

    const res = await client.createNetwork({
      ClientRequestToken: "token",
      Name: "example",
      Framework: "HYPERLEDGER_FABRIC",
      FrameworkVersion: "2.2",
      VotingPolicy: { ApprovalThresholdPolicy: { ThresholdPercentage: 50 } },
      MemberConfiguration: { Name: "member1" },
    });

    expect(res.NetworkId).toBe(NETWORK);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/networks`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("example");
    expect(sent.Framework).toBe("HYPERLEDGER_FABRIC");
  });

  test("getNetwork resolves the network path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Network: { Id: NETWORK } }));
    const client = new ManagedBlockchainClient({ fetch });

    const res = await client.getNetwork(NETWORK);

    expect((res.Network as JsonObject).Id).toBe(NETWORK);
    expect(callAt(calls, 0).url).toBe(`${BASE}/networks/${NETWORK}`);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).body).toBeUndefined();
  });

  test("listMembers sends filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Members: [], NextToken: "t2" }));
    const client = new ManagedBlockchainClient({ fetch });

    const res = await client.listMembers(NETWORK, {
      status: "AVAILABLE",
      isOwned: true,
      maxResults: 10,
      nextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/networks/${NETWORK}/members`);
    expect(url.searchParams.get("status")).toBe("AVAILABLE");
    expect(url.searchParams.get("isOwned")).toBe("true");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("t1");
  });

  test("createMember sends the nested member configuration", async () => {
    const { fetch, calls } = mockFetch(() => json({ MemberId: MEMBER }));
    const client = new ManagedBlockchainClient({ fetch });

    const res = await client.createMember(NETWORK, {
      ClientRequestToken: "token",
      InvitationId: "i-1",
      MemberConfiguration: { Name: "member1" },
    });

    expect(res.MemberId).toBe(MEMBER);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.InvitationId).toBe("i-1");
    expect(sent.MemberConfiguration).toEqual({ Name: "member1" });
    expect(callAt(calls, 0).url).toBe(`${BASE}/networks/${NETWORK}/members`);
  });

  test("updateNode PATCHes the body and keeps path params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ManagedBlockchainClient({ fetch });

    await client.updateNode(NETWORK, NODE, {
      MemberId: MEMBER,
      LogPublishingConfiguration: { Fabric: { PeerLogs: { Cloudwatch: { Enabled: true } } } },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/networks/${NETWORK}/nodes/${NODE}`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.MemberId).toBe(MEMBER);
  });

  test("deleteNode forwards the memberId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ManagedBlockchainClient({ fetch });

    await client.deleteNode(NETWORK, NODE, { memberId: MEMBER });

    const url = new URL(callAt(calls, 0).url);
    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(url.pathname).toBe(`/networks/${NETWORK}/nodes/${NODE}`);
    expect(url.searchParams.get("memberId")).toBe(MEMBER);
  });

  test("untagResource appends every tag key to the query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ManagedBlockchainClient({ fetch });

    await client.untagResource(ARN, { tagKeys: ["env", "team"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toContain(`/tags/${encodeURIComponent(ARN)}?tagKeys=env&tagKeys=team`);
  });

  test("getAccessor and deleteAccessor hit their own routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ Accessor: { Id: ACCESSOR } }));
    const client = new ManagedBlockchainClient({ fetch });

    await client.getAccessor(ACCESSOR);
    await client.deleteAccessor(ACCESSOR);

    expect(callAt(calls, 0).url).toBe(`${BASE}/accessors/${ACCESSOR}`);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 1).method).toBe("DELETE");
  });

  test("voteOnProposal POSTs to the votes route of a proposal", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ManagedBlockchainClient({ fetch });

    await client.voteOnProposal(NETWORK, PROPOSAL, { VoterMemberId: MEMBER, Vote: "YES" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/networks/${NETWORK}/proposals/${PROPOSAL}/votes`);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      VoterMemberId: MEMBER,
      Vote: "YES",
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Networks: [] });
    });
    const client = new ManagedBlockchainClient({ fetch, maxRetries: 2 });

    const res = await client.listNetworks();

    expect(res.Networks).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ManagedBlockchainApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new ManagedBlockchainClient({ fetch });

    let caught: unknown;
    try {
      await client.getNetwork(NETWORK);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ManagedBlockchainApiError);
    const apiError = caught as ManagedBlockchainApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ManagedBlockchainClient({ fetch, maxRetries: 1 });

    await expect(client.getMember(NETWORK, MEMBER)).rejects.toBeInstanceOf(
      ManagedBlockchainApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ManagedBlockchainClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listNetworks()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 27 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(27);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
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
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetNetwork")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetNetwork")?.inputSchema.safeParse({ networkId: NETWORK }).success).toBe(true);
    expect(
      findTool("VoteOnProposal")?.inputSchema.safeParse({
        networkId: NETWORK,
        proposalId: PROPOSAL,
        VoterMemberId: MEMBER,
        Vote: "MAYBE",
      }).success
    ).toBe(false);
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "nope" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Nodes: [], NextToken: "t2" }));
    const client = new ManagedBlockchainClient({ fetch });

    const res = await callTool("ListNodes", { networkId: NETWORK }, client);

    expect((res as JsonObject).NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/networks/${NETWORK}/nodes`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ManagedBlockchainClient({ fetch });

    await expect(callTool("GetNetwork", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
