(() => {
    "use strict";

    /* =====================================================================
       CONSTANTS & CONFIGURATION
       ===================================================================== */
    const SVG_NS = "http://www.w3.org/2000/svg";
    const VIEW_W = 900;
    const GROUND_Y = 228;
    const PLAYER_X = 76;

    // 3-part Yoruba cycle every 700 points: Àlẹ́ (evening blue) → Òsán (day) → Òru (deep dark night)
    const CYCLES = [
      { id: "ale",  label: "Àlẹ́", musicMode: "night", filterHz: 1400 },
      { id: "osan", label: "Òsán", musicMode: "day",   filterHz: 2850 },
      { id: "oru",  label: "Òru",  musicMode: "night", filterHz: 960  }
    ];

    const SPEED_MODES = {
      slow: { start: 245, accel: 8.5,  max: 680, label: "Start: Slow" },
      fast: { start: 315, accel: 11.5, max: 740, label: "Start: Fast" }
    };

    const GRAVITY = 2150;
    const FAST_DROP_GRAVITY = 4900;
    const JUMP_VEL = -665;
    const SCORE_RATE = 10.5;
    const DAY_NIGHT_INTERVAL = 700;
    const BIRD_UNLOCK_SCORE = 450;
    const ROLLOVER_MOD = 1000000;
    const STORAGE_KEY = "ere_ijapa_store";

    /* =====================================================================
       DOM REFERENCES
       ===================================================================== */
    const htmlEl = document.documentElement;
    const stage = document.getElementById("stage");
    const layerStars = document.getElementById("layerStars");
    const shootingStar = document.getElementById("shootingStar");
    const layerFireflies = document.getElementById("layerFireflies");
    const owlSprite = document.getElementById("owlSprite");
    const owlWingUp = document.getElementById("owlWingUp");
    const owlWingDown = document.getElementById("owlWingDown");
    const layerClouds = document.getElementById("layerClouds");
    const layerFarScenery = document.getElementById("layerFarScenery");
    const layerHarmattan = document.getElementById("layerHarmattan");
    const layerRain = document.getElementById("layerRain");
    const lightningFlash = document.getElementById("lightningFlash");
    const lightningBolt = document.getElementById("lightningBolt");
    const layerGroundDetails = document.getElementById("layerGroundDetails");
    const layerObstacles = document.getElementById("layerObstacles");
    const layerParticles = document.getElementById("layerParticles");

    const moonDisc = document.getElementById("moonDisc");
    const moonCutout = document.getElementById("moonCutout");
    const moonGlow = document.getElementById("moonGlow");
    const sunGlow = document.getElementById("sunGlow");
    const sunMid = document.getElementById("sunMid");
    const sunCore = document.getElementById("sunCore");
    const layerOsanBirds = document.getElementById("layerOsanBirds");
    const layerOsanLeaves = document.getElementById("layerOsanLeaves");

    const playerEl = document.getElementById("player");
    const playerShadow = document.getElementById("playerShadow");
    const ijapaStanding = document.getElementById("ijapaStanding");
    const ijapaDuck = document.getElementById("ijapaDuck");
    const ijapaCrash = document.getElementById("ijapaCrash");
    const legsA = document.getElementById("legsA");
    const legsB = document.getElementById("legsB");
    const legsJump = document.getElementById("legsJump");

    const hudBanner = document.getElementById("hudBanner");
    const overlayIdle = document.getElementById("overlayIdle");
    const overlayOver = document.getElementById("overlayOver");
    const btnRestart = document.getElementById("btnRestart");

    const btnSpeedToggle = document.getElementById("btnSpeedToggle");
    const speedToggleText = document.getElementById("speedToggleText");
    const scoreCurrentEl = document.getElementById("scoreCurrent");
    const scoreHighEl = document.getElementById("scoreHigh");
    const scoreHighLabel = document.getElementById("scoreHighLabel");

    function setSvgVisible(node, visible) {
      if (!node) return;
      node.style.display = visible ? "" : "none";
      if (visible) node.removeAttribute("hidden");
      else node.setAttribute("hidden", "");
    }

    /* =====================================================================
       RESPONSIVE SVG FRAMING (Big & Crisp on Mobile, Tablet & Desktop)
       ===================================================================== */
    let currentMoonX = 722;
    let harvestMoonUnlocked = false;

    function updateResponsiveViewBox() {
      const w = window.innerWidth;
      let vbX = 0;
      let vbW = 900;

      if (w < 520) {
        vbX = 36;
        vbW = 540;
      } else if (w < 760) {
        vbX = 24;
        vbW = 690;
      }

      stage.setAttribute("viewBox", `${vbX} 0 ${vbW} 280`);

      currentMoonX = vbX + vbW * 0.8;
      moonDisc.setAttribute("cx", currentMoonX.toFixed(1));
      moonGlow.setAttribute("cx", currentMoonX.toFixed(1));
      if (sunGlow) sunGlow.setAttribute("cx", currentMoonX.toFixed(1));
      if (sunMid)  sunMid.setAttribute("cx", currentMoonX.toFixed(1));
      if (sunCore) sunCore.setAttribute("cx", currentMoonX.toFixed(1));
      moonCutout.setAttribute("cx", (currentMoonX + (harvestMoonUnlocked ? 53 : 8)).toFixed(1));

      hudBanner.setAttribute("x", (vbX + vbW * 0.5).toFixed(1));
    }

    window.addEventListener("resize", updateResponsiveViewBox);
    window.addEventListener("orientationchange", () => setTimeout(updateResponsiveViewBox, 80));

    /* =====================================================================
       SAFE LOCALSTORAGE (High Score & Speed Mode)
       ===================================================================== */
    function loadStore() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { highScore: 0, speedMode: "slow" };
        const parsed = JSON.parse(raw);
        return {
          highScore: Math.max(0, Number(parsed.highScore) || 0),
          speedMode: parsed.speedMode === "fast" ? "fast" : "slow"
        };
      } catch {
        return { highScore: 0, speedMode: "slow" };
      }
    }

    function saveStore() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      } catch {
        // Ignore privacy/quota errors gracefully
      }
    }

    const store = loadStore();

    /* =====================================================================
       WEB AUDIO FOLK LOOP + HARMONIZED SFX (Zero External Files)
       ===================================================================== */
    const NOTE_HZ = {
      B1: 61.74,
      C2: 65.41, D2: 73.42, E2: 82.41, G2: 98.00, A2: 110.00, B2: 123.47,
      C3: 130.81, D3: 146.83, E3: 164.81, Fs3: 185.00, G3: 196.00, A3: 220.00, B3: 246.94,
      C4: 261.63, D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392.00, A4: 440.00, B4: 493.88,
      C5: 523.25, D5: 587.33, E5: 659.25, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77
    };

    const PROGRESSIONS = {
      night: [
        { bass: "E2", fifth: "B2", chord: ["G3", "B3", "D4", "Fs4"] },
        { bass: "C2", fifth: "G2", chord: ["E3", "G3", "B3", "D4"] },
        { bass: "D2", fifth: "A2", chord: ["Fs3", "A3", "B3", "E4"] },
        { bass: "B1", fifth: "Fs3", chord: ["D3", "A3", "D4", "Fs4"] }
      ],
      day: [
        { bass: "G2", fifth: "D3", chord: ["B3", "D4", "Fs4", "A4"] },
        { bass: "E2", fifth: "B2", chord: ["G3", "B3", "D4", "G4"] },
        { bass: "C2", fifth: "G2", chord: ["E3", "G3", "B3", "D4"] },
        { bass: "D2", fifth: "A2", chord: ["Fs3", "A3", "B3", "E4"] }
      ]
    };

    const KALIMBA_PATTERNS = {
      night: [
        ["E4", null, "G4", "B4", null, "A4", "G4", null, "E4", "D4", null, "B3"],
        ["E4", null, "G4", null, null, "A4", "B4", null, "G4", "E4", null, null],
        ["Fs4", null, "A4", "B4", null, "A4", "Fs4", null, "E4", "D4", null, null],
        ["D4", null, "Fs4", null, null, "E4", "D4", null, "B3", null, null, "D4"],
        ["B4", null, "G4", "E5", null, "D5", "B4", null, "G4", "A4", null, "B4"],
        ["C5", null, "B4", "G4", null, "E4", "G4", null, "B4", "A4", null, null],
        ["A4", null, "Fs4", "D5", null, "B4", "A4", null, "G4", "Fs4", null, null],
        ["Fs4", null, "E4", "D4", null, "Fs4", "A4", null, "G4", null, null, "E4"]
      ],
      day: [
        ["B4", null, "D5", "G4", null, "A4", "B4", "D5", null, "E5", null, "D5"],
        ["B4", null, "A4", "G4", null, "B4", "D5", null, "B4", "A4", null, "G4"],
        ["G4", null, "A4", "B4", null, "D5", "E5", null, "D5", "B4", null, "G4"],
        ["A4", null, "Fs4", "D4", null, "Fs4", "A4", null, "B4", "A4", null, "Fs4"],
        ["D5", null, "G5", "Fs5", null, "D5", "B4", "D5", null, "E5", null, "D5"],
        ["B4", null, "E5", "D5", null, "B4", "G4", null, "B4", "D5", null, "B4"],
        ["C5", null, "D5", "E5", null, "G5", "E5", null, "D5", "B4", null, "G4"],
        ["A4", null, "B4", "A4", null, "Fs4", "E4", null, "D4", "Fs4", null, "A4"]
      ]
    };

    const AGOGO_PATTERNS = {
      night: [ "L", null, null, null, null, "H", null, null, null, "L", null, null ],
      day:   [ "L", null, "H",  null, null, "L", null, "H",  null, "L", "H",  null ]
    };

    const GANGAN_PATTERNS = {
      night: [
        ["low", 0.85], null, null, null, null, ["mid", 0.45],
        ["low", 0.6],  null, null, null, ["glide", 0.52], null
      ],
      day: [
        ["low", 0.9],  null, ["mid", 0.4], ["mid", 0.55], null, ["glide", 0.65],
        ["low", 0.72], null, ["mid", 0.45], ["mid", 0.6], null, ["glide", 0.55]
      ]
    };

    let audioCtx = null;
    let musicMaster = null;
    let sfxBus = null;
    let musicFilter = null;
    let delaySend = null;
    let noiseBuffer = null;
    let rainGain = null;
    let windGain = null;
    let musicTimer = null;
    let musicPlaying = false;
    let musicBar = 0;
    let musicStep = 0;
    let nextNoteTime = 0;
    let activeCycle = CYCLES[0]; // Starts at Àlẹ́ (indigo-blue evening)
    const MUSIC_BPM = 88;

    function buildReverbImpulse(ctx, duration = 1.85, decay = 2.6) {
      const length = Math.floor(ctx.sampleRate * duration);
      const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, decay);
          lp = lp * 0.72 + (Math.random() * 2 - 1) * 0.28;
          data[i] = lp * env;
        }
      }
      return impulse;
    }

    function ensureAudio() {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();

        sfxBus = audioCtx.createGain();
        sfxBus.gain.value = 0.85;
        sfxBus.connect(audioCtx.destination);

        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 3;
        comp.attack.value = 0.01;
        comp.release.value = 0.18;

        musicMaster = audioCtx.createGain();
        musicMaster.gain.value = 0.0001;

        musicFilter = audioCtx.createBiquadFilter();
        musicFilter.type = "lowpass";
        musicFilter.frequency.value = activeCycle.filterHz;
        musicFilter.Q.value = 0.65;

        const reverb = audioCtx.createConvolver();
        reverb.buffer = buildReverbImpulse(audioCtx);
        const reverbGain = audioCtx.createGain();
        reverbGain.gain.value = 0.28;

        delaySend = audioCtx.createGain();
        delaySend.gain.value = 0.22;
        const delayL = audioCtx.createDelay(1.0);
        const delayR = audioCtx.createDelay(1.0);
        delayL.delayTime.value = 0.26;
        delayR.delayTime.value = 0.39;
        const fbL = audioCtx.createGain();
        const fbR = audioCtx.createGain();
        fbL.gain.value = 0.28;
        fbR.gain.value = 0.22;
        const dFilter = audioCtx.createBiquadFilter();
        dFilter.type = "lowpass";
        dFilter.frequency.value = 1600;

        delaySend.connect(dFilter);
        dFilter.connect(delayL);
        dFilter.connect(delayR);
        delayL.connect(fbL); fbL.connect(delayR);
        delayR.connect(fbR); fbR.connect(delayL);
        delayL.connect(musicFilter);
        delayR.connect(musicFilter);

        musicFilter.connect(comp);
        musicFilter.connect(reverb);
        reverb.connect(reverbGain);
        reverbGain.connect(comp);

        comp.connect(musicMaster);
        musicMaster.connect(audioCtx.destination);

        const nLen = Math.floor(audioCtx.sampleRate * 0.5);
        noiseBuffer = audioCtx.createBuffer(1, nLen, audioCtx.sampleRate);
        const nData = noiseBuffer.getChannelData(0);
        for (let i = 0; i < nLen; i++) nData[i] = Math.random() * 2 - 1;

        // Soft looping pink-noise rain bed (only heard during Òru)
        const rLen = Math.floor(audioCtx.sampleRate * 3.0);
        const rainBuffer = audioCtx.createBuffer(1, rLen, audioCtx.sampleRate);
        const rData = rainBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < rLen; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          rData[i] = (b0 + b1 + b2 + white * 0.018) * 1.4;
        }

        const rainSource = audioCtx.createBufferSource();
        rainSource.buffer = rainBuffer;
        rainSource.loop = true;

        const rainBand = audioCtx.createBiquadFilter();
        rainBand.type = "bandpass";
        rainBand.frequency.value = 950;
        rainBand.Q.value = 0.42;

        const rainLow = audioCtx.createBiquadFilter();
        rainLow.type = "lowpass";
        rainLow.frequency.value = 2000;

        rainGain = audioCtx.createGain();
        rainGain.gain.value = 0.0001;

        rainSource.connect(rainBand);
        rainBand.connect(rainLow);
        rainLow.connect(rainGain);
        rainGain.connect(audioCtx.destination);
        rainSource.start();

         // Audible dry Harmattan wind bed with rolling frequency + volume gusts (Òsán)
        const wLen = Math.floor(audioCtx.sampleRate * 3.5);
        const windBuffer = audioCtx.createBuffer(1, wLen, audioCtx.sampleRate);
        const wData = windBuffer.getChannelData(0);
        let wp0 = 0, wp1 = 0, wp2 = 0;
        for (let i = 0; i < wLen; i++) {
          const white = Math.random() * 2 - 1;
          wp0 = 0.996 * wp0 + white * 0.035;
          wp1 = 0.980 * wp1 + white * 0.045;
          wp2 = 0.930 * wp2 + white * 0.06;
          // Direct airy whisper component keeps it crisp on phone & laptop speakers
          wData[i] = (wp0 + wp1 + wp2 + white * 0.045) * 2.2;
        }

        const windSource = audioCtx.createBufferSource();
        windSource.buffer = windBuffer;
        windSource.loop = true;

        // Broader airy bandpass centered in clear speaker range (520Hz ↔ 1240Hz)
        const windFilter = audioCtx.createBiquadFilter();
        windFilter.type = "bandpass";
        windFilter.frequency.value = 880;
        windFilter.Q.value = 0.72;

        // Gentle ceiling so it stays dry & smooth, never harsh static
        const windLow = audioCtx.createBiquadFilter();
        windLow.type = "lowpass";
        windLow.frequency.value = 2400;

        // Dynamic gust swell stage (makes the wind rise & fall naturally every ~4.5s)
        const windSwell = audioCtx.createGain();
        windSwell.gain.value = 0.78;

        const windLfo = audioCtx.createOscillator();
        windLfo.type = "sine";
        windLfo.frequency.value = 0.22;

        const windFreqDepth = audioCtx.createGain();
        windFreqDepth.gain.value = 360;
        windLfo.connect(windFreqDepth);
        windFreqDepth.connect(windFilter.frequency);

        const windVolDepth = audioCtx.createGain();
        windVolDepth.gain.value = 0.28;
        windLfo.connect(windVolDepth);
        windVolDepth.connect(windSwell.gain);
        windLfo.start();

        windGain = audioCtx.createGain();
        windGain.gain.value = 0.0001;

        windSource.connect(windFilter);
        windFilter.connect(windLow);
        windLow.connect(windSwell);
        windSwell.connect(windGain);
        windGain.connect(audioCtx.destination);
        windSource.start();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function playKalimba(freq, time, vel = 1) {
      const humanVel = vel * (0.92 + Math.random() * 0.14);
      const out = audioCtx.createGain();
      out.gain.setValueAtTime(0.0001, time);
      out.gain.linearRampToValueAtTime(0.17 * humanVel, time + 0.006);
      out.gain.exponentialRampToValueAtTime(0.0008, time + 1.05);

      const osc1 = audioCtx.createOscillator();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, time);
      osc1.connect(out);

      const osc2 = audioCtx.createOscillator();
      const g2 = audioCtx.createGain();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 2.99, time);
      g2.gain.setValueAtTime(0.04 * humanVel, time);
      g2.gain.exponentialRampToValueAtTime(0.0001, time + 0.095);
      osc2.connect(g2);
      g2.connect(musicFilter);

      out.connect(musicFilter);
      out.connect(delaySend);
      osc1.start(time); osc1.stop(time + 1.1);
      osc2.start(time); osc2.stop(time + 0.11);
    }

    function playWarmChord(noteNames, time, barDuration) {
      noteNames.forEach((name, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = idx % 2 === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(NOTE_HZ[name], time);
        osc.detune.setValueAtTime((idx - 1.5) * 4.5, time);

        const peak = 0.032 * (idx === 0 ? 1.1 : 0.9);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(peak, time + 0.065);
        gain.gain.setValueAtTime(peak * 0.72, time + barDuration * 0.55);
        gain.gain.exponentialRampToValueAtTime(0.0005, time + barDuration * 1.08);

        osc.connect(gain);
        gain.connect(musicFilter);
        osc.start(time);
        osc.stop(time + barDuration * 1.12);
      });
    }

    function playBass(freq, time, dur) {
      const osc = audioCtx.createOscillator();
      const sub = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const subGain = audioCtx.createGain();
      osc.type = "triangle";
      sub.type = "sine";
      osc.frequency.setValueAtTime(freq, time);
      sub.frequency.setValueAtTime(freq * 0.5 > 45 ? freq * 0.5 : freq, time);
      subGain.gain.value = 0.4;

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.135, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

      osc.connect(gain);
      sub.connect(subGain);
      subGain.connect(gain);
      gain.connect(musicFilter);
      osc.start(time); osc.stop(time + dur + 0.05);
      sub.start(time); sub.stop(time + dur + 0.05);
    }

    function playGangan(style, time, vel = 0.7) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      if (style === "low") {
        osc.frequency.setValueAtTime(118, time);
        osc.frequency.exponentialRampToValueAtTime(76, time + 0.24);
      } else if (style === "mid") {
        osc.frequency.setValueAtTime(165, time);
        osc.frequency.exponentialRampToValueAtTime(126, time + 0.16);
      } else {
        osc.frequency.setValueAtTime(128, time);
        osc.frequency.exponentialRampToValueAtTime(196, time + 0.09);
        osc.frequency.exponentialRampToValueAtTime(142, time + 0.24);
      }
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.145 * vel, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.27);
      osc.connect(gain);
      gain.connect(musicFilter);
      osc.start(time);
      osc.stop(time + 0.3);
    }

    function playAgogo(isHigh, time, vel = 0.7) {
      const base = isHigh ? 880 : 659.25;
      [1, 2.02].forEach((ratio, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(base * ratio, time);
        const peak = (i === 0 ? 0.034 : 0.008) * vel;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(peak, time + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0004, time + (i === 0 ? 0.22 : 0.08));
        osc.connect(gain);
        gain.connect(musicFilter);
        osc.start(time);
        osc.stop(time + 0.25);
      });
    }

    function playShaker(time, accent = false) {
      if (!noiseBuffer) return;
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = audioCtx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(accent ? 4800 : 3900, time);
      bp.Q.setValueAtTime(2.2, time);
      const gain = audioCtx.createGain();
      const peak = accent ? 0.017 : 0.009;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0004, time + (accent ? 0.075 : 0.045));
      src.connect(bp);
      bp.connect(gain);
      gain.connect(musicFilter);
      src.start(time);
      src.stop(time + 0.09);
    }

    function scheduleMusicStep(bar, step, time) {
      const mMode = activeCycle.musicMode; // "night" (Àlẹ́ & Òru) or "day" (Òsán)
      const isDay = mMode === "day";
      const chordObj = PROGRESSIONS[mMode][bar % 4];
      const stepDur = 60 / MUSIC_BPM / 3;
      const barDur = stepDur * 12;
      const swing = step % 3 === 1 ? stepDur * 0.09 : step % 3 === 2 ? stepDur * 0.03 : 0;
      const t = time + swing;

      if (step === 0) {
        playWarmChord(chordObj.chord, time, barDur);
        playBass(NOTE_HZ[chordObj.bass], time, stepDur * 5.8);
      }
      if (step === 6) playBass(NOTE_HZ[chordObj.fifth], t, stepDur * 3.8);
      if (isDay && step === 10) playBass(NOTE_HZ[chordObj.bass], t, stepDur * 1.9);

      const melNote = KALIMBA_PATTERNS[mMode][bar % 8][step];
      if (melNote) playKalimba(NOTE_HZ[melNote], t, step % 3 === 0 ? 1.0 : 0.8);

      const gHit = GANGAN_PATTERNS[mMode][step];
      if (gHit) playGangan(gHit[0], t, gHit[1]);

      const aHit = AGOGO_PATTERNS[mMode][step];
      if (aHit) playAgogo(aHit === "H", t, aHit === "L" ? 0.8 : 0.58);

      if (isDay) {
        if (step % 3 === 0) playShaker(t, true);
        else if (step % 3 === 2) playShaker(t, false);
      } else if (step === 0 || step === 6) {
        playShaker(t, false);
      }
    }

    function musicScheduler() {
      if (!musicPlaying || !audioCtx) return;
      while (nextNoteTime < audioCtx.currentTime + 0.12) {
        scheduleMusicStep(musicBar, musicStep, nextNoteTime);
        nextNoteTime += 60 / MUSIC_BPM / 3;
        musicStep++;
        if (musicStep >= 12) {
          musicStep = 0;
          musicBar = (musicBar + 1) % 8;
        }
      }
      musicTimer = setTimeout(musicScheduler, 25);
    }

    function startMusic() {
      const ctx = ensureAudio();
      if (!ctx || musicPlaying) return;
      musicPlaying = true;
      musicBar = 0;
      musicStep = 0;
      nextNoteTime = ctx.currentTime + 0.05;
      musicMaster.gain.cancelScheduledValues(ctx.currentTime);
      musicMaster.gain.setTargetAtTime(0.68, ctx.currentTime, 0.14);
      setRainAudio(activeCycle.id === "oru", 0.45);
      setCricketsAudio(activeCycle.id === "ale");
      setWindAudio(activeCycle.id === "osan", 0.55);
      musicScheduler();
    }

    function setRainAudio(active, fadeSec = 0.55) {
      if (!audioCtx || !rainGain) return;
      const target = active ? 0.040 : 0.0001; // change 0.12 up/down for louder/softer rain
      rainGain.gain.cancelScheduledValues(audioCtx.currentTime);
      rainGain.gain.setTargetAtTime(target, audioCtx.currentTime, fadeSec);
    }

    function setWindAudio(active, fadeSec = 0.65) {
      if (!audioCtx || !windGain) return;
      const target = active ? 0.040: 0.0001; // tweak 0.14 up/down for louder/softer breeze
      windGain.gain.cancelScheduledValues(audioCtx.currentTime);
      windGain.gain.setTargetAtTime(target, audioCtx.currentTime, fadeSec);
    }

    function stopMusic(fadeSec = 0.08) {
      musicPlaying = false;
      clearTimeout(musicTimer);
      if (audioCtx && musicMaster) {
        musicMaster.gain.cancelScheduledValues(audioCtx.currentTime);
        musicMaster.gain.setTargetAtTime(0.0001, audioCtx.currentTime, fadeSec);
      }
      setRainAudio(false, fadeSec);
      setWindAudio(false, fadeSec);
      setCricketsAudio(false);
    }

    function sfxTone(f1, f2, dur, type = "triangle", peak = 0.12, delay = 0) {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(sfxBus);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    function sfxRattle(duration = 0.18, peak = 0.075, delay = 0.02) {
      const ctx = ensureAudio();
      if (!ctx || !noiseBuffer) return;
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(2400, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(hp);
      hp.connect(g);
      g.connect(sfxBus);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    const sfx = {
      jump() {
        sfxTone(NOTE_HZ.E4, NOTE_HZ.B4, 0.11, "triangle", 0.11);
      },
      duck() {
        sfxTone(NOTE_HZ.D3, NOTE_HZ.G2, 0.065, "sine", 0.09);
      },
      milestone() {
        sfxTone(NOTE_HZ.G4, NOTE_HZ.B4, 0.1, "triangle", 0.11, 0);
        sfxTone(NOTE_HZ.D5, NOTE_HZ.G5, 0.18, "triangle", 0.12, 0.095);
      },
      cycle() {
        sfxTone(NOTE_HZ.G4, NOTE_HZ.G4, 0.28, "sine", 0.075, 0);
        sfxTone(NOTE_HZ.B4, NOTE_HZ.B4, 0.34, "sine", 0.065, 0.09);
      },
      crash() {
        sfxTone(260, 72, 0.32, "sawtooth", 0.13, 0);
        sfxRattle(0.2, 0.085, 0.02);
      }
    };

    /* =====================================================================
       SVG HELPER
       ===================================================================== */
    function el(tag, attrs = {}, parent = null) {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
      if (parent) parent.appendChild(node);
      return node;
    }

    function formatScore(val) {
      const num = Math.floor(val);
      if (num >= 100000 && num < ROLLOVER_MOD) {
        return String(num);
      }
      const wrapped = num % ROLLOVER_MOD;
      return String(wrapped).padStart(num >= ROLLOVER_MOD ? 6 : 5, "0");
    }

    /* =====================================================================
       BACKGROUND SCENERY
       ===================================================================== */
    const stars = [];
    const clouds = [];
    const scenery = [];
    const groundBits = [];

    function initBackground() {
      layerStars.innerHTML = "";
      stars.length = 0;
      const starCoords = [
        [62, 34, 1.3], [148, 62, 1.0], [218, 28, 1.5], [295, 55, 1.1],
        [372, 38, 1.3], [442, 70, 0.9], [520, 26, 1.4], [585, 56, 1.1],
        [652, 30, 1.0], [786, 82, 1.3], [835, 36, 1.2], [872, 76, 1.0]
      ];
      starCoords.forEach(([x, y, r], idx) => {
        const twinkle = idx % 3 === 0 ? " twinkle-a" : idx % 3 === 1 ? " twinkle-b" : idx % 5 === 0 ? " twinkle-c" : "";
        const s = el("circle", { cx: x, cy: y, r, fill: "var(--star-fill)", class: `t-fill${twinkle}` }, layerStars);
        stars.push({ node: s, x, y, speed: 6 + Math.random() * 5 });
      });

      layerClouds.innerHTML = "";
      clouds.length = 0;
      const cloudDefs = [
        { x: 160, y: 66, s: 0.95 },
        { x: 465, y: 46, s: 0.8 },
        { x: 775, y: 92, s: 1.05 }
      ];
      for (const cd of cloudDefs) {
        const g = el("g", { transform: `translate(${cd.x}, ${cd.y}) scale(${cd.s})` }, layerClouds);
        el("path", {
          d: "M0,12 C0,5 7,2 14,5 C18,-3 32,-4 38,4 C44,1 54,4 54,12 Z",
          fill: "none",
          stroke: "var(--cloud-stroke)",
          "stroke-width": 1.6,
          "stroke-linejoin": "round",
          class: "t-stroke"
        }, g);
        clouds.push({ node: g, x: cd.x, y: cd.y, scale: cd.s, speed: 18 + Math.random() * 8 });
      }

      layerFarScenery.innerHTML = "";
      scenery.length = 0;
      const scDefs = [
        { type: "palm", x: 55, s: 0.95 },
        { type: "hut", x: 195, s: 0.9 },
        { type: "iroko", x: 340, s: 1.0 },
        { type: "palm", x: 525, s: 0.8 },
        { type: "hut", x: 640, s: 0.82 },
        { type: "iroko", x: 805, s: 0.92 }
      ];
      for (const sd of scDefs) {
        const g = createSceneryNode(sd.type);
        g.setAttribute("transform", `translate(${sd.x}, ${GROUND_Y}) scale(${sd.s})`);
        layerFarScenery.appendChild(g);
        scenery.push({ node: g, x: sd.x, scale: sd.s, type: sd.type, speedFactor: sd.type === "iroko" ? 0.14 : 0.19 });
      }

      layerGroundDetails.innerHTML = "";
      groundBits.length = 0;
      for (let i = 0; i < 24; i++) {
        const x = (i * 42 + Math.random() * 18) % (VIEW_W + 60);
        const y = GROUND_Y + 9 + Math.floor(Math.random() * 32);
        const w = 5 + Math.random() * 16;
        const dash = el("rect", {
          x: 0,
          y,
          width: w,
          height: i % 4 === 0 ? 2.6 : 1.7,
          rx: 1,
          fill: i % 3 === 0 ? "var(--horizon-stroke)" : "var(--scenery-near)",
          opacity: i % 3 === 0 ? 0.36 : 0.65,
          transform: `translate(${x}, 0)`,
          class: "t-fill"
        }, layerGroundDetails);
        groundBits.push({ node: dash, x, w });
      }
      initRain();
      initHarmattan();
      initOsanLeaves();
      initOsanBirds();
      initFireflies();
    }

    const raindrops = [];
    const rainSplashes = [];
    let rainFadeTimer = 0;

    function initRain() {
      if (!layerRain) return;
      layerRain.innerHTML = "";
      raindrops.length = 0;
      rainSplashes.length = 0;

      // 38 soft diagonal rain streaks
      for (let i = 0; i < 38; i++) {
        const len = 10 + Math.random() * 11;
        const drop = el("line", {
          x1: 0,
          y1: 0,
          x2: -len * 0.32,
          y2: len,
          stroke: "var(--star-fill)",
          "stroke-width": 0.9 + Math.random() * 0.5,
          "stroke-linecap": "round",
          opacity: (0.18 + Math.random() * 0.24).toFixed(2)
        }, layerRain);

        raindrops.push({
          node: drop,
          x: Math.random() * (VIEW_W + 120),
          y: Math.random() * GROUND_Y,
          vy: 330 + Math.random() * 190
        });
      }

      // 10 tiny ground splashes along the road line
      for (let i = 0; i < 10; i++) {
        const splash = el("ellipse", {
          cx: 0,
          cy: GROUND_Y,
          rx: 2,
          ry: 1,
          fill: "none",
          stroke: "var(--horizon-stroke)",
          "stroke-width": 0.9,
          opacity: 0
        }, layerRain);

        rainSplashes.push({
          node: splash,
          x: Math.random() * VIEW_W,
          age: Math.random() * 0.35,
          life: 0.32 + Math.random() * 0.16,
          active: false
        });
      }
    }

    function updateRain(dt, currentSpeed) {
      if (!layerRain) return;
      const windX = -(70 + currentSpeed * 0.24);

      for (const d of raindrops) {
        d.x += windX * dt;
        d.y += d.vy * dt;

        if (d.y > GROUND_Y || d.x < -30) {
          if (d.y > GROUND_Y && d.x >= 0 && d.x <= VIEW_W) {
            const free = rainSplashes.find(s => !s.active);
            if (free) {
              free.active = true;
              free.x = d.x;
              free.age = 0;
            }
          }
          d.x = Math.random() * (VIEW_W + 180);
          d.y = -18 - Math.random() * 40;
        }

        d.node.setAttribute("transform", `translate(${d.x.toFixed(1)}, ${d.y.toFixed(1)})`);
      }

      for (const s of rainSplashes) {
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) {
          s.active = false;
          s.node.setAttribute("opacity", "0");
          continue;
        }
        const p = s.age / s.life;
        s.node.setAttribute("cx", s.x.toFixed(1));
        s.node.setAttribute("rx", (2 + p * 6.5).toFixed(1));
        s.node.setAttribute("ry", (0.8 + p * 1.6).toFixed(1));
        s.node.setAttribute("opacity", ((1 - p) * 0.38).toFixed(2));
      }
    }

    let thunderCooldown = 0;
    let thunderFlashTimer = 0;
    let thunderAudioTimer = null;

    function buildBoltPath(startX) {
      let x = startX;
      let y = 0;
      let d = `M${x.toFixed(1)},${y}`;
      const segments = 6;
      const stepY = 148 / segments;
      for (let i = 1; i <= segments; i++) {
        x += (Math.random() * 2 - 1) * 18;
        y += stepY + (Math.random() - 0.5) * 8;
        d += ` L${x.toFixed(1)},${y.toFixed(1)}`;
      }
      return d;
    }

    function playThunderRumble() {
      const ctx = ensureAudio();
      if (!ctx || !sfxBus) return;
      const dur = 2.4 + Math.random() * 0.7;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);

      // Soft low-frequency brown-ish noise for natural rolling thunder
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 3.2;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      const now = ctx.currentTime;
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.exponentialRampToValueAtTime(85, now + dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.14); // change 0.26 up/down for volume
      gain.gain.exponentialRampToValueAtTime(0.14, now + dur * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(sfxBus);
      src.start(now);
      src.stop(now + dur + 0.05);
    }

    function triggerLightning() {
      if (!lightningFlash || !lightningBolt) return;
      // Pick X inside the currently visible viewBox so mobile players see it too
      const vb = stage.getAttribute("viewBox").split(" ").map(Number);
      const vbX = vb[0] || 0;
      const vbW = vb[2] || VIEW_W;
      const boltX = vbX + vbW * (0.22 + Math.random() * 0.62);

      lightningBolt.setAttribute("d", buildBoltPath(boltX));
      thunderFlashTimer = 0.45;

      // Delay thunder slightly after the flash (distance realism)
      clearTimeout(thunderAudioTimer);
      const delayMs = 180 + Math.random() * 170;
      thunderAudioTimer = setTimeout(() => {
        if (mode === "playing" && activeCycle.id === "oru") {
          playThunderRumble();
        }
      }, delayMs);
    }

    function clearThunder() {
      thunderFlashTimer = 0;
      clearTimeout(thunderAudioTimer);
      if (lightningFlash) lightningFlash.setAttribute("opacity", "0");
      if (lightningBolt) lightningBolt.setAttribute("opacity", "0");
    }

    function updateThunder(dt) {
      // Animate active double-flicker flash & bolt
      if (thunderFlashTimer > 0) {
        thunderFlashTimer = Math.max(0, thunderFlashTimer - dt);
        const t = 0.45 - thunderFlashTimer; // 0 -> 0.45s
        let flashOp = 0;
        let boltOp = 0;

        if (t < 0.06) {
          flashOp = 0.22;
          boltOp = 0.85;
        } else if (t < 0.13) {
          flashOp = 0.05;
          boltOp = 0.18;
        } else if (t < 0.20) {
          flashOp = 0.28;
          boltOp = 0.92;
        } else {
          const fade = Math.max(0, 1 - (t - 0.20) / 0.25);
          flashOp = 0.2 * fade;
          boltOp = 0.7 * fade;
        }

        if (lightningFlash) lightningFlash.setAttribute("opacity", flashOp.toFixed(2));
        if (lightningBolt) lightningBolt.setAttribute("opacity", boltOp.toFixed(2));
      } else {
        if (lightningFlash) lightningFlash.setAttribute("opacity", "0");
        if (lightningBolt) lightningBolt.setAttribute("opacity", "0");
      }

      // Countdown to next strike while in Òru
      if (mode === "playing" && activeCycle.id === "oru") {
        thunderCooldown -= dt;
        if (thunderCooldown <= 0) {
          triggerLightning();
          thunderCooldown = 6 + Math.random() * 4.5; // 6–10.5s between strikes
        }
      }
    }

    const harmattanMotes = [];
    let harmattanFadeTimer = 0;

    function initHarmattan() {
      if (!layerHarmattan) return;
      layerHarmattan.innerHTML = "";
      harmattanMotes.length = 0;

      // Soft atmospheric veil over distant trees, huts, and clouds
      el("rect", {
        x: -10,
        y: 0,
        width: VIEW_W + 20,
        height: GROUND_Y,
        fill: "url(#harmattanGrad)"
      }, layerHarmattan);

      // Subtle low horizon mist band for depth
      el("rect", {
        x: -10,
        y: GROUND_Y - 58,
        width: VIEW_W + 20,
        height: 58,
        fill: "#d9c7a0",
        opacity: 0.26
      }, layerHarmattan);

      // 18 gentle drifting dusty wisps & motes
      for (let i = 0; i < 18; i++) {
        const isWisp = i % 3 === 0;
        let node;
        if (isWisp) {
          const w = 36 + Math.random() * 52;
          node = el("line", {
            x1: 0,
            y1: 0,
            x2: w,
            y2: 0,
            stroke: "#f6ecd4",
            "stroke-width": 1.6 + Math.random() * 1.8,
            "stroke-linecap": "round",
            opacity: (0.14 + Math.random() * 0.14).toFixed(2)
          }, layerHarmattan);
        } else {
          node = el("circle", {
            cx: 0,
            cy: 0,
            r: 1.1 + Math.random() * 1.6,
            fill: "#c9b386",
            opacity: (0.18 + Math.random() * 0.22).toFixed(2)
          }, layerHarmattan);
        }

        harmattanMotes.push({
          node,
          x: Math.random() * (VIEW_W + 100),
          y: 28 + Math.random() * (GROUND_Y - 38),
          speedFactor: isWisp ? 0.28 + Math.random() * 0.16 : 0.36 + Math.random() * 0.22,
          driftY: 4 + Math.random() * 6,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    function updateHarmattan(dt, currentSpeed) {
      if (!layerHarmattan) return;
      for (const m of harmattanMotes) {
        m.phase += dt * 1.2;
        m.x -= currentSpeed * m.speedFactor * dt;
        const bobY = m.y + Math.sin(m.phase) * m.driftY;

        if (m.x < -100) {
          m.x = VIEW_W + 20 + Math.random() * 90;
          m.y = 28 + Math.random() * (GROUND_Y - 38);
        }

        m.node.setAttribute("transform", `translate(${m.x.toFixed(1)}, ${bobY.toFixed(1)})`);
      }
    }

    /* =====================================================================
       ÒSÁN ATMOSPHERE: Tumbling Dry Leaves & Distant Faint Birds
       ===================================================================== */
    const osanLeaves = [];
    const osanBirds = [];
    let osanBirdFlockCooldown = 3.5;
    let osanBirdTimer = 0;

    function initOsanLeaves() {
      if (!layerOsanLeaves) return;
      layerOsanLeaves.innerHTML = "";
      osanLeaves.length = 0;

      const leafColors = ["#a96c38", "#8e5529", "#c28446", "#9d6b3b"];

      // 8 tiny warm-brown dry leaves tumbling across the Harmattan road
      for (let i = 0; i < 8; i++) {
        const g = el("g", {}, layerOsanLeaves);
        const col = leafColors[i % leafColors.length];
        el("path", {
          d: "M-5,0 C-2,-3.2 2.5,-3.2 5.5,0 C2.5,3.2 -2,3.2 -5,0 Z",
          fill: col,
          opacity: (0.68 + Math.random() * 0.22).toFixed(2)
        }, g);
        el("line", {
          x1: -4, y1: 0, x2: 4, y2: 0,
          stroke: "#5c361a", "stroke-width": 0.6, opacity: "0.6"
        }, g);

        osanLeaves.push({
          node: g,
          x: Math.random() * (VIEW_W + 80),
          baseY: GROUND_Y - 8 - Math.random() * 68,
          speedFactor: 0.45 + Math.random() * 0.28,
          scale: 0.72 + Math.random() * 0.48,
          rot: Math.random() * 360,
          rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (110 + Math.random() * 140),
          waveAmp: 8 + Math.random() * 12,
          waveSpeed: 1.5 + Math.random() * 1.3,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    function updateOsanLeaves(dt, currentSpeed) {
      if (!layerOsanLeaves) return;
      for (const l of osanLeaves) {
        l.phase += dt * l.waveSpeed;
        l.rot += l.rotSpeed * dt;
        l.x -= currentSpeed * l.speedFactor * dt;
        const y = Math.min(GROUND_Y - 3, l.baseY + Math.sin(l.phase) * l.waveAmp);

        if (l.x < -30) {
          l.x = VIEW_W + 25 + Math.random() * 70;
          l.baseY = GROUND_Y - 12 - Math.random() * 78;
        }

        l.node.setAttribute(
          "transform",
          `translate(${l.x.toFixed(1)}, ${y.toFixed(1)}) rotate(${l.rot.toFixed(1)}) scale(${l.scale.toFixed(2)})`
        );
      }
    }

    function initOsanBirds() {
      if (!layerOsanBirds) return;
      layerOsanBirds.innerHTML = "";
      osanBirds.length = 0;

      // 4 faint tiny distant bird silhouettes gliding far behind the haze
      const offsets = [
        { ox: 0,  oy: 0,  s: 1.0 },
        { ox: 18, oy: -9, s: 0.85 },
        { ox: 26, oy: 8,  s: 0.78 },
        { ox: 44, oy: -2, s: 0.7 }
      ];

      for (const off of offsets) {
        const path = el("path", {
          d: "M-6,1 Q-3,-3 0,0 Q3,-3 6,1",
          fill: "none",
          stroke: "#7c735f",
          "stroke-width": 1.35,
          "stroke-linecap": "round",
          opacity: "0.42"
        }, layerOsanBirds);

        osanBirds.push({
          node: path,
          x: -100,
          y: 68,
          ox: off.ox,
          oy: off.oy,
          scale: off.s,
          active: false,
          flapPhase: Math.random() * Math.PI * 2
        });
      }
    }

    function launchOsanBirdFlock() {
      const vb = stage.getAttribute("viewBox").split(" ").map(Number);
      const vbX = vb[0] || 0;
      const vbW = vb[2] || VIEW_W;
      const startX = vbX + vbW + 25;
      const baseY = 44 + Math.random() * 42;

      for (const b of osanBirds) {
        b.x = startX + b.ox;
        b.y = baseY + b.oy;
        b.active = true;
      }
    }

    function updateOsanBirds(dt) {
      let anyActive = false;
      osanBirdTimer += dt;

      for (const b of osanBirds) {
        if (!b.active) continue;
        anyActive = true;
        b.x -= 48 * dt;
        const y = b.y + Math.sin(osanBirdTimer * 1.4 + b.flapPhase) * 2.4;
        const wingY = -3 + Math.sin(osanBirdTimer * 5.2 + b.flapPhase) * 2.6;
        b.node.setAttribute("d", `M-6,1 Q-3,${wingY.toFixed(1)} 0,0 Q3,${wingY.toFixed(1)} 6,1`);
        b.node.setAttribute("transform", `translate(${b.x.toFixed(1)}, ${y.toFixed(1)}) scale(${b.scale})`);

        if (b.x < -60) b.active = false;
      }

      if (!anyActive && mode === "playing" && activeCycle.id === "osan") {
        osanBirdFlockCooldown -= dt;
        if (osanBirdFlockCooldown <= 0) {
          launchOsanBirdFlock();
          osanBirdFlockCooldown = 8 + Math.random() * 6; // peaceful flock every 8–14s
        }
      }
    }

    /* =====================================================================
       ÀLẸ́ ATMOSPHERE: Fireflies, Shooting Star, Crickets & Distant Owl
       ===================================================================== */
    const fireflies = [];
    let fireflyFadeTimer = 0;

    let shootingStarCooldown = 3.2;
    let shootingStarLife = 0;
    let shootingStarX = 0;
    let shootingStarY = 0;
    let shootingStarVX = -280;
    let shootingStarVY = 104;

    let cricketTimer = null;
    let cricketsActive = false;
    let owlCooldown = 3.5;
    let owlDir = Math.random() < 0.5 ? -1 : 1; // -1 = right→left, 1 = left→right

    function initFireflies() {
      if (!layerFireflies) return;
      layerFireflies.innerHTML = "";
      fireflies.length = 0;

      // 18 warm golden fireflies (dánádáná) drifting near trees & road
      for (let i = 0; i < 18; i++) {
        const g = el("g", { opacity: "0" }, layerFireflies);
        el("circle", {
          cx: 0,
          cy: 0,
          r: (4.2 + Math.random() * 2.4).toFixed(1),
          fill: "#ffca63",
          opacity: "0.22"
        }, g);
        el("circle", {
          cx: 0,
          cy: 0,
          r: (1.2 + Math.random() * 0.7).toFixed(1),
          fill: "#fff2c2",
          opacity: "0.95"
        }, g);

        fireflies.push({
          node: g,
          x: Math.random() * VIEW_W,
          baseY: GROUND_Y - 12 - Math.random() * 78,
          speedFactor: 0.16 + Math.random() * 0.16,
          bobAmp: 4 + Math.random() * 7,
          bobSpeed: 0.9 + Math.random() * 0.8,
          bobPhase: Math.random() * Math.PI * 2,
          glowPhase: Math.random() * Math.PI * 2,
          glowSpeed: 1.4 + Math.random() * 1.4
        });
      }
    }

    function updateFireflies(dt, currentSpeed) {
      if (!layerFireflies) return;
      for (const f of fireflies) {
        f.bobPhase += dt * f.bobSpeed;
        f.glowPhase += dt * f.glowSpeed;
        f.x -= currentSpeed * f.speedFactor * dt;

        if (f.x < -20) {
          f.x = VIEW_W + 15 + Math.random() * 40;
          f.baseY = GROUND_Y - 12 - Math.random() * 78;
        }

        const y = f.baseY + Math.sin(f.bobPhase) * f.bobAmp;
        // Soft organic pulse on and off
        const rawGlow = (Math.sin(f.glowPhase) + 1) * 0.5;
        const glow = Math.pow(rawGlow, 1.8) * 0.92;

        f.node.setAttribute("transform", `translate(${f.x.toFixed(1)}, ${y.toFixed(1)})`);
        f.node.setAttribute("opacity", glow.toFixed(2));
      }
    }

    function triggerShootingStar() {
      if (!shootingStar) return;
      // Spawn inside the currently visible viewBox so mobile players see it too
      const vb = stage.getAttribute("viewBox").split(" ").map(Number);
      const vbX = vb[0] || 0;
      const vbW = vb[2] || VIEW_W;
      shootingStarX = vbX + vbW * (0.48 + Math.random() * 0.42);
      shootingStarY = 18 + Math.random() * 42;
      shootingStarVX = -(260 + Math.random() * 70);
      shootingStarVY = 92 + Math.random() * 28;
      shootingStarLife = 0.85;
    }

    function clearShootingStar() {
      shootingStarLife = 0;
      if (shootingStar) shootingStar.setAttribute("opacity", "0");
    }

    function updateShootingStar(dt) {
      if (shootingStarLife > 0) {
        shootingStarLife = Math.max(0, shootingStarLife - dt);
        shootingStarX += shootingStarVX * dt;
        shootingStarY += shootingStarVY * dt;

        const progress = 1 - shootingStarLife / 0.85;
        const op = progress < 0.2 ? progress / 0.2 : Math.max(0, (1 - progress) / 0.8);

        if (shootingStar) {
          shootingStar.setAttribute("transform", `translate(${shootingStarX.toFixed(1)}, ${shootingStarY.toFixed(1)})`);
          shootingStar.setAttribute("opacity", (op * 0.92).toFixed(2));
        }
      } else if (shootingStar) {
        shootingStar.setAttribute("opacity", "0");
      }

      if (mode === "playing" && activeCycle.id === "ale") {
        shootingStarCooldown -= dt;
        if (shootingStarCooldown <= 0) {
          triggerShootingStar();
          shootingStarCooldown = 8 + Math.random() * 4; // every 8–12s
        }
      }
    }

    // Audible yet cozy evening crickets (ìrẹ̀) — warm 4-beat trill
    function playCricketChirp() {
      const ctx = ensureAudio();
      if (!ctx || !sfxBus || !cricketsActive) return;

      const baseFreq = 3280 + Math.random() * 260;
      const now = ctx.currentTime;

      for (let i = 0; i < 4; i++) {
        const start = now + i * 0.048;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(baseFreq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.065, start + 0.006); // tweak 0.065 for volume
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.032);

        osc.connect(gain);
        gain.connect(sfxBus);
        osc.start(start);
        osc.stop(start + 0.036);
      }
    }

    function scheduleCricketLoop() {
      clearTimeout(cricketTimer);
      if (!cricketsActive) return;
      playCricketChirp();
      const nextMs = 800 + Math.random() * 750;
      cricketTimer = setTimeout(scheduleCricketLoop, nextMs);
    }

    function setCricketsAudio(active) {
      if (active && !cricketsActive) {
        cricketsActive = true;
        cricketTimer = setTimeout(scheduleCricketLoop, 350 + Math.random() * 350);
      } else if (!active && cricketsActive) {
        cricketsActive = false;
        clearTimeout(cricketTimer);
      }
    }

    // Gliding owl visual (òwìwí) state
    let owlFlyLife = 0;
    const OWL_FLY_DUR = 3.4;
    let owlX = 0;
    let owlY = 58;
    let owlFlapTimer = 0;
    let owlWingsUp = true;

    function launchOwlVisual() {
      if (!owlSprite) return;
      const vb = stage.getAttribute("viewBox").split(" ").map(Number);
      const vbX = vb[0] || 0;
      const vbW = vb[2] || VIEW_W;
      // Always flip direction from the previous owl
      owlDir = -owlDir;
      owlX = owlDir === -1 ? vbX + vbW + 30 : vbX - 30;
      owlY = 48 + Math.random() * 28;
      owlFlyLife = OWL_FLY_DUR;
      owlFlapTimer = 0;
      owlWingsUp = true;
    }

    function clearOwlVisual() {
      owlFlyLife = 0;
      if (owlSprite) owlSprite.setAttribute("opacity", "0");
    }

    function updateOwlVisual(dt) {
      if (owlFlyLife <= 0 || !owlSprite) return;
      owlFlyLife = Math.max(0, owlFlyLife - dt);

      const vb = stage.getAttribute("viewBox").split(" ").map(Number);
      const vbW = vb[2] || VIEW_W;
      const glideSpeed = (vbW + 90) / OWL_FLY_DUR;
      owlX += owlDir * glideSpeed * dt;
      const bobY = owlY + Math.sin((OWL_FLY_DUR - owlFlyLife) * 2.4) * 7;

      owlFlapTimer += dt;
      if (owlFlapTimer >= 0.36) {
        owlFlapTimer = 0;
        owlWingsUp = !owlWingsUp;
        setSvgVisible(owlWingUp, owlWingsUp);
        setSvgVisible(owlWingDown, !owlWingsUp);
      }

      const progress = 1 - owlFlyLife / OWL_FLY_DUR;
      const op = progress < 0.12 ? progress / 0.12 : progress > 0.85 ? (1 - progress) / 0.15 : 1;

      owlSprite.setAttribute("transform", `translate(${owlX.toFixed(1)}, ${bobY.toFixed(1)}) rotate(${owlDir * 5}) scale(1.05)`);
      owlSprite.setAttribute("opacity", (op * 0.92).toFixed(2));
    }

    // Clear, distant wood-owl hoot (òwìwí) — audible on phone & laptop speakers
    function playOwlHoot() {
      launchOwlVisual();
      const ctx = ensureAudio();
      if (!ctx || !sfxBus) return;
      const now = ctx.currentTime;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1200;
      filter.connect(sfxBus);

      // First soft "hoo"
      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(520, now);
      osc1.frequency.exponentialRampToValueAtTime(472, now + 0.28);
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(0.18, now + 0.055); // tweak 0.18 for volume
      g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc1.connect(g1);
      g1.connect(filter);
      osc1.start(now);
      osc1.stop(now + 0.36);

      // Second longer descending "hooo"
      const t2 = now + 0.50;
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(495, t2);
      osc2.frequency.exponentialRampToValueAtTime(412, t2 + 0.62);
      g2.gain.setValueAtTime(0.0001, t2);
      g2.gain.linearRampToValueAtTime(0.17, t2 + 0.075);
      g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.68);
      osc2.connect(g2);
      g2.connect(filter);
      osc2.start(t2);
      osc2.stop(t2 + 0.72);
    }

    function clearAleAtmosphere() {
      setCricketsAudio(false);
      clearShootingStar();
      clearOwlVisual();
    }
    
    function createSceneryNode(type) {
      const g = el("g");
      if (type === "iroko") {
        el("path", {
          d: "M-5,0 L-3,-46 L-14,-58 L-8,-60 L-2,-52 L3,-52 L9,-60 L15,-57 L3,-46 L5,0 Z",
          fill: "var(--scenery-far)", class: "t-fill"
        }, g);
        el("path", {
          d: "M-44,-54 C-46,-68 -28,-79 -10,-77 C-4,-86 16,-86 24,-76 C40,-76 50,-64 46,-54 C38,-46 16,-45 0,-46 C-16,-45 -38,-47 -44,-54 Z",
          fill: "var(--scenery-far)", class: "t-fill"
        }, g);
      } else if (type === "palm") {
        el("path", {
          d: "M-3,0 Q2,-32 10,-62 L14,-62 Q6,-32 3,0 Z",
          fill: "var(--scenery-near)", class: "t-fill"
        }, g);
        el("path", {
          d: "M12,-60 Q-4,-74 -18,-62 Q-2,-64 12,-58 M12,-60 Q0,-80 -8,-78 Q4,-70 12,-59 M12,-60 Q22,-80 34,-70 Q20,-68 12,-58 M12,-60 Q32,-68 42,-52 Q26,-56 12,-58 M12,-60 Q24,-50 28,-38 Q18,-48 12,-57 M12,-60 Q-6,-52 -12,-42 Q0,-48 12,-57",
          fill: "var(--scenery-near)", class: "t-fill"
        }, g);
      } else {
        el("rect", { x: -24, y: -20, width: 48, height: 20, fill: "var(--scenery-far)", class: "t-fill" }, g);
        el("polygon", { points: "-30,-19 0,-36 30,-19", fill: "var(--scenery-near)", class: "t-fill" }, g);
        el("rect", { x: -5, y: -12, width: 10, height: 12, rx: 4, fill: "var(--bg-stage)", opacity: 0.45, class: "t-fill" }, g);
      }
      return g;
    }

    /* =====================================================================
       OBSTACLE SVG FACTORIES
       ===================================================================== */
    function buildObstacleSVG(type) {
      const g = el("g");
      if (type === "thorn1") {
        drawThorn(g, 11, 32);
      } else if (type === "thorn2") {
        drawThorn(g, 10, 36);
        drawThorn(g, 29, 28);
      } else if (type === "thorn3") {
        drawThorn(g, 10, 26);
        drawThorn(g, 28, 37);
        drawThorn(g, 46, 29);
      } else if (type === "hearth") {
        drawHearth(g, 18);
      } else if (type === "hearthPair") {
        drawHearth(g, 18);
        el("ellipse", { cx: 45, cy: -9, rx: 9, ry: 8.5, fill: "var(--sprite-fill)", class: "t-fill" }, g);
        el("ellipse", { cx: 45, cy: -17, rx: 6.5, ry: 2, fill: "var(--sprite-accent)", class: "t-fill" }, g);
      } else if (type === "calabash") {
        drawCalabash(g, 15, 0, 1);
      } else if (type === "calabashStack") {
        drawCalabash(g, 18, 0, 1.0);
        drawCalabash(g, 18, -23, 0.72, -10);
      } else if (type === "bird") {
        drawBird(g);
      }
      return g;
    }

    function drawBird(g) {
      const backWingUp = el("path", {
        d: "M24,-3 C26,-11 23,-17 19,-21 C24,-18 28,-13 30,-7 Z",
        fill: "var(--sprite-shade)", class: "t-fill"
      }, g);
      backWingUp.setAttribute("data-wing", "up");

      const backWingDown = el("path", {
        d: "M24,2 C25,9 22,14 18,17 C23,14 27,10 29,4 Z",
        fill: "var(--sprite-shade)", class: "t-fill", style: "display: none;"
      }, g);
      backWingDown.setAttribute("data-wing", "down");

      el("path", {
        d: "M40,-2 L57,-9 L51,-1 L58,6 L40,2.5 Z",
        fill: "var(--sprite-fill)", stroke: "var(--sprite-detail)", "stroke-width": 0.8, "stroke-linejoin": "round", class: "t-fill t-stroke"
      }, g);

      el("path", {
        d: "M28,5.5 L31,9.5 L33,8.5 M32.5,5.5 L35.5,9.5 L37.5,8.5",
        fill: "none", stroke: "var(--sprite-accent)", "stroke-width": 1.3, "stroke-linecap": "round", class: "t-stroke"
      }, g);

      el("path", {
        d: "M12,-1.5 C15,-7.5 23,-9 32,-7 C37,-5.8 41,-3.2 44,-1 C40,4 32,7 22,6 C16,5.8 12,3 12,-1.5 Z",
        fill: "var(--sprite-fill)", stroke: "var(--sprite-detail)", "stroke-width": 1, class: "t-fill t-stroke"
      }, g);

      el("path", {
        d: "M17,2.5 Q27,5.2 37,2",
        fill: "none", stroke: "var(--sprite-detail)", "stroke-width": 0.9, opacity: 0.45, "stroke-linecap": "round", class: "t-stroke"
      }, g);

      el("path", {
        d: "M7.5,-5.5 C3.5,-5.5 0,-3.8 -2.5,-1.2 C1.5,-1.2 5,-0.5 8,-1 Z",
        fill: "var(--sprite-accent)", stroke: "var(--sprite-detail)", "stroke-width": 0.7, "stroke-linejoin": "round", class: "t-fill t-stroke"
      }, g);

      el("path", {
        d: "M17,-3 C16,-9.2 10.5,-11.5 6,-7.5 C4.2,-5.8 4.8,-1.5 8.5,0.8 C11.8,2.6 15.2,0.5 17,-3 Z",
        fill: "var(--sprite-fill)", stroke: "var(--sprite-detail)", "stroke-width": 1, class: "t-fill t-stroke"
      }, g);

      el("circle", { cx: 9.2, cy: -4.4, r: 1.55, fill: "var(--sprite-detail)", class: "t-fill" }, g);
      el("circle", { cx: 8.7, cy: -4.9, r: 0.52, fill: "var(--sprite-fill)", class: "t-fill" }, g);

      const wingUpGroup = el("g");
      wingUpGroup.setAttribute("data-wing", "up");
      el("path", {
        d: "M19,-3 C20,-12 16,-20 11,-25 C16,-22 21,-17 23,-12 C24,-17 23,-22 22,-26 C27,-21 29,-16 29.5,-10 C31.5,-14 33,-18 33,-21 C36,-15 35.5,-7 32,-1.5 Z",
        fill: "var(--sprite-fill)", stroke: "var(--sprite-detail)", "stroke-width": 1, "stroke-linejoin": "round", class: "t-fill t-stroke"
      }, wingUpGroup);
      el("path", {
        d: "M20,-3.5 C21,-8 25,-11 31.5,-6.5 L31.5,-2 Z",
        fill: "var(--sprite-accent)", opacity: 0.85, class: "t-fill"
      }, wingUpGroup);
      g.appendChild(wingUpGroup);

      const wingDownGroup = el("g", { style: "display: none;" });
      wingDownGroup.setAttribute("data-wing", "down");
      el("path", {
        d: "M18.5,1.5 C17.5,10 13.5,17 9,21.5 C15,18.5 19.5,14 22,9.5 C22.5,14.5 21.5,19 20.5,22.5 C25.5,18 28.5,13 29.5,7 C31.5,11 32.5,14 33.5,16.5 C35.5,11 35,4.5 31.5,0.5 Z",
        fill: "var(--sprite-fill)", stroke: "var(--sprite-detail)", "stroke-width": 1, "stroke-linejoin": "round", class: "t-fill t-stroke"
      }, wingDownGroup);
      el("path", {
        d: "M19.5,1.5 C21,6.5 25,8.5 31,4.5 L31,1 Z",
        fill: "var(--sprite-accent)", opacity: 0.85, class: "t-fill"
      }, wingDownGroup);
      g.appendChild(wingDownGroup);
    }

    function drawThorn(parent, cx, h) {
      el("path", {
        d: `M${cx},0 L${cx},${-h}`,
        fill: "none", stroke: "var(--sprite-fill)", "stroke-width": 4.2, "stroke-linecap": "round", class: "t-stroke"
      }, parent);
      el("path", {
        d: `M${cx},${-h * 0.36} L${cx - 8},${-h * 0.58} M${cx},${-h * 0.55} L${cx + 8},${-h * 0.78} M${cx},${-h * 0.72} L${cx - 6},${-h * 0.92} M${cx},${-h * 0.25} L${cx + 7},${-h * 0.42}`,
        fill: "none", stroke: "var(--sprite-fill)", "stroke-width": 2.6, "stroke-linecap": "round", class: "t-stroke"
      }, parent);
      el("circle", { cx, cy: -h, r: 2, fill: "var(--sprite-accent)", class: "t-fill" }, parent);
    }

    function drawHearth(parent, cx) {
      el("path", {
        d: `M${cx - 5},-2 Q${cx - 2},-11 ${cx},-5 Q${cx + 2},-13 ${cx + 5},-2 Z`,
        fill: "var(--sprite-accent)", class: "t-fill"
      }, parent);
      el("ellipse", { cx: cx - 10, cy: -4, rx: 6, ry: 4.2, fill: "var(--sprite-shade)", class: "t-fill" }, parent);
      el("ellipse", { cx: cx + 10, cy: -4, rx: 6, ry: 4.2, fill: "var(--sprite-shade)", class: "t-fill" }, parent);
      el("circle", { cx, cy: -19, r: 12, fill: "var(--sprite-fill)", class: "t-fill" }, parent);
      el("path", {
        d: `M${cx - 11},-19 Q${cx},-14 ${cx + 11},-19`,
        fill: "none", stroke: "var(--sprite-detail)", "stroke-width": 1.4, opacity: 0.7, class: "t-stroke"
      }, parent);
      el("ellipse", { cx, cy: -30, rx: 9.5, ry: 2.8, fill: "var(--sprite-accent)", class: "t-fill" }, parent);
      el("path", {
        d: `M${cx - 4},-34 Q${cx - 1},-39 ${cx - 5},-43`,
        fill: "none", stroke: "var(--ink-muted)", "stroke-width": 1.4, "stroke-linecap": "round", class: "steam-a t-stroke"
      }, parent);
      el("path", {
        d: `M${cx + 4},-34 Q${cx + 7},-38 ${cx + 3},-42`,
        fill: "none", stroke: "var(--ink-muted)", "stroke-width": 1.4, "stroke-linecap": "round", class: "steam-b t-stroke"
      }, parent);
    }

    function drawCalabash(parent, cx, yOff, scale = 1, rot = 0) {
      const g = el("g", { transform: `translate(${cx}, ${yOff}) rotate(${rot}) scale(${scale})` }, parent);
      el("rect", { x: -7, y: -3, width: 14, height: 3, rx: 1.5, fill: "var(--sprite-shade)", class: "t-fill" }, g);
      el("ellipse", { cx: 0, cy: -14, rx: 13, ry: 11.5, fill: "var(--sprite-fill)", class: "t-fill" }, g);
      el("path", {
        d: "M-12,-14 Q0,-9 12,-14",
        fill: "none", stroke: "var(--sprite-detail)", "stroke-width": 1.5, class: "t-stroke"
      }, g);
      el("path", {
        d: "M-3,-22 L1,-17 L-2,-13",
        fill: "none", stroke: "var(--sprite-detail)", "stroke-width": 1.1, "stroke-linecap": "round", class: "t-stroke"
      }, g);
      el("rect", { x: -4.2, y: -28.5, width: 8.4, height: 5.5, rx: 2, fill: "var(--sprite-accent)", class: "t-fill" }, g);
    }

    /* =====================================================================
       OBSTACLE SPECS & HITBOXES
       ===================================================================== */
    const OBSTACLE_SPECS = {
      thorn1:        { family: "thorn",    w: 22, h: 32, hx: 5,  hy: -28, hw: 12, hh: 26 },
      thorn2:        { family: "thorn",    w: 39, h: 36, hx: 5,  hy: -31, hw: 29, hh: 29 },
      thorn3:        { family: "thorn",    w: 56, h: 37, hx: 5,  hy: -32, hw: 46, hh: 30 },
      hearth:        { family: "hearth",   w: 36, h: 36, hx: 7,  hy: -31, hw: 22, hh: 29 },
      hearthPair:    { family: "hearth",   w: 56, h: 36, hx: 8,  hy: -31, hw: 40, hh: 29 },
      calabash:      { family: "calabash", w: 30, h: 30, hx: 5,  hy: -25, hw: 20, hh: 23 },
      calabashStack: { family: "calabash", w: 36, h: 46, hx: 8,  hy: -41, hw: 20, hh: 39 },
      bird:          { family: "bird",     w: 58, h: 20, hx: 6,  hy: -8,  hw: 36, hh: 15 }
    };

    /* =====================================================================
       GAME STATE
       ===================================================================== */
    let mode = "idle";
    let rafId = null;
    let lastTs = 0;

    let speedCfg = SPEED_MODES[store.speedMode];
    let speed = speedCfg.start;
    let score = 0;
    let lastMilestoneHundred = 0;
    let lastCycleIndex = 0;
    let birdBannerShown = false;

    const player = {
      y: 0,
      vy: 0,
      grounded: true,
      ducking: false,
      jumpHeld: false,
      animTimer: 0,
      legFrame: 0
    };

    let obstacles = [];
    let particles = [];
    let spawnCooldown = 0.9;
    let dustTimer = 0;
    let wingTimer = 0;
    let wingUp = true;
    let bannerTimer = 0;

    /* =====================================================================
       UI & CYCLE HELPERS
       ===================================================================== */
    function applySpeedToggleUI() {
      speedCfg = SPEED_MODES[store.speedMode];
      speedToggleText.textContent = speedCfg.label;
      btnSpeedToggle.setAttribute("aria-pressed", String(store.speedMode === "fast"));
    }

    function applyCycle(cycleIdx) {
      const wasOru = activeCycle.id === "oru";
      const wasOsan = activeCycle.id === "osan";
      activeCycle = CYCLES[cycleIdx % CYCLES.length];
      if (wasOru && activeCycle.id !== "oru") {
        rainFadeTimer = 1.0;
      }
      if (wasOru && activeCycle.id !== "oru") {
        rainFadeTimer = 1.0;
        clearThunder();
      }
      if (!wasOru && activeCycle.id === "oru") {
        thunderCooldown = 2.5 + Math.random() * 2.0; // first strike arrives nicely within 2.5–4.5s
      }
      if (wasOsan && activeCycle.id !== "osan") {
        harmattanFadeTimer = 1.15;
      }

      if (!wasOsan && activeCycle.id === "osan") {
        osanBirdFlockCooldown = 2.0 + Math.random() * 2.0;
      }

      const wasAle = activeCycle.id === "ale";
      activeCycle = CYCLES[cycleIdx % CYCLES.length];

      if (wasAle && activeCycle.id !== "ale") {
        fireflyFadeTimer = 1.0;
        clearShootingStar();
        clearOwlVisual();
      }
      if (!wasAle && activeCycle.id === "ale") {
        shootingStarCooldown = 2.8 + Math.random() * 2.0;
        owlPlayedThisAle = false;
        owlCooldown = 2.5 + Math.random() * 2.0; // arrives 2.5–4.5s into Àlẹ́
      }

      htmlEl.setAttribute("data-cycle", activeCycle.id);
      if (audioCtx && musicFilter) {
        musicFilter.frequency.cancelScheduledValues(audioCtx.currentTime);
        musicFilter.frequency.setTargetAtTime(activeCycle.filterHz, audioCtx.currentTime, 0.45);
      }
      if (musicPlaying) {
        setRainAudio(activeCycle.id === "oru", 0.55);
      }
      if (musicPlaying) {
        setWindAudio(activeCycle.id === "osan", 0.65);
      }
      if (musicPlaying) {
        setCricketsAudio(activeCycle.id === "ale");
      }
      
    }

    function updateMoon(isFull) {
      moonCutout.setAttribute("cx", (currentMoonX + (isFull ? 53 : 8)).toFixed(1));
      moonGlow.setAttribute("opacity", isFull ? "0.24" : "0.1");
    }

    function showStageBanner(text) {
      hudBanner.textContent = text;
      bannerTimer = 2.0;
    }

    function updateScores() {
      const intScore = Math.floor(score);
      scoreCurrentEl.textContent = formatScore(intScore);
      const displayHigh = Math.max(store.highScore, intScore);
      scoreHighEl.textContent = formatScore(displayHigh);
      scoreHighLabel.textContent = "HIGH";
    }

    /* =====================================================================
       DUST PARTICLES
       ===================================================================== */
    function spawnDust(x, y, count = 3) {
      for (let i = 0; i < count; i++) {
        const node = el("circle", {
          cx: 0,
          cy: 0,
          r: 2 + Math.random() * 2.4,
          fill: "var(--sprite-shade)",
          opacity: 0.45,
          class: "t-fill"
        }, layerParticles);
        particles.push({
          node,
          x: x + Math.random() * 8 - 4,
          y: y - 2 - Math.random() * 4,
          vx: -speed * (0.28 + Math.random() * 0.22),
          vy: -18 - Math.random() * 35,
          life: 0.28 + Math.random() * 0.22,
          age: 0
        });
      }
    }

    /* =====================================================================
       PLAYER POSE & LIFECYCLE
       ===================================================================== */
    function clearDynamicLayers() {
      layerObstacles.innerHTML = "";
      layerParticles.innerHTML = "";
      obstacles = [];
      particles = [];
    }

    function setPlayerPose(pose) {
      setSvgVisible(ijapaStanding, pose === "run" || pose === "jump");
      setSvgVisible(ijapaDuck, pose === "duck");
      setSvgVisible(ijapaCrash, pose === "crash");

      if (pose === "jump") {
        setSvgVisible(legsA, false);
        setSvgVisible(legsB, false);
        setSvgVisible(legsJump, true);
      } else if (pose === "run") {
        setSvgVisible(legsJump, false);
        setSvgVisible(legsA, player.legFrame === 0);
        setSvgVisible(legsB, player.legFrame === 1);
      }
    }

    function syncPlayerTransform() {
      playerEl.setAttribute("transform", `translate(${PLAYER_X}, ${GROUND_Y + player.y})`);
      const heightRatio = Math.max(0.32, 1 + player.y / 145);
      const baseRx = player.ducking ? 28 : 26;
      playerShadow.setAttribute("rx", (baseRx * heightRatio).toFixed(1));
      playerShadow.setAttribute("opacity", (0.23 * heightRatio).toFixed(2));
    }

    function startGame() {
      ensureAudio();
      clearDynamicLayers();

      speedCfg = SPEED_MODES[store.speedMode];
      mode = "playing";
      speed = speedCfg.start;
      score = 0;
      lastMilestoneHundred = 0;
      lastCycleIndex = 0;
      harvestMoonUnlocked = false;
      birdBannerShown = false;
      spawnCooldown = 0.85;
      dustTimer = 0;
      bannerTimer = 0;
      hudBanner.setAttribute("opacity", "0");

      player.y = 0;
      player.vy = 0;
      player.grounded = true;
      player.ducking = false;
      player.jumpHeld = false;
      player.animTimer = 0;
      player.legFrame = 0;

      applyCycle(0); // Start in Àlẹ́ (indigo-blue evening)
      osanBirdFlockCooldown = 2.0 + Math.random() * 2.0;
      for (const b of osanBirds) b.active = false;
      clearAleAtmosphere();
      shootingStarCooldown = 2.8 + Math.random() * 2.0;
      owlDir = Math.random() < 0.5 ? -1 : 1;
      owlCooldown = 2.5 + Math.random() * 2.0; // arrives 2.5–4.5s into Àlẹ́
      clearThunder();
      updateMoon(false);
      setPlayerPose("run");
      syncPlayerTransform();

      overlayIdle.classList.remove("is-visible");
      overlayOver.classList.remove("is-visible");
      btnRestart.disabled = true;
      btnRestart.blur();

      updateScores();
      startMusic();

      lastTs = performance.now();
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function triggerCrash() {
      mode = "over";
      stopMusic(0.06);
      clearAleAtmosphere();
      clearThunder();
      sfx.crash();
      setPlayerPose("crash");
      syncPlayerTransform();
      spawnDust(PLAYER_X + 26, GROUND_Y, 7);

      const finalScore = Math.floor(score);
      if (finalScore > store.highScore) {
        store.highScore = finalScore;
        saveStore();
      }
      updateScores();
      btnRestart.disabled = false;
      overlayOver.classList.add("is-visible");
    }

    /* =====================================================================
       INPUT ACTIONS
       ===================================================================== */
    function launchJump() {
      player.grounded = false;
      player.ducking = false;
      player.vy = JUMP_VEL;
      setPlayerPose("jump");
      spawnDust(PLAYER_X + 24, GROUND_Y, 4);
      sfx.jump();
    }

    function triggerJump() {
      if (mode === "idle" || mode === "over") {
        startGame();
        return;
      }
      player.jumpHeld = true;
      if (player.grounded && !player.ducking) {
        launchJump();
      }
    }

    function releaseJump() {
      player.jumpHeld = false;
    }

    function setDuck(active) {
      if (mode !== "playing") {
        player.ducking = false;
        return;
      }
      if (active && !player.ducking && player.grounded) {
        sfx.duck();
      }
      player.ducking = active;
      if (player.grounded) {
        setPlayerPose(active ? "duck" : "run");
      }
      syncPlayerTransform();
    }

    /* =====================================================================
       OBSTACLE SPAWNER
       ===================================================================== */
    function spawnObstacle() {
      const canSpawnBird = score >= BIRD_UNLOCK_SCORE;
      let type = "thorn1";
      let y = GROUND_Y;

      if (canSpawnBird && Math.random() < 0.25) {
        type = "bird";
        const heights = [GROUND_Y - 17, GROUND_Y - 36, GROUND_Y - 96];
        y = heights[Math.floor(Math.random() * heights.length)];
      } else {
        const pool = score < 140
          ? ["thorn1", "hearth", "calabash", "thorn2"]
          : ["thorn1", "thorn2", "thorn3", "hearth", "hearthPair", "calabash", "calabashStack"];
        type = pool[Math.floor(Math.random() * pool.length)];
      }

      const spec = OBSTACLE_SPECS[type];
      const node = buildObstacleSVG(type);
      const startX = VIEW_W + 30;
      node.setAttribute("transform", `translate(${startX}, ${y})`);
      layerObstacles.appendChild(node);

      obstacles.push({
        type,
        spec,
        x: startX,
        y,
        node,
        wingUpNodes: type === "bird" ? node.querySelectorAll('[data-wing="up"]') : null,
        wingDownNodes: type === "bird" ? node.querySelectorAll('[data-wing="down"]') : null
      });

      const minGapPx = Math.min(440, Math.max(210, speed * 0.6));
      const extraGapPx = Math.random() * Math.min(180, speed * 0.25 + 100);
      spawnCooldown = (minGapPx + extraGapPx) / speed;
    }

    /* =====================================================================
       MAIN SIMULATION LOOP
       ===================================================================== */
    function loop(ts) {
      rafId = requestAnimationFrame(loop);
      const rawDt = (ts - lastTs) / 1000;
      lastTs = ts;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (mode === "idle") {
        updateParallax(dt, 48);
        player.animTimer += dt;
        if (player.animTimer > 0.28) {
          player.animTimer = 0;
          player.legFrame = 1 - player.legFrame;
          setPlayerPose("run");
        }
        return;
      }

      if (mode !== "playing") return;

      speed = Math.min(speedCfg.max, speed + speedCfg.accel * dt);
      score += SCORE_RATE * (speed / SPEED_MODES.fast.start) * dt;
      const intScore = Math.floor(score);

      const currentHundred = Math.floor(intScore / 100);
      if (currentHundred > lastMilestoneHundred) {
        lastMilestoneHundred = currentHundred;
        sfx.milestone();
      }

      if (!birdBannerShown && intScore >= BIRD_UNLOCK_SCORE) {
        birdBannerShown = true;
        showStageBanner("Àwọn Ẹyẹ!");
      }

      // 3-part Yoruba cycle every 700 pts: Àlẹ́ (0) → Òsán (1) → Òru (2) → repeat
      const cycleIndex = Math.floor(intScore / DAY_NIGHT_INTERVAL);
      if (cycleIndex > lastCycleIndex) {
        lastCycleIndex = cycleIndex;
        applyCycle(cycleIndex);
        sfx.cycle();
        showStageBanner(activeCycle.label);
      }

      if (!harvestMoonUnlocked && intScore >= 99999) {
        harvestMoonUnlocked = true;
        updateMoon(true);
      }

      // Player physics — continuous jump while holding Space or holding screen!
      if (!player.grounded) {
        let g = GRAVITY;
        if (player.ducking) {
          g = FAST_DROP_GRAVITY;
        } else if (!player.jumpHeld && player.vy < -220) {
          g = GRAVITY * 2.15;
        }
        player.vy += g * dt;
        player.y += player.vy * dt;

        if (player.y >= 0) {
          player.y = 0;
          if (player.jumpHeld && !player.ducking) {
            launchJump();
          } else {
            player.vy = 0;
            player.grounded = true;
            spawnDust(PLAYER_X + 26, GROUND_Y, 4);
            setPlayerPose(player.ducking ? "duck" : "run");
          }
        }
      } else {
        const cadence = Math.max(0.065, 0.145 - (speed - SPEED_MODES.slow.start) / 6800);
        player.animTimer += dt;
        if (player.animTimer >= cadence) {
          player.animTimer = 0;
          player.legFrame = 1 - player.legFrame;
          if (!player.ducking) setPlayerPose("run");
        }
        dustTimer += dt;
        if (dustTimer > (player.ducking ? 0.18 : 0.14)) {
          dustTimer = 0;
          spawnDust(PLAYER_X + 12, GROUND_Y, 1);
        }
      }
      syncPlayerTransform();

      updateParallax(dt, speed);

      spawnCooldown -= dt;
      if (spawnCooldown <= 0) spawnObstacle();

      wingTimer += dt;
      const flipWings = wingTimer >= 0.135;
      if (flipWings) {
        wingTimer = 0;
        wingUp = !wingUp;
      }

      const pLeft = PLAYER_X + (player.ducking ? 9 : 13);
      const pRight = PLAYER_X + (player.ducking ? 53 : 53);
      const pTop = GROUND_Y + player.y - (player.ducking ? 22 : 38);
      const pBottom = GROUND_Y + player.y - 2;

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        const moveSpeed = ob.type === "bird" ? speed * 1.12 : speed;
        ob.x -= moveSpeed * dt;
        ob.node.setAttribute("transform", `translate(${ob.x.toFixed(1)}, ${ob.y})`);

        if (flipWings && ob.type === "bird") {
          ob.wingUpNodes.forEach(n => setSvgVisible(n, wingUp));
          ob.wingDownNodes.forEach(n => setSvgVisible(n, !wingUp));
        }

        const oLeft = ob.x + ob.spec.hx;
        const oRight = oLeft + ob.spec.hw;
        const oTop = ob.y + ob.spec.hy;
        const oBottom = oTop + ob.spec.hh;

        if (pRight > oLeft && pLeft < oRight && pBottom > oTop && pTop < oBottom) {
          triggerCrash();
          return;
        }

        if (ob.x < -100) {
          ob.node.remove();
          obstacles.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          p.node.remove();
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const alpha = (1 - p.age / p.life) * 0.45;
        p.node.setAttribute("transform", `translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
        p.node.setAttribute("opacity", alpha.toFixed(2));
      }

      if (bannerTimer > 0) {
        bannerTimer -= dt;
        const op = bannerTimer > 1.7 ? (2.0 - bannerTimer) / 0.3 : Math.min(1, bannerTimer / 0.6);
        hudBanner.setAttribute("opacity", Math.max(0, op).toFixed(2));
      } else {
        hudBanner.setAttribute("opacity", "0");
      }

      updateScores();
    }

    function updateParallax(dt, currentSpeed) {
      for (const s of stars) {
        s.x -= s.speed * (currentSpeed / SPEED_MODES.fast.start) * dt * 0.35;
        if (s.x < -10) s.x = VIEW_W + 10;
        s.node.setAttribute("cx", s.x.toFixed(1));
      }
      for (const c of clouds) {
        c.x -= c.speed * (currentSpeed / SPEED_MODES.fast.start) * dt * 0.55;
        if (c.x < -80) c.x = VIEW_W + 40 + Math.random() * 80;
        c.node.setAttribute("transform", `translate(${c.x.toFixed(1)}, ${c.y}) scale(${c.scale})`);
      }
      for (const sc of scenery) {
        sc.x -= currentSpeed * sc.speedFactor * dt;
        if (sc.x < -90) sc.x = VIEW_W + 60 + Math.random() * 90;
        sc.node.setAttribute("transform", `translate(${sc.x.toFixed(1)}, ${GROUND_Y}) scale(${sc.scale})`);
      }
      for (const g of groundBits) {
        g.x -= currentSpeed * dt;
        if (g.x < -30) g.x = VIEW_W + 10 + Math.random() * 40;
       g.node.setAttribute("transform", `translate(${g.x.toFixed(1)}, 0)`);
      }

      if (activeCycle.id === "oru" || rainFadeTimer > 0) {
        if (activeCycle.id !== "oru") {
          rainFadeTimer = Math.max(0, rainFadeTimer - dt);
        }
        updateRain(dt, currentSpeed);
      }

      if (activeCycle.id === "osan" || harmattanFadeTimer > 0) {
        if (activeCycle.id !== "osan") {
          harmattanFadeTimer = Math.max(0, harmattanFadeTimer - dt);
        }
        updateHarmattan(dt, currentSpeed);
        updateOsanLeaves(dt, currentSpeed);
        updateOsanBirds(dt);
      }

      if (activeCycle.id === "oru" || thunderFlashTimer > 0) {
        updateThunder(dt);
      }
      if (activeCycle.id === "ale" || fireflyFadeTimer > 0) {
        if (activeCycle.id !== "ale") {
          fireflyFadeTimer = Math.max(0, fireflyFadeTimer - dt);
        }
        updateFireflies(dt, currentSpeed);
      }

      if (activeCycle.id === "ale" || shootingStarLife > 0) {
        updateShootingStar(dt);
      }

      if (mode === "playing" && activeCycle.id === "ale") {
        owlCooldown -= dt;
        if (owlCooldown <= 0) {
          playOwlHoot();
          owlCooldown = 10 + Math.random() * 5; // 10–15s between passes
        }
      }

      if (owlFlyLife > 0) {
        updateOwlVisual(dt);
      }
    }

    /* =====================================================================
       EVENT LISTENERS — Desktop Keyboard + Tap ANYWHERE on Screen for Mobile
       ===================================================================== */
    window.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        if (mode === "playing") {
          player.jumpHeld = true;
          if (player.grounded && !player.ducking) {
            launchJump();
          }
        } else if (!e.repeat) {
          startGame();
        }
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        setDuck(true);
      } else if (e.code === "Enter") {
        e.preventDefault();
        if (mode === "idle" || mode === "over") {
          startGame();
        }
      }
      
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        releaseJump();
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        setDuck(false);
      }
    });

    window.addEventListener("blur", () => {
      releaseJump();
      setDuck(false);
    });

    // Tap ANYWHERE on the screen to start or jump (ignore only bottom toggle & restart button)
    let activePointerId = null;
    let swipeStartY = null;

    window.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (e.target.closest("#btnSpeedToggle") || e.target.closest("#btnRestart")) return;
      if (activePointerId !== null) return;

      activePointerId = e.pointerId;
      swipeStartY = e.clientY;
      triggerJump();
    });

    window.addEventListener("pointermove", (e) => {
      if (e.pointerId !== activePointerId || swipeStartY === null || mode !== "playing") return;
      if (e.clientY - swipeStartY > 24) {
        releaseJump();
        setDuck(true);
      }
    });

    const endScreenPointer = (e) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = null;
      swipeStartY = null;
      releaseJump();
      setDuck(false);
    };
    window.addEventListener("pointerup", endScreenPointer);
    window.addEventListener("pointercancel", endScreenPointer);

    btnRestart.addEventListener("click", () => {
      if (mode === "over") startGame();
    });

    btnSpeedToggle.addEventListener("click", () => {
      store.speedMode = store.speedMode === "slow" ? "fast" : "slow";
      saveStore();
      applySpeedToggleUI();
      btnSpeedToggle.blur();
      if (mode === "playing" && score < 50) {
        speed = SPEED_MODES[store.speedMode].start;
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && musicPlaying) {
        stopMusic(0.15);
      } else if (!document.hidden && mode === "playing" && !musicPlaying) {
        startMusic();
      }
    });

    /* =====================================================================
       BOOT
       ===================================================================== */
    updateResponsiveViewBox();
    applySpeedToggleUI();
    applyCycle(0); // Àlẹ́ (indigo-blue evening)
    initBackground();
    updateScores();
    setPlayerPose("run");
    syncPlayerTransform();

    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
})();