import Navbar from '../components/Navbar'
import HeroSection from '../components/HeroSection'
import ExperienceSection from '../components/ExperienceSection'
import ProjectsSection from '../components/ProjectsSection'
import CertificationsSection from '../components/CertificationsSection'
import SkillsSection from '../components/SkillsSection'
import ContactSection from '../components/ContactSection'
import Footer from '../components/Footer'
import useSectionSnap from '../hooks/useSectionSnap'

export default function Home() {
  useSectionSnap()

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <HeroSection />
      <ExperienceSection />
      <ProjectsSection />
      <CertificationsSection />
      <SkillsSection />
      <ContactSection />
      <Footer />
    </div>
  )
}
