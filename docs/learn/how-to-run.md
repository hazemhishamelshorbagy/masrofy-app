<div dir="rtl">

# إزاي تشغّل مصروفي على جهازك (خطوة بخطوة)

الدليل ده لحد أول مرة يشغّل مشروع. امشي على الخطوات بالترتيب، وما تنطّش خطوة.

> **فكرة سريعة قبل ما نبدأ:** المشروع 3 حاجات شغّالة مع بعض:
> 1. **قاعدة البيانات (PostgreSQL):** الدفتر اللي بنكتب فيه.
> 2. **السيرفر (API):** الموظف اللي بيكتب ويقرا من الدفتر.
> 3. **التطبيق (Mobile):** الزبون اللي بيطلب من الموظف.
>
> لازم نشغّلهم بالترتيب ده: الدفتر، وبعده الموظف، وبعده الزبون.

---

## الخطوة 0: البرامج اللي محتاجها (مرة واحدة بس)

| البرنامج | بيعمل إيه | منين |
|---|---|---|
| **Node.js 22** | بيشغّل كود JavaScript/TypeScript على جهازك | nodejs.org (اختار LTS 22 أو أحدث) |
| **Git** | بينزّل المشروع ويتابع التغييرات | git-scm.com |
| **Docker Desktop** | بيشغّل قاعدة البيانات في "علبة" جاهزة من غير ما تثبّتها | docker.com |
| **Expo Go** (على الموبايل) | بيفتح التطبيق على موبايلك وإنت بتطوّر | App Store أو Google Play |
| **VS Code** (اختياري) | محرّر الكود | code.visualstudio.com |

علشان تتأكد إن Node اتثبّت، افتح الـ Terminal (في ويندوز اسمه PowerShell) واكتب:

```bash
node -v
```

لازم يطلع رقم بيبدأ بـ `v22` أو أكبر.

---

## الخطوة 1: نزّل المشروع

```bash
git clone https://github.com/hazemhishamelshorbagy/masrofy-app.git
```

```bash
cd masrofy-app
```

لو الشغل لسه في فرع (branch) ومادخلش `main`، انقل عليه:

```bash
git checkout feature/project-setup
```

---

## الخطوة 2: نزّل المكتبات

```bash
npm install
```

**بيحصل إيه؟** npm بيقرا قائمة المكتبات اللي المشروع محتاجها وبينزّلها في فولدر اسمه
`node_modules`. أول مرة هتاخد كام دقيقة. في الآخر بيشغّل `prisma generate`، وده بيجهّز
"المترجم" بين الكود وقاعدة البيانات.

---

## الخطوة 3: شغّل قاعدة البيانات

افتح Docker Desktop الأول واستنى لحد ما يقول إنه شغّال. بعدها:

```bash
npm run db:up
```

**بيحصل إيه؟** Docker بيشغّل علبتين:
- **PostgreSQL** على البورت 5432، ودي قاعدة البيانات.
- **Redis** على البورت 6379، وده هنستعمله بعدين.

البورت (Port) زي رقم الشقة في العمارة: كل برنامج له رقم بيستقبل عليه.

---

## الخطوة 4: ملف الإعدادات السرّي (`.env`)

```bash
cp apps/api/.env.example apps/api/.env
```

(في ويندوز PowerShell بيشتغل نفس الأمر.)

افتح `apps/api/.env` في VS Code. هتلاقي سطر `JWT_ACCESS_SECRET=` فاضي، ولازم تحط فيه كلمة سر
طويلة. اعمل واحدة بالأمر ده:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

انسخ اللي طلع وحطّه بعد `=`. **الملف ده عمره ما يترفع على GitHub**، والمشروع مانعه أصلاً.

---

## الخطوة 5: اعمل الجداول واملاها

```bash
npm run db:deploy --workspace @masrofy/api
```

```bash
npm run db:seed --workspace @masrofy/api
```

**بيحصل إيه؟**
- الأمر الأول بيعمل الجداول.
- التاني بيملاها بالبيانات الجاهزة. لازم يطلع: `Seeded 8 currencies, 25 categories, 13 bill templates.`

---

## الخطوة 6: شغّل السيرفر

```bash
npm run dev:api
```

لازم يطلع: `Masrofy API listening on http://localhost:4000`.

افتح المتصفح على `http://localhost:4000/health`، ولازم تشوف:
`{"status":"ok","database":"ok"}`.

**سيب الـ Terminal ده مفتوح.** لو قفلته، السيرفر بيقف.

---

## الخطوة 7: شغّل التطبيق

افتح Terminal **تاني** في نفس الفولدر:

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

```bash
npm run dev:mobile
```

هيطلع QR code وقائمة:
- **`w`:** يفتح التطبيق في المتصفح. أسهل حاجة للتجربة الأولى.
- **على موبايلك:** افتح Expo Go وصوّر الـ QR code.

### مهم لو بتجرّب على الموبايل
الموبايل ما يعرفش يعني إيه `localhost`، لأن `localhost` بالنسبة له هو الموبايل نفسه مش الكمبيوتر.
- اعرف عنوان الكمبيوتر على الشبكة (IP):
  - **ويندوز:** `ipconfig`.
  - **ماك:** System Settings ← Wi-Fi ← Details.
- اكتبه في `apps/mobile/.env`، مثلاً: `EXPO_PUBLIC_API_URL=http://192.168.1.10:4000`.
- خلّي الموبايل والكمبيوتر على **نفس الواي فاي**.
- قفل `npm run dev:mobile` وشغّله تاني.
- **لو الكمبيوتر متوصّل بـ Hotspot الآيفون:** الـ IP هيبدأ بـ `172.20.10.` (مثلاً `172.20.10.2`).
  ده كويس، لأن الاتنين كده على نفس الشبكة.
- **اختبار سريع:** افتح Safari على الموبايل على `http://<IP>:4000/health`. لو ظهر `ok` يبقى الموبايل
  شايف السيرفر. لو الصفحة فضلت تحمّل، افتح **Allow an app through Windows Firewall** وعلّم على
  **Node.js**.

### على الآيفون: لازم حساب Expo
Expo Go على iOS بيرفض يفتح المشروع لو مش داخل بحساب، وبيقول
`You need to be signed in to Expo Go and Expo CLI`. الحل مرة واحدة بس:
1. اعمل حساب مجاني على expo.dev/signup.
2. على الكمبيوتر شغّل `npx expo login`.
3. في تطبيق Expo Go ادخل **Profile** واعمل **Log in** بنفس الحساب.

---

## الخطوة 8: جرّب

1. اضغط **Create an account**، واكتب اسمك وإيميل وباسورد (8 حروف على الأقل، فيها حرف ورقم).
2. هتدخل على الرئيسية وتلاقي "Hi, اسمك".
3. اتنقّل بين الـ 5 تابات.
4. من **More** اضغط **Sign out**.
5. جرّب تدخل بباسورد غلط، ولازم تطلع رسالة "Email or password is incorrect."

| شاشة الدخول | الرئيسية | باسورد غلط |
|---|---|---|
| ![sign in](images/milestone-1/sign-in.png) | ![home](images/milestone-1/home.png) | ![wrong password](images/milestone-1/wrong-password.png) |

---

## الخطوة 9: الفحوصات (قبل أي تعديل تبعته)

أول مرة بس، اعمل قاعدة بيانات للاختبارات (عشان الاختبارات ما تلعبش في بياناتك):

```bash
docker compose exec postgres createdb -U masrofy masrofy_test
```

بعد كده:

```bash
npm run typecheck && npm run lint && npm test
```

- `typecheck`: بيتأكد إن أنواع البيانات مظبوطة، يعني ما بعتّش كلام مكان رقم.
- `lint`: بيدوّر على أخطاء شائعة وكود مش مرتّب.
- `test`: بيشغّل كل الاختبارات (269 لحد المرحلة 9 الجزء التاني). لازم كلهم ينجحوا.

---

## محرك الفرص (من المرحلة 8)

المحرك بيشتغل على أسعار يومية. لحد ما مصادر الأسعار الحقيقية تيجي (المرحلة 9)، بتدخّل الأسعار بنفسك من ملف CSV.
كل سطر فيه تاريخ وسعر، زي `2026-12-01,3800`. نفّذ الأوامر دي من فولدر `apps/api`:

```bash
npm run ingest -- --symbol GOLD21_EGP --name "Gold 21K (per gram)" --class gold --currency EGP --file prices.csv
```

```bash
npm run backtest
```

```bash
npm run worker
```

- `ingest`: بيحفظ الأسعار. أول مرة بيعمل الأصل (asset)، وبعد كده بيضيف أو يحدّث.
- `backtest`: بيختبر كل استراتيجية على السنين اللي متبنتش عليها، ويشغّل اللي كسبت بس.
- `worker`: بيفضل شغّال: كل ساعة يجيب الأسعار الجديدة ويدوّر على فرص، ويسجّل كل فرصة عملت إيه فعلاً بعد شهر.

### الأسعار الحقيقية (من المرحلة 9)

```bash
npm run prices
```

- بيجيب سعر الدهب والدولار النهارده من livepriceofgold.com (نفس الصفحة اللي في شيت الميزانية)،
  وأسعار البيتكوين والإيثريوم والدهب العالمي من Binance. أول مرة بيجيب تاريخ Binance كله (سنين).
- وكمان بيجيب آخر الأخبار من Google News (عن الدهب والدولار والكريبتو).
- الـ `worker` بيعمل نفس الحاجة لوحده كل ساعة، فمش محتاج تشغّله بإيدك غير أول مرة.
- لو بتشتغل من وراء proxy (زي سيرفرات Claude)، شغّل الأوامر دي وقبلها `NODE_USE_ENV_PROXY=1`.
  على جهازك العادي مش محتاج ده.

---

## بعد كل `git pull` (لما تجيب شغل جديد)

ساعات الشغل الجديد بيضيف جداول لقاعدة البيانات أو مكتبات جديدة. نفّذ دول بالترتيب:

```bash
npm install
```

```bash
npm run db:deploy --workspace @masrofy/api
```

```bash
npm run db:seed --workspace @masrofy/api
```

- الأول بينزّل أي مكتبة جديدة، وفي الآخر بيشغّل `prisma generate`.
- التاني بيضيف الجداول الجديدة من غير ما يمسح بياناتك.
- التالت بيحدّث البيانات الجاهزة (الفئات وقوالب الفواتير). آمن تشغّله أكتر من مرة: بيحدّث، مش بيكرر.
- `npm run dev:api` كمان بيشغّل `prisma generate` لوحده قبل ما يشغّل السيرفر، عشان كود قاعدة البيانات يبقى دايماً متجدد.
- **`prisma generate` بيعمل إيه؟** بيكتب كود صغير بيعرّف السيرفر شكل الجداول. لو اتضاف جدول جديد ومااتعملش generate،
  السيرفر مش هيعرف الجدول ده، وهيطلع لك خطأ زي `Cannot read properties of undefined (reading 'findMany')`.

---

## لو حاجة ما اشتغلتش

| المشكلة | الحل |
|---|---|
| `Invalid environment variables` | ملف `apps/api/.env` ناقص أو `JWT_ACCESS_SECRET` قصير (لازم 32 حرف على الأقل) |
| `/health` بيقول `database: down` | Docker مش شغّال، شغّل `npm run db:up` |
| تثبيت Docker بيقول `Virtual Machine Platform ... not enabled` | شغّل `wsl --install` في PowerShell كأدمن، واعمل Restart، وثبّت تاني واختار **WSL 2** |
| تثبيت Docker بيقول إن Docker VMM مش مدعوم | اختار **WSL 2** بدل **Docker VMM** |
| `port 5432 is already allocated` | فيه PostgreSQL تاني شغّال على جهازك، اقفله أو غيّر البورت |
| التطبيق على الموبايل بيقول `Can’t reach the server` | راجع الـ IP في `apps/mobile/.env` وإن الاتنين على نفس الواي فاي |
| زرار Google مش ظاهر | طبيعي: محتاج مفاتيح Google في `.env`، ودي هنعملها بعدين |
| `Cannot read properties of undefined (reading 'findMany')` | كود قاعدة البيانات قديم: نفّذ `npm run db:generate --workspace @masrofy/api` و `npm run db:deploy --workspace @masrofy/api`، وشغّل السيرفر تاني |
| عايز تقفل كل حاجة | `Ctrl + C` في كل Terminal، وبعدين `npm run db:down` |

</div>
