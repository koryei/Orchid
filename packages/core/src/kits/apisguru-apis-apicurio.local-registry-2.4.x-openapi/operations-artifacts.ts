import { toHeaders } from "./client-impl";
import { RegistryAdmin } from "./operations-admin";
import type {
  ArtifactHeaders,
  ArtifactMetaData,
  ArtifactOwner,
  ArtifactSearchResults,
  CreateGroupMetaData,
  EditableMetaData,
  GroupMetaData,
  GroupSearchResults,
  IfExists,
  PageParams,
  RequestOptions,
  Rule,
  RuleType,
  UpdateState,
  VersionMetaData,
} from "./types";

/** Groups and artifacts surface. */
export class RegistryArtifacts extends RegistryAdmin {
  /** `GET /groups` */
  listGroups(params: PageParams = {}, o?: RequestOptions): Promise<GroupSearchResults> {
    return this.op("listGroups", o, undefined, params);
  }

  /** `POST /groups` */
  createGroup(body: CreateGroupMetaData, o?: RequestOptions): Promise<GroupMetaData> {
    return this.op("createGroup", o, undefined, undefined, undefined, body);
  }

  /** `DELETE /groups/{groupId}` */
  deleteGroupById(groupId: string, o?: RequestOptions): Promise<void> {
    return this.op("deleteGroupById", o, [groupId]);
  }

  /** `GET /groups/{groupId}` */
  getGroupById(groupId: string, o?: RequestOptions): Promise<GroupMetaData> {
    return this.op("getGroupById", o, [groupId]);
  }

  /** `DELETE /groups/{groupId}/artifacts` */
  deleteArtifactsInGroup(groupId: string, o?: RequestOptions): Promise<void> {
    return this.op("deleteArtifactsInGroup", o, [groupId]);
  }

  /** `GET /groups/{groupId}/artifacts` */
  listArtifactsInGroup(
    groupId: string,
    params: PageParams = {},
    o?: RequestOptions
  ): Promise<ArtifactSearchResults> {
    return this.op("listArtifactsInGroup", o, [groupId], params);
  }

  /** `POST /groups/{groupId}/artifacts` */
  createArtifact(
    groupId: string,
    body: unknown,
    params: ArtifactHeaders & { ifExists?: IfExists; canonical?: boolean } = {},
    o?: RequestOptions
  ): Promise<ArtifactMetaData> {
    return this.op(
      "createArtifact",
      o,
      [groupId],
      { ifExists: params.ifExists, canonical: params.canonical },
      toHeaders(params),
      body
    );
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}` */
  deleteArtifact(groupId: string, artifactId: string, o?: RequestOptions): Promise<void> {
    return this.op("deleteArtifact", o, [groupId, artifactId]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}` */
  getLatestArtifact(
    groupId: string,
    artifactId: string,
    params: { dereference?: boolean } = {},
    o?: RequestOptions
  ): Promise<unknown> {
    return this.op("getLatestArtifact", o, [groupId, artifactId], { dereference: params.dereference });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}` */
  updateArtifact(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: ArtifactHeaders = {},
    o?: RequestOptions
  ): Promise<ArtifactMetaData> {
    return this.op("updateArtifact", o, [groupId, artifactId], undefined, toHeaders(params), body);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/meta` */
  getArtifactMetaData(groupId: string, artifactId: string, o?: RequestOptions): Promise<ArtifactMetaData> {
    return this.op("getArtifactMetaData", o, [groupId, artifactId]);
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/meta` */
  getArtifactVersionMetaDataByContent(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: { canonical?: boolean } = {},
    o?: RequestOptions
  ): Promise<VersionMetaData> {
    return this.op(
      "getArtifactVersionMetaDataByContent",
      o,
      [groupId, artifactId],
      { canonical: params.canonical },
      undefined,
      body
    );
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/meta` */
  updateArtifactMetaData(
    groupId: string,
    artifactId: string,
    body: EditableMetaData,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("updateArtifactMetaData", o, [groupId, artifactId], undefined, undefined, body);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/owner` */
  getArtifactOwner(groupId: string, artifactId: string, o?: RequestOptions): Promise<ArtifactOwner> {
    return this.op("getArtifactOwner", o, [groupId, artifactId]);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/owner` */
  updateArtifactOwner(
    groupId: string,
    artifactId: string,
    body: ArtifactOwner,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("updateArtifactOwner", o, [groupId, artifactId], undefined, undefined, body);
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/rules` */
  deleteArtifactRules(groupId: string, artifactId: string, o?: RequestOptions): Promise<void> {
    return this.op("deleteArtifactRules", o, [groupId, artifactId]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/rules` */
  listArtifactRules(groupId: string, artifactId: string, o?: RequestOptions): Promise<RuleType[]> {
    return this.op("listArtifactRules", o, [groupId, artifactId]);
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/rules` */
  createArtifactRule(groupId: string, artifactId: string, body: Rule, o?: RequestOptions): Promise<void> {
    return this.op("createArtifactRule", o, [groupId, artifactId], undefined, undefined, body);
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  deleteArtifactRule(
    groupId: string,
    artifactId: string,
    rule: RuleType,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("deleteArtifactRule", o, [groupId, artifactId, rule]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  getArtifactRuleConfig(
    groupId: string,
    artifactId: string,
    rule: RuleType,
    o?: RequestOptions
  ): Promise<Rule> {
    return this.op("getArtifactRuleConfig", o, [groupId, artifactId, rule]);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  updateArtifactRuleConfig(
    groupId: string,
    artifactId: string,
    rule: RuleType,
    body: Rule,
    o?: RequestOptions
  ): Promise<Rule> {
    return this.op("updateArtifactRuleConfig", o, [groupId, artifactId, rule], undefined, undefined, body);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/state` */
  updateArtifactState(
    groupId: string,
    artifactId: string,
    body: UpdateState,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("updateArtifactState", o, [groupId, artifactId], undefined, undefined, body);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/test` */
  testUpdateArtifact(
    groupId: string,
    artifactId: string,
    body: unknown,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("testUpdateArtifact", o, [groupId, artifactId], undefined, undefined, body);
  }
}
