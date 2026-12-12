// الإشعارات عن طريق ntfy.sh (مجاني — الطالب بينزّل تطبيق ntfy على أندرويد ويشترك في القناة بتاعته)
import { NTFY_SERVER } from '../config.js';

export const appLink = (path = '') => `${window.location.origin}${window.location.pathname}#/${path}`;

/**
 * @param {string} topic اسم القناة
 * @param {{title:string, message:string, click?:string, tags?:string[], priority?:number, at?:number}} msg
 *   at = وقت الإرسال (ms) لو عايز الإشعار يتبعت بعدين (أقصى حاجة 3 أيام لقدام)
 */
export async function pushNotify(topic, msg) {
  if (!topic) return false;
  const body = {
    topic,
    title: msg.title,
    message: msg.message,
    tags: msg.tags || [],
    priority: msg.priority || 4,
  };
  if (msg.click) body.click = msg.click;
  if (msg.at && msg.at - Date.now() > 15000) body.delay = String(Math.floor(msg.at / 1000));
  try {
    // من غير Content-Type عشان يبقى "simple request" ومايحتاجش preflight
    const r = await fetch(NTFY_SERVER + '/', { method: 'POST', body: JSON.stringify(body) });
    return r.ok;
  } catch (e) {
    console.warn('ntfy failed', e);
    return false;
  }
}

export const MAX_DELAY_MS = 3 * 24 * 3600 * 1000 - 60000;
