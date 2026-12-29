(function initSBRAudio(root) {
  const MAX_CACHE_PCM_BYTES = 3 * 1024 * 1024; // ~65s at 24kHz s16le mono

  function pcm16BytesToFloat32(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const sampleCount = Math.floor(bytes.byteLength / 2);
    const samples = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i += 1) {
      samples[i] = view.getInt16(i * 2, true) / 32768;
    }
    return samples;
  }

  function concatUint8Arrays(arrays, totalLength) {
    const merged = new Uint8Array(totalLength);
    let offset = 0;
    for (const part of arrays) {
      merged.set(part, offset);
      offset += part.byteLength;
    }
    return merged;
  }

  function createAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    return new AudioCtx();
  }

  async function ensureAudioContextRunning(ctx) {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  }

  function playEncodedBuffer(ctx, arrayBuffer, hooks = {}) {
    let stopped = false;
    let currentSource = null;

    const promise = (async () => {
      await ensureAudioContextRunning(ctx);
      if (stopped || hooks.isCancelled?.()) {
        return;
      }

      const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      if (stopped || hooks.isCancelled?.()) {
        return;
      }

      await new Promise((resolve) => {
        const source = ctx.createBufferSource();
        currentSource = source;
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        source.onended = () => {
          currentSource = null;
          resolve();
        };
        source.start(0);
      });
    })();

    return {
      promise,
      stop() {
        stopped = true;
        if (currentSource) {
          try {
            currentSource.stop();
          } catch (_) {
            /* ignore */
          }
          currentSource = null;
        }
      }
    };
  }

  function playPcm16Buffer(ctx, pcmBytes, sampleRate = 24000, hooks = {}) {
    let stopped = false;
    let currentSource = null;

    const promise = (async () => {
      await ensureAudioContextRunning(ctx);
      if (stopped || hooks.isCancelled?.()) {
        return;
      }

      const samples = pcm16BytesToFloat32(pcmBytes);
      if (!samples.length) {
        return;
      }

      const audioBuffer = ctx.createBuffer(1, samples.length, sampleRate);
      audioBuffer.copyToChannel(samples, 0);

      await new Promise((resolve) => {
        const source = ctx.createBufferSource();
        currentSource = source;
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        source.onended = () => {
          currentSource = null;
          resolve();
        };
        source.start(0);
      });
    })();

    return {
      promise,
      stop() {
        stopped = true;
        if (currentSource) {
          try {
            currentSource.stop();
          } catch (_) {
            /* ignore */
          }
          currentSource = null;
        }
      }
    };
  }

  function createPcmStreamPlayer(ctx, options = {}) {
    let sampleRate = Number(options.sampleRate) || 24000;
    let prebufferSeconds = Number(options.prebufferSeconds) || 0.65;
    const maxPrebufferSeconds = 1.25;
    let stopped = false;
    let finished = false;
    let playbackStarted = false;
    let nextPlayTime = 0;
    let tailByte = null;
    let pendingChunks = [];
    let pendingSamples = 0;
    let collectedChunks = [];
    let collectedBytes = 0;
    let collectOverflow = false;
    const activeSources = new Set();

    let resolveDone;
    let rejectDone;
    const donePromise = new Promise((resolve, reject) => {
      resolveDone = resolve;
      rejectDone = reject;
    });

    function checkComplete() {
      if (stopped) {
        resolveDone({ cancelled: true, sampleRate, pcmBytes: null });
        return;
      }
      if (finished && pendingChunks.length === 0 && activeSources.size === 0) {
        const pcmBytes =
          !collectOverflow && collectedBytes > 0
            ? concatUint8Arrays(collectedChunks, collectedBytes)
            : null;
        resolveDone({ cancelled: false, sampleRate, pcmBytes });
      }
    }

    function scheduleFloatChunk(samples) {
      if (stopped || !samples.length) {
        return;
      }

      const buffer = ctx.createBuffer(1, samples.length, sampleRate);
      buffer.copyToChannel(samples, 0);

      const now = ctx.currentTime;
      if (playbackStarted && nextPlayTime > 0 && nextPlayTime < now - 0.02) {
        prebufferSeconds = Math.min(maxPrebufferSeconds, prebufferSeconds + 0.2);
      }

      const startAt = Math.max(nextPlayTime, now + 0.03);
      nextPlayTime = startAt + buffer.duration;
      playbackStarted = true;

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      activeSources.add(source);
      source.onended = () => {
        activeSources.delete(source);
        checkComplete();
      };
      source.start(startAt);
    }

    function flushPending() {
      if (!pendingChunks.length || stopped) {
        return;
      }
      let merged;
      if (pendingChunks.length === 1) {
        merged = pendingChunks[0];
      } else {
        merged = new Float32Array(pendingSamples);
        let offset = 0;
        for (const chunk of pendingChunks) {
          merged.set(chunk, offset);
          offset += chunk.length;
        }
      }
      pendingChunks = [];
      pendingSamples = 0;
      scheduleFloatChunk(merged);
    }

    function pushPcmBytes(rawBytes, chunkSampleRate) {
      if (stopped || !rawBytes || !rawBytes.byteLength) {
        return;
      }
      if (chunkSampleRate && Number(chunkSampleRate) > 0) {
        sampleRate = Number(chunkSampleRate);
      }

      let bytes = rawBytes;
      if (tailByte !== null) {
        const combined = new Uint8Array(rawBytes.byteLength + 1);
        combined[0] = tailByte;
        combined.set(rawBytes, 1);
        bytes = combined;
        tailByte = null;
      }

      if (bytes.byteLength % 2 === 1) {
        tailByte = bytes[bytes.byteLength - 1];
        bytes = bytes.subarray(0, bytes.byteLength - 1);
      }

      if (!bytes.byteLength) {
        return;
      }

      if (!collectOverflow) {
        if (collectedBytes + bytes.byteLength <= MAX_CACHE_PCM_BYTES) {
          collectedChunks.push(bytes.slice());
          collectedBytes += bytes.byteLength;
        } else {
          collectOverflow = true;
          collectedChunks = [];
          collectedBytes = 0;
        }
      }

      const floats = pcm16BytesToFloat32(bytes);
      if (playbackStarted) {
        scheduleFloatChunk(floats);
      } else {
        pendingChunks.push(floats);
        pendingSamples += floats.length;
        if (pendingSamples >= Math.floor(prebufferSeconds * sampleRate)) {
          flushPending();
        }
      }
    }

    function finish() {
      if (stopped) {
        return;
      }
      finished = true;
      flushPending();
      checkComplete();
    }

    function fail(error) {
      if (stopped) {
        return;
      }
      stopInternal();
      rejectDone(error instanceof Error ? error : new Error(String(error || "Audio stream failed")));
    }

    function stopInternal() {
      stopped = true;
      pendingChunks = [];
      pendingSamples = 0;
      collectedChunks = [];
      collectedBytes = 0;
      for (const source of activeSources) {
        try {
          source.stop();
        } catch (_) {
          /* ignore */
        }
      }
      activeSources.clear();
    }

    function stop() {
      if (stopped) {
        return;
      }
      stopInternal();
      resolveDone({ cancelled: true, sampleRate, pcmBytes: null });
    }

    return {
      pushPcmBytes,
      finish,
      fail,
      stop,
      done: donePromise
    };
  }

  function playBreezeStream(ctx, text, options = {}, hooks = {}) {
    let port = null;
    let player = null;
    let stopped = false;
    let streamDone = false;

    const promise = (async () => {
      await ensureAudioContextRunning(ctx);
      if (stopped || hooks.isCancelled?.()) {
        return { cancelled: true, sampleRate: 24000, pcmBytes: null };
      }

      player = createPcmStreamPlayer(ctx, {
        prebufferSeconds: options.prebufferSeconds || 0.65
      });

      port = chrome.runtime.connect({ name: "breeze-tts-stream" });

      port.onMessage.addListener((message) => {
        if (stopped || hooks.isCancelled?.()) {
          return;
        }
        if (message?.type === "chunk" && message.audioBase64) {
          const bytes = root.SBRShared.decodeBase64(message.audioBase64);
          player.pushPcmBytes(bytes, message.sampleRate);
        } else if (message?.type === "done") {
          streamDone = true;
          player.finish();
          try {
            port?.disconnect();
          } catch (_) {
            /* ignore */
          }
          port = null;
        } else if (message?.type === "error") {
          streamDone = true;
          player.fail(new Error(message.error || "BreezeTTS2 stream failed"));
          try {
            port?.disconnect();
          } catch (_) {
            /* ignore */
          }
          port = null;
        }
      });

      port.onDisconnect.addListener(() => {
        port = null;
        if (!stopped && !streamDone) {
          const runtimeError = chrome.runtime.lastError?.message;
          player.fail(new Error(runtimeError || "BreezeTTS2 audio stream interrupted"));
        }
      });

      port.postMessage({
        type: "start",
        text,
        options
      });

      return await player.done;
    })();

    return {
      promise,
      stop() {
        stopped = true;
        if (port) {
          try {
            port.disconnect();
          } catch (_) {
            /* ignore */
          }
          port = null;
        }
        if (player) {
          player.stop();
        }
      }
    };
  }

  root.SBRAudio = {
    createAudioContext,
    ensureAudioContextRunning,
    pcm16BytesToFloat32,
    playEncodedBuffer,
    playPcm16Buffer,
    createPcmStreamPlayer,
    playBreezeStream
  };
})(typeof globalThis !== "undefined" ? globalThis : self);
