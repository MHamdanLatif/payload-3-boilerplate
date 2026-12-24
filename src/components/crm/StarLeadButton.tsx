'use client'
import { Star } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

// Stars a lead so it is pinned to the top of the list; pressing it again unpins it.
export function StarLeadButton({ id, starred }: { id: number; starred: boolean }) {
  const router = useRouter()
  const [on, setOn] = useState(starred)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const label = on ? 'Unstar lead (unpin from top)' : 'Star lead (pin to top)'
  return (
    <>
      <button
        type="button"
        className={'crm-star' + (on ? ' on' : '')}
        aria-pressed={on}
        aria-label={label}
        title={error || label}
        disabled={busy}
        onClick={async () => {
          const next = !on
          setOn(next)
          setBusy(true)
          setError('')
          try {
            const res = await fetch(`/api/crm/leads/${id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ starred: next }),
            })
            const data = await res.json().catch(() => ({}))
            if (!res.ok) throw Error(data.error || 'Could not update the star. Try again.')
            router.refresh()
          } catch (e) {
            setOn(!next)
            setError((e as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        <Star size={20} fill={on ? 'currentColor' : 'none'} />
      </button>
      {error && (
        <span role="alert" className="crm-star-error">
          {error}
        </span>
      )}
    </>
  )
}
