import PageOutlet from './PageOutlet'
import Header from './Header'
import Footer from './Footer'
import ApprovalBanner from './ApprovalBanner'
import './Layout.css'

export default function Layout({ role = 'DRIVER' }) {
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
