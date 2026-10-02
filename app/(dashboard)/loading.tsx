import { PageSkeleton } from "@/components/ui/skeleton-loader"

export default function Loading() {
  return (
    <div className="flex min-h-screen bg-background">
      <main className="main-content">
        <div className="p-6">
          <PageSkeleton />
        </div>
      </main>
    </div>
  )
}
