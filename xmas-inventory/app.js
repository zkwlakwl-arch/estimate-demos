import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getDatabase, ref, onValue, update, set, remove, query, orderByChild
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

/* ------------------------------------------------------------------
   Firebase (project: gasik-christmas-inventory, RTDB asia-southeast1)
   ------------------------------------------------------------------ */
const firebaseConfig = {
  apiKey: "AIzaSyBLjlOUZ3sjlrrbBRihs0vHFiyhUZk7pg4",
  authDomain: "gasik-christmas-inventory.firebaseapp.com",
  databaseURL: "https://gasik-christmas-inventory-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "gasik-christmas-inventory",
  storageBucket: "gasik-christmas-inventory.firebasestorage.app",
  messagingSenderId: "198341659720",
  appId: "1:198341659720:web:0840663b3755760e4c1c7d"
};
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

/* ------------------------------------------------------------------
   품목 정의 — PDF 원문 20개, 순서 그대로
   target = 상태 판정 기준(가이드라인) 수량, 단위는 unit
   ------------------------------------------------------------------ */
const ITEMS = [
  { id: "dalia",       name: "딸리아뗄레", guideline: "3묶음",                        unit: "묶음", target: 3,    hint: "" },
  { id: "spaghetti",   name: "스파게티",   guideline: "2묶음",                        unit: "묶음", target: 2,    hint: "" },
  { id: "casserece",   name: "카세레체",   guideline: "2묶음",                        unit: "묶음", target: 2,    hint: "" },
  { id: "fakeri",      name: "파케리",     guideline: "3묶음",                        unit: "묶음", target: 3,    hint: "" },
  { id: "potato",      name: "감자",       guideline: "3박스",                        unit: "박스", target: 3,    hint: "" },
  { id: "cabbage",     name: "양배추",     guideline: "4박스",                        unit: "박스", target: 4,    hint: "" },
  { id: "mackerel",    name: "고등어",     guideline: "2박스 (18-20개)",              unit: "박스", target: 2,    hint: "18~20개" },
  { id: "shrimp",      name: "새우",       guideline: "예비 1박스 (쓰고있는거 제외)",  unit: "박스", target: 1,    hint: "쓰고 있는 것 제외" },
  { id: "onionchop",   name: "양파찹",     guideline: "3통",                          unit: "통",   target: 3,    hint: "" },
  { id: "meatball",    name: "미트볼",     guideline: "예비 20개",                    unit: "개",   target: 20,   hint: "" },
  { id: "mash",        name: "매쉬",       guideline: "예비 1박스 (쓰고있는거 제외)",  unit: "박스", target: 1,    hint: "쓰고 있는 것 제외" },
  { id: "mushroom",    name: "버섯",       guideline: "2kg (24일, 25일 각각 2kg 총 4kg)", unit: "kg", target: 4, hint: "다 팔릴 시 솔드아웃" },
  { id: "chickenbreast", name: "닭가슴살", guideline: "예비 4kg (2박스)",              unit: "kg",   target: 4,    hint: "2박스" },
  { id: "chicken",     name: "치킨",       guideline: "예비 12-14개 (2박스)",          unit: "개",   target: 12,   hint: "12~14개 · 2박스" },
  { id: "toso",        name: "토쏘",       guideline: "현상태유지",                    unit: "개",   target: null, hint: "현상태 유지" },
  { id: "chimichuri",  name: "치미추리",   guideline: "예비 1개",                      unit: "개",   target: 1,    hint: "" },
  { id: "moksal",      name: "목살",       guideline: "28-30개",                       unit: "개",   target: 28,   hint: "28~30개" },
  { id: "buchae",      name: "부채",       guideline: "8덩이 (48개 예상)",             unit: "덩이", target: 8,    hint: "48개 예상" },
  { id: "tomatoragu",  name: "토마토라구", guideline: "5-6개",                         unit: "개",   target: 5,    hint: "5~6개" },
  { id: "whiteragu",   name: "화이트라구", guideline: "12개",                           unit: "개",   target: 12,   hint: "" }
];

/* ------------------------------------------------------------------
   상태
   ------------------------------------------------------------------ */
const state = {
  items: {},          // id -> { qty, memo, updatedBy, updatedAt }
  notes: {},          // key -> { text, type, by, at, done, doneBy, doneAt }
  notice: null,       // { text, by, at }
  filter: "all",
  search: "",
  noteType: "handover",
  ready: false
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

let serverOffset = 0;
const now = () => Date.now() + serverOffset;
const clipIcon = "📋";

/* ------------------------------------------------------------------
   이름 (localStorage)
   ------------------------------------------------------------------ */
const NAME_KEY = "xmas.inventory.name";
let myName = (localStorage.getItem(NAME_KEY) || "").trim();
function setMyName(v) {
  myName = (v || "").trim().slice(0, 12);
  if (myName) localStorage.setItem(NAME_KEY, myName);
  else localStorage.removeItem(NAME_KEY);
  paintName();
}
function paintName() {
  const btn = $("#meBtn");
  btn.textContent = myName ? myName : "이름 설정";
  btn.title = myName ? "이름 바꾸기" : "이름 설정";
  $("#noteWriter").textContent = "작성자: " + (myName || "이름 설정 필요");
}

/* ------------------------------------------------------------------
   시간 표기
   ------------------------------------------------------------------ */
function fmtTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const t = new Date(now());
  const hm = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  if (d.toDateString() === t.toDateString()) return hm;
  return (d.getMonth() + 1) + "/" + d.getDate() + " " + hm;
}
function fmtRel(ts) {
  if (!ts) return "";
  const diff = Math.max(0, now() - ts);
  if (diff < 60e3) return "방금";
  if (diff < 3600e3) return Math.floor(diff / 60e3) + "분 전";
  if (diff < 86400e3) return Math.floor(diff / 3600e3) + "시간 전";
  return fmtTime(ts);
}

/* ------------------------------------------------------------------
   상태 판정
   ------------------------------------------------------------------ */
function statusOf(item, data) {
  const qty = data && data.qty;
  if (qty === undefined || qty === null || qty === "") return "unknown";
  const n = Number(qty);
  if (!Number.isFinite(n)) return "unknown";
  if (n <= 0) return "out";
  if (item.target === null || item.target === undefined) return "ok";
  return n < item.target ? "low" : "ok";
}
const STATUS_LABEL = { ok: "충분", low: "부족", out: "품절", unknown: "미확인" };

/* ------------------------------------------------------------------
   Firebase 연결 상태
   ------------------------------------------------------------------ */
onValue(ref(db, ".info/serverTimeOffset"), (s) => { serverOffset = s.val() || 0; });
onValue(ref(db, ".info/connected"), (s) => {
  const on = s.val() === true;
  const box = $("#sync");
  box.dataset.state = on ? "online" : "offline";
  $("#syncText").textContent = on ? "실시간 동기화 중" : "오프라인 · 재연결 중";
});
$("#sync").dataset.state = "connecting";

/* ------------------------------------------------------------------
   데이터 구독
   ------------------------------------------------------------------ */
let seeded = false;

onValue(ref(db, "items"), (snap) => {
  const val = snap.val();
  if (!val) {
    if (!seeded) { seeded = true; seedItems(); }
    return;
  }
  state.items = val;
  // 혹시 품목이 빠져 있으면 정의된 품목만 보충 (편집값은 건드리지 않음)
  ensureDefinition();
  buildRows();
  renderAll();
});

onValue(ref(db, "notes"), (snap) => {
  state.notes = snap.val() || {};
  renderNotes();
  renderCounts();
  renderUpdated();
});

onValue(ref(db, "meta"), (snap) => {
  const val = snap.val() || {};
  state.notice = val.notice || null;
  renderNotice();
  renderUpdated();
});

async function seedItems() {
  const seed = {};
  for (const it of ITEMS) {
    seed[it.id] = { name: it.name, guideline: it.guideline, unit: it.unit, target: it.target, hint: it.hint, order: ITEMS.indexOf(it) + 1 };
  }
  try { await update(ref(db, "items"), seed); } catch (e) { console.error(e); }
}

async function ensureDefinition() {
  const patch = {};
  ITEMS.forEach((it, i) => {
    const cur = state.items[it.id];
    if (!cur || cur.name !== it.name) {
      patch[it.id + "/name"] = it.name;
      patch[it.id + "/guideline"] = it.guideline;
      patch[it.id + "/unit"] = it.unit;
      patch[it.id + "/target"] = it.target;
      patch[it.id + "/hint"] = it.hint;
      patch[it.id + "/order"] = i + 1;
    }
  });
  if (Object.keys(patch).length) { try { await update(ref(db, "items"), patch); } catch (e) { console.error(e); } }
}

/* ------------------------------------------------------------------
   품목 행 DOM (한 번 만들고 값만 갱신)
   ------------------------------------------------------------------ */
const rows = new Map();

function buildRows() {
  const list = $("#items");
  ITEMS.forEach((item, i) => {
    if (rows.has(item.id)) return;
    const li = document.createElement("li");
    li.className = "item";
    li.dataset.id = item.id;
    li.dataset.status = "unknown";

    const top = document.createElement("div");
    top.className = "item-top";
    const nameWrap = document.createElement("div");
    nameWrap.style.minWidth = "0";
    const h = document.createElement("h3");
    h.className = "item-name";
    const idx = document.createElement("span");
    idx.className = "item-idx";
    idx.textContent = String(i + 1);
    h.appendChild(idx);
    h.appendChild(document.createTextNode(item.name));
    const guide = document.createElement("p");
    guide.className = "guide";
    guide.textContent = "기준 " + item.guideline;
    nameWrap.append(h, guide);
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.dataset.s = "unknown";
    tag.textContent = "미확인";
    top.append(nameWrap, tag);

    const stepper = document.createElement("div");
    stepper.className = "stepper";
    const minus = document.createElement("button");
    minus.className = "step";
    minus.type = "button";
    minus.textContent = "−";
    minus.setAttribute("aria-label", item.name + " 수량 줄이기");
    const qtyWrap = document.createElement("div");
    qtyWrap.className = "qty-wrap";
    const qty = document.createElement("input");
    qty.className = "qty";
    qty.type = "number";
    qty.inputMode = "decimal";
    qty.step = "1";
    qty.min = "0";
    qty.placeholder = "—";
    qty.setAttribute("aria-label", item.name + " 현재 수량");
    const unit = document.createElement("span");
    unit.className = "unit";
    unit.textContent = item.unit;
    qtyWrap.append(qty, unit);
    const plus = document.createElement("button");
    plus.className = "step";
    plus.type = "button";
    plus.textContent = "+";
    plus.setAttribute("aria-label", item.name + " 수량 늘리기");
    stepper.append(minus, qtyWrap, plus);

    const memoRow = document.createElement("div");
    memoRow.className = "memo-row";
    const memo = document.createElement("input");
    memo.className = "memo";
    memo.type = "text";
    memo.maxLength = 80;
    memo.placeholder = "한 줄 메모 (예: 24일 입고)";
    memo.setAttribute("aria-label", item.name + " 메모");
    memoRow.append(memo);

    const foot = document.createElement("div");
    foot.className = "item-foot";
    const meta = document.createElement("span");
    meta.className = "foot-meta";
    const hint = document.createElement("span");
    hint.className = "foot-hint";
    hint.textContent = item.hint || "";
    foot.append(meta, hint);

    li.append(top, stepper, memoRow, foot);
    list.appendChild(li);
    rows.set(item.id, { li, tag, qty, memo, meta });

    minus.addEventListener("click", () => stepQty(item, -1));
    plus.addEventListener("click", () => stepQty(item, +1));
    qty.addEventListener("input", () => {
      const raw = qty.value.trim();
      if (raw === "") { applyQty(item, null); return; }
      const n = Number(raw);
      if (!Number.isFinite(n)) return;
      applyQty(item, Math.max(0, n));
    });
    qty.addEventListener("blur", () => { flushQty(item.id); });
    memo.addEventListener("input", () => { applyMemo(item, memo.value); });
    memo.addEventListener("blur", () => { flushMemo(item.id); });
  });
}

/* ------------------------------------------------------------------
   쓰기 (부분 업데이트 + 디바운스)
   ------------------------------------------------------------------ */
const qtyTimers = new Map();
const memoTimers = new Map();
const pendingQty = new Map();
const pendingMemo = new Map();

function stepQty(item, delta) {
  const cur = state.items[item.id]?.qty;
  const base = (cur === undefined || cur === null || cur === "") ? 0 : Number(cur);
  applyQty(item, Math.max(0, base + delta));
  flushQty(item.id);
}
function applyQty(item, n) {
  state.items[item.id] = { ...(state.items[item.id] || {}), qty: n === null ? undefined : n };
  if (n === undefined) delete state.items[item.id].qty;
  paintRow(item);
  renderCounts();
  pendingQty.set(item.id, n);
  clearTimeout(qtyTimers.get(item.id));
  qtyTimers.set(item.id, setTimeout(() => flushQty(item.id), 320));
}
function flushQty(id) {
  if (!pendingQty.has(id)) return;
  const n = pendingQty.get(id);
  pendingQty.delete(id);
  clearTimeout(qtyTimers.get(id));
  const payload = { updatedBy: myName || "익명", updatedAt: now() };
  if (n === null || n === undefined) payload.qty = null; else payload.qty = n;
  update(ref(db, "items/" + id), payload).catch((e) => { console.error("qty", e); toast("저장 실패 · 연결을 확인해 주세요"); });
  renderUpdated();
}
function applyMemo(item, text) {
  state.items[item.id] = { ...(state.items[item.id] || {}), memo: text };
  pendingMemo.set(item.id, text);
  clearTimeout(memoTimers.get(item.id));
  memoTimers.set(item.id, setTimeout(() => flushMemo(item.id), 700));
}
function flushMemo(id) {
  if (!pendingMemo.has(id)) return;
  const text = pendingMemo.get(id);
  pendingMemo.delete(id);
  clearTimeout(memoTimers.get(id));
  update(ref(db, "items/" + id), { memo: text || null, updatedBy: myName || "익명", updatedAt: now() })
    .catch((e) => { console.error("memo", e); toast("메모 저장 실패"); });
  renderUpdated();
}

/* ------------------------------------------------------------------
   렌더
   ------------------------------------------------------------------ */
function paintRow(item) {
  const r = rows.get(item.id);
  if (!r) return;
  const data = state.items[item.id] || {};
  const st = statusOf(item, data);
  r.li.dataset.status = st;
  r.tag.dataset.s = st;
  r.tag.textContent = STATUS_LABEL[st];
  const qtyVal = data.qty;
  if (document.activeElement !== r.qty) {
    r.qty.value = (qtyVal === undefined || qtyVal === null) ? "" : String(qtyVal);
  }
  if (document.activeElement !== r.memo) {
    r.memo.value = data.memo || "";
  }
  if (data.updatedAt || data.updatedBy) {
    r.meta.textContent = (data.updatedBy || "누군가") + " · " + fmtRel(data.updatedAt);
  } else {
    r.meta.textContent = "아직 확인 전";
  }
}

function renderAll() {
  for (const item of ITEMS) paintRow(item);
  applyFilter();
  renderCounts();
  renderUpdated();
  renderNotice();
  renderNotes();
  state.ready = true;
}

function passFilter(item) {
  const data = state.items[item.id] || {};
  const st = statusOf(item, data);
  const f = state.filter;
  if (f === "low" && !(st === "low")) return false;
  if (f === "ok" && st !== "ok") return false;
  if (f === "out" && st !== "out") return false;
  if (f === "unknown" && st !== "unknown") return false;
  const q = state.search.trim().toLowerCase();
  if (q && !(item.name.toLowerCase().includes(q) || (data.memo || "").toLowerCase().includes(q))) return false;
  return true;
}

function applyFilter() {
  let shown = 0;
  for (const item of ITEMS) {
    const r = rows.get(item.id);
    if (!r) continue;
    const ok = passFilter(item);
    r.li.hidden = !ok;
    if (ok) shown++;
  }
  $("#emptyMsg").hidden = shown !== 0;
  $$("#chips .chip").forEach((c) => c.classList.toggle("is-on", c.dataset.filter === state.filter));
  $$(".sum").forEach((c) => c.classList.toggle("is-on", c.dataset.filter === state.filter));
}

function renderCounts() {
  const c = { ok: 0, low: 0, out: 0, unknown: 0 };
  const onlyCount = Object.keys(state.items).length; // DB에 있는 품목
  let total = 0;
  for (const item of ITEMS) {
    if (!state.items[item.id]) continue;
    total++;
    c[statusOf(item, state.items[item.id])]++;
  }
  $("#sumAll").textContent = total;
  $("#sumLow").textContent = c.low;
  $("#sumOk").textContent = c.ok;
  $("#sumOut").textContent = c.out;
  $("#sumUnk").textContent = c.unknown;
  $("#stockCount").textContent = total;
  const open = Object.values(state.notes).filter((n) => !n.done).length;
  $("#notesCount").textContent = open;
  void onlyCount;
}

function renderUpdated() {
  let last = 0;
  for (const d of Object.values(state.items)) last = Math.max(last, d.updatedAt || 0);
  for (const n of Object.values(state.notes)) last = Math.max(last, n.at || 0);
  if (state.notice?.at) last = Math.max(last, state.notice.at);
  $("#updatedText").textContent = last ? "마지막 업데이트 " + fmtTime(last) : "마지막 업데이트 —";
}

/* ---------------------------- 공지 ---------------------------- */
function noticeEl() {
  const n = state.notice;
  if (!n || !n.text) return null;
  const box = document.createElement("div");
  box.className = "notice";
  const head = document.createElement("div");
  head.className = "notice-head";
  const label = document.createElement("span");
  label.className = "notice-label";
  label.textContent = "📌 공지";
  const meta = document.createElement("span");
  meta.className = "notice-meta";
  meta.textContent = (n.by || "") + " · " + fmtRel(n.at);
  head.append(label, meta);
  const p = document.createElement("p");
  p.textContent = n.text;
  const edit = document.createElement("button");
  edit.className = "notice-edit";
  edit.type = "button";
  edit.textContent = "수정";
  edit.addEventListener("click", openNoticeSheet);
  box.append(head, p, edit);
  return box;
}
function renderNotice() {
  const has = !!(state.notice && state.notice.text);
  const bar = $("#noticeBar");
  bar.hidden = !has;
  $("#noticeEmpty").hidden = has;
  if (state.notice && state.notice.text) {
    $("#noticeText").textContent = state.notice.text;
    $("#noticeMeta").textContent = (state.notice.by || "") + " · " + fmtRel(state.notice.at);
  }
  const slot = $("#noticeSlot");
  slot.innerHTML = "";
  const el = noticeEl();
  if (el) slot.appendChild(el);
}

/* ---------------------------- 노트 ---------------------------- */
function renderNotes() {
  const list = $("#notes");
  list.innerHTML = "";
  const entries = Object.entries(state.notes).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
  $("#notesEmpty").hidden = entries.length > 0;
  $("#notesMeta").textContent = entries.length ? entries.length + "건 · 최신 순" : "";

  for (const [key, n] of entries) {
    const li = document.createElement("li");
    li.className = "note" + (n.done ? " is-done" : "");
    li.dataset.type = n.type === "special" ? "special" : "handover";

    const head = document.createElement("div");
    head.className = "note-head";
    const type = document.createElement("span");
    type.className = "note-type";
    type.textContent = n.type === "special" ? "특이사항" : "인수인계";
    const by = document.createElement("span");
    by.className = "note-by";
    by.textContent = n.by || "익명";
    const when = document.createElement("span");
    when.textContent = fmtRel(n.at);
    head.append(type, by, when);
    if (n.done) {
      const doneTag = document.createElement("span");
      doneTag.className = "note-by";
      doneTag.style.color = "#136c43";
      doneTag.textContent = "✓ 확인 완료" + (n.doneBy ? " · " + n.doneBy : "");
      head.append(doneTag);
    }

    const p = document.createElement("p");
    p.className = "note-text";
    p.textContent = n.text;

    const actions = document.createElement("div");
    actions.className = "note-actions";
    const doneBtn = document.createElement("button");
    doneBtn.className = "mini" + (n.done ? " done-on" : "");
    doneBtn.type = "button";
    doneBtn.textContent = n.done ? "완료 취소" : "확인 완료";
    doneBtn.addEventListener("click", () => {
      update(ref(db, "notes/" + key), n.done ? { done: null, doneBy: null, doneAt: null } : { done: true, doneBy: myName || "익명", doneAt: now() })
        .catch(() => toast("변경 실패"));
    });
    const delBtn = document.createElement("button");
    delBtn.className = "mini del";
    delBtn.type = "button";
    delBtn.textContent = "삭제";
    delBtn.addEventListener("click", () => {
      if (!confirm("이 항목을 삭제할까요?")) return;
      remove(ref(db, "notes/" + key)).catch(() => toast("삭제 실패"));
    });
    actions.append(doneBtn, delBtn);

    li.append(head, p, actions);
    list.appendChild(li);
  }
}

/* ------------------------------------------------------------------
   이벤트
   ------------------------------------------------------------------ */
$("#meBtn").addEventListener("click", () => {
  $("#meInput").value = myName;
  openSheet("me");
  setTimeout(() => $("#meInput").focus(), 60);
});
$("#meSave").addEventListener("click", () => {
  setMyName($("#meInput").value);
  closeSheet("me");
  toast(myName ? myName + " 님으로 저장했습니다" : "이름을 비웠습니다");
});
$("#meInput").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#meSave").click(); });

$$("[data-close]").forEach((el) => el.addEventListener("click", () => closeSheet(el.dataset.close)));

function openSheet(name) { $("#" + name + "Sheet").hidden = false; document.body.style.overflow = "hidden"; }
function closeSheet(name) { $("#" + name + "Sheet").hidden = true; document.body.style.overflow = ""; }

function openNoticeSheet() {
  $("#noticeInput").value = state.notice?.text || "";
  openSheet("notice");
  setTimeout(() => $("#noticeInput").focus(), 60);
}
$("#noticeEdit").addEventListener("click", openNoticeSheet);
$("#noticeEmpty").addEventListener("click", openNoticeSheet);
$("#noticeSave").addEventListener("click", () => {
  const text = $("#noticeInput").value.trim();
  set(ref(db, "meta/notice"), text ? { text, by: myName || "익명", at: now() } : null)
    .then(() => { closeSheet("notice"); toast(text ? "공지를 올렸습니다" : "공지를 지웠습니다"); })
    .catch(() => toast("저장 실패"));
});

$("#noteInput").addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") $("#noteSubmit").click();
});
$$("#noteType .seg-btn").forEach((b) => b.addEventListener("click", () => {
  state.noteType = b.dataset.type;
  $$("#noteType .seg-btn").forEach((x) => x.classList.toggle("is-on", x === b));
}));
$("#noteSubmit").addEventListener("click", async () => {
  const text = $("#noteInput").value.trim();
  if (!text) { toast("내용을 적어 주세요"); return; }
  const btn = $("#noteSubmit");
  btn.disabled = true;
  try {
    const key = "n" + now().toString(36) + Math.random().toString(36).slice(2, 6);
    await set(ref(db, "notes/" + key), { text, type: state.noteType, by: myName || "익명", at: now() });
    $("#noteInput").value = "";
    toast("등록했습니다");
  } catch (e) {
    console.error(e);
    toast("등록 실패 · 연결을 확인해 주세요");
  } finally {
    btn.disabled = false;
  }
});

$("#search").addEventListener("input", (e) => { state.search = e.target.value; applyFilter(); });

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-filter]");
  if (!el) return;
  state.filter = el.dataset.filter;
  applyFilter();
  if (el.classList.contains("sum")) window.scrollTo({ top: 0, behavior: "smooth" });
});

$$(".tab").forEach((t) => t.addEventListener("click", () => {
  $$(".tab").forEach((x) => { x.classList.toggle("is-on", x === t); x.setAttribute("aria-selected", x === t ? "true" : "false"); });
  $$(".panel").forEach((p) => p.classList.toggle("is-on", p.id === "panel-" + t.dataset.tab));
}));

/* ------------------------------------------------------------------
   토스트
   ------------------------------------------------------------------ */
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

/* ------------------------------------------------------------------
   시작
   ------------------------------------------------------------------ */
paintName();
window.addEventListener("beforeunload", () => {
  for (const id of pendingQty.keys()) flushQty(id);
  for (const id of pendingMemo.keys()) flushMemo(id);
});
function syncTopOffset() {
  const h = document.querySelector(".top");
  document.documentElement.style.setProperty("--topH", h.offsetHeight + "px");
}
window.addEventListener("resize", syncTopOffset);
window.addEventListener("orientationchange", () => setTimeout(syncTopOffset, 200));
setTimeout(syncTopOffset, 50);
