(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI refs
  const hud = document.getElementById("hud");
  const p1Panel = document.getElementById("p1-panel");
  const p2Panel = document.getElementById("p2-panel");
  const p1Badge = document.getElementById("p1-badge");
  const p2Badge = document.getElementById("p2-badge");
  const p1NameEl = document.getElementById("p1-name");
  const p2NameEl = document.getElementById("p2-name");
  const p1ScoreEl = document.getElementById("p1-score");
  const p2ScoreEl = document.getElementById("p2-score");
  const p1DotsEl = document.getElementById("p1-dots");
  const p2DotsEl = document.getElementById("p2-dots");
  const phasePill = document.getElementById("phase-pill");
  const turnIndicator = document.getElementById("turn-indicator");
  const bottomPrompt = document.getElementById("bottom-prompt");
  const actionHint = document.getElementById("action-hint");
  const powerWrap = document.getElementById("power-wrap");
  const powerFill = document.getElementById("power-fill");
  const callout = document.getElementById("callout");
  const calloutMain = document.getElementById("callout-main");
  const calloutSub = document.getElementById("callout-sub");
  const sdBanner = document.getElementById("sd-banner");
  const startOverlay = document.getElementById("start-overlay");
  const endOverlay = document.getElementById("end-overlay");
  const endEyebrow = document.getElementById("end-eyebrow");
  const endTitle = document.getElementById("end-title");
  const finalP1Name = document.getElementById("final-p1-name");
  const finalP2Name = document.getElementById("final-p2-name");
  const finalP1 = document.getElementById("final-p1");
  const finalP2 = document.getElementById("final-p2");
  const endSummary = document.getElementById("end-summary");
  const histP1Label = document.getElementById("hist-p1-label");
  const histP2Label = document.getElementById("hist-p2-label");
  const histP1Dots = document.getElementById("hist-p1-dots");
  const histP2Dots = document.getElementById("hist-p2-dots");

  const muteBtn = document.getElementById("mute-btn");
  const restartBtn = document.getElementById("restart-btn");
  const playBtn = document.getElementById("play-btn");
  const rematchBtn = document.getElementById("rematch-btn");
  const menuBtn = document.getElementById("menu-btn");
  const difficultyGroup = document.getElementById("difficulty-group");
  const firstGroup = document.getElementById("first-group");
  const startEyebrow = document.getElementById("start-eyebrow");
  const startTitle = document.getElementById("start-title");
  const startSubtitle = document.getElementById("start-subtitle");
  const fkControls = document.getElementById("fk-controls");
  const fkCurveSlider = document.getElementById("fk-curve-slider");
  const fkCurveVal = document.getElementById("fk-curve-val");
  const fkLoftSlider = document.getElementById("fk-loft-slider");
  const fkLoftVal = document.getElementById("fk-loft-val");

  const sound = window.soundEngine;

  // Game configuration
  const config = {
    mode: "cpu", // 'cpu' | 'pvp' | 'freekick'
    difficulty: "medium", // 'easy' | 'medium' | 'hard'
    firstKicker: "p1", // 'p1' | 'p2'
  };

  // Match state
  const MAX_REG_KICKS = 5;
  let state = {
    screen: "menu", // 'menu' | 'playing' | 'ended'
    phase: "idle", // 'aim' | 'charging' | 'keeper_wait' | 'runup' | 'flight' | 'result' | 'sd_intro' | 'gameover'
    round: 1, // 1-based round number
    kicksOrder: ["p1", "p2"],
    kickIndexInRound: 0, // 0 or 1
    currentShooter: "p1",
    suddenDeath: false,
    scores: { p1: 0, p2: 0 },
    history: { p1: [], p2: [] }, // array of 'goal' | 'miss'
    winner: null,
    winReason: "",
    timer: 0,
    phaseTime: 0,
  };

  // Layout metrics (recomputed on resize)
  let W = 1280;
  let H = 720;
  let dpr = 1;
  let layout = {
    horizonY: 0,
    goalCX: 0,
    goalTopY: 0,
    goalBottomY: 0,
    goalW: 0,
    goalH: 0,
    goalDepthX: 0,
    goalDepthY: 0,
    spotX: 0,
    spotY: 0,
    ballStartR: 22,
    ballGoalR: 9.5,
  };

  // Entities
  const aim = {
    nx: 0, // normalized -1.15 .. 1.15 inside goal width
    ny: 0.45, // 0 = bottom (goal line), 1 = top (crossbar)
    charging: false,
    power: 0,
    powerDir: 1,
    lockedNx: 0,
    lockedNy: 0.45,
    lockedPower: 0.65,
  };

  const keeper = {
    nx: 0,
    ny: 0.35,
    targetNx: 0,
    targetNy: 0.35,
    startNx: 0,
    startNy: 0.35,
    diveProgress: 0,
    diving: false,
    diveCommitted: false,
    idlePhase: 0,
    shirtColor: "#14b8ff",
    gloveColor: "#f8fafc",
    reachX: 0.29, // fraction of half-goal-width
    reachY: 0.30, // fraction of goal height
  };

  const kicker = {
    x: 0,
    y: 0,
    progress: 0, // 0..1 runup
    kickSwing: 0,
    active: true,
    kitColor: "#2ecc71",
    shortsColor: "#0e2238",
  };

  const ball = {
    active: true,
    x: 0,
    y: 0,
    z: 0, // 0 = spot, 1 = goal plane, >1 = past goal into net
    startX: 0,
    startY: 0,
    targetX: 0,
    targetY: 0,
    flightT: 0,
    flightDuration: 0.55,
    r: 22,
    rot: 0,
    curve: 0,
    power: 0.7,
    outcome: null, // 'goal' | 'save' | 'post' | 'miss'
    subText: "",
    postBounce: false,
    vx: 0,
    vy: 0,
    vz: 0,
    trail: [],
    netHit: false,
  };

  // Free Kick state (Singleplayer FC-style curve + defensive wall)
  const FREE_KICK_SPOTS = [
    { offsetX: -0.26, distance: 22, wallSide: -1, aimNx: -0.58, aimNy: 0.62, curve: -0.55 },
    { offsetX: 0.24, distance: 24, wallSide: 1, aimNx: 0.56, aimNy: 0.6, curve: 0.55 },
    { offsetX: 0.0, distance: 21, wallSide: -1, aimNx: -0.62, aimNy: 0.66, curve: -0.45 },
    { offsetX: -0.34, distance: 26, wallSide: -1, aimNx: -0.55, aimNy: 0.68, curve: -0.68 },
    { offsetX: 0.32, distance: 25, wallSide: 1, aimNx: 0.58, aimNy: 0.64, curve: 0.65 },
  ];

  const freeKick = {
    curve: 0, // -1 (hook left) .. +1 (hook right)
    loft: 0.35, // -0.4 (low driven) .. +1 (high lofted dip)
    distance: 22,
    spotOffsetX: 0,
    wallSide: -1,
    wallZ: 0.42,
    wallChecked: false,
    wallDefenders: [], // array of { x, y, w, h, jumpOffset, color }
    wallJumpT: 0,
    wallJumping: false,
  };

  // Net mesh ripple impulse
  const net = {
    rippleX: 0,
    rippleY: 0,
    strength: 0,
    phase: 0,
  };

  // Camera shake & crowd excitement
  let shakeTime = 0;
  let shakeMag = 0;
  let crowdExcite = 0.2;
  let crowdTarget = 0.2;
  let hitStop = 0;

  // Particles & confetti
  let particles = [];
  let confetti = [];
  let crowdFans = [];

  // Keyboard state
  const keys = {};

  // CPU shot plan
  let cpuPlan = {
    aimNx: 0,
    aimNy: 0.4,
    power: 0.68,
    delay: 1.5,
  };

  // --- Initialization & UI Wiring ---
  function wireSegment(id, onSelect) {
    const container = document.getElementById(id);
    if (!container) return;
    container.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      sound.unlock();
      container.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      onSelect(btn.dataset);
    });
  }

  wireSegment("mode-select", (ds) => {
    config.mode = ds.mode;
    const isFK = config.mode === "freekick";
    difficultyGroup.classList.toggle("hidden", config.mode === "pvp");
    firstGroup.classList.toggle("hidden", isFK);
    if (isFK) {
      startEyebrow.textContent = "SINGLEPLAYER CHALLENGE";
      startTitle.innerHTML = "FREE KICK<br /><span>MASTER</span>";
      startSubtitle.textContent = "Beat the wall with FC-style curve & loft bars across 5 free kicks.";
    } else {
      startEyebrow.textContent = "STADIUM SHOWDOWN";
      startTitle.innerHTML = "PENALTY<br /><span>SHOOTOUT</span>";
      startSubtitle.textContent = "Best of 5 kicks each. Tied after 5? Go straight to sudden death.";
    }
  });

  function syncFreeKickSliders() {
    const cv = Math.round(freeKick.curve * 100);
    const lv = Math.round(freeKick.loft * 100);
    fkCurveSlider.value = String(cv);
    fkCurveVal.textContent = cv > 0 ? `+${cv}` : String(cv);
    fkLoftSlider.value = String(lv);
    fkLoftVal.textContent = lv > 0 ? `+${lv}` : String(lv);
  }

  fkCurveSlider.addEventListener("input", () => {
    freeKick.curve = parseFloat(fkCurveSlider.value) / 100;
    syncFreeKickSliders();
  });

  fkLoftSlider.addEventListener("input", () => {
    freeKick.loft = parseFloat(fkLoftSlider.value) / 100;
    syncFreeKickSliders();
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (state.screen !== "playing" || config.mode !== "freekick") return;
      if (state.phase !== "aim" && state.phase !== "charging") return;
      e.preventDefault();
      freeKick.curve = clamp(freeKick.curve + (e.deltaY > 0 ? 0.08 : -0.08), -1, 1);
      syncFreeKickSliders();
    },
    { passive: false }
  );

  wireSegment("diff-select", (ds) => {
    config.difficulty = ds.diff;
  });

  wireSegment("first-select", (ds) => {
    config.firstKicker = ds.first;
  });

  playBtn.addEventListener("click", () => {
    sound.unlock();
    startMatch();
  });

  rematchBtn.addEventListener("click", () => {
    sound.unlock();
    startMatch();
  });

  menuBtn.addEventListener("click", () => {
    sound.unlock();
    showMenu();
  });

  restartBtn.addEventListener("click", () => {
    sound.unlock();
    startMatch();
  });

  muteBtn.addEventListener("click", () => {
    sound.unlock();
    const muted = sound.toggleMute();
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  // Pointer & Keyboard Controls
  function getGoalNormFromClient(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const nx = (x - layout.goalCX) / (layout.goalW * 0.5);
    const ny = (layout.goalBottomY - y) / layout.goalH;
    return {
      nx: clamp(nx, -1.18, 1.18),
      ny: clamp(ny, 0.02, 1.2),
    };
  }

  canvas.addEventListener("pointermove", (e) => {
    if (state.screen !== "playing") return;
    if (state.phase === "aim" || state.phase === "charging") {
      if (isHumanShooting()) {
        const pt = getGoalNormFromClient(e.clientX, e.clientY);
        aim.nx = pt.nx;
        aim.ny = pt.ny;
      }
    } else if (state.phase === "keeper_wait" && isHumanKeeping()) {
      const pt = getGoalNormFromClient(e.clientX, e.clientY);
      keeper.targetNx = clamp(pt.nx, -0.98, 0.98);
      keeper.targetNy = clamp(pt.ny, 0.08, 0.94);
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (state.screen !== "playing") return;
    sound.unlock();
    const pt = getGoalNormFromClient(e.clientX, e.clientY);

    if (state.phase === "aim" && isHumanShooting()) {
      aim.nx = pt.nx;
      aim.ny = pt.ny;
      aim.charging = true;
      aim.power = 0.28;
      aim.powerDir = 1;
      state.phase = "charging";
      powerWrap.classList.remove("hidden");
      actionHint.textContent = "Release to shoot! Green zone = sharp finish.";
    } else if (state.phase === "keeper_wait" && isHumanKeeping()) {
      commitKeeperDive(clamp(pt.nx, -0.95, 0.95), clamp(pt.ny, 0.1, 0.9));
      actionHint.textContent = "Dive locked!";
    }
  });

  window.addEventListener("pointerup", () => {
    if (state.screen !== "playing") return;
    if (state.phase === "charging" && isHumanShooting()) {
      fireShot(aim.nx, aim.ny, aim.power);
    }
  });

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (state.screen !== "playing") return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }

    if (e.code === "Space" || e.code === "Enter") {
      sound.unlock();
      if (state.phase === "aim" && isHumanShooting() && !aim.charging) {
        aim.charging = true;
        aim.power = 0.28;
        aim.powerDir = 1;
        state.phase = "charging";
        powerWrap.classList.remove("hidden");
        actionHint.textContent = "Release Space to shoot!";
      }
    }

    if (state.phase === "keeper_wait" && isHumanKeeping()) {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        commitKeeperDive(-0.78, keys["ArrowUp"] || keys["KeyW"] ? 0.72 : 0.28);
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        commitKeeperDive(0.78, keys["ArrowUp"] || keys["KeyW"] ? 0.72 : 0.28);
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        commitKeeperDive(0, 0.22);
      } else if (e.code === "ArrowUp" || e.code === "KeyW") {
        commitKeeperDive(0, 0.76);
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if (state.screen !== "playing") return;
    if ((e.code === "Space" || e.code === "Enter") && state.phase === "charging" && isHumanShooting()) {
      fireShot(aim.nx, aim.ny, aim.power);
    }
  });

  window.addEventListener("resize", resize);

  // --- Helpers ---
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function getLabels() {
    if (config.mode === "freekick") {
      return { p1: "YOU", p2: "WALL" };
    }
    if (config.mode === "cpu") {
      return { p1: "YOU", p2: "CPU" };
    }
    return { p1: "P1", p2: "P2" };
  }

  function isHumanShooting() {
    if (config.mode === "freekick") return true;
    if (config.mode === "pvp") return true;
    return state.currentShooter === "p1";
  }

  function isHumanKeeping() {
    if (config.mode === "freekick") return false;
    if (config.mode === "pvp") return false;
    return state.currentShooter === "p2";
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    layout.horizonY = H * 0.42;
    layout.goalCX = W * 0.5;
    layout.goalW = Math.min(W * 0.58, Math.max(300, H * 0.72));
    layout.goalH = layout.goalW * 0.36;
    layout.goalBottomY = H * 0.51;
    layout.goalTopY = layout.goalBottomY - layout.goalH;
    layout.goalDepthX = layout.goalW * 0.08;
    layout.goalDepthY = layout.goalH * 0.19;
    layout.spotX = W * 0.5;
    layout.spotY = H * 0.805;
    layout.ballStartR = Math.max(15, Math.min(26, H * 0.032));
    layout.ballGoalR = layout.goalW * 0.022;

    buildCrowd();
    if (state.phase === "aim" || state.phase === "charging" || state.phase === "keeper_wait") {
      resetBallAndPlayers();
    }
  }

  function buildCrowd() {
    crowdFans = [];
    const rows = 5;
    const standTop = Math.max(40, layout.horizonY - H * 0.2);
    const standBottom = layout.horizonY - 12;
    const palette = ["#e2e8f0", "#f43f5e", "#22c55e", "#38bdf8", "#facc15", "#c084fc", "#fb923c", "#94a3b8"];

    for (let r = 0; r < rows; r++) {
      const yBase = lerp(standTop, standBottom, r / (rows - 1));
      const count = Math.floor(W / (11 + (rows - r) * 1.4));
      for (let i = 0; i < count; i++) {
        const x = (i + Math.random() * 0.8) * (W / count);
        crowdFans.push({
          x,
          yBase,
          h: 10 + r * 2.2 + Math.random() * 3,
          w: 6 + r * 0.9,
          color: palette[Math.floor(Math.random() * palette.length)],
          phase: Math.random() * Math.PI * 2,
          speed: 3.5 + Math.random() * 3.5,
        });
      }
    }
  }

  // --- Match Flow ---
  function showMenu() {
    state.screen = "menu";
    state.phase = "idle";
    hud.classList.add("hidden");
    bottomPrompt.classList.add("hidden");
    fkControls.classList.add("hidden");
    callout.classList.add("hidden");
    sdBanner.classList.add("hidden");
    endOverlay.classList.add("hidden");
    startOverlay.classList.remove("hidden");
    confetti = [];
    particles = [];
    crowdTarget = 0.2;
    resetBallAndPlayers();
  }

  function startMatch() {
    const labels = getLabels();
    p1NameEl.textContent = labels.p1;
    p2NameEl.textContent = labels.p2;
    p1Badge.textContent = labels.p1;
    p2Badge.textContent = labels.p2;

    state = {
      screen: "playing",
      phase: "idle",
      round: 1,
      kicksOrder: config.mode === "freekick" ? ["p1"] : config.firstKicker === "p1" ? ["p1", "p2"] : ["p2", "p1"],
      kickIndexInRound: 0,
      currentShooter: config.mode === "freekick" ? "p1" : config.firstKicker,
      suddenDeath: false,
      scores: { p1: 0, p2: 0 },
      history: { p1: [], p2: [] },
      winner: null,
      winReason: "",
      timer: 0,
      phaseTime: 0,
    };

    confetti = [];
    particles = [];
    callout.classList.add("hidden");
    sdBanner.classList.add("hidden");
    startOverlay.classList.add("hidden");
    endOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    bottomPrompt.classList.remove("hidden");
    crowdTarget = 0.35;

    sound.playWhistle(false);
    beginTurn();
  }

  function beginTurn() {
    state.currentShooter = state.kicksOrder[state.kickIndexInRound];
    state.phaseTime = 0;
    aim.charging = false;
    aim.power = 0;
    powerWrap.classList.add("hidden");
    callout.classList.add("hidden");

    resetBallAndPlayers();
    updateHUD();

    // Kit colors swap depending on shooter
    if (state.currentShooter === "p1") {
      kicker.kitColor = "#2ecc71";
      kicker.shortsColor = "#0b1f33";
      keeper.shirtColor = "#ff4d6d";
    } else {
      kicker.kitColor = "#ff4d6d";
      kicker.shortsColor = "#1f1020";
      keeper.shirtColor = "#00c8ff";
    }

    if (config.mode === "freekick") {
      // Singleplayer Free Kick
      state.phase = "aim";
      fkControls.classList.remove("hidden");
      syncFreeKickSliders();
      actionHint.textContent = `FREE KICK (${freeKick.distance}m) — Adjust Curve & Loft bars, hold click / Space to strike!`;
    } else if (config.mode === "cpu" && state.currentShooter === "p2") {
      // Player is keeping against CPU
      fkControls.classList.add("hidden");
      state.phase = "keeper_wait";
      planCpuShot();
      actionHint.textContent = "KEEPER TIME — Click in the goal (or press Arrows) to dive!";
    } else {
      // Human shooting penalty
      fkControls.classList.add("hidden");
      state.phase = "aim";
      const shooterLabel = state.currentShooter === "p1" ? getLabels().p1 : getLabels().p2;
      actionHint.textContent =
        config.mode === "pvp"
          ? `${shooterLabel}: Aim & hold click (or Space) to shoot!`
          : "Aim inside the goal — hold click (or Space) to shoot!";
    }
  }

  function setupFreeKickSpot() {
    const idx = (state.round - 1) % FREE_KICK_SPOTS.length;
    const spot = FREE_KICK_SPOTS[idx];
    freeKick.distance = spot.distance;
    freeKick.spotOffsetX = spot.offsetX;
    freeKick.wallSide = spot.wallSide;
    freeKick.wallChecked = false;
    freeKick.wallJumping = false;
    freeKick.wallJumpT = 0;

    // Slight pre-dialed FC-style curve suggestion so players immediately see the arc!
    freeKick.curve = spot.curve;
    freeKick.loft = 0.42;
    aim.nx = spot.aimNx;
    aim.ny = spot.aimNy;

    // Move ball spot slightly further back and off-center for free kicks
    layout.spotX = W * 0.5 + spot.offsetX * layout.goalW * 0.72;
    layout.spotY = H * 0.84;

    // Build defensive wall between the ball and the near side of the goal
    const count = config.difficulty === "easy" ? 3 : config.difficulty === "hard" ? 5 : 4;
    const wz = freeKick.wallZ;
    const nearPostX = layout.goalCX + spot.wallSide * (layout.goalW * 0.36);
    const centerOnLineX = lerp(layout.spotX, nearPostX, wz);
    const baseY = lerp(layout.spotY, layout.goalBottomY, wz);
    const spacing = layout.goalW * 0.056;
    const defH = layout.goalH * 0.54;
    const defW = layout.goalW * 0.048;

    freeKick.wallDefenders = [];
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spacing;
      freeKick.wallDefenders.push({
        x: centerOnLineX + offset,
        y: baseY,
        w: defW,
        h: defH,
        jumpOffset: 0,
        num: 2 + i * 2,
      });
    }

    // Keeper positions slightly toward the far side opposite the wall
    keeper.nx = -spot.wallSide * 0.28;
    keeper.targetNx = keeper.nx;
    keeper.startNx = keeper.nx;
  }

  function resetBallAndPlayers() {
    if (config.mode === "freekick" && state.screen === "playing") {
      setupFreeKickSpot();
    } else {
      layout.spotX = W * 0.5;
      layout.spotY = H * 0.805;
      freeKick.wallDefenders = [];
      freeKick.wallChecked = false;
      freeKick.wallJumping = false;
      keeper.nx = 0;
      keeper.targetNx = 0;
      keeper.startNx = 0;
      aim.nx = 0;
      aim.ny = 0.48;
    }

    ball.active = true;
    ball.x = layout.spotX;
    ball.y = layout.spotY;
    ball.z = 0;
    ball.r = layout.ballStartR;
    ball.rot = 0;
    ball.trail = [];
    ball.outcome = null;
    ball.subText = "";
    ball.postBounce = false;
    ball.netHit = false;

    keeper.ny = 0.34;
    keeper.targetNy = 0.34;
    keeper.startNy = 0.34;
    keeper.diving = false;
    keeper.diveCommitted = false;
    keeper.diveProgress = 0;

    kicker.progress = 0;
    kicker.kickSwing = 0;
    kicker.active = true;
    kicker.x = layout.spotX - Math.max(46, layout.ballStartR * 2.8);
    kicker.y = layout.spotY + Math.max(58, layout.ballStartR * 3.1);
  }

  function planCpuShot() {
    const d = config.difficulty;
    let missChance = 0.14;
    let cornerBias = 0.55;
    if (d === "easy") {
      missChance = 0.24;
      cornerBias = 0.35;
    } else if (d === "hard") {
      missChance = 0.06;
      cornerBias = 0.85;
    }

    if (Math.random() < missChance) {
      // Intentional slight miss (wide or over bar)
      if (Math.random() < 0.5) {
        cpuPlan.aimNx = (Math.random() < 0.5 ? -1 : 1) * (1.03 + Math.random() * 0.12);
        cpuPlan.aimNy = 0.25 + Math.random() * 0.65;
      } else {
        cpuPlan.aimNx = (Math.random() * 2 - 1) * 0.7;
        cpuPlan.aimNy = 1.05 + Math.random() * 0.12;
      }
      cpuPlan.power = 0.86 + Math.random() * 0.12;
    } else {
      const side = Math.random() < 0.5 ? -1 : 1;
      const spread = Math.random() < cornerBias ? 0.56 + Math.random() * 0.33 : Math.random() * 0.45;
      cpuPlan.aimNx = side * spread;
      cpuPlan.aimNy = 0.18 + Math.random() * 0.68;
      cpuPlan.power = 0.58 + Math.random() * 0.25;
    }
    cpuPlan.delay = 1.7;
  }

  function commitKeeperDive(nx, ny) {
    if (keeper.diveCommitted) return;
    keeper.diveCommitted = true;
    keeper.targetNx = nx;
    keeper.targetNy = ny;
  }

  function fireShot(nx, ny, power) {
    aim.charging = false;
    powerWrap.classList.add("hidden");

    // Apply slight accuracy scatter if overpowered (> 0.86)
    let finalNx = nx;
    let finalNy = ny;
    let curve = 0;

    if (config.mode === "freekick") {
      // FC-style explicit curve & loft control!
      curve = freeKick.curve * 0.48;
      if (power > 0.89) {
        const over = (power - 0.89) / 0.11;
        finalNy += 0.1 + over * 0.25;
      } else if (power < 0.36) {
        finalNy -= 0.14;
      }
      chooseAiKeeperDive(finalNx, finalNy);
    } else {
      if (power > 0.86) {
        const over = (power - 0.86) / 0.14; // 0..1
        finalNx += (Math.random() * 2 - 1) * 0.18 * over;
        finalNy += 0.08 + over * 0.26; // tend to sail high
      } else if (power < 0.38) {
        finalNy = Math.max(0.08, finalNy - 0.12);
      } else {
        // Slight natural curl toward aimed corner
        curve = -nx * 0.06;
      }

      // Choose AI keeper dive if human is shooting
      if (config.mode === "cpu" || config.mode === "pvp") {
        if (state.currentShooter === "p1" || config.mode === "pvp") {
          chooseAiKeeperDive(finalNx, finalNy);
        }
      }
    }

    aim.lockedNx = finalNx;
    aim.lockedNy = finalNy;
    aim.lockedPower = clamp(power, 0.32, 1);

    ball.outcome = null;
    ball.power = aim.lockedPower;
    ball.curve = curve;
    state.phase = "runup";
    state.phaseTime = 0;
    actionHint.textContent = "";
  }

  function chooseAiKeeperDive(shotNx, shotNy) {
    const d = config.difficulty;
    let readChance = 0.34;
    if (d === "easy") readChance = 0.18;
    if (d === "hard") readChance = 0.56;
    if (config.mode === "pvp") readChance = 0.36;

    let diveNx = 0;
    let diveNy = 0.34;

    if (Math.random() < readChance) {
      // Correctly reads side
      diveNx = clamp(shotNx + (Math.random() * 2 - 1) * 0.18, -0.88, 0.88);
      diveNy = clamp(shotNy + (Math.random() * 2 - 1) * 0.18, 0.16, 0.82);
    } else {
      // Picks a classic zone
      const zones = [-0.78, -0.4, 0, 0.4, 0.78];
      diveNx = zones[Math.floor(Math.random() * zones.length)];
      diveNy = 0.22 + Math.random() * 0.5;
    }

    keeper.targetNx = diveNx;
    keeper.targetNy = diveNy;
    keeper.diveCommitted = true;
  }

  function launchBall() {
    ball.startX = layout.spotX;
    ball.startY = layout.spotY;
    ball.targetX = layout.goalCX + aim.lockedNx * (layout.goalW * 0.5);
    ball.targetY = layout.goalBottomY - aim.lockedNy * layout.goalH;
    ball.flightT = 0;
    ball.flightDuration =
      config.mode === "freekick"
        ? lerp(0.92, 0.56, clamp((aim.lockedPower - 0.3) / 0.7, 0, 1))
        : lerp(0.68, 0.38, clamp((aim.lockedPower - 0.3) / 0.7, 0, 1));
    ball.trail = [];

    if (config.mode === "freekick") {
      freeKick.wallJumping = true;
      freeKick.wallJumpT = 0;
      freeKick.wallChecked = false;
    }

    keeper.startNx = keeper.nx;
    keeper.startNy = keeper.ny;
    keeper.diving = true;
    keeper.diveProgress = 0;

    // Grass & dust burst at spot
    spawnKickParticles(layout.spotX, layout.spotY);
    sound.playKick(aim.lockedPower);

    state.phase = "flight";
    state.phaseTime = 0;
  }

  function resolveShotAtGoalLine() {
    const nx = aim.lockedNx;
    const ny = aim.lockedNy;

    // Post & crossbar geometry in normalized coords
    const postHalfW = 0.04;
    const hitLeftPost = Math.abs(nx + 1) <= postHalfW && ny >= 0 && ny <= 1.03;
    const hitRightPost = Math.abs(nx - 1) <= postHalfW && ny >= 0 && ny <= 1.03;
    const hitCrossbar = Math.abs(ny - 1) <= 0.065 && Math.abs(nx) <= 1.04;

    const outsideWide = Math.abs(nx) > 1.0 + postHalfW;
    const outsideHigh = ny > 1.0 + 0.065;

    // Check keeper save
    const dx = Math.abs(nx - keeper.nx);
    const dy = Math.abs(ny - keeper.ny);
    const insideGoal = !outsideWide && !outsideHigh && !hitLeftPost && !hitRightPost && !hitCrossbar;

    // Dynamic reach: slightly tighter in extreme corners & high power
    const speedBonus = (aim.lockedPower - 0.5) * 0.05;
    const effReachX = keeper.reachX - Math.max(0, speedBonus);
    const effReachY = keeper.reachY - Math.max(0, speedBonus);
    const saved =
      insideGoal &&
      Math.hypot(dx / effReachX, dy / effReachY) <= 1.0;

    if (hitLeftPost || hitRightPost || hitCrossbar) {
      ball.outcome = "post";
      ball.subText = hitCrossbar ? "Off the crossbar!" : "Off the post!";
      ball.postBounce = true;
      ball.vx = (hitLeftPost ? 1 : hitRightPost ? -1 : (Math.random() - 0.5)) * 240;
      ball.vy = hitCrossbar ? -180 : -90;
      ball.vz = -1.2;
      shakeTime = 0.28;
      shakeMag = 10;
      hitStop = 0.045;
      crowdTarget = 0.35;
      sound.playPostClang();
      sound.playCrowdGroan();
      spawnSparks(ball.x, ball.y, "#ffd166", 18);
      showCallout(hitCrossbar ? "CROSSBAR!" : "POST!", ball.subText, "post");
    } else if (outsideWide || outsideHigh) {
      ball.outcome = "miss";
      ball.subText = outsideHigh ? "Over the bar!" : "Wide of the post!";
      crowdTarget = 0.22;
      sound.playCrowdGroan();
      showCallout("MISS!", ball.subText, "miss");
    } else if (saved) {
      ball.outcome = "save";
      ball.subText = Math.abs(nx) > 0.65 ? "What a dive!" : "Denied!";
      ball.postBounce = true;
      ball.vx = (keeper.nx >= 0 ? 1 : -1) * 260;
      ball.vy = -120;
      ball.vz = -1.4;
      shakeTime = 0.18;
      shakeMag = 6;
      hitStop = 0.04;
      crowdTarget = state.currentShooter === "p2" ? 0.9 : 0.45;
      sound.playSave();
      if (state.currentShooter === "p2" && config.mode === "cpu") {
        sound.playCrowdCheer(1.0);
      } else {
        sound.playCrowdGroan();
      }
      spawnSparks(ball.x, ball.y, "#00d2ff", 14);
      showCallout("SAVED!", ball.subText, "save");
    } else {
      ball.outcome = "goal";
      ball.subText =
        Math.abs(nx) > 0.72 && ny > 0.65
          ? "Top bins!"
          : Math.abs(nx) > 0.72
          ? "Clinical corner!"
          : state.suddenDeath
          ? "Huge pressure kick!"
          : "Back of the net!";
      ball.netHit = true;
      net.rippleX = clamp(nx, -0.95, 0.95);
      net.rippleY = clamp(ny, 0.05, 0.95);
      net.strength = 1.0;
      net.phase = 0;
      shakeTime = 0.22;
      shakeMag = 7;
      crowdTarget = 1.0;
      sound.playNetSwish();
      sound.playCrowdCheer(state.suddenDeath ? 1.25 : 0.95);
      spawnSparks(ball.x, ball.y, "#32e875", 22);
      showCallout("GOAL!", ball.subText, "goal");
    }

    // Record result immediately
    const isGoal = ball.outcome === "goal";
    if (isGoal) {
      state.scores[state.currentShooter] += 1;
    }
    state.history[state.currentShooter].push(isGoal ? "goal" : "miss");
    updateHUD();

    state.phase = "result";
    state.phaseTime = 0;
  }

  function advanceAfterResult() {
    if (config.mode === "freekick") {
      const done = state.history.p1.length;
      if (done >= MAX_REG_KICKS) {
        const s = state.scores.p1;
        const msg =
          s === 5
            ? "PERFECT 5/5! Dead-ball legend!"
            : s >= 4
            ? `Clinical! ${s}/5 free kicks scored!`
            : s >= 2
            ? `Solid! ${s}/5 free kicks scored.`
            : `${s}/5 scored — try curling around the wall!`;
        return endMatch(s >= 3 ? "p1" : "p2", msg);
      }
      state.round += 1;
      beginTurn();
      return;
    }

    const p1Done = state.history.p1.length;
    const p2Done = state.history.p2.length;

    // 1. Check Regulation (Best of 5) early clinch & finish
    if (!state.suddenDeath) {
      const p1Rem = MAX_REG_KICKS - p1Done;
      const p2Rem = MAX_REG_KICKS - p2Done;

      if (state.scores.p1 > state.scores.p2 + p2Rem) {
        return endMatch("p1", p2Rem > 0 ? `Clinched with ${p2Rem} kick${p2Rem > 1 ? "s" : ""} to spare!` : "Won best of 5!");
      }
      if (state.scores.p2 > state.scores.p1 + p1Rem) {
        return endMatch("p2", p1Rem > 0 ? `Clinched with ${p1Rem} kick${p1Rem > 1 ? "s" : ""} to spare!` : "Won best of 5!");
      }

      // If both finished 5 kicks and tied -> SUDDEN DEATH!
      if (p1Done === MAX_REG_KICKS && p2Done === MAX_REG_KICKS && state.scores.p1 === state.scores.p2) {
        state.suddenDeath = true;
        state.round = MAX_REG_KICKS + 1;
        state.kickIndexInRound = 0;
        state.phase = "sd_intro";
        state.phaseTime = 0;
        callout.classList.add("hidden");
        sdBanner.classList.remove("hidden");
        crowdTarget = 0.85;
        sound.playWhistle(true);
        updateHUD();
        return;
      }
    } else {
      // 2. Sudden Death check: only evaluate winner after BOTH teams have taken the current round's kick
      if (state.kickIndexInRound === 1) {
        if (state.scores.p1 > state.scores.p2) {
          return endMatch("p1", `Won in Sudden Death (Round ${state.round})!`);
        }
        if (state.scores.p2 > state.scores.p1) {
          return endMatch("p2", `Won in Sudden Death (Round ${state.round})!`);
        }
      }
    }

    // Move to next kick
    if (state.kickIndexInRound === 0) {
      state.kickIndexInRound = 1;
    } else {
      state.kickIndexInRound = 0;
      state.round += 1;
    }
    beginTurn();
  }

  function endMatch(winner, reason) {
    state.screen = "ended";
    state.phase = "gameover";
    state.winner = winner;
    state.winReason = reason;

    const labels = getLabels();
    const winnerName = winner === "p1" ? labels.p1 : labels.p2;

    callout.classList.add("hidden");
    sdBanner.classList.add("hidden");
    bottomPrompt.classList.add("hidden");
    fkControls.classList.add("hidden");
    endOverlay.classList.remove("hidden");

    if (config.mode === "freekick") {
      endEyebrow.textContent = "FREE KICK CHALLENGE";
      endTitle.textContent = state.scores.p1 >= 3 ? "GREAT BENDING!" : "CHALLENGE OVER";
      endTitle.style.color = state.scores.p1 >= 3 ? "#32e875" : "#ffd166";
      finalP1Name.textContent = "GOALS";
      finalP2Name.textContent = "SAVED / BLOCKED";
      finalP1.textContent = state.scores.p1;
      finalP2.textContent = MAX_REG_KICKS - state.scores.p1;
    } else {
      endEyebrow.textContent = state.suddenDeath ? "SUDDEN DEATH FINAL" : "FULL TIME";
      if (config.mode === "cpu") {
        endTitle.textContent = winner === "p1" ? "YOU WIN!" : "DEFEAT!";
        endTitle.style.color = winner === "p1" ? "#32e875" : "#ff4d6d";
      } else {
        endTitle.textContent = `${winnerName} WINS!`;
        endTitle.style.color = winner === "p1" ? "#32e875" : "#ff4d6d";
      }
      finalP1Name.textContent = labels.p1;
      finalP2Name.textContent = labels.p2;
      finalP1.textContent = state.scores.p1;
      finalP2.textContent = state.scores.p2;
    }
    endSummary.textContent = reason;
    histP1Label.textContent = labels.p1;
    histP2Label.textContent = labels.p2;

    renderDots(histP1Dots, "p1", true);
    renderDots(histP2Dots, "p2", true);

    sound.playWhistle(true);
    if (winner === "p1" || config.mode === "pvp") {
      sound.playVictory();
      spawnConfetti(140);
    } else {
      sound.playCrowdGroan();
    }
  }

  function showCallout(main, sub, kind) {
    callout.className = `callout ${kind}`;
    calloutMain.textContent = main;
    calloutSub.textContent = sub;
  }

  function renderDots(el, team, isFinal = false) {
    el.innerHTML = "";
    const hist = state.history[team];
    const totalSlots = Math.max(
      MAX_REG_KICKS,
      state.history.p1.length,
      state.history.p2.length,
      !isFinal && state.suddenDeath ? state.round : 0
    );

    for (let i = 0; i < totalSlots; i++) {
      const dot = document.createElement("span");
      dot.className = "dot";
      if (i >= MAX_REG_KICKS) dot.classList.add("sd-dot");
      if (i < hist.length) {
        dot.classList.add(hist[i]);
      } else if (
        !isFinal &&
        state.currentShooter === team &&
        i === hist.length &&
        state.phase !== "result" &&
        state.phase !== "gameover"
      ) {
        dot.classList.add("current");
      }
      el.appendChild(dot);
    }
  }

  function updateHUD() {
    const labels = getLabels();
    p1ScoreEl.textContent = state.scores.p1;
    p2ScoreEl.textContent = state.scores.p2;

    renderDots(p1DotsEl, "p1");
    renderDots(p2DotsEl, "p2");

    p1Panel.classList.toggle("active-turn", state.currentShooter === "p1");
    p2Panel.classList.toggle("active-turn", state.currentShooter === "p2");

    if (config.mode === "freekick") {
      phasePill.textContent = `FREE KICK ${Math.min(state.round, MAX_REG_KICKS)} / ${MAX_REG_KICKS}`;
      phasePill.classList.remove("sudden-death");
      turnIndicator.textContent = `${freeKick.distance}m • BEAT THE WALL`;
      return;
    }

    if (state.suddenDeath) {
      phasePill.textContent = `SUDDEN DEATH • R${state.round}`;
      phasePill.classList.add("sudden-death");
    } else {
      phasePill.textContent = `ROUND ${Math.min(state.round, MAX_REG_KICKS)} / ${MAX_REG_KICKS}`;
      phasePill.classList.remove("sudden-death");
    }

    const shooterLabel = state.currentShooter === "p1" ? labels.p1 : labels.p2;
    turnIndicator.textContent =
      config.mode === "cpu"
        ? state.currentShooter === "p1"
          ? "YOUR KICK"
          : "YOUR SAVE"
        : `${shooterLabel} KICKING`;
  }

  // --- Particles & Confetti ---
  function spawnKickParticles(x, y) {
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI * (0.1 + Math.random() * 0.8);
      const spd = 60 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        r: 2.5 + Math.random() * 3,
        color: i % 3 === 0 ? "#ffffff" : "#4ade80",
      });
    }
  }

  function spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 220;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        r: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  function spawnConfetti(count) {
    const colors = ["#32e875", "#ffd166", "#00d2ff", "#ff4d6d", "#ffffff", "#a855f7"];
    for (let i = 0; i < count; i++) {
      confetti.push({
        x: Math.random() * W,
        y: -20 - Math.random() * H * 0.4,
        vx: (Math.random() - 0.5) * 90,
        vy: 110 + Math.random() * 180,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        w: 7 + Math.random() * 7,
        h: 4 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  // --- Update Loop ---
  let lastTime = performance.now();

  function update(dt) {
    if (hitStop > 0) {
      hitStop -= dt;
      return;
    }

    state.timer += dt;
    state.phaseTime += dt;
    keeper.idlePhase += dt * 4.2;
    crowdExcite = lerp(crowdExcite, crowdTarget, dt * 2.5);
    crowdTarget = lerp(crowdTarget, 0.25, dt * 0.22);

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
    }

    // Net ripple decay
    if (net.strength > 0.005) {
      net.phase += dt * 22;
      net.strength *= Math.pow(0.06, dt);
    } else {
      net.strength = 0;
    }

    // Keyboard aiming when shooting
    if (state.screen === "playing" && (state.phase === "aim" || state.phase === "charging") && isHumanShooting()) {
      const moveSpd = 1.55 * dt;
      if (keys["ArrowLeft"] || keys["KeyA"]) aim.nx -= moveSpd;
      if (keys["ArrowRight"] || keys["KeyD"]) aim.nx += moveSpd;
      if (keys["ArrowUp"] || keys["KeyW"]) aim.ny += moveSpd;
      if (keys["ArrowDown"] || keys["KeyS"]) aim.ny -= moveSpd;
      aim.nx = clamp(aim.nx, -1.16, 1.16);
      aim.ny = clamp(aim.ny, 0.02, 1.18);

      if (config.mode === "freekick") {
        let changed = false;
        if (keys["KeyQ"]) {
          freeKick.curve = clamp(freeKick.curve - 1.35 * dt, -1, 1);
          changed = true;
        }
        if (keys["KeyE"]) {
          freeKick.curve = clamp(freeKick.curve + 1.35 * dt, -1, 1);
          changed = true;
        }
        if (keys["KeyR"]) {
          freeKick.loft = clamp(freeKick.loft + 1.25 * dt, -0.4, 1);
          changed = true;
        }
        if (keys["KeyF"]) {
          freeKick.loft = clamp(freeKick.loft - 1.25 * dt, -0.4, 1);
          changed = true;
        }
        if (changed) syncFreeKickSliders();
      }
    }

    // Phase logic
    if (state.phase === "charging") {
      aim.power += aim.powerDir * dt * 1.15;
      if (aim.power >= 1) {
        aim.power = 1;
        aim.powerDir = -1;
      } else if (aim.power <= 0.25) {
        aim.power = 0.25;
        aim.powerDir = 1;
      }
      powerFill.style.width = `${Math.round(aim.power * 100)}%`;
    } else if (state.phase === "keeper_wait") {
      if (state.phaseTime >= cpuPlan.delay) {
        if (!keeper.diveCommitted) {
          commitKeeperDive(keeper.targetNx, keeper.targetNy);
        }
        aim.lockedNx = cpuPlan.aimNx;
        aim.lockedNy = cpuPlan.aimNy;
        aim.lockedPower = cpuPlan.power;
        state.phase = "runup";
        state.phaseTime = 0;
        actionHint.textContent = "";
      }
    } else if (state.phase === "runup") {
      const dur = 0.42;
      kicker.progress = clamp(state.phaseTime / dur, 0, 1);
      const startX = layout.spotX - Math.max(46, layout.ballStartR * 2.8);
      const startY = layout.spotY + Math.max(58, layout.ballStartR * 3.1);
      kicker.x = lerp(startX, layout.spotX - 18, easeInOutQuad(kicker.progress));
      kicker.y = lerp(startY, layout.spotY + 12, easeInOutQuad(kicker.progress));
      if (kicker.progress > 0.72) {
        kicker.kickSwing = (kicker.progress - 0.72) / 0.28;
      }
      if (state.phaseTime >= dur) {
        launchBall();
      }
    } else if (state.phase === "flight") {
      ball.flightT += dt / ball.flightDuration;
      const t = clamp(ball.flightT, 0, 1);

      // Move keeper
      keeper.diveProgress = clamp(t * 1.15, 0, 1);
      const kpEase = easeOutCubic(keeper.diveProgress);
      keeper.nx = lerp(keeper.startNx, keeper.targetNx, kpEase);
      keeper.ny = lerp(keeper.startNy, keeper.targetNy, kpEase);

      // Animate wall jump on free kicks
      if (config.mode === "freekick" && freeKick.wallJumping) {
        freeKick.wallJumpT = clamp(t * 1.45, 0, 1);
        const jumpH = Math.sin(freeKick.wallJumpT * Math.PI) * layout.goalH * 0.16;
        freeKick.wallDefenders.forEach((d) => {
          d.jumpOffset = jumpH;
        });
      }

      // Parabolic arc + curve (FC-style loft + bend on free kicks)
      const loftFactor = config.mode === "freekick" ? 110 + freeKick.loft * 195 : 140 - aim.lockedPower * 55;
      const arcLift = (1 - t) * t * loftFactor;
      const curveOffset = Math.sin(t * Math.PI) * ball.curve * layout.goalW * 0.5;
      ball.x = lerp(ball.startX, ball.targetX, t) + curveOffset;
      ball.y = lerp(ball.startY, ball.targetY, t) - arcLift;
      ball.z = t;
      ball.r = lerp(layout.ballStartR, layout.ballGoalR, Math.pow(t, 0.85));
      ball.rot += dt * (11 + aim.lockedPower * 10);

      ball.trail.push({ x: ball.x, y: ball.y, r: ball.r * 0.78 });
      if (ball.trail.length > 12) ball.trail.shift();

      // Check defensive wall collision in Free Kicks
      if (
        config.mode === "freekick" &&
        !freeKick.wallChecked &&
        t >= freeKick.wallZ
      ) {
        freeKick.wallChecked = true;
        const hitDef = freeKick.wallDefenders.find((d) => {
          const left = d.x - d.w * 0.58;
          const right = d.x + d.w * 0.58;
          const top = d.y - d.h - d.jumpOffset;
          const bot = d.y + 4;
          return ball.x + ball.r * 0.55 >= left && ball.x - ball.r * 0.55 <= right && ball.y >= top && ball.y <= bot;
        });
        if (hitDef) {
          ball.outcome = "miss";
          ball.subText = "Blocked by the wall!";
          ball.postBounce = true;
          ball.vx = (Math.random() - 0.5) * 180 + (ball.x - hitDef.x) * 4;
          ball.vy = -120;
          ball.vz = -1;
          shakeTime = 0.22;
          shakeMag = 8;
          hitStop = 0.04;
          crowdTarget = 0.3;
          sound.playSave();
          sound.playCrowdGroan();
          spawnSparks(ball.x, ball.y, "#facc15", 14);
          showCallout("BLOCKED!", "Straight into the wall!", "miss");
          state.scores.p2 += 1;
          state.history.p1.push("miss");
          state.history.p2.push("goal");
          updateHUD();
          state.phase = "result";
          state.phaseTime = 0;
          return;
        }
      }

      if (ball.flightT >= 1) {
        resolveShotAtGoalLine();
      }
    } else if (state.phase === "result") {
      if (ball.postBounce) {
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.vy += 420 * dt;
        ball.r = clamp(ball.r + dt * 5, layout.ballGoalR, layout.ballStartR * 0.85);
        ball.rot += dt * 9;
      } else if (ball.netHit) {
        // Settle gently inside the net
        ball.y = Math.min(layout.goalBottomY - ball.r * 0.6, ball.y + dt * 110);
        ball.r = lerp(ball.r, layout.ballGoalR * 0.84, dt * 4);
      } else {
        // Miss sails past
        ball.z += dt * 1.4;
        ball.y += dt * 20;
        ball.r = Math.max(4, ball.r - dt * 10);
      }

      if (state.phaseTime >= 1.65) {
        advanceAfterResult();
      }
    } else if (state.phase === "sd_intro") {
      if (state.phaseTime >= 2.2) {
        sdBanner.classList.add("hidden");
        beginTurn();
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
    }

    // Update confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx * dt + Math.sin(state.timer * 3 + i) * 18 * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      if (c.y > H + 30) {
        c.y = -20;
        c.x = Math.random() * W;
      }
    }
  }

  // --- Rendering ---
  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const mag = shakeMag * (shakeTime / 0.25);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    drawSkyAndFloodlights();
    drawStadiumAndCrowd();
    drawAdBoards();
    drawPitch();
    drawGoalBackAndNet();
    drawGoalFrame();

    // Draw aiming reticle, FC-style free kick curve path, or keeper dive hint
    if (state.screen === "playing") {
      if ((state.phase === "aim" || state.phase === "charging") && isHumanShooting()) {
        if (config.mode === "freekick") {
          drawFreeKickTrajectory();
        }
        drawAimReticle();
      } else if (state.phase === "keeper_wait" && isHumanKeeping()) {
        drawKeeperHint();
      }
    }

    // Draw keeper behind or in front of ball depending on depth
    drawKeeper();
    drawBallTrail();
    if (config.mode === "freekick" && freeKick.wallDefenders.length > 0 && ball.z < freeKick.wallZ) {
      drawBall();
      drawWall();
    } else {
      if (config.mode === "freekick" && freeKick.wallDefenders.length > 0) {
        drawWall();
      }
      drawBall();
    }
    drawKicker();
    drawParticles();
    drawConfetti();

    ctx.restore();
  }

  function drawSkyAndFloodlights() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, layout.horizonY);
    skyGrad.addColorStop(0, "#050d1c");
    skyGrad.addColorStop(0.55, "#0d213d");
    skyGrad.addColorStop(1, "#163554");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, layout.horizonY + 20);

    // Subtle floodlight beams
    const towers = [W * 0.14, W * 0.86];
    towers.forEach((tx) => {
      const g = ctx.createRadialGradient(tx, 16, 10, tx, layout.horizonY * 0.8, W * 0.45);
      g.addColorStop(0, "rgba(215, 240, 255, 0.28)");
      g.addColorStop(0.35, "rgba(180, 225, 255, 0.08)");
      g.addColorStop(1, "rgba(180, 225, 255, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, layout.horizonY + 120);

      // Tower lamps
      ctx.fillStyle = "#eef9ff";
      ctx.shadowColor = "#bfe8ff";
      ctx.shadowBlur = 24;
      ctx.fillRect(tx - 26, 12, 52, 10);
      ctx.shadowBlur = 0;
    });
  }

  function drawStadiumAndCrowd() {
    const standTop = Math.max(36, layout.horizonY - H * 0.21);
    const standBot = layout.horizonY;

    const standGrad = ctx.createLinearGradient(0, standTop, 0, standBot);
    standGrad.addColorStop(0, "#0b1526");
    standGrad.addColorStop(1, "#16243a");
    ctx.fillStyle = standGrad;
    ctx.fillRect(0, standTop, W, standBot - standTop);

    // Tier steps
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let r = 1; r <= 5; r++) {
      const y = lerp(standTop, standBot, r / 5);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Animated crowd silhouettes
    const jumpAmp = 2 + crowdExcite * 9;
    for (let i = 0; i < crowdFans.length; i++) {
      const f = crowdFans[i];
      const bob = Math.abs(Math.sin(state.timer * f.speed + f.phase)) * jumpAmp;
      ctx.fillStyle = f.color;
      ctx.globalAlpha = 0.26 + crowdExcite * 0.16;
      ctx.beginPath();
      ctx.roundRect(f.x - f.w * 0.5, f.yBase - f.h - bob, f.w, f.h, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(f.x, f.yBase - f.h - bob - 2.5, f.w * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawAdBoards() {
    const h = 22;
    const y = layout.horizonY - 2;
    ctx.fillStyle = "#0a1628";
    ctx.fillRect(0, y, W, h);

    const colors = ["#10b981", "#0ea5e9", "#f43f5e", "#f59e0b"];
    const segW = Math.max(120, W / 8);
    const count = Math.ceil(W / segW);
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.85;
      ctx.fillRect(i * segW + 2, y + 3, segW - 4, h - 6);
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fillRect(i * segW + 10, y + 8, segW * 0.55, 5);
    }
    ctx.globalAlpha = 1;
  }

  function drawPitch() {
    const pitchTop = layout.horizonY + 18;
    const pitchGrad = ctx.createLinearGradient(0, pitchTop, 0, H);
    pitchGrad.addColorStop(0, "#156d3b");
    pitchGrad.addColorStop(0.55, "#198045");
    pitchGrad.addColorStop(1, "#126336");
    ctx.fillStyle = pitchGrad;
    ctx.fillRect(0, pitchTop, W, H - pitchTop);

    // Mowed horizontal stripes with perspective spacing
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      const t0 = Math.pow(i / stripes, 1.35);
      const t1 = Math.pow((i + 1) / stripes, 1.35);
      if (i % 2 === 0) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
        ctx.fillRect(0, lerp(pitchTop, H, t0), W, lerp(pitchTop, H, t1) - lerp(pitchTop, H, t0));
      }
    }

    // Chalk lines (goal line + penalty box + spot)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 3;

    // Goal line
    ctx.beginPath();
    ctx.moveTo(0, layout.goalBottomY);
    ctx.lineTo(W, layout.goalBottomY);
    ctx.stroke();

    // 6-yard box
    const sixWTop = layout.goalW * 0.68;
    const sixWBot = layout.goalW * 0.86;
    const sixBotY = layout.goalBottomY + (layout.spotY - layout.goalBottomY) * 0.38;
    ctx.beginPath();
    ctx.moveTo(layout.goalCX - sixWTop, layout.goalBottomY);
    ctx.lineTo(layout.goalCX - sixWBot, sixBotY);
    ctx.lineTo(layout.goalCX + sixWBot, sixBotY);
    ctx.lineTo(layout.goalCX + sixWTop, layout.goalBottomY);
    ctx.stroke();

    // Penalty box
    const boxWTop = layout.goalW * 1.15;
    const boxWBot = layout.goalW * 1.78;
    const boxBotY = H * 0.94;
    ctx.beginPath();
    ctx.moveTo(layout.goalCX - boxWTop, layout.goalBottomY);
    ctx.lineTo(layout.goalCX - boxWBot, boxBotY);
    ctx.lineTo(layout.goalCX + boxWBot, boxBotY);
    ctx.lineTo(layout.goalCX + boxWTop, layout.goalBottomY);
    ctx.stroke();

    // Penalty arc
    ctx.beginPath();
    ctx.ellipse(layout.spotX, boxBotY, layout.goalW * 0.44, 34, 0, 0, Math.PI, false);
    ctx.stroke();

    // Penalty spot
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.ellipse(layout.spotX, layout.spotY, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGoalBackAndNet() {
    const left = layout.goalCX - layout.goalW * 0.5;
    const right = layout.goalCX + layout.goalW * 0.5;
    const top = layout.goalTopY;
    const bot = layout.goalBottomY;
    const dx = layout.goalDepthX;
    const dy = layout.goalDepthY;

    const backLeft = left + dx;
    const backRight = right - dx;
    const backTop = top + dy;
    const backBot = bot - dy * 0.55;

    // Shaded depth inside goal
    ctx.fillStyle = "rgba(4, 14, 24, 0.42)";
    ctx.beginPath();
    ctx.moveTo(left, bot);
    ctx.lineTo(left, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, bot);
    ctx.closePath();
    ctx.fill();

    // Dynamic rippling net mesh (back wall)
    ctx.strokeStyle = "rgba(235, 244, 255, 0.34)";
    ctx.lineWidth = 1.1;

    const cols = 18;
    const rows = 9;
    const impactX = lerp(backLeft, backRight, (net.rippleX + 1) * 0.5);
    const impactY = lerp(backBot, backTop, net.rippleY);

    const displace = (x, y) => {
      if (net.strength <= 0.005) return { x, y };
      const dist = Math.hypot(x - impactX, y - impactY);
      const radius = layout.goalW * 0.28;
      if (dist > radius) return { x, y };
      const falloff = 1 - dist / radius;
      const wave = Math.sin(net.phase - dist * 0.09) * net.strength * falloff * 18;
      return { x: x + wave * 0.35, y: y - Math.abs(wave) * 0.65 };
    };

    // Vertical back net lines
    for (let i = 0; i <= cols; i++) {
      const f = i / cols;
      const bx = lerp(backLeft, backRight, f);
      ctx.beginPath();
      for (let j = 0; j <= rows; j++) {
        const by = lerp(backTop, backBot, j / rows);
        const pt = displace(bx, by);
        if (j === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // Roof lines connecting front crossbar to back top
      ctx.beginPath();
      ctx.moveTo(lerp(left, right, f), top);
      ctx.lineTo(bx, backTop);
      ctx.stroke();
    }

    // Horizontal back net lines
    for (let j = 0; j <= rows; j++) {
      const f = j / rows;
      const by = lerp(backTop, backBot, f);
      ctx.beginPath();
      for (let i = 0; i <= cols; i++) {
        const bx = lerp(backLeft, backRight, i / cols);
        const pt = displace(bx, by);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }

    // Side net meshes
    ctx.strokeStyle = "rgba(235, 244, 255, 0.25)";
    for (let j = 0; j <= rows; j++) {
      const f = j / rows;
      ctx.beginPath();
      ctx.moveTo(left, lerp(top, bot, f));
      ctx.lineTo(backLeft, lerp(backTop, backBot, f));
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(right, lerp(top, bot, f));
      ctx.lineTo(backRight, lerp(backTop, backBot, f));
      ctx.stroke();
    }
  }

  function drawGoalFrame() {
    const left = layout.goalCX - layout.goalW * 0.5;
    const right = layout.goalCX + layout.goalW * 0.5;
    const top = layout.goalTopY;
    const bot = layout.goalBottomY;
    const postW = Math.max(7, layout.goalW * 0.017);

    // Subtle ground shadow under crossbar
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(left, bot - 2, layout.goalW, 5);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Dark outline
    ctx.strokeStyle = "#1a2533";
    ctx.lineWidth = postW + 2.5;
    ctx.beginPath();
    ctx.moveTo(left, bot);
    ctx.lineTo(left, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, bot);
    ctx.stroke();

    // Bright white metallic frame
    ctx.strokeStyle = "#f4f8ff";
    ctx.lineWidth = postW;
    ctx.beginPath();
    ctx.moveTo(left, bot);
    ctx.lineTo(left, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, bot);
    ctx.stroke();
  }

  function drawAimReticle() {
    const x = layout.goalCX + aim.nx * (layout.goalW * 0.5);
    const y = layout.goalBottomY - aim.ny * layout.goalH;
    const baseR = Math.max(14, layout.goalW * 0.032);
    const r = aim.charging ? baseR + aim.power * 16 : baseR;

    const color =
      aim.charging && aim.power > 0.86
        ? "#ff4d6d"
        : aim.charging && aim.power >= 0.55
        ? "#32e875"
        : "#ffd166";

    ctx.save();
    ctx.translate(x, y);

    // Outer ring
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Power arc when charging
    if (aim.charging) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * aim.power);
      ctx.stroke();
    }

    // Crosshairs
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r - 6, 0);
    ctx.lineTo(-4, 0);
    ctx.moveTo(4, 0);
    ctx.lineTo(r + 6, 0);
    ctx.moveTo(0, -r - 6);
    ctx.lineTo(0, -4);
    ctx.moveTo(0, 4);
    ctx.lineTo(0, r + 6);
    ctx.stroke();

    // Center dot
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawKeeperHint() {
    const x = layout.goalCX + keeper.targetNx * (layout.goalW * 0.5);
    const y = layout.goalBottomY - keeper.targetNy * layout.goalH;

    ctx.save();
    ctx.strokeStyle = "rgba(0, 210, 255, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(18, layout.goalW * 0.042), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(0, 210, 255, 0.16)";
    ctx.fill();
    ctx.restore();
  }

  function drawFreeKickTrajectory() {
    const startX = layout.spotX;
    const startY = layout.spotY;
    const targetX = layout.goalCX + aim.nx * (layout.goalW * 0.5);
    const targetY = layout.goalBottomY - aim.ny * layout.goalH;
    const curveAmt = freeKick.curve * 0.48;
    const loftFactor = 110 + freeKick.loft * 195;

    ctx.save();
    // Ground shadow path preview
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const curveOffset = Math.sin(t * Math.PI) * curveAmt * layout.goalW * 0.5;
      const sx = lerp(startX, targetX, t) + curveOffset;
      const sy = lerp(startY, layout.goalBottomY, t);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Glowing FC-style aerial curve path
    const grad = ctx.createLinearGradient(startX, startY, targetX, targetY);
    grad.addColorStop(0, "rgba(0, 210, 255, 0.85)");
    grad.addColorStop(0.55, "rgba(50, 232, 117, 0.92)");
    grad.addColorStop(1, "rgba(255, 209, 102, 0.95)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -state.timer * 48;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const arcLift = (1 - t) * t * loftFactor;
      const curveOffset = Math.sin(t * Math.PI) * curveAmt * layout.goalW * 0.5;
      const px = lerp(startX, targetX, t) + curveOffset;
      const py = lerp(startY, targetY, t) - arcLift;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawWall() {
    freeKick.wallDefenders.forEach((d) => {
      const jump = d.jumpOffset || 0;
      const idleBob = freeKick.wallJumping ? 0 : Math.sin(state.timer * 4.5 + d.num) * 1.8;
      const baseX = d.x;
      const baseY = d.y - jump + idleBob;
      const w = d.w;
      const h = d.h;

      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(baseX, d.y + 4, w * 0.58, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.fillStyle = "#111827";
      ctx.fillRect(baseX - w * 0.34, baseY - h * 0.32, w * 0.28, h * 0.32);
      ctx.fillRect(baseX + w * 0.06, baseY - h * 0.32, w * 0.28, h * 0.32);

      // Shorts
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.roundRect(baseX - w * 0.42, baseY - h * 0.45, w * 0.84, h * 0.16, 4);
      ctx.fill();

      // Jersey
      ctx.fillStyle = "#e11d48";
      ctx.beginPath();
      ctx.roundRect(baseX - w * 0.48, baseY - h * 0.82, w * 0.96, h * 0.4, 7);
      ctx.fill();

      // Crossed arms guarding chest
      ctx.strokeStyle = "#f1c27d";
      ctx.lineWidth = Math.max(4, w * 0.16);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(baseX - w * 0.34, baseY - h * 0.64);
      ctx.lineTo(baseX + w * 0.34, baseY - h * 0.58);
      ctx.stroke();

      // Head
      ctx.fillStyle = "#f1c27d";
      ctx.beginPath();
      ctx.arc(baseX, baseY - h * 0.92, w * 0.26, 0, Math.PI * 2);
      ctx.fill();

      // Hair
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(baseX, baseY - h * 0.96, w * 0.26, Math.PI, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawKeeper() {
    const kx = layout.goalCX + keeper.nx * (layout.goalW * 0.5);
    const ky = layout.goalBottomY - keeper.ny * layout.goalH;
    const scale = layout.goalH / 160;
    const bounce = keeper.diving ? 0 : Math.sin(keeper.idlePhase) * 4 * scale;

    const diveLean = keeper.diving
      ? clamp((keeper.targetNx - keeper.startNx) * 1.15, -1.1, 1.1) * easeOutCubic(keeper.diveProgress)
      : 0;

    // Ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(kx, layout.goalBottomY + 4, 28 * scale + Math.abs(diveLean) * 18 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(kx, ky + bounce);
    ctx.rotate(diveLean * 0.92);
    ctx.scale(scale, scale);

    // Legs
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, 14);
    ctx.lineTo(-14, 48);
    ctx.moveTo(10, 14);
    ctx.lineTo(14, 48);
    ctx.stroke();

    // Boots
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.ellipse(-15, 50, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(15, 50, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso (Jersey)
    ctx.fillStyle = keeper.shirtColor;
    ctx.beginPath();
    ctx.roundRect(-18, -22, 36, 42, 10);
    ctx.fill();

    // Jersey number stripe
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(-5, -12, 10, 22);

    // Arms outstretched
    ctx.strokeStyle = keeper.shirtColor;
    ctx.lineWidth = 9;
    const armReachY = keeper.diving ? -28 : -4;
    ctx.beginPath();
    ctx.moveTo(-16, -14);
    ctx.lineTo(-42, armReachY);
    ctx.moveTo(16, -14);
    ctx.lineTo(42, armReachY);
    ctx.stroke();

    // Goalkeeper gloves
    ctx.fillStyle = keeper.gloveColor;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-44, armReachY, 8.5, 0, Math.PI * 2);
    ctx.arc(44, armReachY, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = "#f1c27d";
    ctx.beginPath();
    ctx.arc(0, -34, 13, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(0, -37, 13, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawKicker() {
    if (!kicker.active) return;
    const scale = clamp(H / 760, 0.78, 1.15);
    const runBob = state.phase === "runup" ? Math.abs(Math.sin(kicker.progress * Math.PI * 4)) * 8 : 0;

    ctx.save();
    ctx.translate(kicker.x, kicker.y - runBob);
    ctx.scale(scale, scale);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 48 + runBob, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const swing = kicker.kickSwing * 0.9;

    // Back leg (plant foot)
    ctx.strokeStyle = kicker.shortsColor;
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(-14, 42);
    ctx.stroke();

    // Kicking leg
    ctx.beginPath();
    ctx.moveTo(10, 6);
    ctx.lineTo(18 + swing * 22, 42 - swing * 26);
    ctx.stroke();

    // Shorts
    ctx.fillStyle = kicker.shortsColor;
    ctx.beginPath();
    ctx.roundRect(-22, -8, 44, 24, 8);
    ctx.fill();

    // Jersey (seen from behind)
    ctx.fillStyle = kicker.kitColor;
    ctx.beginPath();
    ctx.roundRect(-24, -62, 48, 56, 12);
    ctx.fill();

    // Player number on back
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(state.currentShooter === "p1" ? "10" : "9", 0, -34);

    // Arms for balance
    ctx.strokeStyle = "#f1c27d";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-22, -52);
    ctx.lineTo(-42, -26 - swing * 12);
    ctx.moveTo(22, -52);
    ctx.lineTo(42, -28 + swing * 8);
    ctx.stroke();

    // Head
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(0, -78, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBallTrail() {
    if (ball.trail.length < 2) return;
    for (let i = 0; i < ball.trail.length; i++) {
      const pt = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.28;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * (0.5 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBall() {
    if (!ball.active) return;

    // Ground shadow
    const groundY = lerp(layout.spotY, layout.goalBottomY, clamp(ball.z, 0, 1));
    ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
    ctx.beginPath();
    ctx.ellipse(ball.x, groundY + ball.r * 0.25, ball.r * 0.95, ball.r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ball body
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.rot);

    const grad = ctx.createRadialGradient(-ball.r * 0.3, -ball.r * 0.3, ball.r * 0.1, 0, 0, ball.r);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.75, "#e2e8f0");
    grad.addColorStop(1, "#94a3b8");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
    ctx.fill();

    // Classic pentagon panels
    ctx.fillStyle = "#0f172a";
    drawPentagon(0, 0, ball.r * 0.38);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      drawPentagon(Math.cos(a) * ball.r * 0.78, Math.sin(a) * ball.r * 0.78, ball.r * 0.25);
    }

    ctx.restore();

    // Subtle crisp outline
    ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawPentagon(cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawConfetti() {
    for (let i = 0; i < confetti.length; i++) {
      const c = confetti[i];
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot
  resize();
  resetBallAndPlayers();
  requestAnimationFrame(loop);
})();
