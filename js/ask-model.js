(function () {
  const vendor = new URL('../assets/vendor/wllama-2.3.7/', document.currentScript.src);
  const downloader = new URL('ask-download.js', document.currentScript.src);
  const modelURL = 'https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/50968a4468ef4233ed78cd7c3de230dd1d61a56b/Qwen3-0.6B-Q4_K_M.gguf';
  const modelBytes = 396705472;
  const directory = 'portfolio-local-ai';
  const filename = 'qwen3-0.6b-50968a4-q4_k_m.gguf';
  let runtime;

  function supported() {
    return window.isSecureContext && location.protocol !== 'file:' && !!navigator.storage?.getDirectory &&
      typeof Worker !== 'undefined' && typeof window.WebAssembly?.Exception === 'function';
  }

  async function cachedFile() {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle(directory);
      await dir.getFileHandle(filename + '.ready');
      const handle = await dir.getFileHandle(filename);
      const file = await handle.getFile();
      return file.size === modelBytes ? file : null;
    } catch (error) {
      if (error.name === 'NotFoundError') return null;
      throw error;
    }
  }

  async function cached() {
    return runtime?.isModelLoaded() || Boolean(await cachedFile());
  }

  function download(signal, onStatus) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(downloader);
      function finish(error) {
        signal.removeEventListener('abort', cancel);
        worker.terminate();
        if (error) reject(error);
        else resolve();
      }
      const cancel = () => finish(new DOMException('Stopped', 'AbortError'));
      worker.onerror = () => finish(new Error('The model download worker could not run.'));
      worker.onmessage = ({ data }) => {
        if (data.error) finish(new Error(data.error));
        else if (data.done) finish();
        else onStatus('Downloading model… ' + data.percent + '%');
      };
      signal.addEventListener('abort', cancel, { once: true });
      if (signal.aborted) { cancel(); return; }
      onStatus('Downloading model… 0%');
      worker.postMessage({ url: modelURL, bytes: modelBytes, directory, filename });
    });
  }

  function weights(allowDownload, signal, onStatus) {
    async function readOrDownload() {
      signal.throwIfAborted();
      let file = await cachedFile();
      if (!file) {
        if (!allowDownload) throw new Error('The downloaded model is no longer in browser storage.');
        await download(signal, onStatus);
        file = await cachedFile();
        if (!file) throw new Error('The model could not be saved on this device.');
      }
      signal.throwIfAborted();
      onStatus('Loading the model on this device…');
      return file;
    }
    return navigator.locks ? navigator.locks.request(directory, { signal }, readOrDownload) : readOrDownload();
  }

  async function complete(prompt, { allowDownload, signal, onStatus }, { prefix = '', limit, stage, grammar }) {
    signal.throwIfAborted();
    if (!runtime?.isModelLoaded()) {
      const { Wllama } = await import(new URL('index.min.js', vendor).href);
      const blob = await weights(allowDownload, signal, onStatus);
      signal.throwIfAborted();
      const next = new Wllama({ 'single-thread/wllama.wasm': new URL('wllama.wasm', vendor).href },
        { suppressNativeLog: true });
      try {
        await next.loadModel([blob], { n_threads: 1, n_ctx: 2048, n_batch: 128, seed: 42 });
        runtime = next;
      } catch (error) {
        await next.exit().catch(() => {});
        throw error;
      }
    }
    signal.throwIfAborted();
    onStatus(stage);
    const output = await runtime.createCompletion(prompt + prefix, {
      nPredict: limit, useCache: true, abortSignal: signal,
      sampling: { temp: 0.1, top_k: 10, top_p: 0.85, penalty_repeat: 1.05, ...(grammar && { grammar }) },
      onNewToken(_token, _piece, text, controls) {
        if (prefix && text.includes('}')) controls.abortSignal();
      }
    });
    signal.throwIfAborted();
    if (!prefix) return output.trim();
    const end = output.indexOf('}');
    return prefix + (end < 0 ? output : output.slice(0, end + 1));
  }

  function generate(prompt, options, prose) {
    return complete(prompt, options, { prefix: prose ? '' : '{"answer":"', limit: prose ? 120 : 160, stage: 'Writing an answer from the portfolio…' });
  }

  async function rewrite(prompt, options, topics) {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0, topics.length);
    const grammar = 'root ::= [' + letters + ']';
    const choice = await complete(prompt, options, { grammar, limit: 1, stage: 'Finding the relevant portfolio topic…' });
    const topic = topics[letters.indexOf(choice)];
    return choice && topic && topic !== 'not in portfolio' ? topic : '';
  }

  window.PortfolioModel = { supported, cached, generate, rewrite };
})();
