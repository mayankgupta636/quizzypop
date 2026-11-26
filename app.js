import { UI, getElements } from "./ui.js";
import { Storage } from "./storage.js";
import { formatClock, downloadBlob, nowIso } from "./utils.js";
import { TAB_GUARD_PRESETS, UI_CONSTANTS } from "./config.js";
import {
  createSession,
  getQuestionAt,
  recordAnswer,
  reshuffleQuestionOptions,
  buildResultsSummary,
  lockSession
} from "./quizEngine.js";

const state = {
  baseQuizzes: [],
  customQuizzes: [],
  quizzes: [],
  student: null,
  session: null,
  currentIndex: 0,
  timerId: null,
  guardLocked: false,
  shareTarget: null
};

let elements = {};

const mergeCatalog = () => {
  state.quizzes = [...state.baseQuizzes, ...state.customQuizzes];
};

const initShareTarget = () => {
  const params = new URLSearchParams(window.location.search);
  const quizId = params.get("quiz");
  const shareCode = params.get("code");
  if (quizId && shareCode) {
    state.shareTarget = { quizId, shareCode };
  }
};

const findSharedQuiz = () => {
  if (!state.shareTarget) return null;
  return state.customQuizzes.find(
    (quiz) => quiz.id === state.shareTarget.quizId && quiz.shareCode === state.shareTarget.shareCode
  );
};

const clearShareTarget = () => {
  state.shareTarget = null;
  const url = new URL(window.location.href);
  url.searchParams.delete("quiz");
  url.searchParams.delete("code");
  window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  UI.hideShareBanner();
  refreshCatalogView();
};

const refreshCatalogView = () => {
  mergeCatalog();
  const sharedQuiz = findSharedQuiz();
  UI.renderQuizzes(state.quizzes, {
    loggedIn: Boolean(state.student),
    highlightId: sharedQuiz?.id ?? null
  });
  if (sharedQuiz) {
    UI.showShareBanner(sharedQuiz.title);
  } else {
    UI.hideShareBanner();
  }
};

const getCustomQuizzesFromStorage = () => Storage.readCustomQuizzes();

const updateLoginMeta = () => {
  if (!state.student) {
    UI.setLoginMeta("Login to get started.");
    return;
  }
  UI.setLoginMeta(`Student: ${state.student.name} (${state.student.roll})`);
};

const run = async () => {
  initShareTarget();
  UI.init();
  elements = getElements();
  bindStaticEvents();
  hydrateTheme();
  updateLoginMeta();
  await loadCatalog();
  renderStudentAttempts();
  await resumeIfNeeded();
};

document.addEventListener("DOMContentLoaded", run);

function renderStudentAttempts() {
  const attempts = Storage.readAttempts();
  const filtered = state.student
    ? attempts.filter((attempt) => attempt.student.roll === state.student.roll)
    : [];
  UI.renderAttempts(filtered, { loggedIn: Boolean(state.student) });
}

function bindStaticEvents() {
  elements.loginForm?.addEventListener("submit", handleLogin);
  elements.themeToggle?.addEventListener("change", onThemeToggle);
  document.getElementById("quiz-grid")?.addEventListener("click", onQuizCardClick);
  document.getElementById("progress-dots")?.addEventListener("click", onProgressJump);
  elements.questionContainer?.addEventListener("click", onOptionClick);
  elements.prevBtn?.addEventListener("click", () => navigateQuestion(-1, true));
  elements.nextBtn?.addEventListener("click", () => navigateQuestion(1, false));
  elements.submitBtn?.addEventListener("click", () => finalizeQuiz("manual"));
  document.getElementById("export-attempts")?.addEventListener("click", exportAttempts);
  document.getElementById("clear-attempts")?.addEventListener("click", clearAttempts);
  document.getElementById("resume-banner")?.addEventListener("click", onResumeBannerClick);
  elements.resultsDashboard?.addEventListener("click", backToDashboard);
  elements.resultsRetry?.addEventListener("click", retryQuiz);
  elements.shareButton?.addEventListener("click", handleSharedStart);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("beforeunload", () => {
    if (state.session && state.session.status === "in-progress") {
      persistSession();
    }
  });
}

async function loadCatalog() {
  try {
    const response = await fetch("data/quizzes.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Failed to load quizzes");
    state.baseQuizzes = await response.json();
  } catch (error) {
    console.error(error);
    const catalogError = document.getElementById("catalog-error");
    if (catalogError) {
      catalogError.textContent = "Unable to load quizzes. Please refresh.";
    }
  } finally {
    state.customQuizzes = getCustomQuizzesFromStorage();
    refreshCatalogView();
  }
}

function handleLogin(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const name = formData.get("name")?.toString().trim();
  const roll = formData.get("roll")?.toString().trim();
  if (!name || !roll) {
    return;
  }
  state.student = { name, roll };
  event.currentTarget.querySelector("button[type=submit]").textContent = "Logged in";
  updateLoginMeta();
  refreshCatalogView();
  renderStudentAttempts();
}

function onThemeToggle(event) {
  const theme = event.target.checked ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", theme);
  Storage.saveTheme(theme);
}

function hydrateTheme() {
  const savedTheme = Storage.readTheme();
  document.documentElement.setAttribute("data-theme", savedTheme);
  if (elements.themeToggle) {
    elements.themeToggle.checked = savedTheme === "dark";
  }
}

function onQuizCardClick(event) {
  const button = event.target.closest("button[data-quiz-id]");
  if (!button || button.disabled) return;
  if (!state.student) {
    UI.showWarningBanner("Login to start a quiz.");
    return;
  }
  const quiz = state.quizzes.find((item) => item.id === button.dataset.quizId);
  if (!quiz) return;
  startQuiz(quiz);
}

function startQuiz(quiz) {
  state.session = createSession(quiz, state.student);
  state.session.cursor = 0;
  state.currentIndex = 0;
  state.guardLocked = false;
  persistSession();
  enterQuizSurface();
}

function enterQuizSurface() {
  if (!state.session) return;
  UI.switchScreen("quiz");
  state.currentIndex = state.session.cursor ?? state.currentIndex ?? 0;
  elements.quizTitle.textContent = `${state.session.quizTitle} · ${state.student.name}`;
  UI.renderProgressDots(state.session, state.currentIndex);
  drawQuestion();
  UI.setGuardBadge({
    count: state.session.tabChanges,
    limit: TAB_GUARD_PRESETS.limit,
    action: TAB_GUARD_PRESETS.action,
    locked: state.guardLocked
  });
  startTimer();
}

function drawQuestion() {
  const question = getQuestionAt(state.session, state.currentIndex);
  UI.renderQuestion(
    question,
    state.guardLocked || state.session.status !== "in-progress",
    UI_CONSTANTS.showExplanationsOnSubmit && state.session.status !== "in-progress"
  );
  UI.setOptionLockState(state.guardLocked || state.session.status !== "in-progress");
  UI.renderProgressDots(state.session, state.currentIndex);
  UI.updateTimer(formatClock(state.session.remainingSeconds));
  const answered = Object.keys(state.session.answers).length;
  UI.updateStatusPill(`${answered}/${state.session.totalQuestions} answered`);
  const hasPrev = state.currentIndex > 0;
  const hasNext = state.currentIndex < state.session.totalQuestions - 1;
  const canSubmit = state.session.status === "in-progress" && answered === state.session.totalQuestions;
  UI.toggleNavButtons({ hasPrev, hasNext, canSubmit });
}

function navigateQuestion(delta, isBack) {
  if (!state.session) return;
  const target = state.currentIndex + delta;
  if (target < 0 || target >= state.session.totalQuestions) return;
  if (isBack && UI_CONSTANTS.reshuffleOnReturn) {
    const questionId = state.session.questionOrder[target];
    reshuffleQuestionOptions(state.session, questionId, "back-nav");
  }
  state.currentIndex = target;
  drawQuestion();
  persistSession();
}

function onOptionClick(event) {
  if (!state.session || state.guardLocked || state.session.status !== "in-progress") return;
  const option = event.target.closest(".option");
  if (!option) return;
  const questionCard = option.closest(".question-card");
  if (!questionCard) return;
  const questionId = questionCard.dataset.questionId;
  recordAnswer(state.session, questionId, option.dataset.optionId);
  drawQuestion();
  persistSession();
}

function startTimer() {
  clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    if (!state.session || state.session.status !== "in-progress") {
      clearInterval(state.timerId);
      return;
    }
    state.session.remainingSeconds -= 1;
    if (state.session.remainingSeconds <= 0) {
      finalizeQuiz("timer");
      return;
    }
    UI.updateTimer(formatClock(state.session.remainingSeconds));
    persistSession();
  }, 1000);
}

function finalizeQuiz(reason) {
  if (!state.session || state.session.status !== "in-progress") return;
  const answered = Object.keys(state.session.answers).length;
  if (reason === "manual" && answered < state.session.totalQuestions) {
    UI.showWarningBanner("Answer all questions before submitting.");
    return;
  }
  const action =
    reason === "guard"
      ? TAB_GUARD_PRESETS.action
      : reason === "timer"
      ? "auto-submit"
      : "submit";
  lockSession(state.session, action);
  state.guardLocked = action === "lock";
  persistSession();
  completeAttempt();
}

function completeAttempt() {
  clearInterval(state.timerId);
  Storage.clearActiveAttempt();
  const summary = buildResultsSummary(state.session);
  Storage.appendAttempt(summary);
  UI.renderResults({ ...summary, durationLabel: formatClock(summary.durationSeconds) });
  UI.switchScreen("results");
  renderStudentAttempts();
}

function exportAttempts() {
  const payload = Storage.exportAttempts();
  const filename = `quizzypop-attempts-${Date.now()}.json`;
  downloadBlob(filename, payload);
}

function clearAttempts() {
  Storage.clearAttempts();
  renderStudentAttempts();
}

async function resumeIfNeeded() {
  const saved = Storage.getActiveAttempt();
  if (!saved || saved.status !== "in-progress") return;
  state.session = saved;
  state.student = saved.student;
  state.currentIndex = saved.cursor ?? 0;
  state.guardLocked = saved.guardAction === "lock";
  updateLoginMeta();
  refreshCatalogView();
  renderStudentAttempts();
  UI.showResumeBanner(saved.quizTitle);
}

function onResumeBannerClick(event) {
  if (event.target.matches("[data-resume]") && state.session) {
    const nameInput = elements.loginForm?.querySelector("[name=name]");
    const rollInput = elements.loginForm?.querySelector("[name=roll]");
    if (nameInput) nameInput.value = state.student.name;
    if (rollInput) rollInput.value = state.student.roll;
    updateLoginMeta();
    startTimer();
    UI.hideResumeBanner();
    enterQuizSurface();
  }
  if (event.target.matches("[data-discard]") && state.session) {
    Storage.clearActiveAttempt();
    state.session = null;
    UI.hideResumeBanner();
  }
}

function persistSession() {
  if (state.session) {
    state.session.cursor = state.currentIndex;
    Storage.saveActiveAttempt(state.session);
  }
}

function onVisibilityChange() {
  if (!state.session || state.session.status !== "in-progress") return;
  if (document.visibilityState === "hidden") {
    state.session.tabChanges += 1;
    state.session.warnings.push({ at: nowIso(), type: "tab-blur" });
    UI.setGuardBadge({
      count: state.session.tabChanges,
      limit: TAB_GUARD_PRESETS.limit,
      action: TAB_GUARD_PRESETS.action,
      locked: state.guardLocked
    });
    UI.showWarningBanner(`Tab change detected (${state.session.tabChanges}/${TAB_GUARD_PRESETS.limit})`);
    if (state.session.tabChanges >= TAB_GUARD_PRESETS.limit) {
      finalizeQuiz("guard");
    }
  }
}

function retryQuiz() {
  if (!state.session) {
    UI.switchScreen("landing");
    return;
  }
  const quiz = state.quizzes.find((item) => item.id === state.session.quizId);
  if (!quiz) {
    UI.switchScreen("landing");
    return;
  }
  startQuiz(quiz);
}

function backToDashboard() {
  UI.switchScreen("landing");
  renderStudentAttempts();
}

function onProgressJump(event) {
  const button = event.target.closest("button[data-jump]");
  if (!button) return;
  const nextIndex = Number.parseInt(button.dataset.jump, 10);
  if (Number.isNaN(nextIndex)) return;
  if (UI_CONSTANTS.reshuffleOnReturn && nextIndex < state.currentIndex) {
    const questionId = state.session.questionOrder[nextIndex];
    reshuffleQuestionOptions(state.session, questionId, "progress-jump");
  }
  state.currentIndex = nextIndex;
  drawQuestion();
}

function handleSharedStart() {
  const sharedQuiz = findSharedQuiz();
  if (!sharedQuiz) {
    UI.hideShareBanner();
    return;
  }
  if (!state.student) {
    UI.showWarningBanner("Login first to start the shared quiz.");
    return;
  }
  startQuiz(sharedQuiz);
  clearShareTarget();
}
