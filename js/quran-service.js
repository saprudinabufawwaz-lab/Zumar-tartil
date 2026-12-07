// Layanan Mushaf Madinah 15 Baris Autentik (Halaman 1–604) + Ayat Lengkap Per Surah

window.QuranMushafService = {
  pageCache: {},
  surahCache: {},

  pad3(num) {
    return String(num).padStart(3, "0");
  },

  toArabicDigits(num) {
    const map = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
    return String(num)
      .split("")
      .map((ch) => (/[0-9]/.test(ch) ? map[Number(ch)] : ch))
      .join("");
  },

  buildMisharyAudioUrl(surahNum, ayahNum) {
    return `https://everyayah.com/data/Alafasy_128kbps/${this.pad3(surahNum)}${this.pad3(ayahNum)}.mp3`;
  },

  stripHtml(html) {
    if (!html) return "";
    return html.replace(/<[^>]+>/g, "").trim();
  },

  detectBasicTajwid(arabicText) {
    const rules = [];
    if (/[نّمّ]/.test(arabicText)) {
      rules.push("Ghunnah Musyaddadah (nun/mim bertasydid ditahan 2 harakat)");
    }
    if (/[قطبجد]ْ/.test(arabicText)) {
      rules.push("Qalqalah (pantulan pada huruf ق ط ب ج د bertanda sukun)");
    }
    if (/نْ\s*[يمنو]/.test(arabicText) || /[ًٌٍ]\s*[يمنو]/.test(arabicText)) {
      rules.push("Idgham Bighunnah (nun sukun / tanwin bertemu ي م ن و)");
    }
    if (/نْ\s*[لر]/.test(arabicText) || /[ًٌٍ]\s*[لر]/.test(arabicText)) {
      rules.push("Idgham Bila Ghunnah (nun sukun / tanwin bertemu ل atau ر)");
    }
    if (/نْ\s*[تثجدرزسشصضطظفقك]/.test(arabicText) || /[ًٌٍ]\s*[تثجدرزسشصضطظفقك]/.test(arabicText)) {
      rules.push("Ikhfa Haqiqi (samar disertai dengung 2 harakat)");
    }
    if (/نْ\s*[ءهعحغخ]/.test(arabicText) || /[ًٌٍ]\s*[ءهعحغخ]/.test(arabicText)) {
      rules.push("Idzhar Halqi (bacaan jelas pada huruf tenggorokan)");
    }
    if (/ٓ/.test(arabicText)) {
      rules.push("Mad Far'i / Wajib / Jaiz (tanda mad panjang 4–5 harakat)");
    }
    if (!rules.length) {
      rules.push("Mad Thabi'i & kesempurnaan harakat huruf (Riwayat Hafs 'an 'Ashim)");
    }
    return rules;
  },

  getSurahMeta(surahNumber) {
    return SURAH_INDEX_114.find((s) => s.number === Number(surahNumber)) || SURAH_INDEX_114[77];
  },

  async fetchMushafPage(pageNumber) {
    const page = Math.min(604, Math.max(1, Number(pageNumber) || 6));
    if (this.pageCache[page]) {
      return { source: "Cache Memori", data: this.pageCache[page] };
    }

    const storageKey = `mushaf_madinah_page_v8_${page}`;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.lines) && parsed.lines.length) {
          this.pageCache[page] = parsed;
          return { source: "Cache Lokal", data: parsed };
        }
      }
    } catch (_) {}

    const url = `https://api.quran.com/api/v4/verses/by_page/${page}?language=id&words=true&word_fields=text_uthmani,line_number&fields=text_uthmani,verse_key,juz_number,page_number&translations=33&per_page=50`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    const rawVerses = json.verses || [];

    const versesMap = {};
    const linesMap = {};
    for (let l = 1; l <= 15; l++) linesMap[l] = [];

    let pageJuz = 1;
    let firstSurahNum = 1;

    rawVerses.forEach((v, vIdx) => {
      const [sStr, aStr] = (v.verse_key || "1:1").split(":");
      const surahNum = Number(sStr);
      const ayahNum = Number(aStr);
      if (vIdx === 0) {
        pageJuz = v.juz_number || 1;
        firstSurahNum = surahNum;
      }

      const surahMeta = this.getSurahMeta(surahNum);
      const transObj = (v.translations && v.translations[0]) || {};
      const translationId = this.stripHtml(transObj.text || "");
      const fullArabic = v.text_uthmani || "";

      versesMap[v.verse_key] = {
        verseKey: v.verse_key,
        surahNumber: surahNum,
        surahName: surahMeta.name,
        surahArabic: surahMeta.arabicName,
        ayah: ayahNum,
        arabic: fullArabic,
        translation: translationId,
        audioUrl: this.buildMisharyAudioUrl(surahNum, ayahNum),
        tajwid: this.detectBasicTajwid(fullArabic)
      };

      const words = v.words || [];
      words.forEach((w) => {
        const ln = Math.min(15, Math.max(1, Number(w.line_number) || 1));
        const isEnd = w.char_type_name === "end";
        const wordText = isEnd
          ? `﴿${this.toArabicDigits(ayahNum)}﴾`
          : (w.text_uthmani || "");

        const lineItems = linesMap[ln];
        const prevItem = lineItems[lineItems.length - 1];
        if (prevItem && prevItem.verseKey === v.verse_key && !isEnd && !prevItem.isEnd) {
          prevItem.text += ` ${wordText}`;
        } else {
          lineItems.push({
            verseKey: v.verse_key,
            surahNumber: surahNum,
            ayah: ayahNum,
            text: wordText,
            isEnd
          });
        }
      });
    });

    const lines = [];
    for (let l = 1; l <= 15; l++) {
      if (linesMap[l].length > 0) {
        lines.push({
          lineNumber: l,
          segments: linesMap[l]
        });
      }
    }

    const firstMeta = this.getSurahMeta(firstSurahNum);
    const pageData = {
      page,
      juz: pageJuz,
      juzArabic: JUZ_ARABIC_NAMES[pageJuz] || JUZ_ARABIC_NAMES[1],
      surahNumber: firstSurahNum,
      surahName: firstMeta.name,
      surahArabic: firstMeta.arabicName,
      versesMap,
      lines
    };

    this.pageCache[page] = pageData;
    try {
      localStorage.setItem(storageKey, JSON.stringify(pageData));
    } catch (_) {}

    return { source: "Mushaf Madinah API", data: pageData };
  },

  async fetchSurahVerses(surahNumber) {
    const num = Number(surahNumber);
    if (this.surahCache[num]) return this.surahCache[num];

    const url = `https://api.quran.com/api/v4/verses/by_chapter/${num}?language=id&words=false&fields=text_uthmani,page_number,juz_number&per_page=300`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    const mapped = (json.verses || []).map((item, idx) => {
      const ayahNum = item.verse_number || idx + 1;
      return {
        ayah: ayahNum,
        arabic: item.text_uthmani || "",
        audioUrl: this.buildMisharyAudioUrl(num, ayahNum)
      };
    });
    this.surahCache[num] = mapped;
    return mapped;
  }
};
