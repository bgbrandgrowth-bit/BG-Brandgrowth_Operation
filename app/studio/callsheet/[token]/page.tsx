import { Metadata } from "next"
import { Suspense } from "react"
import CallsheetClient from "./callsheet-client"

interface Props {
  params: { token: string }
}

export const metadata: Metadata = {
  title: "Actor Call Sheet",
}

export default function CallsheetPage({ params }: Props) {
  return (
    <Suspense fallback={<CallsheetSkeleton />}>
      <CallsheetClient token={params.token} />
    </Suspense>
  )
}

function CallsheetSkeleton() {
  return (
    <div className="min-h-screen bg-white p-8 max-w-3xl mx-auto animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-64 mb-6" />
      <div className="h-4 bg-gray-100 rounded w-48 mb-10" />
      <div className="space-y-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-4 bg-gray-100 rounded w-full" />
        ))}
      </div>
    </div>
  )
}
