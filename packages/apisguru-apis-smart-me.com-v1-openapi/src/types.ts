/**
 * TypeScript models generated from the OpenAPI components of the smart-me API.
 */

/** Energy meter classification. */
export type MeterEnergyType =
  | "MeterTypeUnknown"
  | "MeterTypeElectricity"
  | "MeterTypeWater"
  | "MeterTypeGas"
  | "MeterTypeHeat"
  | "MeterTypeHCA"
  | "MeterTypeAllMeters"
  | "MeterTypeTemperature"
  | "MeterTypeMBusGateway"
  | "MeterTypeRS485Gateway"
  | "MeterTypeCustomDevice"
  | "MeterTypeCompressedAir"
  | "MeterTypeSolarLog"
  | "MeterTypeVirtualMeter"
  | "MeterTypeWMBusGateway";

/** Meter sub type classification. */
export type MeterSubType =
  | "MeterSubTypeUnknown"
  | "MeterSubTypeCold"
  | "MeterSubTypeHeat"
  | "MeterSubTypeChargingStation"
  | "MeterSubTypeElectricity"
  | "MeterSubTypeWater"
  | "MeterSubTypeGas"
  | "MeterSubTypeElectricityHeat"
  | "MeterSubTypeTemperature"
  | "MeterSubTypeVirtualBattery";

/** Generic empty object returned by several operations. */
export interface PlainObject {
  readonly [key: string]: unknown;
}

/** Container class for the put action of an access token. */
export interface AccessTokenToPut {
  readonly CardId?: number;
  readonly UserId?: number;
}

/** Information about an action of a device. */
export interface ActionInformation {
  readonly ActionType?: "OnOffAction" | "AnalogAction";
  readonly MaxValue?: number;
  readonly MinValue?: number;
  readonly Name?: string;
  readonly ObisCode?: string;
}

/** A single action value to post. */
export interface ActionToPostItem {
  readonly ObisCode?: string;
  readonly Value?: number;
}

/** Container class for an action to post. */
export interface ActionToPost {
  readonly Actions?: readonly ActionToPostItem[];
  readonly DeviceID?: string;
}

/** Additional information for a device. */
export interface AdditionalDeviceInformation {
  readonly AdditionalMeterSerialNumber?: string;
  readonly FirmwareVersion?: number;
  readonly HardwareVersion?: number;
  readonly ID?: string;
  readonly NetworkConnection?: string;
  readonly NetworkConnectionRSSI?: number;
}

/** Settings for the auto export functionality of a meter. */
export interface AutoExportSettings {
  readonly ExportFormat?: string;
  readonly ExportInterval?:
    | "NoExport"
    | "Hourly"
    | "Daily"
    | "Weekly"
    | "Monthly"
    | "QuaterYearly"
    | "HalfYearly"
    | "Yearly";
  readonly MeterPointId?: string;
  readonly UploadType?: string;
}

/** A single custom device value. */
export interface CustomDeviceValues {
  readonly Name?: string;
  readonly Value?: number;
}

/** Container class for the custom device web API. */
export interface CustomDeviceToPost {
  readonly Id?: string;
  readonly Name?: string;
  readonly Serial?: number;
  readonly ValueDate?: string;
  readonly Values?: readonly CustomDeviceValues[];
}

/** Container class for the device web API. */
export interface Device {
  readonly ActivePower?: number;
  readonly ActivePowerL1?: number;
  readonly ActivePowerL2?: number;
  readonly ActivePowerL3?: number;
  readonly ActivePowerUnit?: string;
  readonly ActiveTariff?: number;
  readonly AdditionalMeterSerialNumber?: string;
  readonly AnalogOutput1?: number;
  readonly AnalogOutput2?: number;
  readonly ChargingStationState?:
    | "Booting"
    | "ReadyNoCarConnected"
    | "ReadyCarConnected"
    | "StartedWaitForCar"
    | "Charging"
    | "Installation"
    | "Authorize"
    | "Offline";
  readonly CounterReading?: number;
  readonly CounterReadingExport?: number;
  readonly CounterReadingImport?: number;
  readonly CounterReadingT1?: number;
  readonly CounterReadingT2?: number;
  readonly CounterReadingT3?: number;
  readonly CounterReadingT4?: number;
  readonly CounterReadingUnit?: string;
  readonly Current?: number;
  readonly CurrentL1?: number;
  readonly CurrentL2?: number;
  readonly CurrentL3?: number;
  readonly DeviceEnergyType?: MeterEnergyType;
  readonly DigitalInput1?: boolean;
  readonly DigitalInput2?: boolean;
  readonly DigitalOutput1?: boolean;
  readonly DigitalOutput2?: boolean;
  readonly FamilyType?: string;
  readonly FlowRate?: number;
  readonly Id?: string;
  readonly MeterSubType?: MeterSubType;
  readonly Name?: string;
  readonly PowerFactor?: number;
  readonly PowerFactorL1?: number;
  readonly PowerFactorL2?: number;
  readonly PowerFactorL3?: number;
  readonly Serial?: number;
  readonly SwitchOn?: boolean;
  readonly SwitchPhaseL1On?: boolean;
  readonly SwitchPhaseL2On?: boolean;
  readonly SwitchPhaseL3On?: boolean;
  readonly Temperature?: number;
  readonly ValueDate?: string;
  readonly Voltage?: number;
  readonly VoltageL1?: number;
  readonly VoltageL2?: number;
  readonly VoltageL3?: number;
}

/** Meter values in the past. */
export interface DeviceInPast {
  readonly CounterReading?: number;
  readonly CounterReadingExport?: number;
  readonly CounterReadingExportT1?: number;
  readonly CounterReadingExportT2?: number;
  readonly CounterReadingExportT3?: number;
  readonly CounterReadingExportT4?: number;
  readonly CounterReadingImport?: number;
  readonly CounterReadingImportT1?: number;
  readonly CounterReadingImportT2?: number;
  readonly CounterReadingImportT3?: number;
  readonly CounterReadingImportT4?: number;
  readonly CounterReadingT1?: number;
  readonly CounterReadingT2?: number;
  readonly CounterReadingT3?: number;
  readonly CounterReadingT4?: number;
  readonly CounterReadingUnit?: string;
  readonly Date?: string;
  readonly Id?: string;
  readonly Serial?: number;
}

/** Container class for creating or updating a device. */
export interface DeviceToPost {
  readonly ActivePower?: number;
  readonly CounterReading?: number;
  readonly CounterReadingExport?: number;
  readonly CounterReadingExportT1?: number;
  readonly CounterReadingExportT2?: number;
  readonly CounterReadingT1?: number;
  readonly CounterReadingT2?: number;
  readonly Current?: number;
  readonly CurrentL1?: number;
  readonly CurrentL2?: number;
  readonly CurrentL3?: number;
  readonly DeviceEnergyType?: MeterEnergyType;
  readonly DigitalInput1?: boolean;
  readonly Id?: string;
  readonly MeterSubType?: MeterSubType;
  readonly Name?: string;
  readonly PowerFactor?: number;
  readonly PowerFactorL1?: number;
  readonly PowerFactorL2?: number;
  readonly PowerFactorL3?: number;
  readonly Serial?: number;
  readonly Temperature?: number;
  readonly ValueDate?: string;
  readonly Voltage?: number;
  readonly VoltageL1?: number;
  readonly VoltageL2?: number;
  readonly VoltageL3?: number;
}

/** Aggregated counter values of a folder. */
export interface FolderData {
  readonly ElectricityCounterValue?: number;
  readonly ElectricityPower?: number;
  readonly GasCounterValue?: number;
  readonly GasFlowRate?: number;
  readonly HeatCounterValue?: number;
  readonly HeatPower?: number;
  readonly WaterCounterValue?: number;
  readonly WaterFlowRate?: number;
}

/** A folder menu item. */
export interface FolderMenuItem {
  readonly AutoExportSettings?: AutoExportSettings;
  readonly Children?: readonly FolderMenuItem[];
  readonly Description?: string;
  readonly FolderType?: string;
  readonly Icon?: string;
  readonly Id?: string;
  readonly MeterSerialNumber?: string;
  readonly Name?: string;
  readonly UserId?: string;
}

/** Folder menu and its items. */
export interface FolderMenuConfiguration {
  readonly BrowserTimeZoneName?: string;
  readonly BrowserUtcTime?: string;
  readonly Items?: readonly FolderMenuItem[];
}

/** Container for the folder settings. */
export interface FolderSettings {
  readonly Description?: string;
  readonly Enable?: boolean;
  readonly FolderType?: string;
  readonly Name?: string;
  readonly ParentFolderId?: string;
  readonly SerialNumber?: number;
  readonly UseableForVirtualBillingMeters?: boolean;
  readonly ValueCorrection?: number;
  readonly ValueCorrectionParentFolder?: number;
  readonly VisualizationName?: string;
}

/** Configuration for the input of a meter (digital inputs). */
export interface InputConfigurationContainer {
  readonly Name?: string;
  readonly Number?: number;
  readonly OffText?: string;
  readonly OnText?: string;
  readonly Type?: "TariffInput" | "DigitalInput";
}

/** Information about an input of a meter or folder. */
export interface InputInformation {
  readonly Name?: string;
  readonly Number?: number;
}

/** M-BUS telegram payload. */
export interface MBusData {
  readonly Date?: string;
  readonly Telegram?: string;
}

/** Information about the outputs of a meter or folder. */
export interface OutputInformation {
  readonly ActionType?: "OnOffAction" | "AnalogAction";
  readonly Name?: string;
  readonly Number?: number;
  readonly ObisCode?: string;
}

/** General information for a meter or folder. */
export interface MeterFolderInformation {
  readonly CommunicationModuleFirmwareVersion?: number;
  readonly CommunicationModuleHardwareVersion?: number;
  readonly FirmwareVersion?: number;
  readonly HardwareVersion?: number;
  readonly InputInformations?: readonly InputInformation[];
  readonly IsFolder?: boolean;
  readonly Name?: string;
  readonly OutputInformations?: readonly OutputInformation[];
}

/** Meter or folder information to post. */
export interface MeterFolderInformationToPost {
  readonly Id?: string;
  readonly Name?: string;
}

/** Configuration for the outputs of a meter. */
export interface OutputConfigurationContainer {
  readonly DigitalOutputNoConnectionAction?: "Nothing" | "TurnOff" | "TurnOn" | "SetPwmValue";
  readonly Name?: string;
  readonly Number?: number;
  readonly S0PulseValue?: "PulseValue1000Kwh" | "PulseValue10000Kwh";
  readonly Type?: string;
}

/** Container class for the pico charging station API. */
export interface PicoChargingData {
  readonly ActiveChargingEnergy?: number;
  readonly ActiveChargingPower?: number;
  readonly ConnectionMode?: string;
  readonly Duration?: number;
  readonly LastWarningOrError?: string;
  readonly LastWarningOrErrorMessage?: string;
  readonly LastWarningOrErrorTime?: string;
  readonly LoadSheddingState?: "MaxCurrent" | "HalfCurrent" | "MinCurrent" | "NoCurrent";
  readonly LoadmanagementGroupName?: string;
  readonly MaxAllowedChargingCurrent?: number;
  readonly MaxDynamicCurrent?: number;
  readonly MaxLoadmanagementGroupCurrent?: number;
  readonly MaxStationCurrent?: number;
  readonly MinStationCurrent?: number;
  readonly RSSI?: number;
  readonly State?:
    | "Booting"
    | "ReadyNoCarConnected"
    | "ReadyCarConnected"
    | "StartedWaitForCar"
    | "Charging"
    | "Installation"
    | "Authorize"
    | "Offline";
  readonly ValueDate?: string;
}

/** Api container for the charging station history. */
export interface PicoChargingHistoryData {
  readonly Duration?: number;
  readonly EnergyUsed?: number;
  readonly StartTime?: string;
  readonly TransactionStopReason?:
    | "Unknown"
    | "CarDisconnected"
    | "RemoteStop"
    | "ErrorStop"
    | "InstallationMode"
    | "CableError"
    | "DiodeError"
    | "RcdError"
    | "OverloadError";
}

/** DTO for the pico loadmanagement group. */
export interface PicoLoadmanagementGroupDto {
  readonly Id?: string;
  readonly MaxCurrent?: number;
  readonly Name?: string;
  readonly NumberOfStations?: number;
}

/** DTO for the pico charging station settings. */
export interface PicoSettingsDto {
  readonly AuthenticationType?: "None" | "Backend";
  readonly CarIdDetection?: boolean;
  readonly DisplayBrightness?: string;
  readonly DnsName?: string;
  readonly FixCableLockEnable?: boolean;
  readonly IdleImageUrl?: string;
  readonly InternalIp?: string;
  readonly LoadmanagementGroupId?: string;
  readonly MaxCurrent?: number;
  readonly MinCurrent?: number;
  readonly ModbusTcp?: boolean;
  readonly Name?: string;
  readonly SerialNumber?: string;
}

/** Container class for the realtime API registration. */
export interface RegisterRealtimeApiData {
  readonly ApiUrl?: string;
  readonly BasicAuthPassword?: string;
  readonly BasicAuthUsername?: string;
  readonly Id?: string;
  readonly MeterId?: string;
  readonly RegistrationType?: "Disabled" | "SingleMeterRegistration" | "UserRegistration";
  readonly SerialNumber?: string;
}

/** The configuration for a phase switch. */
export interface SwitchConfigurationContainer {
  readonly CanSwitchOff?: boolean;
  readonly Number?: number;
}

/** API container class for the meter configuration. */
export interface SmartMeDeviceConfigurationContainer {
  readonly DeviceEncryptionKey?: string;
  readonly DevicePinCode?: string;
  readonly DnsUpdateState?: "NoUpdate" | "DnsUpdatePublicIp" | "DnsUpdateInternalIp";
  readonly EnableModbusTcp?: boolean;
  readonly Id?: string;
  readonly InputConfiguration?: readonly InputConfigurationContainer[];
  readonly OutputConfiguration?: readonly OutputConfigurationContainer[];
  readonly ShowReactiveEnergy?: boolean;
  readonly SwitchConfiguration?: readonly SwitchConfigurationContainer[];
  readonly UploadInterval?: string;
}

/** Container data for the sub user. */
export interface SubUserData {
  readonly AccessEndDate?: string;
  readonly AccessTimeStartDate?: string;
  readonly Email?: string;
  readonly Id?: string;
  readonly NewPassword?: string;
  readonly PermissionLevel?: "SelectedFolderAndSubfoldersMeters" | "SelectedFolderOnly";
  readonly Username?: string;
}

/** Container class for the user web API. */
export interface User {
  readonly ChildUsers?: readonly User[];
  readonly Email?: string;
  readonly Id?: number;
  readonly IdAsString?: string;
  readonly IsAdmin?: boolean;
  readonly Permissions?: readonly string[];
  readonly Username?: string;
}

/** Activates a virtual meter. */
export interface VMeterToActivate {
  readonly SerialNumber?: string;
}

/** Deactivates a virtual meter. */
export interface VMeterToDeactivate {
  readonly ID?: string;
}

/** API container for a single device value. */
export interface ValueData {
  readonly Obis?: string;
  readonly Value?: number;
}

/** API container for meter values. */
export interface ValuesData {
  readonly Date?: string;
  readonly DeviceId?: string;
  readonly Values?: readonly ValueData[];
}

/** A single virtual tariff. */
export interface VirtualTariff {
  readonly Factor?: number;
  readonly Id?: string;
  readonly Name?: string;
  readonly Type?: "Battery" | "Solar" | "Normal";
  readonly Unit?: string;
  readonly Value?: number;
}

/** Container class for virtual tariff consumption. */
export interface VirtualTariffConsumptionData {
  readonly Consumption?: number;
  readonly Currency?: string;
  readonly Name?: string;
  readonly Price?: number;
  readonly TariffType?: "Battery" | "Solar" | "Normal";
}

/** Virtual tariffs of a folder. */
export interface VirtualTariffsOfFolder {
  readonly Date?: string;
  readonly FolderId?: string;
  readonly Name?: string;
  readonly VirtualTariffs?: readonly VirtualTariff[];
}
