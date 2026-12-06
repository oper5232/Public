const toeicPlannerId = 'toeic-587-ets-vol5';

function createToeicPlanner() {
  const first = '2026-12-06';
  const date = day => key(offset(parseDate(first), day));
  const entries = [];
  const weeks = [];
  const notes = [
    '제587회 TOEIC 정기시험 · 2027년 1월 16일(토) 09:20 입실 목표. 2026년 12월 5일 기준 D-42.',
    '주간 운영\n일요일은 LC 45분과 RC 75분을 이어서 풀고 LC 1차 오답에 30분을 써요. 첫 일요일은 TEST 01 RC만 풀어요. 월·화는 첫 회차 복습, 수요일은 두 번째 회차 LC, 목요일은 RC, 금요일은 오답 마무리와 ★ 재청취예요. 토요일은 밀린 복습을 하거나 쉬어요.',
    'LC 오답 기준 · 회차당 45~60분\n당일 30~45분 동안 놓친 순간과 고른 이유를 확인해요. 2~3일 뒤 15분 동안 스크립트를 덮고 다시 들어요. 40개 넘게 틀려도 전 문항을 받아쓰지 않고, 플레이어의 「🔁 LC 문항별 복습」에서 「❌ 오답만」을 선택해요.',
    '① 리듬·미마킹 실수\n스크립트 없이 한 번 더 들었을 때 바로 이해되면 넘어가요. 다음 회차에서 마킹과 질문 미리 읽기를 연습해요.',
    '② 소리 문제\n아는 단어를 연음이나 영국·호주 발음 때문에 놓쳤다면 그 문장만 A-B 구간 반복으로 3~5회 들어요. 입으로 3번 따라 말하고 ★ 북마크를 남겨요.',
    '③ 어휘·패러프레이징 문제\n스크립트를 봐도 뜻이 어렵거나 보기와 연결되지 않으면 플레이어 메모에 「음원 표현 → 보기 표현」을 한 줄 적어요. 단어 PWA에 ★ 체크하고 음원에도 ★ 북마크를 남겨요.',
    'Part 1 · 5~10분\n틀린 문항만 다시 들어요. TEST 01 예시는 Q1·3·5·6이에요. 사진과 맞지 않는 동사·사물을 확인하고 처음 보는 동작 표현만 체크해요.',
    'Part 2 · 15분\n스크립트 없이 1회 들은 뒤 여전히 안 들리는 문항만 스크립트를 봐요. 질문과 정답 한 쌍을 소리 내어 3번 말해요. 후반부 우회 답변은 문장 전체를 연습해요.',
    'Part 3·4 · 25~35분\n틀린 세트의 정답 단서 1~2줄에 형광펜으로 표시해요. 음원과 선택지의 표현을 짝지어요(예: out of stock → unavailable). 지문 전체 대신 단서 문장만 A-B 반복 3회 듣고, 메모 한 줄과 ★를 남겨요.',
    '2차 복습 · 2~3일 뒤 15분\n교재를 덮고 「★ 북마크」만 귀로 한 번 들어요. 한 번에 들리고 정답 근거를 짚을 수 있으면 ★를 해제해요. 계속 막히는 트랙은 남겨서 마지막 주에 다시 들어요.'
  ].join('\n\n');
  const schedule = [
    ['TEST 01 RC + TEST 02', '경선식 1~7일차 + ETS T01~02', 'LC 미마킹 0개, Part 1·2 소거법 적용'],
    ['TEST 03 + TEST 04', '경선식 8~14일차 + ETS T03~04', 'Part 3 질문 3개 미리 읽기, RC 파트별 소요 시간 기록'],
    ['TEST 05 + TEST 06', '경선식 15~21일차 + ETS T05~06', 'LC 정답 65~70개 목표, RC Part 5·6 반복 오답 문법 정리'],
    ['TEST 07 + TEST 08', '경선식 22~28일차 + ETS T07~08', 'LC 1.1배속 훈련 시작, Part 3·4 보기까지 미리 읽기'],
    ['TEST 09 + TEST 10', '경선식 29~30일차 + ETS T09~10', '10회 완주, 주말 오전 10:10부터 실전 2시간 연속 풀이'],
    ['총복습 · 새 문제 없이 마무리', '전체 ★ 체크 단어 테스트', '남은 ★ 트랙 재청취, LC 고속 버전 귀 적응, RC 오답 메모 회독']
  ];
  function task(day, name, detail = '') {
    entries.push({type: 'task', a: date(day), name, detail, done: false});
  }
  const replay = '스크립트 없이 듣고 정답 근거를 말해요. 들리는 트랙은 ★를 해제해요.';
  schedule.forEach(([title, vocab, goal], week) => {
    const start = week * 7, days = week === 5 ? 6 : 7;
    weeks.push({title, first: date(start), days, notes: [vocab, goal,
      week === 3 ? '다음 주 월요일(1/4) 오전 10시 정기접수 마감.' : ''].filter(Boolean).join('\n')});
    entries.push({type:'goal', name:goal, a:date(start), b:date(start + days - 1), done:false});
    if (week === 5) {
      const review = ['TEST 01·02', 'TEST 03·04', 'TEST 05·06', 'TEST 07·08', 'TEST 09·10', '전 회차에서 남은'];
      review.forEach((tests, day) => {
        task(start + day, tests + ' ★ 트랙과 RC 오답 복습', replay + ' 남은 LC 단서는 고속 버전으로 듣고 RC 오답 메모를 읽어요.');
        task(start + day, '단어 PWA · 전체 ★ 체크 단어 테스트');
      });
      return;
    }
    const label = n => 'TEST ' + String(n).padStart(2, '0');
    const a = label(week * 2 + 1), b = label(week * 2 + 2);
    if (week === 0) {
      task(start, a + ' RC · 75분', 'Part 5~7을 풀고 파트별 시간을 적어요.');
      task(start, a + ' 기존 LC 오답 분류 · 30분', '이미 푼 LC에서 미마킹과 소거 단서를 확인해요.');
    } else {
      task(start, a + (week === 4 ? ' · 오전 10:10 실전 2시간' : ' · 실전 2시간'), 'LC 45분과 RC 75분을 쉬지 않고 이어서 풀어요.');
      task(start, a + ' LC 1차 오답 · 30분', '오답만 열고 리듬·소리·어휘로 분류해요.');
    }
    task(start + 1, a + ' LC·RC 오답 정리', 'LC는 놓친 단서, RC는 틀린 선택지의 이유를 확인해요.');
    task(start + 2, a + ' ★ 재청취 · 15분과 RC 오답 마무리', replay);
    task(start + 3, b + ' LC · 45분');
    task(start + 3, b + ' LC 1차 오답 · 30분', '오답을 세 유형으로 분류하고 다시 들을 문장에 ★를 남겨요.');
    task(start + 4, b + ' RC · 75분과 Part 5·6 오답');
    task(start + 5, b + ' 오답 마무리 · ★ 재청취 15분', b + '의 수요일 북마크와 ' + a + '에서 아직 남은 ★를 들어요. ' + replay);
    task(start + 6, '완충일 · 밀린 복습 또는 휴식');
    for (let day = 0; day < days; day++) {
      const number = start + day + 1;
      const range = 'ETS T' + a.slice(-2) + '~' + b.slice(-2);
      task(start + day, '단어 PWA · ' + (number <= 30 ? '경선식 ' + number + '일차 + ' : '') + range);
    }
  });
  task(29, '제587회 정기접수 확인 · 오전 10시 마감');
  task(41, '시험 전 Part 1·2 워밍업 · 10분');
  task(41, '제587회 TOEIC 정기시험 · 오전 09:20 입실 완료');
  return {id: toeicPlannerId, title: '토익 6주 플랜 · ETS Vol. 5 제587회', first, notes, weeks, entries};
}
