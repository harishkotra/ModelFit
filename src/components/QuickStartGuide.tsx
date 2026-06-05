/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ModelEntry, DeviceSpecs } from '../types';
import { Terminal, Laptop, Globe, Info, Copy, Check } from 'lucide-react';

interface QuickStartGuideProps {
  model: ModelEntry | null;
  specs: DeviceSpecs;
}

export default function QuickStartGuide({ model, specs }: QuickStartGuideProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'ollama' | 'webgpu' | 'gui'>('ollama');

  const modelId = model?.id.split('/').pop()?.toLowerCase() || 'llama3';
  const ollamaCommand = `ollama run ${modelId}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(ollamaCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-5">
        <div>
          <span className="text-xs uppercase font-mono tracking-wider text-indigo-650 font-semibold mb-1 block">Local AI Setup Kit</span>
          <h3 className="text-lg font-sans font-bold text-slate-800">How to Run Locally</h3>
        </div>

        {/* Tab Headers */}
        <div className="flex bg-slate-50 border border-slate-200 p-1 rounded-xl shrink-0 self-start">
          <button
            onClick={() => setActiveTab('ollama')}
            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'ollama'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            Ollama (CLI)
          </button>
          
          <button
            onClick={() => setActiveTab('webgpu')}
            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'webgpu'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            WebGPU (In-Browser)
          </button>

          <button
            onClick={() => setActiveTab('gui')}
            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'gui'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Laptop className="w-3.5 h-3.5" />
            LM Studio (Desktop GUI)
          </button>
        </div>
      </div>

      {/* Tab: Ollama */}
      {activeTab === 'ollama' && (
        <div className="space-y-4">
          <p className="text-xs font-sans text-slate-500 leading-relaxed">
            Ollama is the easiest application to run LLMs locally on macOS, Windows, and Linux. It packages model weights, parameters, and system prompts into clean containers.
          </p>

          <div className="space-y-3">
            {/* Step 1 */}
            <div className="flex gap-3">
              <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 text-xs font-mono font-bold flex items-center justify-center shrink-0">1</span>
              <div>
                <p className="text-xs font-sans font-bold text-slate-800">Download and Run Ollama</p>
                <p className="text-[11px] text-slate-500">
                  Head to <a href="https://ollama.com" target="_blank" rel="noopener noreferrer" className="text-indigo-600 font-bold underline hover:text-indigo-750">ollama.com</a> and download the installer for {specs.os.startsWith('macos') ? 'macOS' : specs.os === 'windows' ? 'Windows' : 'Linux'}. Launch the app to start the local background service.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex gap-3">
              <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 text-xs font-mono font-bold flex items-center justify-center shrink-0">2</span>
              <div className="flex-1">
                <p className="text-xs font-sans font-bold text-slate-800">Run the Model in Terminal</p>
                <p className="text-[11px] text-slate-500 mb-2">
                  Open your command prompt or terminal window and execute the following wrapper command. Ollama will fetch the Q4 quantized weights and open a live execution terminal:
                </p>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-mono text-pink-600 select-all relative overflow-hidden group">
                  <span className="text-slate-400 shrink-0">$</span>
                  <span className="flex-1 overflow-x-auto whitespace-nowrap">{ollamaCommand}</span>
                  <button
                    onClick={handleCopy}
                    className="p-1 px-2 rounded bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 transition-colors shrink-0 cursor-pointer flex items-center gap-1 text-[10px]"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex gap-3">
              <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 text-xs font-mono font-bold flex items-center justify-center shrink-0">3</span>
              <div>
                <p className="text-xs font-sans font-bold text-slate-800">Integrate into Apps</p>
                <p className="text-[11px] text-slate-500">
                  Ollama runs a local OpenAI-compatible API at <span className="text-slate-700 font-medium font-mono">http://localhost:11434/v1</span>. You can point your favorite developer tool (VSCode Continue, Open-WebUI, Cursor, etc.) to this server for offline completions!
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: WebGPU */}
      {activeTab === 'webgpu' && (
        <div className="space-y-4">
          <p className="text-xs font-sans text-slate-500 leading-relaxed">
            WebGPU allows you to download and run optimized neural networks completely inside your browser sandbox. It uses direct hardware-level GPU acceleration without downloading any external software at all!
          </p>

          <div className="space-y-3">
            <div className="flex gap-3">
              <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 text-xs font-mono font-bold flex items-center justify-center shrink-0">1</span>
              <div>
                <p className="text-xs font-sans font-bold text-slate-800">Confirm WebGPU Support</p>
                <p className="text-[11px] text-slate-500">
                  WebGPU is currently fully supported on latest versions of Chrome, Edge, and Opera. WebGPU support on Mac Safari requires macOS 14. {specs.webGpuSupported ? (
                    <span className="text-emerald-600 font-semibold block mt-0.5">Your browser supports WebGPU! 🎉 You are good to go.</span>
                  ) : (
                    <span className="text-amber-600 font-semibold block mt-0.5">⚠️ WebGPU is disabled. Try switching to a modern Chromium-based browser (Chrome/Edge).</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 text-xs font-mono font-bold flex items-center justify-center shrink-0">2</span>
              <div>
                <p className="text-xs font-sans font-bold text-slate-800">How WebGPU Libraries Work</p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Libraries like <a href="https://webllm.mlc.ai/" target="_blank" rel="noopener noreferrer" className="text-indigo-600 font-bold underline hover:text-indigo-750">WebLLM</a> or <a href="https://huggingface.co/docs/transformers.js/index" target="_blank" rel="noopener noreferrer" className="text-indigo-600 font-bold underline hover:text-indigo-750">Transformers.js</a> download model files directly from HuggingFace, caching them in your browser's Cache Storage. Every future page load runs instantly offline from disk.
                </p>
              </div>
            </div>

            <div className="flex gap-3 font-sans bg-indigo-50 rounded-xl p-3 border border-indigo-100">
              <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <p className="text-[11px] text-indigo-805 leading-relaxed">
                <strong>Tip:</strong> Keep model size under 2.5 GB when running in-browser, as browsers restrict the amount of VRAM allocation (usually ~3GB total) allowed per web page thread to prevent system memory lockups.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab: GUI */}
      {activeTab === 'gui' && (
        <div className="space-y-4">
          <p className="text-xs font-sans text-slate-500 leading-relaxed">
            If you hate command terminals and want a rich, gorgeous mouse-driven UI like ChatGPT but 100% offline, use native desktop packages designed for hardware parsing.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-slate-50/50 border border-slate-200 rounded-xl p-4">
              <h4 className="text-xs font-sans font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-600" />
                LM Studio
              </h4>
              <p className="text-[10px] text-slate-500 leading-relaxed mb-3">
                Industry-standard local model explorer with a built-in search engine connected to HuggingFace. Allows easy RAM/VRAM offloading configurations.
              </p>
              <a
                href="https://lmstudio.ai"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center text-[11px] bg-white hover:bg-slate-50 text-indigo-600 border border-indigo-200 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
              >
                Download LM Studio
              </a>
            </div>

            <div className="bg-slate-50/50 border border-slate-200 rounded-xl p-4">
              <h4 className="text-xs font-sans font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                Jan.ai
              </h4>
              <p className="text-[10px] text-slate-500 leading-relaxed mb-3">
                A clean, open-source desktop interface built with Electron which auto-detects Nvidia GPUs, Mac Silicon and AMD cards natively, supporting extensions.
              </p>
              <a
                href="https://jan.ai"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center text-[11px] bg-white hover:bg-slate-50 text-indigo-600 border border-indigo-200 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
              >
                Download Jan.ai
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
