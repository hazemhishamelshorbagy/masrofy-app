---
name: arabic-report
description: Write a very simple Arabic report explaining work that was just done in the Masrofy project. Use at the end of EVERY task in this repo (planning, code, fixes, setup, research), or when the user asks for a report, a summary in Arabic, "تقرير", or "اشرح لي".
---

# Arabic report (تقرير بالعربي)

After finishing any task in this project, write a report in Arabic that a non-technical person
can understand. The goal is that the reader knows **what was done, why, and what comes next**
without needing to read code.

## Where to save
- File: `docs/reports/YYYY-MM-DD-<short-english-topic>.md` (date = today).
- If several tasks happen on the same day on the same topic, update that file instead of making
  a new one.
- Add a line for the report to `docs/reports/README.md` (index, newest first).
- Commit the report together with the work it describes.
- Also give a short Arabic summary (3–6 lines) in the chat reply, with the report's path.

## Format
Wrap the whole file in `<div dir="rtl">` … `</div>` (with blank lines around the markdown) so it
reads right-to-left on GitHub.

Use these sections, in this order. Skip a section only if it truly has nothing.

```
# تقرير: <عنوان بسيط>
التاريخ: <YYYY-MM-DD>

## باختصار
جملتان أو ثلاث: ماذا عملنا ولماذا.

## ماذا عملنا بالتفصيل
نقاط قصيرة. كل نقطة = شيء واحد تم.

## شرح مبسط
اشرح أي فكرة صعبة بمثال من الحياة اليومية.

## الملفات التي تغيّرت
جدول: الملف | ماذا يحتوي (بكلمات بسيطة)

## القرارات التي اتخذناها
القرار | السبب

## ما الذي لم يكتمل بعد / تنبيهات
كل شيء لم يتم، أو لم يتم اختباره، أو فيه خطر.

## الخطوة القادمة
ماذا سنفعل بعد ذلك.

## قاموس المصطلحات
المصطلح بالإنجليزي | معناه ببساطة
```

## Writing rules
1. **Simple Arabic, for a first-time learner.** Short sentences. Everyday words. The reader is
   learning programming for the first time: explain every step in detail and every concept from
   zero, never assume prior knowledge. For bigger topics, also add a beginner guide under
   `docs/learn/` (see `docs/learn/phase-1-explained.md` for the style).
2. **Explain every technical word** the first time it appears: Arabic explanation first, then the
   English term in brackets — e.g. «قاعدة البيانات (Database): المكان الذي نحفظ فيه كل البيانات
   مثل دفتر كبير منظم». Put all of them in the glossary at the end.
3. **Use examples and comparisons** from daily life in Egypt (e.g. الجمعية، المحفظة، الفاتورة،
   سعر الذهب عيار ٢١).
4. **Numbers:** use Western digits for amounts and code (e.g. 600 EGP) so they match the app;
   write currency as «جنيه».
5. **Be honest.** Say clearly what was *not* done, not tested, or is only a plan. Never describe
   a plan as if it were working code.
6. **Keep code out** of the report except file names and, when needed, one tiny example.
7. File names, commands and code identifiers stay in English inside `backticks`.
8. Keep it short: the reader should finish it in under 5 minutes. Use tables and bullet points.
