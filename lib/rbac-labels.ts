// Static Arabic display labels for the real RBAC model (roles/permissions
// come from the API as machine names — see the README's RBAC table for the
// live source these were confirmed against).

export const roleLabels: Record<string, string> = {
  super_admin: "مدير عام النظام",
  general_manager: "المدير التنفيذي",
  educational_supervisor: "مشرف تعليمي",
  quran_supervisor: "مشرف قرآني",
  group_guide: "موجه مجموعة",
  sports_officer: "مسؤول النشاط الرياضي",
  quran_teacher: "معلم قرآن",
  student: "طالب",
  parent: "ولي أمر",
};

export const permissionLabels: Record<string, string> = {
  "system.admin": "صلاحيات مدير النظام الكلية",
  "users.manage": "إدارة حسابات المستخدمين",
  "users.view": "عرض قائمة المستخدمين",
  "students.manage": "إدارة بيانات الطلاب",
  "courses.manage": "إدارة المواد والدورات التعليمية",
  "attendance.record": "تسجيل ورصد الحضور والغياب",
  "grades.manage": "إدخال وتعديل التقييمات والدرجات",
  "reports.view": "عرض التقارير واللوحات التحليلية",
  "parent.children.view": "متابعة ملفات ونتائج الأبناء",
  "payments.manage": "إدارة الرسوم والاشتراكات",
  "support.tickets": "معالجة وتتبع تذاكر الدعم الفني",
};
