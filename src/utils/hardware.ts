/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DeviceSpecs } from '../types';

export function detectDeviceSpecs(): DeviceSpecs {
  if (typeof window === 'undefined') {
    return {
      ram: 8,
      vram: 4,
      gpuType: 'unknown',
      gpuName: 'Server Environment',
      os: 'unknown',
      webGpuSupported: false,
      cpuCores: 4
    };
  }

  // 1. Detect RAM (capped at 8 initially by browser, can be edited)
  let ram = 8;
  if ('deviceMemory' in navigator) {
    ram = (navigator as any).deviceMemory || 8;
  }

  // 2. Detect CPU cores
  let cpuCores = 4;
  if ('hardwareConcurrency' in navigator) {
    cpuCores = navigator.hardwareConcurrency || 4;
  }

  // 3. Detect GPU and WebGL renderer
  let gpuName = 'Standard Integrated Graphics';
  let gpuType: DeviceSpecs['gpuType'] = 'unknown';
  
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as any;
    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        if (renderer) {
          gpuName = renderer;
        }
      }
    }
  } catch (e) {
    console.warn('WebGL support check failed:', e);
  }

  const normalizedGpu = gpuName.toLowerCase();
  if (normalizedGpu.includes('nvidia') || normalizedGpu.includes('geforce') || normalizedGpu.includes('rtx') || normalizedGpu.includes('quadro')) {
    gpuType = 'nvidia';
  } else if (normalizedGpu.includes('apple') || normalizedGpu.includes('m1') || normalizedGpu.includes('m2') || normalizedGpu.includes('m3') || normalizedGpu.includes('m4')) {
    gpuType = 'apple';
  } else if (normalizedGpu.includes('amd') || normalizedGpu.includes('radeon') || normalizedGpu.includes('unmasked renderer')) {
    gpuType = 'amd';
  } else if (normalizedGpu.includes('intel') || normalizedGpu.includes('hd graphics') || normalizedGpu.includes('iris') || normalizedGpu.includes('arc')) {
    gpuType = 'intel';
  }

  // 4. Estimate VRAM based on detected GPU
  let vram = 4; // default guess
  if (gpuType === 'apple') {
    vram = Math.round(ram * 0.75);
  } else if (gpuType === 'nvidia') {
    if (normalizedGpu.includes('4090') || normalizedGpu.includes('3090') || normalizedGpu.includes('a100') || normalizedGpu.includes('h100') || normalizedGpu.includes('a6000')) {
      vram = 24;
    } else if (normalizedGpu.includes('4080') || normalizedGpu.includes('3080') || normalizedGpu.includes('a5000')) {
      vram = 16;
    } else if (normalizedGpu.includes('4070') || normalizedGpu.includes('3070') || normalizedGpu.includes('3060') || normalizedGpu.includes('a4000')) {
      vram = 12;
    } else {
      vram = 8;
    }
  } else if (gpuType === 'amd') {
    if (normalizedGpu.includes('7900') || normalizedGpu.includes('6900')) {
      vram = 16;
    } else if (normalizedGpu.includes('7800') || normalizedGpu.includes('6800') || normalizedGpu.includes('5700')) {
      vram = 12;
    } else {
      vram = 8;
    }
  } else if (gpuType === 'intel') {
    vram = 2;
  }

  // Smart RAM upgrades based on hardware tier (overcoming browser 8GB fingerprinting caps)
  if (ram === 8) {
    if (gpuType === 'nvidia') {
      if (vram >= 24) ram = 64;
      else if (vram >= 12) ram = 32;
      else ram = 16;
    } else if (gpuType === 'apple') {
      if (cpuCores >= 12) ram = 36;
      else if (cpuCores >= 10) ram = 18;
      else ram = 16;
    } else if (gpuType === 'amd' && vram >= 12) {
      ram = 32;
    } else if (cpuCores >= 12) {
      ram = 32;
    } else if (cpuCores >= 8) {
      ram = 16;
    }
  }

  // Adjust Apple Unified memory estimate after smart RAM increase
  if (gpuType === 'apple') {
    vram = Math.round(ram * 0.75);
  }

  // 5. Detect OS
  let os: DeviceSpecs['os'] = 'unknown';
  const ua = navigator.userAgent.toLowerCase();
  
  if (ua.includes('win')) {
    os = 'windows';
  } else if (ua.includes('mac')) {
    if (gpuType === 'apple' || ua.includes('arm64') || (navigator as any).platform === 'MacIntel' && navigator.maxTouchPoints > 1) {
      os = 'macos-silicon';
    } else {
      os = 'macos-intel';
    }
  } else if (ua.includes('linux')) {
    os = 'linux';
  } else if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) {
    os = 'ios';
  } else if (ua.includes('android')) {
    os = 'android';
  }

  // 6. Check WebGPU Support
  const webGpuSupported = 'gpu' in navigator;

  return {
    ram,
    vram,
    gpuType,
    gpuName: gpuName !== 'Unknown GPU' ? gpuName : (gpuType === 'apple' ? 'Apple Silicon GPU' : 'Integrated Graphics'),
    os,
    webGpuSupported,
    cpuCores
  };
}

/**
 * Asynchronously checks WebGPU adapter information and queries adapter limits
 * to deliver ultra-precise machine information.
 */
export async function detectDeviceSpecsAsync(currentSpecs: DeviceSpecs): Promise<DeviceSpecs> {
  if (typeof window === 'undefined' || !('gpu' in navigator)) {
    return currentSpecs;
  }

  try {
    const adapter = await (navigator as any).gpu.requestAdapter();
    if (!adapter) return currentSpecs;

    let gpuName = currentSpecs.gpuName;
    let gpuType = currentSpecs.gpuType;
    let ram = currentSpecs.ram;
    let vram = currentSpecs.vram;
    let cpuCores = currentSpecs.cpuCores;

    // Retrieve rich WebGPU Info if supported
    let info = (adapter as any).info;
    if (!info && 'requestAdapterInfo' in adapter) {
      try {
        info = await (adapter as any).requestAdapterInfo();
      } catch (e) {
        console.warn('Could not request WebGPU adapter info:', e);
      }
    }

    if (info) {
      const vendorName = (info.vendor || '').toLowerCase();
      const deviceName = (info.device || info.description || '').toLowerCase();
      
      if (info.device || info.description) {
        gpuName = info.device || info.description;
      }

      // Check adapter vendors
      if (vendorName.includes('nvidia') || deviceName.includes('rtx') || deviceName.includes('nvidia')) {
        gpuType = 'nvidia';
      } else if (vendorName.includes('apple') || deviceName.includes('apple') || deviceName.includes('m1') || deviceName.includes('m2') || deviceName.includes('m3') || deviceName.includes('m4')) {
        gpuType = 'apple';
      } else if (vendorName.includes('amd') || deviceName.includes('radeon') || deviceName.includes('rx ')) {
        gpuType = 'amd';
      } else if (vendorName.includes('intel') || deviceName.includes('iris') || deviceName.includes('arc') || deviceName.includes('xe')) {
        gpuType = 'intel';
      }
    }

    // Examine WebGPU limits to deduce hardware capacity
    const limits = adapter.limits;
    if (limits) {
      const maxBindingSize = limits.maxStorageBufferBindingSize || 0;
      const parsedGpuName = gpuName.toLowerCase();

      // Desktop performance tiers
      if (maxBindingSize > 2147483648) { // > 2GB Max Storage Binding (typically RTX 4080/4090, heavy weights)
        if (gpuType === 'nvidia') {
          vram = parsedGpuName.includes('4090') || parsedGpuName.includes('3090') ? 24 : 16;
          ram = Math.max(ram, 32);
        } else if (gpuType === 'apple') {
          ram = Math.max(ram, 36);
          vram = Math.round(ram * 0.75);
        } else if (gpuType === 'amd') {
          vram = 16;
          ram = Math.max(ram, 32);
        }
      } else if (maxBindingSize > 1073741824) { // > 1GB
        if (gpuType === 'nvidia') {
          vram = Math.max(vram, 12);
          ram = Math.max(ram, 16);
        } else if (gpuType === 'apple') {
          ram = Math.max(ram, 18);
          vram = Math.round(ram * 0.75);
        } else if (gpuType === 'amd') {
          vram = Math.max(vram, 12);
          ram = Math.max(ram, 16);
        }
      }
    }

    // Let's also read CPU core count
    if ('hardwareConcurrency' in navigator) {
      cpuCores = navigator.hardwareConcurrency || cpuCores;
    }

    // Double check RAM vs high hardware indicators to offer a realistic fallback
    if (ram === 8) {
      const parsedGpuName = gpuName.toLowerCase();
      if (gpuType === 'nvidia') {
        if (vram >= 16) ram = 32;
        else if (vram >= 12) ram = 16;
        else if (cpuCores >= 12) ram = 32;
        else if (cpuCores >= 8) ram = 16;
      } else if (gpuType === 'apple') {
        if (parsedGpuName.includes('max')) ram = 48;
        else if (parsedGpuName.includes('pro')) ram = 18;
        else if (cpuCores >= 12) ram = 36;
        else if (cpuCores >= 10) ram = 18;
        else if (cpuCores >= 8) ram = 16;
      } else if (gpuType === 'amd') {
        if (vram >= 12) ram = 32;
        else if (cpuCores >= 8) ram = 16;
      } else if (cpuCores >= 12) {
        ram = 32;
      } else if (cpuCores >= 8) {
        ram = 16;
      }
    }

    // Re-adjust Apple uniform memory VRAM
    if (gpuType === 'apple') {
      vram = Math.round(ram * 0.75);
    }

    return {
      ram,
      vram,
      gpuType,
      gpuName: gpuName !== 'Unknown GPU' ? gpuName : (gpuType === 'apple' ? 'Apple Silicon GPU' : 'Integrated Graphics'),
      os: currentSpecs.os,
      webGpuSupported: true,
      cpuCores
    };
  } catch (err) {
    console.warn('Async WebGPU hardware check failed:', err);
    return currentSpecs;
  }
}

// Map OS enum to user friendly labels
export const osLabels: Record<DeviceSpecs['os'], string> = {
  'windows': 'Windows PC',
  'macos-silicon': 'Mac (Apple Silicon M1/M2/M3/M4)',
  'macos-intel': 'Mac (Intel CPU)',
  'linux': 'Linux',
  'ios': 'iOS (iPhone/iPad)',
  'android': 'Android Device',
  'unknown': 'Unknown OS'
};

// Map GPU Type to user friendly labels
export const gpuLabels: Record<DeviceSpecs['gpuType'], string> = {
  'apple': 'Apple Silicon Unified GPU',
  'nvidia': 'NVIDIA GeForce/RTX Dedicated GPU',
  'amd': 'AMD Radeon Dedicated GPU',
  'intel': 'Intel Core Integrated/Arc Graphics',
  'unknown': 'Generic/Other GPU',
  'none': 'No Dedicated GPU (CPU Only)'
};
