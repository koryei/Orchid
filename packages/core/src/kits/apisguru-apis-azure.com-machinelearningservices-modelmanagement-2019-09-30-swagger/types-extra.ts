/**
 * Data model of the Azure Machine Learning Model Management SDK (part 2):
 * environment/image build payloads and the Service creation request.
 */
import type { AuthKeys } from "./types";

/** Registry credentials used when pulling images. */
export interface RegistryInfo {
  location: string;
  password: string;
  user: string;
}

/** Request to regenerate the keys of a Service. */
export interface RegenerateServiceKeysRequest {
  keyType?: number;
  keyValue?: string;
}

/** Container resource requirements (cpu, memory, gpu). */
export interface ContainerResourceRequirements {
  cpu?: number;
  fpga?: number;
  gpu?: number;
  memoryInGB?: number;
}

/** Asset describing an environment image. */
export interface EnvironmentImageAsset {
  id?: string;
  mimeType?: string;
  unpack?: boolean;
  url?: string;
}

/** Docker section of an environment definition. */
export interface ModelDockerSection {
  arguments?: string[];
  baseDockerfile?: string;
  baseImage?: string;
  baseImageRegistry?: RegistryInfo;
  enabled?: boolean;
  gpuSupport?: boolean;
  sharedVolumes?: boolean;
  shmSize?: string;
}

/** Python section of an environment definition. */
export interface ModelPythonSection {
  baseCondaEnvironment?: string;
  condaDependencies?: unknown;
  interpreterPath?: string;
  userManagedDependencies?: boolean;
}

/** Spark package coordinate. */
export interface SparkMavenPackage {
  artifact?: string;
  group?: string;
  version?: string;
}

/** Spark section of an environment definition. */
export interface ModelSparkSection {
  packages?: SparkMavenPackage[];
  precachePackages?: boolean;
  repositories?: string[];
}

/** Environment used to build an image. */
export interface ModelEnvironmentDefinition {
  docker?: ModelDockerSection;
  environmentVariables?: Record<string, string>;
  inferencingStackVersion?: string;
  name?: string;
  python?: ModelPythonSection;
  spark?: ModelSparkSection;
  version?: string;
}

/** Request payload describing an image build. */
export interface EnvironmentImageRequest {
  assets?: EnvironmentImageAsset[];
  driverProgram?: string;
  environment?: ModelEnvironmentDefinition;
  modelIds?: string[];
}

/** Base request for creating a Service. */
export interface CreateServiceRequest {
  computeType: string;
  deploymentType?: string;
  description?: string;
  environmentImageRequest?: EnvironmentImageRequest;
  imageId?: string;
  keys?: AuthKeys;
  kvTags?: Record<string, string>;
  location?: string;
  name: string;
  properties?: Record<string, string>;
}
