import {
  Bug,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  FileBarChart,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Library,
  Megaphone,
  Settings,
  Star,
  Trophy,
  UserRound,
  Users,
  UsersRound,
} from "lucide-react";
import type { PermissionKey } from "../permission-context";

export const navLinks: {
  key: PermissionKey;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { key: "dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { key: "students", label: "الطلاب", icon: GraduationCap },
  { key: "points", label: "النقاط", icon: Star },
  { key: "parents", label: "أولياء الأمور", icon: HeartHandshake },
  { key: "teachers", label: "المعلمون", icon: UserRound },
  { key: "attendance", label: "الحضور والغياب", icon: ClipboardCheck },
  { key: "quran", label: "الحلقات القرآنية", icon: BookOpen },
  { key: "groups", label: "المجموعات", icon: UsersRound },
  { key: "workshops", label: "الدورات والورش", icon: CalendarDays },
  { key: "sports-activities", label: "الأنشطة الرياضية", icon: Trophy },
  { key: "reports", label: "التقارير", icon: FileBarChart },
  { key: "terms", label: "الفصول الدراسية", icon: CalendarRange },
  { key: "users", label: "المستخدمون والصلاحيات", icon: Users },
  { key: "settings", label: "الإعدادات", icon: Settings },
  { key: "bug-reports", label: "الشكاوى وبلاغات الأخطاء", icon: Bug },
  { key: "curriculum", label: "مستودع المنهجية الرقمية", icon: Library },
  { key: "announcements", label: "الإعلانات", icon: Megaphone },
];
