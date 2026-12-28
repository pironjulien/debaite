let isDebating = false;
let currentAbortController = null;

let currentStepIndex = 0;
let memArgA = "";
let memArgB = "";
let globalSubject = "";
let debateSources = [];
let accessState = null;
let debateRunId = 0;
let currentDebateId = "";

const ACCESS_STATUS_URL = "api/session";
const ACCESS_DEVICE_KEY = "debaiteDeviceId";
const ACCESS_DEBATE_KEY = "debaiteTrialDebateId";
const ACCESS_MODE_KEY = "debaiteGenerationMode";

const UI_STRINGS = {
  fr: {
    resume: "REPRISE",
    stop: "STOP",
    clear: "EFFACER",
    print: "IMPRIMER",
    logout: "Se déconnecter",
    contact: "Contact",
    googleButton: "Continuer avec Google",
    verifying: "Vérification...",
    subjectLabel: "Sujet du débat",
    subjectPlaceholder: "Sujet du débat...",
    unavailablePlaceholder: "Connexion Google requise",
    trialUsedPlaceholder: "Essai gratuit terminé",
    helperDefault: "Collisions cognitives entre deux paradigmes divergents.",
    helperUnlimited: "Accès illimité validé.",
    helperTrial: "Un débat d’essai est disponible avec ce compte Google.",
    helperTrialUsed: "L’essai gratuit de ce compte est terminé. Contactez Julien pour un accès prolongé.",
    helperGoogleConfig: "Connexion Google requise avant ouverture publique.",
    helperGoogleRequired: "Connectez-vous avec Google pour lancer l’essai unique.",
    unlimitedAccess: "Accès illimité",
    googleTrial: "Essai Google · 1 débat",
    trialUsed: "Essai déjà utilisé",
    googleConfig: "Google à configurer",
    googleRequired: "Connexion Google requise",
    googleDisabled: "Google n’est pas encore configuré.",
    googleDenied: "Ce compte Google n’est pas autorisé.",
    googleError: "Connexion Google impossible.",
    googleOk: "Connexion Google validée.",
    modeFast: "Rapide",
    modeThink: "Réflexion",
    modeExpert: "Expert",
    modeExpertThink: "Expert+",
    modeUnavailable: "Réservé aux accès accordés",
    printEmpty: "Aucune conversation à imprimer.",
    phaseIntro: "INTRODUCTION",
    phaseArgument: "ARGUMENTATION",
    phaseRebuttal: "RÉFUTATION",
    phaseConclusion: "CONCLUSION",
    phaseSystemError: "ERREUR SYSTÈME",
    emptyReply: "Réponse vide générée par l'IA.",
    cognitiveError: "Erreur Cognitive",
    languageDirective: "Réponds exclusivement en français.",
    sourcesTitle: "SOURCES CITÉES · WIKIPÉDIA"
  },
  en: {
    resume: "RESUME",
    stop: "STOP",
    clear: "CLEAR",
    print: "PRINT",
    logout: "Sign out",
    contact: "Contact",
    googleButton: "Continue with Google",
    verifying: "Checking...",
    subjectLabel: "Debate topic",
    subjectPlaceholder: "Debate topic...",
    unavailablePlaceholder: "Google sign-in required",
    trialUsedPlaceholder: "Free trial finished",
    helperDefault: "Cognitive collision between two divergent paradigms.",
    helperUnlimited: "Unlimited access confirmed.",
    helperTrial: "One trial debate is available with this Google account.",
    helperTrialUsed: "This account's free trial is finished. Contact Julien for extended access.",
    helperGoogleConfig: "Google sign-in must be configured before public launch.",
    helperGoogleRequired: "Sign in with Google to launch the one-time trial.",
    unlimitedAccess: "Unlimited access",
    googleTrial: "Google trial · 1 debate",
    trialUsed: "Trial already used",
    googleConfig: "Google setup required",
    googleRequired: "Google sign-in required",
    googleDisabled: "Google is not configured yet.",
    googleDenied: "This Google account is not authorized.",
    googleError: "Google sign-in failed.",
    googleOk: "Google sign-in confirmed.",
    modeFast: "Fast",
    modeThink: "Reflection",
    modeExpert: "Expert",
    modeExpertThink: "Expert+",
    modeUnavailable: "Granted access only",
    printEmpty: "No conversation to print.",
    phaseIntro: "INTRODUCTION",
    phaseArgument: "ARGUMENT",
    phaseRebuttal: "REBUTTAL",
    phaseConclusion: "CONCLUSION",
    phaseSystemError: "SYSTEM ERROR",
    emptyReply: "The AI returned an empty answer.",
    cognitiveError: "Cognitive error",
    languageDirective: "Answer exclusively in English.",
    sourcesTitle: "SOURCES CITED · WIKIPEDIA"
  }
};

let uiLanguage = resolveUiLanguage();

function resolveUiLanguage() {
  return window.siteLocale?.language || document.documentElement.lang || "en";
}

function t(key) {
  return UI_STRINGS[uiLanguage]?.[key] || UI_STRINGS.fr[key] || key;
}

const MODE_LABEL_KEYS = {
  fast: "modeFast",
  think: "modeThink",
  expert: "modeExpert",
  expert_think: "modeExpertThink"
};

function bindConversationActions() {
  const actions = {
    "btn-resume": resumeDebate,
    "btn-stop": stopDebate,
    "btn-restart": resetApp,
    "btn-print": printConversation
  };

  Object.entries(actions).forEach(([id, handler]) => {
    const button = document.getElementById(id);
    if (button) button.addEventListener("click", handler);
  });
}

function setNodeHidden(id, hidden) {
  const node = document.getElementById(id);
  if (node) node.hidden = hidden;
}

// Visitors who ask their system for less motion get a still arena: no lightning, particles or roaming avatars.
const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;

// ==========================================
// VRAI ÉCLAIR PROCÉDURAL (CANVAS API)
// ==========================================
let megaLightningTrigger = false;

function initLightning() {
  const canvas = document.getElementById("lightning-canvas");
  if(!canvas) return;
  const ctx = canvas.getContext("2d");
  
  function drawFrame() {
    requestAnimationFrame(drawFrame);
    
    // Fade Out effectif pour créer le trail électrique
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    if(document.body.classList.contains("state-debating")) return;

    // Déclencheur stochastique
    let chance = megaLightningTrigger ? 1.0 : 0.08;
    if (Math.random() > chance) return;

    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    
    let x = 0; 
    let y = canvas.height / 2 + (Math.random() - 0.5) * 50;
    ctx.moveTo(x, y);
    
    while (x < canvas.width) {
        x += Math.random() * 30 + 10;
        y += (Math.random() - 0.5) * 80;
        let centerPull = ((canvas.height / 2) - y) * 0.1;
        y += centerPull;
        ctx.lineTo(x, y);
    }
    
    // Glow 
    ctx.lineWidth = Math.random() * 2.5 + (megaLightningTrigger ? 4 : 1);
    ctx.strokeStyle = `rgba(0, 229, 255, ${Math.random() * 0.5 + 0.5})`;
    ctx.shadowBlur = megaLightningTrigger ? 50 : 30;
    ctx.shadowColor = "#00e5ff";
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineWidth = megaLightningTrigger ? 3 : 1;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.shadowBlur = 0;
    ctx.stroke();

    megaLightningTrigger = false; // consume trigger
  }
  drawFrame();
}

function initMouseVfx() {
  const canvas = document.getElementById("mouse-vfx-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  const mouse = { x: -100, y: -100 };
  const particles = [];
  const stardust = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * ratio));
    canvas.height = Math.max(1, Math.floor(height * ratio));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    particles.length = 0;
    const count = Math.min(89, Math.max(24, Math.floor((width * height) / 18000)));
    for (let i = 0; i < count; i += 1) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.38,
        vy: (Math.random() - 0.5) * 0.38,
        size: Math.random() * 1.6,
        alpha: 0.25 + Math.random() * 0.55
      });
    }
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("mousemove", (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    for (let i = 0; i < 3; i += 1) {
      stardust.push({
        x: mouse.x + (Math.random() - 0.5) * 12,
        y: mouse.y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 0.55,
        vy: (Math.random() - 0.5) * 0.55,
        size: 0.8 + Math.random() * 2.2,
        alpha: 1,
        decay: 0.018 + Math.random() * 0.026
      });
    }
    if (stardust.length > 140) stardust.splice(0, stardust.length - 140);
  }, { passive: true });

  function drawFrame() {
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(3, 5, 9, 0.18)";
    ctx.fillRect(0, 0, width, height);

    for (const particle of particles) {
      particle.x += particle.vx;
      particle.y += particle.vy;
      if (particle.x < 0) particle.x = width;
      if (particle.x > width) particle.x = 0;
      if (particle.y < 0) particle.y = height;
      if (particle.y > height) particle.y = 0;
    }

    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 210);
    glow.addColorStop(0, "rgba(83, 255, 244, 0.22)");
    glow.addColorStop(0.42, "rgba(83, 255, 244, 0.09)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 210, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#53fff4";
    for (const particle of particles) {
      ctx.globalAlpha = particle.alpha * 0.45;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = stardust.length - 1; i >= 0; i -= 1) {
      const dust = stardust[i];
      dust.x += dust.vx;
      dust.y += dust.vy;
      dust.alpha -= dust.decay;
      if (dust.alpha <= 0) {
        stardust.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = dust.alpha;
      ctx.fillStyle = i % 3 === 0 ? "#bc13fe" : "#53fff4";
      ctx.beginPath();
      ctx.arc(dust.x, dust.y, dust.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(83, 255, 244, 0.065)";
    ctx.beginPath();
    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        if ((dx * dx) + (dy * dy) < 7921) {
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
        }
      }

      const mouseDx = particles[i].x - mouse.x;
      const mouseDy = particles[i].y - mouse.y;
      if ((mouseDx * mouseDx) + (mouseDy * mouseDy) < 14400) {
        ctx.moveTo(particles[i].x, particles[i].y);
        ctx.lineTo(mouse.x, mouse.y);
      }
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    requestAnimationFrame(drawFrame);
  }

  resize();
  drawFrame();
}

// ==========================================
// INTELLIGENCE DE MOUVEMENT STOCHASTIQUE
// ==========================================
let swarmWanderId = null;

function initAvatarsSwarm() {
    const a1 = document.getElementById('avatar-a');
    const a2 = document.getElementById('avatar-b');
    if (!a1 || !a2) return;
    
    function logicTick() {
        if (document.body.classList.contains("state-debating")) {
            // Nettoyage absolu pour céder la place au CSS statique du chat
            a1.style.transform = ''; a2.style.transform = '';
            a1.style.filter = ''; a2.style.filter = '';
            a1.style.transition = ''; a2.style.transition = '';
            return;
        }

        if (window.matchMedia("(max-width: 720px)").matches) {
            a1.style.transform = '';
            a2.style.transform = '';
            a1.style.filter = '';
            a2.style.filter = '';
            a1.style.transition = '';
            a2.style.transition = '';
            swarmWanderId = setTimeout(logicTick, 1200);
            return;
        }

        const isClash = Math.random() > 0.65; // 35% de chance de choquer violemment
        
        if (isClash) {
            // Physique de Collision Frontale (Aucun chevauchement d'orbites)
            const winner = Math.random() > 0.5 ? 'left' : 'right';
            
            // Les avatars font 330px. Le point de contact parfait = Différence de 330px entre leurs transform X.
            // Le "winner" décale le point d'impact dans le camp de l'autre de 85px.
            let crashA1 = winner === 'left' ? -85 : -245; 
            let crashA2 = winner === 'left' ? 245 : 85;   

            a1.style.zIndex = "55"; a2.style.zIndex = "55"; // Layering pur, sur la même profondeur géométrique
            
            a1.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
            a2.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
            
            // IMPACT FORCE
            a1.style.transform = `translate(${crashA1}px, -50%) scale(1.05) rotate(${winner==='left'? 4 : -2}deg)`;
            a2.style.transform = `translate(${crashA2}px, -50%) scale(1.05) rotate(${winner==='right'? -4 : 2}deg)`;
            a1.style.filter = "drop-shadow(0 0 30px rgba(0,229,255,0.9)) contrast(1.4)";
            a2.style.filter = "drop-shadow(0 0 30px rgba(255,0,85,0.9)) contrast(1.4)";

            setTimeout(() => megaLightningTrigger = true, 150); // Eclair de foudre à l'instant T de l'impact

            setTimeout(() => {
                if (document.body.classList.contains("state-debating")) return;
                // REBOND ELASTIQUE ET SEPARATION KINETIQUE IMMEDIATS
                a1.style.transition = 'all 0.8s cubic-bezier(0.25, 1, 0.5, 1)';
                a2.style.transition = 'all 0.8s cubic-bezier(0.25, 1, 0.5, 1)';
                a1.style.transform = `translate(-360px, -50%) scale(0.95)`;
                a2.style.transform = `translate(120px, -50%) scale(0.95)`;
                a1.style.filter = ""; a2.style.filter = "";
            }, 300); // 300ms après la pénétration du choc, l'énergie les jette en arrière
            
            swarmWanderId = setTimeout(logicTick, 2800 + Math.random() * 1500);
        } else {
            // FLOTTEMENT ORGANIQUE CONTINU (Fluid Pathing)
            // L'astuce : transition plus longue que le timeout = l'IA change d'avis en plein mouvement, sans jamais s'arrêter.
            a1.style.transition = `all 3.5s linear`;
            a2.style.transition = `all 3.5s linear`;
            
            let xA = -350 + (Math.random() * 120);
            let yA = -50 + (Math.random() * 30 - 15);
            let xB = 50 + (Math.random() * 120);
            let yB = -50 + (Math.random() * 30 - 15);

            let sA = 0.95 + Math.random() * 0.1;
            let sB = 0.95 + Math.random() * 0.1;

            a1.style.transform = `translate(${xA}px, ${yA}%) scale(${sA})`;
            a2.style.transform = `translate(${xB}px, ${yB}%) scale(${sB})`;
            a1.style.filter = ""; a2.style.filter = "";

            // Le tick se rappelle AVANT la fin de la transition (3000ms), 
            // ce qui produit un lissage vectoriel "flottant" continu (Lerp).
            swarmWanderId = setTimeout(logicTick, 1500 + Math.random() * 1000);
        }
    }
    logicTick();
}

document.addEventListener('DOMContentLoaded', async () => {
  await window.siteLocale?.ready;
  uiLanguage = resolveUiLanguage();
  applyStaticTranslations();
  bindConversationActions();
  if (!reducedMotion) {
    initLightning();
    initMouseVfx();
    initAvatarsSwarm();
  }
  initAccess();
  updateConversationActions();
  const input = document.getElementById("subject");
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !isDebating) startDebate();
  });
});

function applyStaticTranslations() {
  document.documentElement.lang = uiLanguage;
  document.getElementById("mode-row")?.setAttribute("aria-label", uiLanguage === "fr" ? "Mode de débat" : "Debate mode");
  document.querySelector(".site-logo-link")?.setAttribute("aria-label", uiLanguage === "fr" ? "Retour à julienpiron.fr" : "Back to julienpiron.fr");
  const staticLabels = {
    "btn-resume": "resume",
    "btn-stop": "stop",
    "btn-restart": "clear",
    "btn-print": "print",
    "access-logout-label": "logout",
    "access-contact": "contact",
    "access-login-label": "googleButton",
    "access-label": "verifying"
  };

  Object.entries(staticLabels).forEach(([id, key]) => {
    const node = document.getElementById(id);
    if (node) node.textContent = t(key);
  });

  const input = document.getElementById("subject");
  if (input) {
    input.placeholder = t("subjectPlaceholder");
    input.setAttribute("aria-label", t("subjectLabel"));
  }
  const helper = document.querySelector(".helper-text");
  if (helper) helper.textContent = t("helperDefault");
  updateModeOptions();
}

async function initAccess() {
  setHomeInputEnabled(false);
  const logout = document.getElementById("access-logout");
  if (logout) {
    logout.addEventListener("click", logoutAccess);
  }
  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.disabled) return;
      setSelectedMode(button.dataset.mode || "fast");
      updateModeUI();
    });
  });

  await refreshAccessStatus();
  setHomeInputEnabled(Boolean(accessState?.canGenerate));
  showAuthResultFromUrl();
}

function getSelectedMode() {
  try {
    const stored = localStorage.getItem(ACCESS_MODE_KEY);
    if (MODE_LABEL_KEYS[stored]) return stored;
  } catch {}
  return "fast";
}

function setSelectedMode(mode) {
  const normalized = MODE_LABEL_KEYS[mode] ? mode : "fast";
  try {
    localStorage.setItem(ACCESS_MODE_KEY, normalized);
  } catch {}
}

// Debaite is a free demo: the trial runs in the fast mode, the other modes are for granted accounts only.
function canUseMode(mode) {
  if (accessState?.unlimited) return true;
  return mode === "fast" && !accessState?.trial?.blocked;
}

function updateModeOptions() {
  const locked = isDebating || !accessState?.canGenerate;
  const selected = getSelectedMode();
  document.querySelectorAll("[data-mode]").forEach((button) => {
    const mode = button.dataset.mode || "fast";
    const reserved = Boolean(accessState) && !accessState.unlimited && mode !== "fast";
    button.textContent = t(MODE_LABEL_KEYS[mode] || "modeFast");
    button.disabled = accessState ? locked || !canUseMode(mode) : false;
    if (reserved) button.title = t("modeUnavailable");
    else button.removeAttribute("title");
    button.classList.toggle("is-active", mode === selected);
    button.setAttribute("aria-pressed", String(mode === selected));
  });
}

function updateModeUI() {
  updateModeOptions();
  const row = document.getElementById("mode-row");
  if (!row) return;

  const selected = getSelectedMode();
  if (!canUseMode(selected)) {
    setSelectedMode("fast");
  }

  row.hidden = !accessState?.authenticated;
  row.classList.toggle("is-locked", isDebating || !accessState?.canGenerate);
  updateModeOptions();
}

function getDeviceId() {
  try {
    let id = localStorage.getItem(ACCESS_DEVICE_KEY);
    if (!/^[a-f0-9-]{16,64}$/i.test(id || "")) {
      id = window.crypto?.randomUUID ? window.crypto.randomUUID() : fallbackDeviceId();
      localStorage.setItem(ACCESS_DEVICE_KEY, id);
    }
    return id;
  } catch {
    return fallbackDeviceId();
  }
}

function fallbackDeviceId() {
  if (!window.crypto?.getRandomValues) {
    return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function accessHeaders(extra = {}) {
  const headers = {
    "X-Debaite-Device": getDeviceId(),
    ...extra
  };
  if (accessState?.csrfToken) {
    headers["X-Debaite-CSRF"] = accessState.csrfToken;
  }
  return headers;
}

async function refreshAccessStatus() {
  try {
    const response = await fetch(ACCESS_STATUS_URL, {
      headers: accessHeaders(),
      cache: "no-store"
    });
    const data = await response.json();
    accessState = data.access;
  } catch {
    accessState = {
      canGenerate: false,
      googleEnabled: false,
      contactUrl: "https://x.com/messages/compose?recipient_id=821115421608869888",
      trial: { remaining: 0, limit: 1, blocked: true }
    };
  }
  updateAccessUI();
}

async function logoutAccess() {
  if (!accessState?.csrfToken) return;
  const response = await fetch("api/logout", {
    method: "POST",
    headers: accessHeaders()
  });
  const data = await response.json().catch(() => null);
  if (data?.access) {
    accessState = data.access;
    updateAccessUI();
  }
}

function updateAccessUI() {
  const panel = document.getElementById("access-panel");
  const label = document.getElementById("access-label");
  const login = document.getElementById("access-login");
  const contact = document.getElementById("access-contact");
  const logout = document.getElementById("access-logout");
  const helper = document.querySelector(".helper-text");
  if (!panel || !label) return;

  document.body.classList.toggle("access-blocked", !accessState?.canGenerate);
  document.body.classList.toggle("access-ready", Boolean(accessState?.canGenerate));
  document.body.classList.toggle("access-authenticated", Boolean(accessState?.authenticated));

  if (accessState?.unlimited) {
    panel.dataset.state = "unlimited";
    label.textContent = accessState.email ? `${t("unlimitedAccess")} · ${accessState.email}` : t("unlimitedAccess");
    if (helper) helper.textContent = t("helperUnlimited");
  } else if (accessState?.authenticated) {
    panel.dataset.state = accessState?.canGenerate ? "trial" : "blocked";
    if (accessState?.canGenerate) {
      label.textContent = t("googleTrial");
      if (helper) helper.textContent = t("helperTrial");
    } else {
      label.textContent = t("trialUsed");
      if (helper) helper.textContent = t("helperTrialUsed");
    }
  } else if (accessState?.canGenerate) {
    panel.dataset.state = "trial";
    label.textContent = t("googleTrial");
    if (helper) helper.textContent = t("helperDefault");
  } else if (!accessState?.googleEnabled) {
    panel.dataset.state = "blocked";
    label.textContent = t("googleConfig");
    if (helper) helper.textContent = t("helperGoogleConfig");
  } else {
    panel.dataset.state = "blocked";
    label.textContent = t("googleRequired");
    if (helper) helper.textContent = t("helperGoogleRequired");
  }

  if (login) {
    login.hidden = !accessState?.googleEnabled || accessState?.authenticated || accessState?.unlimited || accessState?.canGenerate;
  }
  if (contact) {
    contact.href = accessState?.contactUrl || "https://x.com/messages/compose?recipient_id=821115421608869888";
    contact.hidden = Boolean(accessState?.canGenerate)
      || (accessState?.googleEnabled && !accessState?.authenticated);
  }
  if (logout) {
    logout.hidden = !accessState?.authenticated;
  }
  setHomeInputEnabled(Boolean(accessState?.canGenerate));
  updateModeUI();
}

function setHomeInputEnabled(enabled) {
  const input = document.getElementById("subject");
  if (!input || isDebating) return;
  input.disabled = !enabled;
  input.placeholder = enabled ? t("subjectPlaceholder") : blockedInputPlaceholder();
  document.body.classList.toggle("prompt-ready", Boolean(enabled));
  input.closest(".home-interaction")?.classList.toggle("is-unlocked", Boolean(enabled));
}

function blockedInputPlaceholder() {
  if (accessState?.authenticated) {
    return t("trialUsedPlaceholder");
  }
  return t("unavailablePlaceholder");
}

function showAuthResultFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const auth = params.get("auth");
  if (!auth) return;

  const messages = {
    "google-disabled": t("googleDisabled"),
    "google-denied": t("googleDenied"),
    "google-error": t("googleError"),
    "google-ok": t("googleOk")
  };
  const helper = document.querySelector(".helper-text");
  if (auth && auth !== "google-ok" && messages[auth] && helper) helper.textContent = messages[auth];
  history.replaceState({}, "", window.location.pathname);
}

function createClientId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return fallbackDeviceId();
}

function ensureTrialDebateId() {
  if (accessState?.unlimited) {
    currentDebateId = createClientId();
    return currentDebateId;
  }

  const activeDebateId = accessState?.trial?.activeDebateId;
  if (/^[a-f0-9-]{16,80}$/i.test(activeDebateId || "")) {
    currentDebateId = activeDebateId;
    try {
      localStorage.setItem(ACCESS_DEBATE_KEY, activeDebateId);
    } catch {
      // Local storage may be blocked; the server-side Google quota remains authoritative.
    }
    return currentDebateId;
  }

  try {
    const stored = localStorage.getItem(ACCESS_DEBATE_KEY);
    if (/^[a-f0-9-]{16,80}$/i.test(stored || "")) {
      currentDebateId = stored;
      return currentDebateId;
    }
    currentDebateId = createClientId();
    localStorage.setItem(ACCESS_DEBATE_KEY, currentDebateId);
    return currentDebateId;
  } catch {
    currentDebateId = createClientId();
    return currentDebateId;
  }
}

function clearTrialDebateId() {
  if (accessState?.unlimited) return;
  currentDebateId = "";
  try {
    localStorage.removeItem(ACCESS_DEBATE_KEY);
  } catch {
    // Local storage may be blocked; the server-side Google quota remains authoritative.
  }
}

function isActiveRun(runId) {
  return isDebating && runId === debateRunId;
}

function removeSpeakingState() {
  document.getElementById("avatar-a")?.classList.remove("speaking");
  document.getElementById("avatar-b")?.classList.remove("speaking");
}

function removePendingBubbles() {
  document.querySelectorAll(".msg-wrapper.is-pending").forEach((node) => node.remove());
}

function cancelActiveDebate({ removePending = true } = {}) {
  debateRunId += 1;
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }
  isDebating = false;
  removeSpeakingState();
  if (removePending) removePendingBubbles();
  unlockUI();
  setNodeHidden("btn-stop", true);
  setNodeHidden("btn-resume", true);
  updateConversationActions();
}

function stopDebate() {
  const shouldOfferResume = isDebating && currentDebateId && currentStepIndex > 0;
  cancelActiveDebate();
  if (shouldOfferResume) setNodeHidden("btn-resume", false);
}

function resetApp() {
  cancelActiveDebate();
  document.body.className = "state-home";
  updateAccessUI();
  document.getElementById("arena").innerHTML = "";
  document.getElementById("subject").value = "";
  setHomeInputEnabled(Boolean(accessState?.canGenerate));

  setNodeHidden("btn-stop", true);
  setNodeHidden("btn-resume", true);
  updateConversationActions();

  setTimeout(() => document.getElementById("subject").focus(), 100);
}

function lockUI() {
  isDebating = true;
  document.getElementById("subject").disabled = true;
  updateModeUI();
  setNodeHidden("btn-stop", false);
  setNodeHidden("btn-resume", true);
  document.getElementById("btn-stop").disabled = false;
  document.getElementById("btn-restart").disabled = false;
}

function unlockUI() {
  isDebating = false;
  document.getElementById("btn-restart").disabled = false;
  updateModeUI();
}

function updateConversationActions() {
  const printButton = document.getElementById("btn-print");
  if (!printButton) return;
  printButton.disabled = !document.querySelector("#arena .msg-wrapper");
}

function printConversation() {
  if (!document.querySelector("#arena .msg-wrapper")) {
    const helper = document.querySelector(".helper-text");
    if (helper) helper.textContent = t("printEmpty");
    return;
  }
  window.print();
}

async function startDebate() {
  if (isDebating) return;
  if (!accessState) {
    await refreshAccessStatus();
  }
  if (!accessState?.canGenerate) {
    updateAccessUI();
    return;
  }
  if (!canUseMode(getSelectedMode())) {
    updateAccessUI();
    return;
  }
  globalSubject = document.getElementById("subject").value.trim();
  if (!globalSubject) return;

  currentDebateId = ensureTrialDebateId();
  document.body.className = "state-debating";
  document.getElementById("arena").innerHTML = "";
  updateConversationActions();

  currentStepIndex = 0;
  memArgA = "";
  memArgB = "";
  debateSources = [];

  executeDebateLoop();
}

async function resumeDebate() {
  if (isDebating || currentStepIndex === 0 || !currentDebateId) return;
  executeDebateLoop();
}

function waitForNextStep(ms, signal) {
  return new Promise((resolve) => {
    const timeoutId = window.setTimeout(resolve, ms);
    if (!signal) return;
    signal.addEventListener("abort", () => {
      window.clearTimeout(timeoutId);
      resolve();
    }, { once: true });
  });
}

async function executeDebateLoop() {
  const runId = debateRunId + 1;
  debateRunId = runId;
  lockUI();
  const abortController = new AbortController();
  currentAbortController = abortController;

  // The server writes each speech from the subject and the step; the page keeps the order, the sides and the labels.
  const bots = {
    A: { side: "left", elementId: "avatar-a" },
    B: { side: "right", elementId: "avatar-b" }
  };
  const steps = [
    { bot: "A", phase: t("phaseIntro") },
    { bot: "B", phase: t("phaseIntro") },
    { bot: "A", phase: t("phaseArgument"), saveTo: "memArgA" },
    { bot: "B", phase: t("phaseArgument"), saveTo: "memArgB" },
    { bot: "A", phase: t("phaseRebuttal"), opponent: () => memArgB },
    { bot: "B", phase: t("phaseRebuttal"), opponent: () => memArgA },
    { bot: "A", phase: t("phaseConclusion") },
    { bot: "B", phase: t("phaseConclusion") }
  ];

  try {
    while (currentStepIndex < steps.length && isActiveRun(runId)) {
      const step = steps[currentStepIndex];
      const bot = bots[step.bot];
      const botAvatarNode = document.getElementById(bot.elementId);

      botAvatarNode.classList.add("speaking");
      const bubble = createBubble(bot.side, step.phase);

      let reply;
      try {
        reply = await generateWithRetry(currentStepIndex, step.opponent?.() || "", abortController.signal, partial => showPartialBubble(bubble, partial));
      } catch (err) {
        bubble.remove();
        throw err;
      }
      if (!isActiveRun(runId)) {
        bubble.remove();
        break;
      }

      if (step.saveTo === "memArgA") memArgA = reply;
      if (step.saveTo === "memArgB") memArgB = reply;

      finalizeBubble(bubble, reply);
      botAvatarNode.classList.remove("speaking");

      currentStepIndex++;

      if (!isActiveRun(runId)) break;
      await waitForNextStep(1500, abortController.signal);
    }

    if (isActiveRun(runId) && currentStepIndex >= steps.length) {
      unlockUI();
      setNodeHidden("btn-stop", true);
      setNodeHidden("btn-resume", true);
      if (!accessState?.canGenerate) clearTrialDebateId();
      showSources(debateSources);
    }
  } catch (err) {
    if (err.name !== 'AbortError' && isActiveRun(runId)) {
      const bubble = createBubble("left", t("phaseSystemError"));
      finalizeBubble(bubble, err.message);
      unlockUI();
      setNodeHidden("btn-stop", true);
      setNodeHidden("btn-resume", true);
    }
  } finally {
    if (currentAbortController === abortController) currentAbortController = null;
    removeSpeakingState();
    updateConversationActions();
  }
}

async function generateWithRetry(step, opponent, signal, onPartial) {
  const response = await fetch("api/generate", {
    method: "POST", headers: accessHeaders({ "Content-Type": "application/json" }), signal: signal,
    body: JSON.stringify({
      subject: globalSubject,
      step,
      lang: uiLanguage,
      opponent,
      debateId: currentDebateId || ensureTrialDebateId(),
      mode: getSelectedMode(),
      stream: true
    })
  });

  // Access errors come back as JSON; an accepted step streams its text, then a final event with the result.
  const streamed = (response.headers.get("Content-Type") || "").includes("text/event-stream");
  const data = streamed ? await readGenerationStream(response, onPartial) : await response.json().catch(() => null);
  const ok = streamed ? data?.status === 200 : response.ok;
  if (data?.access) {
    accessState = data.access;
    updateAccessUI();
  }

  if (!ok) {
    if (data?.code === "trial_exhausted") clearTrialDebateId();
    // An empty answer was refunded by the server: stop the debate with the page's own message.
    throw new Error(data?.code === "empty_reply" ? t("emptyReply") : serverError(data, t("cognitiveError")));
  }

  if (!data || !data.text) throw new Error(t("emptyReply"));
  if (Array.isArray(data.sources) && data.sources.length) debateSources = data.sources;
  return data.text;
}

// Lists, below the debate (and in the printout), the Wikipedia articles the speakers actually named.
function showSources(sources) {
  const spoken = document.getElementById("arena").innerText.toLowerCase();
  const links = sources.filter(source => /^https:\/\/[a-z]{2}\.wikipedia\.org\//.test(source.url)
    && spoken.includes(String(source.title).toLowerCase()));
  if (!links.length) return;
  const block = document.createElement("div");
  block.className = "debate-sources";
  const title = document.createElement("div");
  title.className = "msg-phase-badge";
  title.textContent = t("sourcesTitle");
  const list = document.createElement("ul");
  for (const source of links) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = source.title;
    item.appendChild(link);
    list.appendChild(item);
  }
  block.append(title, list);
  document.getElementById("arena").appendChild(block);
}

// Reads the server-sent events of one step: hands the growing text to onPartial, returns the final event.
async function readGenerationStream(response, onPartial) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let result = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let end;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const line = buffer.slice(0, end).split("\n").find(l => l.startsWith("data:"));
      buffer = buffer.slice(end + 2);
      if (!line) continue;
      const event = JSON.parse(line.slice(5));
      if (event.done) {
        result = event;
      } else if (event.restart) {
        // Another model writes the speech again: its first words replace what is shown.
        text = "";
      } else if (event.delta) {
        text += event.delta;
        onPartial?.(text);
      }
    }
  }
  return result;
}

// Shows the text received so far, at most once per frame.
function showPartialBubble(wrapperNode, text) {
  wrapperNode.partialText = text;
  if (wrapperNode.partialFrame) return;
  wrapperNode.partialFrame = requestAnimationFrame(() => {
    wrapperNode.partialFrame = 0;
    if (wrapperNode.isConnected) renderBubbleText(wrapperNode, wrapperNode.partialText);
  });
}

function createBubble(side, phase) {
  const arena = document.getElementById("arena");
  const wrapper = document.createElement("div");
  wrapper.className = `msg-wrapper ${side} is-pending`;
  wrapper.innerHTML = `
    <div class="msg-phase-badge">${phase}</div>
    <div class="msg-bubble">
      <div class="render-content">
        <div class="typing"><div class="typing-line"></div></div>
      </div>
    </div>
  `;
  arena.appendChild(wrapper);
  updateConversationActions();
  wrapper.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'end' });
  return wrapper;
}

function finalizeBubble(wrapperNode, text) {
  if (wrapperNode.partialFrame) cancelAnimationFrame(wrapperNode.partialFrame);
  wrapperNode.partialFrame = 0;
  renderBubbleText(wrapperNode, text);
}

function renderBubbleText(wrapperNode, text) {
  const renderBox = wrapperNode.querySelector(".render-content");
  wrapperNode.classList.remove("is-pending");
  let formatted = escapeHTML(text)
     .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
     .replace(/\*(.*?)\*/g, '<em>$1</em>')
     .replace(/\n\n/g, '</p><p>')
     .replace(/\n/g, '<br/>');
  renderBox.innerHTML = `<p>${formatted}</p>`;
  updateConversationActions();
  wrapperNode.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'end' });
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


const SERVER_ERRORS_EN = {
  "Session invalide. Rechargez Debaite.": "Invalid session. Reload Debaite.",
  "Débat invalide. Rechargez Debaite.": "Invalid debate. Reload Debaite.",
  "Connexion Google requise pour tester Debaite.": "Google sign-in is required to try Debaite.",
  "Mode réservé aux accès accordés.": "This mode is reserved for granted access.",
  "Essai public terminé. Contactez Julien pour débloquer l’accès.": "Public trial finished. Contact Julien to unlock access.",
  "Trop d’essais publics depuis cette connexion aujourd’hui.": "Too many public trials from this connection today.",
  "Configuration IA absente.": "AI configuration is unavailable.",
  "Erreur réseau IA.": "AI network error.",
  "Méthode non autorisée.": "Method not allowed.",
  "Requête vide ou trop volumineuse.": "Request is empty or too large.",
  "JSON invalide.": "Invalid JSON.",
  "Requête de débat invalide.": "Invalid debate request.",
  "Le service IA est momentanément indisponible. Réessayez dans un instant.": "The AI service is temporarily unavailable. Try again in a moment.",
};
function serverError(data, fallback) {
  const message = data?.error || fallback;
  return uiLanguage === "en" ? SERVER_ERRORS_EN[message] || message : message;
}
