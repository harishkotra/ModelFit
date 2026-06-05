/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ModelEntry, DeviceSpecs, QuantizationLevel } from '../types';
import { evaluateCompatibility, estimateModelSize, extractParameterSize } from '../utils/parser';
import { Server, Cpu, HardDrive, AlertTriangle, Zap, Thermometer, VolumeX } from 'lucide-react';

interface MemoryVisualizerProps {
  model: ModelEntry;
  specs: DeviceSpecs;
  quant: QuantizationLevel;
}

export default function MemoryVisualizer({ model, specs, quant }: MemoryVisualizerProps) {
  const result = evaluateCompatibility(model, specs, quant);
  const params = model.parsedParams || extractParameterSize(model.id, model.name) || 7;
  const modelSizeGB = estimateModelSize(params, quant);

  const getPercentage = (value: number, max: number) => {
    if (max <= 0) return 0;
    return Math.min(Math.round((value / max) * 100), 100);
  };

  const isApple = specs.gpuType === 'apple';
  
  // Calculate specific segment fills
  let vramFill = 0;
  let ramFill = 0;
  let statusColor = 'bg-indigo-600';
  let bannerColor = 'bg-indigo-50 border-indigo-100 text-indigo-800';
  let speedText = 'Blazing Fast local run (GPU Dedicated)';
  let speedEst = '45 t/s';
  let thermalStrain = 'Quiet / Chill ❄️';

  if (result.status === 'smooth') {
    statusColor = 'bg-emerald-500';
    bannerColor = 'bg-emerald-50 border-emerald-100 text-emerald-800';
    vramFill = getPercentage(modelSizeGB, specs.vram);
    ramFill = isApple ? getPercentage(modelSizeGB, specs.ram) : 2; // minimal on CPU/RAM
    speedEst = isApple ? '25-35 t/s' : '45-65 t/s';
    speedText = isApple ? 'Smooth Apple Unified graphics' : 'Full GPU Accelerator speeds';
    thermalStrain = isApple ? 'Silent running 🤫' : 'Warm / Normal Fans 🍃';
  } else if (result.status === 'partial') {
    statusColor = 'bg-amber-500';
    bannerColor = 'bg-amber-55 border-amber-100 text-amber-800';
    if (isApple) {
      ramFill = getPercentage(modelSizeGB, specs.ram);
      vramFill = getPercentage(specs.ram * 0.75, specs.ram * 0.75); // maxed
      speedEst = '8-14 t/s';
      speedText = 'Mixed CPU memory spill (Slight swapping)';
    } else {
      vramFill = 100; // maxed out VRAM
      const leftover = modelSizeGB - specs.vram;
      ramFill = getPercentage(leftover, specs.ram);
      speedEst = specs.gpuType === 'intel' || specs.gpuType === 'none' ? '3-6 t/s' : '5-12 t/s';
      speedText = specs.gpuType === 'intel' || specs.gpuType === 'none' ? 'Integrated graphics + CPU bound' : 'Split layer offload (GPU + CPU)';
    }
    thermalStrain = 'Loud Fans / Hot 🔥';
  } else if (result.status === 'heavy') {
    statusColor = 'bg-rose-500';
    bannerColor = 'bg-rose-50 border-rose-100 text-rose-800';
    vramFill = 100;
    ramFill = 100;
    speedEst = '< 0.5 t/s';
    speedText = 'Extreme disk swapping (Frozen machine)';
    thermalStrain = 'Thermal Limit Alarm 🚨';
  } else if (result.status === 'cloud') {
    statusColor = 'bg-sky-500';
    bannerColor = 'bg-sky-50 border-sky-100 text-sky-800';
    vramFill = 0;
    ramFill = 0;
    speedEst = 'Over 120 t/s';
    speedText = 'Instant remote server response (requires key)';
    thermalStrain = 'Cold (0% local impact) 🥶';
  }

  // Ensure border compatibility classes
  if (bannerColor.includes('bg-amber-55')) {
    bannerColor = 'bg-amber-50 border-amber-150 text-amber-800';
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 relative">
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className="text-xs uppercase font-mono tracking-wider text-indigo-650 font-semibold mb-1 block">Memory Blueprint</span>
          <h3 className="text-lg font-sans font-bold text-slate-800">Local Allocation Preview</h3>
        </div>
        <div className="text-right">
          <p className="text-xs font-mono text-slate-400">Total footprint</p>
          <p className="text-[15px] font-mono font-bold text-indigo-600">
            {result.status === 'cloud' ? '0 GB (Cloud Host)' : `~${modelSizeGB} GB`}
          </p>
        </div>
      </div>

      {/* Explanatory Banner */}
      <div className={`p-4 rounded-xl border text-xs leading-relaxed mb-6 font-sans flex gap-3 ${bannerColor}`}>
        {result.status === 'heavy' ? (
          <AlertTriangle className="w-5 h-5 shrink-0 text-rose-500" />
        ) : result.status === 'cloud' ? (
          <Server className="w-5 h-5 shrink-0 text-sky-500" />
        ) : (
          <Zap className="w-5 h-5 shrink-0 text-emerald-500" />
        )}
        <p>{result.explanation}</p>
      </div>

      {result.status !== 'cloud' && (
        <div className="space-y-6">
          {/* Graphics Memory Bar */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-mono text-slate-400">
              <span className="flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                VRAM Allocation ({isApple ? 'Unified Limit' : 'GPU Dedicated'})
              </span>
              <span>
                {isApple ? `${modelSizeGB > specs.ram * 0.75 ? Math.round(specs.ram * 0.75) : modelSizeGB.toFixed(1)} GB` : `${Math.min(modelSizeGB, specs.vram).toFixed(1)} GB`} / {isApple ? `${Math.round(specs.ram * 0.75)} GB` : `${specs.vram} GB`} ({vramFill}%)
              </span>
            </div>
            <div className="w-full h-4 bg-slate-50 rounded-full overflow-hidden p-[2px] border border-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out relative ${statusColor}`}
                style={{ width: `${vramFill}%` }}
              >
                <div className="absolute top-0 right-0 w-2 h-full bg-white/20 animate-pulse" />
              </div>
            </div>
            <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-1">
              <span>0 GB</span>
              <span>Half Loaded</span>
              <span>Max GPU ({isApple ? `${Math.round(specs.ram * 0.75)}GB` : `${specs.vram}GB`})</span>
            </div>
          </div>

          {/* System Memory Bar */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-mono text-slate-400">
              <span className="flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5 text-indigo-500" />
                System RAM Spillover
              </span>
              <span>
                {isApple 
                  ? `${modelSizeGB.toFixed(1)} GB / ${specs.ram} GB (${ramFill}%)` 
                  : `${(modelSizeGB > specs.vram ? modelSizeGB - specs.vram : 0).toFixed(1)} GB / ${specs.ram} GB (${ramFill}%)`}
              </span>
            </div>
            <div className="w-full h-4 bg-slate-50 rounded-full overflow-hidden p-[2px] border border-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out relative ${
                  result.status === 'heavy' ? 'bg-rose-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${ramFill}%` }}
              >
                <div className="absolute top-0 right-0 w-2 h-full bg-white/20 animate-pulse" />
              </div>
            </div>
            <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-1">
              <span>0 GB</span>
              <span>Half Loaded</span>
              <span>Max RAM ({specs.ram}GB)</span>
            </div>
          </div>

          {/* Performance Simulator Dashboard */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-100 pt-5">
            <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl flex items-start gap-2.5">
              <Zap className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-mono text-slate-400 uppercase leading-none">Expected Speed</p>
                <p className="text-base font-sans font-black text-slate-800 my-0.5">{speedEst}</p>
                <p className="text-[10px] font-sans text-slate-500 leading-tight">{speedText}</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl flex items-start gap-2.5">
              <Thermometer className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-mono text-slate-400 uppercase leading-none font-semibold">Thermal Strain</p>
                <p className="text-sm font-sans font-bold text-slate-800 mt-1">{thermalStrain}</p>
                <p className="text-[10px] font-sans text-slate-500 leading-none mt-0.5">Estimated fan speeds</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl flex items-start gap-2.5">
              <VolumeX className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-mono text-slate-400 uppercase leading-none">Ollama Command</p>
                <code className="text-[11px] font-mono bg-slate-100 text-slate-700 block py-0.5 px-1.5 rounded mt-1 overflow-x-auto whitespace-nowrap border border-slate-200">
                  ollama run {model.id.split('/').pop()?.toLowerCase() || 'llama3'}
                </code>
              </div>
            </div>
          </div>
        </div>
      )}

      {result.status === 'cloud' && (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="w-16 h-16 rounded-full bg-sky-50 flex items-center justify-center text-sky-600 border border-sky-100 mb-3 hover:scale-105 transition-transform">
            <Server className="w-8 h-8" />
          </div>
          <h4 className="text-sm font-sans font-bold text-slate-800 mb-1">0% Local Memory Needed</h4>
          <p className="text-xs text-slate-400 max-w-[280px] leading-relaxed">
            This model runs entirely in cloud data centers via API. You can use it instantly on any device! Or run small open-weights options to stay 100% offline.
          </p>
        </div>
      )}
    </div>
  );
}
