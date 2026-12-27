import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'

export function PageLoading() {
  return (
    <div className="fl-page-loading" role="status">
      Loading…
    </div>
  )
}

/** Route outlet that keeps the header and footer up while a page's code loads. */
export default function PageOutlet() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Outlet />
    </Suspense>
  )
}
