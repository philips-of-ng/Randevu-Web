import Navbar from '@/components/ui/Navbar'
import { HeroSection } from '../components/HeroSection'
import HostingSection from '../components/HostingSection'
import PopularEventsSection from '@/features/discovery/components/PopularEventsSection'
import FeaturesShowcaseSection from '../components/FeaturesShowcaseSection'
import FinalCtaSection from '../components/FinalCtaSection'
import Footer from '../components/Footer'

const LandingPage = () => {
  return (
    <div className="min-h-screen bg-[#0b0b0c] text-white">
      <Navbar />
      <HeroSection />
      <HostingSection />
      <PopularEventsSection />
      <FeaturesShowcaseSection />
      <FinalCtaSection />
      <Footer />
    </div>
  )
}

export default LandingPage