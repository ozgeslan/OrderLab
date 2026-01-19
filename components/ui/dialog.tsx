"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface DialogProps {
  open: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}

interface DialogContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  onInteractOutside?: (e: Event) => void
}

interface DialogHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

interface DialogTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  children: React.ReactNode
}

interface DialogDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode
}

const Dialog = ({ open, onOpenChange, children }: DialogProps) => {
  React.useEffect(() => {
    if (open) {
      document.body.classList.add('modal-open')
      document.body.style.overflow = 'hidden'
      const activeElement = document.activeElement as HTMLElement
      if (activeElement && activeElement.blur) {
        activeElement.blur()
      }
    } else {
      document.body.classList.remove('modal-open')
      document.body.style.overflow = ''
    }
    return () => {
      document.body.classList.remove('modal-open')
      document.body.style.overflow = ''
    }
  }, [open])

  if (!open) return null
  return <>{children}</>
}

const DialogContent = React.forwardRef<HTMLDivElement, DialogContentProps>(
  ({ className, children, onInteractOutside, ...props }, ref) => {
    const [mounted, setMounted] = React.useState(false)

    React.useEffect(() => {
      setMounted(true)
      return () => setMounted(false)
    }, [])

    const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget && onInteractOutside) {
        onInteractOutside(e.nativeEvent)
      }
    }

    const modalContent = (
      <div
        onClick={handleBackdropClick}
        data-modal-overlay
        style={{ 
          zIndex: 50, 
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: '100vw',
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
          margin: 0,
          padding: 0
        }}
      >
        <Card
          ref={ref}
          className={cn(
            "relative w-full shadow-2xl border-0 bg-white mx-4",
            className
          )}
          onClick={(e) => {
            const target = e.target as HTMLElement
            const isSelectTrigger = target.closest('[data-radix-select-trigger]')
            const isSelectContent = target.closest('[data-radix-select-content]')
            const isCombobox = target.closest('[role="combobox"]')
            const isButton = target.closest('button')
            const isInput = target.closest('input')
            
            if (isCombobox || isButton || isInput || isSelectTrigger || isSelectContent) {
              return
            }
            e.stopPropagation()
          }}
          onMouseDown={(e) => {
            // MouseDown için de aynı kontrol
            const target = e.target as HTMLElement
            if (target.closest('[role="combobox"]') || 
                target.closest('button') || 
                target.closest('input') ||
                target.closest('[data-radix-select-trigger]') ||
                target.closest('[data-radix-select-content]')) {
              return
            }
            e.stopPropagation()
          }}
          data-modal-content
          style={{ 
            zIndex: 51, 
            position: 'relative',
            backgroundColor: 'white',
            margin: '0 auto',
            maxWidth: '560px'
          }}
          {...props}
        >
          {children}
        </Card>
      </div>
    )

    if (!mounted || typeof window === 'undefined') {
      return null
    }

    return createPortal(modalContent, document.body)
  }
)
DialogContent.displayName = "DialogContent"

const DialogHeader = ({ className, children, ...props }: DialogHeaderProps) => (
  <CardHeader className={cn("flex flex-col space-y-2 pb-4 text-center sm:text-left border-b", className)} {...props}>
    {children}
  </CardHeader>
)
DialogHeader.displayName = "DialogHeader"

const DialogTitle = React.forwardRef<HTMLHeadingElement, DialogTitleProps>(
  ({ className, children, ...props }, ref) => (
    <CardTitle ref={ref} className={cn("text-xl font-bold leading-tight tracking-tight text-gray-900", className)} {...props}>
      {children}
    </CardTitle>
  )
)
DialogTitle.displayName = "DialogTitle"

const DialogDescription = React.forwardRef<HTMLParagraphElement, DialogDescriptionProps>(
  ({ className, children, ...props }, ref) => (
    <CardDescription ref={ref} className={cn("text-sm text-gray-600 mt-1", className)} {...props}>
      {children}
    </CardDescription>
  )
)
DialogDescription.displayName = "DialogDescription"

const DialogFooter = ({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)}
    {...props}
  >
    {children}
  </div>
)
DialogFooter.displayName = "DialogFooter"

const DialogClose = ({ className, children, onClick, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    className={cn(
      "absolute right-4 top-4 rounded-full p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-gray-300 focus:ring-offset-2 disabled:pointer-events-none z-50",
      className
    )}
    style={{ zIndex: 50 }}
    onClick={onClick}
    {...props}
  >
    {children || <X className="h-5 w-5" />}
    <span className="sr-only">Close</span>
  </button>
)
DialogClose.displayName = "DialogClose"

export {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
}
