import { connection } from "next/server";
import AdminConsole from "@/components/admin/AdminConsole";
import UserManagement from "@/components/admin/UserManagement";
export default async function AdminPage({params}:{params:Promise<{section?:string[]}>}) {
  await connection();
  const {section=[]}=await params;
  if (section[0] === "users") return <UserManagement userId={section[1]} />;
  return <AdminConsole section={section}/>;
}
