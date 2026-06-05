/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { detectDeviceSpecs, detectDeviceSpecsAsync } from './utils/hardware';
import { DeviceSpecs, DirectoryData } from './types';
import DeviceSpecCard from './components/DeviceSpecCard';
import ModelExplorer from './components/ModelExplorer';
import QuickStartGuide from './components/QuickStartGuide';
import { Sparkles, Terminal, ShieldCheck, Heart, Github, Coffee, Info, AlertTriangle } from 'lucide-react';

export default function App() {
  const [specs, setSpecs] = useState<DeviceSpecs>(() => {
    const saved = localStorage.getItem('modelfit_custom_specs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fallback to baseline
      }
    }
    return detectDeviceSpecs();
  });
  const [providers, setProviders] = useState<DirectoryData>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Save custom hardware manual specs overrides to localStorage as they change
  useEffect(() => {
    localStorage.setItem('modelfit_custom_specs', JSON.stringify(specs));
  }, [specs]);

  // Redetect specs callback (runs synchronous baseline first, then async GPU probe)
  const handleRedetect = async () => {
    const baseline = detectDeviceSpecs();
    setSpecs(baseline);
    try {
      const advanced = await detectDeviceSpecsAsync(baseline);
      setSpecs(advanced);
    } catch (err) {
      console.warn('Async detection failed:', err);
    }
  };

  // Perform async hardware detection on initial startup if no saved overrides exist
  useEffect(() => {
    const saved = localStorage.getItem('modelfit_custom_specs');
    if (saved) {
      return;
    }
    async function runAutoDetection() {
      try {
        const baseline = detectDeviceSpecs();
        const advanced = await detectDeviceSpecsAsync(baseline);
        setSpecs(advanced);
      } catch (err) {
        console.warn('Startup hardware auto-detection failed:', err);
      }
    }
    runAutoDetection();
  }, []);

  // Fetch all models data from the ai-model-directory CDN
  useEffect(() => {
    async function fetchDirectory() {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(
          'https://raw.githubusercontent.com/The-Best-Codes/ai-model-directory/main/data/all.min.json'
        );
        if (!response.ok) {
          throw new Error(`HTTP network error! Status: ${response.status}`);
        }
        const data = await response.json();
        setProviders(data);
      } catch (err: any) {
        console.error('Directory fetch failed:', err);
        setError(err.message || 'Unknown network error. Failed to reach model index.');
      } finally {
        setLoading(false);
      }
    }
    fetchDirectory();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans transition-all selection:bg-indigo-100 selection:text-indigo-900">
      
      {/* Decorative Grid Patterns */}
      <div className="absolute inset-x-0 top-0 h-[500px] bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(79,70,229,0.04),rgba(0,0,0,0))] pointer-events-none" />

      {/* Primary Header/Bar */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-50 shadow-sm shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold" id="app-logo">
              MF
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                ModelFit <span className="text-slate-400 font-medium">/ Checker</span>
              </h1>
            </div>
          </div>
          
          <div className="hidden md:flex items-center gap-3 bg-indigo-50 px-4 py-2 rounded-full border border-indigo-100">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-xs font-semibold text-indigo-700">Detected: {specs.gpuName || `${specs.ram} GB RAM`}</span>
          </div>

          <div className="flex items-center gap-4">
            <a 
              href="https://github.com/The-Best-Codes/ai-model-directory" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-xs font-sans text-slate-500 hover:text-slate-900 flex items-center gap-1.5 transition-colors font-medium border-l border-slate-200 pl-4"
            >
              <Github className="w-3.5 h-3.5" />
              Dataset Source
            </a>
          </div>
        </div>
      </header>

      {/* Main Container Content */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8 relative z-10">
        
        {/* Core Description Lead Block */}
        <div className="text-center md:text-left max-w-3xl space-y-2">
          <span className="text-xs font-mono font-bold uppercase text-indigo-700 bg-indigo-50/70 px-2.5 py-1 rounded border border-indigo-100/50">Practical Local Inference Estimator</span>
          <h2 className="text-2xl md:text-3xl font-sans font-black tracking-tight text-slate-900 mt-2">
            Real Hardware Requirements for 7,000+ AI Models
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-sans">
            Don't waste bandwidth downloading heavy model weights that lock up your system memory. Tweak your specs below, filter down Meta Llama, Alibaba Qwen, Mistral, Gemma or DeepSeek-R1, and instantly see if you can run them buttery smooth, with CPU fallback offloading, or WebGPU browser sandboxes.
          </p>
        </div>

        {/* 1. Device Hardware Dashboard (Auto-detected) */}
        <DeviceSpecCard 
          specs={specs} 
          setSpecs={setSpecs} 
          onRedetect={handleRedetect} 
        />

        {/* Privacy Note / Banner */}
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex items-center gap-3 text-xs text-slate-600 font-sans">
          <Info className="w-4 h-4 text-indigo-600 shrink-0" />
          <p>
            <strong>Privacy Guarantee:</strong> System probing runs completely client-side in your secure browser runtime. Your RAM, OS, or GPU identifiers are never sent to external servers or telemetry logs.
          </p>
        </div>

        {/* 2. Directory Browser & Simulation Sandbox Workspace */}
        <ModelExplorer 
          providers={providers} 
          specs={specs} 
          loading={loading} 
          error={error} 
        />

        {/* 3. Startup guide */}
        <QuickStartGuide 
          model={null} 
          specs={specs} 
        />

      </main>

      {/* Secondary Bottom Footer */}
      <footer className="border-t border-slate-200 bg-white py-8 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6 text-xs font-sans text-slate-500">
          <div className="flex flex-col gap-1.5 md:items-start text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-1">
              <span>Powered by</span>
              <a href="https://models.agent-one.dev" target="_blank" rel="noopener noreferrer" className="text-indigo-650 hover:text-indigo-750 cursor-pointer hover:underline font-bold">AI Model Directory</a>
              <span>• Real-time Client Hardware Estimator</span>
            </div>
            <p className="text-slate-400">
              Built by <a href="https://harishkotra.me" target="_blank" rel="noopener noreferrer" className="text-indigo-650 hover:text-indigo-750 font-bold hover:underline">Harish Kotra</a>. Checkout my other builds at <a href="https://dailybuild.xyz" target="_blank" rel="noopener noreferrer" className="text-indigo-650 hover:text-indigo-750 font-bold hover:underline">dailybuild.xyz</a>.
            </p>
          </div>
          <div className="flex flex-col md:items-end text-center md:text-right gap-1.5">
            <span className="flex items-center justify-center md:justify-end gap-2 text-slate-600 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-650 animate-pulse"></span>
              Over 7,400 Open Weights & APIs Indexed
            </span>
            <p className="text-slate-400 text-[10px]">Evaluating VRAM thresholds based on model parameter density & quantization factors</p>
          </div>
        </div>
      </footer>

    </div>
  );
}
