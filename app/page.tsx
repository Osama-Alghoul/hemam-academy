import AcademyDashboard from "@/components/academy-dashboard";
import { PermissionProvider } from "@/components/permission-context";

export default function Page() {
  return (
    <PermissionProvider>
      <AcademyDashboard />
    </PermissionProvider>
  );
}
