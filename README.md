# 🎓 Tyko Academy — Python Coach

A mobile-first web app for teaching Python to a team: the coach publishes quizzes and tasks, students solve them on their phones, and code questions are graded automatically in the browser.

## ✨ Features
- Live coach dashboard: who is online, who is solving, and which question they reached
- Quizzes with 4 question types, timers and a syntax-highlighted code editor
- Python runs in the browser (Pyodide) against test cases before submitting
- Per-student results, strengths/weaknesses by topic, hardest questions
- Push notifications for new quizzes and reminders (ntfy)
- Firestore security rules that hide answers until submission and enforce server time

## 🛠 Tech Stack
React 19 · Vite · Firebase (Auth + Firestore + Hosting) · Pyodide · CodeMirror

## 🚀 How to run (demo mode)
```bash
git clone https://github.com/abdelrahmman200011-crypto/python-coach.git
cd python-coach
npm install
npm run dev:demo
```

## 👤 Author
Abdulrahman Tamer

---

# 🎓 أكاديمية تايكو (Tyko Academy): دليل التشغيل

تطبيق بينك وبين التيم بتاعك تنزّل فيه اختبارات وتاسكات بايثون. الطالب بيحلها من الموبايل، وأسئلة الكود بتتصحح أوتوماتيك. إنت بتشوف كل حاجة لحظة بلحظة، والإشعارات بتوصل على الموبايل.

## اللي جوه التطبيق

| عند الكوتش | عند الطالب |
|---|---|
| لوحة متابعة: مين أونلاين، ومين بيحل دلوقتي ووصل لسؤال كام | «مطلوب النهارده» وعداد تنازلي للميعاد |
| إنشاء اختبار بـ 4 أنواع أسئلة، أو تاسك عادي | شاشة اختبار، وفيها تايمر ومحرر كود بالألوان |
| اختبار بايثون جاهز: 50 سؤال، وكل إجاباتهم متجربة | تشغيل الكود على test cases قبل التسليم |
| نتيجة كل طالب: إجابة كل سؤال، ووقته، وعدد مرات خروجه من الصفحة | النتيجة والإجابات الصح بعد التسليم |
| نقط القوة والضعف حسب الموضوع، وأصعب الأسئلة | ملاحظات الكوتش |
| ملاحظات للطالب، وإعادة الاختبار، وتذكير للي ماحلّوش | إشعار على الموبايل لما ينزل اختبار، وتذكير قبل الميعاد |

## جرّبه الأول على جهازك (وضع تجريبي)

```powershell
cd E:\python-coach
npm install
npm run dev
```

افتح `http://localhost:5180`. افتح تابة وادخل فيها ككوتش، وافتح تابة تانية وادخل كطالب.
في الوضع ده البيانات بتتحفظ على المتصفح بس.

---

## التشغيل الحقيقي (أونلاين ومجاني)

### 1) اعمل مشروع Firebase
1. ادخل على https://console.firebase.google.com بحسابك (نفس الإيميل اللي في `src/config.js`).
2. **Add project**، وسمّيه مثلاً `python-coach`. Google Analytics مش لازم.
3. من القايمة: **Build ← Authentication ← Get started ← Google ← Enable ← Save**.
4. **Build ← Firestore Database ← Create database**. اختار location قريب (مثلاً `europe-west`)، وبعدين **Start in production mode**.
5. **Project settings** (الترس ⚙️) ← **Your apps** ← دوس على أيقونة الويب `</>`. سمّيه وماتعلّمش على Hosting، وبعدين **Register app**.
6. هيظهرلك كود فيه `firebaseConfig`. انسخ القيم دي وحطها في `src/config.js`.

### 2) ارفع التطبيق
```powershell
cd E:\python-coach
npx firebase-tools login
```
```powershell
npx firebase-tools use --add
```
اختار المشروع اللي عملته واكتب أي اسم مستعار (مثلاً `default`).
```powershell
npm run build
```
```powershell
npx firebase-tools deploy
```
في الآخر هيديك لينك زي `https://python-coach-xxxx.web.app`. ده لينك التطبيق.

> الأمر ده بيرفع الموقع **وكمان** قواعد الأمان (`firestore.rules`). القواعد دي بتمنع الطالب يشوف الإجابات الصح قبل ما يسلّم، وبتخلي إيميلك بس هو اللي يدخل ككوتش.

### 3) ابدأ
1. افتح اللينك وادخل بحساب جوجل بتاعك. هتدخل ككوتش.
2. روح **الإشعارات** وفعّلها على موبايلك (تطبيق ntfy).
3. روح **التيم** وابعت رسالة الدعوة لصاحبك.
4. صاحبك يفتح اللينك من كروم على أندرويد ويدخل بجوجل. بعدها يختار من قايمة كروم ⋮ **Add to Home screen**، ويفعّل الإشعارات من صفحة الإشعارات.
5. روح **الاختبارات ← ضيفه** (الاختبار الجاهز). حدد الميعاد ودوس **انشر وابعت إشعار** 🚀

## الإشعارات: إزاي بتشتغل؟
بنستخدم [ntfy](https://ntfy.sh). خدمة مجانية ومفتوحة المصدر، فمش محتاجين سيرفر ولا كارت فيزا.
كل واحد ليه "قناة" باسم عشوائي، والتطبيق بيبعت عليها:
- **للطالب:** لما ينزل اختبار أو تاسك، وتذكير قبل الميعاد بـ 3 ساعات، ولما تكتبله ملاحظات.
- **ليك:** لما حد يبدأ اختبار، ولما يسلّم ومعاه درجته.

ملاحظات:
- التذكير بيتجدول وقت النشر، فلو الطالب حل بدري هيوصله برضه.
- لو الميعاد بعد أكتر من 3 أيام، مش هيتبعت تذكير تلقائي. استخدم زرار «تذكير للي ماحلّوش».
- محتوى الإشعار بيعدّي على سيرفر ntfy.sh. ماتحطش في عناوين الاختبارات حاجة سرية.

## تعديل الأسئلة الجاهزة
الأسئلة موجودة في `tools/build_exam.py`. بعد ما تعدّل شغّل:
```powershell
python tools/build_exam.py
```
السكريبت بيشغّل كل سؤال «توقّع الـ output» وكل حل نموذجي على Python بجد، ويتأكد إن الإجابات صح قبل ما يطلّع `src/data/python-exam.json`.

## شكل الملفات
```
src/
  config.js            ← إعدادات Firebase + إيميل الكوتش
  backend/             ← Firebase أو الوضع التجريبي
  pages/coach/         ← صفحات الكوتش
  pages/student/       ← صفحات الطالب
  components/Tyko.jsx  ← الماسكوت 😎
  lib/runner.js        ← تشغيل Python في المتصفح (Pyodide)
public/py-worker.js    ← الـ worker اللي بيصحح الكود
firestore.rules        ← قواعد الأمان
```
