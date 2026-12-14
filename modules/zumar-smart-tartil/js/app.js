const STORAGE_KEY = "murojaah_mushaf_v9_ribbon_on_mark";

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatClock(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

const MOTIVATION_QUOTES = [
  "Sedikit demi sedikit yang rutin dijaga jauh lebih kuat daripada banyak namun terputus. Satu ayat yang dimurojaah hari ini adalah bekal kokoh di masa depan.",
  "Al-Qur'an adalah sahabat terbaik: semakin sering disapa dengan bacaan dan murojaah, semakin lembut dan bercahaya hati yang membacanya.",
  "Tidak apa-apa mengulang kata yang belum lancar—setiap ulangan yang diperbaiki adalah langkah nyata menuju hafalan mutqin."
];

const appState = {
  account: {
    name: "Saprudin",
    email: "saprudin@murojaah.id",
    premium: false
  },
  theme: "light",
  notificationsEnabled: true,
  totalPoints: 0,
  dailyScores: {
    "2026-12-06": { points: 30, correctCount: 2 }
  },
  memorizedBlocks: [],
  lastRead: {
    surahName: "QS. Al-Baqarah",
    ayah: 35,
    page: 6
  },
  historyStack: ["dashboard"],
  currentView: "dashboard",
  baca: {
    page: 6,
    pageData: null,
    selectedVerseKey: "2:35"
  },
  menghafal: {
    page: 6,
    pageData: null,
    modalBlockIdx: null
  },
  tes: {
    surahNumber: 78,
    startAyah: 1,
    endAyah: 7,
    chainLength: 5,
    durationSec: 120,
    remainingSec: 120,
    timerId: null,
    isPlaying: false,
    questions: [],
    currentIndex: 0,
    correctAyatCount: 0,
    wrongAyatCount: 0,
    roundPoints: 0
  },
  motivationIndex: 0
};

const audioPlayer = new Audio();
audioPlayer.addEventListener("ended", () => {
  document.getElementById("audioTrackLabel").textContent = "Murottal: Selesai diputar";
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.account) appState.account = { ...appState.account, ...saved.account };
    if (saved.theme) appState.theme = saved.theme;
    if (typeof saved.notificationsEnabled === "boolean") {
      appState.notificationsEnabled = saved.notificationsEnabled;
    }
    if (typeof saved.totalPoints === "number") appState.totalPoints = saved.totalPoints;
    if (saved.dailyScores && typeof saved.dailyScores === "object") {
      appState.dailyScores = saved.dailyScores;
    }
    if (Array.isArray(saved.memorizedBlocks)) {
      appState.memorizedBlocks = saved.memorizedBlocks;
    }
    if (saved.lastRead) {
      appState.lastRead = saved.lastRead;
      appState.baca.page = saved.lastRead.page || 6;
    }
  } catch (_) {}
}

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      account: appState.account,
      theme: appState.theme,
      notificationsEnabled: appState.notificationsEnabled,
      totalPoints: appState.totalPoints,
      dailyScores: appState.dailyScores,
      memorizedBlocks: appState.memorizedBlocks,
      lastRead: appState.lastRead
    })
  );
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", appState.theme);
  document.getElementById("quickThemeBtn").textContent = appState.theme === "dark" ? "☀️" : "🌙";
  document.getElementById("settingThemeSelect").value = appState.theme;
}

function playMisharyAudio(url, labelText) {
  if (!url) return;
  audioPlayer.loop = false;
  audioPlayer.src = url;
  audioPlayer.play().catch(() => {});
  document.getElementById("audioTrackLabel").textContent = `Murottal: ${labelText}`;
}

function stopAudio() {
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  audioPlayer.loop = false;
  document.getElementById("audioTrackLabel").textContent = "Murottal: Dihentikan";
}

function stopGameTimer() {
  if (appState.tes.timerId) {
    clearInterval(appState.tes.timerId);
    appState.tes.timerId = null;
  }
}

async function switchView(viewName, pushHistory = true) {
  if (viewName !== "tes") {
    stopGameTimer();
    if (window.QuranSpeechEngine.isListening) window.QuranSpeechEngine.stop();
  }

  if (pushHistory && appState.currentView !== viewName) {
    appState.historyStack.push(viewName);
  }
  appState.currentView = viewName;

  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `view-${viewName}`);
    sec.classList.toggle("hidden", sec.id !== `view-${viewName}`);
  });
  document.querySelectorAll(".bottom-nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });

  if (viewName === "baca") await loadBacaPage(appState.baca.page);
  if (viewName === "menghafal") await loadMenghafalPage(appState.menghafal.page);
  if (viewName === "tes") await syncTesSetupRange();
  if (viewName === "skor") renderSkorView();
  if (viewName === "pengaturan") renderPengaturanView();
  refreshHeaderAndDashboard();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function goBackHistory() {
  if (appState.historyStack.length > 1) {
    appState.historyStack.pop();
    const prev = appState.historyStack[appState.historyStack.length - 1] || "dashboard";
    await switchView(prev, false);
  } else if (appState.currentView !== "dashboard") {
    await switchView("dashboard", false);
  }
}

function recordAyahResult(isCorrect) {
  const today = getTodayKey();
  if (!appState.dailyScores[today]) {
    appState.dailyScores[today] = { points: 0, correctCount: 0 };
  }

  if (isCorrect) {
    const pts = 15;
    appState.dailyScores[today].points += pts;
    appState.dailyScores[today].correctCount += 1;
    appState.totalPoints += pts;
    appState.tes.roundPoints += pts;
    appState.tes.correctAyatCount += 1;

    window.MurojaahFirebase.saveScoreEntry({
      accountName: appState.account.name,
      date: today,
      pointsEarned: pts,
      totalPoints: appState.totalPoints
    });
  } else {
    appState.tes.wrongAyatCount += 1;
  }

  saveState();
  refreshHeaderAndDashboard();
}

function refreshHeaderAndDashboard() {
  const name = appState.account.name || "Saprudin";
  document.getElementById("topAccountName").textContent = name;
  document.getElementById("greetingTitle").textContent = `Assalamu'alaikum, ${name}`;
  document.getElementById("headerTotalPoints").textContent = appState.totalPoints;
  document.getElementById("heroPointsInline").textContent = appState.totalPoints;

  document.getElementById("dashLastReadSurah").textContent = appState.lastRead.surahName;
  document.getElementById("dashLastReadMeta").textContent =
    `Ayat ${appState.lastRead.ayah} • Hal ${appState.lastRead.page}`;

  const today = getTodayKey();
  const todayScore = appState.dailyScores[today]?.points || 0;
  document.getElementById("dashTodayPoints").textContent = todayScore;
  document.getElementById("dashMemorizedBlocks").textContent = appState.memorizedBlocks.length;
  document.getElementById("dashBlocksCount2").textContent = appState.memorizedBlocks.length;

  const hasMurojaahToday = todayScore > 0;
  const showAlert = appState.notificationsEnabled && !hasMurojaahToday;
  document.getElementById("dashMurojaahAlert").classList.toggle("hidden", !showAlert);
  document.getElementById("skorReminderBanner").classList.toggle("hidden", !showAlert);
}

function initAllSelectors() {
  let juzOptions = `<option value="all">Semua Juz</option>`;
  for (let j = 1; j <= 30; j++) juzOptions += `<option value="${j}">Juz ${j}</option>`;

  let pageOptions = "";
  for (let p = 1; p <= 604; p++) pageOptions += `<option value="${p}">Hal. ${p}</option>`;

  const surahOptions = SURAH_INDEX_114.map(
    (s) => `<option value="${s.number}">${s.number}. ${s.name}</option>`
  ).join("");

  document.getElementById("bacaJuzFilter").innerHTML = juzOptions;
  document.getElementById("bacaSurahSelect").innerHTML = surahOptions;
  document.getElementById("bacaPageSelect").innerHTML = pageOptions;

  document.getElementById("hafalJuzFilter").innerHTML = juzOptions;
  document.getElementById("hafalSurahSelect").innerHTML = surahOptions;
  document.getElementById("hafalPageSelect").innerHTML = pageOptions;

  document.getElementById("tesSurahSelect").innerHTML = surahOptions;
  document.getElementById("tesSurahSelect").value = String(appState.tes.surahNumber);
}

function syncSelectorsWithPage(prefix, pageData) {
  if (!pageData) return;
  document.getElementById(`${prefix}JuzFilter`).value = String(pageData.juz);
  document.getElementById(`${prefix}SurahSelect`).value = String(pageData.surahNumber);
  document.getElementById(`${prefix}PageSelect`).value = String(pageData.page);
}

function createMushafLineElement(lineObj, selectedVerseKey, onClickVerse) {
  const lineDiv = document.createElement("div");
  lineDiv.className = "mushaf-line-row";

  lineObj.segments.forEach((seg, idx) => {
    const span = document.createElement("span");
    span.className = `mushaf-ayah-span ${seg.verseKey === selectedVerseKey ? "selected-ayah" : ""}`;
    span.dataset.verseKey = seg.verseKey;

    if (seg.isEnd) {
      span.innerHTML = `<span class="ayah-end-ornament">${seg.text}</span>`;
    } else {
      // Pewarnaan nuansa tajwid halus pada kata tertentu ala mushaf tajwid
      const words = (seg.text || "").split(" ").map((w) => {
        if (/[نّمّ]/.test(w)) return `<span class="tajwid-ghunnah">${w}</span>`;
        if (/[قطبجد]ْ/.test(w)) return `<span class="tajwid-qalqalah">${w}</span>`;
        return w;
      });
      span.innerHTML = words.join(" ");
    }

    if (onClickVerse) {
      span.addEventListener("click", (e) => {
        e.stopPropagation();
        onClickVerse(seg.verseKey);
      });
    }

    lineDiv.appendChild(span);
    if (idx < lineObj.segments.length - 1) {
      lineDiv.appendChild(document.createTextNode(" "));
    }
  });

  return lineDiv;
}

/* ---------------- MENU 1: BACA QUR'AN ---------------- */
async function loadBacaPage(pageNum) {
  const safePage = Math.min(604, Math.max(1, Number(pageNum) || 6));
  appState.baca.page = safePage;
  document.getElementById("bacaStatusInfo").textContent = `Memuat Hal. ${safePage}...`;

  try {
    const res = await window.QuranMushafService.fetchMushafPage(safePage);
    appState.baca.pageData = res.data;
    document.getElementById("bacaCacheBadge").textContent = res.source;
    document.getElementById("bacaStatusInfo").textContent = `Hal. ${res.data.page} • Juz ${res.data.juz}`;

    const keys = Object.keys(res.data.versesMap);
    if (!keys.includes(appState.baca.selectedVerseKey)) {
      appState.baca.selectedVerseKey = keys[0] || "";
    }

    const activeVerse = res.data.versesMap[appState.baca.selectedVerseKey];
    if (activeVerse) {
      appState.lastRead = {
        surahName: activeVerse.surahName,
        ayah: activeVerse.ayah,
        page: res.data.page
      };
      saveState();
      refreshHeaderAndDashboard();
    }

    syncSelectorsWithPage("baca", res.data);
    renderBacaMushaf();
  } catch (_) {
    document.getElementById("bacaStatusInfo").textContent = "Gagal memuat halaman";
  }
}

function renderBacaMushaf() {
  const pageData = appState.baca.pageData;
  if (!pageData) return;

  const arPage = window.QuranMushafService.toArabicDigits(pageData.page);
  document.getElementById("bacaHeaderJuzArabic").textContent = pageData.juzArabic;
  document.getElementById("bacaHeaderPageNum").textContent = arPage;
  document.getElementById("bacaHeaderSurahArabic").textContent = pageData.surahArabic;
  document.getElementById("bacaFooterPageArabic").textContent = arPage;

  const canvas = document.getElementById("bacaMushafLines");
  canvas.innerHTML = "";

  pageData.lines.forEach((lineObj) => {
    const lineEl = createMushafLineElement(
      lineObj,
      appState.baca.selectedVerseKey,
      (vKey) => {
        appState.baca.selectedVerseKey = vKey;
        const vObj = pageData.versesMap[vKey];
        if (vObj) {
          appState.lastRead = {
            surahName: vObj.surahName,
            ayah: vObj.ayah,
            page: pageData.page
          };
          saveState();
          refreshHeaderAndDashboard();
        }
        renderBacaMushaf();
      }
    );
    canvas.appendChild(lineEl);
  });

  updateBacaBottomDrawer();
}

function updateBacaBottomDrawer() {
  const pageData = appState.baca.pageData;
  const drawer = document.getElementById("bacaBottomDrawer");
  if (!pageData || !appState.baca.selectedVerseKey) {
    drawer.classList.add("hidden");
    return;
  }

  const verse = pageData.versesMap[appState.baca.selectedVerseKey];
  if (!verse) return;

  drawer.classList.remove("hidden");
  document.getElementById("bacaDrawerTag").textContent = `${verse.surahName} • Ayat ${verse.ayah}`;
  document.getElementById("bacaDrawerTranslation").textContent =
    `( ${verse.ayah} ) ${verse.translation || "Terjemahan tersedia saat terhubung internet."}`;

  const tajwidList = (verse.tajwid || []).map((t) => `<li>${t}</li>`).join("");
  document.getElementById("bacaDrawerTajwidBox").innerHTML = `
    <strong>Hukum Tajwid Ayat ${verse.ayah}:</strong>
    <ul style="margin:4px 0 0;padding-left:18px;">${tajwidList}</ul>
  `;

  document.getElementById("bacaDrawerPlayBtn").onclick = () => {
    playMisharyAudio(verse.audioUrl, `${verse.surahName} Ayat ${verse.ayah}`);
  };
}

/* ---------------- MENU 2: MULAI MENGHAFAL (TANPA LOOP, KLIK BLOK MUNCUL PILIHAN + PITA PEMBATAS) ---------------- */
async function loadMenghafalPage(pageNum) {
  const safePage = Math.min(604, Math.max(1, Number(pageNum) || 6));
  appState.menghafal.page = safePage;

  try {
    const res = await window.QuranMushafService.fetchMushafPage(safePage);
    appState.menghafal.pageData = res.data;
    syncSelectorsWithPage("hafal", res.data);
    renderMenghafalMushaf();
  } catch (_) {}
}

function openBlockChoiceModal(blockIdx) {
  const pageData = appState.menghafal.pageData;
  if (!pageData) return;

  appState.menghafal.modalBlockIdx = blockIdx;
  const blockKey = `page${pageData.page}-blk${blockIdx}`;
  const isMem = appState.memorizedBlocks.includes(blockKey);

  document.getElementById("hafalModalRibbonTag").textContent = `Pembatas Blok ${blockIdx + 1} dari 5`;
  document.getElementById("hafalModalTitle").textContent =
    `Halaman ${pageData.page} • Blok ${blockIdx + 1} (3 Baris)`;
  document.getElementById("hafalModalDesc").textContent = isMem
    ? "Blok ini sudah bertanda hafal. Anda bisa membatalkan tanda hafal atau menutup jendela ini."
    : "Tandai blok 3 baris ini sebagai hafalan yang sudah dikuasai?";

  const toggleBtn = document.getElementById("hafalModalToggleBtn");
  toggleBtn.textContent = isMem ? "✕ Batalkan Tanda Hafal" : "✓ Tandai Sudah Hafal";
  toggleBtn.onclick = () => {
    if (appState.memorizedBlocks.includes(blockKey)) {
      appState.memorizedBlocks = appState.memorizedBlocks.filter((k) => k !== blockKey);
    } else {
      appState.memorizedBlocks.push(blockKey);
    }
    saveState();
    refreshHeaderAndDashboard();
    renderMenghafalMushaf();
    document.getElementById("hafalBlockModal").classList.add("hidden");
  };

  document.getElementById("hafalBlockModal").classList.remove("hidden");
}

function renderMenghafalMushaf() {
  const pageData = appState.menghafal.pageData;
  if (!pageData) return;

  const arPage = window.QuranMushafService.toArabicDigits(pageData.page);
  document.getElementById("hafalHeaderJuzArabic").textContent = pageData.juzArabic;
  document.getElementById("hafalHeaderPageNum").textContent = arPage;
  document.getElementById("hafalHeaderSurahArabic").textContent = pageData.surahArabic;
  document.getElementById("hafalFooterPageArabic").textContent = arPage;
  document.getElementById("hafalProgressBadge").textContent =
    `${appState.memorizedBlocks.length} Blok Hafal`;

  const canvas = document.getElementById("hafalFiveBlocksCanvas");
  canvas.innerHTML = "";

  const allLines = pageData.lines;
  for (let b = 0; b < 5; b++) {
    const chunkLines = allLines.slice(b * 3, b * 3 + 3);
    if (!chunkLines.length) continue;

    const blockKey = `page${pageData.page}-blk${b}`;
    const isMem = appState.memorizedBlocks.includes(blockKey);

    const blockBox = document.createElement("div");
    blockBox.className = `hafal-five-block ${isMem ? "memorized-block" : ""}`;

    const startLine = b * 3 + 1;
    const endLine = b * 3 + chunkLines.length;

    const ribbonRow = document.createElement("div");
    ribbonRow.className = "hafal-block-ribbon-row";
    ribbonRow.dir = "ltr";
    ribbonRow.innerHTML = `
      <span class="block-ribbon-tag">⚑ Blok ${b + 1} • Baris ${startLine}–${endLine}</span>
      <span class="block-status-flag ${isMem ? "done" : ""}">${isMem ? "✓ Sudah Hafal" : "Klik untuk menandai"}</span>
    `;
    blockBox.appendChild(ribbonRow);

    chunkLines.forEach((lineObj) => {
      const lineEl = createMushafLineElement(lineObj, null, null);
      blockBox.appendChild(lineEl);
    });

    blockBox.addEventListener("click", () => openBlockChoiceModal(b));
    canvas.appendChild(blockBox);
  }
}

/* ---------------- MENU 3: TES HAFALAN (WAKTU BERJALAN, HANYA MIKROFON, KATA SALAH SAJA YANG MERAH, POPUP NILAI SAAT WAKTU HABIS / 10 SOAL SELESAI) ---------------- */
async function syncTesSetupRange() {
  const meta = window.QuranMushafService.getSurahMeta(appState.tes.surahNumber);
  document.getElementById("tesSurahSelect").value = String(meta.number);

  const startInp = document.getElementById("tesStartAyahInput");
  const endInp = document.getElementById("tesEndAyahInput");
  startInp.max = String(meta.ayahCount);
  endInp.max = String(meta.ayahCount);

  if (appState.tes.startAyah > meta.ayahCount) appState.tes.startAyah = 1;
  if (appState.tes.endAyah > meta.ayahCount || appState.tes.endAyah < appState.tes.startAyah) {
    appState.tes.endAyah = Math.min(meta.ayahCount, appState.tes.startAyah + 6);
  }

  startInp.value = String(appState.tes.startAyah);
  endInp.value = String(appState.tes.endAyah);
  document.getElementById("tesDurationSelect").value = String(appState.tes.durationSec);
  document.getElementById("tesChainLengthSelect").value = String(appState.tes.chainLength);

  showTesSetupOrGame();
}

function showTesSetupOrGame() {
  const setupEl = document.getElementById("tesSetupPanel");
  const gameEl = document.getElementById("tesGamePanel");
  if (appState.tes.isPlaying) {
    setupEl.classList.add("hidden");
    gameEl.classList.remove("hidden");
    renderCurrentQuestionChain();
  } else {
    setupEl.classList.remove("hidden");
    gameEl.classList.add("hidden");
  }
}

function getOpeningWordsHint(arabicVerse) {
  const words = (arabicVerse || "").trim().split(/\s+/);
  const firstTwo = words.slice(0, 2).join(" ");
  return firstTwo ? `${firstTwo} ...` : "...";
}

function openResultPopup(reasonTitle) {
  stopGameTimer();
  window.QuranSpeechEngine.stop();
  document.getElementById("tesMicBtn").classList.remove("recording");

  const totalEvaluated = appState.tes.correctAyatCount + appState.tes.wrongAyatCount;
  const accuracy = totalEvaluated > 0
    ? Math.round((appState.tes.correctAyatCount / totalEvaluated) * 100)
    : 0;

  document.getElementById("resultModalBadge").textContent = reasonTitle || "🏆 Selesai";
  document.getElementById("resultFinalScoreText").textContent = `${accuracy}`;
  document.getElementById("resultAccuracyText").textContent =
    `Akurasi Bacaan: ${accuracy}% (${appState.tes.correctAyatCount} Betul dari ${totalEvaluated} Ayat)`;
  document.getElementById("resultCorrectCount").textContent = String(appState.tes.correctAyatCount);
  document.getElementById("resultWrongCount").textContent = String(appState.tes.wrongAyatCount);
  document.getElementById("resultPointsEarned").textContent = `+${appState.tes.roundPoints}`;

  document.getElementById("tesResultModal").classList.remove("hidden");
}

function startCountdownTimer() {
  stopGameTimer();
  const updateClockUI = () => {
    const clockStr = formatClock(appState.tes.remainingSec);
    document.getElementById("tesTimerBadge").textContent = `⏱ ${clockStr}`;
    document.getElementById("tesRunningTimerText").textContent = `Waktu berjalan: ${clockStr}`;
  };
  updateClockUI();

  appState.tes.timerId = setInterval(() => {
    appState.tes.remainingSec -= 1;
    updateClockUI();
    if (appState.tes.remainingSec <= 0) {
      openResultPopup("⏰ Waktu Habis");
    }
  }, 1000);
}

async function startTenQuestionGame() {
  const meta = window.QuranMushafService.getSurahMeta(
    Number(document.getElementById("tesSurahSelect").value)
  );
  const sAyah = Math.max(1, Math.min(meta.ayahCount, Number(document.getElementById("tesStartAyahInput").value) || 1));
  const eAyah = Math.max(sAyah, Math.min(meta.ayahCount, Number(document.getElementById("tesEndAyahInput").value) || meta.ayahCount));
  const chainLen = Math.max(2, Math.min(6, Number(document.getElementById("tesChainLengthSelect").value) || 5));
  const durSec = Number(document.getElementById("tesDurationSelect").value) || 120;

  appState.tes.surahNumber = meta.number;
  appState.tes.startAyah = sAyah;
  appState.tes.endAyah = eAyah;
  appState.tes.chainLength = chainLen;
  appState.tes.durationSec = durSec;
  appState.tes.remainingSec = durSec;

  const allVerses = await window.QuranMushafService.fetchSurahVerses(meta.number);
  const inRange = allVerses.filter((v) => v.ayah >= sAyah && v.ayah <= eAyah);
  const pool = inRange.length ? inRange : allVerses;

  const generated = [];
  for (let qIdx = 0; qIdx < 10; qIdx++) {
    const startItem = pool[qIdx % pool.length];
    const startIdxInAll = allVerses.findIndex((v) => v.ayah === startItem.ayah);

    const chainVerses = [];
    for (let k = 0; k < chainLen; k++) {
      const candidate = allVerses[(startIdxInAll + k) % allVerses.length];
      chainVerses.push({
        ayah: candidate.ayah,
        arabic: candidate.arabic,
        hintPrefix: getOpeningWordsHint(candidate.arabic),
        hintRevealed: false,
        status: "pending", // "pending" | "done"
        wordsEval: [] // [{ word, isWrong }]
      });
    }

    generated.push({
      questionNumber: qIdx + 1,
      surahNumber: meta.number,
      surahShortLabel: meta.shortLabel,
      anchorVerse: chainVerses[0],
      continuations: chainVerses.slice(1),
      activeContIndex: 0
    });
  }

  appState.tes.questions = generated;
  appState.tes.currentIndex = 0;
  appState.tes.correctAyatCount = 0;
  appState.tes.wrongAyatCount = 0;
  appState.tes.roundPoints = 0;
  appState.tes.isPlaying = true;

  document.getElementById("sttLiveBox").classList.add("hidden");
  document.getElementById("tesMicHintText").textContent =
    "Tekan mikrofon untuk mulai merekam suara";

  showTesSetupOrGame();
  startCountdownTimer();
}

function getQuestionOverallStatus(q) {
  const allDone = q.continuations.every((c) => c.status === "done");
  if (!allDone) return "in-progress";
  const allClean = q.continuations.every((c) => c.wordsEval.every((w) => !w.isWrong));
  const allHasWrong = q.continuations.every((c) => c.wordsEval.some((w) => w.isWrong));
  if (allClean) return "correct";
  if (allHasWrong) return "wrong";
  return "mixed";
}

function handleSpokenContinuation(spokenText) {
  const q = appState.tes.questions[appState.tes.currentIndex];
  if (!q) return;
  const cont = q.continuations[q.activeContIndex];
  if (!cont || cont.status === "done") return;

  const wordsEval = window.QuranSpeechEngine.evaluateWords(spokenText, cont.arabic);
  const wrongCount = wordsEval.filter((w) => w.isWrong).length;
  const isClean = wrongCount === 0;

  cont.wordsEval = wordsEval;
  cont.status = "done";
  recordAyahResult(isClean);

  if (q.activeContIndex < q.continuations.length - 1) {
    q.activeContIndex += 1;
    renderCurrentQuestionChain();
    return;
  }

  renderCurrentQuestionChain();
  setTimeout(() => {
    if (!appState.tes.isPlaying) return;
    if (appState.tes.currentIndex < appState.tes.questions.length - 1) {
      appState.tes.currentIndex += 1;
      document.getElementById("sttLiveBox").classList.add("hidden");
      renderCurrentQuestionChain();
    } else {
      openResultPopup("🏆 10 Soal Selesai");
    }
  }, 1100);
}

function renderCurrentQuestionChain() {
  const qs = appState.tes.questions;
  const idx = appState.tes.currentIndex;
  const q = qs[idx];
  if (!q) return;

  const firstCont = q.continuations[0];
  const lastCont = q.continuations[q.continuations.length - 1];

  document.getElementById("tesRoundCounter").textContent = `Soal: ${idx + 1} dari 10`;
  document.getElementById("tesCardSurahTitle").textContent = q.surahShortLabel;
  document.getElementById("tesCardAyahLabel").textContent =
    `Ayat ${q.anchorVerse.ayah} → Lanjut Ayat ${firstCont.ayah}–${lastCont.ayah}`;
  document.getElementById("tesLiveScoreBadge").textContent =
    `Benar: ${appState.tes.correctAyatCount} | Salah: ${appState.tes.wrongAyatCount}`;

  const progBar = document.getElementById("tesTenProgressBar");
  progBar.innerHTML = qs
    .map((item, i) => {
      let cls = "q-seg-bar";
      const st = getQuestionOverallStatus(item);
      if (st === "correct") cls += " is-correct";
      else if (st === "wrong") cls += " is-wrong";
      else if (st === "mixed") cls += " is-mixed";
      else if (i === idx) cls += " current";
      return `<div class="${cls}"></div>`;
    })
    .join("");

  const body = document.getElementById("tesCardBody");
  body.innerHTML = "";

  // Hanya ayat pertama (misal Ayat 1) yang tampil sejak awal
  const anchorBox = document.createElement("div");
  anchorBox.className = "prompt-verse-box";
  anchorBox.innerHTML = `<div class="chain-meta-tag" dir="ltr">Ayat ${q.anchorVerse.ayah}</div>${q.anchorVerse.arabic}`;
  body.appendChild(anchorBox);

  // Ayat lanjutan (misal Ayat 2–5) berurutan
  q.continuations.forEach((cont, cIdx) => {
    const slot = document.createElement("div");
    slot.className = "chain-ayah-slot";

    if (cont.status === "done") {
      slot.classList.add("answered-evaluated");
      const wordsHtml = cont.wordsEval
        .map((w) => `<span class="${w.isWrong ? "word-wrong" : "word-ok"}">${w.word}</span>`)
        .join(" ");
      slot.innerHTML = `<div class="chain-meta-tag" dir="ltr">Ayat ${cont.ayah}</div><div>${wordsHtml}</div>`;
    } else {
      const isTurn = cIdx === q.activeContIndex;
      if (isTurn) slot.classList.add("active-turn");
      if (cont.hintRevealed) slot.classList.add("hint-shown");

      const topLabel = isTurn
        ? `Ayat ${cont.ayah} • Giliran Diucapkan (Klik 2x untuk pancingan)`
        : `Ayat ${cont.ayah}`;

      slot.innerHTML = cont.hintRevealed
        ? `<div class="chain-hint-text">${cont.hintPrefix}</div>`
        : `<div class="chain-placeholder-label" dir="ltr">${topLabel}</div>`;

      slot.addEventListener("dblclick", () => {
        cont.hintRevealed = true;
        renderCurrentQuestionChain();
      });
    }

    body.appendChild(slot);
  });
}

function initSpeechRecognition() {
  const ok = window.QuranSpeechEngine.init({
    onInterim: (interimText) => {
      document.getElementById("sttLiveBox").classList.remove("hidden");
      document.getElementById("sttLiveArabic").textContent = interimText;
      document.getElementById("sttMatchScore").textContent = "Mendengarkan...";
    },
    onResult: (alternatives) => {
      const q = appState.tes.questions[appState.tes.currentIndex];
      if (!q) return;
      const cont = q.continuations[q.activeContIndex];
      if (!cont) return;

      let bestTranscript = alternatives[0] || "";
      let bestScore = 0;
      alternatives.forEach((alt) => {
        const sc = window.QuranSpeechEngine.similarityScore(alt, cont.arabic);
        if (sc >= bestScore) {
          bestScore = sc;
          bestTranscript = alt;
        }
      });

      document.getElementById("sttLiveBox").classList.remove("hidden");
      document.getElementById("sttLiveArabic").textContent = bestTranscript;
      document.getElementById("sttMatchScore").textContent = `${bestScore}%`;
      handleSpokenContinuation(bestTranscript);
    },
    onError: (errCode) => {
      document.getElementById("tesMicBtn").classList.remove("recording");
      document.getElementById("tesMicHintText").textContent =
        `Kendala mikrofon (${errCode}). Pastikan izin mikrofon aktif.`;
    },
    onEnd: () => {
      document.getElementById("tesMicBtn").classList.remove("recording");
    }
  });

  if (!ok) {
    document.getElementById("tesMicHintText").textContent =
      "Gunakan browser Chrome/Edge untuk fitur rekam suara.";
  }
}

/* ---------------- MENU 4 & 5: SKOR SAYA & PENGATURAN ---------------- */
function renderSkorView() {
  document.getElementById("skorTotalHighlight").textContent = appState.totalPoints;
  document.getElementById("motivationQuoteText").textContent =
    `"${MOTIVATION_QUOTES[appState.motivationIndex % MOTIVATION_QUOTES.length]}"`;

  const tbody = document.getElementById("dailyScoresTbody");
  const today = getTodayKey();
  const entries = Object.entries(appState.dailyScores).sort((a, b) => b[0].localeCompare(a[0]));

  if (!entries.length) {
    tbody.innerHTML = `<tr><td colspan="4">Belum ada data skor harian.</td></tr>`;
    return;
  }

  tbody.innerHTML = entries
    .map(([dateStr, info]) => {
      const isToday = dateStr === today;
      return `
        <tr>
          <td><strong>${dateStr}</strong></td>
          <td>+${info.points}</td>
          <td>${info.correctCount} Ayat</td>
          <td>${isToday ? "Hari Ini" : "Tercatat"}</td>
        </tr>
      `;
    })
    .join("");
}

function renderPengaturanView() {
  document.getElementById("settingNameInput").value = appState.account.name;
  document.getElementById("settingEmailInput").value = appState.account.email;
  document.getElementById("settingThemeSelect").value = appState.theme;
  document.getElementById("settingNotifCheck").checked = appState.notificationsEnabled;
  document.getElementById("accountPlanBadge").textContent = appState.account.premium
    ? "👑 Premium"
    : "Paket Standar";
}

function bindEvents() {
  document.getElementById("backHistoryBtn").addEventListener("click", goBackHistory);

  document.querySelectorAll(".bottom-nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
  document.querySelectorAll("[data-jump-view]").forEach((el) => {
    el.addEventListener("click", () => switchView(el.dataset.jumpView));
  });

  document.getElementById("stopAudioBtn").addEventListener("click", stopAudio);

  // Navigasi Baca Qur'an
  document.getElementById("bacaJuzFilter").addEventListener("change", async (e) => {
    const j = e.target.value;
    if (j === "all") return;
    const found = SURAH_INDEX_114.find((s) => String(s.juz) === j);
    if (found) await loadBacaPage(found.startPage);
  });
  document.getElementById("bacaSurahSelect").addEventListener("change", async (e) => {
    const meta = window.QuranMushafService.getSurahMeta(Number(e.target.value));
    await loadBacaPage(meta.startPage);
  });
  document.getElementById("bacaPageSelect").addEventListener("change", async (e) => {
    await loadBacaPage(Number(e.target.value));
  });
  document.getElementById("bacaPrevPageBtn").addEventListener("click", async () => {
    await loadBacaPage(Math.max(1, appState.baca.page - 1));
  });
  document.getElementById("bacaNextPageBtn").addEventListener("click", async () => {
    await loadBacaPage(Math.min(604, appState.baca.page + 1));
  });
  document.getElementById("bacaDrawerCloseBtn").addEventListener("click", () => {
    appState.baca.selectedVerseKey = "";
    renderBacaMushaf();
  });
  document.getElementById("bacaDrawerTajwidBtn").addEventListener("click", () => {
    document.getElementById("bacaDrawerTajwidBox").classList.toggle("hidden");
  });

  // Navigasi Mulai Menghafal
  document.getElementById("hafalJuzFilter").addEventListener("change", async (e) => {
    const j = e.target.value;
    if (j === "all") return;
    const found = SURAH_INDEX_114.find((s) => String(s.juz) === j);
    if (found) await loadMenghafalPage(found.startPage);
  });
  document.getElementById("hafalSurahSelect").addEventListener("change", async (e) => {
    const meta = window.QuranMushafService.getSurahMeta(Number(e.target.value));
    await loadMenghafalPage(meta.startPage);
  });
  document.getElementById("hafalPageSelect").addEventListener("change", async (e) => {
    await loadMenghafalPage(Number(e.target.value));
  });
  document.getElementById("hafalPrevPageBtn").addEventListener("click", async () => {
    await loadMenghafalPage(Math.max(1, appState.menghafal.page - 1));
  });
  document.getElementById("hafalNextPageBtn").addEventListener("click", async () => {
    await loadMenghafalPage(Math.min(604, appState.menghafal.page + 1));
  });
  document.getElementById("hafalModalCloseBtn").addEventListener("click", () => {
    document.getElementById("hafalBlockModal").classList.add("hidden");
  });

  // Setup & Mainkan Tes Hafalan
  document.getElementById("tesSurahSelect").addEventListener("change", async (e) => {
    appState.tes.surahNumber = Number(e.target.value);
    const meta = window.QuranMushafService.getSurahMeta(appState.tes.surahNumber);
    appState.tes.startAyah = 1;
    appState.tes.endAyah = Math.min(meta.ayahCount, 7);
    await syncTesSetupRange();
  });

  document.getElementById("tesPlayBtn").addEventListener("click", async () => {
    await startTenQuestionGame();
  });

  document.getElementById("tesBackSetupBtn").addEventListener("click", async () => {
    stopGameTimer();
    window.QuranSpeechEngine.stop();
    appState.tes.isPlaying = false;
    await syncTesSetupRange();
  });

  document.getElementById("tesMicBtn").addEventListener("click", () => {
    if (!window.QuranSpeechEngine.isSupported) {
      document.getElementById("tesMicHintText").textContent =
        "Web Speech API tidak tersedia di browser ini.";
      return;
    }

    if (window.QuranSpeechEngine.isListening) {
      window.QuranSpeechEngine.stop();
      document.getElementById("tesMicBtn").classList.remove("recording");
      document.getElementById("tesMicHintText").textContent = "Rekaman dijeda. Tekan mikrofon untuk bicara.";
    } else {
      const started = window.QuranSpeechEngine.start();
      if (started) {
        document.getElementById("tesMicBtn").classList.add("recording");
        document.getElementById("tesMicHintText").textContent = "Sedang merekam suara...";
      }
    }
  });

  document.getElementById("resultCloseBtn").addEventListener("click", () => {
    document.getElementById("tesResultModal").classList.add("hidden");
  });
  document.getElementById("resultPlayAgainBtn").addEventListener("click", async () => {
    document.getElementById("tesResultModal").classList.add("hidden");
    await startTenQuestionGame();
  });

  document.getElementById("nextMotivationBtn").addEventListener("click", () => {
    appState.motivationIndex += 1;
    renderSkorView();
  });

  document.getElementById("quickThemeBtn").addEventListener("click", () => {
    appState.theme = appState.theme === "light" ? "dark" : "light";
    saveState();
    applyTheme();
  });
  document.getElementById("settingThemeSelect").addEventListener("change", (e) => {
    appState.theme = e.target.value;
    saveState();
    applyTheme();
  });
  document.getElementById("settingNotifCheck").addEventListener("change", (e) => {
    appState.notificationsEnabled = e.target.checked;
    saveState();
    refreshHeaderAndDashboard();
  });
  document.getElementById("saveAccountBtn").addEventListener("click", () => {
    const newName = document.getElementById("settingNameInput").value.trim();
    const newEmail = document.getElementById("settingEmailInput").value.trim();
    if (newName) appState.account.name = newName;
    if (newEmail) appState.account.email = newEmail;
    saveState();
    refreshHeaderAndDashboard();
    document.getElementById("accountSaveMsg").textContent = "Profil akun disimpan.";
  });
  document.getElementById("upgradePremiumBtn").addEventListener("click", () => {
    appState.account.premium = true;
    saveState();
    renderPengaturanView();
    document.getElementById("premiumStatusMsg").textContent = "Mode Premium aktif.";
  });
  document.getElementById("logoutBtn").addEventListener("click", () => {
    document.getElementById("logoutMsg").textContent =
      "Sesi lokal keluar. Ubah nama di Pengaturan untuk masuk kembali.";
  });
}

async function init() {
  loadState();
  applyTheme();
  initAllSelectors();
  initSpeechRecognition();
  bindEvents();
  refreshHeaderAndDashboard();

  await Promise.all([
    loadBacaPage(appState.baca.page),
    loadMenghafalPage(appState.menghafal.page),
    syncTesSetupRange()
  ]);

  renderSkorView();
  renderPengaturanView();

  const fbOk = await window.MurojaahFirebase.init();
  const badge = document.getElementById("dbStatusBadge");
  const txt = document.getElementById("dbStatusText");
  if (fbOk) {
    badge.classList.add("connected");
    txt.textContent = "Firebase";
  } else {
    txt.textContent = "Lokal";
  }
}

init();
