import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * Opens each new page at the top. Back and forward keep the browser's own
 * scroll position, and links to a section (#how-it-works) are left alone.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType === 'POP' || hash) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    // Only a new page scrolls, not a changed hash or query on the same one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  return null
}
