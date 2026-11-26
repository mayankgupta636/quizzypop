import { Storage } from "./storage.js";
import { uid, nowIso } from "./utils.js";
import { TEACHER_ACCOUNTS } from "./config.js";

const state = {
  admin: null,
  draftQuestions: [],
  customQuizzes: [],
  attempts: []
};

const elements = {
  warningBanner: null
};

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  bindEvents();
  hydrateTheme();
  renderDraftList();
  refreshCustomQuizzes();
  renderAttempts();
});

function cacheElements() {
  elements.loginForm = document.getElementById("teacher-login-form");
  elements.loginCard = document.getElementById("teacher-login-card");
  elements.shell = document.getElementById("teacher-shell");
  elements.status = document.getElementById("teacher-status");
  elements.meta = document.getElementById("teacher-meta");
  elements.logoutBtn = document.getElementById("teacher-logout");
  elements.builderForm = document.getElementById("quiz-builder-form");
  elements.addQuestionBtn = document.getElementById("builder-add-question");
  elements.resetDraftBtn = document.getElementById("builder-reset");
  elements.questionsList = document.getElementById("builder-questions-list");
  elements.draftCount = document.getElementById("draft-count");
  elements.customList = document.getElementById("teacher-custom-list");
  elements.refreshQuizzes = document.getElementById("refresh-quizzes");
  elements.refreshAttempts = document.getElementById("refresh-attempts");
  elements.attemptsBody = document.getElementById("teacher-attempts-body");
  elements.themeToggle = document.getElementById("theme-toggle-input");
  elements.warningBanner = document.getElementById("warning-banner");
}

function bindEvents() {
  elements.loginForm?.addEventListener("submit", handleLogin);
  elements.logoutBtn?.addEventListener("click", handleLogout);
  elements.addQuestionBtn?.addEventListener("click", handleAddQuestion);
  elements.resetDraftBtn?.addEventListener("click", resetDraft);
  elements.builderForm?.addEventListener("submit", publishQuiz);
  elements.questionsList?.addEventListener("click", handleDraftListClick);
  elements.customList?.addEventListener("click", handleCustomListClick);
  elements.refreshQuizzes?.addEventListener("click", refreshCustomQuizzes);
  elements.refreshAttempts?.addEventListener("click", renderAttempts);
  elements.themeToggle?.addEventListener("change", onThemeToggle);
}

function handleLogin(event) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const username = data.get("username")?.toString().trim();
  const password = data.get("password")?.toString().trim();
  if (!username || !password) {
    showToast("Enter username and password.");
    return;
  }
  const account = TEACHER_ACCOUNTS.find(
    (entry) => entry.username === username && entry.password === password
  );
  if (!account) {
    showToast("Invalid credentials. Use admin1/admin2.");
    return;
  }
  state.admin = account;
  elements.loginCard.hidden = true;
  elements.shell.hidden = false;
  updateTeacherMeta();
  refreshCustomQuizzes();
  renderAttempts();
  showToast(`Welcome ${account.name}`);
}

function handleLogout() {
  state.admin = null;
  elements.shell.hidden = true;
  elements.loginCard.hidden = false;
  elements.loginForm?.reset();
  state.draftQuestions = [];
  renderDraftList();
  updateTeacherMeta();
}

function updateTeacherMeta() {
  if (!state.admin) {
    elements.status.textContent = "Teacher login required";
    elements.meta.textContent = "";
    return;
  }
  elements.status.textContent = `Logged in as ${state.admin.name}`;
  elements.meta.textContent = `${state.admin.username}`;
}

function handleAddQuestion() {
  if (!state.admin) {
    showToast("Login as admin first.");
    return;
  }
  const promptInput = elements.builderForm.querySelector("#builder-question");
  const explanationInput = elements.builderForm.querySelector("#builder-explanation");
  const prompt = promptInput?.value.trim();
  if (!prompt) {
    showToast("Enter a question prompt first.");
    return;
  }
  const options = Array.from(elements.builderForm.querySelectorAll("[data-builder-option]"));
  const optionValues = options.map((input) => ({ key: input.dataset.builderOption, label: input.value.trim() }));
  if (optionValues.some((option) => !option.label)) {
    showToast("Fill every option.");
    return;
  }
  const correctValue = elements.builderForm.querySelector("input[name=builder-correct]:checked")?.value;
  if (!correctValue) {
    showToast("Mark the correct option.");
    return;
  }
  const question = {
    id: uid("custom-question"),
    prompt,
    explanation: explanationInput?.value.trim() || "",
    options: optionValues.map((option) => ({
      id: uid("custom-option"),
      label: option.label,
      isCorrect: option.key === correctValue
    }))
  };
  state.draftQuestions.push(question);
  renderDraftList();
  promptInput.value = "";
  if (explanationInput) explanationInput.value = "";
  options.forEach((input) => (input.value = ""));
  elements.builderForm.querySelectorAll("input[name=builder-correct]").forEach((radio) => {
    radio.checked = false;
  });
  showToast("Question added to draft.");
}

function handleDraftListClick(event) {
  const removeBtn = event.target.closest("[data-remove-draft]");
  if (!removeBtn) return;
  state.draftQuestions = state.draftQuestions.filter((question) => question.id !== removeBtn.dataset.removeDraft);
  renderDraftList();
}

function resetDraft() {
  state.draftQuestions = [];
  renderDraftList();
  elements.builderForm?.reset();
}

function renderDraftList() {
  if (!elements.questionsList) return;
  elements.draftCount.textContent = `${state.draftQuestions.length} ready`;
  if (!state.draftQuestions.length) {
    elements.questionsList.innerHTML = '<p class="text-muted">Draft questions will appear here.</p>';
    return;
  }
  elements.questionsList.innerHTML = state.draftQuestions
    .map(
      (question, idx) => `
        <div class="builder-question">
          <div>
            <strong>Q${idx + 1}.</strong> ${question.prompt}
          </div>
          <button class="ghost-btn" type="button" data-remove-draft="${question.id}">Remove</button>
        </div>`
    )
    .join("\n");
}

function publishQuiz(event) {
  event.preventDefault();
  if (!state.admin) {
    showToast("Login before publishing.");
    return;
  }
  if (!state.draftQuestions.length) {
    showToast("Add at least one question.");
    return;
  }
  const data = new FormData(elements.builderForm);
  const title = data.get("builder-title")?.toString().trim();
  const subject = data.get("builder-subject")?.toString().trim();
  const description = data.get("builder-description")?.toString().trim();
  const durationMinutes = Number.parseInt(data.get("builder-duration"), 10);
  if (!title || !subject || !description || Number.isNaN(durationMinutes) || durationMinutes <= 0) {
    showToast("Fill quiz basics before publishing.");
    return;
  }
  const quiz = {
    id: uid("custom-quiz"),
    subject,
    title,
    description,
    durationSeconds: durationMinutes * 60,
    questions: state.draftQuestions.map((question) => ({
      ...question,
      options: question.options.map((option) => ({ ...option }))
    })),
    isCustom: true,
    createdAt: nowIso(),
    owner: { username: state.admin.username, name: state.admin.name }
  };
  Storage.addCustomQuiz(quiz);
  state.draftQuestions = [];
  renderDraftList();
  elements.builderForm?.reset();
  refreshCustomQuizzes();
  showToast("Quiz published. Share link copied.");
  copyShareLink(quiz.id);
}

function refreshCustomQuizzes() {
  state.customQuizzes = Storage.readCustomQuizzes();
  renderCustomQuizzes();
}

function renderCustomQuizzes() {
  if (!elements.customList) return;
  if (!state.customQuizzes.length) {
    elements.customList.innerHTML = '<article class="card"><p>No custom quizzes yet.</p></article>';
    return;
  }
  elements.customList.innerHTML = state.customQuizzes
    .map((quiz) => {
      const shareUrl = buildShareUrl(quiz);
      const durationLabel = `${Math.round(quiz.durationSeconds / 60)} min`;
      return `
        <article class="card custom-card">
          <p class="badge accent">${quiz.subject}</p>
          <h3>${quiz.title}</h3>
          <p>${quiz.description}</p>
          <p class="text-muted">${quiz.questions.length} questions • ${durationLabel}</p>
          <p class="text-muted" style="word-break:break-all;">${shareUrl}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="primary-btn" type="button" data-copy-link="${quiz.id}">Copy link</button>
            <button class="ghost-btn" type="button" data-remove-quiz="${quiz.id}">Remove</button>
          </div>
        </article>`;
    })
    .join("\n");
}

function handleCustomListClick(event) {
  const copyBtn = event.target.closest("[data-copy-link]");
  if (copyBtn) {
    copyShareLink(copyBtn.dataset.copyLink);
    return;
  }
  const removeBtn = event.target.closest("[data-remove-quiz]");
  if (removeBtn) {
    removeCustomQuiz(removeBtn.dataset.removeQuiz);
  }
}

function copyShareLink(quizId) {
  const quiz = state.customQuizzes.find((item) => item.id === quizId);
  if (!quiz) {
    showToast("Quiz not found.");
    return;
  }
  const shareUrl = buildShareUrl(quiz);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(shareUrl).then(() => showToast("Share link copied."));
    return;
  }
  const temp = document.createElement("textarea");
  temp.value = shareUrl;
  document.body.appendChild(temp);
  temp.select();
  document.execCommand("copy");
  document.body.removeChild(temp);
  showToast("Share link copied.");
}

function removeCustomQuiz(quizId) {
  if (!quizId) return;
  Storage.removeCustomQuiz(quizId);
  refreshCustomQuizzes();
  showToast("Quiz removed.");
}

function renderAttempts() {
  state.attempts = Storage.readAttempts();
  if (!elements.attemptsBody) return;
  if (!state.attempts.length) {
    elements.attemptsBody.innerHTML = '<tr><td colspan="7">No attempts yet.</td></tr>';
    return;
  }
  elements.attemptsBody.innerHTML = state.attempts
    .map(
      (attempt) => `
        <tr>
          <td>${attempt.student.name}</td>
          <td>${attempt.student.roll}</td>
          <td>${attempt.quizTitle}</td>
          <td>${attempt.status}</td>
          <td>${attempt.score}/${attempt.totalQuestions} (${attempt.percentage}%)</td>
          <td>${attempt.tabChanges}</td>
          <td>${new Date(attempt.completedAt).toLocaleString()}</td>
        </tr>`
    )
    .join("\n");
}

function buildShareUrl(quiz) {
  const studentUrl = new URL("index.html", window.location.href);
  studentUrl.searchParams.set("quiz", quiz.id);
  studentUrl.searchParams.set("code", quiz.shareCode);
  return studentUrl.toString();
}

function showToast(message) {
  if (!elements.warningBanner) return;
  elements.warningBanner.textContent = message;
  elements.warningBanner.classList.add("visible");
  setTimeout(() => elements.warningBanner?.classList.remove("visible"), 2400);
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
