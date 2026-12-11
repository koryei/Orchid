/**
 * Semantic MCP server for the AWS EC2 Instance Connect API (2018-04-02).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client. Tools are built by looping over `SDK_ENDPOINTS`, so the tool list can
 * never drift from the SDK surface; only the per-operation schema shape and
 * description are written out by hand.
 *
 * Schemas are bounded (string lengths, array sizes, record keys) and inputs
 * with prototype-mutating keys are rejected before schema parsing, so hostile
 * payloads cannot cause unbounded validation work. Validation failures never
 * echo the submitted value.
 */
import { z } from "zod";
import { structuralProblem } from "./guard";
import {
  Ec2InstanceConnectClient,
  SDK_ENDPOINTS,
  type AvailabilityZone,
  type EndpointSpec,
  type InstanceId,
  type InstanceOSUser,
  type JsonObject,
  type SSHPublicKey,
  type SerialPort,
} from "./client";

/** Maximum nesting depth accepted for an MCP tool input. */
const MAX_INPUT_DEPTH = 12;
/** Maximum number of values accepted for an MCP tool input. */
const MAX_INPUT_NODES = 5000;

const instanceIdSchema = z
  .string()
  .min(10)
  .max(32)
  .regex(/^i-[a-f0-9]+$/)
  .describe("ID of the EC2 instance, e.g. i-1234567890abcdef0.");

const instanceOSUserSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z_][A-Za-z0-9@._-]{0,30}[A-Za-z0-9$_-]?$/)
  .describe("OS user on the instance, e.g. ec2-user or ubuntu.");

const sshPublicKeySchema = z
  .string()
  .min(80)
  .max(4096)
  .describe("OpenSSH public key material; the matching private key authenticates.");

const availabilityZoneSchema = z
  .string()
  .min(6)
  .max(32)
  .regex(/^(\w+-){2,3}\d+\w+$/)
  .describe("Availability zone the instance was launched in, e.g. us-east-1a.");

const serialPortSchema = z
  .number()
  .int()
  .min(0)
  .max(0)
  .describe("Serial port of the instance; only port 0 is supported.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Ec2InstanceConnectClient) => Promise<unknown>;
}

/** Per-operation description and input shape, keyed by operation id. */
interface ToolSpec {
  readonly description: string;
  readonly shape: z.ZodRawShape;
}

const TOOL_SPECS: Record<string, ToolSpec> = {
  SendSSHPublicKey: {
    description:
      "Pushes an SSH public key to the specified EC2 instance for use by the specified OS user; the key remains for 60 seconds.",
    shape: {
      InstanceId: instanceIdSchema,
      InstanceOSUser: instanceOSUserSchema,
      SSHPublicKey: sshPublicKeySchema,
      AvailabilityZone: availabilityZoneSchema.optional(),
    },
  },
  SendSerialConsoleSSHPublicKey: {
    description:
      "Pushes an SSH public key to the specified EC2 instance for a serial console session; the key remains for 60 seconds.",
    shape: {
      InstanceId: instanceIdSchema,
      SSHPublicKey: sshPublicKeySchema,
      SerialPort: serialPortSchema.optional(),
    },
  },
};

let sharedClient: Ec2InstanceConnectClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Ec2InstanceConnectClient {
  if (sharedClient === null) {
    sharedClient = new Ec2InstanceConnectClient();
  }
  return sharedClient;
}

/** Looks up the hand-written schema and description of one endpoint. */
function specFor(endpoint: EndpointSpec): ToolSpec {
  const spec = TOOL_SPECS[endpoint.operationId];
  if (spec === undefined) {
    throw new Error(`No MCP tool spec for operation: ${endpoint.operationId}`);
  }
  return spec;
}

function buildTool(endpoint: EndpointSpec): McpTool {
  const spec = specFor(endpoint);
  const schema = z.object(spec.shape);
  return {
    name: endpoint.operationId,
    description: spec.description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: Ec2InstanceConnectClient): Promise<unknown> => {
      const problem = structuralProblem(input, MAX_INPUT_DEPTH, MAX_INPUT_NODES);
      if (problem !== null) {
        return Promise.reject(new Error(problem));
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return Promise.reject(new Error(`Invalid input for MCP tool: ${endpoint.operationId}`));
      }
      return (client ?? getSharedClient()).call({
        op: endpoint.operationId,
        ...(parsed.data as Record<string, unknown>),
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: Ec2InstanceConnectClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Instance identifier type, re-exported for tool consumers. */
export type Ec2InstanceId = InstanceId;
/** Instance OS user type, re-exported for tool consumers. */
export type Ec2InstanceOSUser = InstanceOSUser;
/** SSH public key type, re-exported for tool consumers. */
export type Ec2SshPublicKey = SSHPublicKey;
/** Availability zone type, re-exported for tool consumers. */
export type Ec2AvailabilityZone = AvailabilityZone;
/** Serial port type, re-exported for tool consumers. */
export type Ec2SerialPort = SerialPort;
