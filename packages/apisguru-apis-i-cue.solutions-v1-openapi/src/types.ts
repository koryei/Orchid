/**
 * Types generated from the `Growth Services` OpenAPI 3.0.1 document
 * (`apisguru-apis-i-cue.solutions-v1-openapi`).
 *
 * Every component schema of the document is mirrored here; nullable schema
 * properties become optional fields and `enum` properties become unions of
 * their literal values.
 */

/** Shared error type for metrics with an enum of allowed values. */
export type ForecastErrorType =
  | "MeanAbsolutePercentageError"
  | "MeanSquaredError"
  | "MeanAbsoluteError"
  | "MedianAbsoluteDeviation"
  | "None";

/** Method selector of the `/forecast/file-to-forecast` upload. */
export type ForecastMethodName =
  | "AutoBestPick"
  | "BoxJenkins"
  | "Croston"
  | "DoubleExponentialSmoothing"
  | "HoltWinters"
  | "SingleExponentialSmoothing"
  | "iCUE1"
  | "SimpleMovingAverage";

/** Outlier classification. */
export type OutlierType = "Additive" | "LevelShift" | "TemporaryChange" | "Seasonal";

export interface AiPlanningLevelRequest {
  data?: PlanningLevelDataDto[];
  method: "icueMLP" | "icueMLO" | "icueMLN";
  params?: PlanningLevelInfoRequest;
  planningLevelId: string;
  startDate: string;
}

export interface EntityResponse {
  address?: string;
  dbConnection?: string;
  email?: string;
  id?: number;
  isActive?: boolean;
  name?: string;
  token?: string;
}

export interface ForecastBottomUpResponse {
  forecastData?: PlanningLevelForecastResultData[];
  hyperparameters?: ForecastHyperparameterResponse;
}

export interface ForecastHyperparameterResponse {
  discardData?: boolean;
  errorType?: ForecastErrorType;
  holdOutPeriod?: number;
  noFcst?: number;
  periodicity?: number;
}

export interface ForecastOptimalParametersResponse {
  alpha?: number;
  beta?: number;
  gamma?: number;
}

export interface ForecastPerformanceDataRequest {
  forecastValues?: number[];
  historyValues?: number[];
  timeSeriesId?: string;
}

export interface ForecastPerformanceRequest {
  costOfError?: number;
  data?: ForecastPerformanceDataRequest[];
  method: string;
  params?: PlanningLevelInfoRequest;
  planningLevelId: string;
  rewindTimeFrame: number;
  startDate: string;
}

export interface ForecastResponse {
  hyperparameters?: ForecastHyperparameterResponse;
  timeSeries?: TimeSeriesForecastResponse[];
}

export interface FullDetailsForecastResponse {
  hyperparameters?: ForecastHyperparameterResponse;
  timeSeries?: TimeSeriesFullDetailsResponse[];
}

export interface HistoryAndForecastResponse {
  hyperparameters?: ForecastHyperparameterResponse;
  timeSeries?: TimeSeriesHistoryAndForecastResponse[];
}

export interface HyperparameterModel {
  abcClassificationThresholdA?: number;
  abcClassificationThresholdB?: number;
  abcClassificationThresholdC?: number;
  discardData?: boolean;
  errorType?: ForecastErrorType;
  holdOutPeriod?: number;
  noFcst?: number;
  outlierDetection?: boolean;
  periodicity?: number;
  xyzClassificationThresholdX?: number;
  xyzClassificationThresholdY?: number;
  xyzClassificationThresholdZ?: number;
}

export interface JobResponse {
  jobId?: number;
}

export interface JsonForecastResponse {
  data?: PlanningLevelDataDto[];
  planningLevelId?: string;
  startDate?: string;
}

export interface LifecycleManyToOneRequest {
  data?: PlanningLevelDataDto[];
  planningLevelId: string;
  ratios?: number[];
}

export interface LifecycleOneToOneRequest {
  data?: PlanningLevelDataDto;
  planningLevelId: string;
  ratio?: number;
}

export interface MethodDto {
  key?: string;
  name?: string;
  queue?: string;
  replyQueue?: string;
}

export interface NewEntityRequest {
  address?: string;
  email?: string;
  name?: string;
}

export interface NewModelRequest {
  key?: string;
  name?: string;
}

export interface NewTokenRequest {
  entityToken?: string;
  expirationDate?: string;
  userToken?: string;
}

export interface NewUserRequest {
  email?: string;
  entityToken?: string;
  firstname?: string;
  isActive?: boolean;
  lastname?: string;
  phone?: string;
}

export interface OptimalParameterResponse {
  hyperparameters?: ForecastHyperparameterResponse;
  timeSeries?: TimeSeriesOptimalParametersResponse[];
}

export interface OutlierResponse {
  index?: number;
  type?: OutlierType;
  value?: number;
}

export interface OutliersRequest {
  data?: PlanningLevelDataDto[];
  planningLevelId: string;
  startDate: string;
}

export interface PlanningLevelDataDto {
  historyValues?: number[];
  timeSeriesId?: string;
}

export interface PlanningLevelForecastResultData {
  date?: string;
  value?: number;
}

export interface PlanningLevelInfoRequest {
  discardData: boolean;
  errorType: ForecastErrorType;
  holdOutPeriod: number;
  noFcst: number;
  outlierDetection: boolean;
  periodicity: number;
}

export interface PlanningLevelReRunRequest {
  method: string;
  params?: PlanningLevelInfoRequest;
  planningLevelId: number;
}

export interface PlanningLevelRequest {
  data?: PlanningLevelDataDto[];
  method: string;
  override?: boolean;
  params?: PlanningLevelInfoRequest;
  planningLevelId: string;
  startDate: string;
}

export interface PortfolioAbcModel {
  abc12?: string;
  abc12Value?: number;
  abc6?: string;
  abc6Value?: number;
  abc9?: string;
  abc9Value?: number;
  id?: string;
  thresholdA?: number;
  thresholdB?: number;
  thresholdC?: number;
}

export interface PortfolioModel extends PortfolioAbcModel {
  thresholdX?: number;
  thresholdY?: number;
  thresholdZ?: number;
  xyz12?: string;
  xyz12Value?: number;
  xyz6?: string;
  xyz6Value?: number;
  xyz9?: string;
  xyz9Value?: number;
}

export interface PortfolioRequest {
  data?: PlanningLevelDataDto[];
  planningLevelId: string;
  startDate: string;
}

export interface PortfolioXyzModel {
  id?: string;
  thresholdX?: number;
  thresholdY?: number;
  thresholdZ?: number;
  xyz12?: string;
  xyz12Value?: number;
  xyz6?: string;
  xyz6Value?: number;
  xyz9?: string;
  xyz9Value?: number;
}

export interface RewindHyperparameterResponse {
  costOfError?: number;
  discardData?: boolean;
  errorType?: ForecastErrorType;
  holdOutPeriod?: number;
  noFcst?: number;
  periodicity?: number;
  rewindTimeFrame?: number;
}

export interface RewindResponse {
  hyperparameters?: RewindHyperparameterResponse;
  timeSeries?: RewindTimeSeriesResponse[];
  totalCost?: number;
}

export interface RewindTimeSeriesResponse {
  customerError?: number;
  errorDiff?: number;
  icueError?: number;
  timeSeries?: string;
  totalCost?: number;
  useIcue?: boolean;
}

export interface TimeSeriesForecastResponse {
  error?: number;
  forecastData?: PlanningLevelForecastResultData[];
  method?: string;
  timeSeriesId?: string;
}

export interface TimeSeriesFullDetailsResponse extends TimeSeriesHistoryAndForecastResponse {
  optimalParameters?: ForecastOptimalParametersResponse;
  outliers?: OutlierResponse[];
}

export interface TimeSeriesHistoryAndForecastResponse {
  error?: number;
  forecastData?: PlanningLevelForecastResultData[];
  historyData?: PlanningLevelForecastResultData[];
  method?: string;
  timeSeriesId?: string;
}

export interface TimeSeriesOptimalParametersResponse {
  method?: string;
  optimalParameters?: ForecastOptimalParametersResponse;
  timeSeriesId?: string;
}

export interface TimeSeriesOutliersResponse {
  outliers?: OutlierResponse[];
  timeSeriesId?: string;
}

export interface ToggleRequest {
  id?: number;
  isActive?: boolean;
}

export interface ToggleUserRequest {
  entityId?: number;
  id?: number;
  isActive?: boolean;
}

/** Operations that answer with a bare UUID string. */
export type UuidResponse = string;
