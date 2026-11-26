import { shuffle, deepClone, nowIso } from "./utils.js";

const mapQuestions = (quiz) => {
  const questionMap = {};
  quiz.questions.forEach((question) => {
    const clone = deepClone(question);
    clone.optionsOrder = shuffle(clone.options.map((option) => option.id));
    clone.optionIndex = Object.fromEntries(clone.options.map((option) => [option.id, option]));
    questionMap[clone.id] = clone;
  });
  return questionMap;
};

export const createSession = (quiz, student) => {
  const questionOrder = shuffle(quiz.questions.map((question) => question.id));
  return {
    id: crypto.randomUUID?.() ?? `attempt-${Date.now()}`,
    quizId: quiz.id,
    quizTitle: quiz.title,
    subject: quiz.subject,
    description: quiz.description,
    owner: quiz.owner ?? null,
    shareCode: quiz.shareCode ?? null,
    student,
    startedAt: nowIso(),
    completedAt: null,
    quizDuration: quiz.durationSeconds,
    remainingSeconds: quiz.durationSeconds,
    answers: {},
    questionOrder,
    questionMap: mapQuestions(quiz),
    tabChanges: 0,
    warnings: [],
    status: "in-progress",
    guardAction: null,
    totalQuestions: questionOrder.length,
    cursor: 0
  };
};

export const getQuestionAt = (session, index) => {
  const questionId = session.questionOrder[index];
  const question = session.questionMap[questionId];
  if (!question) {
    return null;
  }
  const orderedOptions = question.optionsOrder.map((optionId) => question.optionIndex[optionId]);
  return {
    ...question,
    orderedOptions,
    questionId,
    answeredOptionId: session.answers[questionId] ?? null,
    index,
    total: session.totalQuestions
  };
};

export const recordAnswer = (session, questionId, optionId) => {
  session.answers[questionId] = optionId;
};

export const reshuffleQuestionOptions = (session, questionId, meta = "manual") => {
  const question = session.questionMap[questionId];
  if (!question) {
    return null;
  }
  const latestOrder = shuffle(question.optionsOrder);
  question.optionsOrder = latestOrder;
  question.lastReshuffle = { cause: meta, at: nowIso() };
  return question;
};

export const calculateScore = (session) => {
  const questionIds = session.questionOrder;
  let correct = 0;
  questionIds.forEach((questionId) => {
    const question = session.questionMap[questionId];
    const chosen = session.answers[questionId];
    if (!chosen) {
      return;
    }
    if (question.optionIndex[chosen]?.isCorrect) {
      correct += 1;
    }
  });
  return correct;
};

export const buildResultsSummary = (session) => {
  const score = calculateScore(session);
  const percentage = Number(((score / session.totalQuestions) * 100).toFixed(2));
  return {
    attemptId: session.id,
    quizId: session.quizId,
    quizTitle: session.quizTitle,
    quizOwnerId: session.owner?.username ?? null,
    quizOwnerName: session.owner?.name ?? null,
    student: session.student,
    startedAt: session.startedAt,
    completedAt: session.completedAt ?? nowIso(),
    status: session.status,
    totalQuestions: session.totalQuestions,
    answered: Object.keys(session.answers).length,
    score,
    percentage,
    tabChanges: session.tabChanges,
    warnings: session.warnings,
    guardAction: session.guardAction,
    durationSeconds: session.quizDuration - session.remainingSeconds,
    answers: session.answers
  };
};

export const lockSession = (session, action) => {
  session.status = action === "lock" ? "locked" : "submitted";
  session.guardAction = action;
  session.completedAt = nowIso();
};
