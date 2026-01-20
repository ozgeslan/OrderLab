import { prisma } from "./prisma"
import { NextRequest } from "next/server"

interface CreateLogParams {
  userId?: string | null
  userName?: string | null
  userEmail?: string | null
  action: string
  entity?: string | null
  entityId?: string | null
  description?: string | null
  request?: NextRequest
  method?: string
  path?: string
  statusCode?: number
  requestData?: any
  responseData?: any
  seasonId?: string | null
  seasonCode?: string | null
}

export async function createLog(params: CreateLogParams) {
  try {
    const {
      userId,
      userName,
      userEmail,
      action,
      entity,
      entityId,
      description,
      request,
      method,
      path,
      statusCode,
      requestData,
      responseData,
      seasonId,
      seasonCode,
    } = params

    // IP adresi ve user agent'ı request'ten al
    let ipAddress: string | null = null
    let userAgent: string | null = null

    if (request) {
      ipAddress =
        request.headers.get("x-forwarded-for")?.split(",")[0] ||
        request.headers.get("x-real-ip") ||
        null
      userAgent = request.headers.get("user-agent") || null
    }

    // ID oluştur (cuid benzeri)
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`

    // Prisma Log modelini kullanmayı dene
    try {
      // @ts-ignore - Log modeli Prisma client'ta olmayabilir
      if (prisma.log) {
        // @ts-ignore
        await prisma.log.create({
          data: {
            userId: userId || null,
            userName: userName || null,
            userEmail: userEmail || null,
            action,
            entity: entity || null,
            entityId: entityId || null,
            description: description || null,
            ipAddress,
            userAgent,
            method: method || null,
            path: path || null,
            statusCode: statusCode || null,
            requestData: requestData ? JSON.stringify(requestData) : null,
            responseData: responseData ? JSON.stringify(responseData) : null,
            // seasonId ve seasonCode Log modelinde yok, bu yüzden kaldırıldı
          },
        })
        return
      }
    } catch (modelError: any) {
      // Log modeli yoksa raw SQL kullan
      console.warn("Log modeli bulunamadı, raw SQL kullanılıyor:", modelError.message)
    }

    // Raw SQL ile log kaydı oluştur - PostgreSQL syntax'ı
    // Not: seasonId ve seasonCode alanları tabloda yok, bu yüzden SQL'den çıkarıldı
    const sql = `
      INSERT INTO logs (
        id, "userId", "userName", "userEmail", action, entity, "entityId", 
        description, "ipAddress", "userAgent", method, path, "statusCode", 
        "requestData", "responseData", "createdAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
    `
    
    const values = [
      id,
      userId || null,
      userName || null,
      userEmail || null,
      action,
      entity || null,
      entityId || null,
      description || null,
      ipAddress,
      userAgent,
      method || null,
      path || null,
      statusCode || null,
      requestData ? JSON.stringify(requestData) : null,
      responseData ? JSON.stringify(responseData) : null,
      new Date().toISOString(),
    ]

    await prisma.$executeRawUnsafe(sql, ...values)
  } catch (error: any) {
    // Log kaydı hatası sistemin çalışmasını engellememeli
    console.error("Log kaydı hatası:", error.message || error)
  }
}
