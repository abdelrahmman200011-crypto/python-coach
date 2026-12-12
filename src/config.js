// ─────────────────────────────────────────────────────────────
//  إعدادات التطبيق
//  1) حط هنا الـ firebaseConfig اللي هتاخده من Firebase Console
//     (Project settings → Your apps → Web app → SDK setup and configuration)
//  2) طول ما الـ apiKey فاضي، التطبيق بيشتغل في "وضع تجريبي"
//     والبيانات بتتحفظ على المتصفح بس (مفيد للتجربة).
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = {
  apiKey: 'AIzaSyA17HC9p9pOar2qzL6euDWo54gkqMnvboQ',
  authDomain: 'python-coach-3c131.firebaseapp.com',
  projectId: 'python-coach-3c131',
  storageBucket: 'python-coach-3c131.firebasestorage.app',
  messagingSenderId: '48046370104',
  appId: '1:48046370104:web:6d80804cbf96162ec165cd',
};

// الإيميل ده بس هو اللي بيدخل كـ "كوتش". أي حد تاني بيدخل كطالب.
// لازم يكون نفس الإيميل اللي في firestore.rules
export const COACH_EMAIL = 'abdoxxstor@gmail.com';

// سيرفر الإشعارات (ntfy) — مجاني ومش محتاج سيرفر خاص بيك
export const NTFY_SERVER = 'https://ntfy.sh';

export const APP_NAME = 'أكاديمية تايكو';
export const APP_NAME_EN = 'TYKO ACADEMY';

// npm run dev:demo = وضع تجريبي محلي من غير ما يلمس بيانات Firebase الحقيقية
export const DEMO_MODE = !firebaseConfig.apiKey || import.meta.env.VITE_DEMO === '1';
