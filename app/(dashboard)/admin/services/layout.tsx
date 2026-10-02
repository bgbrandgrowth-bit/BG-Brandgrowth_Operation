"use client"

export default function ServicesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full overflow-x-hidden p-3 md:p-4">
      {children}
    </div>
  )
}
