/* إيمو — منطق التطبيق */
(function () {
  'use strict';

  const API = 'api.php';
  const LS = {
    history: 'emo_history_v1',
    facts: 'emo_facts_v1',
    reminders: 'emo_reminders_v1',
    greeted: 'emo_greeted_v1'
  };

  const el = {
    chat: document.getElementById('chat'),
    text: document.getElementById('text'),
    mic: document.getElementById('mic'),
    send: document.getElementById('send'),
    status: document.getElementById('status'),
    battfill: document.getElementById('battfill'),
    battpct: document.getElementById('battpct'),
    battery: document.querySelector('.battery'),
    thinking: document.getElementById('thinking'),
    hint: document.getElementById('hint')
  };

  let history = load(LS.history, []);
  let facts = load(LS.facts, []);
  let reminders = load(LS.reminders, []);
  let battery = { level: 1, charging: false, known: false };
  let busy = false;
  let currentMood = 'neutral';

  function load(k, d) {
    try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; }
  }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- الوش والحالة ---------- */
  function setMood(m) {
    currentMood = m || 'neutral';
    if (window.Face) Face.set(currentMood);
  }
  function setStatus(t) { el.status.textContent = t; }
  function showThinking(on) { el.thinking.classList.toggle('hidden', !on); setStatus(on ? 'بيفكر…' : 'صاحي'); }

  /* ---------- الرسايل ---------- */
  function addMsg(role, text, cls) {
    const d = document.createElement('div');
    d.className = 'msg ' + (cls || (role === 'user' ? 'user' : 'bot'));
    d.textContent = text;
    el.chat.appendChild(d);
    el.chat.scrollTop = el.chat.scrollHeight;
    return d;
  }

  /* ---------- البطارية ---------- */
  function paintBattery() {
    const pct = Math.round(battery.level * 100);
    el.battfill.style.width = Math.max(4, pct) + '%';
    el.battpct.textContent = pct + '%';
    el.battery.classList.toggle('low', pct <= 20 && !battery.charging);
    el.battery.classList.toggle('charging', battery.charging);
  }
  let lowWarnedAt = 0;
  function maybeComplain() {
    const low = battery.level <= 0.2 && !battery.charging;
    if (!low) return;
    if (Date.now() - lowWarnedAt < 30 * 60 * 1000) return;
    lowWarnedAt = Date.now();
    const line = 'بطاريتي ' + Math.round(battery.level * 100) + '%… أنا تعبان خالص، حطني على الشاحن بقى. هقف في الركن لحد ما أفصل وانسى كل ذكرياتي معاك.';
    setMood('tired');
    addMsg('bot', line);
    history.push({ role: 'assistant', content: line });
    history = history.slice(-40);
    save(LS.history, history);
    speak(line);
  }
  if (navigator.getBattery) {
    navigator.getBattery().then(b => {
      battery.known = true;
      const sync = () => {
        battery.level = b.level; battery.charging = b.charging;
        paintBattery();
        if (battery.charging) { if (currentMood === 'tired') setMood('happy'); }
        else maybeComplain();
      };
      sync();
      b.addEventListener('levelchange', sync);
      b.addEventListener('chargingchange', sync);
    }).catch(() => paintBattery());
  } else { paintBattery(); }

  /* ---------- الكلام ---------- */
  let voice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices() || [];
    const ar = vs.filter(v => /^ar/i.test(v.lang));
    voice = ar.find(v => /ar-EG|ar_EG/i.test(v.lang)) || ar.find(v => /ar-SA|ar_SA/i.test(v.lang)) || ar[0] || null;
  }
  let voiceHintShown = false;
  function checkVoice() {
    pickVoice();
    if (voice || voiceHintShown) return;
    voiceHintShown = true;
    addMsg('sys', 'ملاحظة: مفيش صوت عربي متثبت على التليفون. روح إعدادات ← اللغة والإدخال ← تحويل النص لكلام (TTS) ← نزّل حزمة الصوت العربي، وبعدها اقفل التطبيق وافتحه تاني.', 'sys');
  }
  if ('speechSynthesis' in window) {
    checkVoice();
    speechSynthesis.onvoiceschanged = checkVoice;
    setTimeout(checkVoice, 2500);
  }
  function speak(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : 'ar-EG';
      u.rate = 1.02;
      u.pitch = 1.25;
      u.onstart = () => { Face.talking(true); setStatus('بيتكلم…'); };
      u.onend = () => { Face.talking(false); setStatus('صاحي'); };
      u.onerror = () => { Face.talking(false); setStatus('صاحي'); };
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ---------- الاستماع ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, listening = false;
  function startListening() {
    if (!SR) { addMsg('sys', 'المتصفح ده مش بيدعم الكتابة بالصوت. اكتب بس.', 'sys'); return; }
    if (listening) { rec && rec.stop(); return; }
    rec = new SR();
    rec.lang = 'ar-EG';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let finalText = '';
    rec.onstart = () => {
      listening = true; el.mic.classList.add('on'); setStatus('بيسمعك…');
      setMood('thinking');
    };
    rec.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      el.text.value = (finalText || interim).trim();
    };
    rec.onerror = (e) => {
      listening = false; el.mic.classList.remove('on'); setStatus('صاحي'); setMood('neutral');
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        addMsg('sys', 'المايك مقفول. افتح صلاحية المايك للتطبيق من إعدادات المتصفح.', 'sys');
      }
    };
    rec.onend = () => {
      listening = false; el.mic.classList.remove('on'); setStatus('صاحي');
      const t = el.text.value.trim();
      if (t) { el.text.value = ''; send(t); } else setMood('neutral');
    };
    try { rec.start(); } catch (e) { listening = false; el.mic.classList.remove('on'); }
  }

  /* ---------- المكالمة للسيرفر ---------- */
  async function callApi(payload) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  async function send(text, opts) {
    opts = opts || {};
    if (busy) return;
    busy = true;
    el.hint.classList.add('hidden');
    if (!opts.silent) {
      addMsg('user', text);
      history.push({ role: 'user', content: text });
    } else {
      history.push({ role: 'system', content: text });
    }
    history = history.slice(-40);
    save(LS.history, history);

    showThinking(true);
    if (currentMood === 'neutral') setMood('thinking');

    try {
      const data = await callApi({
        messages: history.map(m => ({ role: m.role, content: m.content })),
        facts: facts.slice(-40),
        ctx: {
          battery: Math.round(battery.level * 100),
          charging: !!battery.charging,
          time: new Date().toLocaleString('ar-EG', { hour12: true }),
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone || ''
        }
      });

      if (data.error) throw new Error(data.error);
      const reply = (data.reply || '').trim() || 'همم… مخدتش بالي، قولي تاني.';
      setMood(data.mood || 'neutral');
      addMsg('bot', reply);
      history.push({ role: 'assistant', content: reply });
      history = history.slice(-40);
      save(LS.history, history);

      if (Array.isArray(data.remember) && data.remember.length) {
        data.remember.forEach(f => { if (typeof f === 'string' && f.trim()) facts.push(f.trim()); });
        facts = facts.slice(-60);
        save(LS.facts, facts);
      }

      speak(reply);

      if (data.action) handleAction(data.action);
    } catch (err) {
      setMood('sad');
      addMsg('sys', 'مش قادر أوصل للمخ بتاعي دلوقتي. جرّب تاني بعد شوية.', 'sys');
    } finally {
      showThinking(false);
      busy = false;
      if (currentMood === 'thinking') setMood('neutral');
    }
  }

  /* ---------- الأدوات ---------- */
  async function handleAction(a) {
    if (!a || !a.type) return;
    if (a.type === 'remind' && a.in_seconds) {
      const at = Date.now() + Math.max(5, Math.min(86400 * 7, Number(a.in_seconds))) * 1000;
      reminders.push({ id: 'r' + Date.now(), at, text: a.text || 'فكّرني' });
      save(LS.reminders, reminders);
      addMsg('sys', '⏰ هفكّرك: ' + (a.text || '') + ' — ' + new Date(at).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }), 'sys');
      if (window.Notification && Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch (e) {}
      }
      return;
    }
    if (a.type === 'weather') {
      const city = a.city || 'Cairo';
      try {
        const r = await fetch(API + '?action=weather&city=' + encodeURIComponent(city));
        const w = await r.json();
        if (w && w.text) send('[بيانات الطقس الحقيقية: ' + w.text + '] رد على المستخدم بالبيانات دي باختصار وبأسلوبك.', { silent: true });
      } catch (e) {}
    }
  }

  function checkReminders() {
    const now = Date.now();
    const due = reminders.filter(r => r.at <= now);
    if (!due.length) return;
    reminders = reminders.filter(r => r.at > now);
    save(LS.reminders, reminders);
    due.forEach(r => {
      addMsg('bot', '⏰ ' + r.text);
      speak('فكرتك: ' + r.text);
      if (window.Notification && Notification.permission === 'granted') {
        try { new Notification('إيمو', { body: r.text, icon: 'icon-192.png' }); } catch (e) {}
      }
    });
  }
  setInterval(checkReminders, 15000);

  /* ---------- أحداث الواجهة ---------- */
  el.send.addEventListener('click', () => {
    const t = el.text.value.trim();
    if (!t) return;
    el.text.value = '';
    send(t);
  });
  el.text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); el.send.click(); }
  });
  el.mic.addEventListener('click', startListening);
  el.chat.addEventListener('click', () => el.hint.classList.add('hidden'));

  /* ---------- أول تشغيل ---------- */
  function boot() {
    paintBattery();
    setMood('neutral');
    if (!localStorage.getItem(LS.greeted)) {
      localStorage.setItem(LS.greeted, '1');
      const hi = 'أهلاً! أنا إيمو. أنا روبوت صغير عايش على تليفونك، من غير عجل ولا تراي… بس لسه عندي وش وبحب أتكلم. قولي اسمك؟';
      addMsg('bot', hi);
      history.push({ role: 'assistant', content: hi });
      save(LS.history, history);
      setTimeout(() => speak(hi), 600);
    } else if (history.length) {
      // رجّع آخر رسايل باختصار
      history.slice(-6).forEach(m => {
        if (m.role === 'user') addMsg('user', m.content);
        else if (m.role === 'assistant') addMsg('bot', m.content);
      });
    }
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  boot();
})();
