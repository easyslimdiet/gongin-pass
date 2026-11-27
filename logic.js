// 게임 규칙 계산: 단계 나누기, 별, 점수, 칭호, 보기 섞기
(function (root) {
  const SUBJECTS = [["intro", "부동산학개론", 1], ["civil", "민법", 1], ["broker", "중개사법", 2], ["public", "부동산공법", 2], ["register", "공시법", 2], ["tax", "세법", 2]];
  const SIZE = 5;

  function stages(questions, subject) {
    const mine = questions.filter((q) => q.s === subject);
    const out = [];
    mine.forEach((q) => {
      const last = out[out.length - 1];
      if (last && last.length < SIZE && last[0].t === q.t) last.push(q);
      else out.push([q]);
    });
    return out;
  }
  // 틀린 수에 따라 별 3·2·1
  const starsFor = (misses) => (misses === 0 ? 3 : misses <= 1 ? 2 : 1);
  const points = (combo) => 10 + Math.min(combo, 5) * 2;
  function shuffle(list, random = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // 별이 없는 첫 단계. 1차 과목부터 번갈아 보지 않고 차례로 깬다
  function nextStage(questions, stars) {
    for (const [key] of SUBJECTS) {
      const list = stages(questions, key);
      for (let i = 0; i < list.length; i += 1) if (!stars[`${key}:${i}`]) return [key, i];
    }
    return null;
  }
  // 합격 작전: 시험(2027-10-30 예상)까지의 기간별 할 일
  const PLAN = [
    ["2026-12-01", "2027-03-31", "1차 뼈대 세우기", "개론·민법의 자주 나오는 주제 단계를 별 3개로", 20],
    ["2027-04-01", "2027-05-31", "1차 완성", "1차 전 단계와 오답 대장 비우기, 매달 1차 모의 1회", 30],
    ["2027-06-01", "2027-07-31", "2차 시작", "중개사법부터, 다음 공법의 건축법·국토계획법", 30],
    ["2027-08-01", "2027-09-15", "2차 넓히기", "원서접수(8월 공고 확인), 공시법·세법, 1차 매일 10문제 유지", 40],
    ["2027-09-16", "2027-10-30", "실전", "1·2차 모의를 시간 재며, 틀린 것만 반복", 40],
  ];
  const phase = (day) => PLAN.find(([from, to]) => day >= from && day <= to) || PLAN[0];
  const api = { PLAN, phase, SUBJECTS, SIZE, stages, starsFor, points, shuffle, nextStage };
  if (typeof module !== "undefined") module.exports = api;
  else root.Rules = api;
})(this);
