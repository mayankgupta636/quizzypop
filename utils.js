export const shuffle = (items) => {
  const cloned = [...items];
  for (let i = cloned.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
  }
  return cloned;
};

export const uid = (prefix = "id") => `${prefix}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;

export const formatClock = (seconds) => {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${mins}:${secs}`;
};

export const deepClone = (value) => JSON.parse(JSON.stringify(value));

export const downloadBlob = (filename, data) => {
  const blob = new Blob([data], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  requestAnimationFrame(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  });
};

export const nowIso = () => new Date().toISOString();

export const secondsFromNow = (startIso) => Math.floor((Date.now() - Date.parse(startIso)) / 1000);
