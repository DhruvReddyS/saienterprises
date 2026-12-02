import { useEffect } from 'react';
import Header from '@/components/Header';
import { CinematicFooter } from '@/components/ui/motion-footer';
import PageTransition from '@/components/PageTransition';
import HeroSection from '@/components/home/HeroSection';
import OfferingsSection from '@/components/home/OfferingsSection';
import ServicesSection from '@/components/home/ServicesSection';
import BrandPartnersSection from '@/components/home/BrandPartnersSection';
import GlobalPresenceSection from '@/components/home/GlobalPresenceSection';
import WhySaiSection from '@/components/home/WhySaiSection';
import ClientsSection from '@/components/home/ClientsSection';
import CTAWithVerticalMarquee from '@/components/ui/cta-with-text-marquee';
import { setRouteMeta } from '@/lib/seo';

const Index = () => {
  useEffect(() => {
    setRouteMeta('/');
  }, []);

  return (
    <PageTransition>
      <Header />

      <main>
        <HeroSection />
        <OfferingsSection />
        <ServicesSection />
        <BrandPartnersSection />
        <GlobalPresenceSection />
        <WhySaiSection />
        <ClientsSection />
        <CTAWithVerticalMarquee />
      </main>

      <CinematicFooter />
    </PageTransition>
  );
};

export default Index;
