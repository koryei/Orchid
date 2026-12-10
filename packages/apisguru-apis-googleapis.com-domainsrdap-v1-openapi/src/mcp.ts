/**
 * Semantic MCP server for the Domains RDAP API (v1).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import { DomainsRdapClient, type HttpBody, type RdapResponse, type SdkOptions } from "./client";

const globalQueryShape = {
  altJson: z.boolean().optional().describe("Return the response in the json data format."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project for quota and access."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string (max 40 chars) used for quota accounting."),
  uploadProtocol: z.string().optional().describe('Upload protocol, e.g. "raw" or "multipart".'),
  uploadType: z.string().optional().describe('Legacy upload protocol, e.g. "media" or "multipart".'),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
};

const globalInput = z.object(globalQueryShape).strict();

const autnumInput = globalInput.extend({ autnumId: z.string().min(1).describe("AS number to look up.") }).strict();
const domainInput = globalInput
  .extend({ domainName: z.string().min(1).describe('Full domain name to look up. Example: "example.com".') })
  .strict();
const entityInput = globalInput.extend({ entityId: z.string().min(1).describe("Entity handle to look up.") }).strict();
const ipInput = globalInput
  .extend({
    ipId: z.string().min(1).describe("IP address or first path segment."),
    ipId1: z.string().min(1).describe("Second path segment of the IP query."),
  })
  .strict();
const nameserverInput = globalInput
  .extend({ nameserverId: z.string().min(1).describe("Nameserver hostname to look up.") })
  .strict();
const listInput = globalInput;

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown, client?: DomainsRdapClient) => Promise<unknown>;
}

let sharedClient: DomainsRdapClient | null = null;

function resolveClient(client?: DomainsRdapClient): DomainsRdapClient {
  if (client) return client;
  if (!sharedClient) sharedClient = new DomainsRdapClient();
  return sharedClient;
}

export class DomainsRdapMcpServer {
  readonly client: DomainsRdapClient;

  constructor(options: SdkOptions = {}) {
    this.client = new DomainsRdapClient(options);
  }

  listTools(): readonly McpTool[] {
    return MCP_TOOLS;
  }

  findTool(name: string): McpTool | undefined {
    return MCP_TOOLS.find((entry) => entry.name === name);
  }

  async callTool(name: string, input: unknown): Promise<unknown> {
    const entry = this.findTool(name);
    if (!entry) throw new Error(`Unknown MCP tool: ${name}`);
    return entry.handler(input, this.client);
  }
}

export function createMcpServer(options: SdkOptions = {}): DomainsRdapMcpServer {
  return new DomainsRdapMcpServer(options);
}

export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "domainsrdap_autnum_get",
    description:
      "RDAP lookup for an autonomous system number. The API does not support this command and returns a formatted 501 error.",
    method: "GET",
    path: "/v1/autnum/{autnumId}",
    operationId: "domainsrdap.autnum.get",
    inputSchema: autnumInput,
    handler: async (input, client) => {
      const params = autnumInput.parse(input);
      return resolveClient(client).autnumGet(params) as Promise<RdapResponse>;
    },
  },
  {
    name: "domainsrdap_domain_get",
    description: "Look up RDAP information for a domain by name.",
    method: "GET",
    path: "/v1/domain/{domainName}",
    operationId: "domainsrdap.domain.get",
    inputSchema: domainInput,
    handler: async (input, client) => {
      const params = domainInput.parse(input);
      return resolveClient(client).domainGet(params) as Promise<HttpBody>;
    },
  },
  {
    name: "domainsrdap_domains_list",
    description: "Lists domains. The API does not support this command and returns a formatted 501 error.",
    method: "GET",
    path: "/v1/domains",
    operationId: "domainsrdap.getDomains",
    inputSchema: listInput,
    handler: async (input, client) => {
      const params = listInput.parse(input);
      return resolveClient(client).getDomains(params) as Promise<RdapResponse>;
    },
  },
  {
    name: "domainsrdap_entities_list",
    description: "Lists entities. The API does not support this command and returns a formatted 501 error.",
    method: "GET",
    path: "/v1/entities",
    operationId: "domainsrdap.getEntities",
    inputSchema: listInput,
    handler: async (input, client) => {
      const params = listInput.parse(input);
      return resolveClient(client).getEntities(params) as Promise<RdapResponse>;
    },
  },
  {
    name: "domainsrdap_entity_get",
    description: "RDAP lookup for an entity handle. Returns a formatted 501 error from the API.",
    method: "GET",
    path: "/v1/entity/{entityId}",
    operationId: "domainsrdap.entity.get",
    inputSchema: entityInput,
    handler: async (input, client) => {
      const params = entityInput.parse(input);
      return resolveClient(client).entityGet(params) as Promise<RdapResponse>;
    },
  },
  {
    name: "domainsrdap_help",
    description: "Get help information for the RDAP API, including links to documentation.",
    method: "GET",
    path: "/v1/help",
    operationId: "domainsrdap.getHelp",
    inputSchema: listInput,
    handler: async (input, client) => {
      const params = listInput.parse(input);
      return resolveClient(client).getHelp(params) as Promise<HttpBody>;
    },
  },
  {
    name: "domainsrdap_ip_list",
    description: "RDAP IP query root. The API does not support this command and returns a formatted 501 error.",
    method: "GET",
    path: "/v1/ip",
    operationId: "domainsrdap.getIp",
    inputSchema: listInput,
    handler: async (input, client) => {
      const params = listInput.parse(input);
      return resolveClient(client).getIp(params) as Promise<HttpBody>;
    },
  },
  {
    name: "domainsrdap_ip_get",
    description: "RDAP lookup for an IP address. Returns a formatted 501 error from the API.",
    method: "GET",
    path: "/v1/ip/{ipId}/{ipId1}",
    operationId: "domainsrdap.ip.get",
    inputSchema: ipInput,
    handler: async (input, client) => {
      const params = ipInput.parse(input);
      return resolveClient(client).ipGet(params) as Promise<RdapResponse>;
    },
  },
  {
    name: "domainsrdap_nameserver_get",
    description: "RDAP lookup for a nameserver. Returns a formatted 501 error from the API.",
    method: "GET",
    path: "/v1/nameserver/{nameserverId}",
    operationId: "domainsrdap.nameserver.get",
    inputSchema: nameserverInput,
    handler: async (input, client) => {
      const params = nameserverInput.parse(input);
      return resolveClient(client).nameserverGet(params) as Promise<RdapResponse>;
    },
  },
  {
    name: "domainsrdap_nameservers_list",
    description: "Lists nameservers. The API does not support this command and returns a formatted 501 error.",
    method: "GET",
    path: "/v1/nameservers",
    operationId: "domainsrdap.getNameservers",
    inputSchema: listInput,
    handler: async (input, client) => {
      const params = listInput.parse(input);
      return resolveClient(client).getNameservers(params) as Promise<RdapResponse>;
    },
  },
];
