/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ModelPricing {
  input?: number;
  output?: number;
  reasoning?: number;
  cache_read?: number;
}

export interface ModelLimit {
  context?: number;
  input?: number;
  output?: number;
}

export interface ModelFeatures {
  attachments?: boolean;
  reasoning?: boolean;
  tool_call?: boolean;
  structured_output?: boolean;
  temperature?: boolean;
}

export interface ModelEntry {
  id: string;
  name?: string;
  pricing?: ModelPricing;
  limit?: ModelLimit;
  modalities?: string[];
  features?: ModelFeatures;
  knowledge_cutoff?: string;
  release_date?: string;
  last_updated?: string;
  open_weights?: boolean;
  
  // Custom parsed/calculated fields for our app
  parsedParams?: number;       // in Billions (e.g., 8B -> 8)
  estimatedSizes?: {
    q4: number;               // GB
    q8: number;               // GB
    fp16: number;             // GB
  };
}

export interface ProviderEntry {
  id: string;
  name: string;
  website?: string;
  apiBaseUrl?: string;
  aiSdk?: Record<string, unknown>;
  models: Record<string, ModelEntry>;
}

export type DirectoryData = Record<string, ProviderEntry>;

export interface DeviceSpecs {
  ram: number;             // System RAM in GB
  vram: number;            // GPU VRAM in GB
  gpuType: 'apple' | 'nvidia' | 'amd' | 'intel' | 'unknown' | 'none';
  gpuName: string;
  os: 'windows' | 'macos-silicon' | 'macos-intel' | 'linux' | 'ios' | 'android' | 'unknown';
  webGpuSupported: boolean;
  cpuCores: number;
}

export type QuantizationLevel = 'q4' | 'q8' | 'fp16';

export interface CompatibilityResult {
  isCompatible: boolean;
  status: 'smooth' | 'partial' | 'heavy' | 'cloud' | 'unsupported';
  vramRequired: number;
  ramRequired: number;
  webGpuRunnable: boolean;
  explanation: string;
}
