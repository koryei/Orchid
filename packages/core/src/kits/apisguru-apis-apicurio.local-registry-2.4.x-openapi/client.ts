import { RegistryVersions } from "./operations-versions";
import type {
  ArtifactSearchResults,
  ClientOptions,
  Limits,
  RequestOptions,
  SearchArtifactsByContentParams,
  SearchArtifactsParams,
  SystemInfo,
  UserInfo,
} from "./types";

/**
 * Typed client for the Apicurio Registry API v2.
 *
 * @example
 * const client = new OrchidClient();
 * const info = await client.getSystemInfo();
 */
export class OrchidClient extends RegistryVersions {
  constructor(options: ClientOptions = {}) {
    super(options);
  }

  /** `GET /search/artifacts` */
  searchArtifacts(
    params: SearchArtifactsParams = {},
    o?: RequestOptions
  ): Promise<ArtifactSearchResults> {
    return this.op("searchArtifacts", o, undefined, params);
  }

  /** `POST /search/artifacts` */
  searchArtifactsByContent(
    body: unknown,
    params: SearchArtifactsByContentParams = {},
    o?: RequestOptions
  ): Promise<ArtifactSearchResults> {
    return this.op("searchArtifactsByContent", o, undefined, params, undefined, body);
  }

  /** `GET /system/info` */
  getSystemInfo(o?: RequestOptions): Promise<SystemInfo> {
    return this.op("getSystemInfo", o);
  }

  /** `GET /system/limits` */
  getResourceLimits(o?: RequestOptions): Promise<Limits> {
    return this.op("getResourceLimits", o);
  }

  /** `GET /users/me` */
  getCurrentUserInfo(o?: RequestOptions): Promise<UserInfo> {
    return this.op("getCurrentUserInfo", o);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
