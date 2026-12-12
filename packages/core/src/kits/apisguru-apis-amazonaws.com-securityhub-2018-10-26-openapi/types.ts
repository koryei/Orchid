/**
 * Request, query and configuration types of the AWS Security Hub SDK.
 *
 * The transport-level shapes live with the transport; the request payload
 * shapes live here so the client, the MCP server and consumers share them
 * without duplicating declarations.
 */
export type {
  CallOptions,
  JsonObject,
  QueryParams,
  QueryValue,
  RequestOptions,
  SecurityHubClientConfig,
} from "./transport";

/** Generic pagination query string. */
export type PaginationQuery = {
  NextToken?: string;
  MaxResults?: number;
};

/** Generic pagination request body. */
export interface PaginationBody {
  NextToken?: string;
  MaxResults?: number;
}

/** Request body carrying a list of account IDs. */
export interface AccountIdsRequest {
  AccountIds: string[];
}

/** Request body carrying a single administrator account ID. */
export interface AdminAccountIdRequest {
  AdminAccountId: string;
}

/** Request body carrying a single product ARN. */
export interface ProductArnRequest {
  ProductArn: string;
}

/** Identifies one finding by its ID and product ARN. */
export interface AwsSecurityFindingIdentifier {
  Id: string;
  ProductArn: string;
}

/** Filter attributes applied to Security Hub findings. */
export interface FindingFilters {
  [attribute: string]: unknown;
}

/** Sorting directive for finding queries. */
export interface SortCriterion {
  Field?: string;
  SortOrder?: "asc" | "desc";
}

/** Body of the findings query operation. */
export interface GetFindingsRequest extends PaginationBody {
  Filters?: FindingFilters;
  SortCriteria?: SortCriterion[];
}

/** Note attached to a finding. */
export interface NoteUpdate {
  Text?: string;
  UpdatedBy?: string;
}

/** Body of the deprecated findings update operation. */
export interface UpdateFindingsRequest {
  Filters: FindingFilters;
  Note?: NoteUpdate;
  RecordState?: "ACTIVE" | "ARCHIVED";
}

/** Query of the member listing operation. */
export type ListMembersQuery = PaginationQuery & {
  OnlyAssociated?: boolean;
};

/** Query of the product listing operation. */
export type DescribeProductsQuery = PaginationQuery & {
  ProductArn?: string;
};

/** Query of the standards-control association listing operation. */
export type ListStandardsControlAssociationsQuery = PaginationQuery & {
  SecurityControlId: string;
};

/** Tag map accepted by the tag operation. */
export interface TagRequest {
  Tags: Record<string, string>;
}
