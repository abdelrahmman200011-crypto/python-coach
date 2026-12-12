// تقدّم الطالب في الألعاب: غرفة الهروب، تحدّى تايكو، والأسرار (easter eggs).
// مستند واحد games/{uid} — الطالب بيكتبه لنفسه، فمالوش نقط في الترتيب (زي كشكول الأخطاء). الكوتش بيقراه.
import { useMemo } from 'react';
import { useDoc, useCollection } from './hooks.js';
import { setDoc, updateDoc } from '../backend/index.js';
import { BUGS, ROOMS } from '../data/challenges.js';

export const useGames = (uid) => useDoc(uid ? 'games/' + uid : null);

export const saveGames = (uid, patch) => setDoc('games/' + uid, { uid, ...patch }, true);
// daily لازم يتكتب كله (update مش merge) — غير كده الأيام القديمة اللي شلناها بتفضل في المستند
export const saveDaily = (uid, daily) => updateDoc('games/' + uid, { daily }).catch(() => saveGames(uid, { daily }));

export const SECRETS = [
  { id: 'zen', title: 'حكيم بايثون', desc: 'لقيت سر import this', mood: 'cool' },
  { id: 'antigravity', title: 'ضد الجاذبية', desc: 'خلّيت تايكو يطير', mood: 'surprised' },
  { id: 'hello', title: 'تايكو صاحبي', desc: 'سلّمت على تايكو بالكود', mood: 'laughing' },
];

// 🎮 شارات الألعاب — محسوبة من games/{uid}
export function gameBadges(g, ALL_ROOMS = ROOMS) {
  const bugs = Object.keys(g?.bugs || {}).length;
  const esc = g?.escape || {};
  const rooms = ALL_ROOMS.filter((r) => esc[r.id]?.doneAt);
  const fastest = Math.min(...rooms.map((r) => esc[r.id].best ?? esc[r.id].ms ?? Infinity));
  const best = g?.daily?.best || 0;
  const days = Object.keys(g?.daily?.done || {}).length;
  return [
    { id: 'bug1', title: 'صايد باجز', desc: 'صلّحت أول باج لتايكو', mood: 'wink', earned: bugs >= 1 },
    { id: 'bug5', title: 'المحقق', desc: 'صلّحت ٥ باجز', mood: 'cool', earned: bugs >= 5 },
    { id: 'bugAll', title: 'قاهر تايكو', desc: `صلّحت كل الـ ${BUGS.length} باجز`, mood: 'laughing', earned: bugs >= BUGS.length },
    ...ALL_ROOMS.map((r) => ({ id: 'room-' + r.id, title: `هربت من ${r.title}`, desc: `${r.emoji} فتحت باب ${r.title}`, mood: 'surprised', earned: !!esc[r.id]?.doneAt })),
    { id: 'fast', title: 'البرق ⚡', desc: 'هربت من أوضة في أقل من ٥ دقايق', mood: 'cool', earned: fastest < 5 * 60000 },
    { id: 'day1', title: 'أول تحدي', desc: 'حليت أول تحدي يومي', mood: 'happy', earned: days >= 1 },
    { id: 'streak3', title: 'مولّع 🔥', desc: 'تحدي اليوم ٣ أيام ورا بعض', mood: 'wink', earned: best >= 3 },
    { id: 'streak7', title: 'أسبوع كامل', desc: 'تحدي اليوم ٧ أيام ورا بعض', mood: 'laughing', earned: best >= 7 },
    { id: 'streak30', title: 'أسطورة', desc: 'تحدي اليوم ٣٠ يوم ورا بعض', mood: 'cool', earned: best >= 30 },
  ];
}

// «تحدّى تايكو»: الـ ١٠ الأساسية + اللي الكوتش نشرها (بالترتيب اللي اتكتبت بيه)
export function useAllBugs() {
  const custom = useCollection('challenges', [['published', '==', true]]);
  return useMemo(() => (custom
    ? [...BUGS, ...[...custom].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      .filter((c) => c.code && c.tests?.length).map((c) => ({ ...c, id: 'c-' + c.id, level: c.level || 1, custom: true }))]
    : undefined), [custom]);
}

// «غرفة الهروب»: الأوض الأساسية + اللي الكوتش نشرها
export function useAllRooms() {
  const custom = useCollection('rooms', [['published', '==', true]]);
  return useMemo(() => (custom
    ? [...ROOMS, ...[...custom].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      .filter((r) => r.locks?.length).map((r) => ({ ...r, id: 'r-' + r.id, custom: true }))]
    : undefined), [custom]);
}
