import { useSession } from '@/auth/useSession'
import { DailyLogCard } from '@/components/DailyLogCard'
import { DoneLogCard } from '@/components/DoneLogCard'
import { FocusTimerCard } from '@/components/FocusTimerCard'
import { NotFound } from './NotFound'

// Same layout as the logged-in home page: the main column holds the Daily Log, and the focus timer sits in a
// quarter-width column to its right from lg. The timer stays first in the DOM, so it is first for the keyboard and
// screen readers.
export function Work() {
  const { pending, user } = useSession()
  if (pending) return null // the session is being restored: show neither view
  if (!user) return <NotFound /> // logged out: the page does not exist
  return (
    <section aria-label="Work page" className="-ml-5 flex flex-col gap-4 pl-4 sm:gap-6 sm:pl-6 lg:flex-row lg:items-start">
      <div className="flex w-full flex-col gap-4 sm:gap-6 lg:order-last lg:w-1/4">
        <FocusTimerCard />
      </div>
      <div className="flex w-full min-w-0 flex-col gap-4 sm:gap-6 lg:w-1/2">
        <DailyLogCard />
        <DoneLogCard />
      </div>
    </section>
  )
}
