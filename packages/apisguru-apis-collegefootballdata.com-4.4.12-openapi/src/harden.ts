/**
 * Hostile-input hardening layer of the College Football Data package, bound
 * to this package's SDK client and MCP tool catalogue.
 */
import { OrchidClient, type ClientOptions, type QueryParams, type RequestOptions } from "./client";
import { createMcpTools, MCP_SERVER } from "./mcp";
import { hardenServer, hardenTool, redactError, sanitizeQuery } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/harden";
import { isSafeBaseUrl, isSafePath, redactText } from "./sanitize";
import type { ToolServer, ToolSpec } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/mcp";

export {
  MAX_QUERY_KEY_LENGTH,
  guardInput,
  hardenSchema,
  hardenTool,
  redactError,
  sanitizeQuery,
} from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/harden";

/**
 * SDK client that refuses hostile paths, queries and origins and redacts
 * credentials from every surfaced error.
 */
export class HardenedClient extends OrchidClient {
  constructor(options: ClientOptions = {}) {
    if (options.baseUrl !== undefined && !isSafeBaseUrl(options.baseUrl)) {
      throw new Error("Unsafe baseUrl rejected: origin override");
    }
    super(options);
  }

  override buildUrl(path: string, query?: QueryParams): URL {
    if (!isSafePath(path)) {
      throw new Error(`Unsafe request path rejected: ${redactText(path)}`);
    }
    return super.buildUrl(path, sanitizeQuery(query));
  }

  override async call<T>(
    method: string,
    path: string,
    query?: QueryParams,
    options: RequestOptions = {}
  ): Promise<T> {
    try {
      return await super.call<T>(method, path, query, options);
    } catch (error) {
      throw redactError(error);
    }
  }
}

/** Convenience factory mirroring `new HardenedClient(options)`. */
export function createHardenedClient(options: ClientOptions = {}): HardenedClient {
  return new HardenedClient(options);
}

/** Hardened MCP tool catalogue (same operations, guarded inputs). */
export const HARDENED_MCP_TOOLS: readonly ToolSpec[] = createMcpTools(new OrchidClient()).map(hardenTool);

/** Build a hardened semantic MCP server over an SDK client. */
export function createHardenedMcpServer(client: OrchidClient): ToolServer {
  return hardenServer({ ...MCP_SERVER, tools: createMcpTools(client) });
}
