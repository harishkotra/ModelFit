/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ModelEntry, DeviceSpecs, CompatibilityResult, QuantizationLevel } from '../types';

/**
 * Attempts to parse the parameter size of a model in Billions (B).
 * E.g., "llama-3-8b" -> 8, "deepseek-r1-distill-qwen-1.5b" -> 1.5, "smollm-135m" -> 0.135
 */
export function extractParameterSize(id: string, name?: string): number | undefined {
  const searchStr = `${id} ${name || ''}`.toLowerCase();

  // Regex to match patterns like "8b", "72b", "1.5b", "0.5b", "175b"
  // Also catches "8 b", "1.5B"
  const billionRegex = /(?:^|[^a-zA-Z0-9])([0-9]+(?:\.[0-9]+)?)\s*(?:b|billi?o?n?s?)(?:[^a-zA-Z0-9]|$)/i;
  
  // Regex to match patterns like "135m", "350m" (Millions, which we divide by 1000 to get Billions)
  const millionRegex = /(?:^|[^a-zA-Z0-9])([0-9]+(?:\.[0-9]+)?)\s*(?:m|milli?o?n?s?)(?:[^a-zA-Z0-9]|$)/i;

  let match = searchStr.match(billionRegex);
  if (match) {
    const val = parseFloat(match[1]);
    if (val > 0 && val < 1000) { // Safety boundaries (1000B is max expectable params)
      return val;
    }
  }

  match = searchStr.match(millionRegex);
  if (match) {
    const val = parseFloat(match[1]);
    if (val > 0) {
      return parseFloat((val / 1000).toFixed(4));
    }
  }

  // Common fallbacks for models without explicit names in their IDs
  if (searchStr.includes('llama-3') || searchStr.includes('llama3')) {
    if (searchStr.includes('70b')) return 70;
    if (searchStr.includes('8b')) return 8;
    return 8; // default to 8B
  }
  if (searchStr.includes('mistral') || searchStr.includes('mixtral')) {
    if (searchStr.includes('8x7b')) return 47; // Mixtral 8x7B (approx active/total)
    if (searchStr.includes('8x22b')) return 141; // Mixtral 8x22B
    return 7; // default Mistral is 7B
  }
  if (searchStr.includes('gemma')) {
    if (searchStr.includes('2b')) return 2;
    if (searchStr.includes('7b')) return 7;
    if (searchStr.includes('9b')) return 9;
    if (searchStr.includes('27b')) return 27;
    return 7;
  }
  if (searchStr.includes('phi-3') || searchStr.includes('phi3')) {
    if (searchStr.includes('mini')) return 3.8;
    if (searchStr.includes('small')) return 7;
    if (searchStr.includes('medium')) return 14;
    return 3.8;
  }
  if (searchStr.includes('qwen')) {
    if (searchStr.includes('0.5b')) return 0.5;
    if (searchStr.includes('1.5b')) return 1.5;
    if (searchStr.includes('7b')) return 7;
    if (searchStr.includes('14b')) return 14;
    if (searchStr.includes('32b')) return 32;
    if (searchStr.includes('72b')) return 72;
    return 7;
  }
  if (searchStr.includes('deepseek-r1') || searchStr.includes('deepseek-v3')) {
    if (searchStr.includes('1.5b')) return 1.5;
    if (searchStr.includes('7b') || searchStr.includes('7b')) return 7;
    if (searchStr.includes('8b')) return 8;
    if (searchStr.includes('14b')) return 14;
    if (searchStr.includes('32b')) return 32;
    if (searchStr.includes('70b')) return 70;
    return 671; // DeepSeek full V3/R1 is 671B!
  }

  // If the model is from a known local-only context, let's provide a generic default of 7B
  return undefined;
}

/**
 * Estimates the model size in Gigabytes (GB) based on parameters and quantization.
 */
export function estimateModelSize(params: number, level: QuantizationLevel): number {
  const multipliers = {
    q4: 0.55,   // ~4 bits per weight
    q8: 1.05,   // ~8 bits per weight
    fp16: 2.05  // 16 bits per weight (unquantized)
  };
  const multiplier = multipliers[level];
  // CPU/Context overhead is around 0.15GB for small models, 0.4GB for medium/large models
  const overhead = params < 1 ? 0.15 : 0.4;
  return parseFloat((params * multiplier + overhead).toFixed(2));
}

/**
 * Calculates model compatibility with user system configuration
 */
export function evaluateCompatibility(
  model: ModelEntry,
  specs: DeviceSpecs,
  quant: QuantizationLevel
): CompatibilityResult {
  // 1. Check if model is cloud/API only
  // If open_weights is explicitly false or undefined (and provider is an API supplier)
  const isCloudProvider = ['openai', 'anthropic', 'google-cloud', 'groq', 'deepseek', 'cohere', 'perplexity', 'together', 'openrouter', 'mistral-api'].includes(model.id.split('/')[0] || '');
  
  if (model.open_weights === false || (!model.open_weights && isCloudProvider)) {
    return {
      isCompatible: true,
      status: 'cloud',
      vramRequired: 0,
      ramRequired: 0,
      webGpuRunnable: false,
      explanation: 'Cloud API: This model runs entirely on the provider\'s remote cloud servers. It requires an active internet connection and API credentials, using 0% of your device\'s local RAM and GPU.'
    };
  }

  // 2. Open Weights / Local-Capable Model
  const params = model.parsedParams || extractParameterSize(model.id, model.name);
  if (!params) {
    // If we can't detect parameter count and it's flagged open-weights,
    // let's assume a standard 7B model for compatibility checks
    const defaultParams = 7;
    const estSize = estimateModelSize(defaultParams, quant);
    return {
      isCompatible: specs.ram >= estSize + 1,
      status: specs.ram >= estSize + 1 ? 'partial' : 'heavy',
      vramRequired: estSize,
      ramRequired: estSize,
      webGpuRunnable: specs.webGpuSupported && estSize <= 2.5,
      explanation: `Estimated compatibility based on a standard 7B footprint (~${estSize} GB). The exact parameters were not found in the model metadata.`
    };
  }

  // Calculated size of model weights
  const modelSizeGB = estimateModelSize(params, quant);

  // Check if WebGPU in-browser runnable (usually < 3.5GB to fit in browser safety thresholds)
  const webGpuRunnable = specs.webGpuSupported && modelSizeGB <= 3.0;

  // SYSTEM ARCHITECTURE DEPENDENT CHECKERS:
  
  // A. macOS Unified Memory Apple Silicon
  if (specs.os === 'macos-silicon') {
    // Apple Silicon shares RAM as VRAM. macOS allocates up to 75% of total system memory to GPU.
    const maxAllocatableMem = specs.ram * 0.75;
    
    if (modelSizeGB <= maxAllocatableMem) {
      return {
        isCompatible: true,
        status: 'smooth',
        vramRequired: modelSizeGB,
        ramRequired: modelSizeGB,
        webGpuRunnable,
        explanation: `⚡ Perfect Fit! On your Apple Silicon Mac, system RAM and GPU memory are unified. This model (~${modelSizeGB} GB) fits entirely within your GPU limit (${maxAllocatableMem.toFixed(1)} GB out of ${specs.ram} GB total), promising buttery-smooth local execution.`
      };
    } else if (modelSizeGB <= specs.ram - 1.5) { // Need at least 1.5GB overhead for OS
      return {
        isCompatible: true,
        status: 'partial',
        vramRequired: maxAllocatableMem,
        ramRequired: modelSizeGB,
        webGpuRunnable,
        explanation: `⚠️ Run with CPU Offloading: The model (~${modelSizeGB} GB) is larger than the secure GPU allocation cap (${maxAllocatableMem.toFixed(1)} GB), but fits inside your available system RAM (${specs.ram} GB). It will run, but macOS will offload layers to the CPU, which slows down generation speed.`
      };
    } else {
      return {
        isCompatible: false,
        status: 'heavy',
        vramRequired: modelSizeGB,
        ramRequired: modelSizeGB,
        webGpuRunnable: false,
        explanation: `❌ Too Heavy: The model footprint (~${modelSizeGB} GB) exceeds your complete system memory (${specs.ram} GB). Running this local model would cause extreme lag/disk swapping (spinning beachball) and eventually crash your terminal/app.`
      };
    }
  }

  // B. PCs with Dedicated GPUS (e.g. NVIDIA or AMD)
  if (specs.gpuType === 'nvidia' || specs.gpuType === 'amd') {
    if (modelSizeGB <= specs.vram) {
      return {
        isCompatible: true,
        status: 'smooth',
        vramRequired: modelSizeGB,
        ramRequired: 0.5, // minimal CPU overhead
        webGpuRunnable,
        explanation: `⚡ GPU Accelerated! Fits completely inside your dedicated high-speed GPU VRAM (${specs.vram} GB). Running this model via Ollama / Llama.cpp will achieve blazing-fast tokens-per-second, keeping your CPU cold.`
      };
    } else if (modelSizeGB <= specs.vram + specs.ram - 2.0) { // Pooling (Layer offloading)
      return {
        isCompatible: true,
        status: 'partial',
        vramRequired: specs.vram,
        ramRequired: modelSizeGB - specs.vram + 0.5, 
        webGpuRunnable,
        explanation: `⚠️ Hybrid GPU+CPU Mode: The model (~${modelSizeGB} GB) exceeds your dedicated GPU VRAM (${specs.vram} GB) but fits in your pooled RAM + VRAM. Layers will be split: some run super fast on the GPU, while others run slower on the CPU. Good option for moderate speeds.`
      };
    } else {
      return {
        isCompatible: false,
        status: 'heavy',
        vramRequired: specs.vram,
        ramRequired: modelSizeGB,
        webGpuRunnable: false,
        explanation: `❌ Out of Memory: Footprint (~${modelSizeGB} GB) exceeds your pooled RAM + VRAM (${specs.ram + specs.vram} GB) with OS overhead. Running it locally will lock up your system.`
      };
    }
  }

  // C. CPU-Only or Integrated Graphics (Intel GPU, general PCs, Mobile)
  const isMobile = specs.os === 'ios' || specs.os === 'android';
  const osSafetyOverhead = isMobile ? 1.5 : 2.5; // mobile has stricter browser allocation limits
  const availMem = specs.ram - osSafetyOverhead;

  if (modelSizeGB <= availMem) {
    return {
      isCompatible: true,
      status: 'partial',
      vramRequired: 0,
      ramRequired: modelSizeGB,
      webGpuRunnable,
      explanation: isMobile 
        ? `📱 Compatible but slow: Fits inside your mobile system memory, but without WebGPU running or dedicated desktop RAM architectures, it will consume high battery and run very slowly.`
        : `⚙️ CPU-Only Execution: The model (~${modelSizeGB} GB) fits inside your system RAM, but since you lack a dedicated graphics card (or have Integrated Intel/AMD), execution will rely entirely on your CPU cores (${specs.cpuCores}). Speeds will be heavy/slow, but it's usable.`
    };
  } else {
    return {
      isCompatible: false,
      status: 'heavy',
      vramRequired: 0,
      ramRequired: modelSizeGB,
      webGpuRunnable: false,
      explanation: `❌ Insufficient Hardware: Running locally requires ~${modelSizeGB} GB RAM, which is more than your system has available after operating system overhead (${specs.ram} GB total).`
    };
  }
}
