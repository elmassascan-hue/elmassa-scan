حزمة تطبيق مركز الماسة للأشعة (موعدي | الماسة) — جاهزة بالكامل

محتويات الحزمة:
1. index.html                       → التطبيق الكامل (جاهز للرفع على Tiiny Host / GitHub Pages / WebIntoApp)
2. almasa_bookings_sheet_ready.xlsx → ملف الشيت الجاهز (ارفعه على Google Drive وافتحه بـ Google Sheets)
3. google_apps_script.gs            → كود الربط النهائي بين التطبيق وجوجل شيت وجوجل درايف
4. manifest.json / sw.js / icon-*.png → ملفات تثبيت التطبيق (PWA / APK)

خطوات التشغيل السريعة (مرة واحدة فقط):
1) ارفع ملف almasa_bookings_sheet_ready.xlsx على Google Drive وافتحه كـ Google Sheets.
2) من الشيت اضغط: Extensions (الإضافات) → Apps Script.
3) الصق محتوى ملف google_apps_script.gs كاملاً واضغط حفظ.
4) اضغط Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone → Deploy، وانسخ رابط الـ /exec.
5) ارفع ملفات الويب (index.html + manifest.json + sw.js + الأيقونات) على استضافة مجانية مثل tiiny.host أو GitHub Pages وانسخ رابط التطبيق.
6) افتح التطبيق → تبويب الأدمن (admin / 1234) → إعدادات المركز:
   - الصق رابط Google Sheets واضغط "حفظ ومزامنة الآن".
   - الصق رابط التطبيق المرفوع واضغط "حفظ الرابط".
   - أضف أسماء وكلمات مرور السكرتارية (واحذف الحساب التجريبي 1111 لو مش محتاجه).
7) بعد كده مش هتحتاج تفتح Google Sheets تاني — كل الشغل والتأكيد وتعديل المواعيد والتصدير والطباعة من جوه التطبيق نفسه!
