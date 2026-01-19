import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const isAdmin = token?.role === "admin"
    const isCustomer = token?.role === "customer"
    const isAuthPage = req.nextUrl.pathname.startsWith("/login")

    // If user is logged in and tries to access login page, redirect based on role
    if (isAuthPage && token) {
      if (isAdmin) {
        return NextResponse.redirect(new URL("/admin/dashboard", req.url))
      }
      if (isCustomer) {
        return NextResponse.redirect(new URL("/customer", req.url))
      }
    }

    // Protect admin routes
    if (req.nextUrl.pathname.startsWith("/admin") && !isAdmin) {
      return NextResponse.redirect(new URL("/login", req.url))
    }

    // Protect customer routes - hem admin hem customer erişebilir
    if (req.nextUrl.pathname.startsWith("/customer") && !isCustomer && !isAdmin) {
      return NextResponse.redirect(new URL("/login", req.url))
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        // Allow access to login page without token
        if (req.nextUrl.pathname.startsWith("/login")) {
          return true
        }
        // Require token for all other routes
        return !!token
      },
    },
  }
)

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|Logo|api-docs|uploads).*)"],
}
