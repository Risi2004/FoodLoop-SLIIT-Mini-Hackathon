/** Dashed box shown when a list has nothing in it yet. */
export default function EmptyState({ icon: Icon, title, text, children }) {
  return (
    <div className="ui-empty">
      {Icon && (
        <span className="ui-empty__icon" aria-hidden="true">
          <Icon size={20} strokeWidth={1.6} />
        </span>
      )}
      <h2 className="ui-h3">{title}</h2>
      {text && <p className="ui-body">{text}</p>}
      {children}
    </div>
  )
}
