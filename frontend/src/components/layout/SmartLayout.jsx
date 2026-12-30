import PageOutlet from './PageOutlet'
import authService from '../../services/auth.service'
import Navbar from '../common/Navbar'
import Header from './Header'
import Footer from './Footer'
import ApprovalBanner from './ApprovalBanner'
import './Layout.css'

/**
 * Uses role chrome when logged in; public Navbar + Footer otherwise.
 * For shared pages: About, Contact, Privacy, Terms, Receipt.
 */
export default function SmartLayout() {
  const role = (authService.getRole() || '').toUpperCase()
  const isRole = ['DRIVER', 'DONOR', 'RECEIVER', 'ADMIN'].includes(role)

  if (isRole) {
    return (
      <div className="fl-layout ui-page">
        <Header role={role} />
        <ApprovalBanner />
        <main className="fl-layout__main">
          <PageOutlet />
        </main>
        <Footer role={role} />
      </div>
    )
  }

  return (
    <div className="fl-layout ui-page">
      <Navbar />
      <main className="fl-layout__main ui-under-nav">
        <PageOutlet />
      </main>
      <Footer />
    </div>
  )
}
