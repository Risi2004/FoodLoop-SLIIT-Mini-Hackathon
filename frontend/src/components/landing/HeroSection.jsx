import React from 'react';
import { CheckCircle2, Sparkles, Scan, ArrowUpRight } from 'lucide-react';
import heroImg from '../../assets/hero-kitchen.jpg';
import './HeroSection.css';

export default function HeroSection() {
  return (
    <section id="home" className="hero-section">
      <div className="hero-image-wrapper">
        <img 
          src={heroImg} 
          alt="Fresh produce ready to be shared through FoodLoop" 
          className="hero-bg-img"
        />
        <div className="hero-overlay"></div>

        {/* Bottom row: glass card on the left, scan effect on the right */}
        <div className="hero-content-container container">
          <div className="hero-glass-card glass-panel-dark">
            <div className="card-badge">
              <Sparkles size={16} className="sparkle-icon" />
              <span>Food Rescue Platform</span>
            </div>
            <h1 className="hero-title">
              List surplus food in minutes and get it to people who need it.
            </h1>
            <p className="hero-desc">
              Donors post surplus with its quantity, expiry and pickup address. Receivers claim what they can use, and volunteer drivers deliver it with a route map and a digital receipt at the end.
            </p>
            <div className="hero-actions">
              <a href="#about" className="hero-primary-btn">
                <span>Explore Platform</span>
                <ArrowUpRight size={18} />
              </a>
              <a href="#how-it-works" className="hero-secondary-btn">
                <span>See How It Works</span>
              </a>
            </div>
          </div>

          {/* Scan target + listing badge. Laid out in the same row as
              the card so the two can never overlap at any window size. */}
          <div className="hero-scan" aria-hidden="true">
            <div className="hero-scanner-frame">
              <div className="scan-corner tl"></div>
              <div className="scan-corner tr"></div>
              <div className="scan-corner bl"></div>
              <div className="scan-corner br"></div>
              <div className="scan-bar"></div>
            </div>
            <div className="hero-verified-badge glass-panel-dark animate-float">
              <div className="verified-badge-icon">
                <CheckCircle2 className="check-icon" size={22} />
              </div>
              <div className="verified-badge-text">
                <div className="verified-title-row">
                  <span className="verified-title">LISTING LIVE</span>
                  <span className="live-dot"></span>
                </div>
                <span className="verified-subtitle">Listing ready for collection</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
