import { toHeaders } from "./client-impl";
import { RegistryArtifacts } from "./operations-artifacts";
import type {
  ArtifactHeaders,
  ArtifactReference,
  EditableMetaData,
  RequestOptions,
  UpdateState,
  VersionMetaData,
  VersionSearchResults,
} from "./types";

/** Artifact versions and content-by-id surface. */
export class RegistryVersions extends RegistryArtifacts {
  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions` */
  listArtifactVersions(
    groupId: string,
    artifactId: string,
    params: { offset?: number; limit?: number } = {},
    o?: RequestOptions
  ): Promise<VersionSearchResults> {
    return this.op("listArtifactVersions", o, [groupId, artifactId], params);
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/versions` */
  createArtifactVersion(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: ArtifactHeaders = {},
    o?: RequestOptions
  ): Promise<VersionMetaData> {
    return this.op("createArtifactVersion", o, [groupId, artifactId], undefined, toHeaders(params), body);
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/versions/{version}` */
  deleteArtifactVersion(
    groupId: string,
    artifactId: string,
    version: string,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("deleteArtifactVersion", o, [groupId, artifactId, version]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}` */
  getArtifactVersion(
    groupId: string,
    artifactId: string,
    version: string,
    params: { dereference?: boolean } = {},
    o?: RequestOptions
  ): Promise<unknown> {
    return this.op("getArtifactVersion", o, [groupId, artifactId, version], {
      dereference: params.dereference,
    });
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  deleteArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("deleteArtifactVersionMetaData", o, [groupId, artifactId, version]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  getArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    o?: RequestOptions
  ): Promise<VersionMetaData> {
    return this.op("getArtifactVersionMetaData", o, [groupId, artifactId, version]);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  updateArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    body: EditableMetaData,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("updateArtifactVersionMetaData", o, [groupId, artifactId, version], undefined, undefined, body);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}/references` */
  getArtifactVersionReferences(
    groupId: string,
    artifactId: string,
    version: string,
    o?: RequestOptions
  ): Promise<ArtifactReference[]> {
    return this.op("getArtifactVersionReferences", o, [groupId, artifactId, version]);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/versions/{version}/state` */
  updateArtifactVersionState(
    groupId: string,
    artifactId: string,
    version: string,
    body: UpdateState,
    o?: RequestOptions
  ): Promise<void> {
    return this.op("updateArtifactVersionState", o, [groupId, artifactId, version], undefined, undefined, body);
  }

  /** `GET /ids/contentHashes/{contentHash}/` */
  getContentByHash(contentHash: string, o?: RequestOptions): Promise<unknown> {
    return this.op("getContentByHash", o, [contentHash]);
  }

  /** `GET /ids/contentHashes/{contentHash}/references` */
  referencesByContentHash(contentHash: string, o?: RequestOptions): Promise<ArtifactReference[]> {
    return this.op("referencesByContentHash", o, [contentHash]);
  }

  /** `GET /ids/contentIds/{contentId}/` */
  getContentById(contentId: number, o?: RequestOptions): Promise<unknown> {
    return this.op("getContentById", o, [contentId]);
  }

  /** `GET /ids/contentIds/{contentId}/references` */
  referencesByContentId(contentId: number, o?: RequestOptions): Promise<ArtifactReference[]> {
    return this.op("referencesByContentId", o, [contentId]);
  }

  /** `GET /ids/globalIds/{globalId}` */
  getContentByGlobalId(
    globalId: number,
    params: { dereference?: boolean } = {},
    o?: RequestOptions
  ): Promise<unknown> {
    return this.op("getContentByGlobalId", o, [globalId], { dereference: params.dereference });
  }

  /** `GET /ids/globalIds/{globalId}/references` */
  referencesByGlobalId(globalId: number, o?: RequestOptions): Promise<ArtifactReference[]> {
    return this.op("referencesByGlobalId", o, [globalId]);
  }
}
