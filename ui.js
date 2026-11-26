const elements = {
  screens: {},
  quizGrid: null,
  attemptsBody: null,
  loginForm: null,
  themeToggle: null,
  resumeBanner: null,
  loginMeta: null,
  shareBanner: null,
  shareButton: null,
  quizTitle: null,
  timerBadge: null,
  guardBadge: null,
  progressDots: null,
  questionContainer: null,
  statusPill: null,
  warningBanner: null,
  prevBtn: null,
  nextBtn: null,
  submitBtn: null,
  resultSummary: null,
  resultsRetry: null,
  resultsDashboard: null
};

export const UI = {
  init() {
    elements.screens = {
      landing: document.getElementById("landing-screen"),
      quiz: document.getElementById("quiz-screen"),
      results: document.getElementById("results-screen")
    };
    elements.quizGrid = document.getElementById("quiz-grid");
    elements.attemptsBody = document.getElementById("attempts-body");
    elements.loginForm = document.getElementById("login-form");
    elements.themeToggle = document.getElementById("theme-toggle-input");
    elements.resumeBanner = document.getElementById("resume-banner");
    elements.loginMeta = document.getElementById("login-meta");
    elements.shareBanner = document.getElementById("share-alert");
    elements.shareButton = document.querySelector("[data-share-start]");
    elements.quizTitle = document.getElementById("quiz-title");
    elements.timerBadge = document.getElementById("timer-badge");
    elements.guardBadge = document.getElementById("guard-badge");
    elements.progressDots = document.getElementById("progress-dots");
    elements.questionContainer = document.getElementById("question-container");
    elements.statusPill = document.getElementById("status-pill");
    elements.warningBanner = document.getElementById("warning-banner");
    elements.prevBtn = document.getElementById("prev-question");
    elements.nextBtn = document.getElementById("next-question");
    elements.submitBtn = document.getElementById("submit-quiz");
    elements.resultSummary = document.getElementById("results-summary");
    elements.resultsRetry = document.getElementById("results-retry");
    elements.resultsDashboard = document.getElementById("results-dashboard");
  },
  switchScreen(target) {
    Object.entries(elements.screens).forEach(([key, node]) => {
      node.classList.toggle("active", key === target);
    });
  },
  setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (elements.themeToggle) {
      elements.themeToggle.checked = theme === "dark";
    }
  },
  setLoginMeta(text) {
    if (elements.loginMeta) {
      elements.loginMeta.textContent = text;
    }
  },
  renderQuizzes(quizzes, { loggedIn = false, highlightId = null } = {}) {
    if (!elements.quizGrid) return;
    if (!quizzes.length) {
      elements.quizGrid.innerHTML = `<article class="card"><p>No quizzes available yet.</p></article>`;
      return;
    }
    elements.quizGrid.innerHTML = quizzes
      .map((quiz) => {
        const highlightClass = highlightId === quiz.id ? " highlight" : "";
        return `
          <article class="card${quiz.isCustom ? " custom-card" : ""}${highlightClass}">
            <p class="badge ${quiz.isCustom ? "accent" : ""}">${quiz.subject}${quiz.isCustom ? " • Teacher" : ""}</p>
            <h3>${quiz.title}</h3>
            <p>${quiz.description}</p>
            <div style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <span class="badge">${quiz.questions.length} Q • ${Math.round(quiz.durationSeconds / 60)} min</span>
              <button class="primary-btn" data-quiz-id="${quiz.id}" ${loggedIn ? "" : "disabled"}>
                Start
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  },
  renderAttempts(attempts, { loggedIn = false } = {}) {
    if (!elements.attemptsBody) return;
    if (!loggedIn) {
      elements.attemptsBody.innerHTML = `
        <tr>
          <td colspan="7">Login to view your attempt history.</td>
        </tr>`;
      return;
    }
    if (!attempts.length) {
      elements.attemptsBody.innerHTML = `
        <tr>
          <td colspan="7">No attempts yet. They will appear here.</td>
        </tr>`;
      return;
    }
    elements.attemptsBody.innerHTML = attempts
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
      .join("");
  },
  showResumeBanner(quizTitle) {
    if (!elements.resumeBanner) return;
    elements.resumeBanner.hidden = false;
    const placeholder = elements.resumeBanner.querySelector("[data-quiz-title]");
    if (placeholder) {
      placeholder.textContent = quizTitle;
    }
  },
  hideResumeBanner() {
    if (!elements.resumeBanner) return;
    elements.resumeBanner.hidden = true;
  },
  showShareBanner(quizTitle) {
    if (!elements.shareBanner) return;
    elements.shareBanner.hidden = false;
    const titleNode = elements.shareBanner.querySelector("strong");
    if (titleNode && quizTitle) {
      titleNode.textContent = quizTitle;
    }
  },
  hideShareBanner() {
    if (!elements.shareBanner) return;
    elements.shareBanner.hidden = true;
  },
  renderProgressDots(session, currentIndex) {
    if (!elements.progressDots) return;
    const answeredSet = new Set(Object.keys(session.answers));
    elements.progressDots.innerHTML = session.questionOrder
      .map((questionId, idx) => {
        const classes = ["progress-dot"];
        if (idx === currentIndex) classes.push("active");
        if (answeredSet.has(questionId)) classes.push("answered");
        return `<button type="button" class="progress-dot ${classes.join(" ")}" data-jump="${idx}">${idx + 1}</button>`;
      })
      .join("");
  },
  renderQuestion(question, locked, showExplanation) {
    if (!elements.questionContainer || !question) return;
    const explanationBlock = showExplanation && question.explanation
      ? `<p class="question-explanation">${question.explanation}</p>`
      : "";
    elements.questionContainer.innerHTML = `
      <article class="question-card" data-question-id="${question.questionId}">
        <div class="badge">Question ${question.index + 1} / ${question.total}</div>
        <h4>${question.prompt}</h4>
        <div class="options">
          ${question.orderedOptions
            .map(
              (option) => `
              <div class="option ${option.id === question.answeredOptionId ? "selected" : ""} ${locked ? "locked" : ""}" data-option-id="${option.id}">
                <span>${option.label}</span>
              </div>`
            )
            .join("")}
        </div>
        ${explanationBlock}
      </article>`;
  },
  updateTimer(label) {
    if (elements.timerBadge) {
      elements.timerBadge.textContent = label;
    }
  },
  setGuardBadge({ count, limit, action, locked }) {
    if (!elements.guardBadge) return;
    elements.guardBadge.textContent = `Tab warnings ${count}/${limit} • ${action === "auto-submit" ? "Auto submit" : "Lock"}`;
    elements.guardBadge.classList.toggle("warn", count > 0);
    elements.guardBadge.classList.toggle("success", locked);
  },
  updateStatusPill(text) {
    if (elements.statusPill) {
      elements.statusPill.textContent = text;
    }
  },
  showWarningBanner(message) {
    if (!elements.warningBanner) return;
    elements.warningBanner.textContent = message;
    elements.warningBanner.classList.add("visible");
    setTimeout(() => {
      elements.warningBanner?.classList.remove("visible");
    }, 2600);
  },
  renderResults(summary) {
    if (!elements.resultSummary) return;
    elements.resultSummary.innerHTML = `
      <header>
        <p class="badge">${summary.student.name} (${summary.student.roll})</p>
        <h2>${summary.quizTitle}</h2>
        <p>Completed ${new Date(summary.completedAt).toLocaleString()}</p>
      </header>
      <div class="result-grid">
        <div class="result-pill">
          <p class="text-muted">Score</p>
          <h3>${summary.score}/${summary.totalQuestions}</h3>
        </div>
        <div class="result-pill">
          <p class="text-muted">Accuracy</p>
          <h3>${summary.percentage}%</h3>
        </div>
        <div class="result-pill">
          <p class="text-muted">Tab changes</p>
          <h3>${summary.tabChanges}</h3>
        </div>
        <div class="result-pill">
          <p class="text-muted">Duration</p>
          <h3>${summary.durationLabel ?? `${Math.max(summary.durationSeconds, 0)}s`}</h3>
        </div>
      </div>`;
  },
  toggleNavButtons({ hasPrev, hasNext, canSubmit }) {
    if (elements.prevBtn) elements.prevBtn.disabled = !hasPrev;
    if (elements.nextBtn) elements.nextBtn.disabled = !hasNext;
    if (elements.submitBtn) elements.submitBtn.disabled = !canSubmit;
  },
  setOptionLockState(locked) {
    elements.questionContainer?.querySelectorAll(".option").forEach((option) => {
      option.classList.toggle("locked", locked);
    });
  }
};

export const getElements = () => elements;
