import "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      name?: string | null
      role: string
      isHeadOfficeStaff?: boolean
    }
    seasonId: string | null
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string
    role: string
    isHeadOfficeStaff?: boolean
    productGroups?: string | null
    genders?: string | null
    seasonId: string | null
  }
}
