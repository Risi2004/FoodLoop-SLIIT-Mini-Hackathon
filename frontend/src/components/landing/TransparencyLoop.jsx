import React, { Fragment } from 'react';
import {
  PlusCircle,
  ShieldCheck,
  Building,
  Truck,
  FileCheck2,
  ChevronRight
} from 'lucide-react';
import './TransparencyLoop.css';

const steps = [
  {
    id: 1,
    icon: <PlusCircle size={26} />,
    title: "Donor Lists Food",
    badgeText: "Listed",
    badgeClass: "badge-red",
    desc: "The donor posts surplus food with its quantity, expiry and pickup location."
  },
  {
    id: 2,
    icon: <ShieldCheck size={26} />,
    title: "Safety Confirmed",
    badgeText: "Confirmed",
    badgeClass: "badge-processing",
    desc: "The donor confirms the food is safe to donate before the listing goes live."
  },
  {
    id: 3,
    icon: <Building size={26} />,
    title: "Claimed by Receiver",
    badgeText: "Claimed",
    badgeClass: "badge-green",
    desc: "A receiver claims the food and a volunteer driver collects it."
  },
  {
    id: 4,
    icon: <Truck size={26} />,
    title: "Delivered",
    badgeText: "Delivered",
    badgeClass: "badge-blue",
    desc: "A volunteer driver follows the route map and marks the food delivered."
  },
  {
    id: 5,
    icon: <FileCheck2 size={26} />,
    title: "Digital Receipt",
    badgeText: "Receipt",
    badgeClass: "badge-impact",
    desc: "A digital receipt records the delivery, the distance and its estimated impact."
  }
];

export default function TransparencyLoop() {
  return (
    <section id="how-it-works" className="transparency-section">
      <div className="container">
        {/* Section Header */}
        <div className="section-header text-center">
          <h2 className="section-title">
            How the <span className="highlight-green">Transparency Loop</span> Works
          </h2>
          <p className="section-subtitle">
            Follow the journey of your food donation from listing to delivery, with a clear status at every stage.
          </p>
        </div>

        {/* Steps Flow Grid */}
        <div className="steps-container">
          <div className="steps-grid">
            {steps.map((step, idx) => (
              <Fragment key={step.id}>
                <div className="step-card">
                  <div className="step-icon-ring">
                    {step.icon}
                  </div>
                  <h3 className="step-title">{step.title}</h3>
                  <div className={`step-badge ${step.badgeClass}`}>
                    {step.badgeText}
                  </div>
                  <p className="step-desc">{step.desc}</p>
                </div>
                {idx < steps.length - 1 && (
                  <div className="step-connector" aria-hidden="true">
                    <ChevronRight size={20} className="connector-arrow" />
                  </div>
                )}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
