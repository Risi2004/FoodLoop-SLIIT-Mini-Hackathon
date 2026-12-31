import { useRef } from 'react'
import { Download, Plus, Share, Smartphone, X } from 'lucide-react'
import useInstallApp from '../../hooks/useInstallApp'
import { promptInstall } from '../../utils/install'
import './InstallApp.css'

/** iPhone and iPad: there is no install prompt, so explain the Share menu. */
function AppleSteps() {
  return (
    <ol className="install-app__steps">
      <li>
        Tap <Share size={15} strokeWidth={1.8} aria-label="Share" /> <strong>Share</strong> in Safari’s toolbar.
      </li>
      <li>
        Choose <Plus size={15} strokeWidth={1.8} aria-hidden="true" /> <strong>Add to Home Screen</strong>, then{' '}
        <strong>Add</strong>.
      </li>
      <li>Open FoodLoop from your Home Screen. Alerts can be turned on from there.</li>
    </ol>
  )
}

/**
 * A menu entry that installs FoodLoop, or shows the iPhone steps.
 * Renders nothing once installed, or where the browser can't install it.
 */
export function InstallMenuItem({ className = '', onDone }) {
  const state = useInstallApp()
  const dialogRef = useRef(null)
  if (state !== 'ready' && state !== 'ios') return null

  function handleClick() {
    if (state === 'ready') {
      onDone?.()
      promptInstall()
    } else {
      dialogRef.current?.showModal()
    }
  }

  return (
    <>
      <button type="button" role="menuitem" className={className} onClick={handleClick}>
        <Download size={16} strokeWidth={1.7} />
        Install app
      </button>
      {state === 'ios' && (
        <dialog
          ref={dialogRef}
          className="install-app__dialog"
          aria-labelledby="install-steps-title"
          onClick={(event) => event.target === dialogRef.current && dialogRef.current.close()}
        >
          <div className="install-app__dialog-head">
            <h2 id="install-steps-title" className="app-panel__title">
              Add FoodLoop to your Home Screen
            </h2>
            <button
              type="button"
              className="install-app__close"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close"
            >
              <X size={18} strokeWidth={1.8} />
            </button>
          </div>
          <AppleSteps />
        </dialog>
      )}
    </>
  )
}

/** A panel offering the app, for pages like Notifications. */
export default function InstallAppCard() {
  const state = useInstallApp()
  if (state !== 'ready' && state !== 'ios') return null

  return (
    <section className="app-panel install-app" aria-labelledby="install-app-title">
      <div className="install-app__row">
        <span className="install-app__icon" aria-hidden="true">
          <Smartphone size={18} strokeWidth={1.7} />
        </span>
        <div>
          <h2 id="install-app-title" className="app-panel__title">
            Get the FoodLoop app
          </h2>
          <p className="ui-small install-app__text">
            Opens in its own window from your home screen, and alerts show up like any other app’s.
          </p>
        </div>
        {state === 'ready' && (
          <button type="button" className="ui-btn ui-btn--primary ui-btn--sm" onClick={() => promptInstall()}>
            Install
          </button>
        )}
      </div>
      {state === 'ios' && <AppleSteps />}
    </section>
  )
}
