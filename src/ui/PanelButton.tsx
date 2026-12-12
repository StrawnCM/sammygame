interface PanelButtonProps {
  label: string
  detail: string
  active?: boolean
  onClick: () => void
}

export function PanelButton({
  label,
  detail,
  active = false,
  onClick,
}: PanelButtonProps) {
  return (
    <button
      className={`panel-button${active ? ' panel-button-active' : ''}`}
      type="button"
      onClick={onClick}
    >
      <span className="panel-button-label">{label}</span>
      <span className="panel-button-detail">{detail}</span>
    </button>
  )
}
