"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Cake, PartyPopper, X, Gift } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { remindersApi, Reminder } from "@/lib/reminders-api"
import { useAuth } from "@/contexts/auth-context"

interface BirthdayUser {
  id: number
  name: string
  position?: string
  department?: string
  avatar: string
  age?: number
}

export function BirthdayNotification() {
  const { justLoggedIn, clearJustLoggedIn, hasPermission } = useAuth()
  const [birthdayUsers, setBirthdayUsers] = useState<BirthdayUser[]>([])
  const [showModal, setShowModal] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [bdReminder, setBdReminder] = useState<Reminder | null>(null)

  useEffect(() => {
    // Only check birthdays if user just logged in
    if (!justLoggedIn) {
      return
    }

    // Check if today's birthdays have already been dismissed
    const dismissedDate = localStorage.getItem("birthdayDismissed")
    const today = new Date().toDateString()
    
    if (dismissedDate === today) {
      setDismissed(true)
      clearJustLoggedIn()
    } else {
      checkBirthdays()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [justLoggedIn])

  const checkBirthdays = async () => {
    try {
      const [bdResponse, remindersResp] = await Promise.all([
        hasPermission("users.view")
          ? apiClient.request("/admin/users/birthdays/today")
          : Promise.resolve(null),
        remindersApi.listMine().catch(() => null),
      ])

      // Pick the published & active birthday-type reminder for the message
      if (remindersResp?.success && Array.isArray(remindersResp.data)) {
        const br = remindersResp.data.find(
          (r) => r.type === 'birthday' && r.is_active && r.is_published
        )
        if (br) setBdReminder(br)
      }

      if (bdResponse?.success && bdResponse.data && bdResponse.data.length > 0) {
        setBirthdayUsers(bdResponse.data)
        
        // Check if user has dismissed today's birthdays
        const dismissedDate = localStorage.getItem("birthdayDismissed")
        const today = new Date().toDateString()
        
        if (dismissedDate !== today) {
          setTimeout(() => setShowModal(true), 2000)
        }
      }
    } catch (error) {
      console.error("Failed to check birthdays:", error)
    }
  }

  const handleDismiss = () => {
    setShowModal(false)
    setDismissed(true)
    localStorage.setItem("birthdayDismissed", new Date().toDateString())
    clearJustLoggedIn()
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  if (!showModal || birthdayUsers.length === 0 || dismissed) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-300">
      <Card className="w-full max-w-md mx-4 shadow-2xl border-2 border-primary animate-in zoom-in-95 duration-300 overflow-hidden">
        {/* Confetti background effect */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 left-1/4 w-2 h-2 bg-yellow-400 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
          <div className="absolute top-0 left-1/2 w-2 h-2 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
          <div className="absolute top-0 left-3/4 w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
        </div>

        <CardHeader className="text-center pb-3 relative bg-gradient-to-br from-primary/10 via-pink-50 to-yellow-50 dark:from-primary/20 dark:via-pink-950 dark:to-yellow-950">
          <button
            onClick={handleDismiss}
            className="absolute top-4 right-4 p-1 rounded-full hover:bg-background/80 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
          
          <div className="mx-auto mb-4 relative">
            <div className="h-20 w-20 rounded-full bg-gradient-to-br from-pink-400 to-purple-600 flex items-center justify-center animate-pulse">
              <Cake className="h-10 w-10 text-white" />
            </div>
            <div className="absolute -top-2 -right-2">
              <PartyPopper className="h-8 w-8 text-yellow-500 animate-bounce" />
            </div>
          </div>
          
          <CardTitle className="text-3xl font-bold bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 bg-clip-text text-transparent">
            {bdReminder?.title ?? "🎉 Happy Birthday! 🎉"}
          </CardTitle>
          <CardDescription className="text-base mt-2">
            {bdReminder?.body ?? `Let's celebrate ${birthdayUsers.length === 1 ? 'a special person' : 'our special people'} today!`}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-4 pt-6">
          {birthdayUsers.map((user, index) => (
            <div
              key={user.id}
              className="flex items-center gap-4 p-4 rounded-lg bg-gradient-to-r from-primary/5 to-pink-50 dark:to-pink-950 border border-primary/20 animate-in slide-in-from-left"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="relative">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-primary to-pink-500 text-primary-foreground flex-shrink-0 font-bold text-xl">
                  {getInitials(user.name)}
                </div>
                <div className="absolute -bottom-1 -right-1 bg-yellow-400 rounded-full p-1">
                  <Cake className="h-4 w-4 text-white" />
                </div>
              </div>
              
              <div className="flex-1">
                <p className="font-bold text-lg">{user.name}</p>
                {user.position && (
                  <p className="text-sm text-muted-foreground">{user.position}</p>
                )}
                {user.department && (
                  <p className="text-xs text-muted-foreground">{user.department}</p>
                )}
                {user.age && (
                  <p className="text-sm font-semibold text-primary mt-1">
                    🎂 Turning {user.age} today!
                  </p>
                )}
              </div>
              
              <Gift className="h-8 w-8 text-pink-500 animate-pulse" />
            </div>
          ))}
          
          <div className="text-center pt-2">
            <p className="text-sm text-muted-foreground mb-4">
              Don't forget to wish them a happy birthday! 🎈
            </p>
            <Button 
              onClick={handleDismiss}
              className="w-full bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700"
            >
              <PartyPopper className="mr-2 h-4 w-4" />
              Got it! Let's celebrate!
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
