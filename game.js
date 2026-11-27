// 공인중개사 합격 앱: 아래 탭(홈·과목·오답·작전·내 정보)과 먼저 보기 → 번호 맞히기
(function () {
  const R = window.Rules;
  const app = document.getElementById("app");
  let questions = [];
  let typed = {};
  let past = []; // 실력 확인에 쓰는 기출문제
  let topics = null;
  let save = { stars: {}, wrong: [], xp: 0, days: [], intro: false, stats: {}, daily: {} };
  let tab = "home"; // 문제를 풀다 나가면 돌아갈 탭
  const H = window.Hero;
  // 공개용 판은 서버에 아무것도 보내지 않고 기록을 이 휴대폰에만 둔다
  const PUBLIC = !!window.APP_PUBLIC;
  const LOCAL = "gongin-save";
  // 의견을 받는 주소. 개인용은 같은 서버, 공개판은 정해진 주소가 있을 때만 메뉴를 보인다
  const FEEDBACK = PUBLIC ? window.APP_FEEDBACK || "" : "feedback";
  const KINDS = ["버그(고장)", "기능 요청", "문제·정답 오류", "기타"];
  let play = null; // 진행 중인 판
  let timer = 0;

  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => {
      if (k === "onclick") node.addEventListener("click", v);
      else if (k === "class") node.className = v;
      else node.setAttribute(k, v);
    });
    children.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) node.append(c); });
    return node;
  };
  const button = (text, onclick, cls = "") => el("button", { type: "button", class: cls, onclick }, text);
  const img = (id, part, alt) => el("img", { src: `q/${id}_${part}.png?v=2`, alt });
  // 글로 옮긴 문제는 큰 글씨로, 아직이면 시험지 그림으로 보여 준다
  const stemOf = (q) => (typed[q.id]
    ? [el("p", { class: "words" }, typed[q.id].q), typed[q.id].b ? el("p", { class: "words given" }, typed[q.id].b) : null]
    : img(q.id, "s", "문제"));
  // 예상문제의 보기는 문장마다 무엇에 관한 것인지(c)를 작게 붙인다
  const optionOf = (q, n, alt) => {
    const t = typed[q.id];
    if (!t) return img(q.id, String(n), alt);
    return [t.c ? el("small", { class: "about" }, t.c[n - 1]) : null, el("span", { class: "words" }, t.o[n - 1])];
  };
  const stemBox = (q) => el("div", { class: "stem", "data-id": q.id }, el("small", {}, q.id.startsWith("pn") ? `새 말 예상문제 · ${q.t}` : q.id.startsWith("p") ? `예상문제 · ${q.t}` : `${q.y}년 기출 · ${q.t}`), stemOf(q));
  const nameOf = (key) => R.SUBJECTS.find(([k]) => k === key)[1];
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  // 머리줄(위)과 번호판(아래)은 고정하고 그 사이만 밀리게 담는다
  const show = (...nodes) => {
    const list = nodes.flat().filter(Boolean);
    const is = (tag) => list.filter((n) => n.tagName === tag);
    const body = el("div", { class: "scroll" }, list.filter((n) => !["HEADER", "FOOTER", "NAV"].includes(n.tagName)));
    app.replaceChildren(...is("HEADER"), body, ...is("FOOTER"), ...is("NAV"));
  };

  let chain = Promise.resolve();
  function store() {
    const body = JSON.stringify(save);
    if (PUBLIC) {
      try { localStorage.setItem(LOCAL, body); } catch (e) { toast("이 기기에서는 기록을 남길 수 없습니다."); }
      return;
    }
    chain = chain.then(() => fetch("save", { method: "PUT", headers: { "Content-Type": "application/json", "X-Game": "1" }, body }))
      .then((res) => { if (!res.ok) throw new Error(); })
      .catch(() => toast("기록을 저장하지 못했습니다."));
  }
  function toast(text) {
    const node = el("div", { class: "toast", role: "status" }, text);
    document.body.append(node);
    setTimeout(() => node.remove(), 1800);
  }

  const picture = (level) => { const box = el("div", { class: "hero-pic" }); box.innerHTML = H.drawing(level); return box; };
  function heroCard(onclick) {
    const v = H.levelOf(save.xp);
    const bar = el("progress", { max: String(v.next - v.from), value: String(save.xp - v.from) });
    return el(onclick ? "button" : "section", onclick ? { type: "button", class: "hero", onclick } : { class: "hero" },
      picture(v.level), el("div", { class: "hero-info" }, el("small", {}, `레벨 ${v.level}`), el("h1", {}, v.title), el("p", {}, `다음 레벨까지 ${v.next - save.xp}점`), bar));
  }

  // 선 그림 아이콘(24×24). 정해진 글만 넣는다
  const PATHS = {
    home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z"/>',
    book: '<path d="M4 5c3-1 5-1 8 1 3-2 5-2 8-1v14c-3-1-5-1-8 1-3-2-5-2-8-1Z"/><path d="M12 6v14"/>',
    note: '<path d="M6 3h12v18H6Z"/><path d="m9 9 6 6M15 9l-6 6"/>',
    flag: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
    check: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    fire: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 0 2 1 3 2 3 1-2 1-5 1-8Z"/>',
    back: '<path d="m14 5-7 7 7 7"/>',
    go: '<path d="m9 5 7 7-7 7"/>',
  };
  const icon = (name) => {
    const box = el("span", { class: "ico", "aria-hidden": "true" });
    box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`;
    return box;
  };

  const TABS = [["home", "홈", "home", () => home()], ["study", "과목", "book", () => study()], ["notes", "오답", "note", () => notes()],
    ["plan", "작전", "flag", () => plan()], ["me", "내 정보", "user", () => profile()]];
  function tabbar() {
    return el("nav", { class: "tabs" }, TABS.map(([key, name, pic, go]) => el("button", { type: "button", class: key === tab ? "on" : "", "data-tab": key, onclick: go },
      icon(pic), el("span", {}, name), key === "notes" && save.wrong.length ? el("i", { class: "badge" }, String(save.wrong.length)) : null)));
  }
  // 탭 화면 공통: 위 제목줄 + 내용 + 아래 탭
  function screen(key, title, right, ...body) {
    clearTimeout(timer);
    play = null;
    tab = key;
    show(el("header", { class: "appbar" }, el("button", { type: "button", class: "logo", "aria-label": "새로고침", onclick: () => location.reload() }, el("img", { src: "icon-180.png", alt: "", width: "32", height: "32" })), el("h1", {}, title), right), ...body, tabbar());
  }
  const back = () => TABS.find(([key]) => key === tab)[3]();

  const streakDays = () => {
    let n = 0;
    const d = new Date(`${today()}T12:00:00Z`);
    if (!save.days.includes(today())) d.setUTCDate(d.getUTCDate() - 1);
    while (save.days.includes(d.toISOString().slice(0, 10))) { n += 1; d.setUTCDate(d.getUTCDate() - 1); }
    return n;
  };
  const progressOf = (key) => {
    const list = R.stages(questions, key);
    return { list, done: list.filter((_, i) => save.stars[`${key}:${i}`]).length };
  };
  const SHORT = { intro: "개론", civil: "민법", broker: "중개", public: "공법", register: "공시", tax: "세법" };
  // 과목 한 줄(대화 목록 모양)
  function subjectRow([key, name, exam]) {
    const { list, done } = progressOf(key);
    return el("button", { type: "button", class: "listrow", "data-subject": key, onclick: () => subject(key) },
      el("span", { class: `avatar a-${key}` }, SHORT[key]),
      el("span", { class: "grow" }, el("b", {}, name),
        el("small", {}, `${exam}차 · ${[...new Set(list.map((s) => s[0].t))].slice(0, 2).join(", ")}`),
        el("progress", { max: String(list.length), value: String(done) })),
      el("span", { class: "count" }, `${done}/${list.length}`));
  }

  function home() {
    const next = R.nextStage(questions, save.stars);
    const phase = R.phase(today());
    const goal = phase[4];
    const solved = save.daily[today()] || 0;
    const left = Math.round((new Date("2027-10-30") - new Date(today())) / 86400000);
    const weak = H.report(save.stats, R.SUBJECTS).weak[0];
    const tile = (cls, pic, name, sub, go) => el("button", { type: "button", class: `tile ${cls}`, onclick: go }, icon(pic), el("b", {}, name), el("small", {}, sub));
    screen("home", "중개사 합격", el("span", { class: "chip" }, icon("fire"), `${streakDays()}일`),
      heroCard(() => profile()),
      el("section", { class: "card" },
        el("div", { class: "row" }, el("b", {}, "오늘 목표"), el("span", {}, `${Math.min(solved, goal)} / ${goal}문제`)),
        el("progress", { max: String(goal), value: String(Math.min(solved, goal)) }),
        el("p", { class: "often" }, `${solved >= goal ? "오늘 목표를 채웠습니다" : phase[2]} · 시험까지 D-${left}(예상)`)),
      next ? button(`이어서 풀기 · ${nameOf(next[0])} ${next[1] + 1}단계`, () => start(next[0], next[1]), "main big") : el("p", { class: "card" }, "모든 단계를 깼습니다."),
      el("div", { class: "tiles" },
        tile("boss", "note", "오답노트", `${save.wrong.length}문제`, () => notes()),
        tile("real", "check", "기출 확인", "5문제", real),
        tile("weak", "target", "약한 곳", weak ? weak.topic : "더 풀면 나옴", () => (weak ? attack(weak) : toast("조금 더 풀면 약한 곳이 나옵니다."))),
        tile("plan", "flag", "합격 작전", phase[2], () => plan())));
  }

  function study() {
    screen("study", "과목", null,
      [1, 2].map((exam) => el("section", { class: "list" }, el("h2", {}, `${exam}차 시험`), R.SUBJECTS.filter(([, , e]) => e === exam).map(subjectRow))));
  }
  // 한 과목의 모든 단계를 주제별로 보여 준다
  function subject(key) {
    clearTimeout(timer);
    play = null;
    tab = "study";
    const { list, done } = progressOf(key);
    const groups = [];
    list.forEach((stage, i) => {
      const last = groups[groups.length - 1];
      if (last && last.topic === stage[0].t) last.stages.push(i);
      else groups.push({ topic: stage[0].t, stages: [i] });
    });
    show(el("header", { class: "appbar" }, el("button", { type: "button", class: "back", "aria-label": "과목 목록", onclick: study }, icon("back")),
      el("h1", {}, nameOf(key)), el("span", { class: "chip" }, `${done}/${list.length}`)),
      groups.map((g) => el("section", { class: "card" }, el("b", {}, g.topic), el("div", { class: "map" }, g.stages.map((i) => {
        const s = save.stars[`${key}:${i}`] || 0;
        return el("button", { type: "button", class: s ? "node clear" : "node", onclick: () => start(key, i) }, el("b", {}, String(i + 1)), el("small", {}, "★".repeat(s) + "☆".repeat(3 - s)));
      })))),
      tabbar());
  }

  function notes() {
    const mine = save.wrong.map((id) => questions.find((q) => q.id === id) || past.find((q) => q.id === id)).filter(Boolean);
    screen("notes", "오답노트", el("span", { class: "chip" }, `${mine.length}문제`),
      mine.length ? button(`오답 ${Math.min(mine.length, R.SIZE)}문제 다시 풀기`, boss, "main big") : el("p", { class: "card empty" }, "틀린 문제가 없습니다. 틀리면 여기에 모입니다."),
      mine.slice().reverse().slice(0, 50).map((q) => el("section", { class: "card wrongcard" },
        el("small", {}, `${nameOf(q.s)} · ${q.t}`), el("div", {}, optionOf(q, q.a, "맞는 문장")))));
  }

  // 내 정보: 캐릭터, 과목별 정답률, 강한 곳과 약한 곳
  function profile() {
    const r = H.report(save.stats, R.SUBJECTS);
    const nameFor = (t) => `${nameOf(t.subject)} · ${t.topic}`;
    const bars = r.bySubject.map((s) => el("div", { class: "skill" },
      el("div", { class: "row" }, el("b", {}, s.name), el("span", {}, s.rate === null ? "아직" : `${s.rate}점`)),
      el("progress", { max: "100", value: String(s.rate || 0), class: s.rate !== null && s.rate < 40 ? "low" : "" })));
    const list = (items, empty) => (items.length ? items.slice(0, 6).map((t) => el("p", {}, `${nameFor(t)} — ${t.rate}% (${t.tries}번)`)) : [el("p", {}, empty)]);
    screen("me", "내 정보", null, heroCard(null),
      FEEDBACK ? el("section", { class: "list" }, el("button", { type: "button", class: "listrow ask", onclick: () => ask4() }, icon("note"), el("span", { class: "grow" }, el("b", {}, "문의·건의 보내기"), el("small", {}, "고장 신고, 기능 요청, 문제 오류")), icon("go"))) : null,
      el("section", { class: "card" }, el("b", {}, "과목별 실력 (처음 푼 정답률)"), bars, el("p", { class: "note" }, "40점 아래는 과락, 평균 60점이 합격선입니다.")),
      el("section", { class: "card good-box" }, el("b", {}, "강한 곳"), list(r.strong, "아직 없습니다. 더 풀면 나옵니다.")),
      el("section", { class: "card bad-box" }, el("b", {}, "약한 곳"), list(r.weak, "아직 없습니다.")),
      r.weak.length ? button("약한 곳 공격하기", () => attack(r.weak[0]), "main") : null,
      el("section", { class: "card" }, el("b", {}, "레벨이 오르면"), el("div", { class: "forms" }, [1, 3, 5, 8, 12, 16].map((n) => {
        const v = H.levelOf(H.need(n));
        return el("figure", { class: H.levelOf(save.xp).level >= n ? "" : "locked" }, picture(n), el("figcaption", {}, `${n} ${v.title}`));
      }))),
      el("p", { class: "note" }, "예상문제는 2018~2025년 기출의 공식 정답으로 맞고 틀림이 확인된 문장을 새로 섞은 것입니다. \"새 말\" 문제는 그 문장을 근거로 말을 바꿔 쓴 것입니다. 문제와 정답: 한국산업인력공단(공공누리 출처표시). ⚠ 표시는 출제 뒤 관련 조문이 개정된 문장입니다. 바뀐 법이 모두 반영된 것은 아닙니다."),
      button("처음 설명 다시 보기", () => intro(0), "plain"));
  }

  // 문의·건의: 종류를 고르고 글만 보낸다. 이름·연락처는 받지 않는다
  function ask4(kind = KINDS[0], draft = "") {
    clearTimeout(timer);
    play = null;
    tab = "me";
    const box = el("textarea", { class: "write", rows: "7", maxlength: "500", placeholder: "어느 화면에서 무엇이 어떻게 되었는지 적어 주세요.", "aria-label": "보낼 내용" });
    box.value = draft;
    const send = button("보내기", async () => {
      const text = box.value.trim();
      if (text.length < 2) { toast("내용을 적어 주세요."); return; }
      send.disabled = true;
      try {
        // 공개판은 다른 주소로 보내므로 사전 확인이 필요 없는 단순한 형식을 쓴다
        const headers = PUBLIC ? { "Content-Type": "text/plain" } : { "Content-Type": "application/json", "X-Game": "1" };
        const res = await fetch(FEEDBACK, { method: "POST", headers, body: JSON.stringify({ kind, text }) });
        if (!res.ok) throw new Error();
        toast("보냈습니다. 고맙습니다.");
        profile();
      } catch (e) {
        send.disabled = false;
        toast("보내지 못했습니다. 잠시 뒤 다시 해 주세요.");
      }
    }, "main big");
    const mine = el("div", {});
    show(el("header", { class: "appbar" }, el("button", { type: "button", class: "back", "aria-label": "내 정보", onclick: () => profile() }, icon("back")), el("h1", {}, "문의·건의")),
      el("div", { class: "kinds" }, KINDS.map((k) => el("button", { type: "button", class: k === kind ? "on" : "", "aria-pressed": String(k === kind), onclick: () => ask4(k, box.value) }, k))),
      box, send, el("p", { class: "note" }, "이름, 전화번호 같은 개인 정보는 적지 마세요."), mine, tabbar());
    // 개인용 앱에서는 받은 의견을 아래에 모아 보여 준다
    if (!PUBLIC) {
      fetch(FEEDBACK).then((r) => (r.ok ? r.json() : [])).then((rows) => {
        if (!rows.length) return;
        mine.replaceChildren(el("h2", {}, `받은 의견 ${rows.length}건`), ...rows.map((x) => el("section", { class: "card wrongcard" }, el("small", {}, `${x.at} · ${x.kind}`), el("p", {}, x.text), x.result ? el("p", { class: "often" }, x.result) : null)));
      }).catch(() => {});
    }
  }
  function attack(weak) {
    const list = R.shuffle(questions.filter((q) => q.s === weak.subject && q.t === weak.topic)).slice(0, R.SIZE);
    play = { key: null, index: 0, list, boss: true };
    learn(0);
  }

  function intro(step = 0) {
    const pages = [
      ["공인중개사가 되는 게임", "아무것도 몰라도 됩니다. 한글만 읽으면 됩니다.", "문제를 보고 맞는 번호 하나를 고르면 끝입니다."],
      ["두 번만 하면 됩니다", "① 먼저 보기: 맞는 문장만 읽습니다.", "② 맞히기: 5개 중 그 문장의 번호를 누릅니다."],
      ["진짜 시험은", "다음 시험은 2027년 10월 말(예상)입니다.", "평균 60점이면 합격합니다. 만점이 필요 없습니다."],
    ];
    if (PUBLIC) pages.push(["꼭 알아 두세요", "2018~2025년 기출을 바탕으로 합니다.", "바뀐 법은 일부만 반영되었습니다. ⚠ 표시는 그 뒤 조문이 개정된 문장입니다.", "시험 전에 최신 법령을 꼭 확인하세요. 합격을 보장하지 않습니다."]);
    const [head, ...lines] = pages[step];
    show(el("section", { class: "card intro" }, el("h1", {}, head), lines.map((l) => el("p", {}, l))),
      button(step < pages.length - 1 ? "다음" : "게임 시작", () => {
        if (step < pages.length - 1) return intro(step + 1);
        save.intro = true;
        store();
        return home();
      }, "main"));
  }

  function plan() {
    const now = R.phase(today());
    const share = (key) => {
      const rows = topics.subjects[key].filter((r) => r[0] !== "기타");
      const total = topics.subjects[key].reduce((n, r) => n + r[1], 0);
      let sum = 0;
      const names = [];
      for (const r of rows) { names.push(r[0]); sum += r[1]; if (sum / total >= 0.65) break; }
      return `${names.join(", ")} (${Math.round((sum / total) * 100)}%)`;
    };
    screen("plan", "합격 작전", null,
      el("section", { class: "card" }, el("h1", {}, "만점이 아니라 60점"), el("p", {}, "1차, 2차 각각 평균 60점이면 합격입니다. 한 과목이라도 40점 아래면 떨어집니다."), el("p", {}, "그래서 자주 나오는 주제부터 확실히 맞힙니다.")),
      el("section", { class: "card" }, el("b", {}, "이것부터 (7년 동안 많이 나온 주제)"), R.SUBJECTS.map(([key, name]) => el("p", {}, `${name}: ${share(key)}`))),
      R.PLAN.map((p) => el("section", { class: p === now ? "card now" : "card" }, el("b", {}, `${p[0].slice(2, 7).replace("-", ".")} ~ ${p[1].slice(2, 7).replace("-", ".")} · ${p[2]}`), el("p", {}, p[3]), el("p", {}, `하루 ${p[4]}문제`))),
      el("p", { class: "note" }, "주제 비율은 문제 낱말로 나눈 대략의 값입니다. 시험일 2027-10-30 은 예상이며 공고로 확인하세요."));
  }

  function start(key, index) {
    play = { key, index, list: R.stages(questions, key)[index], boss: false };
    learn(0);
  }
  function boss() {
    const list = save.wrong.map((id) => questions.find((q) => q.id === id) || past.find((q) => q.id === id)).filter(Boolean).slice(0, R.SIZE);
    play = { key: null, index: 0, list, boss: true };
    quiz();
  }

  // 외우기 없이 기출 5문제를 바로 풀어 실력을 본다
  function real() {
    play = { key: null, index: 0, list: R.shuffle(past).slice(0, R.SIZE), boss: false };
    quiz();
  }

  const header = (label, right) => el("header", { class: "bar" }, button("나가기", () => back()), el("b", {}, label), el("span", {}, right));

  // ① 먼저 보기: 맞는 문장만 보여 준다
  function learn(at) {
    const q = play.list[at];
    show(header("① 먼저 보기", `${at + 1} / ${play.list.length}`),
      stemBox(q),
      el("p", { class: "tag" }, "맞는 문장은 이것입니다"),
      el("div", { class: "option right" }, optionOf(q, q.a, "맞는 문장")),
      button(at < play.list.length - 1 ? "봤어요" : "이제 맞히기", () => (at < play.list.length - 1 ? learn(at + 1) : quiz()), "main"));
  }

  // ② 맞히기: 보기를 섞어 번호를 외우지 못하게 한다
  function quiz() {
    Object.assign(play, { queue: R.shuffle(play.list), hearts: 3, misses: 0, combo: 0, gained: 0, total: play.list.length, done: 0, tried: new Set(), level: H.levelOf(save.xp).level });
    ask();
  }
  function ask() {
    clearTimeout(timer);
    if (!play.queue.length) return result(true);
    const q = play.queue[0];
    const order = R.shuffle([1, 2, 3, 4, 5]);
    let answered = false;
    let goOn = null; // 틀린 뒤 다음으로 넘어가는 일
    const options = order.map((original, i) => el("button", { type: "button", class: "option", "data-o": String(original), onclick: () => pick(i) }, el("b", {}, String(i + 1)), optionOf(q, original, `${i + 1}번 보기`)));
    const keys = el("div", { class: "keys" }, order.map((_, i) => button(String(i + 1), () => pick(i), "key")));
    const again = play.tried.has(q.id); // 이번 판에서 틀렸던 문제가 다시 나온 것
    const foot = el("footer", {}, el("p", { class: "msg" }, again ? "다시 도전! 맞는 번호를 누르세요" : "맞는 번호를 누르세요"), keys);
    function pick(i) {
      if (answered) {
        if (goOn) goOn();
        return;
      }
      answered = true;
      const right = order[i] === q.a;
      // 실력 기록은 이번 판에서 처음 푼 결과만 센다
      if (!play.tried.has(q.id)) {
        play.tried.add(q.id);
        const key = `${q.s}|${q.t}`;
        const [got, all] = save.stats[key] || [0, 0];
        save.stats[key] = [got + (right ? 1 : 0), all + 1];
        save.daily[today()] = (save.daily[today()] || 0) + 1;
      }
      const at = order.indexOf(q.a);
      options[at].classList.add("right");
      keys.children[at].classList.add("right");
      play.queue.shift();
      if (!save.days.includes(today())) save.days.push(today());
      if (right) {
        play.combo += 1;
        play.done += 1;
        const gain = R.points(play.combo);
        play.gained += gain;
        save.xp += gain;
        if (play.boss) save.wrong = save.wrong.filter((id) => id !== q.id);
        foot.querySelector(".msg").textContent = `정답! +${gain}점${play.combo > 1 ? ` · ${play.combo}연속` : ""}`;
        foot.classList.add("good");
        store();
        timer = setTimeout(ask, 900);
      } else {
        options[i].classList.add("wrong");
        keys.children[i].classList.add("wrong");
        play.combo = 0;
        play.misses += 1;
        play.hearts -= 1;
        document.querySelector(".bar span").textContent = `${"♥".repeat(Math.max(0, play.hearts))}${"♡".repeat(3 - Math.max(0, play.hearts))} ${play.done}/${play.total}`;
        if (!save.wrong.includes(q.id)) save.wrong.push(q.id);
        play.queue.push(q);
        foot.querySelector(".msg").textContent = "초록색 문장을 기억하세요";
        foot.classList.add("bad");
        const proceed = () => (play.hearts <= 0 ? result(false) : ask());
        foot.append(button("다음", proceed, "main next"));
        // 잠깐 뒤부터는 번호나 보기를 눌러도 넘어간다(두 번 눌러 바로 지나가는 것은 막는다)
        const shown = Date.now();
        goOn = () => { if (Date.now() - shown > 700) proceed(); };
        store();
        options[at].scrollIntoView({ block: "center" });
      }
    }
    play.pick = pick;
    show(header(play.boss ? "오답 대장" : "② 맞히기", `${"♥".repeat(play.hearts)}${"♡".repeat(3 - play.hearts)} ${play.done}/${play.total}`),
      stemBox(q), options, foot);
    return undefined;
  }

  function result(cleared) {
    const stars = cleared ? R.starsFor(play.misses) : 0;
    if (cleared && !play.boss) {
      const key = `${play.key}:${play.index}`;
      save.stars[key] = Math.max(save.stars[key] || 0, stars);
      store();
    }
    const next = R.nextStage(questions, save.stars);
    const { key, index } = play;
    const now = H.levelOf(save.xp);
    show(now.level > play.level ? el("section", { class: "card levelup" }, picture(now.level), el("h1", {}, `레벨 업! ${now.level}`), el("p", {}, now.title)) : null,
    el("section", { class: "card result" },
      el("div", { class: "stars" }, cleared ? "★".repeat(stars) + "☆".repeat(3 - stars) : "♡♡♡"),
      el("h1", {}, !cleared ? "아깝습니다!" : play.boss ? "오답을 잡았습니다" : "단계 성공!"),
      el("p", {}, cleared ? `+${play.gained}점` : "방금 본 문장이라 다시 하면 됩니다.")),
    !cleared && !play.boss ? button("다시 도전", () => start(key, index), "main big") : null,
    cleared && !play.boss && next ? button(`다음 · ${nameOf(next[0])} ${next[1] + 1}단계`, () => start(next[0], next[1]), "main big") : null,
    button("홈으로", home, "plain"));
  }

  document.addEventListener("keydown", (e) => {
    if (play && play.pick && /^[1-5]$/.test(e.key) && document.querySelector(".keys")) play.pick(Number(e.key) - 1);
  });

  // 휴대폰에서 단추가 안 눌리는 일을 찾을 수 있게 누른 곳과 오류만 서버에 남긴다
  const report = (what) => !PUBLIC && fetch("log", { method: "POST", headers: { "Content-Type": "application/json", "X-Game": "1" }, body: JSON.stringify({ what: String(what).slice(0, 300) }) }).catch(() => {});
  window.addEventListener("error", (e) => report(`오류 ${e.message} ${e.lineno}`));
  window.addEventListener("unhandledrejection", (e) => report(`오류 ${e.reason}`));
  const spot = (type) => (e) => {
    const point = e.changedTouches ? e.changedTouches[0] : e;
    const hit = e.target.closest && e.target.closest("button");
    report(`${type} ${hit ? hit.textContent.slice(0, 20) : e.target.nodeName} y=${Math.round(point.clientY)}/${window.innerHeight} 밀림=${Math.round(window.scrollY)},${Math.round(window.visualViewport ? window.visualViewport.offsetTop : 0)}`);
  };
  app.addEventListener("touchstart", (e) => { if (e.target.closest("footer, header")) spot("대기")(e); }, { passive: true });
  app.addEventListener("click", (e) => { if (e.target.closest("footer, header")) spot("눌림")(e); }, true);

  async function load() {
    try {
      const files = ["predicted.json", "predicted_text.json", "topics.json", "questions.json", "typed.json"];
      const [q, w, t, old, oldText] = await Promise.all(files.map((f) => fetch(f)));
      if ([q, w, t, old, oldText].some((r) => !r.ok)) throw new Error();
      let kept = {};
      if (PUBLIC) {
        try { kept = JSON.parse(localStorage.getItem(LOCAL) || "{}"); } catch (e) { kept = {}; }
      } else {
        const s = await fetch("save");
        if (!s.ok) throw new Error();
        kept = await s.json();
      }
      questions = await q.json();
      past = await old.json();
      typed = { ...(await oldText.json()), ...(await w.json()) };
      topics = await t.json();
      save = { ...save, ...kept };
      if (save.intro) home();
      else intro(0);
    } catch (e) {
      show(el("p", { class: "wait" }, "불러오지 못했습니다. 연결을 확인해 주세요."), button("다시 시도", load, "main"));
    }
  }
  if (PUBLIC && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  load();
})();
