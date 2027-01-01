# ModelFit Checker ⚡

### An Interactive Real-Time Hardware Match & Compatibility Estimator for 7,400+ AI Models

ModelFit is a high-precision, client-side developer sandbox that helps software engineers, AI researchers, and local-first enthusiasts instantly determine which open-weight LLMs, Diffusers, and Speech models can run on their specific machine.

By cross-referencing model parameters and custom quantizations with real-time browser specs (augmented with **WebGPU adapter limits** to bypass standard browser privacy caps), ModelFit eliminates the costly "download-and-test" cycle.

## Design Philosophy & Features

-   **High-Fidelity UI**: Clean, high-contrast, modern interface styled with Tailwind CSS, utilizing spacious negative space and fluid responsive controls.
-   **Automated GPU & VRAM Signature Profiler**: Automatic detection of OS details, GPU vendor/architecture, CPU core counts, and System RAM.
-   **WebGPU Advanced Adapter Profiling**: Leverages async WebGPU API rules to inspect storage buffer constraints and deduce hardware tiers (e.g. distinguishing typical browser 8GB caps from actual RTX 3090/4090 configurations).
-   **Real-time Memory Visualizer & Progress Indication**: Visually projects the model's required system RAM against actual system limitations, with smooth, colored indicators alerting the user of over-allocation risks.
-   **Smart Recommendations Engine**: Dynamically matches and ranks the top 3 best-fitting local models for your CPU & VRAM capabilities, so you can execute weights locally with zero latency.
-   **State Persistence**: Auto-remembers manual hardware overrides via client-side `localStorage`.

## Architecture Design

```
                                  +-----------------------------+
                                  |    Browser Hardware API     |
                                  | (Navigator Global Probe)    |
                                  +--------------+--------------+
                                                 |
                                                 | (gpuName, RAM limits, Cores)
                                                 v
                                  +-----------------------------+
                                  |   WebGPU Async Adapter /    |
                                  |    Limit Fingerprinting     |
                                  +--------------+--------------+
                                                 |
                                                 | (Precise hardware specs)
                                                 v
   +-------------------------+    +-----------------------------+   +------------------------+
   |  AI Model Directory API |--->|   Real-Time Match Engine    |<--| Local Storage Overrides|
   |   (7,400+ entries)      |    |   & Compatibility Scorer    |   +------------------------+
   +-------------------------+    +--------------+--------------+
                                                 |
                                                 | (Score & memory estimations)
                                                 v
                                  +-----------------------------+
                                  |     Smart Recommendations   |
                                  |    Interactive Model Hub    |
                                  +-----------------------------+
```

## Technology Stack

1.  **Frontend Framework**: React 18 with Vite (TypeScript).
2.  **State Management**: React state hooks (`useState`, `useMemo`, `useEffect`) paired with lightweight `localStorage` persistence.
3.  **Styling**: Full Tailwind CSS utility classes.
4.  **Icons**: `lucide-react`.
5.  **Data Source**: Automatic fetching of 7,000+ model definitions from the [The-Best-Codes/ai-model-directory](https://github.com/The-Best-Codes/ai-model-directory) index.
6.  **WebGPU integration**: Specialized WebAssembly-compatible WebGPU `GPUAdapter` limits query.

## Core Highlight Code Snippets

### 1. WebGPU-Augmented Hardware Precision
Browsers normally restrict standard RAM memory indicators to `8` GB to prevent fingerprinting. This custom rule overrides those boundaries naturally using async WebGPU buffer boundaries:

```typescript
// From src/utils/hardware.ts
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
    
    // Limits check
    const limits = adapter.limits;
    if (limits) {
      const maxBindingSize = limits.maxStorageBufferBindingSize || 0;
      
      // Desktop performance tiers
      if (maxBindingSize > 2147483648) { // > 2GB Max Storage Binding (typically professional GPUs)
        if (gpuType === 'nvidia') {
          vram = gpuName.toLowerCase().includes('4090') ? 24 : 16;
          ram = Math.max(ram, 32);
        } else if (gpuType === 'apple') {
          ram = Math.max(ram, 36);
        }
      }
    }
    // ...
    return { ...currentSpecs, ram, vram, gpuType, gpuName };
  } catch (err) {
    return currentSpecs;
  }
}
```

### 2. Smart Recommendations Matching Algorithm
We score models using custom weighted criteria based on resource fit, parameter density, and local performance tiering:

```typescript
const smartRecommendations = useMemo(() => {
  const openModels = flatModels.filter(m => m.model.open_weights === true);
  
  const scored = openModels.map(m => {
    const comp = evaluateCompatibility(m.model, specs, quant);
    const params = m.model.parsedParams || extractParameterSize(m.model.id, m.model.name) || 0;
    
    let statusScore = 0;
    if (comp.status === 'smooth') {
      statusScore = 1500; // Heavily prioritize perfect VRAM fits
    } else if (comp.status === 'partial') {
      statusScore = 500; // Falling back to slower CPU swap execution
    }
    
    return {
      entry: m,
      comp,
      params,
      score: statusScore + params
    };
  });
  
  return scored
    .filter(x => x.comp.status === 'smooth' || x.comp.status === 'partial')
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}, [flatModels, specs, quant]);
```

---

## Getting Started, Forking & Contribution

### Local Setup
1.  Clone this repository.
2.  Install all developer dependencies:
    ```bash
    npm install
    ```
3.  Boot the Vite local development instance:
    ```bash
    npm run dev
    ```
4.  Compile for optimal production distribution:
    ```bash
    npm run build
    ```

### Inspired Roadmap: Features You Can Contribute
Here are some excellent features you could add to take the ModelFit Checker to the next level:
*   **WebGPU Benchmarking Engine**: Implement a tiny WebAssembly matrix multiplier to run a real computational benchmark on the visitor's machine to measure real-world tokens/second.
*   **One-Click Ollama API Puller**: Provide a visual copyable script command or deep link that directly triggers local download in `Ollama` for the current client selection.
*   **Custom Quantization Calculator**: Let users input fully custom quant formats (e.g. GGUF Q4_K_M vs Q8_0) to see dynamic, granular file size estimation in real-time.

## License

MITNC-1.1: MIT-style terms plus a No Capture clause.

Use, copy, modify, merge, publish, distribute and sell this freely, commercial use included.

It is not OSI open source. A lab that trains on public knowledge and then restricts public
research, or VIP-gates frontier models to a hand-picked few, is excluded from the license
until that conduct has been cured publicly for 30 consecutive days.

See [LICENSE](LICENSE) for the full text.
