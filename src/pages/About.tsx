import { useCanonicalUrl } from "@/hooks/useCanonicalUrl";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import TrustSection from "@/components/TrustSection";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { setSEOTitle, setSEOMeta } from "@/lib/utils";
import { useEffect } from "react";
import { Network, Handshake, Building, Briefcase, Landmark, GraduationCap, Star } from "lucide-react";

const FEATURES = [
  {
    Icon: Network,
    title: "Discover & Connect",
    text: "Find and connect with Muslim professionals across fields and cities, filtered by industry, location, skills and more.",
    tint: "bg-primary/10 text-primary",
  },
  {
    Icon: Handshake,
    title: "Mentorship",
    text: "Offer or seek one-on-one mentorship to guide career growth and share knowledge.",
    tint: "bg-accent/10 text-accent",
  },
  {
    Icon: Briefcase,
    title: "Jobs & Opportunities",
    text: "Jobs, internships, contract work and volunteer roles posted by Muslim-owned businesses and organizations.",
    tint: "bg-primary-glow/10 text-primary-glow",
  },
  {
    Icon: GraduationCap,
    title: "Students",
    text: "Find mentors and internships, and connect with professionals in the field you're studying.",
    tint: "bg-primary/10 text-primary",
  },
  {
    Icon: Building,
    title: "Muslim-Owned Businesses",
    text: "Showcase your business and services, or find and support Muslim-owned businesses.",
    tint: "bg-accent/10 text-accent",
  },
  {
    Icon: Landmark,
    title: "Organizations & Events",
    text: "Mosques, student associations and nonprofits share their events with the community.",
    tint: "bg-primary-glow/10 text-primary-glow",
  },
];

const About = () => {
  useCanonicalUrl("/about");
  const { user } = useAuth();

  useEffect(() => {
    setSEOTitle("About Muslim Professionals Network | Our Mission");
    setSEOMeta("description", "Learn how Muslim Professionals Network empowers Muslims to build meaningful careers and community while staying true to Islamic values.");
    setSEOMeta("keywords", "Muslim Professionals Network about, Islamic networking story, Muslim career platform mission, halal professional community");
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main>
        {/* Hero Section */}
        <section className="py-16 sm:py-20 bg-gradient-primary text-primary-foreground">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 sm:mb-6">
              About Muslim Professionals Network
            </h1>
            <p className="text-lg sm:text-xl text-primary-foreground/90 max-w-4xl mx-auto leading-relaxed">
              Muslim Professionals Network empowers Muslims to build meaningful careers while staying 
              true to their faith. We provide a community where mentorship, collaboration, and professional 
              growth are aligned with Islamic values.
            </p>
          </div>
        </section>

        {/* Our Story Section */}
        <section className="py-16 sm:py-20">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-8 text-center">
                Our Story
              </h2>
              
              <div className="prose prose-lg max-w-none text-muted-foreground space-y-6">
                <p className="text-lg leading-relaxed">
                  Muslim Professionals Network started during a hard season, when our founder was between jobs.
                  Rather than let that moment pass, he wanted to turn it into something meaningful: a way to serve
                  others for the sake of Allah. The result is a community built to help Muslims find support,
                  guidance, and opportunities through one another.
                </p>
                
                <blockquote className="border-l-4 border-primary pl-6 my-8 bg-muted/30 p-6 rounded-r-lg">
                  <p className="text-lg text-foreground font-medium mb-3 italic leading-relaxed">
                    "A Muslim is the brother of another Muslim. Whoever fulfills the needs of his 
                    brother, Allah will fulfill his needs; whoever removes the troubles of his brother, 
                    Allah will remove one of his troubles on the Day of Resurrection."
                  </p>
                  <cite className="text-sm text-muted-foreground font-normal">
                    — Prophet Muhammad (ﷺ), Sahih al-Bukhari 2442 and Sahih Muslim 2580 (abridged)
                  </cite>
                </blockquote>
                
                <p className="text-lg leading-relaxed">
                  Muslim Professionals Network is our way of applying this hadith in today's world.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* What You Can Do Section */}
        <section className="py-16 sm:py-20 bg-muted/20">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-8 text-center">
                What You Can Do Here
              </h2>
              <p className="text-lg text-muted-foreground mb-12 text-center max-w-2xl mx-auto">
                For professionals, students, Muslim-owned businesses, and organizations like mosques and
                student associations. Free to join, with no ads, and supported by community donations.
              </p>

              <div className="grid sm:grid-cols-2 gap-6 lg:gap-8">
                {FEATURES.map(({ Icon, title, text, tint }) => (
                  <Card key={title} className="shadow-soft hover:shadow-lg transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <div className={`w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 ${tint}`}>
                          <Icon className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
                          <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="mt-12 text-center">
                <p className="text-lg text-muted-foreground leading-relaxed max-w-3xl mx-auto">
                  We believe that professional success and Islamic values are not only compatible, 
                  but they also strengthen one another, <em>in shā' Allāh</em>.
                </p>
              </div>
            </div>
          </div>
        </section>

        <TrustSection />

        {/* CTA Section */}
        <section className="py-16 sm:py-20 bg-gradient-primary text-primary-foreground">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="max-w-4xl mx-auto">
              <div className="flex justify-center mb-6">
                <Star className="w-12 h-12 text-accent" />
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-6">
                Ready to Build Your Professional Network?
              </h2>
              <p className="text-lg sm:text-xl text-primary-foreground/90 mb-8 leading-relaxed">
                Join Muslim Professionals Network today and connect with professionals who understand 
                your journey and share your values.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                {user ? (
                  <Button variant="secondary" size="lg" asChild>
                    <Link to="/search">Find Professionals</Link>
                  </Button>
                ) : (
                  <Button variant="secondary" size="lg" asChild>
                    <Link to="/signup">Join free</Link>
                  </Button>
                )}
                <Button variant="outline" size="lg" asChild className="bg-transparent border-primary-foreground/60 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                  <Link to="/careers">Browse jobs</Link>
                </Button>
              </div>
              <p className="mt-6 text-sm text-primary-foreground/80">
                Want to help keep it free?{" "}
                <Link to="/donations" className="font-semibold !text-primary-foreground underline underline-offset-4 hover:opacity-90">Support our mission</Link>
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default About;