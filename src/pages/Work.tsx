import { useSession } from '@/auth/useSession'
import { FocusTimerCard } from '@/components/FocusTimerCard'
import { NotFound } from './NotFound'

// Same layout as the logged-in home page: the focus timer sits in a quarter-width column that moves to the right of
// the main column once the page has one.
export function Work() {
  const { pending, user } = useSession()
  if (pending) return null // the session is being restored: show neither view
  if (!user) return <NotFound /> // logged out: the page does not exist
  return (
    <section aria-label="Work page" className="-ml-5 flex flex-col gap-4 pl-4 sm:gap-6 sm:pl-6 lg:flex-row lg:items-start">
      <div className="flex w-full flex-col gap-4 sm:gap-6 lg:order-last lg:w-1/4">
        <FocusTimerCard />
      </div>
    </section>
  )
}
