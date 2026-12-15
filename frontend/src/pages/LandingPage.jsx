import Navbar from '../components/common/Navbar'
import HeroSection from '../components/landing/HeroSection'
import HowItWorks from '../components/landing/HowItWorks'
import SplitFeature from '../components/landing/SplitFeature'
import RoleCards from '../components/landing/RoleCards'
import Values from '../components/landing/Values'
import ContactSection from '../components/landing/ContactSection'
import Footer from '../components/layout/Footer'
import ChatBotWidget from '../components/common/ChatBotWidget'
import aboutImg from '../assets/images/login.webp'
import communityImg from '../assets/images/about-social.webp'
import './LandingPage.css'

export default function LandingPage() {
  return (
    <div className="ui-page landing">
      <Navbar />
      <main>
        <HeroSection />
        <HowItWorks />

        <SplitFeature
          id="about"
          band
          title="Less Waste,"
          accent="More Full Plates."
          text="Restaurants, bakeries and hotels list the food they can’t sell. Community kitchens and NGOs claim it, and volunteer drivers bring it across town. FoodLoop keeps the whole journey in one place."
          cta={{ to: '/about', label: 'About FoodLoop' }}
          image={aboutImg}
          imageAlt="A volunteer carrying a box of fresh produce and packed meals"
        />

        <RoleCards />

        <SplitFeature
          band
          imageFirst
          title="Kept Local."
          accent="Shared Fairly."
          text="Every listing has a real pickup address and every claim becomes a delivery, so food stays in the neighbourhood it came from and goes to the people who asked for it."
          cta={{ to: '/signup/donor', label: 'Get started' }}
          image={communityImg}
          imageAlt="Volunteers handing boxes of vegetables to neighbours"
        />

        <Values />
        <ContactSection />
      </main>
      <Footer />
      <ChatBotWidget />
    </div>
  )
}
