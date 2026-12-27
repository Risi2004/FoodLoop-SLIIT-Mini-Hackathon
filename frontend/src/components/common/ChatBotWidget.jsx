import { useEffect, useRef, useState } from 'react'
import { ArrowUp, MessageCircle, X } from 'lucide-react'
import './ChatBotWidget.css'

const GREETING = 'Hi! I can answer quick questions about how FoodLoop works.'

const SUGGESTIONS = ['How do I donate food?', 'How do I receive food?', 'How do I volunteer?']

// Canned answers; there is no live assistant behind this widget.
function answerFor(question) {
  const q = question.toLowerCase()
  if (/receiv|ngo|claim|need food|kitchen/.test(q)) {
    return 'NGOs and community kitchens sign up as receivers, browse active listings on Find Food and claim the quantity they need.'
  }
  if (/volunteer|driver|deliver/.test(q)) {
    return 'Volunteer drivers sign up, pick claimed donations from their list, follow the route map and mark each delivery complete.'
  }
  if (/donat|surplus|list/.test(q)) {
    return 'Sign up as a donor and post your surplus with its name, quantity, expiry date and pickup address. Receivers can then claim it.'
  }
  return 'FoodLoop connects donors, receivers and volunteer drivers. Ask about donating, receiving or volunteering, or use the contact form to reach the team.'
}

export default function ChatBotWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([{ from: 'bot', text: GREETING }])
  const [draft, setDraft] = useState('')
  const bodyRef = useRef(null)

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  function ask(text) {
    const question = text.trim()
    if (!question) return
    setDraft('')
    setMessages((prev) => [...prev, { from: 'user', text: question }])
    setTimeout(() => {
      setMessages((prev) => [...prev, { from: 'bot', text: answerFor(question) }])
    }, 400)
  }

  return (
    <div className="help-widget">
      {open && (
        <div className="help-widget__panel" role="dialog" aria-label="Quick help">
          <header className="help-widget__head">
            <div>
              <h2>Quick help</h2>
              <p>Common questions about FoodLoop</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close quick help">
              <X size={18} strokeWidth={1.8} />
            </button>
          </header>

          <div className="help-widget__body" ref={bodyRef} aria-live="polite">
            {messages.map((msg, index) => (
              <p key={index} className={`help-widget__msg help-widget__msg--${msg.from}`}>
                {msg.text}
              </p>
            ))}
          </div>

          <div className="help-widget__chips">
            {SUGGESTIONS.map((text) => (
              <button key={text} type="button" onClick={() => ask(text)}>
                {text}
              </button>
            ))}
          </div>

          <form
            className="help-widget__input"
            onSubmit={(event) => {
              event.preventDefault()
              ask(draft)
            }}
          >
            <input
              type="text"
              placeholder="Ask a question"
              aria-label="Your question"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="submit" aria-label="Send" disabled={!draft.trim()}>
              <ArrowUp size={16} strokeWidth={2} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        className="help-widget__trigger"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Close quick help' : 'Open quick help'}
      >
        {open ? <X size={20} strokeWidth={1.8} /> : <MessageCircle size={20} strokeWidth={1.8} />}
      </button>
    </div>
  )
}
