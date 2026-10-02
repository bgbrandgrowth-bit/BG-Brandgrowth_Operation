"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus, GraduationCap, Users, Clock, BookOpen } from "lucide-react"
import { formatCurrency, formatDate } from "@/lib/utils"

// Mock data
const programs = [
  {
    id: 1,
    title: "Social Media Marketing Masterclass",
    type: "Course",
    duration: "8 weeks",
    students: 24,
    status: "active",
    price: 499,
    startDate: new Date("2026-03-01"),
    modules: 12,
    completion: 65
  },
  {
    id: 2,
    title: "SEO Fundamentals",
    type: "Workshop",
    duration: "2 days",
    students: 15,
    status: "upcoming",
    price: 299,
    startDate: new Date("2026-02-20"),
    modules: 6,
    completion: 0
  },
  {
    id: 3,
    title: "Content Strategy Bootcamp",
    type: "Bootcamp",
    duration: "4 weeks",
    students: 32,
    status: "completed",
    price: 599,
    startDate: new Date("2026-01-10"),
    modules: 8,
    completion: 100
  },
  {
    id: 4,
    title: "Digital Marketing Consultation",
    type: "1-on-1",
    duration: "1 hour",
    students: 8,
    status: "active",
    price: 150,
    startDate: new Date("2026-02-01"),
    modules: 1,
    completion: 50
  },
]

export default function TrainingPage() {
  const totalStudents = programs.reduce((sum, p) => sum + p.students, 0)
  const totalRevenue = programs.reduce((sum, p) => sum + (p.price * p.students), 0)
  const activePrograms = programs.filter(p => p.status === 'active').length

  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        {/* Header */}
        <header className="border-b bg-card px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Training & Consulting</h1>
              <p className="text-sm text-muted-foreground">Manage training programs and consulting sessions</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline">View Calendar</Button>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                New Program
              </Button>
            </div>
          </div>
        </header>

        <div className="p-6 space-y-6">
          {/* Stats */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalStudents}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Across all programs
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Active Programs</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{activePrograms}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Currently running
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totalRevenue)}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  From training
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">87%</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Average completion
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Programs Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {programs.map((program) => (
              <Card key={program.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <GraduationCap className="h-5 w-5 text-primary" />
                        <CardTitle className="text-lg">{program.title}</CardTitle>
                      </div>
                      <CardDescription className="flex items-center gap-3">
                        <Badge variant="outline">{program.type}</Badge>
                        <Badge variant={
                          program.status === 'active' ? 'success' :
                          program.status === 'upcoming' ? 'warning' :
                          'secondary'
                        }>
                          {program.status}
                        </Badge>
                      </CardDescription>
                    </div>
                    <Button variant="outline" size="sm">View</Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Duration</p>
                      <p className="text-sm font-medium flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {program.duration}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Students</p>
                      <p className="text-sm font-medium flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {program.students}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Start Date</p>
                      <p className="text-sm font-medium">{formatDate(program.startDate)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Price</p>
                      <p className="text-sm font-semibold text-green-600">{formatCurrency(program.price)}</p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2 text-sm">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {program.modules} Modules
                      </span>
                      <span className="font-medium">{program.completion}%</span>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all" 
                        style={{ width: `${program.completion}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button size="sm" className="flex-1">Manage</Button>
                    <Button size="sm" variant="outline" className="flex-1">Students</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Upcoming Sessions */}
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Sessions</CardTitle>
              <CardDescription>Scheduled training and consulting sessions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <GraduationCap className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Module {i + 1}: {["Introduction", "Strategy", "Implementation", "Analytics", "Optimization"][i]}</p>
                        <p className="text-xs text-muted-foreground">Social Media Marketing Masterclass</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">Feb {12 + i}, 2026</p>
                      <p className="text-xs text-muted-foreground">2:00 PM - 4:00 PM</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
