/* DS GAMES · 휴식 알림
   Counts time spent on game pages (across all games, kept in localStorage). After a long stretch of play it shows a
   playful "take a break" card. A 5-minute rest screen follows if accepted; "one more game" snoozes for 5 minutes and the
   messages get cheekier each time. Being away from the games for 10 minutes counts as a rest and starts over. */
(function(){
  'use strict';
  var KEY = 'dsRest', FIRST = 20 * 60e3, SNOOZE = 5 * 60e3, IDLE_RESET = 10 * 60e3, REST = 5 * 60e3, STEP = 5e3;
  var MSGS = [
    [ // first nudge
      ['🎮 벌써 20분째 플레이 중!', '눈도 잠깐 <b>게임 오버</b>가 필요해요.<br>화면 말고 먼 곳을 한번 봐 줄까요?'],
      ['✋ 손가락이 파업을 예고했어요', '“우리도 쉬는 시간 달라!”<br>잠깐 쉬었다 오면 더 빨라질 거예요.'],
      ['☁️ 창밖도 그래픽이 꽤 좋아요', '해상도 무한대, 프레임 끊김 없음!<br>잠깐 바깥 구경하고 올까요?'],
      ['🔋 대성이 배터리 잔량 확인 중…', '휴대폰 말고 <b>대성이 배터리</b>요.<br>충전하는 방법: 물 한 잔 + 기지개!']
    ],
    [ // after one "one more"
      ['🤖 “딱 한 판만”… 기계는 다 세고 있어요', '방금도 딱 한 판이었죠?<br>이번엔 진짜로 쉬어 볼까요? 😏'],
      ['💪 지금 쉬면 다음 판 실력 +10 버프!', '(진짜예요… 아마도)<br>5분 쉬고 와서 최고 기록 깨러 가요.'],
      ['👀 눈알이 살려 달래요', '깜빡깜빡… 너무 오래 봤대요.<br>눈 감고 숫자 열까지만 세어 줄래요?']
    ],
    [ // and again
      ['🏪 오락실 사장님이 셔터를 내리는 중', '“잠깐 청소 좀 하고 다시 열게요~”<br>5분 뒤에 다시 놀러 오세요!'],
      ['📡 엄마 레이더 작동 감지!', '지금이 바로 쉬는 척… 아니, 진짜 쉴 타이밍!<br>물 한 잔 마시고 오면 딱 좋아요.'],
      ['🐢 게임 속 캐릭터들도 쉬는 중', '블록도, 폭탄도, 돌도 다 누워 있어요.<br>대성이도 같이 쉬어요 😴'],
      ['🏆 오늘의 숨은 업적: “쉴 줄 아는 고수”', '진짜 고수는 멈출 때를 안대요.<br>지금 업적 달성하러 가요!']
    ]
  ];
  var TIPS = ['🌳 창밖 먼 곳을 20초 동안 바라보기', '🙆 어깨를 앞뒤로 10번씩 빙글빙글', '💧 물 한 잔 마시기', '👐 손목을 털고 손가락 쫙 펴기',
    '😌 눈을 꼭 감았다 뜨기 5번', '🧍 일어나서 기지개 쭉~', '🚶 방 한 바퀴 걷고 오기', '🌬️ 크게 숨 들이쉬고 천천히 내쉬기 3번'];

  function load(){ try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch(e){ return {}; } }
  function save(s){ try { localStorage.setItem(KEY, JSON.stringify(s)); } catch(e){} }
  function fresh(){ return { active: 0, nextAt: FIRST, nudges: 0, last: Date.now(), restUntil: 0 }; }
  var S = load(); if(S.active == null) S = fresh();

  /* ---------- UI ---------- */
  var css = '' +
    '#dsRestOv{position:fixed;inset:0;z-index:9999;display:none;place-items:center;padding:18px;background:rgba(4,4,12,.82);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font-family:Pretendard,system-ui,-apple-system,"Malgun Gothic",sans-serif}' +
    '#dsRestOv.show{display:grid}' +
    '#dsRestOv .rc{width:min(370px,100%);text-align:center;padding:24px 18px 18px;border-radius:20px;color:#ecebff;' +
      'background:linear-gradient(180deg,rgba(40,34,80,.97),rgba(14,12,30,.98));border:1px solid rgba(255,210,63,.45);box-shadow:0 24px 60px rgba(0,0,0,.7),0 0 40px rgba(255,210,63,.15);animation:dsRestIn .35s ease-out}' +
    '@keyframes dsRestIn{0%{transform:scale(.85);opacity:0}100%{transform:scale(1);opacity:1}}' +
    '#dsRestOv .rk{font-size:11px;letter-spacing:.2em;color:#3ef0dd}' +
    '#dsRestOv h3{margin:8px 0 6px;font-size:22px;line-height:1.35;color:#ffd23f;text-shadow:0 0 12px rgba(255,210,63,.35);word-break:keep-all}' +
    '#dsRestOv p{margin:0;font-size:14px;line-height:1.6;color:#d6d4f2;word-break:keep-all}' +
    '#dsRestOv .rt{font:800 44px ui-monospace,Consolas,monospace;margin:14px 0 4px;color:#fff}' +
    '#dsRestOv .tip{margin:12px 0 0;padding:10px;border-radius:12px;background:rgba(255,255,255,.06);font-size:15px;min-height:44px;display:grid;place-items:center}' +
    '#dsRestOv button,#dsRestOv a{display:block;width:100%;height:48px;margin-top:10px;border-radius:12px;font:700 15px Pretendard,system-ui,"Malgun Gothic",sans-serif;cursor:pointer;text-decoration:none;line-height:48px}' +
    '#dsRestOv .ok{border:none;color:#04120f;background:linear-gradient(180deg,#5dfbe8,#22c9b6);box-shadow:0 3px 0 #11806f}' +
    '#dsRestOv .ok:disabled{opacity:.45;cursor:default}' +
    '#dsRestOv .more{border:1px solid rgba(160,160,230,.3);background:rgba(255,255,255,.05);color:#a9a6d8;font-size:13px}' +
    '#dsRestOv .home{border:1px solid rgba(255,210,63,.4);background:transparent;color:#ffd23f}';
  var ov = null;
  function ensure(){
    if(ov) return ov;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    ov = document.createElement('div'); ov.id = 'dsRestOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="rc"></div>';
    document.body.appendChild(ov);
    return ov;
  }
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
  function mins(ms){ return Math.max(1, Math.round(ms / 60e3)); }
  function homeHref(){ return 'index.html' + location.search; }

  function nudge(){
    var o = ensure(), lv = Math.min(MSGS.length - 1, S.nudges), m = pick(MSGS[lv]);
    var moreTxt = S.nudges === 0 ? '딱 한 판만 더 할래요 🙏' : S.nudges === 1 ? '진짜 진짜 한 판만… 🥺' : '마지막이라고 약속할게요… 🤞';
    o.querySelector('.rc').innerHTML = '<div class="rk">DS GAMES · 쉬는 시간 알림</div><h3>' + m[0] + '</h3><p>' + m[1] +
      '<br><span style="color:#8f8db8;font-size:12px">쉬지 않고 약 ' + mins(S.active) + '분 동안 놀았어요</span></p>' +
      '<button class="ok" type="button" data-a="rest">좋아요, 5분 쉴게요 🧘</button>' +
      '<button class="more" type="button" data-a="more">' + moreTxt + '</button>';
    o.classList.add('show');
    o.querySelector('[data-a=rest]').onclick = function(){ S.restUntil = Date.now() + REST; save(S); restScreen(); };
    o.querySelector('[data-a=more]').onclick = function(){ S.nudges++; S.nextAt = S.active + (S.nudges >= 2 ? SNOOZE * .6 : SNOOZE); save(S); o.classList.remove('show'); };
  }
  var restTimer = null;
  function restScreen(){
    var o = ensure(), tipI = Math.floor(Math.random() * TIPS.length);
    o.querySelector('.rc').innerHTML = '<div class="rk">휴식 중 · 잠깐 멈춤</div><h3>🧘 5분만 쉬어 가요</h3>' +
      '<p>그동안 이것 중 하나 해 볼까요?</p><div class="tip" id="dsRestTip"></div><div class="rt" id="dsRestT">5:00</div>' +
      '<button class="ok" type="button" data-a="done" disabled>다 쉬었어요! 다시 놀기</button>' +
      '<a class="home" href="' + homeHref() + '">게임 목록으로</a>';
    o.classList.add('show');
    var tipEl = o.querySelector('#dsRestTip'), tEl = o.querySelector('#dsRestT'), done = o.querySelector('[data-a=done]'), n = 0;
    tipEl.textContent = TIPS[tipI];
    clearInterval(restTimer);
    restTimer = setInterval(function(){
      var left = S.restUntil - Date.now();
      if(++n % 8 === 0){ tipI = (tipI + 1) % TIPS.length; tipEl.textContent = TIPS[tipI]; }
      if(left <= 0){
        clearInterval(restTimer); tEl.textContent = '끝! 👏'; done.disabled = false;
        o.querySelector('.rc h3').textContent = '🎉 잘 쉬었어요!';
        return;
      }
      var s = Math.ceil(left / 1000); tEl.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    }, 250);
    done.onclick = function(){ S = fresh(); save(S); o.classList.remove('show'); };
  }

  /* ---------- clock ---------- */
  function tick(){
    var now = Date.now();
    S = load(); if(S.active == null) S = fresh();
    if(S.restUntil && now < S.restUntil){ if(!ov || !ov.classList.contains('show')) restScreen(); S.last = now; save(S); return; }
    if(S.restUntil && now >= S.restUntil){ S = fresh(); save(S); return; }
    if(now - (S.last || 0) > IDLE_RESET){ S = fresh(); save(S); return; }      // long enough away = rested
    if(document.hidden || (ov && ov.classList.contains('show'))){ S.last = now; save(S); return; }
    S.active += Math.min(now - (S.last || now), STEP * 2); S.last = now; save(S);
    if(S.active >= S.nextAt) nudge();
  }
  function boot(){
    var now = Date.now();
    if(now - (S.last || 0) > IDLE_RESET && !(S.restUntil && now < S.restUntil)) S = fresh();
    S.last = now; save(S);
    if(S.restUntil && now < S.restUntil) restScreen();
    setInterval(tick, STEP);
    document.addEventListener('visibilitychange', function(){ if(!document.hidden) tick(); });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.__rest = {
    state: function(){ return load(); },
    // test helpers: pretend lots of play time has passed / finish the rest now
    playFor: function(ms){ S = load(); S.active = (S.active || 0) + ms; S.last = Date.now(); save(S); tick(); },
    endRest: function(){ S = load(); S.restUntil = Date.now() - 1; save(S); }
  };
})();

/* ---------- pinch zoom guard (same guard as ds-core.js, installed once per page) ----------
   Older game pages load only rest.js, so the two-finger zoom is cancelled here as well.
   iOS ignores user-scalable=no; gesture events + multi-touch move defaults cover it.
   Single-finger taps, drags and normal scrolling are untouched. */
(function () {
  if (window.__dsZoomGuard) return;
  window.__dsZoomGuard = true;
  function block(e) { if (e.cancelable !== false) e.preventDefault(); }
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
    document.addEventListener(t, block, { passive: false });
  });
  document.addEventListener('touchmove', function (e) {
    if (e.touches && e.touches.length > 1) block(e);
  }, { passive: false });
})();
