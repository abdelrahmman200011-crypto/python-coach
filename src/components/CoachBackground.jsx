// شغل في الخلفية عند الكوتش بس (هو المصدر الموثوق):
//  1) ينقل الاختبارات القديمة للتخزين الآمن (الأسئلة منفصلة)
//  2) يعيد تشغيل كود الطلاب بنفسه ويحفظ النتيجة الموثوقة
//  3) يحسب الترتيب والنقط ويكتبها (الطلاب مايقدروش يكتبوا في الترتيب)
//  4) يجدول إشعارات «اقتراح الصبح» بتاعة المساعد لليومين الجايين (ntfy مايقبلش أكتر من ٣ أيام لقدام)
import { useEffect, useRef } from 'react';
import { useCollection, useDoc, useNow } from '../lib/hooks.js';
import { planReminders, reminderText } from '../lib/reminders.js';
import { pushNotify, appLink, MAX_DELAY_MS } from '../lib/notify.js';
import { teamWeakTopics, suggestion } from '../lib/agent.js';
import { setDoc, updateDoc, serverNow } from '../backend/index.js';
import { useExamsFull, migrateOldExams } from '../lib/examStore.js';
import { runCode, compactResult } from '../lib/runner.js';
import { computeStats } from '../lib/stats.js';
import { students } from '../lib/coach.js';

export default function CoachBackground() {
  const exams = useExamsFull();
  const rawExams = useCollection('exams');
  const subs = useCollection('submissions');
  const keys = useCollection('keys');
  const users = useCollection('users');
  const listens = useCollection('listens');
  const episodes = useCollection('episodes');
  const board = useCollection('leaderboard');
  const agentCfg = useDoc('agent/config');
  const agentState = useDoc('agent/state');
  const busy = useRef(false);
  const scheduling = useRef(false);
  const migrated = useRef(false);

  // 1) نقل الاختبارات القديمة
  useEffect(() => {
    if (!rawExams || migrated.current) return;
    if (rawExams.some((e) => Array.isArray(e.questions))) { migrated.current = true; migrateOldExams(rawExams).catch(console.warn); }
  }, [rawExams]);

  // 2) التحقق من الكود
  useEffect(() => {
    if (!exams || !subs || busy.current) return;
    const todo = subs.filter((s) => s.status === 'submitted' && !s.verifiedAt && exams.find((e) => e.id === s.examId)?.hasCode !== false
      && exams.find((e) => e.id === s.examId)?.questions?.some((q) => q.type === 'code'));
    if (!todo.length) return;
    busy.current = true;
    (async () => {
      for (const s of todo) {
        const exam = exams.find((e) => e.id === s.examId);
        const verified = {};
        for (const q of exam.questions.filter((x) => x.type === 'code')) {
          const code = s.answers?.[q.id];
          if (!code || code.trim() === (q.starter || '').trim()) continue;
          verified[q.id] = compactResult(await runCode(code, q.tests));
        }
        try { await updateDoc('submissions/' + s.id, { verifiedCodeResults: verified, verifiedAt: serverNow() }); } catch (e) { console.warn('verify', e); }
      }
      busy.current = false;
    })();
  }, [exams, subs]);

  // 3) الترتيب
  useEffect(() => {
    if (!exams || !subs || !keys || !users || !listens || !episodes || !board) return;
    const keyMap = Object.fromEntries(keys.map((k) => [k.id, k]));
    for (const u of students(users)) {
      const s = computeStats({
        exams, subs: subs.filter((x) => x.uid === u.id), keys: keyMap,
        listens: listens.filter((l) => l.uid === u.id), episodes, mastery: {},
      });
      const row = { uid: u.id, name: u.name, photo: u.photo || null, points: s.points, streak: s.streak,
        badges: s.badges.filter((b) => b.earned).length, avg: s.avg, activeToday: s.activeToday };
      const cur = board.find((b) => b.id === u.id);
      const same = cur && Object.keys(row).every((k) => cur[k] === row[k]);
      if (!same) setDoc('leaderboard/' + u.id, { ...row, updatedAt: Date.now() }).catch(console.warn);
    }
  }, [exams, subs, keys, users, listens, episodes, board]);

  // 4) اقتراح الصبح
  useEffect(() => {
    if (!exams || !subs || !keys || !users || agentCfg === undefined || agentState === undefined || scheduling.current) return;
    if (!agentCfg?.key || agentCfg.morningOn === false) return;
    const coach = users.find((u) => u.role === 'coach');
    if (!coach?.ntfyTopic) return;
    const hour = Number(agentCfg.morningHour ?? 9);
    const already = new Set(agentState?.scheduled || []);
    const due = [];
    for (let d = 0; d <= 2; d++) {
      const t = new Date(); t.setDate(t.getDate() + d); t.setHours(hour, 0, 0, 0);
      const k = t.toDateString();
      if (t.getTime() - Date.now() > 60000 && t.getTime() - Date.now() < MAX_DELAY_MS && !already.has(k)) due.push([k, t.getTime()]);
    }
    if (!due.length) return;
    scheduling.current = true;
    (async () => {
      const sug = suggestion(agentState, teamWeakTopics(exams, subs, keys));
      const done = [];
      for (const [k, at] of due) {
        const ok = await pushNotify(coach.ntfyTopic, {
          title: '☀️ صباح الخير يا كوتش — نشتغل على إيه النهارده؟',
          message: sug.text + ' — ادخل للمساعد وقوله يجهّز الأسئلة 🤖', click: appLink('agent'), tags: ['robot'], priority: 4, at,
        });
        if (ok) done.push(k);
      }
      if (done.length) await setDoc('agent/state', { scheduled: [...already, ...done].slice(-10) }, true).catch(console.warn);
      scheduling.current = false;
    })();
  }, [exams, subs, keys, users, agentCfg, agentState]);

  // 5) تذكير قبل الميعاد للي ما سلّموش بس
  const reminders = useCollection('reminders');
  const tick = useNow(5 * 60000);
  const reminding = useRef(false);
  useEffect(() => {
    if (!exams || !subs || !users || !reminders || reminding.current) return;
    const todo = planReminders({ exams, subs, users, records: reminders });
    if (!todo.length) return;
    reminding.current = true;
    (async () => {
      const sent = {}; // examId → {day: [], before3: []}
      for (const r of todo) {
        const exam = exams.find((e) => e.id === r.examId);
        const inProgress = subs.some((s) => s.examId === r.examId && s.uid === r.uid && s.status === 'in_progress');
        const t = reminderText(exam, r.kind, inProgress);
        const ok = await pushNotify(r.topic, { ...t, click: appLink('exam/' + r.examId), tags: ['alarm_clock'], priority: 5, at: r.at });
        if (ok) { sent[r.examId] = sent[r.examId] || { day: [], before3: [] }; sent[r.examId][r.kind].push(r.uid); }
      }
      for (const [eid, s] of Object.entries(sent)) {
        const exam = exams.find((e) => e.id === eid);
        const rec = reminders.find((x) => x.id === eid);
        const same = rec && rec.dueAt === exam.dueAt;
        await setDoc('reminders/' + eid, {
          dueAt: exam.dueAt,
          day: [...new Set([...(same ? rec.day || [] : []), ...s.day])],
          before3: [...new Set([...(same ? rec.before3 || [] : []), ...s.before3])],
          updatedAt: Date.now(),
        }).catch(console.warn);
      }
      reminding.current = false;
    })();
  }, [exams, subs, users, reminders, tick]);

  return null;
}
