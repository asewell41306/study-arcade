window.ArcadeFX = (function () {
  let audioCtx = null;
  let analyser = null;
  let freqData = null;
  let isMuted = false;
  let bgInterval = null;
  let stepIndex = 0;
  let activeTheme = null;

  let lastWave = 1;
  let bannerTimer = 0;
  let bannerText = "";

  const THEMES = {
    atla: {
      tempo: 460,
      wave: "triangle",
      vol: 0.08,
      notes: [
        [329.63, 1.5], [293.66, 0.5], [261.63, 2],
        [329.63, 1.5], [293.66, 0.5], [220.00, 2],
        [261.63, 1], [293.66, 1], [329.63, 1.5], [293.66, 0.5],
        [261.63, 2], [0, 1]
      ]
    },
    starwars: {
      tempo: 260,
      wave: "sawtooth",
      vol: 0.06,
      notes: [
        [196.00, 0.5], [196.00, 0.5], [196.00, 0.5],
        [261.63, 2], [392.00, 2],
        [349.23, 0.4], [329.63, 0.4], [293.66, 0.4], [523.25, 2], [392.00, 1],
        [349.23, 0.4], [329.63, 0.4], [293.66, 0.4], [523.25, 2], [392.00, 1],
        [0, 1]
      ]
    },
    hogwarts: {
      tempo: 340,
      wave: "sine",
      vol: 0.09,
      notes: [
        [246.94, 1], [329.63, 1.5], [392.00, 0.5], [369.99, 1],
        [329.63, 2], [493.88, 1], [440.00, 2.5], [369.99, 2.5],
        [329.63, 1.5], [392.00, 0.5], [369.99, 1], [311.13, 2], [349.23, 1], [246.94, 2.5],
        [0, 1]
      ]
    },
    strangerthings: {
      tempo: 175,
      wave: "sawtooth",
      vol: 0.065,
      notes: [
        [130.81, 0.8], [164.81, 0.8], [196.00, 0.8], [246.94, 0.8],
        [261.63, 0.8], [246.94, 0.8], [196.00, 0.8], [164.81, 0.8]
      ]
    },
    mario: {
      tempo: 190,
      wave: "square",
      vol: 0.055,
      notes: [
        [659.25, 0.7], [659.25, 0.7], [0, 0.7], [659.25, 0.7],
        [0, 0.7], [523.25, 0.7], [659.25, 1.2], [783.99, 1.5],
        [0, 1.2], [392.00, 1.5], [0, 1.5]
      ]
    },
    // Swashbuckling 6/8 Sea Shanty Reel (Pirates of the Caribbean)
    pirates: {
      tempo: 185,
      wave: "sawtooth",
      vol: 0.065,
      notes: [
        [293.66, 0.8], [349.23, 0.8], [440.00, 1.2], [440.00, 0.8],
        [440.00, 0.8], [493.88, 0.8], [523.25, 1.2], [523.25, 0.8],
        [523.25, 0.8], [587.33, 0.8], [493.88, 1.2], [493.88, 0.8],
        [440.00, 0.8], [392.00, 0.8], [440.00, 1.6], [0, 0.8]
      ]
    }
  };

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      analyser.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function startTheme(themeKey) {
    initAudio();
    if (activeTheme === themeKey && bgInterval) return;
    stopTheme();
    const theme = THEMES[themeKey];
    if (!theme) return;
    activeTheme = themeKey;
    stepIndex = 0;

    bgInterval = setInterval(() => {
      if (isMuted || !audioCtx || audioCtx.state !== "running") return;
      const [freq, durMult] = theme.notes[stepIndex % theme.notes.length];
      stepIndex++;
      if (freq > 0) {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = theme.wave;
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        gain.connect(analyser);

        const noteSecs = (theme.tempo / 1000) * durMult * 0.9;
        gain.gain.setValueAtTime(theme.vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + noteSecs);
        osc.start(now);
        osc.stop(now + noteSecs);
      }
    }, theme.tempo);
  }

  function stopTheme() {
    if (bgInterval) {
      clearInterval(bgInterval);
      bgInterval = null;
    }
    activeTheme = null;
  }

  function toggleMute() {
    initAudio();
    isMuted = !isMuted;
    return isMuted;
  }

  function playTone({ type = "sine", startFreq = 440, endFreq = 880, duration = 0.15, volume = 0.18, steps = null }) {
    if (isMuted) return;
    initAudio();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.connect(gain);
    gain.connect(analyser);

    if (Array.isArray(steps) && steps.length > 0) {
      steps.forEach(([freq, offset]) => osc.frequency.setValueAtTime(freq, now + offset));
    } else {
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.start(now);
    osc.stop(now + duration);
  }

  // Universal Progressive Difficulty Escalator
  function resetWave() {
    lastWave = 1;
    bannerTimer = 0;
  }

  function getWaveState(elapsedSeconds, score = 0) {
    // Advances 1 wave every 15 seconds OR every 12 points
    const wave = 1 + Math.floor(elapsedSeconds / 15 + score / 12);
    if (wave > lastWave) {
      lastWave = wave;
      bannerText = `⚠️ WAVE ${wave} — SPEED UP!`;
      bannerTimer = 95;
      playTone({ type: "triangle", steps: [[440, 0], [554.37, 0.08], [659.25, 0.16]], duration: 0.3, volume: 0.2 });
    }
    return {
      wave,
      speedMult: Math.min(2.35, 1 + (wave - 1) * 0.16),
      spawnMult: Math.max(0.42, 1 - (wave - 1) * 0.09),
      coinBonus: Math.floor((wave - 1) * 2)
    };
  }

  function drawWaveBanner(ctx, width) {
    if (bannerTimer <= 0) return;
    bannerTimer--;
    ctx.save();
    ctx.globalAlpha = Math.min(1, bannerTimer / 20);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(width / 2 - 145, 68, 290, 36, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fde047";
    ctx.font = "bold 15px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(bannerText, width / 2, 86);
    ctx.restore();
  }

  function getEnergy() {
    if (!analyser || !freqData) return 0;
    analyser.getByteFrequencyData(freqData);
    let sum = 0;
    for (let i = 0; i < 16; i++) sum += freqData[i];
    return sum / (16 * 255);
  }

  function drawEqualizer(ctx, width, baseY, color = "rgba(56, 189, 248, 0.35)", frame = 0) {
    const bars = 24;
    const barW = width / bars;
    for (let b = 0; b < bars; b++) {
      const val = freqData ? freqData[b % freqData.length] / 255 : 0;
      const idle = (Math.sin(frame * 0.06 + b * 0.45) + 1) * 3.5;
      const barH = 6 + idle + val * 62;
      ctx.fillStyle = color;
      ctx.fillRect(b * barW + 2, baseY - barH, barW - 4, barH);
    }
  }

  const StudyBridge = {
    getCoins: () => parseInt(localStorage.getItem("studyCoins") || "0", 10),
    getUpgrades: () => JSON.parse(localStorage.getItem("arcadeUpgrades") || "{}"),
    addCoins: (amt) => {
      const mult = StudyBridge.getUpgrades().doubleCoins ? 2 : 1;
      const earned = amt * mult;
      const total = StudyBridge.getCoins() + earned;
      localStorage.setItem("studyCoins", total);
      return { earned, total };
    }
  };

  return {
    initAudio, startTheme, stopTheme, toggleMute, playTone,
    resetWave, getWaveState, drawWaveBanner,
    getEnergy, drawEqualizer, StudyBridge
  };
})();
