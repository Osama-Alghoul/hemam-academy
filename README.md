# أكاديمية الصفوة — لوحة التحكم الإدارية

لوحة تحكم الإدارة/المعلمين لـ **أكاديمية الصفوة (Hemam Academy)**، أكاديمية قرآنية تابعة لمؤسسة رواد الهمم. تدير بيانات الطلاب وأولياء الأمور والمجموعات والحلقات القرآنية والحضور والغياب وتتبع السلوك والورش والأنشطة الرياضية، بالإضافة إلى المستخدمين والأدوار والصلاحيات.

هذا المستودع أحد أربعة مستودعات ضمن مساحة عمل Rowwad Alhemam؛ راجع ملف `CLAUDE.md` على مستوى مساحة العمل لمعرفة علاقته بالموقع التسويقي العام (`Hemam/`) وواجهتي الـ API الخاصتين بلارافيل. هذا المستودع هو الواجهة الأمامية فقط — يتواصل مع `hemam-academy-api` (Laravel)، الموثّق حيًا على `https://academy-api.rowwadhimam.org/docs/api#/` (عبر Stoplight، ومبني على مواصفة OpenAPI 3.1 متاحة على `/docs/api.json`).

اللغة العربية هي لغة الواجهة الأساسية؛ الصفحات باتجاه RTL (`dir="rtl"`).

## المكوّنات التقنية (Stack)

- **Next.js 16** (App Router، Turbopack)، **TypeScript**، **React 19**
- **Tailwind CSS**
- عناصر **`@base-ui/react`** الأساسية — وليست Radix UI. تم إعداد shadcn/ui بنمط `base-nova` (المبني على Base UI)؛ كود المكوّنات موجود في `components/ui/`.
- **`react-hook-form`** مع **`zod`** للتحقق من صحة النماذج، مقترنة بنمط `Field`/`FieldError` من shadcn (`components/ui/field.tsx`) بدلًا من واجهة `Form`/`useFormField` الكلاسيكية المبنية على Radix (عنصر السجل هذا فارغ/غير مفعّل ضمن نمط `base-nova`).
- مدير الحزم: **pnpm**.

## البدء السريع

```bash
pnpm install
cp .env.example .env.local   # أدخل قيمة BASE_URL إن لم تكن تستخدم الـ API الإنتاجي
pnpm dev
```

متغيرات البيئة (`lib/auth.ts` ← `getApiBaseUrl()`):

| المتغير | الغرض |
|---|---|
| `BASE_URL` | رابط الـ API الأساسي من جهة السيرفر (خاص). يرجع افتراضيًا إلى `NEXT_PUBLIC_BASE_URL` ثم إلى `https://academy-api.rowwadhimam.org`. يتم إلحاق `/api/v1` تلقائيًا. |
| `NEXT_PUBLIC_BASE_URL` | نفس القيمة لكن متاحة من جهة العميل (المتصفح). |

يوفر الـ API الحي أيضًا حساب تجربة للاختبار اليدوي: `admin@hemam.org` / `password` (دور `super_admin`، بكامل الصلاحيات).

## هيكل المشروع

```
app/
  (auth)/login/         صفحة تسجيل الدخول (react-hook-form + zod، تستدعي loginAction)
  (dashboard)/           الغلاف المصادَق عليه — الـ layout يغلّف الأبناء بـ UserProvider
    page.tsx              لوحة التحكم الرئيسية (بيانات حية عبر props)
    users/page.tsx         صفحة إدارة المستخدمين (مسار مستقل، محمي بصلاحية users.manage)
  actions/auth.ts        إجراءات "use server": تسجيل الدخول/الخروج، التسجيل، استعادة كلمة المرور، getCurrentUser
components/
  ui/                    عناصر shadcn الأساسية (نمط base-nova)
  layout/                 AppFrame، AppNav، navLinks (تعريف أقسام التنقل)
  users/                  UsersManagement وUserFormDialog — شاشة إدارة المستخدمين
  user-context.tsx        بيانات المستخدم الحقيقية من كوكي المصادقة (useUser())
  permission-context.tsx  ظهور أقسام التنقل مُشتق من نموذج الصلاحيات الحقيقي (usePermission())
  academy-aside.tsx       الشريط الجانبي: التنقل + اسم/دور المستخدم المسجَّل دخوله
  academy-dashboard.tsx   شاشة لوحة التحكم (تستقبل البيانات الحية كـ props)
lib/
  auth.ts                 getApiBaseUrl()، أنواع UserResource/LoginResponse
  api/
    types.ts               PaginatedResult<T>، ActionResponse<T>، ApiErrorBody
    http.ts                 apiFetch / apiFetchPaginated / performAction / buildQuery / ApiError
    resources/              ملف "use server" واحد لكل مورد من موارد الـ API (انظر أدناه)
```

## المصادقة (Auth)

- `app/actions/auth.ts` يضبط كوكيين عند تسجيل الدخول/التسجيل: `auth_token` (بخاصية httpOnly، يُرسل كـ Bearer token للـ API) و`user_data` (قابل للقراءة، وهو تمثيل JSON لـ `UserResource` — يتضمن مصفوفتي `roles`/`permissions` الحقيقيتين من الـ API).
- `app/(dashboard)/layout.tsx` يقرأ `user_data` عبر `getCurrentUser()` ويمرره إلى `UserProvider`، بحيث يمكن لأي مكوّن عميل قراءة بيانات المستخدم الحقيقي عبر `useUser()`.

## طبقة الاتصال بالـ API (`lib/api/`)

كل الاتصال بالـ API من جهة السيرفر يمر عبر `lib/api/http.ts`، الذي يقرأ كوكي `auth_token`، يستدعي `getApiBaseUrl()`، ويفكّ غلاف الاستجابة `{success, message, data}`. توجد هذه الطبقة لأن الأنواع (types) المُولَّدة تلقائيًا من مواصفة OpenAPI الحية فيها ثغرات مؤكدة — الأنواع الفعلية في `lib/api/resources/*.ts` صُححت يدويًا مقابل استجابات حقيقية موثّقة بالمصادقة، وليست مولَّدة بشكل أعمى. من أبرز هذه الثغرات:
- حقول `data`/`meta` في القوائم المُرقّمة (pagination) موصوفة كـ `string` في المواصفة؛ وهي فعليًا `T[]` وأرقام — `apiFetchPaginated` يصحح ذلك ويُرجع `{ items, meta: {currentPage, ...}, links }`.
- `UserResource.roles`/`.permissions` موصوفة كـ `object`/مصفوفة غير مُحدَّدة النوع في المواصفة؛ وهي فعليًا `string[]` (مثال: `roles: ["super_admin"]`، `permissions: ["system.admin", "students.manage", ...]`).
- بعض نقاط نهاية القوائم لا توثّق أي معاملات استعلام رغم دعمها فعليًا للتصفية — معاملات التصفية في ملفات الموارد مأخوذة من وصف نقاط النهاية ومُتحقَّق منها حيًا، دون ضمان الشمول الكامل.

**نمطان للاستدعاء**، حسب الغرض من كل منهما:
- **القراءة** (`list*`, `get*`) تُرجع المورد المُحدَّد النوع مباشرة، و**تطلق استثناء `ApiError`** عند الفشل (401/404/422/إلخ، مع `.status` و`.body`). اتركه ينتقل (bubble) إلى المستدعي في Server Component أو إلى حدود `error.tsx`. ملف `lib/api/http.ts` نفسه يستورد `next/headers`، لذا **لا تستورده مباشرة من مكوّن عميل (Client Component)** (سيفشل البناء) — استورد فقط دوال ملفات الموارد من `lib/api/resources/*`، والتي يعرضها Next كإجراءات خادم (Server Actions) قابلة للاستدعاء. عندما يستدعي مكوّن عميل إحدى دوال القراءة هذه مباشرة (مثلًا لإعادة الجلب) وتطلق استثناءً، يعبر الخطأ حدود اتصال الـ Server Action كـ `Error` عادي — تبقى `.message` سليمة، لكنه ليس نسخة من `ApiError` هناك، فاستخدم `instanceof Error` من جهة العميل وليس `instanceof ApiError`.
- **الكتابة** (`create*`, `update*`, `delete*`، وإجراءات مثل `submit`/`approve`/`toggleStatus`) **لا تطلق استثناءات أبدًا** — تُرجع `ActionResponse<T> = {success, message?, errors?, data?}`، وهو نفس الشكل الذي يستخدمه `loginAction` أصلًا، بحيث يمكن للنماذج التعامل معه عبر `useTransition` مع أخطاء حقول مضمّنة (انظر `app/login/page.tsx` كمثال على هذا النمط).

ملفات الموارد، ملف واحد لكل tag من الـ API: `students`، `parents`، `groups`، `quran-circles`، `quran-paths`، `terms`، `enrollments`، `attendance`، `behavior-incidents`، `workshops`، `workshop-preparations`، `sports-activities`، `users`، `roles`، `permissions`، `dashboard`، `system`. (نقاط نهاية المصادقة الإضافية — التسجيل/نسيت كلمة المرور/إعادة التعيين/التحقق من رمز إعادة التعيين — موجودة في `app/actions/auth.ts` بجانب تسجيل الدخول/الخروج، وليست في `lib/api/resources/`.)

شاشتان فقط تستهلكان هذه الطبقة حاليًا: `dashboard` (`app/(dashboard)/page.tsx`) و`users` (`app/(dashboard)/users/page.tsx`) — بقية طبقة العميل هي أساس مُحدَّد النوع (typed) جاهز لبناء بقية الشاشات عليه.

## الصلاحيات ونظام الأدوار (RBAC)

الـ API الحقيقي فيه 9 أدوار و11 صلاحية (permission) بصيغة نصية، مؤكَّدة حيًا عبر نقطة النهاية العامة (لا تتطلب مصادقة) `GET /system/permissions-matrix`.

### الأدوار

| المفتاح (machine name) | الاسم المعروض |
|---|---|
| `super_admin` | مدير النظام التقني |
| `general_manager` | مدير الأكاديمية (المدير العام) |
| `educational_supervisor` | المشرف التربوي |
| `quran_supervisor` | المشرف القرآني |
| `group_guide` | موجه المجموعة (ممرر الورش) |
| `sports_officer` | مسؤول النشاط الرياضي |
| `quran_teacher` | المربي القرآني (محفظ الحلقة) |
| `student` | طالب |
| `parent` | ولي أمر |

### الصلاحيات وما تتيحه، وتوزيعها على الأدوار

مصفوفة الصلاحيات الكاملة (Yes = مسموح):

| الصلاحية | الوصف | super_admin | general_manager | educational_supervisor | quran_supervisor | group_guide | sports_officer | quran_teacher | student | parent |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `system.admin` | صلاحيات مدير النظام الكلية | Yes | No | No | No | No | No | No | No | No |
| `users.manage` | إدارة حسابات المستخدمين | Yes | Yes | No | No | No | No | No | No | No |
| `users.view` | عرض قائمة المستخدمين | Yes | Yes | Yes | Yes | No | No | No | No | No |
| `students.manage` | إدارة بيانات الطلاب | Yes | Yes | Yes | Yes | No | No | No | No | No |
| `courses.manage` | إدارة المواد والدورات التعليمية | Yes | Yes | Yes | Yes | No | No | No | No | No |
| `attendance.record` | تسجيل ورصد الحضور والغياب | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | No |
| `grades.manage` | إدخال وتعديل التقييمات والدرجات | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | No |
| `reports.view` | عرض التقارير واللوحات التحليلية | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `parent.children.view` | متابعة ملفات ونتائج الأبناء | Yes | No | No | No | No | No | No | No | Yes |
| `payments.manage` | إدارة الرسوم والاشتراكات | Yes | Yes | No | No | No | No | No | No | No |
| `support.tickets` | معالجة وتتبع تذاكر الدعم الفني | Yes | No | No | No | No | No | No | No | No |

هذه المصفوفة هي مصدر الحقيقة الوحيد لصلاحيات النظام — أي شاشة أو قسم جديد يُبنى مستقبلًا يجب أن يُشتق من هذا الجدول مباشرة (عبر `GET /system/permissions-matrix` أو `GET /roles`)، لا أن يُعاد تعريفه يدويًا في الواجهة الأمامية.

`components/permission-context.tsx` يحتفظ بمفاتيح أقسام التنقل الصديقة التي كان الشريط الجانبي يستخدمها أصلًا (`dashboard`، `students`، `attendance`، `quran`، ...) لكنه يشتق ظهورها من مصفوفة `permissions` **الحقيقية** الخاصة بالمستخدم المسجّل دخوله (عبر `useUser()`) مقابل خريطة صغيرة (قسم ← الصلاحية/الصلاحيات المطلوبة)، بدلًا من جدول أدوار ثابت وهمي. لا يوجد بعد الآن مبدّل أدوار يدوي في الشريط الجانبي — الاسم والدور المعروضان يأتيان من الجلسة الحقيقية المصادَق عليها.

## سكربتات npm

```bash
pnpm dev             # سيرفر التطوير (Turbopack)
pnpm build           # بناء الإنتاج
pnpm lint            # eslint
npx tsc --noEmit     # فحص الأنواع (لا يوجد سكربت مخصص له بعد)
```
