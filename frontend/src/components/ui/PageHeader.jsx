import './PageHeader.css'

/** Title block at the top of a page: small label, two-tone heading, short intro. */
export default function PageHeader({ eyebrow, title, accent, lead, children, align = 'left' }) {
  return (
    <header className={`page-header page-header--${align}`}>
      <div className="ui-container page-header__inner">
        {eyebrow && <p className="ui-eyebrow">{eyebrow}</p>}
        <h1 className="ui-display page-header__title">
          {title}
          {accent && (
            <>
              <br />
              <span className="ui-accent">{accent}</span>
            </>
          )}
        </h1>
        {lead && <p className="ui-lead page-header__lead">{lead}</p>}
        {children && <div className="page-header__extra">{children}</div>}
      </div>
    </header>
  )
}
