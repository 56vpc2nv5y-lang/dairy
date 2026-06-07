const FIREBASE_VERSION = "12.7.0";
const LOCAL_KEY = "dairy.entries.v1";
const CACHE_KEY = "dairy.entries.cache.v1";
const DELETE_KEY = "dairy.entries.pending-deletes.v1";
const DRAFT_KEY = "dairy.draft.v1";

const state = {
  entries: [],
  selectedId: null,
  cloud: null,
  authUnsubscribe: null,
  initializing: false
};

const elements = Object.fromEntries(
  [...document.querySelectorAll("[id]")].map((element) => [element.id, element])
);
const draftFields = [
  "eventsInput",
  "detailsInput",
  "feelingsInput",
  "reflectionInput",
  "closingInput",
  "styleInput",
  "lengthInput",
  "titleInput",
  "contentInput",
  "moodInput"
];
let draftTimer;

function formatDate(date = new Date()) {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
  }).format(date);
}

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function setView(name) {
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.querySelectorAll(".nav-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === name);
  });
  document.getElementById(`${name}View`).classList.add("active");
  if (name === "archive") renderEntries();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function readStoredArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeStoredArray(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`Unable to write ${key}`, error);
    return false;
  }
}

function saveDraft() {
  try {
    const draft = Object.fromEntries(draftFields.map((id) => [id, elements[id].value]));
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (error) {
    console.warn("Unable to save draft", error);
  }
}

function scheduleDraftSave() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraft, 250);
}

function restoreDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    if (!draft || typeof draft !== "object" || Array.isArray(draft)) return;
    draftFields.forEach((id) => {
      if (typeof draft[id] === "string") elements[id].value = draft[id];
    });
  } catch (error) {
    console.warn("Unable to restore draft", error);
  }
}

function readLocalEntries() {
  return readStoredArray(LOCAL_KEY);
}

function writeLocalEntries(entries) {
  return writeStoredArray(LOCAL_KEY, entries);
}

function readCachedEntries() {
  return readStoredArray(CACHE_KEY);
}

function writeCachedEntries() {
  return writeStoredArray(CACHE_KEY, state.entries);
}

function readPendingDeletes() {
  return readStoredArray(DELETE_KEY);
}

function queueDelete(id) {
  return writeStoredArray(DELETE_KEY, [...new Set([...readPendingDeletes(), id])]);
}

function readOfflineEntries() {
  const deleted = new Set(readPendingDeletes());
  const entries = new Map();
  [...readCachedEntries(), ...readLocalEntries()].forEach((entry) => {
    if (!deleted.has(entry.id)) entries.set(entry.id, entry);
  });
  return [...entries.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

async function initializeStorage() {
  if (state.initializing) return;
  state.initializing = true;

  try {
    const configResponse = await fetch("/api/config");
    if (!configResponse.ok) throw new Error("无法读取云端配置");
    const config = await configResponse.json();

    if (!config.deepseekConfigured) {
      elements.generateButton.disabled = true;
      setMessage(elements.generateMessage, "服务器尚未配置 DEEPSEEK_API_KEY。", true);
    } else if (elements.generateMessage.textContent === "服务器尚未配置 DEEPSEEK_API_KEY。") {
      elements.generateButton.disabled = false;
      setMessage(elements.generateMessage, "");
    }

    if (!config.firebaseConfigured) {
      elements.syncBadge.textContent = "仅保存在本机";
      state.entries = readOfflineEntries();
      renderEntries();
      return;
    }

    const [
      { getApp, getApps, initializeApp },
      { getAuth, onAuthStateChanged, signInAnonymously },
      firestore
    ] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore.js`)
    ]);

    const app = getApps().length ? getApp() : initializeApp(config.firebase);
    const auth = getAuth(app);
    const db = firestore.getFirestore(app);

    state.cloud = { auth, db, firestore };
    elements.syncBadge.textContent = "正在登录云端...";

    state.authUnsubscribe?.();
    state.authUnsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (!user) {
          await signInAnonymously(auth);
          return;
        }
        elements.syncBadge.textContent = "Firebase 匿名备份";
        await loadCloudEntries();
      } catch (error) {
        console.error(error);
        elements.syncBadge.textContent = "云端不可用，本机保存";
        state.cloud = null;
        state.entries = readOfflineEntries();
        renderEntries();
      }
    });
  } catch (error) {
    console.error(error);
    elements.syncBadge.textContent = "云端不可用，本机保存";
    state.cloud = null;
    state.entries = readOfflineEntries();
    renderEntries();
  } finally {
    state.initializing = false;
  }
}

async function loadCloudEntries() {
  const { auth, db, firestore } = state.cloud;
  const collectionRef = firestore.collection(db, "users", auth.currentUser.uid, "entries");
  const pendingDeletes = readPendingDeletes();
  const deleted = new Set(pendingDeletes);
  const localEntries = readLocalEntries().filter((entry) => !deleted.has(entry.id));

  if (pendingDeletes.length) {
    await Promise.all(
      pendingDeletes.map((id) =>
        firestore.deleteDoc(firestore.doc(db, "users", auth.currentUser.uid, "entries", id))
      )
    );
    localStorage.removeItem(DELETE_KEY);
  }

  if (localEntries.length) {
    await Promise.all(
      localEntries.map((entry) =>
        firestore.setDoc(
          firestore.doc(db, "users", auth.currentUser.uid, "entries", entry.id),
          entry
        )
      )
    );
    localStorage.removeItem(LOCAL_KEY);
  }

  const snapshot = await firestore.getDocs(
    firestore.query(collectionRef, firestore.orderBy("createdAt", "desc"))
  );
  state.entries = snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
  writeCachedEntries();
  renderEntries();
}

async function saveEntry(entry) {
  if (!state.cloud?.auth.currentUser) {
    state.entries.unshift(entry);
    const stored = writeLocalEntries([
      entry,
      ...readLocalEntries().filter((candidate) => candidate.id !== entry.id)
    ]);
    writeCachedEntries();
    return stored ? "local" : "memory";
  }

  const { auth, db, firestore } = state.cloud;
  try {
    const ref = firestore.doc(db, "users", auth.currentUser.uid, "entries", entry.id);
    await firestore.setDoc(ref, entry);
    state.entries = [entry, ...state.entries.filter((candidate) => candidate.id !== entry.id)];
    writeCachedEntries();
    return "cloud";
  } catch (error) {
    console.error(error);
    state.entries = [entry, ...state.entries.filter((candidate) => candidate.id !== entry.id)];
    const stored = writeLocalEntries([
      entry,
      ...readLocalEntries().filter((candidate) => candidate.id !== entry.id)
    ]);
    writeCachedEntries();
    return stored ? "local" : "memory";
  }
}

async function deleteEntry(id) {
  if (!state.cloud?.auth.currentUser) {
    const queued = queueDelete(id);
    state.entries = state.entries.filter((entry) => entry.id !== id);
    writeLocalEntries(readLocalEntries().filter((entry) => entry.id !== id));
    writeCachedEntries();
    renderEntries();
    return queued ? "local" : "memory";
  }

  const { auth, db, firestore } = state.cloud;
  try {
    await firestore.deleteDoc(firestore.doc(db, "users", auth.currentUser.uid, "entries", id));
    state.entries = state.entries.filter((entry) => entry.id !== id);
    writeCachedEntries();
    renderEntries();
    return "cloud";
  } catch (error) {
    console.error(error);
    const queued = queueDelete(id);
    state.entries = state.entries.filter((entry) => entry.id !== id);
    writeLocalEntries(readLocalEntries().filter((entry) => entry.id !== id));
    writeCachedEntries();
    renderEntries();
    return queued ? "local" : "memory";
  }
}

function getGuidePayload() {
  return {
    date: formatDate(),
    events: elements.eventsInput.value,
    details: elements.detailsInput.value,
    feelings: elements.feelingsInput.value,
    reflection: elements.reflectionInput.value,
    closing: elements.closingInput.value,
    style: elements.styleInput.value,
    length: elements.lengthInput.value
  };
}

async function generateDiary() {
  if (
    elements.contentInput.value.trim() &&
    !confirm("新生成的内容会替换编辑器中现有的文字，确定继续吗？")
  ) {
    return;
  }

  elements.generateButton.disabled = true;
  setMessage(elements.generateMessage, "DeepSeek 正在整理你的碎片...");

  try {
    const response = await fetch("/api/deepseek", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(getGuidePayload())
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "生成失败");

    elements.contentInput.value = data.entry;
    updateWordCount();
    saveDraft();
    setMessage(elements.generateMessage, "已经整理好了。请继续修改，让它真正属于你。");
  } catch (error) {
    setMessage(elements.generateMessage, error.message, true);
  } finally {
    elements.generateButton.disabled = false;
  }
}

async function handleSave() {
  const content = elements.contentInput.value.trim();
  if (!content) {
    setMessage(elements.saveMessage, "先写下一点内容，再保存这一天。", true);
    return;
  }
  if (content.length > 100000) {
    setMessage(elements.saveMessage, "日记内容过长，请控制在 10 万字以内。", true);
    return;
  }
  if (elements.titleInput.value.trim().length > 120) {
    setMessage(elements.saveMessage, "标题请控制在 120 个字以内。", true);
    return;
  }

  elements.saveButton.disabled = true;
  setMessage(elements.saveMessage, "正在保存...");
  const now = new Date();
  const entry = {
    id: crypto.randomUUID(),
    title: elements.titleInput.value.trim() || "无题",
    content,
    mood: elements.moodInput.value,
    createdAt: now.toISOString(),
    dateLabel: formatDate(now)
  };

  try {
    const destination = await saveEntry(entry);
    if (destination !== "memory") {
      elements.titleInput.value = "";
      elements.contentInput.value = "";
    }
    updateWordCount();
    saveDraft();
    const messages = {
      cloud: "这一天已经保存并备份到 Firebase。",
      local: "这一天已保存在本机，联网后会自动同步。",
      memory: "浏览器存储空间不足，内容仅保留在当前页面，请及时复制备份。"
    };
    setMessage(elements.saveMessage, messages[destination], destination === "memory");
  } catch (error) {
    console.error(error);
    setMessage(elements.saveMessage, "保存失败，请检查存储空间或网络后重试。", true);
  } finally {
    elements.saveButton.disabled = false;
  }
}

function clearGuide() {
  [
    elements.eventsInput,
    elements.detailsInput,
    elements.feelingsInput,
    elements.reflectionInput,
    elements.closingInput
  ].forEach((input) => {
    input.value = "";
  });
  saveDraft();
  setMessage(elements.generateMessage, "");
}

function updateWordCount() {
  const count = elements.contentInput.value.replace(/\s/g, "").length;
  elements.wordCount.textContent = `${count} 字`;
}

function renderEntries() {
  const search = elements.searchInput.value.trim().toLowerCase();
  const filtered = state.entries.filter((entry) => {
    const haystack = `${entry.title} ${entry.content}`.toLowerCase();
    return !search || haystack.includes(search);
  });

  elements.entriesGrid.replaceChildren(
    ...filtered.map((entry) => {
      const card = document.createElement("button");
      card.className = "entry-card";
      card.type = "button";
      card.dataset.id = entry.id;

      const time = document.createElement("time");
      time.textContent = entry.dateLabel || entry.createdAt?.slice(0, 10) || "";
      const title = document.createElement("h3");
      title.textContent = entry.title || "无题";
      const content = document.createElement("p");
      content.textContent = entry.content;
      const mood = document.createElement("span");
      mood.className = "mood";
      mood.textContent = `此刻：${entry.mood || "未记录"}`;

      card.append(time, title, content, mood);
      card.addEventListener("click", () => openEntry(entry.id));
      return card;
    })
  );

  elements.emptyState.classList.toggle("visible", filtered.length === 0);
  elements.emptyTitle.textContent = search ? "没有找到匹配的日记" : "暂无日记";
  elements.emptyDescription.textContent = search
    ? "换一个关键词再试试。"
    : "写下第一篇以后，它会出现在这里。";
}

function openEntry(id) {
  const entry = state.entries.find((candidate) => candidate.id === id);
  if (!entry) return;
  state.selectedId = id;
  elements.dialogMeta.textContent = `${entry.dateLabel || ""} · ${entry.mood || "未记录"}`;
  elements.dialogTitle.textContent = entry.title || "无题";
  elements.dialogContent.textContent = entry.content;
  elements.entryDialog.showModal();
}

document.querySelectorAll(".nav-button").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

elements.brandButton.addEventListener("click", () => setView("write"));
elements.clearGuideButton.addEventListener("click", clearGuide);
elements.generateButton.addEventListener("click", generateDiary);
elements.saveButton.addEventListener("click", handleSave);
draftFields.forEach((id) => {
  elements[id].addEventListener("input", scheduleDraftSave);
  elements[id].addEventListener("change", scheduleDraftSave);
});
elements.contentInput.addEventListener("input", updateWordCount);
elements.searchInput.addEventListener("input", renderEntries);
elements.dialogCloseButton.addEventListener("click", () => elements.entryDialog.close());
elements.deleteButton.addEventListener("click", async () => {
  if (!state.selectedId || !confirm("确定删除这篇日记吗？此操作无法撤销。")) return;
  try {
    const destination = await deleteEntry(state.selectedId);
    elements.entryDialog.close();
    if (destination === "local") {
      elements.syncBadge.textContent = "删除待联网同步";
    } else if (destination === "memory") {
      elements.syncBadge.textContent = "删除尚未持久保存";
    }
  } catch (error) {
    console.error(error);
    alert("删除失败，请检查网络后重试。");
  }
});
window.addEventListener("offline", () => {
  elements.syncBadge.textContent = "离线模式";
});
window.addEventListener("online", async () => {
  elements.syncBadge.textContent = "正在恢复同步...";
  if (!state.cloud?.auth.currentUser) {
    await initializeStorage();
    return;
  }

  try {
    await loadCloudEntries();
    elements.syncBadge.textContent = "Firebase 匿名备份";
  } catch (error) {
    console.error(error);
    elements.syncBadge.textContent = "同步待重试";
  }
});

restoreDraft();
updateWordCount();
elements.todayLabel.textContent = formatDate();
initializeStorage();
