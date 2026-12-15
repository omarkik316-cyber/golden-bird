# أدواتي

برامجي وأوامري وموداتي في مكان واحد.

الموقع: https://omarkik316-cyber.github.io/golden-bird/

## كيف يشتغل

- كل الأدوات محفوظة في `data.json`، والصور في مجلد `images/`.
- أي أحد معه الرابط يشوف الأدوات وينسخ الأوامر.
- التعديل لصاحب المستودع بس: «دخول» في الموقع بمفتاح GitHub (fine-grained token) على هذا المستودع، وصلاحية **Contents** عليه **Read and write**. المفتاح ينحفظ في المتصفح بس.
- كل إضافة أو تعديل تصير commit، فتقدر ترجع لأي نسخة قديمة من History.

## التشغيل بضغطة (ويندوز)

المتصفح ما يقدر يشغّل أوامر على الجهاز بنفسه، فيه «مشغّل» صغير تثبّته مرة وحدة:

```powershell
$f="$env:TEMP\adawati-install.ps1"; iwr 'https://omarkik316-cyber.github.io/golden-bird/runner/install.ps1' -OutFile $f -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File $f
```

- يسجّل رابط `adawati://` لمستخدمك بس، بدون صلاحيات مسؤول.
- لما تضغط «تشغيل»، يجيب الأمر من `data.json` في هذا المستودع فقط، ويعرضه عليك ويطلب موافقتك قبل التشغيل.
- الأوامر اللي تحتاج مسؤول، ويندوز يطلب إذنك لها.
- الكود كامل في `runner/install.ps1`، وللإزالة `runner/uninstall.ps1`.

## تنبيه

المستودع عام، يعني أي أحد يقدر يقرا اللي تكتبه في الموقع (الأوامر والروابط والملاحظات والصور). لا تحط كلمات مرور ولا مفاتيح ولا معلومات خاصة.

## الملفات

- `index.html` و `style.css`: الشكل.
- `app.js`: البيانات والحفظ في GitHub.
- `fx.js`: الحركة (GSAP، مضمّنة في `vendor/`).
- `runner/`: مشغّل ويندوز.
- `data.json` و `images/`: أدواتك.
