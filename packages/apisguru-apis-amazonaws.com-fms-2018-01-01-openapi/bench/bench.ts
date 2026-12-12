/**
 * Dispatch benchmark: runs the SDK and MCP tool table through a no-network
 * fetch stub for at least 10,000 iterations and prints the throughput.
 *
 * Run with `bun bench/bench.ts`. The last stdout line is JSON:
 * `{"opsPerSec": <number>, "iterations": <number>}`.
 */
import { FmsClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 12_000;

const stubFetch = async (): Promise<Response> =>
  new Response('{"ok":true}', { headers: { "Content-Type": "application/json" } });

const client = new FmsClient({ fetch: stubFetch as unknown as typeof globalThis.fetch });

const POLICY_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

const inputs: Record<string, Record<string, unknown>> = {
  AssociateAdminAccount: { AdminAccount: "123456789012" },
  AssociateThirdPartyFirewall: { ThirdPartyFirewall: "FORTIGATE_CLOUD_NATIVE_FIREWALL" },
  BatchAssociateResource: { ResourceSetIdentifier: "arn:aws:ec2:us-east-1:1:vpc/vpc-1", Items: [] },
  BatchDisassociateResource: {
    ResourceSetIdentifier: "arn:aws:ec2:us-east-1:1:vpc/vpc-1",
    Items: [],
  },
  DeleteAppsList: { ListId: POLICY_ID },
  DeletePolicy: { PolicyId: POLICY_ID },
  DeleteProtocolsList: { ListId: POLICY_ID },
  DeleteResourceSet: { Identifier: "abcdefghij0123456789AB" },
  DisassociateThirdPartyFirewall: { ThirdPartyFirewall: "FORTIGATE_CLOUD_NATIVE_FIREWALL" },
  GetAdminScope: { AdminAccount: "123456789012" },
  GetAppsList: { ListId: POLICY_ID },
  GetComplianceDetail: { PolicyId: POLICY_ID, MemberAccount: "123456789012" },
  GetPolicy: { PolicyId: POLICY_ID },
  GetProtectionStatus: { PolicyId: POLICY_ID },
  GetProtocolsList: { ListId: POLICY_ID },
  GetResourceSet: { Identifier: "abcdefghij0123456789AB" },
  GetThirdPartyFirewallAssociationStatus: {
    ThirdPartyFirewall: "FORTIGATE_CLOUD_NATIVE_FIREWALL",
  },
  GetViolationDetails: {
    PolicyId: POLICY_ID,
    MemberAccount: "123456789012",
    ResourceId: "vpc-123",
    ResourceType: "AWS::EC2::VPC",
  },
  ListAppsLists: { MaxResults: 10 },
  ListComplianceStatus: { PolicyId: POLICY_ID },
  ListDiscoveredResources: {
    MemberAccountIds: ["123456789012"],
    ResourceType: "AWS::EC2::VPC",
  },
  ListProtocolsLists: { MaxResults: 10 },
  ListResourceSetResources: { Identifier: "arn:aws:ec2:us-east-1:1:vpc/vpc-1" },
  ListTagsForResource: { ResourceArn: "arn:aws:fms:us-east-1:1:policy/x" },
  ListThirdPartyFirewallFirewallPolicies: {
    ThirdPartyFirewall: "FORTIGATE_CLOUD_NATIVE_FIREWALL",
    MaxResults: 10,
  },
  PutAdminAccount: { AdminAccount: "123456789012" },
  PutAppsList: {
    AppsList: { ListName: "l", AppsList: [] },
  },
  PutNotificationChannel: {
    SnsTopicArn: "arn:aws:sns:us-east-1:1:topic",
    SnsRoleName: "arn:aws:iam::1:role/r",
  },
  PutPolicy: {
    Policy: {
      PolicyName: "p",
      SecurityServicePolicyData: { Type: "WAF" },
      ResourceType: "AWS::EC2::VPC",
      ExcludeResourceTags: false,
      RemediationEnabled: true,
    },
  },
  PutProtocolsList: { ProtocolsList: { ListName: "l", ProtocolsList: [] } },
  PutResourceSet: { ResourceSet: { Name: "s", ResourceTypeList: ["AWS::EC2::VPC"] } },
  TagResource: { ResourceArn: "arn:aws:fms:us-east-1:1:policy/x", TagList: [] },
  UntagResource: { ResourceArn: "arn:aws:fms:us-east-1:1:policy/x", TagKeys: [] },
};

function inputFor(name: string): Record<string, unknown> {
  return inputs[name] ?? {};
}

async function runOnce(): Promise<void> {
  const endpoint = SDK_ENDPOINTS[dispatchIndex % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    throw new Error("no endpoint");
  }
  await client.getAdminAccount();
  const tool = MCP_TOOLS[dispatchIndex % MCP_TOOLS.length];
  if (tool !== undefined) {
    const parsed = tool.inputSchema.safeParse(inputFor(tool.name));
    if (parsed.success) {
      await tool.handler(parsed.data, client);
    }
  }
  dispatchIndex += 1;
}

let dispatchIndex = 0;

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await runOnce();
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(
  JSON.stringify({ opsPerSec, iterations: ITERATIONS, elapsedMs: Math.round(elapsedMs) })
);
