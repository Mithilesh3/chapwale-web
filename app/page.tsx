import Navbar from "../components/layout/navbar";
import Hero from "../components/sections/hero";
import FeaturedCategories from "../components/sections/featured-categories";
import MenuCta from "../components/sections/menu-cta";
import WhyChoose from "../components/sections/why-choose";
import Testimonials from "../components/sections/testimonials";
import LocationContact from "../components/sections/location-contact";
import Footer from "../components/layout/footer";

export default function Home() {
  return (
    <>
      <Navbar />
      <Hero />
      <FeaturedCategories />
      <MenuCta />
      <WhyChoose />
      <Testimonials />
      <LocationContact />
      <Footer />
    </>
  );
}
