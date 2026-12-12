/**
 * Operation surface of the AWS Route 53 Recovery Readiness SDK.
 *
 * Every method is a thin wrapper over the generic transport: it validates the
 * operation-specific parameters, then delegates path, query and body handling
 * to one shared request function.
 */
import type { Cell, ReadinessCheck, RecoveryGroup, ResourceSet } from "./client-core";
import type {
  CellNameParams,
  ClientOptions,
  CreateCellParams,
  CreateCrossAccountAuthorizationParams,
  CreateReadinessCheckParams,
  CreateRecoveryGroupParams,
  CreateResourceSetParams,
  DeleteCrossAccountAuthorizationParams,
  DeleteCrossAccountAuthorizationResponse,
  GetArchitectureRecommendationsParams,
  GetArchitectureRecommendationsResponse,
  GetCellReadinessSummaryResponse,
  GetReadinessCheckResourceStatusParams,
  GetReadinessCheckResourceStatusResponse,
  GetReadinessCheckStatusResponse,
  GetRecoveryGroupReadinessSummaryResponse,
  ListCellsResponse,
  ListCrossAccountAuthorizationsResponse,
  ListReadinessChecksResponse,
  ListRecoveryGroupsResponse,
  ListResourceSetsResponse,
  ListRulesParams,
  ListRulesResponse,
  ListTagsForResourcesParams,
  ListTagsForResourcesResponse,
  PagedParams,
  ReadinessCheckNameParams,
  RecoveryGroupNameParams,
  ResourceSetNameParams,
  TagResourceParams,
  UntagResourceParams,
  UpdateCellParams,
  UpdateReadinessCheckParams,
  UpdateRecoveryGroupParams,
  UpdateResourceSetParams,
} from "./types";
import { RecoveryReadinessTransport } from "./transport";
import { checkPage, opts, required, setType, tagQuery } from "./security";

const CELLS = "/cells";
const CHECKS = "/readinesschecks";
const GROUPS = "/recoverygroups";
const SETS = "/resourcesets";
const TAGS = "/tags/{resource-arn}";

/**
 * Typed client for AWS Route 53 Recovery Readiness.
 *
 * @example
 * const client = new RecoveryReadinessClient({ region: "eu-west-1" });
 * const cells = await client.listCells();
 */
export class RecoveryReadinessClient extends RecoveryReadinessTransport {
  constructor(options: ClientOptions = {}) {
    super(options);
  }

  /** `POST /cells` - creates a cell in an account. */
  async createCell(p: CreateCellParams): Promise<Cell> {
    required("cellName", p.cellName);
    return this.send<Cell>("POST", CELLS, {
      ...opts(p),
      body: { cellName: p.cellName, cells: p.cells, tags: p.tags },
    });
  }

  /** `GET /cells` - lists the cells for an account. */
  async listCells(p: PagedParams = {}): Promise<ListCellsResponse> {
    return this.send<ListCellsResponse>("GET", CELLS, opts(p));
  }

  /** `POST /crossaccountauthorizations` - creates a cross-account readiness authorization. */
  async createCrossAccountAuthorization(
    p: CreateCrossAccountAuthorizationParams
  ): Promise<{ readonly CrossAccountAuthorization?: string }> {
    required("crossAccountAuthorization", p.crossAccountAuthorization);
    return this.send<{ readonly CrossAccountAuthorization?: string }>(
      "POST",
      "/crossaccountauthorizations",
      { ...opts(p), body: { crossAccountAuthorization: p.crossAccountAuthorization } }
    );
  }

  /** `GET /crossaccountauthorizations` - lists the cross-account readiness authorizations. */
  async listCrossAccountAuthorizations(
    p: PagedParams = {}
  ): Promise<ListCrossAccountAuthorizationsResponse> {
    return this.send<ListCrossAccountAuthorizationsResponse>(
      "GET",
      "/crossaccountauthorizations",
      opts(p)
    );
  }

  /** `POST /readinesschecks` - creates a readiness check in an account. */
  async createReadinessCheck(p: CreateReadinessCheckParams): Promise<ReadinessCheck> {
    required("readinessCheckName", p.readinessCheckName);
    required("resourceSetName", p.resourceSetName);
    return this.send<ReadinessCheck>("POST", CHECKS, {
      ...opts(p),
      body: { readinessCheckName: p.readinessCheckName, resourceSetName: p.resourceSetName, tags: p.tags },
    });
  }

  /** `GET /readinesschecks` - lists the readiness checks for an account. */
  async listReadinessChecks(p: PagedParams = {}): Promise<ListReadinessChecksResponse> {
    return this.send<ListReadinessChecksResponse>("GET", CHECKS, opts(p));
  }

  /** `POST /recoverygroups` - creates a recovery group in an account. */
  async createRecoveryGroup(p: CreateRecoveryGroupParams): Promise<RecoveryGroup> {
    required("recoveryGroupName", p.recoveryGroupName);
    return this.send<RecoveryGroup>("POST", GROUPS, {
      ...opts(p),
      body: { recoveryGroupName: p.recoveryGroupName, cells: p.cells, tags: p.tags },
    });
  }

  /** `GET /recoverygroups` - lists the recovery groups in an account. */
  async listRecoveryGroups(p: PagedParams = {}): Promise<ListRecoveryGroupsResponse> {
    return this.send<ListRecoveryGroupsResponse>("GET", GROUPS, opts(p));
  }

  /** `POST /resourcesets` - creates a resource set. */
  async createResourceSet(p: CreateResourceSetParams): Promise<ResourceSet> {
    required("resourceSetName", p.resourceSetName);
    setType(p.resourceSetType);
    return this.send<ResourceSet>("POST", SETS, {
      ...opts(p),
      body: {
        resourceSetName: p.resourceSetName,
        resourceSetType: p.resourceSetType,
        resources: p.resources,
        tags: p.tags,
      },
    });
  }

  /** `GET /resourcesets` - lists the resource sets in an account. */
  async listResourceSets(p: PagedParams = {}): Promise<ListResourceSetsResponse> {
    return this.send<ListResourceSetsResponse>("GET", SETS, opts(p));
  }

  /** `DELETE /cells/{cellName}` - deletes a cell. */
  async deleteCell(p: CellNameParams): Promise<void> {
    await this.send<unknown>("DELETE", `${CELLS}/{cellName}`, opts(p, { cellName: p.cellName }));
  }

  /** `GET /cells/{cellName}` - gets information about a cell. */
  async getCell(p: CellNameParams): Promise<Cell> {
    return this.send<Cell>("GET", `${CELLS}/{cellName}`, opts(p, { cellName: p.cellName }));
  }

  /** `PUT /cells/{cellName}` - replaces the nested cells of a cell. */
  async updateCell(p: UpdateCellParams): Promise<Cell> {
    return this.send<Cell>("PUT", `${CELLS}/{cellName}`, {
      ...opts(p, { cellName: p.cellName }),
      body: { cells: p.cells },
    });
  }

  /** `DELETE /crossaccountauthorizations/{crossAccountAuthorization}` - deletes an authorization. */
  async deleteCrossAccountAuthorization(
    p: DeleteCrossAccountAuthorizationParams
  ): Promise<DeleteCrossAccountAuthorizationResponse> {
    return this.send<DeleteCrossAccountAuthorizationResponse>(
      "DELETE",
      "/crossaccountauthorizations/{crossAccountAuthorization}",
      opts(p, { crossAccountAuthorization: p.crossAccountAuthorization })
    );
  }

  /** `DELETE /readinesschecks/{readinessCheckName}` - deletes a readiness check. */
  async deleteReadinessCheck(p: ReadinessCheckNameParams): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      `${CHECKS}/{readinessCheckName}`,
      opts(p, { readinessCheckName: p.readinessCheckName })
    );
  }

  /** `GET /readinesschecks/{readinessCheckName}` - gets details about a readiness check. */
  async getReadinessCheck(p: ReadinessCheckNameParams): Promise<ReadinessCheck> {
    return this.send<ReadinessCheck>(
      "GET",
      `${CHECKS}/{readinessCheckName}`,
      opts(p, { readinessCheckName: p.readinessCheckName })
    );
  }

  /** `PUT /readinesschecks/{readinessCheckName}` - updates a readiness check. */
  async updateReadinessCheck(p: UpdateReadinessCheckParams): Promise<ReadinessCheck> {
    required("resourceSetName", p.resourceSetName);
    return this.send<ReadinessCheck>("PUT", `${CHECKS}/{readinessCheckName}`, {
      ...opts(p, { readinessCheckName: p.readinessCheckName }),
      body: { resourceSetName: p.resourceSetName },
    });
  }

  /** `DELETE /recoverygroups/{recoveryGroupName}` - deletes a recovery group. */
  async deleteRecoveryGroup(p: RecoveryGroupNameParams): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      `${GROUPS}/{recoveryGroupName}`,
      opts(p, { recoveryGroupName: p.recoveryGroupName })
    );
  }

  /** `GET /recoverygroups/{recoveryGroupName}` - gets details about a recovery group. */
  async getRecoveryGroup(p: RecoveryGroupNameParams): Promise<RecoveryGroup> {
    return this.send<RecoveryGroup>(
      "GET",
      `${GROUPS}/{recoveryGroupName}`,
      opts(p, { recoveryGroupName: p.recoveryGroupName })
    );
  }

  /** `PUT /recoverygroups/{recoveryGroupName}` - updates a recovery group. */
  async updateRecoveryGroup(p: UpdateRecoveryGroupParams): Promise<RecoveryGroup> {
    return this.send<RecoveryGroup>("PUT", `${GROUPS}/{recoveryGroupName}`, {
      ...opts(p, { recoveryGroupName: p.recoveryGroupName }),
      body: { cells: p.cells },
    });
  }

  /** `DELETE /resourcesets/{resourceSetName}` - deletes a resource set. */
  async deleteResourceSet(p: ResourceSetNameParams): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      `${SETS}/{resourceSetName}`,
      opts(p, { resourceSetName: p.resourceSetName })
    );
  }

  /** `GET /resourcesets/{resourceSetName}` - displays the details about a resource set. */
  async getResourceSet(p: ResourceSetNameParams): Promise<ResourceSet> {
    return this.send<ResourceSet>(
      "GET",
      `${SETS}/{resourceSetName}`,
      opts(p, { resourceSetName: p.resourceSetName })
    );
  }

  /** `PUT /resourcesets/{resourceSetName}` - updates a resource set. */
  async updateResourceSet(p: UpdateResourceSetParams): Promise<ResourceSet> {
    setType(p.resourceSetType);
    return this.send<ResourceSet>("PUT", `${SETS}/{resourceSetName}`, {
      ...opts(p, { resourceSetName: p.resourceSetName }),
      body: { resourceSetType: p.resourceSetType, resources: p.resources },
    });
  }

  /** `GET /recoverygroups/{recoveryGroupName}/architectureRecommendations`. */
  async getArchitectureRecommendations(
    p: GetArchitectureRecommendationsParams
  ): Promise<GetArchitectureRecommendationsResponse> {
    return this.send<GetArchitectureRecommendationsResponse>(
      "GET",
      `${GROUPS}/{recoveryGroupName}/architectureRecommendations`,
      {
        ...opts(p, { recoveryGroupName: p.recoveryGroupName }),
        query: { maxResults: p.maxResults, nextToken: p.nextToken },
      }
    );
  }

  /** `GET /cellreadiness/{cellName}` - gets the aggregate readiness of a cell. */
  async getCellReadinessSummary(
    p: CellNameParams & PagedParams
  ): Promise<GetCellReadinessSummaryResponse> {
    return this.send<GetCellReadinessSummaryResponse>(
      "GET",
      "/cellreadiness/{cellName}",
      opts(p, { cellName: p.cellName })
    );
  }

  /** `GET /readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status`. */
  async getReadinessCheckResourceStatus(
    p: GetReadinessCheckResourceStatusParams
  ): Promise<GetReadinessCheckResourceStatusResponse> {
    return this.send<GetReadinessCheckResourceStatusResponse>(
      "GET",
      `${CHECKS}/{readinessCheckName}/resource/{resourceIdentifier}/status`,
      opts(p, {
        readinessCheckName: p.readinessCheckName,
        resourceIdentifier: p.resourceIdentifier,
      })
    );
  }

  /** `GET /readinesschecks/{readinessCheckName}/status` - readiness status of a check. */
  async getReadinessCheckStatus(
    p: ReadinessCheckNameParams
  ): Promise<GetReadinessCheckStatusResponse> {
    return this.send<GetReadinessCheckStatusResponse>(
      "GET",
      `${CHECKS}/{readinessCheckName}/status`,
      opts(p, { readinessCheckName: p.readinessCheckName })
    );
  }

  /** `GET /recoverygroupreadiness/{recoveryGroupName}` - summary of a recovery group. */
  async getRecoveryGroupReadinessSummary(
    p: RecoveryGroupNameParams
  ): Promise<GetRecoveryGroupReadinessSummaryResponse> {
    return this.send<GetRecoveryGroupReadinessSummaryResponse>(
      "GET",
      "/recoverygroupreadiness/{recoveryGroupName}",
      opts(p, { recoveryGroupName: p.recoveryGroupName })
    );
  }

  /** `GET /rules` - lists all readiness rules, or those for a resource type. */
  async listRules(p: ListRulesParams = {}): Promise<ListRulesResponse> {
    checkPage(p);
    return this.send<ListRulesResponse>("GET", "/rules", {
      query: {
        maxResults: p.maxResults,
        nextToken: p.nextToken,
        MaxResults: p.MaxResults,
        NextToken: p.NextToken,
        resourceType: p.resourceType,
      },
      headers: p.headers,
      signal: p.signal,
    });
  }

  /** `GET /tags/{resource-arn}` - lists the tags for a resource. */
  async listTagsForResources(p: ListTagsForResourcesParams): Promise<ListTagsForResourcesResponse> {
    return this.send<ListTagsForResourcesResponse>(
      "GET",
      TAGS,
      opts(p, { "resource-arn": p.resourceArn })
    );
  }

  /** `POST /tags/{resource-arn}` - adds a tag to a resource. */
  async tagResource(p: TagResourceParams): Promise<{ readonly [key: string]: unknown }> {
    return this.send<{ readonly [key: string]: unknown }>("POST", TAGS, {
      ...opts(p, { "resource-arn": p.resourceArn }),
      body: { tags: p.tags },
    });
  }

  /** `DELETE /tags/{resource-arn}#tagKeys` - removes tags from a resource. */
  async untagResource(p: UntagResourceParams): Promise<void> {
    await this.send<unknown>("DELETE", `${TAGS}#tagKeys`, {
      ...opts(p, { "resource-arn": p.resourceArn }),
      query: tagQuery(p.tagKeys),
    });
  }
}

/** Convenience factory mirroring `new RecoveryReadinessClient(options)`. */
export function createClient(options: ClientOptions = {}): RecoveryReadinessClient {
  return new RecoveryReadinessClient(options);
}
