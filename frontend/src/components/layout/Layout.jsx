import PageOutlet from './PageOutlet'
import Header from './Header'
import Footer from './Footer'
import './Layout.css'

export default function Layout({ role = 'DRIVER' }) {
  return (
    <div className="fl-layout ui-page">
      <Header role={role} />
      <main className="fl-layout__main">
        <PageOutlet />
      </main>
      <Footer role={role} />
    </div>
  )
}
