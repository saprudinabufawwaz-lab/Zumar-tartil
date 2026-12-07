// Modul Web Speech API (ar-SA) + Pencocokan Kemiripan Ayat & Evaluasi Per-Kata

window.QuranSpeechEngine = {
  recognition: null,
  isSupported: false,
  isListening: false,

  normalizeArabic(text) {
    if (!text) return "";
    return text
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
      .replace(/\u0640/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[^\u0621-\u064A\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  },

  levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    return dp[m][n];
  },

  wordSimilarity(spokenWord, targetWord) {
    const sN = this.normalizeArabic(spokenWord);
    const tN = this.normalizeArabic(targetWord);
    if (!tN) return 100;
    if (!sN) return 0;
    if (sN === tN || sN.includes(tN) || tN.includes(sN)) return 100;
    const dist = this.levenshtein(sN, tN);
    const maxLen = Math.max(sN.length, tN.length);
    return Math.round(Math.max(0, 1 - dist / maxLen) * 100);
  },

  // Mengembalikan array { word, isWrong } untuk setiap kata pada targetArabic
  evaluateWords(spokenArabic, targetArabic) {
    const targetWords = (targetArabic || "").trim().split(/\s+/).filter(Boolean);
    const spokenWords = (spokenArabic || "").trim().split(/\s+/).filter(Boolean);

    return targetWords.map((tw, idx) => {
      const sw = spokenWords[idx] || "";
      const sc = this.wordSimilarity(sw, tw);
      return {
        word: tw,
        isWrong: sc < 65
      };
    });
  },

  similarityScore(spokenArabic, targetArabic) {
    const wordsEval = this.evaluateWords(spokenArabic, targetArabic);
    if (!wordsEval.length) return 0;
    const okCount = wordsEval.filter((w) => !w.isWrong).length;
    return Math.round((okCount / wordsEval.length) * 100);
  },

  init({ onResult, onInterim, onError, onEnd }) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      this.isSupported = false;
      return false;
    }

    this.isSupported = true;
    this.recognition = new SpeechRec();
    this.recognition.lang = "ar-SA";
    this.recognition.continuous = false;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 3;

    this.recognition.onresult = (event) => {
      let interimText = "";
      let finalAlts = [];

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          for (let j = 0; j < res.length; j++) {
            finalAlts.push(res[j].transcript);
          }
        } else {
          interimText += res[0].transcript;
        }
      }

      if (interimText && onInterim) onInterim(interimText);
      if (finalAlts.length && onResult) onResult(finalAlts);
    };

    this.recognition.onerror = (event) => {
      this.isListening = false;
      if (onError) onError(event.error);
    };

    this.recognition.onend = () => {
      this.isListening = false;
      if (onEnd) onEnd();
    };

    return true;
  },

  start() {
    if (!this.isSupported || !this.recognition) return false;
    if (this.isListening) return true;
    try {
      this.recognition.start();
      this.isListening = true;
      return true;
    } catch (_) {
      return false;
    }
  },

  stop() {
    if (!this.isSupported || !this.recognition) return;
    try {
      this.recognition.stop();
    } catch (_) {}
    this.isListening = false;
  }
};
