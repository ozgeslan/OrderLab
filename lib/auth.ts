import { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { prisma } from "./prisma"
import bcrypt from "bcryptjs"
import { createLog } from "./log"

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const user = await prisma.user.findUnique({
          where: {
            email: credentials.email
          }
        })

        if (!user) {
          return null
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password
        )

        if (!isPasswordValid) {
          return null
        }

        // Eğer role "user" ise ve bayi paneli yetkisi varsa, role'ü "customer" olarak kabul et
        let effectiveRole = user.role
        if (user.role === "user") {
          // Kullanıcının yetkili carileri var mı kontrol et
          const userCustomers = await prisma.userCustomer.findFirst({
            where: {
              userId: user.id,
              authorization: true,
            },
          })
          
          if (userCustomers) {
            // Bayi paneli yetkisi varsa, role'ü "customer" olarak kabul et
            effectiveRole = "customer"
          }
        }

        // Son giriş tarihini güncelle
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        })

        // Log kaydı oluştur
        await createLog({
          userId: user.id,
          userName: user.name || null,
          userEmail: user.email,
          action: "login",
          path: "/login",
          description: "Kullanıcı giriş yaptı",
        })

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: effectiveRole, // Güncellenmiş role'ü kullan
          isHeadOfficeStaff: user.isHeadOfficeStaff,
          productGroups: user.productGroups,
          genders: user.genders,
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.role = user.role
        token.id = user.id
        token.isHeadOfficeStaff = (user as any).isHeadOfficeStaff || false
        token.productGroups = (user as any).productGroups || null
        token.genders = (user as any).genders || null
        // seasonId başlangıçta null
        token.seasonId = null
      }
      // Sezon güncelleme için trigger kontrolü
      if (trigger === "update" && session?.seasonId) {
        token.seasonId = session.seasonId
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role as string
        session.user.id = token.id as string
        session.user.isHeadOfficeStaff = (token.isHeadOfficeStaff as boolean) || false
        session.seasonId = token.seasonId as string | null
      }
      return session
    }
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 gün (varsayılan - "Beni Hatırla" için)
  },
  jwt: {
    maxAge: 30 * 24 * 60 * 60, // 30 gün
  },
  cookies: {
    sessionToken: {
      name: `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 30 * 24 * 60 * 60, // 30 gün
      },
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
}
