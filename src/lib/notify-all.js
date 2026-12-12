import { pushNotify } from './notify.js';
import { students } from './coach.js';

// إشعار لكل التيم (بيتنادي من عند الكوتش)
export async function notifyTeam(users, msg) {
  let sent = 0;
  const team = students(users);
  for (const u of team) if (await pushNotify(u.ntfyTopic, msg)) sent++;
  return { sent, total: team.length };
}
