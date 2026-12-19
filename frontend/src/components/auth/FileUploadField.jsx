import { useRef } from 'react'
import { FileText, Paperclip, X } from 'lucide-react'
import './FileUploadField.css'

/** One-file picker row. The parent owns the chosen file. */
export default function FileUploadField({ id, label, file, onChange, accept = 'image/*,.pdf' }) {
  const input = useRef(null)

  function clear() {
    if (input.current) input.current.value = ''
    onChange(null)
  }

  return (
    <div className={`file-field${file ? ' has-file' : ''}`}>
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => onChange(event.target.files?.[0] || null)}
      />
      {file ? <FileText size={17} strokeWidth={1.6} /> : <Paperclip size={17} strokeWidth={1.6} />}
      <div className="file-field__text">
        <span className="file-field__label">{label}</span>
        {file && <span className="file-field__name">{file.name}</span>}
      </div>
      {file ? (
        <button type="button" className="file-field__clear" onClick={clear} aria-label={`Remove ${label}`}>
          <X size={15} strokeWidth={1.8} />
        </button>
      ) : (
        <label htmlFor={id} className="file-field__choose">
          Choose file
        </label>
      )}
    </div>
  )
}
