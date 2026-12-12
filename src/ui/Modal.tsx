import type { ReactNode } from 'react'

interface ModalProps {
  title: string
  children: ReactNode
  onClose?: () => void
  canClose?: boolean
  width?: 'medium' | 'wide'
  eyebrow?: string
  footer?: ReactNode
}

export function Modal({
  title,
  children,
  onClose,
  canClose = true,
  width = 'medium',
  eyebrow,
  footer,
}: ModalProps) {
  return (
    <div className="modal-scrim" role="presentation">
      <section
        className={`modal-panel modal-panel-${width}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <header className="modal-header">
          <div>
            {eyebrow ? <p className="modal-eyebrow">{eyebrow}</p> : null}
            <h2 id="modal-title">{title}</h2>
          </div>
          {canClose && onClose ? (
            <button className="icon-button" type="button" onClick={onClose}>
              Close
            </button>
          ) : null}
        </header>
        <div className="modal-content">{children}</div>
        {footer ? <footer className="modal-footer">{footer}</footer> : null}
      </section>
    </div>
  )
}
