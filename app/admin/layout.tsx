import Sidebar from "@/components/admin/sidebar"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import AdminHeader from "@/components/admin/admin-header"
import SeasonCheckWrapper from "@/components/season-check-wrapper"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect("/login")
  }

  if (session.user.role !== "admin") {
    redirect("/login")
  }

  return (
    <SeasonCheckWrapper>
      <div className="flex">
        <Sidebar />
        <div className="flex-1 ml-64 flex flex-col">
          <AdminHeader user={session.user} />
          <main className="flex-1 p-6 bg-gray-50 min-h-screen">
            {children}
          </main>
        </div>
      </div>
    </SeasonCheckWrapper>
  )
}
