# تطبيق متابعة الحمل — المصدر

## إيه ده
تطبيق أندرويد بسيط (WebView) بيعرض محتوى الحمل أسبوع بأسبوع، وحساب موعد الولادة، وعلامات الخطر.

- `assets/app/index.html` — التطبيق كله (HTML/CSS/JS، عربي RTL، ٣ ثيمات)
- `assets/app/data.js` — بيانات الأربعين أسبوع (من مهمة البحث، بمصادرها)
- `assets/app/weeks/` — صور الجنين لكل أسبوع: `w1.png` … `w40.png`
- `src/.../MainActivity.java` — الغلاف: WebView + تخزين الحالة في SharedPreferences
- `build.sh` — بناء APK من غير Gradle (aapt2 + javac + d8 + apksigner)

## إزاي تضيف صور الأسابيع
حطّ الصور في `assets/app/weeks/w{N}.png` (N من ١ لـ ٤٠) وشغّل `./build.sh`.
السكريبت بيولّد `weeks/manifest.js` تلقائيًا، والتطبيق بيعرض الصورة لو موجودة، ولو مش موجودة بيعرض بديل مصمم (اسم الفاكهة).

## البناء
البناء محتاج `keystore.jks` جانب `build.sh` وملف `.keystore.pass` فيه باسورد الـkeystore (الاتنين مش في الريبو). من غيرهم `build.sh` بيوقف برسالة واضحة بدل ما يعمل keystore جديد.
```
./build.sh     # يطلع build/pregnancy-app.apk
```
محتاج JDK 17 و Android SDK (platform 34 + build-tools 34.0.0).

## التوقيع

## الاختبارات
`qa/test.py` — ٢٧ اختبار على واجهة التطبيق الحقيقية في Chrome (شاشات، حساب الموعد، الثيمات بعد إعادة التشغيل، علامات الخطر، الرجوع).
