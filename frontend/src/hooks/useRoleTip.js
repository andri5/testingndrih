import { useMemo } from 'react'
import { useAuthStore } from '../store/authStore'
import { resolveTip } from '../constants/pageTips'

/** Resolve one tip id for the current user's role. */
export function useRoleTip(tipId) {
  const role = useAuthStore((s) => s.user?.role)
  return useMemo(() => resolveTip(tipId, role), [tipId, role])
}
