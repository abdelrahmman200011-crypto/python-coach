import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { ToastProvider } from './components/ui.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './styles.css';
import './components/InstallApp.jsx'; // بيمسك beforeinstallprompt بدري
import { installErrorLog } from './lib/errorLog.js';

installErrorLog();

createRoot(document.getElementById('root')).render(
  <ErrorBoundary><ToastProvider><App /></ToastProvider></ErrorBoundary>,
);

// 📱 التطبيق ميعملش زوم على الموبايل (Safari بيتجاهل user-scalable=no، فبنمنع الحركة نفسها)
const noZoom = (e) => e.preventDefault();
document.addEventListener('gesturestart', noZoom, { passive: false });
document.addEventListener('gesturechange', noZoom, { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
// (الـ double-tap zoom متقفل من الـ CSS: touch-action — من غير ما نبلع الضغطات السريعة على الزراير)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // لما service worker جديد ياخد التحكم (يعني رفعنا تحديث) ← «فيه نسخة جديدة»
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) window.dispatchEvent(new Event('pc-update'));
    hadController = true;
  });
  window.addEventListener('load', () => navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').then((reg) => {
    // بندوّر على تحديث كل ما الطالب يرجع للتطبيق، وكل نص ساعة
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 30 * 60000);
  }).catch(() => {}));
}
