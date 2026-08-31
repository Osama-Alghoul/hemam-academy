import { AppFrame } from "@/components/layout/app-frame";
import { UserProvider } from "@/components/user-context";
import { getCurrentUser } from "@/app/actions/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <UserProvider initialUser={user}>
      <AppFrame>{children}</AppFrame>
    </UserProvider>
  );
}
