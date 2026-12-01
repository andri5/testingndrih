import { useMemo } from 'react'
import { useAuthStore } from '../store/authStore'
import { resolveTip } from '../constants/pageTips'

/** Resolve one tip id for the current user's role. */
export function useRoleTip(tipId) {
  const role = useAuthStore((s) => s.user?.role)
  return useMemo(() => resolveTip(tipId, role), [tipId, role])
}

/** Resolve many tip ids → { [id]: text }. */
export function useRoleTips(tipIds = []) {
  const role = useAuthStore((s) => s.user?.role)
  return useMemo(() => {
    const out = {}
    for (const id of tipIds) out[id] = resolveTip(id, role)
    return out
  }, [tipIds, role])
}
