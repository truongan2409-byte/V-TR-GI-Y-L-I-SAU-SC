(() => {
  "use strict";

  const STORAGE_KEY = "vi_tri_giay_loi_a2_pwa_v1";
  const MAX_HISTORY = 500;
  const MIN_CUTS = 1;
  const MAX_CUTS = 12;

  let nextRowId = 1;

  function makeEmptyRow(overrides = {}) {
    return {
      id: nextRowId++,
      dauCuon: "",
      sideType: "TĐ",
      noteVal: "",
      useCustomRoll: false,
      maCuon: "",
      tongMet: "",
      soLanCat: "",
      truHao: "",
      ...overrides,
    };
  }

  function defaultState() {
    return {
      config: {
        maCuon: "",
        tongMet: "40500",
        soLanCat: 5,
        truHao: "0",
        customCuts: ["", "", "", "", ""],
      },
      clearAfterSave: true,
      rows: [makeEmptyRow(), makeEmptyRow(), makeEmptyRow()],
      history: [],
    };
  }

  function loadState() {
    const def = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      const cfg = parsed.config || {};
      const soLanCat = clampInt(cfg.soLanCat, MIN_CUTS, MAX_CUTS, def.config.soLanCat);
      const customCuts = Array.isArray(cfg.customCuts)
        ? cfg.customCuts.slice(0, MAX_CUTS).map((v) => String(v ?? ""))
        : [];
      while (customCuts.length < soLanCat) customCuts.push("");

      const rows =
        Array.isArray(parsed.rows) && parsed.rows.length > 0
          ? parsed.rows.map((r) =>
              makeEmptyRow({
                dauCuon: String(r.dauCuon ?? ""),
                sideType: ["TT", "TĐ"].includes(r.sideType) ? r.sideType : "TĐ",
                noteVal: String(r.noteVal ?? ""),
                useCustomRoll: Boolean(r.useCustomRoll),
                maCuon: String(r.maCuon ?? ""),
                tongMet: String(r.tongMet ?? ""),
                soLanCat: String(r.soLanCat ?? ""),
                truHao: String(r.truHao ?? ""),
              })
            )
          : def.rows;

      const history = Array.isArray(parsed.history) ? parsed.history : [];
      sortHistoryEntries(history);

      return {
        config: {
          maCuon: String(cfg.maCuon ?? ""),
          tongMet: String(cfg.tongMet ?? ""),
          soLanCat,
          truHao: String(cfg.truHao ?? "0"),
          customCuts,
        },
        rows,
        history,
      };
    } catch {
      return def;
    }
  }

  function parseRollCode(maCuon) {
    const s = String(maCuon ?? "").trim();
    if (!s) return { hasValue: false, isNum: false, num: -Infinity, text: "" };
    if (/^\d+(\.\d+)?$/.test(s)) {
      return { hasValue: true, isNum: true, num: Number(s), text: s };
    }
    return { hasValue: true, isNum: false, num: -Infinity, text: s };
  }

  function parseCutNumber(lanCat) {
    const m = String(lanCat ?? "").match(/\d+/);
    return m ? parseInt(m[0], 10) : Number.MAX_SAFE_INTEGER;
  }

  function sortHistoryEntries(list) {
    list.sort((a, b) => {
      const ra = parseRollCode(a.maCuon);
      const rb = parseRollCode(b.maCuon);

      if (ra.hasValue !== rb.hasValue) return ra.hasValue ? -1 : 1;

      if (ra.isNum && rb.isNum) {
        if (rb.num !== ra.num) return rb.num - ra.num;
      } else if (ra.text !== rb.text) {
        return rb.text.localeCompare(ra.text, "vi", { numeric: true });
      }

      const cutA = parseCutNumber(a.lanCat);
      const cutB = parseCutNumber(b.lanCat);
      if (cutA !== cutB) return cutA - cutB;

      const posA = Number(a.viTriLoi ?? 0);
      const posB = Number(b.viTriLoi ?? 0);
      if (posA !== posB) return posA - posB;

      return Number(a.createdAtMs ?? 0) - Number(b.createdAtMs ?? 0);
    });
  }

  const state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function clampInt(val, min, max, fallback) {
    const n = parseInt(val, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  /**
   * Safely parses a number or simple +/- expression (e.g. "40800+500" or "33509").
   */
  function parseExpr(raw) {
    const cleaned = String(raw ?? "")
      .trim()
      .replace(/^=/, "")
      .replace(/,/g, ".")
      .replace(/\s+/g, "");
    if (!cleaned) return Number.NaN;
    if (!/^[+-]?\d+(\.\d+)?([+-]\d+(\.\d+)?)*$/.test(cleaned)) {
      return Number.NaN;
    }
    const tokens = cleaned.match(/[+-]?\d+(\.\d+)?/g);
    if (!tokens) return Number.NaN;
    let sum = 0;
    for (const tok of tokens) {
      const n = Number(tok);
      if (!Number.isFinite(n)) return Number.NaN;
      sum += n;
    }
    return sum;
  }

  function fmt(val, maxDec = 1) {
    if (!Number.isFinite(val)) return "--";
    const rounded = Math.abs(val - Math.round(val)) < 1e-6 ? Math.round(val) : Number(val.toFixed(maxDec));
    return rounded.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDec,
    });
  }

  function formatDateTime(d = new Date()) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}:${ss}`;
  }

  function formatNote(sideType, noteVal) {
    const val = String(noteVal ?? "").trim();
    if (!val) return "";
    const side = sideType === "TT" ? "TT" : "TĐ";
    const isNumeric = /^\d+([.,]\d+)?$/.test(val);
    return `${side} : ${val}${isNumeric ? " mm" : ""}`;
  }

  /**
   * Builds cut lengths & cumulative bounds, fixing the Excel R7:R12 partial-custom bugs.
   */
  function buildCutPlan(tongMet, soLanCat, truHao, customCutsRaw) {
    if (!Number.isFinite(tongMet) || tongMet <= 0) {
      return { error: "Vui lòng nhập Tổng số mét hợp lệ (> 0)." };
    }
    if (!Number.isInteger(soLanCat) || soLanCat < MIN_CUTS || soLanCat > MAX_CUTS) {
      return { error: `Số lần cắt phải từ ${MIN_CUTS} đến ${MAX_CUTS}.` };
    }
    const allowance = Number.isFinite(truHao) ? truHao : 0;
    if (allowance < 0) {
      return { error: "Trừ hao đầu cuồn không được âm." };
    }
    const available = tongMet - allowance;
    if (available <= 0) {
      return { error: "Trừ hao phải nhỏ hơn Tổng số mét." };
    }

    const parsedCustoms = [];
    let customCount = 0;

    for (let i = 0; i < soLanCat; i++) {
      const raw = String(customCutsRaw[i] ?? "").trim();
      if (!raw) {
        parsedCustoms.push(null);
      } else {
        const val = parseExpr(raw);
        if (!Number.isFinite(val) || val < 0) {
          return { error: `Số mét tùy chỉnh Lần ${i + 1} không hợp lệ.` };
        }
        if (val === 0) {
          parsedCustoms.push(null);
        } else {
          parsedCustoms.push(val);
          customCount++;
        }
      }
    }

    const avgLength = available / soLanCat;
    const cuts = [];
    let cum = 0;
    for (let i = 0; i < soLanCat; i++) {
      const isCustom = parsedCustoms[i] !== null;
      const len = isCustom ? parsedCustoms[i] : avgLength;
      const startCum = cum;
      cum += len;
      cuts.push({
        index: i + 1,
        label: `Lần ${i + 1}`,
        length: len,
        startCum,
        endCum: cum,
        isCustom,
      });
    }

    return {
      tongMet,
      soLanCat,
      truHao: allowance,
      available,
      avgLength,
      customCount,
      totalPlanned: cum,
      cuts,
      warning: "",
      error: null,
    };
  }

  function evaluateRow(row) {
    const dauCuonStr = String(row.dauCuon ?? "").trim();
    if (!dauCuonStr) {
      return { status: "empty" };
    }

    const dauCuon = parseExpr(dauCuonStr);
    if (!Number.isFinite(dauCuon)) {
      return { status: "error", error: "Số mét đầu cuồn không hợp lệ." };
    }
    if (dauCuon < 0) {
      return { status: "error", error: "Số mét đầu cuồn không được âm." };
    }

    const maCuon = row.useCustomRoll && row.maCuon.trim() ? row.maCuon.trim() : state.config.maCuon.trim();
    const tongMetRaw = row.useCustomRoll && row.tongMet.trim() ? row.tongMet : state.config.tongMet;
    const soLanCatRaw =
      row.useCustomRoll && row.soLanCat.trim() ? row.soLanCat : state.config.soLanCat;
    const truHaoRaw = row.useCustomRoll && row.truHao.trim() ? row.truHao : state.config.truHao;

    const tongMet = parseExpr(tongMetRaw);
    const soLanCat = clampInt(soLanCatRaw, MIN_CUTS, MAX_CUTS, NaN);
    const truHao = truHaoRaw.trim() === "" ? 0 : parseExpr(truHaoRaw);
    const customCuts = row.useCustomRoll ? [] : state.config.customCuts;

    const plan = buildCutPlan(tongMet, soLanCat, truHao, customCuts);
    if (plan.error) {
      return { status: "error", error: plan.error };
    }

    if (dauCuon > tongMet) {
      return {
        status: "error",
        error: `Đầu cuồn (${fmt(dauCuon)}m) lớn hơn Tổng số mét (${fmt(tongMet)}m).`,
      };
    }

    const sauSC = tongMet - dauCuon;
    const lastCut = plan.cuts[plan.cuts.length - 1];

    if (plan.truHao > 0 && sauSC > plan.available + 0.01) {
      return {
        status: "error",
        error: `Sau SC (${fmt(sauSC)}m) vượt mức khả dụng ${fmt(plan.available)}m (nằm trong phần trừ hao).`,
      };
    }

    if (plan.customCount === 0 && sauSC > lastCut.endCum + 0.01) {
      return {
        status: "error",
        error: `Sau SC (${fmt(sauSC)}m) vượt tổng ${fmt(lastCut.endCum)}m.`,
      };
    }

    let matchedCut = lastCut;
    for (const cut of plan.cuts) {
      if (sauSC <= cut.endCum + 1e-6) {
        matchedCut = cut;
        break;
      }
    }

    const viTriLoi = Math.max(0, sauSC - matchedCut.startCum);
    const ghiChu = formatNote(row.sideType, row.noteVal);
    const maCuonText = maCuon || "(chưa mã)";
    const reportText = `Cuồn ${maCuonText} (${fmt(tongMet, 0)}m) ${matchedCut.label} SC : ${fmt(viTriLoi, 1)}m${
      ghiChu ? ` , ${ghiChu}` : ""
    }`;

    return {
      status: "valid",
      dauCuon,
      tongMet,
      soLanCat,
      truHao,
      avgLength: plan.avgLength,
      sauSC,
      maCuon,
      lanCat: matchedCut.label,
      viTriLoi,
      ghiChu,
      reportText,
      customCutsUsed:
        !row.useCustomRoll && plan.customCount > 0
          ? plan.cuts.map((c) => `${c.label}:${fmt(c.length, 0)}`).join(", ")
          : "",
    };
  }

  // DOM Elements
  const el = {
    lblStatus: document.getElementById("lblStatus"),
    btnHistory: document.getElementById("btnHistory"),
    btnFillSample: document.getElementById("btnFillSample"),

    inpMaCuon: document.getElementById("inpMaCuon"),
    inpTongMet: document.getElementById("inpTongMet"),
    inpSoLanCat: document.getElementById("inpSoLanCat"),
    inpTruHao: document.getElementById("inpTruHao"),
    rollSummaryBar: document.getElementById("rollSummaryBar"),

    customCutsDetails: document.getElementById("customCutsDetails"),
    customCutsBadge: document.getElementById("customCutsBadge"),
    customCutsGrid: document.getElementById("customCutsGrid"),
    btnClearCustom: document.getElementById("btnClearCustom"),

    btnAddRow: document.getElementById("btnAddRow"),
    btnAdd3Rows: document.getElementById("btnAdd3Rows"),
    rowsContainer: document.getElementById("rowsContainer"),

    btnSaveAll: document.getElementById("btnSaveAll"),
    btnResetRows: document.getElementById("btnResetRows"),
    btnCopyLatest: document.getElementById("btnCopyLatest"),

    historyModal: document.getElementById("historyModal"),
    historyStats: document.getElementById("historyStats"),
    inpSearchHistory: document.getElementById("inpSearchHistory"),
    btnCopyHistoryText: document.getElementById("btnCopyHistoryText"),
    btnClearHistory: document.getElementById("btnClearHistory"),
    btnCloseHistory: document.getElementById("btnCloseHistory"),
    historyList: document.getElementById("historyList"),

    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  function showToast(msg, bg = "#1e293b") {
    el.toast.textContent = msg;
    el.toast.style.background = bg;
    el.toast.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2200);
  }

  async function copyText(text, okMsg = "Đã sao chép") {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okMsg, "#0b5ed7");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast(okMsg, "#0b5ed7");
    }
  }

  function getGlobalPlan() {
    const tongMet = parseExpr(state.config.tongMet);
    const soLanCat = clampInt(state.config.soLanCat, MIN_CUTS, MAX_CUTS, NaN);
    const truHao = state.config.truHao.trim() === "" ? 0 : parseExpr(state.config.truHao);
    return buildCutPlan(tongMet, soLanCat, truHao, state.config.customCuts);
  }

  function renderRollSummaryAndCustomMeta() {
    const plan = getGlobalPlan();

    if (plan.error) {
      el.rollSummaryBar.className = "roll-summary-bar error";
      el.rollSummaryBar.textContent = plan.error;
      el.customCutsBadge.textContent = "Chưa hợp lệ";
      el.customCutsBadge.classList.remove("active");
      return;
    }

    el.rollSummaryBar.className = plan.warning ? "roll-summary-bar error" : "roll-summary-bar ok";
    el.rollSummaryBar.innerHTML = "";
    const spans = [
      `Tổng: ${fmt(plan.tongMet, 0)} m`,
      `Khả dụng: ${fmt(plan.available, 0)} m`,
      `TB/lần: ${fmt(plan.avgLength, 1)} m`,
    ];
    if (plan.customCount > 0 && Math.abs(plan.totalPlanned - plan.available) > 0.5) {
      spans.push(`Tổng tùy chỉnh: ${fmt(plan.totalPlanned, 0)} m`);
    }
    spans.forEach((txt) => {
      const s = document.createElement("span");
      s.textContent = txt;
      el.rollSummaryBar.appendChild(s);
    });

    if (plan.customCount > 0) {
      el.customCutsBadge.textContent = `Đã tùy chỉnh ${plan.customCount}/${plan.soLanCat} lần`;
      el.customCutsBadge.classList.add("active");
    } else {
      el.customCutsBadge.textContent = "Mặc định đều";
      el.customCutsBadge.classList.remove("active");
    }

    // Update cut meta labels in-place without recreating inputs
    const metaEls = el.customCutsGrid.querySelectorAll(".cut-meta");
    plan.cuts.forEach((cut, idx) => {
      if (metaEls[idx]) {
        const tag = cut.isCustom ? "Nhập tay" : "TB";
        metaEls[idx].textContent = `${tag}: ${fmt(cut.length, 1)}m → lũy kế ${fmt(cut.endCum, 1)}m`;
      }
    });
  }

  function renderCustomCutsGrid() {
    const n = state.config.soLanCat;
    while (state.config.customCuts.length < n) state.config.customCuts.push("");
    el.customCutsGrid.innerHTML = "";

    for (let i = 0; i < n; i++) {
      const item = document.createElement("div");
      item.className = "cut-item";

      const label = document.createElement("label");
      label.setAttribute("for", `inpCustomCut_${i}`);
      label.textContent = `Lần ${i + 1} (m)`;

      const input = document.createElement("input");
      input.id = `inpCustomCut_${i}`;
      input.type = "text";
      input.inputMode = "decimal";
      input.placeholder = "Tự động";
      input.autocomplete = "off";
      input.value = state.config.customCuts[i] ?? "";

      const meta = document.createElement("div");
      meta.className = "cut-meta";

      input.addEventListener("input", () => {
        state.config.customCuts[i] = input.value;
        saveState();
        renderRollSummaryAndCustomMeta();
        refreshAllRowOutputs();
      });

      item.append(label, input, meta);
      el.customCutsGrid.appendChild(item);
    }
    renderRollSummaryAndCustomMeta();
  }

  function updateRowOutputDOM(rowEl, row) {
    const res = evaluateRow(row);
    const outBox = rowEl.querySelector(".row-result");
    rowEl.classList.remove("valid", "has-error");

    if (res.status === "empty") {
      outBox.className = "row-result";
      outBox.textContent = "Nhập Số mét đầu cuồn để tự tính vị trí lỗi...";
      return res;
    }

    if (res.status === "error") {
      rowEl.classList.add("has-error");
      outBox.className = "row-result err";
      outBox.textContent = res.error;
      return res;
    }

    rowEl.classList.add("valid");
    outBox.className = "row-result ok";
    outBox.innerHTML = "";

    const metrics = document.createElement("div");
    metrics.className = "row-metrics";

    const cutBadge = document.createElement("span");
    cutBadge.className = "cut-badge";
    cutBadge.textContent = res.lanCat;

    const posBadge = document.createElement("span");
    posBadge.className = "pos-badge";
    posBadge.textContent = `Lỗi tại: ${fmt(res.viTriLoi, 1)} m`;

    const sauSc = document.createElement("span");
    sauSc.className = "sau-sc-text";
    sauSc.textContent = `(Sau SC: ${fmt(res.sauSC, 1)} m)`;

    metrics.append(cutBadge, posBadge, sauSc);

    const reportLine = document.createElement("div");
    reportLine.className = "report-line";

    const reportTextSpan = document.createElement("span");
    reportTextSpan.textContent = res.reportText;

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn-copy-one";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", () => copyText(res.reportText, "Đã sao chép dòng"));

    reportLine.append(reportTextSpan, copyBtn);
    outBox.append(metrics, reportLine);
    return res;
  }

  function refreshAllRowOutputs() {
    let validCount = 0;
    const rowEls = el.rowsContainer.querySelectorAll(".defect-row");
    rowEls.forEach((rowEl, idx) => {
      const row = state.rows[idx];
      if (!row) return;
      const res = updateRowOutputDOM(rowEl, row);
      if (res.status === "valid") validCount++;
    });

    el.btnSaveAll.textContent =
      validCount > 0 ? `LƯU VÀO NHẬT KÝ (${validCount} dòng)` : "LƯU VÀO NHẬT KÝ";
    el.btnSaveAll.disabled = validCount === 0;
  }

  function createRowElement(row, index) {
    const card = document.createElement("div");
    card.className = "defect-row";
    card.dataset.rowId = String(row.id);

    // Top bar
    const topBar = document.createElement("div");
    topBar.className = "row-top-bar";

    const idxGroup = document.createElement("div");
    idxGroup.className = "row-index-group";
    const idxBadge = document.createElement("span");
    idxBadge.className = "row-index";
    idxBadge.textContent = `#${index + 1}`;
    idxGroup.appendChild(idxBadge);

    const controlsRight = document.createElement("div");
    controlsRight.className = "row-controls-right";

    const toggleCustomBtn = document.createElement("button");
    toggleCustomBtn.type = "button";
    toggleCustomBtn.className = `btn-row-toggle${row.useCustomRoll ? " active" : ""}`;
    toggleCustomBtn.textContent = row.useCustomRoll ? "Đang dùng cuộn riêng" : "Cuộn riêng";

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-row-del";
    delBtn.title = "Xóa dòng này";
    delBtn.textContent = "×";

    controlsRight.append(toggleCustomBtn, delBtn);
    topBar.append(idxGroup, controlsRight);

    // Main inputs
    const inputsGrid = document.createElement("div");
    inputsGrid.className = "row-inputs";

    const dauCuonField = document.createElement("div");
    dauCuonField.className = "field field-dau-cuon";
    const dauCuonLabel = document.createElement("label");
    dauCuonLabel.textContent = "Số mét đầu cuồn (m)";
    const dauCuonInput = document.createElement("input");
    dauCuonInput.type = "text";
    dauCuonInput.inputMode = "decimal";
    dauCuonInput.placeholder = "VD: 33509";
    dauCuonInput.autocomplete = "off";
    dauCuonInput.value = row.dauCuon;
    dauCuonField.append(dauCuonLabel, dauCuonInput);

    const noteGroup = document.createElement("div");
    noteGroup.className = "note-input-group";
    const noteLabel = document.createElement("label");
    noteLabel.textContent = "Vị trí ngang (mm)";

    const noteRow = document.createElement("div");
    noteRow.className = "note-row";

    const sidePills = document.createElement("div");
    sidePills.className = "side-pills";
    const sideOptions = [
      { key: "TĐ", label: "TĐ" },
      { key: "TT", label: "TT" },
    ];

    const noteInput = document.createElement("input");
    noteInput.type = "text";
    noteInput.className = "note-val-input";
    noteInput.inputMode = "decimal";
    noteInput.autocomplete = "off";

    const syncNoteInputMode = () => {
      const side = row.sideType === "TT" ? "TT" : "TĐ";
      noteInput.placeholder = `Số mm (${side})`;
    };
    syncNoteInputMode();
    noteInput.value = row.noteVal;

    sideOptions.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const activeSide = row.sideType === "TT" ? "TT" : "TĐ";
      btn.className = `side-pill${activeSide === opt.key ? " active" : ""}`;
      btn.textContent = opt.label;
      btn.addEventListener("click", () => {
        row.sideType = opt.key;
        sidePills.querySelectorAll(".side-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        syncNoteInputMode();
        saveState();
        refreshAllRowOutputs();
      });
      sidePills.appendChild(btn);
    });

    noteRow.append(sidePills, noteInput);
    noteGroup.append(noteLabel, noteRow);
    inputsGrid.append(dauCuonField, noteGroup);

    // Optional per-row roll override
    const overrideBox = document.createElement("div");
    overrideBox.className = `row-override-box${row.useCustomRoll ? "" : " hidden"}`;

    const mkOverrideField = (lblText, prop, placeholder, mode = "text") => {
      const f = document.createElement("div");
      f.className = "field";
      const l = document.createElement("label");
      l.textContent = lblText;
      const inp = document.createElement("input");
      inp.type = "text";
      inp.inputMode = mode;
      inp.placeholder = placeholder;
      inp.value = row[prop];
      inp.addEventListener("input", () => {
        row[prop] = inp.value;
        saveState();
        refreshAllRowOutputs();
      });
      f.append(l, inp);
      return f;
    };

    overrideBox.append(
      mkOverrideField("Mã cuồn riêng", "maCuon", "Theo cuộn chung"),
      mkOverrideField("Tổng mét riêng", "tongMet", "Theo cuộn chung"),
      mkOverrideField("Số lần cắt riêng", "soLanCat", "Theo cuộn chung", "numeric")
    );

    // Output bar
    const resultDiv = document.createElement("div");
    resultDiv.className = "row-result";

    // Events
    dauCuonInput.addEventListener("input", () => {
      row.dauCuon = dauCuonInput.value;
      saveState();
      refreshAllRowOutputs();
    });

    dauCuonInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const allInputs = Array.from(el.rowsContainer.querySelectorAll(".field-dau-cuon input"));
        const pos = allInputs.indexOf(dauCuonInput);
        if (pos >= 0 && pos < allInputs.length - 1) {
          allInputs[pos + 1].focus();
          allInputs[pos + 1].select();
        } else if (row.dauCuon.trim() !== "") {
          addRows(1, true);
        }
      }
    });

    noteInput.addEventListener("input", () => {
      row.noteVal = noteInput.value;
      saveState();
      refreshAllRowOutputs();
    });

    toggleCustomBtn.addEventListener("click", () => {
      row.useCustomRoll = !row.useCustomRoll;
      toggleCustomBtn.classList.toggle("active", row.useCustomRoll);
      toggleCustomBtn.textContent = row.useCustomRoll ? "Đang dùng cuộn riêng" : "Cuộn riêng";
      overrideBox.classList.toggle("hidden", !row.useCustomRoll);
      saveState();
      refreshAllRowOutputs();
    });

    delBtn.addEventListener("click", () => {
      if (state.rows.length <= 1) {
        row.dauCuon = "";
        row.noteVal = "";
        row.useCustomRoll = false;
        row.maCuon = "";
        row.tongMet = "";
        row.soLanCat = "";
        row.truHao = "";
        saveState();
        renderRows();
        return;
      }
      const idx = state.rows.findIndex((r) => r.id === row.id);
      if (idx !== -1) {
        state.rows.splice(idx, 1);
        saveState();
        renderRows();
      }
    });

    card.append(topBar, inputsGrid, overrideBox, resultDiv);
    return card;
  }

  function renderRows() {
    el.rowsContainer.innerHTML = "";
    state.rows.forEach((row, idx) => {
      el.rowsContainer.appendChild(createRowElement(row, idx));
    });
    refreshAllRowOutputs();
  }

  function addRows(count, focusFirstNew = false) {
    const startIdx = state.rows.length;
    for (let i = 0; i < count; i++) {
      state.rows.push(makeEmptyRow());
    }
    saveState();
    renderRows();
    if (focusFirstNew) {
      const inputs = el.rowsContainer.querySelectorAll(".field-dau-cuon input");
      if (inputs[startIdx]) inputs[startIdx].focus();
    }
  }

  function getLatestRollItems() {
    if (state.history.length === 0) return { maCuon: "", items: [] };

    // Pick the newest saved entry (highest createdAtMs; ties keep top-most sorted roll)
    let latestItem = state.history[0];
    let maxMs = Number(latestItem.createdAtMs ?? 0);
    for (let i = 1; i < state.history.length; i++) {
      const ms = Number(state.history[i].createdAtMs ?? 0);
      if (ms > maxMs) {
        maxMs = ms;
        latestItem = state.history[i];
      }
    }

    const latestCode = String(latestItem.maCuon ?? "").trim();
    const items = latestCode
      ? state.history.filter((h) => String(h.maCuon ?? "").trim() === latestCode)
      : state.history.filter(
          (h) =>
            String(h.maCuon ?? "").trim() === "" &&
            h.createdAt === latestItem.createdAt
        );

    return { maCuon: latestCode, items };
  }

  function updateHistoryBadge() {
    el.btnHistory.textContent = `Nhật ký (${state.history.length})`;
    const { maCuon, items } = getLatestRollItems();
    if (items.length === 0) {
      el.btnCopyLatest.textContent = "COPY BÁO CÁO (0)";
    } else if (maCuon) {
      el.btnCopyLatest.textContent = `COPY BÁO CÁO (Cuồn ${maCuon} • ${items.length})`;
    } else {
      el.btnCopyLatest.textContent = `COPY BÁO CÁO (Mới nhất • ${items.length})`;
    }
  }

  function incrementMaCuon() {
    const rawCode = String(state.config.maCuon ?? "").trim();
    if (!/^\d+$/.test(rawCode)) return "";
    const nextCode = String(parseInt(rawCode, 10) + 1);
    state.config.maCuon = nextCode;
    el.inpMaCuon.value = nextCode;
    return nextCode;
  }

  function saveAllValidRows() {
    const validResults = [];
    let hasError = false;
    state.rows.forEach((row) => {
      const res = evaluateRow(row);
      if (res.status === "valid") validResults.push(res);
      else if (res.status === "error") hasError = true;
    });

    if (validResults.length === 0) {
      showToast(
        hasError
          ? "Có dòng chưa hợp lệ, vui lòng kiểm tra lại!"
          : "Chưa có dữ liệu hợp lệ để lưu!",
        "#b91c1c"
      );
      return;
    }

    const nowMs = Date.now();
    const timestamp = formatDateTime(new Date(nowMs));
    for (let i = validResults.length - 1; i >= 0; i--) {
      const r = validResults[i];
      state.history.unshift({
        id: `${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
        dauCuon: r.dauCuon,
        tongMet: r.tongMet,
        soLanCat: r.soLanCat,
        truHao: r.truHao,
        avgLength: Number(r.avgLength.toFixed(2)),
        sauSC: r.sauSC,
        maCuon: r.maCuon,
        lanCat: r.lanCat,
        viTriLoi: Number(r.viTriLoi.toFixed(2)),
        ghiChu: r.ghiChu,
        customCutsUsed: r.customCutsUsed,
        reportText: r.reportText,
        createdAt: timestamp,
        createdAtMs: nowMs,
      });
    }

    sortHistoryEntries(state.history);
    if (state.history.length > MAX_HISTORY) {
      state.history.length = MAX_HISTORY;
    }

    const nextCode = incrementMaCuon();
    state.rows = [makeEmptyRow(), makeEmptyRow(), makeEmptyRow()];
    saveState();
    renderRows();
    updateHistoryBadge();

    const firstInput = el.rowsContainer.querySelector(".field-dau-cuon input");
    if (firstInput) firstInput.focus();

    const codeNote = nextCode ? ` • Mã cuồn → ${nextCode}` : "";
    showToast(`Đã lưu ${validResults.length} dòng vào nhật ký!${codeNote}`, "#15803d");
  }

  function resetInputRows() {
    state.rows = [makeEmptyRow(), makeEmptyRow(), makeEmptyRow()];
    saveState();
    renderRows();
    const firstInput = el.rowsContainer.querySelector(".field-dau-cuon input");
    if (firstInput) firstInput.focus();
    showToast("Đã xóa trắng các dòng nhập");
  }

  function copyLatestRollReports() {
    const { maCuon, items } = getLatestRollItems();
    if (items.length === 0) {
      showToast("Nhật ký đang trống, chưa có báo cáo!", "#b91c1c");
      return;
    }
    const label = maCuon ? `Cuồn ${maCuon}` : "cuồn mới nhất";
    copyText(
      items.map((h) => h.reportText).join("\n"),
      `Đã copy ${items.length} dòng báo cáo (${label})`
    );
  }

  function copyHistoryReports(list = state.history) {
    if (list.length === 0) {
      showToast("Nhật ký đang trống, chưa có báo cáo!", "#b91c1c");
      return;
    }
    copyText(
      list.map((h) => h.reportText).join("\n"),
      `Đã copy ${list.length} dòng báo cáo từ nhật ký`
    );
  }

  function fillSampleData() {
    state.config.maCuon = "256";
    state.config.tongMet = "40500";
    state.config.soLanCat = 5;
    state.config.truHao = "0";
    state.config.customCuts = ["", "", "", "", ""];

    state.rows = [
      makeEmptyRow({ dauCuon: "21440", sideType: "TĐ", noteVal: "18" }),
      makeEmptyRow({ dauCuon: "19508", sideType: "TT", noteVal: "1625" }),
      makeEmptyRow({ dauCuon: "15688", sideType: "TĐ", noteVal: "873" }),
    ];

    syncConfigInputsFromState();
    renderCustomCutsGrid();
    renderRows();
    saveState();
    showToast("Đã nạp dữ liệu mẫu (cuộn 256, 3 dòng lỗi)", "#0b5ed7");
  }

  function getFilteredHistory() {
    const q = el.inpSearchHistory.value.trim().toLowerCase();
    if (!q) return state.history;
    return state.history.filter((item) => {
      const hay = `${item.maCuon} ${item.lanCat} ${item.ghiChu} ${item.reportText} ${item.createdAt}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function renderHistory() {
    const list = getFilteredHistory();
    el.historyStats.textContent =
      list.length === state.history.length
        ? `${state.history.length} bản ghi`
        : `${list.length}/${state.history.length} bản ghi`;

    el.historyList.innerHTML = "";
    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "history-empty";
      empty.textContent =
        state.history.length === 0
          ? "Chưa có dữ liệu nào trong nhật ký."
          : "Không tìm thấy bản ghi phù hợp.";
      el.historyList.appendChild(empty);
      return;
    }

    list.forEach((item) => {
      const card = document.createElement("div");
      card.className = "history-item";

      const info = document.createElement("div");
      const summary = document.createElement("div");
      summary.className = "history-summary";
      summary.textContent = item.reportText;

      const meta = document.createElement("div");
      meta.className = "history-meta";
      const customNote = item.customCutsUsed ? ` • Tùy chỉnh: [${item.customCutsUsed}]` : "";
      const truHaoNote = item.truHao > 0 ? ` • Trừ hao: ${fmt(item.truHao)}m` : "";
      meta.textContent = `Đầu cuồn: ${fmt(item.dauCuon)}m | Sau SC: ${fmt(item.sauSC)}m | ${item.soLanCat} lần (TB ${fmt(
        item.avgLength,
        1
      )}m)${truHaoNote}${customNote} • ${item.createdAt}`;

      info.append(summary, meta);

      const actions = document.createElement("div");
      actions.className = "history-item-actions";

      const copyOne = document.createElement("button");
      copyOne.type = "button";
      copyOne.className = "icon-action";
      copyOne.textContent = "Copy";
      copyOne.addEventListener("click", () => copyText(item.reportText));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-action danger";
      delBtn.textContent = "Xóa";
      delBtn.addEventListener("click", () => {
        const idx = state.history.findIndex((h) => h.id === item.id);
        if (idx !== -1) {
          state.history.splice(idx, 1);
          saveState();
          updateHistoryBadge();
          renderHistory();
        }
      });

      actions.append(copyOne, delBtn);
      card.append(info, actions);
      el.historyList.appendChild(card);
    });
  }

  function syncConfigInputsFromState() {
    el.inpMaCuon.value = state.config.maCuon;
    el.inpTongMet.value = state.config.tongMet;
    el.inpSoLanCat.value = String(state.config.soLanCat);
    el.inpTruHao.value = state.config.truHao;
  }

  function updateNetworkStatus() {
    if (navigator.onLine) {
      el.lblStatus.textContent = "Online";
      el.lblStatus.classList.remove("offline");
    } else {
      el.lblStatus.textContent = "Offline";
      el.lblStatus.classList.add("offline");
    }
  }

  // Initialize UI
  syncConfigInputsFromState();
  renderCustomCutsGrid();
  renderRows();
  updateHistoryBadge();
  updateNetworkStatus();

  // Bind Config Events
  el.inpMaCuon.addEventListener("input", () => {
    state.config.maCuon = el.inpMaCuon.value;
    saveState();
    refreshAllRowOutputs();
  });

  el.inpTongMet.addEventListener("input", () => {
    state.config.tongMet = el.inpTongMet.value;
    saveState();
    renderRollSummaryAndCustomMeta();
    refreshAllRowOutputs();
  });

  el.inpTruHao.addEventListener("input", () => {
    state.config.truHao = el.inpTruHao.value;
    saveState();
    renderRollSummaryAndCustomMeta();
    refreshAllRowOutputs();
  });

  el.inpSoLanCat.addEventListener("input", () => {
    const val = parseInt(el.inpSoLanCat.value, 10);
    if (Number.isFinite(val) && val >= MIN_CUTS && val <= MAX_CUTS) {
      state.config.soLanCat = val;
      state.config.customCuts = state.config.customCuts.slice(0, val);
      while (state.config.customCuts.length < val) state.config.customCuts.push("");
      saveState();
      renderCustomCutsGrid();
      refreshAllRowOutputs();
    } else {
      renderRollSummaryAndCustomMeta();
    }
  });

  el.btnClearCustom.addEventListener("click", () => {
    state.config.customCuts = Array(state.config.soLanCat).fill("");
    saveState();
    renderCustomCutsGrid();
    refreshAllRowOutputs();
    showToast("Đã xóa các ô tùy chỉnh từng lần");
  });

  el.btnFillSample.addEventListener("click", fillSampleData);
  el.btnAddRow.addEventListener("click", () => addRows(1, true));
  el.btnAdd3Rows.addEventListener("click", () => addRows(3, true));

  el.btnSaveAll.addEventListener("click", saveAllValidRows);
  el.btnResetRows.addEventListener("click", resetInputRows);
  el.btnCopyLatest.addEventListener("click", copyLatestRollReports);

  // History Modal Events
  el.btnHistory.addEventListener("click", () => {
    renderHistory();
    el.historyModal.classList.remove("hidden");
  });

  el.btnCloseHistory.addEventListener("click", () => {
    el.historyModal.classList.add("hidden");
  });

  el.historyModal.addEventListener("click", (e) => {
    if (e.target === el.historyModal) el.historyModal.classList.add("hidden");
  });

  el.inpSearchHistory.addEventListener("input", renderHistory);

  el.btnCopyHistoryText.addEventListener("click", () => {
    copyHistoryReports(getFilteredHistory());
  });

  el.btnClearHistory.addEventListener("click", () => {
    if (state.history.length === 0) return;
    if (!window.confirm(`Xóa toàn bộ ${state.history.length} bản ghi trong nhật ký?`)) return;
    state.history = [];
    saveState();
    updateHistoryBadge();
    renderHistory();
    showToast("Đã xóa toàn bộ nhật ký");
  });

  window.addEventListener("online", updateNetworkStatus);
  window.addEventListener("offline", updateNetworkStatus);

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // Ignore registration errors
      });
    });
  }
})();
