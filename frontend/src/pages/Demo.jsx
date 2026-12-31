import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import './Demo.css'

const SOURCE_URL = 'https://github.com/Risi2004/FoodLoop-SLIIT-Mini-Hackathon'
// The video is too big for this repo, so it is served from GitHub Pages
const VIDEO_BASE = 'https://terana-palihawadana.github.io/FoodLoop-SLIIT-Mini-Hackathon'

export default function Demo() {
  // People who ask for less motion get the still image and press play themselves
  const [autoPlay] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  return (
    <div className="demo-page">
      <PageHeader
        align="center"
        title="See a donation"
        accent="from start to finish."
        lead="A bakery lists leftover bread, a community kitchen claims it, and a volunteer driver delivers it. Two minutes, no sound."
      >
        <div className="demo-page__actions">
          <Link to="/signup/donor" className="ui-btn ui-btn--primary">
            Get started
            <ArrowRight size={16} strokeWidth={1.8} />
          </Link>
          <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="ui-btn ui-btn--outline">
            Source code
            <ExternalLink size={15} strokeWidth={1.8} />
          </a>
        </div>
      </PageHeader>

      <div className="ui-container">
        <video
          className="demo-page__video"
          src={`${VIDEO_BASE}/foodloop-demo.mp4`}
          poster={`${VIDEO_BASE}/foodloop-demo-poster.webp`}
          width="1920"
          height="1080"
          autoPlay={autoPlay}
          muted
          loop
          playsInline
          controls
          aria-label="FoodLoop demo: posting, claiming and delivering food, then approving a new account"
        />
      </div>
    </div>
  )
}
