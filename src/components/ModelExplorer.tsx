/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { ModelEntry, ProviderEntry, DeviceSpecs, QuantizationLevel } from '../types';
import { evaluateCompatibility, extractParameterSize, estimateModelSize } from '../utils/parser';
import MemoryVisualizer from './MemoryVisualizer';
import QuickStartGuide from './QuickStartGuide';
import { 
  Search, SlidersHorizontal, ArrowUpDown, ChevronDown, Check, Globe, HelpCircle, 
  Cpu, Sparkles, Terminal, FileText, Zap, BookOpen, AlertTriangle, Play, HelpCircle as HelpIcon, Flame, AlertCircle, RefreshCw,
  CheckCircle2, XCircle, Cloud
} from 'lucide-react';

interface ModelExplorerProps {
  providers: Record<string, ProviderEntry>;
  specs: DeviceSpecs;
  loading: boolean;
  error: string | null;
}

interface FlatModel {
  id: string;
  providerId: string;
  providerName: string;
  providerWebsite?: string;
  model: ModelEntry;
}

export default function ModelExplorer({ providers, specs, loading, error }: ModelExplorerProps) {
  // Config
  const [search, setSearch] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<string>('all');
  const [openWeightsOnly, setOpenWeightsOnly] = useState<boolean>(true); // default true for local run searches
  const [selectedModality, setSelectedModality] = useState<string>('all');
  const [compatibilityFilter, setCompatibilityFilter] = useState<string>('all'); // all, smooth, partial, heavy, cloud
  const [quant, setQuant] = useState<QuantizationLevel>('q4');
  const [sortBy, setSortBy] = useState<'params' | 'cutoff' | 'name' | 'release'>('params');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // UI state
  const [visibleCount, setVisibleCount] = useState<number>(30);
  const [selectedModel, setSelectedModel] = useState<FlatModel | null>(null);

  // Simulation state for hardware loading
  const [simState, setSimState] = useState<'idle' | 'scanning' | 'allocating' | 'compiling' | 'success' | 'swap-alert' | 'oom'>('idle');
  const [simProgress, setSimProgress] = useState(0);
  const [simLogs, setSimLogs] = useState<string[]>([]);

  // Flatten the dictionary of models
  const flatModels = useMemo((): FlatModel[] => {
    const list: FlatModel[] = [];
    Object.entries(providers).forEach(([provId, prov]) => {
      Object.entries(prov.models).forEach(([modId, mod]) => {
        // Build stable parsedParams so we do it only once
        const params = extractParameterSize(mod.id, mod.name);
        const modWithMeta: ModelEntry = {
          ...mod,
          parsedParams: params
        };
        list.push({
          id: `${provId}/${mod.id}`,
          providerId: provId,
          providerName: prov.name,
          providerWebsite: prov.website,
          model: modWithMeta
        });
      });
    });
    return list;
  }, [providers]);

  // Unique list of providers for filter dropdown
  const providerList = useMemo(() => {
    return Object.entries(providers).map(([id, p]) => ({ id, name: p.name, modelCount: Object.keys(p.models).length }));
  }, [providers]);

  // Modality classifications
  const modalitiesList = ['text', 'image', 'audio', 'video'];

  // Filter & Sort
  const filteredModels = useMemo(() => {
    let result = [...flatModels];

    // Search term filter
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(m => 
        m.model.id.toLowerCase().includes(q) || 
        (m.model.name && m.model.name.toLowerCase().includes(q)) ||
        m.providerName.toLowerCase().includes(q)
      );
    }

    // Provider filter
    if (selectedProvider !== 'all') {
      result = result.filter(m => m.providerId === selectedProvider);
    }

    // Open Weights only filter
    if (openWeightsOnly) {
      result = result.filter(m => m.model.open_weights === true);
    }

    // Modality filter
    if (selectedModality !== 'all') {
      result = result.filter(m => m.model.modalities && m.model.modalities.includes(selectedModality));
    }

    // Hardware Compatibility rating filter
    if (compatibilityFilter !== 'all') {
      result = result.filter(m => {
        const rating = evaluateCompatibility(m.model, specs, quant);
        return rating.status === compatibilityFilter;
      });
    }

    // Sort order
    result.sort((a, b) => {
      let valA: any = 0;
      let valB: any = 0;

      if (sortBy === 'params') {
        valA = a.model.parsedParams || 0;
        valB = b.model.parsedParams || 0;
      } else if (sortBy === 'name') {
        valA = a.model.name || a.model.id;
        valB = b.model.name || b.model.id;
      } else if (sortBy === 'cutoff') {
        valA = parseInt(a.model.knowledge_cutoff || '0') || 0;
        valB = parseInt(b.model.knowledge_cutoff || '0') || 0;
      } else if (sortBy === 'release') {
        valA = parseInt(a.model.release_date || '0') || 0;
        valB = parseInt(b.model.release_date || '0') || 0;
      }

      if (valA === valB) return 0;
      if (sortOrder === 'desc') {
        return valA > valB ? -1 : 1;
      } else {
        return valA < valB ? -1 : 1;
      }
    });

    return result;
  }, [flatModels, search, selectedProvider, openWeightsOnly, selectedModality, compatibilityFilter, specs, quant, sortBy, sortOrder]);

  // Analyze current system RAM and GPU specs to suggest the top 3 best-fitting models for the user's specific hardware
  const smartRecommendations = useMemo(() => {
    // Only recommend downloadable local weights since running locally leverages client hardware
    const openModels = flatModels.filter(m => m.model.open_weights === true);
    
    const scored = openModels.map(m => {
      const comp = evaluateCompatibility(m.model, specs, quant);
      const params = m.model.parsedParams || extractParameterSize(m.model.id, m.model.name) || 0;
      
      let statusScore = 0;
      if (comp.status === 'smooth') {
        statusScore = 1500; // heavily prioritize smooth running
      } else if (comp.status === 'partial') {
        statusScore = 500; // backup for slower CPU/swapping configurations
      }
      
      return {
        entry: m,
        comp,
        params,
        score: statusScore + params
      };
    });
    
    // Sort descending by calculated match desirability, then extract top 3 options
    return scored
      .filter(x => x.comp.status === 'smooth' || x.comp.status === 'partial')
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [flatModels, specs, quant]);

  // Reset pagination on filter update
  useEffect(() => {
    setVisibleCount(30);
  }, [search, selectedProvider, openWeightsOnly, selectedModality, compatibilityFilter, quant, sortBy]);

  // Reset simulation when model selection changes
  useEffect(() => {
    setSimState('idle');
    setSimProgress(0);
    setSimLogs([]);
  }, [selectedModel, quant]);

  const runHardwareSimulation = () => {
    if (!selectedModel) return;
    
    const comp = evaluateCompatibility(selectedModel.model, specs, quant);
    const params = selectedModel.model.parsedParams || 7;
    const modelSizeGB = estimateModelSize(params, quant);

    setSimState('scanning');
    setSimProgress(10);
    setSimLogs(['[SYSTEM] Initializing memory diagnostic routine...', `[HARDWARE] OS: ${specs.os} | Core count: ${specs.cpuCores} | Memory: ${specs.ram}GB`, '[PROBING] Validating baseline page cache allocations...']);

    // Step sequences with intervals
    const timers: NodeJS.Timeout[] = [];

    const delay = (ms: number, nextFn: () => void) => {
      const t = setTimeout(nextFn, ms);
      timers.push(t);
    };

    delay(900, () => {
      setSimState('allocating');
      setSimProgress(40);
      setSimLogs(prev => [
        ...prev,
        `[KERNEL] Spawning virtual runner instance (Quantized: ${quant.toUpperCase()})`,
        `[MEMORY] Attempting to lock ${modelSizeGB.toFixed(2)} GB memory boundaries...`,
        specs.gpuType === 'none' 
          ? `[CPU] Allocating buffers inside System RAM (${specs.ram} GB available)...`
          : `[GPU_VRAM] Mapping tensors onto ${specs.gpuName}...`
      ]);

      delay(1200, () => {
        setSimState('compiling');
        setSimProgress(75);
        
        let customLog = '';
        if (specs.gpuType === 'apple') {
          customLog = '[METAL] Unifying textures, compiling Apple MPS GPU kernels...';
        } else if (specs.gpuType === 'nvidia') {
          customLog = '[CUDA] Optimizing Triton block size, offloading layer matrix multiplications...';
        } else {
          customLog = '[AVX512] Setting up CPU vector logic cores, multi-threading registers...';
        }

        setSimLogs(prev => [
          ...prev,
          `[COMPILER] Instantiating weight matrices for ${params}B parameters...`,
          customLog,
          comp.status === 'partial' 
            ? `[MEM_OVERFLOW] Warning: Model exceeds GPU boundaries. Interleaving CPU-to-GPU memory swaps!` 
            : '[BOUNDARIES] Fits cleanly inside secure hardware allocation pool.'
        ]);

        delay(1400, () => {
          setSimProgress(100);
          if (comp.status === 'smooth') {
            setSimState('success');
            setSimLogs(prev => [
              ...prev,
              `[SUCCESS] Weight matrices verified! Graph compiled smoothly inside hardware parameters.`,
              `[BENCHMARK] Blazing speeds detected. Generates approximately 25-50 tokens/sec.`,
              `[STATUS] System is ready. Happy coding! 🚀`
            ]);
          } else if (comp.status === 'partial') {
            setSimState('swap-alert');
            setSimLogs(prev => [
              ...prev,
              `[HYBRID_OK] Compiled! Spilled layers offloaded onto CPU memory bus.`,
              `[BENCHMARK] Bottleneck warnings active. Swapping active. Generates ~5-15 tokens/sec.`,
              `[STATUS] Runnable locally, expect heavy thermal signatures and audible fans. 💨`
            ]);
          } else if (comp.status === 'heavy') {
            setSimState('oom');
            setSimLogs(prev => [
              ...prev,
              `[CRITICAL] Out of Memory Exception!`,
              `[FATAL] Model footprint of ~${modelSizeGB.toFixed(2)} GB exceeds user system boundaries. Disk swapping failed due to system limit locks.`,
              `[STATUS] CRASHED. Download aborted to protect system stability.`
            ]);
          } else if (comp.status === 'cloud') {
            setSimState('success');
            setSimLogs(prev => [
              ...prev,
              `[SUCCESS] Remote host API pinged successfully! Connection latency 28ms.`,
              `[BENCHMARK] Fast: > 100 tokens/sec. Remote inference active.`,
              `[STATUS] Web GUI ready. Please provide API Key in your workspace. ⛅`
            ]);
          }
        });
      });
    });
  };

  const getCompBadge = (result: ReturnType<typeof evaluateCompatibility>) => {
    switch (result.status) {
      case 'smooth':
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-bold px-2.5 py-1 rounded-full border border-emerald-500/20 text-emerald-800 bg-emerald-50 mr-1 shadow-sm">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
            Runs Smooth
          </span>
        );
      case 'partial':
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-bold px-2.5 py-1 rounded-full border border-amber-500/20 text-amber-800 bg-amber-50 mr-1 shadow-sm">
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
            Runs with CPU (Slow)
          </span>
        );
      case 'heavy':
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-bold px-2.5 py-1 rounded-full border border-rose-500/20 text-rose-800 bg-rose-50 mr-1 shadow-sm">
            <XCircle className="w-3.5 h-3.5 text-rose-605" />
            Too Heavy
          </span>
        );
      case 'cloud':
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-bold px-2.5 py-1 rounded-full border border-sky-500/20 text-sky-800 bg-sky-50 mr-1 shadow-sm">
            <Cloud className="w-3.5 h-3.5 text-sky-605" />
            Cloud API
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-bold px-2.5 py-1 rounded-full border border-slate-300 text-slate-700 bg-slate-100 mr-1 shadow-sm">
            <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
            Unknown Rank
          </span>
        );
    }
  };

  const getCompIcon = (status: string) => {
    switch (status) {
      case 'smooth':
        return (
          <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-250 flex items-center justify-center text-emerald-600 shrink-0 relative shadow-inner">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
          </div>
        );
      case 'partial':
        return (
          <div className="w-9 h-9 rounded-full bg-amber-50 border border-amber-250 flex items-center justify-center text-amber-600 shrink-0 shadow-inner">
            <CheckCircle2 className="w-5 h-5 text-amber-600" />
          </div>
        );
      case 'heavy':
        return (
          <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-250 flex items-center justify-center text-rose-600 shrink-0 shadow-inner">
            <XCircle className="w-5 h-5 text-rose-600" />
          </div>
        );
      case 'cloud':
        return (
          <div className="w-9 h-9 rounded-full bg-sky-50 border border-sky-250 flex items-center justify-center text-sky-600 shrink-0 shadow-inner">
            <Cloud className="w-5 h-5 text-sky-600" />
          </div>
        );
      default:
        return (
          <div className="w-9 h-9 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0 shadow-inner">
            <HelpCircle className="w-5 h-5 text-slate-500" />
          </div>
        );
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      
      {/* Search and Filters Sidebar (Desktop left side, 4/12 cols) */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
        <div>
          <h3 className="text-base font-sans font-bold text-slate-850 mb-3 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            Control Hub
          </h3>
          
          {/* Main search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search model, provider or tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm pl-10 pr-4 py-2 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* Quantization Picker */}
        <div>
          <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-2 font-semibold">Local Quantization Level</label>
          <div className="grid grid-cols-3 gap-2 bg-slate-50 p-1 rounded-xl border border-slate-100">
            {(['q4', 'q8', 'fp16'] as QuantizationLevel[]).map((level) => (
              <button
                key={level}
                onClick={() => setQuant(level)}
                className={`py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition-all ${
                  quant === level 
                    ? 'bg-indigo-600 text-white shadow' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {level.toUpperCase()}
              </button>
            ))}
          </div>
          <p className="text-[10px] font-sans text-slate-500 leading-normal mt-1.5">
            {quant === 'q4' && '💡 Highly recommended. 4-bit compression runs fastest with minimal memory.'}
            {quant === 'q8' && '💡 8-bit precision. Great logic capabilities but takes twice the VRAM.'}
            {quant === 'fp16' && '🛡️ High-fidelity unquantized weights. Real heavy, requires maximum memory.'}
          </p>
        </div>

        {/* Major filters */}
        <div className="space-y-4">
          <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold mb-1">Interactive Filters</label>
          
          {/* Providers dropdown */}
          <div>
            <label className="block text-[11px] font-sans text-slate-500 mb-1">Provider ({providerList.length})</label>
            <select
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className="w-full bg-white border border-slate-200 text-slate-800 text-xs px-3 py-2 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none cursor-pointer"
            >
              <option value="all">All Providers</option>
              {providerList.map(p => (
                <option key={p.id} value={p.id}>{p.name} ({p.modelCount})</option>
              ))}
            </select>
          </div>

          {/* Compatibility score filter */}
          <div>
            <label className="block text-[11px] font-sans text-slate-500 mb-1">Hardware Rating Compatibility</label>
            <select
              value={compatibilityFilter}
              onChange={(e) => setCompatibilityFilter(e.target.value)}
              className="w-full bg-white border border-slate-200 text-slate-800 text-xs px-3 py-2 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none cursor-pointer"
            >
              <option value="all">All Compatibility Ratings</option>
              <option value="smooth">⚡ Smooth Run (GPU Accelerated)</option>
              <option value="partial">⚙️ Partial Run (CPU Fallback)</option>
              <option value="heavy">❌ Too Heavy (Out of Memory)</option>
              <option value="cloud">⛅ Cloud API / Remote Servicing</option>
            </select>
          </div>

          {/* Modality Badge filters */}
          <div>
            <label className="block text-[11px] font-sans text-slate-500 mb-1.5">Output Modality</label>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setSelectedModality('all')}
                className={`px-2.5 py-1 rounded-lg text-xs leading-none font-sans font-medium transition-all cursor-pointer ${
                  selectedModality === 'all'
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    : 'bg-slate-100/75 text-slate-600 hover:text-slate-900 border border-slate-200/50'
                }`}
              >
                All
              </button>
              {modalitiesList.map(mod => (
                <button
                  key={mod}
                  onClick={() => setSelectedModality(mod)}
                  className={`px-2.5 py-1 rounded-lg text-xs leading-none font-sans font-medium transition-all capitalize cursor-pointer ${
                    selectedModality === mod
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      : 'bg-slate-100/75 text-slate-600 hover:text-slate-900 border border-slate-200/50'
                  }`}
                >
                  {mod}
                </button>
              ))}
            </div>
          </div>

          {/* Open Weights strict check box */}
          <div className="flex items-center gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
            <input
              type="checkbox"
              id="open_weights_cb"
              checked={openWeightsOnly}
              onChange={(e) => setOpenWeightsOnly(e.target.checked)}
              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
            />
            <label htmlFor="open_weights_cb" className="text-xs font-sans text-slate-700 font-medium cursor-pointer select-none">
              Downloadable Weights Only <span className="text-[10px] text-slate-400 block leading-tight font-normal">Filter out closed commercial cloud APIs (like GPT-4).</span>
            </label>
          </div>
        </div>

        {/* Sorting options */}
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">Sequence Sorting</label>
          <div className="flex gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="flex-1 bg-white border border-slate-200 text-slate-800 text-xs px-3 py-2 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none cursor-pointer"
            >
              <option value="params">Model Parameters (Size)</option>
              <option value="name">Model Identifier (Alphabetical)</option>
              <option value="release">Release Timeline</option>
              <option value="cutoff">Knowledge Cutoff</option>
            </select>
            
            <button
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 rounded-xl text-xs flex items-center justify-center cursor-pointer transition-colors"
              title="Toggle sorting order direction"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Model List and Simulation Core (8/12 cols) */}
      <div className="lg:col-span-8 space-y-6">
        
        {/* Interactive Model Hub Selector */}
        <div id="interactive-model-hub" className="bg-slate-50 border border-slate-205 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-slate-500 font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-650 shrink-0" />
              Interactive Model Hub Selector
            </h4>
            <span className="text-[10px] bg-indigo-50 text-indigo-600 border border-indigo-100 font-mono font-bold px-2.5 py-0.5 rounded-full">
              Real-Time Match Engine
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Model Type Selection */}
            <div className="space-y-2">
              <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wider">Choose Model Type / Modality</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'all', label: 'All Modalities', tag: 'all', icon: '🤖', desc: 'Browse entire catalog' },
                  { id: 'text', label: 'Text Gen', tag: 'text', icon: '📝', desc: 'LLMs, Reasoning & Chat' },
                  { id: 'image', label: 'Image Gen', tag: 'image', icon: '🎨', desc: 'Diffusions & Assets' },
                  { id: 'audio', label: 'Audio / TTS', tag: 'audio', icon: '🔊', desc: 'Voice, Speech & Music' },
                ].map((type) => {
                  const isActive = selectedModality === type.tag;
                  return (
                    <button
                      key={type.id}
                      onClick={() => setSelectedModality(type.tag)}
                      type="button"
                      className={`text-left p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-md scale-[1.02]'
                          : 'bg-white hover:bg-slate-100/70 border-slate-200 text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-xs">
                        <span>{type.icon}</span>
                        <span>{type.label}</span>
                      </div>
                      <p className={`text-[9px] mt-0.5 leading-tight ${isActive ? 'text-indigo-200' : 'text-slate-400'}`}>
                        {type.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Provider Selection */}
            <div className="space-y-2">
              <label className="block text-[11px] font-mono text-slate-400 uppercase tracking-wider flex justify-between">
                <span>Choose AI Weight Provider</span>
                {selectedProvider !== 'all' && (
                  <button
                    onClick={() => setSelectedProvider('all')}
                    className="text-[10px] text-indigo-600 hover:underline cursor-pointer"
                  >
                    Clear Filter
                  </button>
                )}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'huggingface', label: 'Hugging Face', tag: 'huggingface', icon: '🤗', desc: 'Universal open hub weights' },
                  { id: 'replicate', label: 'Replicate', tag: 'replicate', icon: '🌀', desc: 'Serverless remote execution' },
                  { id: 'ollama', label: 'Ollama Hub', tag: 'ollama', icon: '🦙', desc: 'Natively downloadable containers' },
                  { id: 'openai', label: 'OpenAI SDK', tag: 'openai', icon: '🟢', desc: 'Commercial Cloud API Endpoints' },
                ].map((prov) => {
                  const isActive = selectedProvider === prov.tag;
                  return (
                    <button
                      key={prov.id}
                      onClick={() => setSelectedProvider(isActive ? 'all' : prov.tag)}
                      type="button"
                      className={`text-left p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-md scale-[1.02]'
                          : 'bg-white hover:bg-slate-100/70 border-slate-200 text-slate-700 hover:text-slate-905'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-xs truncate">
                        <span>{prov.icon}</span>
                        <span className="truncate">{prov.label}</span>
                      </div>
                      <p className={`text-[9px] mt-0.5 leading-tight ${isActive ? 'text-indigo-200' : 'text-slate-400'}`}>
                        {prov.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Smart Recommendations Section */}
        {smartRecommendations.length > 0 && (
          <div className="bg-gradient-to-br from-indigo-50/40 via-slate-50 to-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-indigo-100/50 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-650 border border-indigo-100/60 shadow-sm">
                  <Sparkles className="w-4 h-4 animate-pulse text-indigo-600" />
                </div>
                <div>
                  <h4 className="text-sm font-sans font-black text-slate-800">Smart hardware recommendations</h4>
                  <p className="text-[11px] font-sans text-slate-400">Tailored matches selected specifically for your hardware configurations</p>
                </div>
              </div>
              <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-100 font-mono font-bold px-2.5 py-0.5 rounded-full select-none">
                Optimized Engine
              </span>
            </div>

            <p className="text-xs text-slate-500 font-sans leading-relaxed">
              Based on your <strong className="text-slate-700">{specs.gpuName || 'System Graphics'}</strong> and <strong className="text-slate-705">{specs.ram} GB System RAM</strong>, these top 3 local open models are highly recommended for optimal speed and direct hardware compatibility:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {smartRecommendations.map(({ entry, comp, params }) => {
                const isSelected = selectedModel?.id === entry.id;
                const sizeGB = estimateModelSize(params || 7, quant);
                return (
                  <div
                    key={entry.id}
                    onClick={() => {
                      setSelectedModel(entry);
                      setTimeout(() => {
                        const el = document.getElementById('selected-model-detail');
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }, 100);
                    }}
                    className={`p-4 rounded-xl border text-left cursor-pointer transition-all duration-300 select-none group relative overflow-hidden flex flex-col justify-between ${
                      isSelected
                        ? 'bg-indigo-50/80 border-indigo-500 shadow-sm ring-1 ring-indigo-500/20'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-indigo-400/40 shadow-sm hover:shadow-md'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        <span className="text-[9px] font-mono font-bold text-slate-500 bg-slate-50 border border-slate-150 px-2 py-0.5 rounded transition-all group-hover:bg-indigo-50 group-hover:text-indigo-600">
                          {entry.providerName.split(' ')[0] || 'Weights'}
                        </span>
                        
                        <span className={`text-[9px] font-sans font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 ${
                          comp.status === 'smooth'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-100/60'
                            : 'bg-amber-50 text-amber-800 border border-amber-100/60'
                        }`}>
                          <Zap className={`w-2.5 h-2.5 ${comp.status === 'smooth' ? 'text-emerald-500 animate-bounce' : 'text-amber-500'}`} />
                          {comp.status === 'smooth' ? 'Runs Smooth' : 'Runs (CPU)'}
                        </span>
                      </div>

                      <h5 className="text-xs font-sans font-extrabold text-slate-800 line-clamp-1 group-hover:text-indigo-650 transition-colors" title={entry.model.name || entry.model.id}>
                        {entry.model.name || entry.model.id.split('/').pop()}
                      </h5>
                      <p className="text-[10px] font-mono text-indigo-600 leading-none mt-1.5">
                        ~{sizeGB} GB required
                      </p>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] font-mono text-slate-400">
                        {params ? `${params}B params` : 'Local weights'}
                      </span>
                      <span className="text-[10px] font-sans text-indigo-600 font-bold group-hover:underline">Explore →</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Results Metadata Header */}
        <div className="flex items-center justify-between">
          <p className="text-xs font-mono text-slate-500">
            Showing <strong className="text-slate-800">{Math.sin(filteredModels.length) ? Math.min(filteredModels.length, visibleCount) : 0}</strong> of <strong className="text-indigo-650 font-bold">{filteredModels.length}</strong> catalogued models
          </p>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-slate-100 text-slate-500 border border-slate-200">
            Source: agent-one.dev
          </span>
        </div>

        {/* Main List */}
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
            <RefreshCw className="w-8 h-8 text-indigo-600 mx-auto animate-spin mb-4" />
            <h4 className="text-base font-sans font-bold text-slate-850">Synchronizing Model Directory...</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-[320px] mx-auto leading-relaxed">
              Fetching and parsing the latest all.min.json schema comprising over 7,000 models.
            </p>
          </div>
        ) : error ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-rose-500">
            <AlertCircle className="w-10 h-10 mx-auto text-rose-500 mb-3" />
            <p className="text-sm font-sans font-bold">Failed to load directory</p>
            <p className="text-xs text-slate-500 mt-1">{error}</p>
          </div>
        ) : filteredModels.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
            <HelpIcon className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-bold">No models match your current filters.</p>
            <p className="text-xs mt-1">Try toggling off 'Downloadable Weights Only' or choosing another Provider.</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[640px] overflow-y-auto pr-2 custom-scrollbar">
            {filteredModels.slice(0, visibleCount).map((entry) => {
              const comp = evaluateCompatibility(entry.model, specs, quant);
              const paramsB = entry.model.parsedParams || extractParameterSize(entry.model.id, entry.model.name);
              const sizeGB = paramsB ? estimateModelSize(paramsB, quant) : null;
              const isSelected = selectedModel?.id === entry.id;

              return (
                <div
                  key={entry.id}
                  onClick={() => setSelectedModel(entry)}
                  style={{ contentVisibility: 'auto' }}
                  className={`border rounded-xl p-4 transition-all duration-305 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer outline-none ${
                    isSelected 
                      ? 'bg-indigo-50/70 border-indigo-500/80 shadow-sm ring-1 ring-indigo-500/10' 
                      : 'bg-white hover:bg-slate-50/50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    {getCompIcon(comp.status)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-mono leading-none bg-slate-100 text-slate-600 px-2 py-1 rounded border border-slate-200 select-none">
                          {entry.providerName}
                        </span>
                        {getCompBadge(comp)}
                      </div>
                      
                      <h4 className="text-sm font-sans font-bold text-slate-800 truncate pr-4" title={entry.model.name || entry.model.id}>
                        {entry.model.name || entry.model.id.split('/').pop()}
                      </h4>
                      <p className="text-[11px] font-mono text-slate-400 truncate mb-1" title={entry.model.id}>
                        ID: {entry.model.id}
                      </p>
                      
                      {/* Required vs System Memory Progress Bar */}
                      {sizeGB !== null && sizeGB > 0 ? (
                        <div className="mt-1 max-w-[280px] space-y-1">
                          <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
                            <span className="font-semibold text-slate-500">Local RAM Needed: {sizeGB} GB</span>
                            <span>{Math.min(Math.round((sizeGB / specs.ram) * 100), 100)}% of {specs.ram}G</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full border border-slate-200/50 overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-500 ${
                                comp.status === 'smooth' ? 'bg-emerald-500' :
                                comp.status === 'partial' ? 'bg-amber-500' : 
                                comp.status === 'cloud' ? 'bg-sky-500' : 'bg-rose-500'
                              }`}
                              style={{ width: `${Math.min(Math.round((sizeGB / specs.ram) * 100), 100)}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1 max-w-[280px] space-y-1">
                          <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
                            <span className="font-semibold text-slate-400">Local RAM Needed: 0 GB (Cloud Only)</span>
                            <span>0% of {specs.ram}G</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full rounded-full bg-slate-205/60"
                              style={{ width: '0%' }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-row md:flex-col items-center md:items-end gap-3 md:gap-1 shrink-0 justify-between md:justify-center border-t md:border-t-0 border-slate-100 pt-2.5 md:pt-0">
                    <div className="text-left md:text-right">
                      {paramsB ? (
                        <>
                          <p className="text-xs font-sans font-semibold text-slate-700">
                            {paramsB < 1 ? `${Math.round(paramsB * 1000)}M` : `${paramsB}B`} Parameters
                          </p>
                          <p className="text-[10px] font-mono text-indigo-600 leading-none">
                            ~{sizeGB} GB (Weight files)
                          </p>
                        </>
                      ) : (
                        <p className="text-xs font-sans text-slate-400">Params size unknown</p>
                      )}
                    </div>
                    <div className="text-right">
                      {entry.model.limit?.context ? (
                        <span className="text-[10px] font-mono text-slate-400">
                          {entry.model.limit.context.toLocaleString()} context limit
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-slate-400">Unlimited / Custom ctx</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Load More Trigger */}
            {filteredModels.length > visibleCount && (
              <button
                onClick={() => setVisibleCount(p => p + 40)}
                className="w-full py-3 bg-slate-100 border border-slate-200 hover:bg-slate-200/80 hover:border-slate-300 text-indigo-600 text-xs font-sans font-bold rounded-xl cursor-pointer transition-colors block text-center"
              >
                Load More Models (+ 40)
              </button>
            )}
          </div>
        )}

        {/* Selected Model Bottom Sheet/Detail Card (Renders on click) */}
        {selectedModel && (
          <div id="selected-model-detail" className="bg-white border border-indigo-100 rounded-2xl p-6 shadow-sm relative animate-fade-in space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <span className="text-xs uppercase font-mono tracking-wider text-indigo-600 font-semibold mb-1 block">Selected Model Meta</span>
                <h3 className="text-lg font-sans font-bold text-slate-800 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  {selectedModel.model.name || selectedModel.model.id}
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">Full Qualified Specifier: {selectedModel.model.id}</p>
              </div>

              <div className="flex gap-2">
                {selectedModel.providerWebsite && (
                  <a
                    href={selectedModel.providerWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-sans text-slate-600 hover:text-slate-950 font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Provider site
                  </a>
                )}
              </div>
            </div>

            {/* Memory and layout calculations */}
            <MemoryVisualizer
              model={selectedModel.model}
              specs={specs}
              quant={quant}
            />

            {/* Highly Compatible Animation / Sparkle Engagement Card */}
            {evaluateCompatibility(selectedModel.model, specs, quant).status === 'smooth' && (
              <div className="relative overflow-hidden bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/20 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="absolute top-0 right-0 -mr-6 -mt-6 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl animate-pulse" />
                <div className="absolute bottom-0 left-0 -ml-6 -mb-6 w-24 h-24 bg-teal-500/10 rounded-full blur-2xl animate-pulse" />
                
                <div className="flex items-center gap-4 relative z-10">
                  <div className="relative flex items-center justify-center w-12 h-12 bg-emerald-500/15 text-emerald-600 rounded-full border border-emerald-500/30 shrink-0">
                    <Sparkles className="w-6 h-6 text-emerald-600 animate-spin" style={{ animationDuration: '6s' }} />
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-sans font-black text-emerald-850 flex items-center gap-1.5 leading-none mb-1">
                      Perfect S-Tier Hardware Match! 🏆
                    </h4>
                    <p className="text-[11px] text-emerald-700 font-sans leading-tight">
                      This model weights fit 100% within your GPU VRAM, promising ultra-fast native matrix acceleration with zero lag!
                    </p>
                  </div>
                </div>
                
                <div className="hidden sm:flex flex-col items-end shrink-0 relative z-10">
                  <span className="text-[10px] font-mono font-bold text-emerald-600/90 py-1 px-2.5 bg-emerald-500/15 rounded-lg uppercase tracking-wider animate-pulse border border-emerald-500/25">
                    100% Core Load 🚀
                  </span>
                </div>
              </div>
            )}

            {/* Real-time Dynamic Setup Guide */}
            {(evaluateCompatibility(selectedModel.model, specs, quant).status === 'smooth' || 
              evaluateCompatibility(selectedModel.model, specs, quant).status === 'partial') && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-slate-800 font-sans font-bold text-xs uppercase font-mono tracking-wider">
                  <Terminal className="w-4 h-4 text-indigo-650" />
                  <span>How to Run Locally</span>
                </div>
                
                <QuickStartGuide
                  model={selectedModel.model}
                  specs={specs}
                />
              </div>
            )}

            {/* Diagnostics Simulator Module */}
            <div className="border border-indigo-100 rounded-xl bg-indigo-50/20 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-mono uppercase tracking-wider text-indigo-700 font-semibold leading-none mb-1">Simulated Execution Sandbox</h4>
                  <p className="text-xs font-sans text-slate-500 leading-none">Compile & test load models without pulling real gigabytes.</p>
                </div>
                {simState === 'idle' && (
                  <button
                    onClick={runHardwareSimulation}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer hover:shadow-md transition-all"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Test Load
                  </button>
                )}
              </div>

              {simState !== 'idle' && (
                <div className="space-y-4 animate-fade-in">
                  {/* Progress gauge */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
                      <span>LOAD INSTANCE PROGRESS</span>
                      <span>{simProgress}%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-1 overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${
                          simState === 'oom' ? 'bg-rose-500' : simState === 'swap-alert' ? 'bg-amber-500' : 'bg-indigo-600'
                        }`} 
                        style={{ width: `${simProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* Terminal Log Console */}
                  <div className="bg-slate-950 border border-slate-900 rounded-xl p-4 font-mono text-[11px] text-slate-300 space-y-1 h-36 overflow-y-auto">
                    {simLogs.map((log, i) => (
                      <div 
                        key={i} 
                        className={
                          log.includes('[SUCCESS]') || log.includes('[HYBRID_OK]') ? 'text-emerald-400 font-medium' :
                          log.includes('[CRITICAL]') || log.includes('[FATAL]') ? 'text-rose-400 font-semibold' :
                          log.includes('[MEM_OVERFLOW]') ? 'text-amber-400' : 'text-slate-400'
                        }
                      >
                        {log}
                      </div>
                    ))}
                  </div>

                  {/* Sandbox Resolution State Card */}
                  {simState === 'success' && (
                    <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-lg flex items-center gap-3">
                      <Zap className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div>
                        <p className="text-xs font-sans font-bold text-emerald-800">Success: Smooth local compilation verified!</p>
                        <p className="text-[10px] text-slate-500 font-sans leading-none mt-0.5">Model fully acceleratable inside fast matrix multipliers.</p>
                      </div>
                    </div>
                  )}

                  {simState === 'swap-alert' && (
                    <div className="bg-amber-50 border border-amber-100 p-3 rounded-lg flex items-center gap-3">
                      <Flame className="w-5 h-5 text-amber-600 shrink-0" />
                      <div>
                        <p className="text-xs font-sans font-bold text-amber-850">Degraded Mode: High Thermal Strapping</p>
                        <p className="text-[10px] text-slate-500 font-sans leading-none mt-0.5">Runnable, but will emit severe thermal dissipation signals and drain mobile batteries.</p>
                      </div>
                    </div>
                  )}

                  {simState === 'oom' && (
                    <div className="bg-rose-50 border border-rose-100 p-3 rounded-lg flex items-center gap-3">
                      <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
                      <div>
                        <p className="text-xs font-sans font-bold text-rose-800">Failed: Real execution would throw Out-of-Memory Exception</p>
                        <p className="text-[10px] text-slate-500 font-sans leading-none mt-0.5">Avoid downloading this model locally on your current hardware configurations.</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
