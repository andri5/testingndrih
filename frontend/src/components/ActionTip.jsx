import { Tooltip } from './ui'
import { useRoleTip } from '../hooks/useRoleTip'

/**
 * Action help: wrap a control; hover shows role-aware tip.
 * Pass tipId and/or text (text wins if both).
 */
export default function ActionTip({
  tipId,
  text,
  position = 'top',
  delay = 250,
  multiline = true,
  className = '',
  children,
}) {
  const fromRole = useRoleTip(tipId || '')
  const tip = text || fromRole
  if (!tip) return <>{children}</>

  return (
    <Tooltip text={tip} position={position} delay={delay} multiline={multiline} className={className}>
      <span className={`inline-flex max-w-full ${className}`}>{children}</span>
    </Tooltip>
  )
}
