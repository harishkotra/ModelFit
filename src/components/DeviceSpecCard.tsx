/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DeviceSpecs } from '../types';
import { osLabels, gpuLabels } from '../utils/hardware';
import { Monitor, Cpu, ShieldAlert, CheckCircle, RefreshCw, CpuIcon } from 'lucide-react';

interface DeviceSpecCardProps {
  specs: DeviceSpecs;
  setSpecs: React.Dispatch<React.SetStateAction<DeviceSpecs>>;
  onRedetect: () => void;
}

const PRESETS = [
  {
    name: 'Standard Laptop (8GB)',
    specs: {
      ram: 8,
      vram: 2,
      gpuType: 'intel' as const,
      gpuName: 'Intel Iris Xe Graphics',
      os: 'windows' as const,
      webGpuSupported: true,
      cpuCores: 8
    }
  },
  {
    name: 'Gaming Rig (RTX 4070)',
    specs: {
      ram: 16,
      vram: 12,
      gpuType: 'nvidia' as const,
      gpuName: 'NVIDIA GeForce RTX 4070',
      os: 'windows' as const,
      webGpuSupported: true,
      cpuCores: 12
    }
  },
  {
    name: 'MacBook Pro (M3 - 18GB)',
    specs: {
      ram: 18,
      vram: 14,
      gpuType: 'apple' as const,
      gpuName: 'Apple M3 Pro GPU',
      os: 'macos-silicon' as const,
      webGpuSupported: true,
      cpuCores: 11
    }
  },
  {
    name: 'AI Workstation (Dual GPUs)',
    specs: {
      ram: 64,
      vram: 24,
      gpuType: 'nvidia' as const,
      gpuName: 'NVIDIA GeForce RTX 4090',
      os: 'linux' as const,
      webGpuSupported: true,
      cpuCores: 24
    }
  },
  {
    name: 'Mobile Phone',
    specs: {
      ram: 6,
      vram: 1,
      gpuType: 'unknown' as const,
      gpuName: 'Mobile Integrated GPU',
      os: 'android' as const,
      webGpuSupported: false,
      cpuCores: 8
    }
  }
];

export default function DeviceSpecCard({ specs, setSpecs, onRedetect }: DeviceSpecCardProps) {
  
  const handleRamChange = (val: number) => {
    setSpecs(prev => {
      // If Apple unified silicon, auto sync VRAM estimation to 75% of RAM
      const nextRam = val;
      const nextVram = prev.gpuType === 'apple' ? Math.round(nextRam * 0.75) : prev.vram;
      return { ...prev, ram: nextRam, vram: nextVram };
    });
  };

  const handleVramChange = (val: number) => {
    setSpecs(prev => ({
      ...prev,
      vram: prev.gpuType === 'apple' ? Math.round(prev.ram * 0.75) : val
    }));
  };

  const handleGpuTypeChange = (type: DeviceSpecs['gpuType']) => {
    setSpecs(prev => {
      const nextVram = type === 'apple' ? Math.round(prev.ram * 0.75) : (type === 'none' || type === 'intel' ? 2 : 8);
      let nextGpuName = prev.gpuName;
      if (type === 'apple') nextGpuName = 'Apple Silicon Unified GPU';
      if (type === 'nvidia') nextGpuName = 'NVIDIA GeForce RTX Series';
      if (type === 'amd') nextGpuName = 'AMD Radeon RX Series';
      if (type === 'intel') nextGpuName = 'Intel Iris Xe Graphics';
      if (type === 'none') nextGpuName = 'CPU Integrated Graphics';
      
      let nextOs = prev.os;
      if (type === 'apple' && prev.os !== 'macos-silicon') nextOs = 'macos-silicon';
      if (type !== 'apple' && prev.os === 'macos-silicon') nextOs = 'windows';

      return {
        ...prev,
        gpuType: type,
        vram: nextVram,
        gpuName: nextGpuName,
        os: nextOs
      };
    });
  };

  const calculateGrade = () => {
    let score = 0;
    if (specs.ram >= 64) score += 40;
    else if (specs.ram >= 32) score += 30;
    else if (specs.ram >= 16) score += 20;
    else if (specs.ram >= 8) score += 10;

    if (specs.gpuType === 'nvidia') {
      score += 30 + Math.min(specs.vram, 24);
    } else if (specs.gpuType === 'apple') {
      score += 25 + Math.min(specs.vram * 0.8, 20);
    } else if (specs.gpuType === 'amd') {
      score += 20 + Math.min(specs.vram * 0.6, 12);
    } else {
      score += 5;
    }

    if (specs.webGpuSupported) score += 15;

    if (score >= 80) return { grade: 'S-Tier', color: 'text-emerald-700 bg-emerald-50 border-emerald-100' };
    if (score >= 60) return { grade: 'A-Grade', color: 'text-indigo-700 bg-indigo-50 border-indigo-100' };
    if (score >= 40) return { grade: 'B-Grade', color: 'text-blue-700 bg-blue-50 border-blue-100' };
    if (score >= 20) return { grade: 'C-Grade', color: 'text-amber-800 bg-amber-50 border-amber-100' };
    return { grade: 'D-Grade', color: 'text-red-700 bg-red-50 border-red-100' };
  };

  const gradeInfo = calculateGrade();

  return (
    <div id="device-spec-card" className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden">
      {/* Visual background lights */}
      <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/[0.03] blur-3xl rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-36 h-36 bg-indigo-500/[0.03] blur-3xl rounded-full pointer-events-none" />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-5 relative z-10">
        <div>
          <span className="text-xs uppercase font-mono tracking-wider text-indigo-600 font-semibold mb-1 block">Hardware Diagnostic</span>
          <h2 className="text-xl font-sans font-bold text-slate-900 flex items-center gap-2">
            <Monitor className="w-5 h-5 text-indigo-600" />
            Your Device Configuration
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className={`px-3 py-1.5 rounded-full border text-xs font-mono font-bold flex items-center gap-1.5 ${gradeInfo.color}`}>
            <Cpu className="w-3.5 h-3.5" />
            {gradeInfo.grade}
          </div>
          <button
            onClick={onRedetect}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-all text-xs font-mono font-semibold border-none flex items-center gap-1.5 cursor-pointer"
            title="Sparsely redetect using browser APIs"
          >
            <RefreshCw className="w-3 h-3 hover:rotate-180 transition-transform duration-500" />
            Auto-Detect
          </button>
        </div>
      </div>

      {/* Preset Swapper */}
      <div className="mb-6 relative z-10">
        <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">Simulate Other Configurations</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
          {PRESETS.map((preset) => {
            const isSelected = specs.ram === preset.specs.ram && 
                               specs.vram === preset.specs.vram && 
                               specs.gpuType === preset.specs.gpuType &&
                               specs.os === preset.specs.os;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => setSpecs(preset.specs)}
                className={`text-left px-3 py-2 rounded-xl text-xs transition-all border font-sans cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-sm font-semibold'
                    : 'bg-slate-50/55 hover:bg-slate-100/80 border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
        {/* Left Side: System Sliders */}
        <div className="space-y-5">
          {/* System RAM */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-sm font-sans font-medium text-slate-700">System Memory (RAM)</span>
              <span className="text-sm font-mono font-bold text-indigo-600">{specs.ram} GB</span>
            </div>
            <input
              type="range"
              min="4"
              max="128"
              step="4"
              value={specs.ram}
              onChange={(e) => handleRamChange(parseInt(e.target.value))}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 outline-none"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
              <span>(4GB Mobile)</span>
              <span>16GB</span>
              <span>32GB</span>
              <span>64GB</span>
              <span>(128GB Pro)</span>
            </div>
          </div>

          {/* VRAM (if non-Apple) */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-sm font-sans font-medium text-slate-700 flex items-center gap-1.5">
                Graphics Memory (VRAM)
                {specs.gpuType === 'apple' && (
                  <span className="text-[10px] bg-indigo-100 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded-full uppercase font-mono font-bold">Unified</span>
                )}
              </span>
              <span className="text-sm font-mono font-bold text-indigo-600">
                {specs.gpuType === 'apple' ? `${specs.vram} GB (Shared)` : `${specs.vram} GB`}
              </span>
            </div>
            {specs.gpuType === 'apple' ? (
              <div className="bg-slate-50 p-3 rounded-lg text-xs font-sans text-slate-500 border border-slate-100">
                Unified Memory Architecture detected. macOS dynamically manages allocation, supporting up to 75% of your system RAM (~{specs.vram} GB) for GPU-only weights.
              </div>
            ) : (
              <>
                <input
                  type="range"
                  min="0"
                  max="48"
                  step="2"
                  value={specs.vram}
                  onChange={(e) => handleVramChange(parseInt(e.target.value))}
                  disabled={specs.gpuType === 'none'}
                  className={`w-full h-1.5 rounded-lg appearance-none outline-none ${
                    specs.gpuType === 'none' ? 'bg-slate-200 cursor-not-allowed opacity-50' : 'bg-slate-200 cursor-pointer accent-indigo-600'
                  }`}
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
                  <span>(0GB CPU)</span>
                  <span>4GB</span>
                  <span>8GB (Ideal)</span>
                  <span>16GB</span>
                  <span>24GB (Ultra)</span>
                  <span>(48GB Workstation)</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Side: Selectors & Spec Tags */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {/* Operating System */}
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">Operating System</label>
              <select
                value={specs.os}
                onChange={(e) => setSpecs(prev => ({ ...prev, os: e.target.value as DeviceSpecs['os'] }))}
                className="w-full bg-white border border-slate-200 text-slate-800 text-xs px-3 py-2 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none cursor-pointer"
              >
                {Object.entries(osLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>

            {/* GPU brand */}
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">GPU Family</label>
              <select
                value={specs.gpuType}
                onChange={(e) => handleGpuTypeChange(e.target.value as DeviceSpecs['gpuType'])}
                className="w-full bg-white border border-slate-200 text-slate-800 text-xs px-3 py-2 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none cursor-pointer"
              >
                {Object.entries(gpuLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Stats Tags */}
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 grid grid-cols-2 md:grid-cols-3 gap-3">
            {/* WebGPU Indicator */}
            <div className="flex items-center gap-2">
              {specs.webGpuSupported ? (
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <div>
                <p className="text-[10px] font-mono text-slate-400 uppercase leading-none">WebGPU Status</p>
                <p className="text-xs font-sans font-semibold text-slate-800 leading-normal">
                  {specs.webGpuSupported ? 'Supported ✨' : 'Unavailable'}
                </p>
              </div>
            </div>

            {/* Processor Core count */}
            <div className="flex items-center gap-2">
              <CpuIcon className="w-4 h-4 text-indigo-650 shrink-0" />
              <div>
                <p className="text-[10px] font-mono text-slate-400 uppercase leading-none">CPU Cores</p>
                <p className="text-xs font-sans font-semibold text-slate-800 leading-normal">{specs.cpuCores} Cores</p>
              </div>
            </div>

            {/* Unmasked GPU String */}
            <div className="col-span-2 md:col-span-1 flex items-center gap-2 border-t md:border-t-0 md:border-l border-slate-200 pt-2 md:pt-0 md:pl-2">
              <div>
                <p className="text-[10px] font-mono text-slate-400 uppercase leading-none">Detected GPU Card</p>
                <p className="text-[11px] font-sans font-semibold text-slate-700 leading-normal truncate max-w-[150px]" title={specs.gpuName}>
                  {specs.gpuName.replace('Intel(R)', '').replace('UHD Graphics', '').trim()}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
