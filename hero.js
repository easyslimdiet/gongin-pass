// 레벨에 따라 자라는 캐릭터 그림과 레벨·강약점 계산
(function (root) {
  // 레벨 L 에 필요한 누적 점수: 30 × (L-1) × L (2레벨 60점, 5레벨 600점, 10레벨 2700점)
  const need = (level) => 30 * (level - 1) * level;
  const TITLES = [[1, "입문자"], [3, "새내기"], [5, "수습생"], [8, "중개 보조"], [12, "예비 중개사"], [16, "합격 예감"]];
  function levelOf(xp) {
    let level = 1;
    while (need(level + 1) <= xp) level += 1;
    const title = TITLES.filter(([from]) => level >= from).pop()[1];
    return { level, title, from: need(level), next: need(level + 1) };
  }
  // 모습 단계 0~5: 칭호가 바뀔 때 모습도 바뀐다
  const form = (level) => TITLES.filter(([from]) => level >= from).length - 1;

  // 처음 푼 결과만 모아 둔 기록 { "과목|주제": [맞힌 수, 푼 수] } 에서 과목·주제별 정답률을 만든다
  function report(stats, subjects) {
    const topics = Object.entries(stats || {}).map(([key, [right, tries]]) => {
      const [subject, topic] = key.split("|");
      return { subject, topic, right, tries, rate: Math.round((right / tries) * 100) };
    });
    const bySubject = subjects.map(([key, name]) => {
      const mine = topics.filter((t) => t.subject === key);
      const right = mine.reduce((n, t) => n + t.right, 0);
      const tries = mine.reduce((n, t) => n + t.tries, 0);
      return { key, name, tries, rate: tries ? Math.round((right / tries) * 100) : null };
    });
    // 두 번 이상 풀어 본 주제만 강하다·약하다고 말한다
    const judged = topics.filter((t) => t.tries >= 2);
    return {
      bySubject,
      strong: judged.filter((t) => t.rate >= 80).sort((a, b) => b.rate - a.rate || b.tries - a.tries),
      weak: judged.filter((t) => t.rate < 60).sort((a, b) => a.rate - b.rate || b.tries - a.tries),
    };
  }

  // 캐릭터: 부엉이 중개사. 정해진 글만 써서 만든다(사용자 입력 없음)
  function drawing(level) {
    const f = form(level);
    const parts = [
      '<ellipse cx="60" cy="112" rx="34" ry="6" fill="#000" opacity=".25"/>',
      '<path d="M26 40 L34 14 L48 30 Z M94 40 L86 14 L72 30 Z" fill="#a16207"/>',
      '<ellipse cx="60" cy="66" rx="38" ry="44" fill="#d97706"/>',
      '<ellipse cx="60" cy="80" rx="24" ry="26" fill="#fde68a"/>',
      '<circle cx="46" cy="52" r="15" fill="#fff"/><circle cx="74" cy="52" r="15" fill="#fff"/>',
      '<circle cx="48" cy="53" r="7" fill="#111"/><circle cx="72" cy="53" r="7" fill="#111"/>',
      '<circle cx="51" cy="50" r="2.5" fill="#fff"/><circle cx="75" cy="50" r="2.5" fill="#fff"/>',
      '<path d="M54 64 L66 64 L60 74 Z" fill="#f97316"/>',
      '<path d="M48 108 l-6 6 M52 109 l0 6 M72 108 l6 6 M68 109 l0 6" stroke="#f97316" stroke-width="3" stroke-linecap="round"/>',
    ];
    if (f >= 1) parts.push('<rect x="12" y="74" width="26" height="20" rx="3" fill="#2563eb"/><path d="M25 74 v20" stroke="#fff" stroke-width="2"/>');
    if (f >= 2) parts.push('<circle cx="46" cy="52" r="16" fill="none" stroke="#111" stroke-width="3"/><circle cx="74" cy="52" r="16" fill="none" stroke="#111" stroke-width="3"/><path d="M62 52 h-4" stroke="#111" stroke-width="3"/>');
    if (f >= 3) parts.push('<path d="M54 78 h12 l-3 6 5 18 -8 8 -8 -8 5 -18 Z" fill="#dc2626"/>');
    if (f >= 4) parts.push('<rect x="82" y="82" width="28" height="22" rx="4" fill="#78350f"/><path d="M90 82 v-5 h12 v5" fill="none" stroke="#78350f" stroke-width="3"/><rect x="93" y="90" width="6" height="5" fill="#facc15"/>');
    if (f >= 5) parts.push('<path d="M40 22 L46 4 L53 16 L60 0 L67 16 L74 4 L80 22 Z" fill="#facc15" stroke="#a16207" stroke-width="2"/>');
    return `<svg viewBox="0 -4 120 124" role="img" aria-label="레벨 ${level} 캐릭터">${parts.join("")}</svg>`;
  }

  const api = { need, levelOf, form, report, drawing };
  if (typeof module !== "undefined") module.exports = api;
  else root.Hero = api;
})(this);
