# خدمة الأنبا أبرام لأخوة الرب

تطبيق ويب عربي (RTL) لإدارة أسر الخدمة: React + TypeScript + Vite + Tailwind + Supabase.

## التشغيل
يتطلب Node.js 22 أو أحدث.

```bash
npm install
cp .env.example .env.local   # ثم ضع رابط المشروع والمفتاح العام (publishable)
npm run dev                  # http://localhost:5173
npm run build                # نسخة الإنتاج في dist/
npm run lint
```

يجب ضبط المتغيرين **قبل** `npm run build`. عند النشر وجّه كل المسارات إلى `index.html` (SPA rewrite).

## إعداد الحسابات
1. في Supabase: Authentication ← عطّل التسجيل العام (Allow new users to sign up).
2. أضف الخدام من Authentication ← Users.
3. تأكد أن لكل مستخدم صفًا في `profiles` ودورًا في `user_roles`. مسؤول النظام يعدل الدور من «إدارة الخدام».
   أول مسؤول يُضبط من لوحة Supabase.

## إصلاحات قاعدة البيانات (تُنفذ يدويًا من SQL Editor)
| الملف | الغرض |
|---|---|
| `supabase/fixes/1-fix-permissions.sql` | منح صلاحيات `authenticated` وإصلاح دالتي `private` |
| `supabase/fixes/2-block-inactive-users.sql` | منع الحساب غير النشط من الوصول أو إعادة تفعيل نفسه |

التسجيل العام يجب أن يبقى معطلًا: `handle_new_user` يمنح كل حساب جديد دور خادم.

ملاحظات أخرى (لم تُعالج):
- `clothing_manage` و`assistance_items_manage` تسمحان لمنشئ السجل بحذفه حتى بعد سحب الأسرة منه (أو تعطيل حسابه).
- `visits_update` تسمح للخادم بتغيير `visited_by` لزيارته.
- لا قيد يضمن أن المستفيد من المساعدة من نفس الأسرة.
- لا يوجد audit trigger على `family_assignments` و`user_roles`.

## سلوكيات يجب معرفتها
- الخادم لا يقرأ ملفات خدام آخرين (حسب RLS) فيظهر اسمهم «خادم آخر».
- عمليات على خطوتين وليست transaction: تغيير الإسناد، نقل رب الأسرة، حفظ المساعدة مع أصنافها، تغيير الدور.
  عند الفشل يحاول التطبيق التراجع أو يعرض تنبيهًا.
- لا توجد triggers لـ `updated_at` فيرسله التطبيق.
- «الطالب»: فرد حي أحدث سجل دراسي له ليس «غير ملتحق».
- الدخل: أحدث سجل عمل لكل فرد حي مقيم، لكل عملة على حدة، ولا يُخزن.
- تقرير الملابس: أحدث قياس لكل فرد ونوع؛ القياسات القديمة محفوظة. استخدم فلتر «منذ» لاستبعاد القديمة.
- القوائم تُحمّل كل الصفوف المسموحة ثم تُفلتر في المتصفح (بحث عربي مرن). مناسب لمئات إلى بضعة آلاف من الصفوف.
- التصدير CSV؛ لإضافة Excel لاحقًا استخدم نفس مدخلات `src/lib/csv.ts`.

## هيكل المجلدات
```
src/app          المسارات
src/components   مكونات مشتركة (ui, layout)
src/features     قسم لكل مجلد: auth, dashboard, families, members, visits,
                 assistance, clothing, reports, admin, account
src/lib          Supabase، البيانات، التواريخ، CSV، الأخطاء
src/types        أنواع مطابقة لبنية القاعدة
```
