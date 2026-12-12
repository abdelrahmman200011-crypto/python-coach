// 🐞 تحدّى تايكو (صلّح الباج) + 🚪 غرفة الهروب
// التقدّم في games/{uid} — شخصي ومالوش نقط في الترتيب.
import { useEffect, useRef, useState } from 'react';
import { useRoute, go } from '../../lib/hooks.js';
import { useGames, saveGames, saveDaily, useAllBugs, useAllRooms } from '../../lib/games.js';
import { BUGS, roomCode } from '../../data/challenges.js';
import { celebrate, cheer, sfx } from '../../lib/delight.js';
import { preloadPython, runCode } from '../../lib/runner.js';
import { looseOut } from '../../lib/grading.js';
import { CodeBlock, Progress, Spinner } from '../../components/ui.jsx';
import { TestResults } from '../../components/Question.jsx';
import CodeEditor from '../../components/CodeEditor.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import { n } from '../../lib/time.js';
import { todaysDaily, dailyStreak, nextDaily, dayKey } from '../../data/daily.js';
import { stashForPlayground, confirmReplace } from '../../lib/shares.js';

const save = (uid, patch) => saveGames(uid, patch).catch(console.warn);
const lsGet = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* مش مهم */ } };

function fmtMs(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${n(Math.floor(s / 60))}:${String(s % 60).padStart(2, '0').replace(/\d/g, (d) => n(+d))}`;
}

// محرر + زرار تشغيل التيستات (مشترك بين الباجز وأقفال «صلّح»)
function FixBox({ item, storeKey, onPass, onFail }) {
  const [code, setCode] = useState(() => lsGet(storeKey, item.code));
  const [res, setRes] = useState(null);
  const [running, setRunning] = useState(false);
  useEffect(() => { const t = setTimeout(() => lsSet(storeKey, code), 400); return () => clearTimeout(t); }, [code, storeKey]);
  const run = async () => {
    setRunning(true);
    const r = await runCode(code, item.tests, 6000);
    setRes(r); setRunning(false);
    const ok = r.total > 0 && r.passed === r.total;
    cheer(ok);
    if (ok) onPass(); else onFail?.();
  };
  return (
    <div className="stack sm">
      <CodeEditor value={code} onChange={setCode} />
      <div className="row gap wrap">
        <button className="btn primary" disabled={running} onClick={run}><Icon name="play" size={16} />{running ? 'بيشغّل…' : 'شغّل التيستات'}</button>
        <button className="btn ghost sm" onClick={() => { setCode(item.code); setRes(null); }}>رجّع كود تايكو</button>
      </div>
      <TestResults result={res} code={code} explain />
    </div>
  );
}

// ───────────────── 🐞 تحدّى تايكو ─────────────────
export function BugHunt({ profile }) {
  const [, , id] = useRoute();
  const games = useGames(profile.id);
  const BUGS = useAllBugs();
  useEffect(() => { preloadPython().catch(() => {}); }, []);
  if (games === undefined || !BUGS) return <Spinner />;
  const solved = games?.bugs || {};
  const firstOpen = BUGS.findIndex((b) => !solved[b.id]);
  const unlocked = (i) => firstOpen === -1 || i <= firstOpen;
  const idx = BUGS.findIndex((b) => b.id === id);
  if (idx >= 0 && unlocked(idx)) return <BugChallenge key={id} bug={BUGS[idx]} idx={idx} all={BUGS} uid={profile.id} solvedAt={solved[id]} />;

  const done = BUGS.filter((b) => solved[b.id]).length;
  return (
    <div className="stack sm">
      <div className="card game-head">
        <Tyko mood={done === BUGS.length ? 'laughing' : 'wink'} size={64} float />
        <div className="grow">
          <b>تايكو كتب كود… وبوّظه 🐞</b>
          <div className="small muted">صلّح الباج لحد ما التيستات كلها تعدّي. كل ما تحل واحد، اللي بعده يتفتح.</div>
          <Progress value={done} max={BUGS.length} tone="success" />
          <div className="small muted">صلّحت {n(done)} من {n(BUGS.length)}</div>
        </div>
      </div>
      <div className="game-grid">
        {BUGS.map((b, i) => {
          const open = unlocked(i);
          return (
            <button key={b.id} className={'game-tile' + (solved[b.id] ? ' done' : open ? ' open' : ' locked')} disabled={!open} onClick={() => go('practice/bugs/' + b.id)}>
              <span className="game-num">{solved[b.id] ? '✓' : open ? n(i + 1) : '🔒'}</span>
              <b>{b.title}</b>
              <small>{'⭐'.repeat(b.level)}{b.custom ? ' · 🆕 من الكوتش' : ''}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BugChallenge({ bug, idx, all: BUGS, uid, solvedAt }) {
  const [tries, setTries] = useState(0);
  const [hint, setHint] = useState(false);
  const [sol, setSol] = useState(false);
  const [won, setWon] = useState(false);
  const next = BUGS[idx + 1];
  const pass = () => {
    setWon(true);
    if (!solvedAt) { celebrate('win'); save(uid, { uid, bugs: { [bug.id]: Date.now() } }); }
  };
  return (
    <div className="stack sm">
      <button className="btn ghost sm back-btn" onClick={() => go('practice/bugs')}>→ كل التحديات</button>
      <div className="card game-head">
        <Tyko mood={won ? 'laughing' : tries >= 2 ? 'sad' : 'thinking'} size={64} />
        <div className="grow">
          <div className="small muted">تحدّي {n(idx + 1)} من {n(BUGS.length)} · {'⭐'.repeat(bug.level)}</div>
          <b>{bug.title}</b>
          {bug.tyko && <div className="speech">«{bug.tyko}»</div>}
        </div>
      </div>
      <FixBox item={bug} storeKey={'pc-bug-' + bug.id} onPass={pass} onFail={() => setTries((t) => t + 1)} />
      {!won && (
        <div className="row gap wrap">
          {!hint && bug.hint && <button className="btn ghost sm" onClick={() => setHint(true)}>💡 تلميح</button>}
          {tries >= 3 && !sol && <button className="btn ghost sm" onClick={() => setSol(true)}>👀 شوف الحل</button>}
        </div>
      )}
      {hint && !won && <div className="card hint-card">💡 {bug.hint}</div>}
      {sol && !won && <div className="card"><div className="small muted">الحل (جرّب تكتبه بإيدك وتشغّله):</div><CodeBlock code={bug.fixed} /></div>}
      {won && (
        <div className="practice-result ok">
          <Tyko mood="laughing" size={56} />
          <div className="grow">
            <b>صلّحته! تايكو بيشكرك 🙏</b>
            {bug.lesson && <div className="small">{bug.lesson}</div>}
          </div>
          {next
            ? <button className="btn primary" onClick={() => go('practice/bugs/' + next.id)}>اللي بعده<Icon name="next" size={16} /></button>
            : <button className="btn primary" onClick={() => go('practice/bugs')}>خلّصتهم كلهم 🏆</button>}
        </div>
      )}
    </div>
  );
}

// ───────────────── 🚪 غرفة الهروب ─────────────────
export function EscapeRoom({ profile }) {
  const [, , id] = useRoute();
  const games = useGames(profile.id);
  const ROOMS = useAllRooms();
  useEffect(() => { preloadPython().catch(() => {}); }, []);
  if (games === undefined || !ROOMS) return <Spinner />;
  const esc = games?.escape || {};
  const unlocked = (i) => i === 0 || !!esc[ROOMS[i - 1].id]?.doneAt;
  const idx = ROOMS.findIndex((r) => r.id === id);
  if (idx >= 0 && unlocked(idx)) return <Room key={id} room={ROOMS[idx]} nextRoom={ROOMS[idx + 1]} uid={profile.id} state={esc[id] || {}} />;

  return (
    <div className="stack sm">
      <div className="card game-head">
        <Tyko mood="surprised" size={64} float />
        <div className="grow">
          <b>غرفة الهروب 🚪</b>
          <div className="small muted">الباب مقفول بكود سري. حل ألغاز البايثون اللي في الأوضة، كل لغز بيدّيك رقم، وبالأرقام دي تهرب.</div>
        </div>
      </div>
      <div className="stack sm">
        {ROOMS.map((r, i) => {
          const s = esc[r.id] || {};
          const found = r.locks.filter((l) => s.locks?.[l.id]).length;
          const open = unlocked(i);
          return (
            <button key={r.id} className={'card room-tile' + (s.doneAt ? ' done' : open ? '' : ' locked')} disabled={!open} onClick={() => go('practice/escape/' + r.id)}>
              <span className="room-emoji">{open ? r.emoji : '🔒'}</span>
              <div className="grow">
                <b>{r.title}</b>
                <div className="small muted">
                  {!open ? 'اهرب من الأوضة اللي قبلها الأول' : s.doneAt ? `هربت ✓ · أحسن وقت ${fmtMs(s.best ?? s.ms ?? 0)}` : found ? `لقيت ${n(found)} من ${n(r.locks.length)} أرقام` : `${n(r.locks.length)} ألغاز`}
                </div>
              </div>
              {open && <Icon name="next" size={18} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Room({ room, nextRoom, uid, state }) {
  const [openLock, setOpenLock] = useState(null);
  const [guess, setGuess] = useState('');
  const [shake, setShake] = useState(false);
  const [escaped, setEscaped] = useState(!!state.doneAt);
  const [now, setNow] = useState(Date.now());
  const started = useRef(state.start || Date.now());
  // أول مرة يدخل الأوضة ← نسجّل وقت البداية
  useEffect(() => { if (!state.start && !state.doneAt) save(uid, { uid, escape: { [room.id]: { start: started.current } } }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (escaped) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [escaped]);

  const got = state.locks || {};
  const [local, setLocal] = useState({}); // يظهر فوراً قبل ما الحفظ يرجع
  const has = (l) => !!(got[l.id] || local[l.id]);
  const allFound = room.locks.every(has);

  const solve = (l) => {
    if (has(l)) return;
    sfx('door');
    setLocal((x) => ({ ...x, [l.id]: true }));
    setOpenLock(null);
    save(uid, { uid, escape: { [room.id]: { locks: { [l.id]: Date.now() } } } });
  };
  const tryDoor = () => {
    if (guess === roomCode(room)) {
      const t = Date.now(), ms = t - started.current;
      setEscaped(true); setNow(t); celebrate('win');
      if (!state.doneAt) save(uid, { uid, escape: { [room.id]: { doneAt: t, ms, best: ms } } });
    } else {
      cheer(false); setShake(true); setTimeout(() => setShake(false), 500);
    }
  };

  if (escaped) {
    const ms = state.ms ?? now - started.current;
    return (
      <div className="card review-done">
        <Tyko mood="laughing" size={90} float />
        <h2>هربت من {room.title}! 🎉</h2>
        <p>الكود كان <b dir="ltr">{roomCode(room)}</b> · وقتك {fmtMs(ms)}</p>
        <div className="row gap wrap center">
          {nextRoom
            ? <button className="btn primary" onClick={() => go('practice/escape/' + nextRoom.id)}>{nextRoom.emoji} الأوضة الجاية: {nextRoom.title}</button>
            : <p className="muted small">خلّصت كل الأوض… تايكو بيجهّز أوض جديدة 👀</p>}
          <button className="btn ghost" onClick={() => go('practice/escape')}>كل الأوض</button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack sm">
      <button className="btn ghost sm back-btn" onClick={() => go('practice/escape')}>→ كل الأوض</button>
      <div className="card game-head">
        <span className="room-emoji big">{room.emoji}</span>
        <div className="grow">
          <div className="row between"><b>{room.title}</b><span className="timer" dir="ltr">⏱ {fmtMs(now - started.current)}</span></div>
          <div className="small muted">{room.intro}</div>
        </div>
      </div>

      <div className={'card door' + (shake ? ' shake' : '')}>
        <div className="small muted">🚪 باب الخروج — اكتب الكود بترتيب الأقفال</div>
        <div className="digits" dir="ltr">
          {room.locks.map((l) => <span key={l.id} className={'digit' + (has(l) ? ' on' : '')}>{has(l) ? l.digit : '?'}</span>)}
        </div>
        <div className="row gap">
          <input className="code-input" dir="ltr" inputMode="numeric" maxLength={room.locks.length} value={guess}
            onChange={(e) => setGuess(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && guess.length === room.locks.length && tryDoor()} placeholder={'•'.repeat(room.locks.length)} />
          <button className="btn primary" disabled={guess.length !== room.locks.length} onClick={tryDoor}>افتح الباب</button>
        </div>
        {allFound && <div className="small text-success">لقيت كل الأرقام! اكتبهم بالترتيب وافتح 🔓</div>}
      </div>

      <div className="lock-grid">
        {room.locks.map((l, i) => (
          <button key={l.id} className={'lock-tile' + (has(l) ? ' done' : '') + (openLock === l.id ? ' on' : '')} onClick={() => setOpenLock(openLock === l.id ? null : l.id)}>
            <span className="lock-icon">{has(l) ? '🔓' : '🔒'}</span>
            <b>{n(i + 1)}. {l.name}</b>
            <small>{has(l) ? `الرقم: ${l.digit}` : l.type === 'output' ? 'توقّع الناتج' : 'صلّح الكود'}</small>
          </button>
        ))}
      </div>
      {openLock && <LockPuzzle key={openLock} lock={room.locks.find((l) => l.id === openLock)} roomId={room.id} done={has(room.locks.find((l) => l.id === openLock))} onSolve={solve} />}
    </div>
  );
}

function LockPuzzle({ lock, roomId, done, onSolve }) {
  const [ans, setAns] = useState('');
  const [wrong, setWrong] = useState(0);
  if (done) return <div className="card small">🔓 القفل ده اتفتح، والرقم بتاعه <b>{lock.digit}</b>.</div>;
  if (lock.type === 'fix') {
    return (
      <div className="card stack sm">
        <b>🔒 {lock.name}</b>
        <div className="small">{lock.text}</div>
        <FixBox item={lock} storeKey={`pc-esc-${roomId}-${lock.id}`} onPass={() => onSolve(lock)} />
      </div>
    );
  }
  const check = () => {
    if (looseOut(ans) === looseOut(lock.answer)) { cheer(true); onSolve(lock); }
    else { cheer(false); setWrong((w) => w + 1); }
  };
  return (
    <div className="card stack sm">
      <b>🔒 {lock.name} — الكود ده هيطبع إيه؟</b>
      <CodeBlock code={lock.code} />
      <div className="row gap">
        <input className="code-input wide" dir="ltr" value={ans} onChange={(e) => setAns(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ans.trim() && check()} placeholder="الناتج…" />
        <button className="btn primary" disabled={!ans.trim()} onClick={check}>جرّب</button>
      </div>
      {wrong > 0 && (
        <div className="row gap small"><Tyko mood="sad" size={36} /><span>{wrong >= 2 ? 'نفّذ الكود سطر سطر في دماغك، واكتب قيمة كل متغير على ورقة ✍️' : 'لأ مش ده 😅 جرّب تاني'}</span></div>
      )}
    </div>
  );
}

// ───────────────── 📅 تحدي اليوم ─────────────────
function untilMidnight() {
  const t = new Date(); t.setHours(24, 0, 0, 0);
  const m = Math.max(1, Math.round((t - Date.now()) / 60000));
  return m >= 60 ? `${n(Math.floor(m / 60))} ساعة` : `${n(m)} دقيقة`;
}

export function DailyChallenge({ profile }) {
  const games = useGames(profile.id);
  const d = todaysDaily();
  const [ans, setAns] = useState('');
  const [wrong, setWrong] = useState(0);
  const [just, setJust] = useState(false);
  useEffect(() => { preloadPython().catch(() => {}); }, []);
  if (games === undefined) return <Spinner />;
  const daily = games?.daily;
  const doneToday = daily?.last === dayKey();
  const streak = dailyStreak(daily);

  const solve = () => {
    const next = nextDaily(daily);
    if (!next) return;
    setJust(true);
    celebrate('secret');
    saveDaily(profile.id, next).catch(console.warn);
  };
  const check = () => {
    if (looseOut(ans) === looseOut(d.answer)) { cheer(true); solve(); }
    else { cheer(false); setWrong((w) => w + 1); }
  };
  const multi = d.type === 'output' && d.answer.includes('\n');

  return (
    <div className="stack sm">
      <div className="card game-head daily-head">
        <Tyko mood={doneToday ? 'laughing' : 'wink'} size={64} float />
        <div className="grow">
          <b>📅 تحدي النهارده: {d.title}</b>
          <div className="small muted">{d.type === 'output' ? 'توقّع الكود ده هيطبع إيه' : 'اكتب الدالة لحد ما التيستات كلها تعدّي'} · تحدي جديد كل يوم</div>
        </div>
        <div className={'daily-flame' + (streak ? ' on' : '')} title="أيام ورا بعض">
          <span>🔥</span><b>{n(streak)}</b><small>{streak === 1 ? 'يوم' : 'أيام'}</small>
        </div>
      </div>

      {doneToday ? (
        <div className="card daily-done">
          <Tyko mood="laughing" size={72} />
          <div className="grow">
            <b>{just ? '🎉 برافو! حليت تحدي النهارده' : '✅ خلّصت تحدي النهارده'}</b>
            <div className="small">سلسلتك دلوقتي <b>🔥 {n(streak)}</b>{daily?.best > streak ? ` — أحسن سلسلة ليك ${n(daily.best)}` : ''}. التحدي الجاي بعد {untilMidnight()} ⏰</div>
          </div>
        </div>
      ) : d.type === 'write' ? (
        <div className="card stack sm">
          <div>{d.prompt}</div>
          <FixBox item={d} storeKey={`pc-daily-${dayKey()}`} onPass={solve} />
        </div>
      ) : (
        <div className="card stack sm">
          <CodeBlock code={d.code} />
          <div className="row gap">
            {multi
              ? <textarea className="code-input wide mono" dir="ltr" rows={d.answer.split('\n').length} value={ans} onChange={(e) => setAns(e.target.value)} placeholder="الناتج… (كل سطر لوحده)" />
              : <input className="code-input wide" dir="ltr" value={ans} onChange={(e) => setAns(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ans.trim() && check()} placeholder="الناتج…" />}
            <button className="btn primary" disabled={!ans.trim()} onClick={check}>جرّب</button>
          </div>
          {wrong > 0 && (
            <div className="row gap small wrap">
              <Tyko mood="sad" size={36} />
              <span className="grow">{wrong >= 2 ? 'شوفه بيتنفّذ خطوة بخطوة في الملعب، وبعدين ارجع جاوب 👣' : 'لأ مش ده 😅 جرّب تاني'}</span>
              {wrong >= 2 && <button className="btn ghost sm" onClick={() => { if (!confirmReplace()) return; stashForPlayground({ 'main.py': d.code + '\n' }); go('practice/play'); }}>👣 افتحه في الملعب</button>}
            </div>
          )}
        </div>
      )}
      {!streak && !doneToday && <div className="small muted">💡 حل تحدي كل يوم عشان سلسلة 🔥 تكبر — ولو فوّت يوم بتبدأ من الأول.</div>}
    </div>
  );
}

// كارت صغير للرئيسية
export function DailyCard({ uid }) {
  const games = useGames(uid);
  if (games === undefined) return null;
  const d = todaysDaily();
  const doneToday = games?.daily?.last === dayKey();
  const streak = dailyStreak(games?.daily);
  return (
    <a className={'card daily-card' + (doneToday ? ' done' : '')} href="#/practice/daily">
      <div className="big-emoji">{doneToday ? '✅' : '📅'}</div>
      <div className="grow">
        <b>{doneToday ? 'خلّصت تحدي النهارده 👏' : `تحدي النهارده: ${d.title}`}</b>
        <div className="small muted">{doneToday ? 'تعالى بكرة عشان السلسلة تكبر' : streak ? `حلّه عشان سلسلة 🔥 ${n(streak)} ماتقطعش!` : 'دقيقتين بس — يلا نبدأ سلسلة جديدة 🔥'}</div>
      </div>
      {streak > 0 && <span className="daily-mini">🔥 {n(streak)}</span>}
    </a>
  );
}
