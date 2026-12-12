/**
 * Domain types of the Azure Consumption Management API (2019-05-01).
 *
 * Each interface mirrors a schema of the OpenAPI document; payload properties
 * stay open records because the service adds fields between api-versions.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Shared ARM envelope fields. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Paged ARM collection envelope. */
export interface ListResult<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: Record<string, unknown>;
}

/** A balance resource. */
export interface Balance extends ArmResource {
  readonly properties?: Record<string, unknown>;
}

/** A budget resource. */
export interface Budget extends ArmResource {
  readonly eTag?: string;
  readonly properties?: Record<string, unknown>;
}

/** A usage detail resource. */
export interface UsageDetail extends ArmResource {
  readonly properties?: Record<string, unknown>;
}

/** Granularity of reservation summary data. */
export type Grain = "daily" | "monthly";

/** Cost/usage metric selector for usage details. */
export type MetricType = "actualcost" | "amortizedcost" | "usage";
