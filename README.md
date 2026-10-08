# أكاديمية الصفوة - لوحة التحكم الإدارية

لوحة تحكم الإدارة/المعلمين لـ **أكاديمية الصفوة (Hemam Academy)**، أكاديمية قرآنية تابعة لمؤسسة رواد الهمم. تدير بيانات الطلاب وأولياء الأمور والمجموعات والحلقات القرآنية والحضور والغياب وتتبع السلوك والورش والأنشطة الرياضية، بالإضافة إلى المستخدمين والأدوار والصلاحيات.

هذا المستودع أحد أربعة مستودعات ضمن مساحة عمل Rowwad Alhemam؛ راجع ملف `CLAUDE.md` على مستوى مساحة العمل لمعرفة علاقته بالموقع التسويقي العام (`Hemam/`) وواجهتي الـ API الخاصتين بلارافيل. هذا المستودع هو الواجهة الأمامية فقط - يتواصل مع `hemam-academy-api` (Laravel)، الموثّق حيًا على `https://academy-api.rowwadhimam.org/docs/api#/` (عبر Stoplight، ومبني على مواصفة OpenAPI 3.1 متاحة على `/docs/api.json`).

اللغة العربية هي لغة الواجهة الأساسية؛ الصفحات باتجاه RTL (`dir="rtl"`).

## المكوّنات التقنية (Stack)

- **Next.js 16** (App Router، Turbopack)، **TypeScript**، **React 19**
- **Tailwind CSS**
- عناصر **`@base-ui/react`** الأساسية - وليست Radix UI. تم إعداد shadcn/ui بنمط `base-nova` (المبني على Base UI)؛ كود المكوّنات موجود في `components/ui/`.
- ⚠️ **فخّ متكرر:** `<Select>` (`components/ui/select.tsx`، من Base UI) **لا يعرض تلقائيًا** تسمية العنصر المختار - بدون تمرير prop باسم `items` (خريطة `{ value: label }`) يعرض العنصر المختار **القيمة الخام** (مثال: `all`/`active` بدل "الكل"/"نشط"). كل استخدامات `<Select>` في المشروع تمرر `items` الآن؛ أي `<Select>` جديد **يجب** أن يمرر `items` أيضًا وإلا ستظهر القيم الإنجليزية الخام للمستخدم.
- **`react-hook-form`** مع **`zod`** للتحقق من صحة النماذج، مقترنة بنمط `Field`/`FieldError` من shadcn (`components/ui/field.tsx`) بدلًا من واجهة `Form`/`useFormField` الكلاسيكية المبنية على Radix (عنصر السجل هذا فارغ/غير مفعّل ضمن نمط `base-nova`).
- مدير الحزم: **pnpm**.

## البدء السريع

```bash
pnpm install
cp .env.example .env.local   # أدخل قيمة BASE_URL إن لم تكن تستخدم الـ API الإنتاجي
pnpm dev
```

متغيرات البيئة (`lib/auth.ts` ← `getApiBaseUrl()`):

| المتغير                | الغرض                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BASE_URL`             | رابط الـ API الأساسي من جهة السيرفر (خاص). يرجع افتراضيًا إلى `NEXT_PUBLIC_BASE_URL` ثم إلى `https://academy-api.rowwadhimam.org`. يتم إلحاق `/api/v1` تلقائيًا. |
| `NEXT_PUBLIC_BASE_URL` | نفس القيمة لكن متاحة من جهة العميل (المتصفح).                                                                                                                    |

يوفر الـ API الحي أيضًا حساب تجربة للاختبار اليدوي: `admin@hemam.org` / `password` (دور `super_admin`، بكامل الصلاحيات).

## هيكل المشروع

```
proxy.ts                 حماية المسارات عند الحافة (Next.js 16 - بديل middleware.ts القديم)
app/
  (auth)/login/          صفحة تسجيل الدخول (react-hook-form + zod، تستدعي loginAction)
  (dashboard)/           الغلاف المصادَق عليه - الـ layout يغلّف الأبناء بـ UserProvider
    page.tsx               لوحة التحكم الرئيسية - تتفرّع حسب الدور (لا الصلاحية) إلى: لوحة إدارية (dashboard.admin)، لوحة ولي أمر (parent)، أو لوحة "إجراءات سريعة" مخصصة لكل من quran_teacher (`TeacherDashboard`) وgroup_guide (`GroupGuideDashboard`) وsports_officer (`SportsOfficerDashboard`) - كل منها يجلب "هدف اليوم" الخاص بالدور (الحلقة/المجموعة المسندة، أو أنشطة اليوم الرياضية) عبر GET /quran-circles/my أو /groups/my أو /sports-activities/my، ويعرض زر "تسجيل حضور اليوم" (يفتح RecordAttendanceDialog بوضع "مُعدّ مسبقًا" presetType/presetGroupId/presetCircleId يتخطى اختيار النوع/المجموعة/الحلقة ويحمّل القائمة مباشرة)، أو رسالة "لا يوجد اي نشاط اليوم" إن لم يوجد تكليف/نشاط. لوحة `TeacherDashboard` تضيف أيضًا زر "تسجيل تسميع" (عام، يفتح منتقي الطالب) وزرًا مصغّرًا لكل طالب في جدول "أحدث تقدم الطلاب" (يفتح مباشرة بنفس الطالب مُحدَّدًا) - كلاهما يفتح `MemorizationRecordFormDialog` (`components/quran/memorization-record-form-dialog.tsx`) - يشمل تسجيل صوتي اختياري عبر `MediaRecorder` (رفع كملف `audio_file`)، مع تأكيد قبل الإغلاق فقط إن كان التسجيل قيد التشغيل فعليًا. اللوحة تضيف أيضًا قسم "سجلات التسميع" (`MemorizationRecordsList`، `components/quran/memorization-records-list.tsx`) يعرض كل سجلات حلقة المعلّم مع زر مشاركة عبر واتساب لكل سجل، ويتحدّث تلقائيًا بعد كل تسجيل تسميع جديد. لوحتا `educational_supervisor` (`EducationalSupervisorDashboard`) و`quran_supervisor` (`QuranSupervisorDashboard`) جديدتان: كل منهما تجمع بين متابعة لحظية (اكتمال الورش/الأنشطة الرياضية اليوم لكل مجموعة، أو وتيرة الحفظ الأسبوعية لكل حلقة عبر GET /supervisor/educational-overview أو /supervisor/quran-weekly-pace - يتطلبان workshop_preparations.view أو quran_preparations.view تحديدًا لا reports.view)، وبطاقة عدد التحضيرات بانتظار المراجعة (تنقل إلى قائمة المراجعة الكاملة في /workshops أو تبويب /quran الجديد بدل تكرارها)، وقسم "تقييم الكادر" (StaffEvaluationFormDialog، نظام جديد كليًا GET/POST /staff-evaluations يتطلب staff_evaluations.view/.create - لا علاقة له بـ SportsEvaluation الذي يقيّم الطلاب لا الكادر). الأدوار المتبقية تحصل على GenericDashboard (بطاقة روابط سريعة حسب صلاحياتها الفعلية)
    students/page.tsx       قائمة الطلاب (تتفرّع أيضًا لعرض "أبنائي"/"طلاب حلقتي" حسب الدور) - عمودا "الحلقة القرآنية"/"المجموعة التربوية" مُضافان الآن، مصدرهما مُجمَّع مباشرة على GET /students (StudentResource نفسه، لا حاجة لطلب إضافي). نموذج الإضافة/التعديل (StudentFormDialog): حقل "ولي الأمر" اختياري الآن (خيار "بدون ولي أمر" - ليس كل طالب بحاجة لولي أمر مسجّل)، وكل الحقول تحمل علامة * (مطلوب) أو "(اختياري)" في تسميتها، وكل حقل قابل لعرض خطأ BE تحته (`FieldError`) - التفاصيل الكاملة في `../CLAUDE.md`
    students/[id]/page.tsx  الملف الكامل لطالب واحد (يتطلب students.view + users.view) - يعرض الآن الحلقة القرآنية والمجموعة التربوية معًا في بطاقة "بيانات الطالب" الأساسية (من الحقول المُجمَّعة على StudentResource نفسه، غير مقيَّدة بصلاحية quran_circles.view خلافًا لبطاقة "الملف القرآني" الأغنى تفصيلًا أدناه). وأيضًا قسم "نظام النقاط والترقية" (`StudentProgressionSection`، GET /students/{id}/progression-summary - يتطلب students.view فقط، نفس شرط الصفحة) بثلاث بطاقات محاور (المتعلم/الماهر/المبادِر) بشريط تقدم ومستوى لكل محور؛ محور المبادِر فيه زرا "تسجيل مبادرة" (POST /students/{id}/initiatives) يظهران فقط لمن يملك behavior.create. وأيضًا بطاقة "الحالة المالية": شارة مدفوع/غير مدفوع تظهر دائمًا (مشتقة، is_paid)، وتفاصيل الاشتراك/المدفوع/الخصم/المتبقي تظهر فقط لمن يملك financial.view (super_admin حصرًا حاليًا). زر "نقاط يدوية" على قسم "نظام النقاط والترقية" (يظهر فقط لمن يملك student_points.adjust - super_admin حصرًا) يفتح PointAdjustmentDialog لإضافة/خصم نقاط موقّعة مع سبب موثَّق فوق أي محور - التفاصيل الكاملة في `../CLAUDE.md`
    teachers/page.tsx       عرض للمعلمين فقط (مبني فوق شاشة المستخدمين، للأدوار التي تملك users.view دون users.create) - صفوف الجدول تنتقل إلى بروفايل المعلم أدناه
    teachers/[id]/page.tsx  بروفايل معلم واحد: بياناته + حلقته القرآنية أو مجموعته التربوية وطلاب كل منها (GET /teachers/{id}, نفس صلاحية users.view)
    users/page.tsx           إدارة المستخدمين والأدوار (مسار كامل CRUD، محمي بامتلاك أي صلاحية users.create/edit/delete/status) - صفوف الجدول تنتقل إلى بروفايل المستخدم أدناه (قائمة الإجراءات تعمل جنبًا إلى جنب دون فتح الصفحة، النقر عليها يوقف انتشار الحدث)
    users/[id]/page.tsx      بروفايل مستخدم عام لأي دور (GET /users/{id}، يتطلب users.view تحديدًا - أضيق من صفحة /users المحمية بـ users.create): البيانات الأساسية + الأدوار + كل الصلاحيات المُحلَّلة من هذه الأدوار + بطاقة "الحلقة القرآنية والمجموعة التربوية" (تظهر فقط إن وُجد شيء لعرضه) - تعرض الحلقة/المجموعة التي يشرف عليها المستخدم (معلم/موجّه)، وإن كان المستخدم نفسه مرتبطًا بسجل طالب (student_profile) تعرض حلقته/مجموعته كطالب أيضًا، بشكل منفصل. نفس مكوّن UsersManagement يُستخدم أيضًا في /teachers (عبر prop مُعمَّم profileBasePath بدل linkToProfile القديم) الذي ينتقل بدلًا من ذلك إلى /teachers/[id] (بروفايل معلم أغنى: حلقته/مجموعته وطلابهما)
    attendance/page.tsx      تبويبا الحضور والغياب + السلوك (كل تبويب يظهر فقط لمن يملك صلاحيته الخاصة - attendance.view / behavior.view) - تبويب الحضور يحتوي بدوره على "المجموعات"/"الحلقات القرآنية"/"كل السجلات" (المجموعات التربوية والحلقات القرآنية منفصلتان، لكل منهما نقطة ملخص BE خاصة بها). زر "تسجيل حضور" في "كل السجلات" يظهر فقط لمن يملك terms.view أيضًا (لا attendance.record وحدها) - تسجيل حضور جديد يتطلب اختيار فصل دراسي، والقائمة تُجلب عبر GET /terms التي تتطلب terms.view، وهي صلاحية لا يملكها group_guide/sports_officer/quran_teacher رغم امتلاكهم attendance.record - **محدَّث**: الـ BE منح terms.view للأدوار الثلاثة (RolePermissionSeeder)، فالزر يظهر لهم تلقائيًا الآن دون أي تعديل إضافي بالفرونت (شرط الصلاحية نفسه لم يتغيّر، فقط أصبح محقّقًا)
    attendance/[id]/page.tsx تفاصيل سجل حضور واحد - يشمل رابط "عرض الملف الكامل للطالب" (يظهر فقط عند امتلاك students.view + users.view معًا). نفس الرابط مُضاف الآن على اسم الطالب في جدول "كل السجلات" (attendance-tab.tsx) وفي عمود "الطالب" داخل مصفوفة الحضور (attendance-matrix.tsx، تبويبا "المجموعات"/"الحلقات القرآنية") - بنفس شرط الصلاحية، وبدون كسر التنقل الأصلي لصف الجدول (النقر على اسم الطالب فقط يوقف انتشار الحدث event.stopPropagation)
    quran/page.tsx           الحلقات القرآنية والمسارات والمجموعات (كل تبويب يظهر فقط لمن يملك صلاحيته - quran_circles.view / quran_paths.view / groups.view). أزرار "إضافة"/"تعديل"/"حذف"/"الطلاب" في الحلقات والمجموعات والمسارات كانت تظهر دومًا بلا أي شرط صلاحية - أي quran_teacher (يملك quran_circles.view فقط) كان يرى زر "إضافة حلقة" ويقدر يفتح النموذج، ثم يُرفض عند الحفظ (403). الآن كل زر/عنصر في القائمة مشروط بصلاحيته الفعلية (quran_circles.create/.edit/.delete/.assign_students، وكذلك groups.*/quran_paths.*)، وعمود "الإجراءات" نفسه يختفي كليًا إن لم يملك المستخدم أي صلاحية تعديل/حذف/إسناد
    quran/circles/[id]/page.tsx  تفاصيل حلقة قرآنية واحدة (يتطلب quran_circles.view تحديدًا - أضيق من صفحة /quran التي تقبل أيضًا quran_paths.view). تبويب "التحضير القرآني" (`QuranPreparationsTab`) على صفحة /quran نفسها (يظهر فقط لمن يملك quran_preparations.view) - دورة اعتماد كاملة (مسودة→مُرسَل→معتمد/مرفوض) بنفس شكل تبويب "تحضير الجلسات" في /workshops. تبويب "المجموعات" السابق انتقل إلى صفحة `/groups` مستقلة (تتطلب groups.view) - نفس مكوّن GroupsTab دون تغيير. تعرض الآن أيضًا "يوم اللقاء الأسبوعي"/"وقت اللقاء" (default_day_of_week/default_time، الافتراضي "الجمعة" مطابقةً للواقع الحالي غير المُهيّأ سابقًا) قابلة للتعديل بنفس صلاحية quran_circles.edit
    workshops/page.tsx       الدورات والورش وتحضيراتها فقط الآن (تبويبا "الدورات والورش"/"تحضير الجلسات") - كل تبويب يظهر فقط لمن يملك صلاحيته: workshops.view / workshop_preparations.view. زر "إضافة تحضير"/"تعديل" (تبويب التحضيرات) يظهر فقط لمن يملك terms.view أيضًا - نفس سبب /attendance (POST/PUT يتطلب academic_term_id عبر GET /terms المحمية بـ terms.view، وهي صلاحية لا يملكها group_guide رغم امتلاكه workshop_preparations.* المطلوبة - **محدَّث**: terms.view مُنحت له الآن على الـ BE، فالزر يظهر تلقائيًا). **إزالة**: تبويب "الأنشطة الرياضية" الذي كان هنا أُزيل - بعد أن صارت صفوفه تنتقل أصلًا إلى /sports-activities/{id}، صار تكرارًا كاملًا لصفحة /sports-activities المستقلة أدناه؛ حارس المسار (`lib/route-permissions.ts`) عُدِّل ليطابق (لم يعد /workshops يقبل sports.create وحدها)
    workshops/[id]/page.tsx  تفاصيل دورة واحدة (يتطلب workshops.view تحديدًا - أضيق من صفحة /workshops التي تقبل أيضًا workshop_preparations.view/sports.create) - بياناتها + جدول "جلسات التحضير" المرتبطة بها (GET /workshop-preparations?workshop_id=، يظهر فقط لمن يملك workshop_preparations.view أيضًا). صفوف جدول تبويب الدورات تنتقل إلى هذه الصفحة الآن (نفس نمط قائمة المعلمين/الحلقات)
    sports-activities/page.tsx        القسم الوحيد الآن لإدارة الأنشطة الرياضية (تتطلب sports.view) - كان سابقًا قسمًا إضافيًا بجانب تبويب داخل /workshops، لكن ذاك التبويب أُزيل (انظر أعلاه). canCreate/canEdit تتطلبان terms.view بجانب sports.create/sports.edit (مُتحقَّق الآن تلقائيًا لـ sports_officer بعد منح BE للصلاحية). نموذج الإضافة/التعديل (SportsActivityFormDialog): حقل "المدرّب" select يظهر فقط لمن ليس sports_officer (يختار من قائمة موظفي الرياضة)؛ لمستخدم sports_officer نفسه الحقل يظهر معطّلاً باسمه هو دائمًا و coach_id يُرسَل كمعرّفه تلقائيًا، بلا استدعاء GET /users أصلًا. أضيف أيضًا وقت البداية/النهاية (start_time/end_time، حقلا type="time") وحقل "المجموعة التربوية" (group_id، اختياري - نشاط عام بلا تحديد إن تُرك فارغًا)؛ حقل المجموعة يظهر فقط لمن يملك groups.view (sports_officer لا يملكها حاليًا - راجع ../CLAUDE.md). القائمة والصفحة التفصيلية يعرضان الوقت واسم المجموعة أيضًا الآن
    sports-activities/[id]/page.tsx   تفاصيل نشاط رياضي واحد + التحضير والتقييمات مباشرة على الصفحة (بدل نافذة منبثقة). زر "تعديل" على بطاقة التحضير (يظهر فقط لمن يملك sports.prepare) يعيد فتح النموذج معبّأً بالقيم الحالية - لا يوجد حذف: BE لا يملك endpoint حذف للتحضير، فقط POST واحد يعمل create-or-update (SportsPreparation::updateOrCreate)
    reports/page.tsx         محرك التقارير (Reporting Engine): تقارير يومية/أسبوعية/فصلية مجمّعة بالتبويبات، تتطلب reports.view (صلاحية شبه عامة تملكها أغلب الأدوار الإشرافية) - زر تصدير Excel لكل تقرير مقيَّد بالدور لا الصلاحية (super_admin، general_manager، educational_supervisor، quran_supervisor فقط، انظر lib/export-xls.ts). تبويب خامس "التقرير المالي" (GET /reports/financial) يظهر فقط لمن يملك financial.view - أضيق من reports.view نفسها، super_admin فقط حاليًا
    terms/page.tsx           قائمة الفصول الدراسية (+ بطاقة الفصل الحالي)
    terms/[id]/page.tsx      تفاصيل فصل دراسي واحد - يعرض "الاشتراك الافتراضي" فقط عندما يكون الحقل موجودًا في الرد (أي فقط لمن يملك financial.view)
    settings/page.tsx        الأدوار والصلاحيات فقط (لا تشمل الفصول الدراسية بعد الآن)
    bug-reports/page.tsx     قائمة كل بلاغات الأخطاء/الشكاوى المُرسلة من أي مستخدم (تتطلب bug_reports.view - super_admin/general_manager فقط). بطاقة "البلاغات قيد الانتظار" أعلى الصفحة، فلترة بالحالة والبحث، وتحديث الحالة (pending/in_progress/resolved/closed) + ملاحظات الإدارة يتطلب bug_reports.manage تحديدًا. زر "الإبلاغ عن خلل" في الشريط العلوي (`components/layout/nav.tsx`) متاح **لكل مستخدم مسجّل دخول بغض النظر عن دوره** - POST /bug-reports لا يتطلب أي صلاحية خاصة، فقط تسجيل الدخول. شارة برقم البلاغات المعلّقة تظهر بجانب رابط "الشكاوى وبلاغات الأخطاء" في القائمة الجانبية، وكبطاقة إحصائية قابلة للنقر في لوحة تحكم الأدمن الرئيسية
    curriculum/page.tsx      مستودع المنهجية الرقمية - حقائب تربوية/دوسيات تدبر/خطط معتمدة (تتطلب curriculum_documents.view أو .manage). الرفع/التعديل/الحذف مقيَّد بـ curriculum_documents.manage (super_admin فقط تلقائيًا)، والعرض/التنزيل فقط لـ educational_supervisor وquran_supervisor إضافة لـ super_admin - لا يظهر لأي دور آخر. لا يدعم استبدال الملف نفسه عبر التعديل، فقط البيانات الوصفية (ارفع ملفًا جديدًا واجعل القديم غير نشط بدلًا من ذلك). عند الرفع يمكن للأدمن تحديد جمهور أضيق لكل ملف (visible_roles - تحديد أي من الدورين يرى هذا الملف تحديدًا؛ بلا تحديد = يظهر للجميع كالسابق) عبر مجموعة اختيار في نموذج الرفع، وعمود "الجمهور" في الجدول (يظهران فقط لمن يملك curriculum_documents.manage)
    groups/page.tsx          إدارة المجموعات التربوية (تتطلب groups.view) - صفحة مستقلة الآن بعد أن كانت تبويبًا داخل /quran
  actions/auth.ts         إجراءات "use server": تسجيل الدخول/الخروج، التسجيل، استعادة كلمة المرور، getCurrentUser
components/
  ui/                     عناصر shadcn الأساسية (نمط base-nova)
  layout/                  AppFrame، AppNav، navLinks (تعريف أقسام التنقل)
  <resource>/              مكوّنات كل قسم: *-management.tsx (غلاف)، *-tab.tsx (قائمة)، *-form-dialog.tsx (إنشاء/تعديل)
  user-context.tsx         بيانات المستخدم الحقيقية من كوكي المصادقة (useUser())
  permission-context.tsx   ظهور أقسام التنقل مُشتق من lib/route-permissions.ts (usePermission())
  academy-aside.tsx        الشريط الجانبي: التنقل + اسم/دور المستخدم المسجَّل دخوله
  academy-dashboard.tsx    شاشة لوحة التحكم الإدارية (تستقبل البيانات الحية كـ props)
lib/
  auth.ts                  getApiBaseUrl()، أنواع UserResource/LoginResponse
  route-permissions.ts     مصدر الحقيقة الوحيد لربط كل مسار بالصلاحية/الصلاحيات المطلوبة (انظر قسم RBAC)
  rbac-labels.ts           تسميات عربية لكل دور وكل صلاحية (roleLabels، permissionLabels)
  api/
    types.ts                PaginatedResult<T>، ActionResponse<T>، ApiErrorBody
    http.ts                  apiFetch / apiFetchPaginated / performAction / buildQuery / ApiError + إعادة التوجيه عند 401
    resources/               ملف "use server" واحد لكل مورد من موارد الـ API (انظر أدناه)
```

## المصادقة (Auth)

- `app/actions/auth.ts` يضبط كوكيين عند تسجيل الدخول/التسجيل: `auth_token` (بخاصية httpOnly، يُرسل كـ Bearer token للـ API) و`user_data` (قابل للقراءة، وهو تمثيل JSON لـ `UserResource` - يتضمن مصفوفتي `roles`/`permissions` الحقيقيتين من الـ API).
- `app/(dashboard)/layout.tsx` يقرأ `user_data` عبر `getCurrentUser()` ويمرره إلى `UserProvider`، بحيث يمكن لأي مكوّن عميل قراءة بيانات المستخدم الحقيقي عبر `useUser()`.
- `proxy.ts` (جذر المستودع) يحمي كل مسار تقريبًا عند الحافة قبل أي عرض: بدون كوكي `auth_token` يُحوَّل الطلب إلى `/login?from=<المسار>`؛ ومع وجوده، يُفحص كوكي `user_data` مقابل `lib/route-permissions.ts` قبل السماح بالمتابعة (انظر قسم RBAC أدناه للتفصيل).
- انتهاء صلاحية التوكن (لا فرق بين منتهي/مُلغى/غير صالح من منظور الـ BE - كلها 401) يُعالَج مركزيًا في `lib/api/http.ts`: أول استدعاء API يفشل بـ 401 يمسح الكوكيتين ويُحوّل المستخدم إلى `/login` تلقائيًا.

## طبقة الاتصال بالـ API (`lib/api/`)

كل الاتصال بالـ API من جهة السيرفر يمر عبر `lib/api/http.ts`، الذي يقرأ كوكي `auth_token`، يستدعي `getApiBaseUrl()`، ويفكّ غلاف الاستجابة `{success, message, data}`. توجد هذه الطبقة لأن الأنواع (types) المُولَّدة تلقائيًا من مواصفة OpenAPI الحية فيها ثغرات مؤكدة - الأنواع الفعلية في `lib/api/resources/*.ts` صُححت يدويًا مقابل استجابات حقيقية موثّقة بالمصادقة، وليست مولَّدة بشكل أعمى. من أبرز هذه الثغرات:

- حقول `data`/`meta` في القوائم المُرقّمة (pagination) موصوفة كـ `string` في المواصفة؛ وهي فعليًا `T[]` وأرقام - `apiFetchPaginated` يصحح ذلك ويُرجع `{ items, meta: {currentPage, ...}, links }`.
- `UserResource.roles`/`.permissions` موصوفة كـ `object`/مصفوفة غير مُحدَّدة النوع في المواصفة؛ وهي فعليًا `string[]` (مثال: `roles: ["super_admin"]`، `permissions: ["system.admin", "students.manage", ...]`).
- بعض نقاط نهاية القوائم لا توثّق أي معاملات استعلام رغم دعمها فعليًا للتصفية - معاملات التصفية في ملفات الموارد مأخوذة من وصف نقاط النهاية ومُتحقَّق منها حيًا، دون ضمان الشمول الكامل.

**نمطان للاستدعاء**، حسب الغرض من كل منهما:

- **القراءة** (`list*`, `get*`) تُرجع المورد المُحدَّد النوع مباشرة، و**تطلق استثناء `ApiError`** عند الفشل (401/404/422/إلخ، مع `.status` و`.body`). اتركه ينتقل (bubble) إلى المستدعي في Server Component أو إلى حدود `error.tsx`. ملف `lib/api/http.ts` نفسه يستورد `next/headers`، لذا **لا تستورده مباشرة من مكوّن عميل (Client Component)** (سيفشل البناء) - استورد فقط دوال ملفات الموارد من `lib/api/resources/*`، والتي يعرضها Next كإجراءات خادم (Server Actions) قابلة للاستدعاء. عندما يستدعي مكوّن عميل إحدى دوال القراءة هذه مباشرة (مثلًا لإعادة الجلب) وتطلق استثناءً، يعبر الخطأ حدود اتصال الـ Server Action كـ `Error` عادي - تبقى `.message` سليمة، لكنه ليس نسخة من `ApiError` هناك، فاستخدم `instanceof Error` من جهة العميل وليس `instanceof ApiError`. عندما يحتاج مكوّن عميل فعليًا للتفريق بين 404 ("غير مُسند/غير موجود") وأي خطأ آخر (لا مجرد رسالة نصية) - مثل `TeacherDashboard`/`GroupGuideDashboard` مع `GET /groups/my`/`GET /quran-circles/my` (404 يعني "لا يوجد مجموعة/حلقة مسندة"، حالة طبيعية وليست خطأ) - أضِف دالة `*Safe()` بجانب الدالة الأصلية في ملف المورد نفسه (مثال: `getMyGroupSafe()`/`getMyQuranCircleSafe()`) تعمل try/catch بجانب الخادم وتُرجع نوعًا مُميَّزًا (`{found:true, ...} | {found:false}`) بدل رمي استثناء 404 - أي خطأ آخر غير 404 لا يزال يُرمى ويُلتقط بـ `instanceof Error` كالمعتاد.
- **الكتابة** (`create*`, `update*`, `delete*`، وإجراءات مثل `submit`/`approve`/`toggleStatus`) **لا تطلق استثناءات أبدًا** - تُرجع `ActionResponse<T> = {success, message?, errors?, data?}`، وهو نفس الشكل الذي يستخدمه `loginAction` أصلًا، بحيث يمكن للنماذج التعامل معه عبر `useTransition` مع أخطاء حقول مضمّنة (انظر `app/(auth)/login/page.tsx` كمثال على هذا النمط).
- **رفع ملفات (`FormData`)**: `lib/api/http.ts`'s `request()` كانت تفرض `Content-Type: application/json` على كل طلب دون استثناء - كسر أول محاولة لرفع ملف صوتي (`createMemorizationRecord`'s `audioFile` param) لأن المتصفح يحتاج يضبط حد multipart/form-data الخاص به بنفسه. صار `request()` يتحقق من `init?.body instanceof FormData` ويحذف الـ Content-Type المفروض في هذه الحالة فقط. أي دالة `create*`/`update*` مستقبلية تحتاج رفع ملف يجب أن تبني `FormData` وتمررها كـ `body` مباشرة (لا `JSON.stringify`) - انظر `createMemorizationRecord` في `memorization-records.ts` كمثال (بما فيه كيفية تمرير مصفوفة مثل `tajweed_notes` كحقول `key[]` متكررة لتفهمها Laravel).
- **مغلّف غير قياسي (`apiFetchRaw`)**: أغلب نقاط النهاية تتبع إما `{success,message,data}` (لمورد واحد، `apiFetch`) أو `{success,message,data,meta,links}` (لقائمة مُرقّمة، `apiFetchPaginated`) - لكن بعض النقاط (مثال حالي وحيد: `GET /bug-reports`، قائمة الأدمن لبلاغات الأخطاء) ترجّع شكلًا مختلفًا تمامًا (`{success,message,pending_count,data,pagination}`، حيث `pagination` نفسه له مفاتيح مختلفة عن `meta` القياسي: `total_pages` بدل `last_page`، ولا يوجد `links` إطلاقًا). لهذه الحالات النادرة، `apiFetchRaw<T>()` يُرجع الجسم كاملاً كما هو (بعد نفس معالجة 401/الأخطاء التي تستخدمها `apiFetch`) ليقوم المستدعي بتفكيكه بنفسه - انظر `listBugReports` في `bug-reports.ts` كمثال، حيث يُعاد تشكيله إلى نفس اصطلاح camelCase المستخدم في بقية الكود.

ملفات الموارد، ملف واحد لكل tag من الـ API: `students`، `parents`، `groups`، `quran-circles`، `quran-paths`، `terms`، `reports`، `attendance`، `behavior-incidents`، `workshops`، `workshop-preparations`، `sports-activities`، `teachers`، `users`، `roles`، `permissions`، `dashboard`، `system`، `memorization-records`، `quran-surahs`، `bug-reports`، `student-progression`. `teachers.ts` قراءة فقط (`getTeacherProfile`) - إنشاء/تعديل/حذف المعلمين نفسه يبقى عبر `users.ts` (المعلم هو `User` بدور خاص)، هذا الملف فقط لبروفايله التفصيلي (`GET /teachers/{id}`، حلقته/مجموعته وطلابهما). (نقاط نهاية المصادقة الإضافية - التسجيل/نسيت كلمة المرور/إعادة التعيين/التحقق من رمز إعادة التعيين - موجودة في `app/actions/auth.ts` بجانب تسجيل الدخول/الخروج، وليست في `lib/api/resources/`. `reports.ts` كله نقاط قراءة فقط - GET بلا أي طلبات إنشاء/تعديل/حذف، لأنه يجمّع بيانات موارد أخرى بدل أن يخزّن بياناته الخاصة. `groups.ts`/`quran-circles.ts` يضيفان `getMyGroup`/`getMyQuranCircle` (GET /groups/my، /quran-circles/my - المجموعة/الحلقة المسندة للمستخدم الحالي) ونسختيهما الآمنتين للعميل `getMyGroupSafe`/`getMyQuranCircleSafe` (انظر الملاحظة أعلاه). `sports-activities.ts` يضيف `listMySportsActivities` (GET /sports-activities/my، مفلترة بـ coach_id تلقائيًا على الخادم). `memorization-records.ts` (سجلات التسميع/الحفظ اليومي للطلاب - CRUD كامل + `getStudentMemorizationRecords`/`shareMemorizationReport`؛ `createMemorizationRecord` تقبل ملف تسجيل صوتي اختياري كمعامل ثانٍ فترفعه كـ `FormData` بدل JSON) و`quran-surahs.ts` (`listQuranSurahs`، GET /quran/surahs - قائمة السور الـ 114 بلا أي صلاحية مطلوبة) جديدان. `bug-reports.ts` (نظام بلاغات الأخطاء/الشكاوى) جديد أيضًا - `submitBugReport`/`listMyBugReports`/`getBugReport` لا تتطلب أي صلاحية (أي مستخدم مسجّل دخول)، بينما `listBugReports`/`getBugReportsPendingCount` تتطلب `bug_reports.view` و`updateBugReportStatus` تتطلب `bug_reports.manage`. `listBugReports` (GET /bug-reports، قائمة الأدمن) يستخدم `apiFetchRaw` بدل `apiFetchPaginated` لأن الـ BE يرجّع مغلّفًا مختلفًا عن البقية (`{data, pagination, pending_count}` بدل `{data, meta, links}` القياسي) - انظر الملاحظة عن `apiFetchRaw` أدناه. `student-progression.ts` (نظام النقاط والترقية عبر 3 محاور) جديد - `getStudentProgression` يتطلب `students.view` فقط (شبه عام)، `logStudentInitiative` يتطلب `behavior.create`. التفاصيل الكاملة في `../CLAUDE.md`.)

كل شاشات لوحة التحكم (الطلاب، المستخدمون/المعلمون، الحضور والغياب، السلوك، الحلقات القرآنية، المجموعات، الدورات والورش، الأنشطة الرياضية، التقارير، الفصول الدراسية، الأدوار والصلاحيات) تستهلك هذه الطبقة الآن.

## الصلاحيات ونظام الأدوار (RBAC)

الـ API الحقيقي فيه 9 أدوار. **نموذج الصلاحيات تطوّر أثناء العمل على هذا المشروع**: بدأ بـ 11 صلاحية خشنة (coarse) (`students.manage`، `courses.manage`، `system.admin`، ...)، ثم انتقل الـ BE إلى **صلاحيات دقيقة لكل فعل ولكل مورد** (أكثر من 80 صلاحية) - مثال: بدل صلاحية واحدة `students.manage`، توجد الآن `students.view`/`students.create`/`students.edit`/`students.delete` منفصلة، ولكل منها أدوار مختلفة قد تملك الاطّلاع دون التعديل أو الحذف. بعض الصلاحيات الخشنة القديمة ما زالت موجودة لبعض الأدوار (توارث)، لكن **لا يجوز الاعتماد عليها** لأنها لم تعد تعكس من يملك ماذا فعليًا.

المصدر الحي الوحيد الموثوق لهذا النموذج (لا تُدرَج مصفوفة الصلاحيات كاملة هنا لأنها كبيرة وتتغيّر، وأي جدول ثابت سيصبح قديمًا):

- `GET /system/permissions-matrix` (يتطلب صلاحية `roles.view` - `super_admin`/`general_manager` فقط) - يُرجع مصفوفة كاملة (دور × صلاحية).
- توثيق كل نقطة نهاية في `https://academy-api.rowwadhimam.org/docs/api` يذكر صراحة **الصلاحية الديناميكية (Dynamic Permission)** المطلوبة لها ضمن وصف كل عملية.

### الأدوار

| المفتاح (machine name)   | الاسم المعروض                  |
| ------------------------ | ------------------------------ |
| `super_admin`            | مدير النظام التقني             |
| `general_manager`        | مدير الأكاديمية (المدير العام) |
| `educational_supervisor` | المشرف التربوي                 |
| `quran_supervisor`       | المشرف القرآني                 |
| `group_guide`            | موجه المجموعة (ممرر الورش)     |
| `sports_officer`         | مسؤول النشاط الرياضي           |
| `quran_teacher`          | المربي القرآني (محفظ الحلقة)   |
| `student`                | طالب                           |
| `parent`                 | ولي أمر                        |

### كيف تُطبَّق الصلاحيات في الواجهة الأمامية

`lib/route-permissions.ts` هو **مصدر الحقيقة الوحيد** داخل هذا المستودع لربط كل مسار (route) بالصلاحية/الصلاحيات التي يحتاجها فعليًا، مبني مباشرة مقابل مصفوفة الصلاحيات الحية أعلاه (وليس تخمينًا). تستخدمه ثلاث طبقات معًا حتى لا يتشعب المنطق ويصبح كل نسخة منه مصدرًا منفصلًا للحقيقة:

1. **`proxy.ts`** (وليس `middleware.ts` - Next.js 16 غيّر الاسم والملف الوظيفي) - يمنع الوصول عند الحافة (edge) قبل حتى تحميل الصفحة: يتحقق من وجود كوكي `auth_token` (وإلا يُحوّل إلى `/login?from=...`)، ثم يتحقق من صلاحيات كوكي `user_data` مقابل `getRouteGuard(pathname)`.
2. كل `page.tsx` محمي يعيد نفس الفحص من جهة السيرفر (دفاع من طبقتين - defense in depth، في حال فشلت الحافة أو عند اختبارات مباشرة).
3. `components/permission-context.tsx` (`usePermission().can(key)`) يستخدم نفس الدوال لإخفاء/إظهار روابط الشريط الجانبي - لا يوجد بعد الآن مبدّل أدوار يدوي أو جدول أدوار وهمي؛ كل شيء مشتق من صلاحيات المستخدم الحقيقية.

بعض المسارات الديناميكية تحتاج فحصًا خاصًا يختلف عن قائمتها، لأن نقطة النهاية الفعلية في الـ BE تتطلب صلاحية مختلفة أو إضافية:

- `/students/[id]` (الملف الكامل للطالب) يحتاج `students.view` **و** `users.view` معًا، لأنه يعرض أيضًا حساب الدخول المرتبط بالطالب (`StudentResource.user`).
- `/attendance/[id]` يحتاج `attendance.view` (أوسع من `attendance.record` المستخدمة لصفحة القائمة - تشمل `parent` أيضًا، مطابقةً لصلاحية `GET /attendance/{id}` الموثّقة في الـ BE).

هذه الاستثناءات موثّقة كتعليقات داخل `lib/route-permissions.ts` نفسه، فارجع إليه مباشرة بدل الاعتماد على أي وصف هنا قد يصبح قديمًا.

### 401 وانتهاء صلاحية الجلسة

`lib/api/http.ts` يتحقق من أي استجابة `401` (توكن غير صالح/منتهي/مُلغى - وليس `403` وهو نقص صلاحية فقط رغم مصادقة صحيحة) في مكان واحد مشترك تستخدمه `apiFetch`/`apiFetchPaginated`/`performAction` كلها، يمسح كوكيتي `auth_token`/`user_data` (إن أمكن - حذف الكوكي مسموح فقط داخل Server Action/Route Handler، فيتم تجاهل الخطأ بصمت إن استُدعي أثناء عرض Server Component)، ثم `redirect("/login")`. `proxy.ts` يغطي حالة "لا يوجد توكن إطلاقًا"؛ هذا يغطي حالة "التوكن موجود لكن الخادم رفضه".

⚠️ **ملاحظة مهمة عند التعديل هنا:** دالة `redirect()` من Next.js تطلق استثناءً خاصًا (`NEXT_REDIRECT`) - **لا يجوز وضع استدعائها داخل `try/catch`** وإلا ستُبتلع الإعادة التوجيه بصمت وتتحول إلى خطأ عادي. لهذا السبب أُعيدت هيكلة `performAction` بحيث يبقى فحص الـ 401 خارج كتلة `try/catch` الخاصة بطلب الشبكة فقط.

## سكربتات npm

```bash
pnpm dev             # سيرفر التطوير (Turbopack)
pnpm build           # بناء الإنتاج
pnpm lint            # eslint
npx tsc --noEmit     # فحص الأنواع (لا يوجد سكربت مخصص له بعد)
```
