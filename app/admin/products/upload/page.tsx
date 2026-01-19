"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CheckCircle, XCircle, AlertCircle } from "lucide-react"
import Step1Content from "./components/step1-content"
import Step2Content from "./components/step2-content"

interface Prerequisites {
  featureDictionary: { completed: boolean; count: number; message: string }
  segments: { completed: boolean; count: number; message: string }
  ranges: { completed: boolean; count: number; message: string }
  assortments: { completed: boolean; count: number; message: string }
  sizeMappings: { completed: boolean; count: number; message: string }
  allCompleted: boolean
}

export default function ProductUploadPage() {
  const [activeStep, setActiveStep] = useState<"step1" | "step2">("step1")
  const [prerequisites, setPrerequisites] = useState<Prerequisites | null>(null)
  const [loadingPrerequisites, setLoadingPrerequisites] = useState(false)

  useEffect(() => {
    if (activeStep === "step2") {
      loadPrerequisites()
    }
  }, [activeStep])

  const loadPrerequisites = async () => {
    setLoadingPrerequisites(true)
    try {
      const response = await fetch(`/api/products/upload/prerequisites`)
      if (response.ok) {
        const data = await response.json()
        // API'den dönen format: { prerequisites: {...}, allCompleted: true }
        // Bu yüzden data.prerequisites kullanmalıyız
        if (data.prerequisites) {
          setPrerequisites({
            ...data.prerequisites,
            allCompleted: data.allCompleted
          })
        } else {
          // Fallback: Eğer direkt prerequisites döndüyse
          setPrerequisites(data)
        }
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error("Ön koşullar yüklenirken hata:", errorData)
        // Hata durumunda da prerequisites set et ki eksikler görünsün
        setPrerequisites({
          featureDictionary: { completed: false, count: 0, message: errorData.error || "Ön koşul kontrolü başarısız oldu" },
          segments: { completed: false, count: 0, message: "Kontrol edilemedi" },
          ranges: { completed: false, count: 0, message: "Kontrol edilemedi" },
          assortments: { completed: false, count: 0, message: "Kontrol edilemedi" },
          sizeMappings: { completed: false, count: 0, message: "Kontrol edilemedi" },
          allCompleted: false
        })
      }
    } catch (error) {
      console.error("Ön koşullar yüklenirken hata:", error)
      // Network hatası durumunda da kullanıcıya bilgi göster
      setPrerequisites({
        featureDictionary: { completed: false, count: 0, message: "Ön koşul kontrolü yapılamadı (Network hatası)" },
        segments: { completed: false, count: 0, message: "Kontrol edilemedi" },
        ranges: { completed: false, count: 0, message: "Kontrol edilemedi" },
        assortments: { completed: false, count: 0, message: "Kontrol edilemedi" },
        sizeMappings: { completed: false, count: 0, message: "Kontrol edilemedi" },
        allCompleted: false
      })
    } finally {
      setLoadingPrerequisites(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Ürün Listesi Yükleme</h1>

      <Tabs value={activeStep} onValueChange={(v) => setActiveStep(v as "step1" | "step2")} className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="step1">1. Tanımlar ve Özellikler Yükleme</TabsTrigger>
          <TabsTrigger value="step2">2. Ürün Listesi Yükleme</TabsTrigger>
        </TabsList>

        <TabsContent value="step1" className="mt-6">
          <Step1Content onComplete={() => setActiveStep("step2")} />
        </TabsContent>

        <TabsContent value="step2" className="mt-6">
          <div className="space-y-6">
            {/* Ön Koşullar */}
            {(
              <Card>
                <CardHeader>
                  <CardTitle>Ön Koşullar</CardTitle>
                  <CardDescription>
                    Ürün listesi yüklenmeden önce aşağıdaki master dataların yüklenmiş olması gerekir
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingPrerequisites ? (
                    <div className="text-center py-4">Yükleniyor...</div>
                  ) : prerequisites && prerequisites.featureDictionary ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        {prerequisites.featureDictionary.completed ? (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-500" />
                        )}
                        <span>{prerequisites.featureDictionary.message}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {prerequisites.segments.completed ? (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-500" />
                        )}
                        <span>{prerequisites.segments.message}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {prerequisites.ranges.completed ? (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-500" />
                        )}
                        <span>{prerequisites.ranges.message}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {prerequisites.assortments.completed ? (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-500" />
                        )}
                        <span>{prerequisites.assortments.message}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {prerequisites.sizeMappings.completed ? (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-500" />
                        )}
                        <span>{prerequisites.sizeMappings.message}</span>
                      </div>

                      {!prerequisites.allCompleted && (
                        <Alert className="mt-4">
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription>
                            Tüm ön koşullar tamamlanmadan ürün listesi yüklenemez. Lütfen Step 1'e dönerek eksik
                            tanımları yükleyin.
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-4 text-muted-foreground">Ön koşullar kontrol ediliyor...</div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Step 2 Content */}
            {prerequisites && prerequisites.allCompleted && (
              <Step2Content prerequisites={prerequisites} />
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
