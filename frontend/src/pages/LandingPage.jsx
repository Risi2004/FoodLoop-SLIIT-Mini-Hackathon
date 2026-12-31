import Navbar from '../components/common/Navbar'
import HeroSection from '../components/landing/HeroSection'
import HowItWorks from '../components/landing/HowItWorks'
import SplitFeature from '../components/ui/SplitFeature'
import RoleCards from '../components/landing/RoleCards'
import Values from '../components/landing/Values'
import ContactSection from '../components/landing/ContactSection'
import Footer from '../components/layout/Footer'
import ChatBotWidget from '../components/common/ChatBotWidget'
import aboutImg from '../assets/images/landing-croissants.webp'
import handoverImg from '../assets/images/landing-courier-packing.webp'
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
          title="What happens"
          accent="to a donation."
          text="A donor lists what’s left over with its quantity, expiry and pickup address. A receiver claims what it can use, and a volunteer driver collects it and drops it off. Each step is recorded, and every delivery ends with a receipt."
          cta={{ to: '/about', label: 'About FoodLoop' }}
          image={aboutImg}
          imageAlt="Croissants on a bakery counter with a sign for half price after 18:00"
        />

        <RoleCards />

        <SplitFeature
          band
          imageFirst
          title="No warehouse"
          accent="in between."
          text="Every listing has a real pickup address, and every claim becomes a delivery straight to the organisation that asked for it."
          cta={{ to: '/signup/donor', label: 'Get started' }}
          image={handoverImg}
          imageAlt="A cook packing takeaway food into a courier’s delivery bag"
          imagePosition="14% center"
        />

        <Values />
        <ContactSection />
      </main>
      <Footer />
      <ChatBotWidget />
    </div>
  )
}
