import { CircleHelp } from 'lucide-react'
import { Tooltip } from './ui'
import { useRoleTip } from '../hooks/useRoleTip'

/**
 * Concept help: small ? next to a label / title.
 * Pass either tipId (role-resolved) or text (literal).
 */
export default function InfoTip({
  tipId,
  text,
  position = 'top',
  className = '',
  iconSize = 14,
}) {
  const fromRole = useRoleTip(tipId || '')
  const tip = text || fromRole
  if (!tip) return null

  return (
    <Tooltip text={tip} position={position} multiline delay={200}>
      <button
        type="button"
        className={`inline-flex items-center justify-center rounded-full text-ink-subtle hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${className}`}
        aria-label="Petunjuk"
        onClick={(e) => e.preventDefault()}
      >
        <CircleHelp size={iconSize} strokeWidth={2} />
      </button>
    </Tooltip>
  )
}
