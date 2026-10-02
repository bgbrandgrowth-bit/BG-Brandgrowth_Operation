// Redirect legacy /training/resources -> /training/knowledge
import { redirect } from 'next/navigation'

export default function ResourcesPage() {
  redirect('/training/knowledge')
}
