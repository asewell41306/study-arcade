window.ArcadeFX = (function () {
  let audioCtx = null;
  let analyser = null;
  let freqData = null;
  let isMuted = false;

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

  // Study Coin Bank & Armory Upgrades Bridge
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

  return { initAudio, toggleMute, playTone, getEnergy, drawEqualizer, StudyBridge };
})();
