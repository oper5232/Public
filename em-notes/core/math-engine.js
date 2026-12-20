(function (global) {
  'use strict';

  var SYMBOLS = {
    E: { symbol: 'E', name: '전기장 세기 (Electric field intensity)', unit: 'V/m (= N/C)', condition: '시험전하 단위전하당 힘; 정전기에서는 E = −∇V, 시변장에서는 −∇V − ∂A/∂t', sectionId: 'ch02-s02' },
    D: { symbol: 'D', name: '전속밀도 (Electric flux density)', unit: 'C/m²', condition: '자유전하만 원천이 되는 벡터; 등방 선형 매질에서 D = εE', sectionId: 'ch03-s01' },
    B: { symbol: 'B', name: '자속밀도 (Magnetic flux density)', unit: 'T (= Wb/m²)', condition: '항상 무발산(∇·B = 0); 선형 자성체에서 B = μH', sectionId: 'ch07-s05' },
    H: { symbol: 'H', name: '자계의 세기 (Magnetic field intensity)', unit: 'A/m', condition: '전류와 변위전류에 의해 순환(∇×H = J + ∂D/∂t)', sectionId: 'ch07-s02' },
    V: { symbol: 'V', name: '스칼라 전위 / 단자전압 (Electric potential)', unit: 'V (= J/C)', condition: '정전기 보존장에서 기준점 대비 단위전하당 위치에너지', sectionId: 'ch04-s03' },
    Q: { symbol: 'Q', name: '총 전하량 (Total charge)', unit: 'C', condition: '닫힌 면 내부 총전하 또는 커패시터 한 극판의 전하 크기', sectionId: 'ch03-s02' },
    q: { symbol: 'q', name: '점전하·시험전하량 (Point charge)', unit: 'C', condition: '크기를 무시할 수 있는 점에 모인 전하', sectionId: 'ch02-s01' },
    C: { symbol: 'C', name: '정전용량 (Capacitance)', unit: 'F (= C/V)', condition: '선형 유전체에서 도체 형상과 유전율에 의해 결정되는 비 Q/ΔV', sectionId: 'ch06-s01' },
    I: { symbol: 'I', name: '전류 (Electric current)', unit: 'A (= C/s)', condition: '선택한 면을 단위시간당 통과하는 순전하량 (∫ J·dS)', sectionId: 'ch05-s01' },
    J: { symbol: 'J', name: '전류밀도 (Current density)', unit: 'A/m²', condition: '단위 면적당 전류 벡터; 도체에서 J = σE', sectionId: 'ch05-s01' },
    r: { symbol: 'r', name: '거리 / 구 반지름 (Radial distance)', unit: 'm', condition: '원점(구좌표) 또는 원천에서 관측점까지의 직선 거리', sectionId: 'ch01-s09' },
    'ρ': { symbol: 'ρ', name: '원통 반지름 또는 전하밀도 (ρ / ρᵥ)', unit: 'm 또는 C/m³', condition: '원통좌표 축 거리 ρ 또는 체적전하밀도 ρᵥ', sectionId: 'ch01-s08' },
    'φ': { symbol: 'φ', name: '방위각 (Azimuth angle)', unit: 'rad (또는 °)', condition: 'xy 평면에서 +x축부터 +y축 쪽으로 잰 각도', sectionId: 'ch01-s08' },
    'θ': { symbol: 'θ', name: '극각 / 사잇각 (Polar / incidence angle)', unit: 'rad (또는 °)', condition: '+z축에서 내린 각 또는 두 벡터·법선 사이의 각도', sectionId: 'ch01-s09' },
    'ε': { symbol: 'ε', name: '유전율 (Permittivity, ε₀εᵣ)', unit: 'F/m', condition: '선형 등방 유전체에서 D와 E를 연결 (ε₀ ≈ 8.854 pF/m)', sectionId: 'ch05-s07' },
    'ε₀': { symbol: 'ε₀', name: '진공의 유전율', unit: '8.854 × 10⁻¹² F/m', condition: '자유 공간의 전기적 비례상수', sectionId: 'ch02-s01' },
    'μ': { symbol: 'μ', name: '투자율 (Permeability, μ₀μᵣ)', unit: 'H/m', condition: '선형 자성체에서 B와 H를 연결', sectionId: 'ch08-s06' },
    'μ₀': { symbol: 'μ₀', name: '진공의 투자율', unit: '4π × 10⁻⁷ H/m', condition: '자유 공간의 자기적 비례상수', sectionId: 'ch07-s01' },
    'Φ': { symbol: 'Φ', name: '자속 (Magnetic flux)', unit: 'Wb (= T·m²)', condition: '열린 면을 통과하는 B의 면적분 (∬ B·dS)', sectionId: 'ch07-s05' },
    'λ': { symbol: 'λ', name: '쇄교자속 또는 선전하밀도', unit: 'Wb (또는 C/m)', condition: 'N회 감김 코일에서는 λ = NΦ, 직선 도선에서는 단위길이당 전하', sectionId: 'ch09-s01' },
    'ℰ': { symbol: 'ℰ', name: '유도기전력 (Induced EMF)', unit: 'V', condition: '폐경로에서 ℰ = ∮ E·dℓ = −dλ/dt', sectionId: 'ch09-s01' },
    F: { symbol: 'F', name: '힘 (Force)', unit: 'N', condition: '쿨롱 힘 또는 로런츠 힘 q(E + v×B)', sectionId: 'ch08-s01' },
    W: { symbol: 'W', name: '일 / 에너지 / 공핍 폭', unit: 'J (또는 m)', condition: '힘의 변위 선적분 또는 P-N 접합 공핍층 폭', sectionId: 'ch01-s06' },
    L: { symbol: 'L', name: '자기 인덕턴스 (Self-inductance)', unit: 'H (= Wb/A)', condition: '선형 자성체에서 단위 전류당 쇄교자속 (NΦ/I)', sectionId: 'ch08-s10' },
    M: { symbol: 'M', name: '상호 인덕턴스 / 자화 (M)', unit: 'H (또는 A/m)', condition: '두 코일 간 결합 M = k√(L₁L₂) 또는 단위부피당 자기모멘트', sectionId: 'ch08-s10' },
    A: { symbol: 'A', name: '면적 또는 벡터자위 (A)', unit: 'm² (또는 Wb/m)', condition: '극판·단면의 넓이 A 또는 B = ∇×A의 벡터자위', sectionId: 'ch07-s06' },
    d: { symbol: 'd', name: '극판 간격 / 거리', unit: 'm', condition: '평행판 사이 간격 또는 도체 간 거리', sectionId: 'ch06-s02' },
    t: { symbol: 't', name: '시간 (Time)', unit: 's', condition: '시변 전자계에서 편미분 ∂/∂t의 기준 변수', sectionId: 'ch09-s01' },
    '∇': { symbol: '∇', name: '델 연산자 (Del operator)', unit: '1/m', condition: '공간 편미분 연산자; 기울기(∇V), 발산(∇·), 회전(∇×)', sectionId: 'ch04-s06' },
    '∂/∂t': { symbol: '∂/∂t', name: '시간 편미분 (Time derivative)', unit: '1/s', condition: '공간 좌표를 고정한 채 시간에 따른 변화율; 정적 극한에서는 0', sectionId: 'ch09-s03' },
    v: { symbol: 'v', name: '속도 / 표류속도 (Velocity)', unit: 'm/s', condition: '크기(속력)와 방향을 함께 갖는 벡터; 자기력 q(v×B)에서 속력은 불변', sectionId: 'ch01-s01' },
    x: { symbol: 'x', name: '직각좌표 x', unit: 'm', condition: '오른손 직각좌표계의 첫 번째 축 위치', sectionId: 'ch01-s03' },
    y: { symbol: 'y', name: '직각좌표 y', unit: 'm', condition: '오른손 직각좌표계의 두 번째 축 위치', sectionId: 'ch01-s03' },
    z: { symbol: 'z', name: '직각좌표 z', unit: 'm', condition: '오른손 직각좌표계의 세 번째 축(높이) 위치', sectionId: 'ch01-s03' },
    R: { symbol: 'R', name: '거리벡터 크기 / 합력 / 자기저항', unit: 'm (또는 N, A·turns/Wb)', condition: '원천→관측점 거리 R = |r−r′|, 합력 R = A+B 또는 자기회로의 자기저항', sectionId: 'ch02-s01' }
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function symMi(key, display, bold) {
    var text = display || key;
    var variant = bold ? ' mathvariant="bold"' : '';
    if (!SYMBOLS[key]) {
      return '<mi' + variant + '>' + escapeHtml(text) + '</mi>';
    }
    return '<mi class="em-sym" tabindex="0" role="button" data-sym="' + escapeHtml(key) + '"' + variant + '>' + escapeHtml(text) + '</mi>';
  }

  function symMo(key, display) {
    var text = display || key;
    if (!SYMBOLS[key]) return '<mo>' + escapeHtml(text) + '</mo>';
    return '<mo class="em-sym" tabindex="0" role="button" data-sym="' + escapeHtml(key) + '">' + escapeHtml(text) + '</mo>';
  }

  function wrapMath(inner, rawText) {
    return '<math display="block" aria-label="' + escapeHtml(rawText) + '">' + inner + '</math>';
  }

  function frac(num, den) {
    return '<mfrac><mrow>' + num + '</mrow><mrow>' + den + '</mrow></mfrac>';
  }

  function dtFormula(symKey) {
    return '<mrow class="em-sym" tabindex="0" role="button" data-sym="∂/∂t">' +
      frac('<mo>∂</mo>' + symMi(symKey, symKey, symKey === 'B' || symKey === 'D'), '<mo>∂</mo>' + symMi('t')) +
      '</mrow>';
  }

  function getCuratedMathML(formulaText, sectionId) {
    var t = (formulaText || '').trim();
    if (t === '∇·D = ρ자유') {
      return wrapMath(symMo('∇') + '<mo>·</mo>' + symMi('D', 'D', true) + '<mo>=</mo><msub>' + symMi('ρ') + '<mtext>자유</mtext></msub>', t);
    }
    if (t === '∇·B = 0') {
      return wrapMath(symMo('∇') + '<mo>·</mo>' + symMi('B', 'B', true) + '<mo>=</mo><mn>0</mn>', t);
    }
    if (t === '∇×E = −∂B/∂t') {
      return wrapMath(symMo('∇') + '<mo>×</mo>' + symMi('E', 'E', true) + '<mo>=</mo><mo>−</mo>' + dtFormula('B'), t);
    }
    if (t === '∇×H = J자유 + ∂D/∂t') {
      return wrapMath(symMo('∇') + '<mo>×</mo>' + symMi('H', 'H', true) + '<mo>=</mo><msub>' + symMi('J', 'J', true) + '<mtext>자유</mtext></msub><mo>+</mo>' + dtFormula('D'), t);
    }
    if (t === '∯∂V D·dS⃗ = Q자유,내부') {
      return wrapMath('<msub><mo>∯</mo><mrow><mo>∂</mo><mi>V</mi></mrow></msub>' + symMi('D', 'D', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">S</mi><mo>=</mo><msub>' + symMi('Q') + '<mtext>자유,내부</mtext></msub>', t);
    }
    if (t === '∯∂V B·dS⃗ = 0') {
      return wrapMath('<msub><mo>∯</mo><mrow><mo>∂</mo><mi>V</mi></mrow></msub>' + symMi('B', 'B', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">S</mi><mo>=</mo><mn>0</mn>', t);
    }
    if (t === '∮∂S E·dℓ = −d/dt ∬S B·dS⃗') {
      return wrapMath('<msub><mo>∮</mo><mrow><mo>∂</mo><mi>S</mi></mrow></msub>' + symMi('E', 'E', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">ℓ</mi><mo>=</mo><mo>−</mo>' + frac('<mi>d</mi>', '<mi>d</mi>' + symMi('t')) + '<msub><mo>∬</mo><mi>S</mi></msub>' + symMi('B', 'B', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">S</mi>', t);
    }
    if (t === '∮∂S H·dℓ = ∬S (J자유 + ∂D/∂t)·dS⃗') {
      return wrapMath('<msub><mo>∮</mo><mrow><mo>∂</mo><mi>S</mi></mrow></msub>' + symMi('H', 'H', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">ℓ</mi><mo>=</mo><msub><mo>∬</mo><mi>S</mi></msub><mo>(</mo><msub>' + symMi('J', 'J', true) + '<mtext>자유</mtext></msub><mo>+</mo>' + dtFormula('D') + '<mo>)</mo><mo>·</mo><mi>d</mi><mi mathvariant="bold">S</mi>', t);
    }

    switch (sectionId) {
      case 'ch03-s02':
        return wrapMath('<msub><mo>∯</mo><mi>S</mi></msub>' + symMi('D', 'D', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">S</mi><mo>=</mo><msub>' + symMi('Q') + '<mtext>내부</mtext></msub>', t);
      case 'ch04-s04':
        return wrapMath(symMi('V') + '<mo>=</mo>' + frac(symMi('q'), '<mn>4</mn><mi>π</mi>' + symMi('ε₀') + symMi('r')) + '<mspace width="1.4em"/>' + symMi('E', 'E', true) + '<mo>=</mo>' + frac(symMi('q'), '<mn>4</mn><mi>π</mi>' + symMi('ε₀') + '<msup>' + symMi('r') + '<mn>2</mn></msup>') + '<msub><mi mathvariant="bold">a</mi>' + symMi('r') + '</msub>', t);
      case 'ch05-s08':
        return wrapMath('<msub>' + symMi('E') + '<mrow><mn>1</mn><mi>t</mi></mrow></msub><mo>=</mo><msub>' + symMi('E') + '<mrow><mn>2</mn><mi>t</mi></mrow></msub><mspace width="1.2em"/><msub>' + symMi('D') + '<mrow><mn>1</mn><mi>n</mi></mrow></msub><mo>=</mo><msub>' + symMi('D') + '<mrow><mn>2</mn><mi>n</mi></mrow></msub><mo>⇒</mo><msub>' + symMi('ε') + '<mn>1</mn></msub><msub>' + symMi('E') + '<mrow><mn>1</mn><mi>n</mi></mrow></msub><mo>=</mo><msub>' + symMi('ε') + '<mn>2</mn></msub><msub>' + symMi('E') + '<mrow><mn>2</mn><mi>n</mi></mrow></msub>', t);
      case 'ch06-s02':
        return wrapMath(symMi('C') + '<mo>=</mo>' + frac(symMi('ε') + symMi('A'), symMi('d')) + '<mspace width="1.2em"/>' + symMi('Q') + '<mo>=</mo>' + symMi('C') + symMi('V') + '<mspace width="1.2em"/>' + symMi('E') + '<mo>=</mo>' + frac(symMi('V'), symMi('d')) + '<mo>=</mo>' + frac(symMi('Q'), symMi('ε') + symMi('A')), t);
      case 'ch06-s03':
        return wrapMath('<mtext>원통</mtext><mspace width="0.4em"/><msup>' + symMi('C') + '<mo>′</mo></msup><mo>=</mo>' + frac('<mn>2</mn><mi>π</mi>' + symMi('ε'), '<mi>ln</mi><mo>(</mo><mi>b</mi><mo>/</mo><mi>a</mi><mo>)</mo>') + '<mspace width="1.2em"/><mtext>구</mtext><mspace width="0.4em"/>' + symMi('C') + '<mo>=</mo>' + frac('<mn>4</mn><mi>π</mi>' + symMi('ε') + '<mi>a</mi><mi>b</mi>', '<mi>b</mi><mo>−</mo><mi>a</mi>'), t);
      case 'ch06-s06':
        return wrapMath('<msup>' + symMo('∇') + '<mn>2</mn></msup>' + symMi('V') + '<mo>=</mo><mo>−</mo>' + frac('<msub>' + symMi('ρ') + '<mi>v</mi></msub>', symMi('ε')), t);
      case 'ch07-s01':
        return wrapMath('<mi>d</mi>' + symMi('H', 'H', true) + '<mo>=</mo>' + frac(symMi('I') + '<mi>d</mi><mi mathvariant="bold">ℓ</mi><mo>×</mo><mover><mi mathvariant="bold">R</mi><mo>^</mo></mover>', '<mn>4</mn><mi>π</mi><msup><mi>R</mi><mn>2</mn></msup>') + '<mspace width="1.2em"/><msub>' + symMi('B') + '<mi>z</mi></msub><mo>=</mo>' + frac(symMi('μ₀') + symMi('I') + '<msup><mi>a</mi><mn>2</mn></msup>', '<mn>2</mn><msup><mrow><mo>(</mo><msup><mi>a</mi><mn>2</mn></msup><mo>+</mo><msup><mi>z</mi><mn>2</mn></msup><mo>)</mo></mrow><mrow><mn>3</mn><mo>/</mo><mn>2</mn></mrow></msup>'), t);
      case 'ch07-s02':
        return wrapMath('<mo>∮</mo>' + symMi('H', 'H', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">ℓ</mi><mo>=</mo><msub>' + symMi('I') + '<mtext>내부</mtext></msub><mspace width="1.2em"/><msub>' + symMi('H') + symMi('φ') + '</msub><mo>=</mo>' + frac(symMi('I'), '<mn>2</mn><mi>π</mi>' + symMi('ρ')), t);
      case 'ch08-s01':
        return wrapMath(symMi('F', 'F', true) + '<mo>=</mo>' + symMi('q') + '<mo>(</mo>' + symMi('E', 'E', true) + '<mo>+</mo><mi mathvariant="bold">v</mi><mo>×</mo>' + symMi('B', 'B', true) + '<mo>)</mo><mspace width="1.2em"/>' + symMi('r') + '<mo>=</mo>' + frac('<mi>m</mi><msub><mi>v</mi><mo>⊥</mo></msub>', '<mo>|</mo>' + symMi('q') + '<mo>|</mo>' + symMi('B')), t);
      case 'ch08-s07':
        return wrapMath('<msub>' + symMi('B') + '<mrow><mn>1</mn><mi>n</mi></mrow></msub><mo>=</mo><msub>' + symMi('B') + '<mrow><mn>2</mn><mi>n</mi></mrow></msub><mspace width="1.2em"/><msub>' + symMi('H') + '<mrow><mn>1</mn><mi>t</mi></mrow></msub><mo>=</mo><msub>' + symMi('H') + '<mrow><mn>2</mn><mi>t</mi></mrow></msub><mspace width="0.5em"/><mtext>(K = 0)</mtext>', t);
      case 'ch09-s01':
        return wrapMath(symMi('Φ') + '<mo>=</mo><mo>∬</mo>' + symMi('B', 'B', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">S</mi><mspace width="1.2em"/>' + symMi('λ') + '<mo>=</mo><mi>N</mi>' + symMi('Φ') + '<mspace width="1.2em"/>' + symMi('ℰ') + '<mo>=</mo><mo>−</mo>' + frac('<mi>d</mi>' + symMi('λ'), '<mi>d</mi>' + symMi('t')), t);
      case 'ch09-s02':
        return wrapMath('<msub>' + symMi('I') + '<mi>D</mi></msub><mo>=</mo>' + frac('<mi>d</mi>', '<mi>d</mi>' + symMi('t')) + '<mo>∬</mo>' + symMi('D', 'D', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">S</mi><mspace width="1.2em"/><mo>∮</mo>' + symMi('H', 'H', true) + '<mo>·</mo><mi>d</mi><mi mathvariant="bold">ℓ</mi><mo>=</mo><msub>' + symMi('I') + '<mtext>전도</mtext></msub><mo>+</mo><msub>' + symMi('I') + '<mi>D</mi></msub>', t);
      case 'ch09-s05':
        return wrapMath(symMi('V') + '<mo>(</mo>' + symMi('r') + '<mo>,</mo>' + symMi('t') + '<mo>)</mo><mo>=</mo>' + frac('<mn>1</mn>', '<mn>4</mn><mi>π</mi>' + symMi('ε₀')) + '<mo>∫</mo>' + frac(symMi('ρ') + '<mo>(</mo><msup><mi>r</mi><mo>′</mo></msup><mo>,</mo><msub>' + symMi('t') + '<mi>r</mi></msub><mo>)</mo>', '<mi>R</mi>') + '<mi>d</mi><msup><mi>τ</mi><mo>′</mo></msup><mspace width="1.0em"/>' + symMi('A', 'A', true) + '<mo>=</mo>' + frac(symMi('μ₀'), '<mn>4</mn><mi>π</mi>') + '<mo>∫</mo>' + frac(symMi('J', 'J', true) + '<mo>(</mo><msup><mi>r</mi><mo>′</mo></msup><mo>,</mo><msub>' + symMi('t') + '<mi>r</mi></msub><mo>)</mo>', '<mi>R</mi>') + '<mi>d</mi><msup><mi>τ</mi><mo>′</mo></msup>', t);
      default:
        return null;
    }
  }

  var SUB_MAP = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
    'ₓ': 'x', 'ᵧ': 'y', '𝓏': 'z', 'ᵣ': 'r', 'ₙ': 'n', 'ₜ': 't', 'ᵥ': 'v', 'ᴅ': 'D', 'ᴿ': 'R', 'ᵦ': 'b', 'ᵢ': 'i',
    '²': '2', '³': '3'
  };

  function renderGenericMathML(formulaText) {
    var tokens = String(formulaText || '').match(/ε₀|μ₀|∂\/∂t|[가-힣]+|[0-9]+(?:\.[0-9]+)?|[A-Za-z∇Φℰλρφθεμ]|[₀₁₂₃₄ₓᵧ𝓏ᵣₙₜᵥᴅᴿᵦᵢ²³]|[·×=+\-−/()\[\],∮∯∬∫≤≥≈≠→<>|]|\s+/g);
    if (!tokens || !tokens.length) return escapeHtml(formulaText);

    var out = '';
    for (var i = 0; i < tokens.length; i++) {
      var tk = tokens[i];
      if (/^\s+$/.test(tk)) {
        if (tk.length >= 3) out += '<mspace width="1em"/>';
        continue;
      }
      if (tk === 'ε₀' || tk === 'μ₀' || tk === '∂/∂t') {
        out += tk === '∂/∂t' ? symMo(tk) : symMi(tk);
        continue;
      }
      if (/^[0-9]+(?:\.[0-9]+)?$/.test(tk)) {
        out += '<mn>' + tk + '</mn>';
        continue;
      }
      if (/^[가-힣]+$/.test(tk)) {
        out += '<mtext>' + escapeHtml(tk) + '</mtext>';
        continue;
      }
      if (/^[²³]$/.test(tk)) {
        out += '<mo>^</mo><mn>' + SUB_MAP[tk] + '</mn>';
        continue;
      }
      if (SUB_MAP[tk]) {
        out += '<msub><mo></mo><mi>' + SUB_MAP[tk] + '</mi></msub>';
        continue;
      }
      if (/^[·×=+\-−/()\[\],∮∯∬∫≤≥≈≠→<>|]$/.test(tk)) {
        out += '<mo>' + escapeHtml(tk) + '</mo>';
        continue;
      }
      if (tk === '∇') {
        out += symMo('∇');
        continue;
      }
      out += symMi(tk);
    }
    return wrapMath(out, formulaText);
  }

  function renderFormulaHTML(formulaText, sectionId) {
    var curated = getCuratedMathML(formulaText, sectionId);
    if (curated) return curated;
    return renderGenericMathML(formulaText);
  }

  var LABEL_RULES = [
    [/방위각|φ/i, 'φ'],
    [/극각|θ|각도|사잇각/i, 'θ'],
    [/반지름|축에서 거리|거리\s*r|거리\s*R|탐침|중심 간/i, 'r'],
    [/원통|선전하|전하밀도/i, 'ρ'],
    [/전기장|전장|\bE[ₓᵧ𝓏]?\b/i, 'E'],
    [/전속밀도|\bD\b/i, 'D'],
    [/자속밀도|\bB\b/i, 'B'],
    [/자계의 세기|\bH\b/i, 'H'],
    [/전위|전압|역바이어스|내장전압/i, 'V'],
    [/전하량|전하\s*q/i, 'q'],
    [/시험전하|총전하|\bQ\b/i, 'Q'],
    [/전류|권선 전류/i, 'I'],
    [/전류밀도/i, 'J'],
    [/유전율|유전체/i, 'ε'],
    [/투자율|자성체|매질/i, 'μ'],
    [/자속|자극/i, 'Φ'],
    [/쇄교/i, 'λ'],
    [/기전력/i, 'ℰ'],
    [/정전용량|\bC\b/i, 'C'],
    [/인덕턴스|결합계수/i, 'M'],
    [/면적|넓이|폭/i, 'A'],
    [/간격|공극/i, 'd'],
    [/시간|시각|충전/i, 't'],
    [/힘/i, 'F'],
    [/일|에너지|공핍/i, 'W'],
    [/속력|속도/i, 'v'],
    [/x\s*좌표/i, 'x'],
    [/y\s*좌표/i, 'y'],
    [/z\s*좌표/i, 'z']
  ];

  function extractSymbolsFromLabel(labelText) {
    var found = [];
    var text = String(labelText || '');
    LABEL_RULES.forEach(function (rule) {
      if (rule[0].test(text) && found.indexOf(rule[1]) === -1) {
        found.push(rule[1]);
      }
    });
    return found;
  }

  function ensureInspector(wrapEl) {
    var next = wrapEl.nextElementSibling;
    if (next && next.classList && next.classList.contains('symbol-inspector')) {
      return next;
    }
    var box = document.createElement('div');
    box.className = 'symbol-inspector';
    box.hidden = true;
    box.innerHTML =
      '<div class="symbol-inspector-head">' +
        '<strong class="sym-title"></strong>' +
        '<button type="button" class="btn-inline sym-close">닫기</button>' +
      '</div>' +
      '<p class="sym-meta"></p>' +
      '<p class="sym-cond"></p>' +
      '<a class="sym-link" href="#">관련 절 보기 →</a>';
    wrapEl.after(box);
    box.querySelector('.sym-close').addEventListener('click', function () {
      box.hidden = true;
      wrapEl.querySelectorAll('.em-sym.is-selected').forEach(function (el) {
        el.classList.remove('is-selected');
      });
    });
    return box;
  }

  function highlightSymbols(containerEl, symList) {
    if (!containerEl) return;
    var activeSet = Array.isArray(symList) ? symList : [];
    containerEl.querySelectorAll('.em-sym').forEach(function (el) {
      var key = el.getAttribute('data-sym');
      el.classList.toggle('is-active', activeSet.indexOf(key) !== -1);
    });
  }

  function mountInteractiveFormula(containerEl, formulaText, opts) {
    if (!containerEl || !formulaText) return;
    var options = opts || {};
    var sectionId = options.sectionId || '';

    containerEl.classList.add('em-math-wrap');
    containerEl.setAttribute('data-raw-formula', formulaText);
    containerEl.innerHTML = renderFormulaHTML(formulaText, sectionId);

    var inspector = ensureInspector(containerEl);

    function openSymbol(el) {
      if (containerEl.classList.contains('is-blurred')) return;
      var key = el.getAttribute('data-sym');
      var info = SYMBOLS[key];
      if (!info) return;

      containerEl.querySelectorAll('.em-sym.is-selected').forEach(function (prev) {
        prev.classList.remove('is-selected');
      });
      containerEl.querySelectorAll('.em-sym[data-sym="' + key + '"]').forEach(function (match) {
        match.classList.add('is-selected');
      });

      inspector.querySelector('.sym-title').textContent = info.symbol + ' — ' + info.name;
      inspector.querySelector('.sym-meta').textContent = 'SI 단위: ' + info.unit;
      inspector.querySelector('.sym-cond').textContent = '성립 조건: ' + info.condition;

      var linkEl = inspector.querySelector('.sym-link');
      var indexList = global.EM_BOOK_INDEX || [];
      var target = indexList.find(function (item) { return item.sectionId === info.sectionId; });
      if (target) {
        linkEl.href = target.href;
        linkEl.textContent = target.chapter + '.' + target.sectionNumber + ' ' + target.title + ' 열기 →';
        linkEl.hidden = false;
      } else {
        linkEl.hidden = true;
      }
      inspector.hidden = false;
    }

    if (!containerEl.dataset.symBound) {
      containerEl.dataset.symBound = '1';
      containerEl.addEventListener('click', function (event) {
        var target = event.target.closest ? event.target.closest('.em-sym') : null;
        if (target) openSymbol(target);
      });
      containerEl.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        var target = event.target.closest ? event.target.closest('.em-sym') : null;
        if (!target) return;
        event.preventDefault();
        openSymbol(target);
      });
    }
  }

  var api = {
    SYMBOLS: SYMBOLS,
    renderFormulaHTML: renderFormulaHTML,
    extractSymbolsFromLabel: extractSymbolsFromLabel,
    highlightSymbols: highlightSymbols,
    mountInteractiveFormula: mountInteractiveFormula
  };

  if (global) {
    global.EMMathEngine = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
