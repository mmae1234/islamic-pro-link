import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, Server, Mail, Wrench, ShieldCheck, UserPlus, Handshake, Briefcase, Megaphone, Info } from "lucide-react";
import { useCanonicalUrl } from "@/hooks/useCanonicalUrl";

// Change this one line when the PayPal account moves to Tajdeed Tech.
const PAYPAL_URL = "https://paypal.me/MuslimProsNet";

const COSTS = [
  { Icon: Server, title: "Hosting & database", text: "Keeping the site, profiles and messages online, fast and backed up." },
  { Icon: Mail, title: "Email", text: "Sign-up confirmations, message and mentorship alerts, and job alerts." },
  { Icon: Wrench, title: "Development tools", text: "The tools used to build, fix and improve the site." },
  { Icon: ShieldCheck, title: "Safety checks", text: "Automatic screening of photos and logos for inappropriate content." },
];

const FREE_HELP = [
  { Icon: UserPlus, title: "Invite a colleague", text: "Share your invite link from your dashboard.", to: "/dashboard", cta: "Get my link" },
  { Icon: Handshake, title: "Become a mentor", text: "Turn on mentoring in your profile and help someone grow.", to: "/edit-profile", cta: "Edit profile" },
  { Icon: Briefcase, title: "Post an opportunity", text: "Hiring or need volunteers? Post it for free.", to: "/careers", cta: "Jobs board" },
  { Icon: Megaphone, title: "Tell your community", text: "Mention us at your mosque, MSA or professional group.", to: "/about", cta: "About us" },
];

const Donations = () => {
  useCanonicalUrl("/donations");
  const [selectedAmount, setSelectedAmount] = useState<string>("");

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = "Support Us | Muslim Professionals Network";
  }, []);

  const handleDonation = (amount: string) => {
    window.open(`${PAYPAL_URL}/${amount.replace("$", "")}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <Heart className="w-12 h-12 text-primary mx-auto mb-4" aria-hidden="true" />
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">Support Muslim Professionals Network</h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              The site is free for everyone, with no ads. It still costs real money to run every month.
              Your support covers those costs so it can stay free for the community.
            </p>
          </div>

          <h2 className="text-xl font-semibold text-foreground mb-4 text-center">What your support pays for</h2>
          <div className="grid sm:grid-cols-2 gap-4 mb-10">
            {COSTS.map(({ Icon, title, text }) => (
              <Card key={title} className="shadow-soft">
                <CardContent className="p-5 flex items-start gap-3">
                  <Icon className="w-6 h-6 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold text-foreground">{title}</h3>
                    <p className="text-sm text-muted-foreground">{text}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="shadow-soft">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">Make a donation</CardTitle>
              <p className="text-muted-foreground">Any amount helps. You'll finish securely on PayPal.</p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {["$10", "$25", "$50", "$100"].map((amount) => (
                  <Button
                    key={amount}
                    variant="outline"
                    className={`h-16 text-lg font-semibold hover:bg-primary hover:text-primary-foreground transition-colors ${
                      selectedAmount === amount ? "bg-primary text-primary-foreground" : ""
                    }`}
                    onClick={() => {
                      setSelectedAmount(amount);
                      handleDonation(amount);
                    }}
                  >
                    {amount}
                  </Button>
                ))}
              </div>
              <div className="text-center">
                <Button variant="hero" onClick={() => window.open(PAYPAL_URL, "_blank", "noopener,noreferrer")}>
                  Choose another amount on PayPal
                </Button>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-muted/40 p-4 text-sm text-muted-foreground">
                <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Muslim Professionals Network is run by Tajdeed Tech and is not a registered charity. Donations
                  aren't tax-deductible and aren't zakat; they're voluntary sadaqah toward the site's running costs.
                  No one profits from them: every dollar goes to running and improving the site.
                </p>
              </div>
            </CardContent>
          </Card>

          <section className="mt-12" aria-labelledby="free-help">
            <h2 id="free-help" className="text-xl font-semibold text-foreground mb-2 text-center">Other ways to help, for free</h2>
            <p className="text-muted-foreground text-center mb-6">The network is only as strong as the people in it.</p>
            <div className="grid sm:grid-cols-2 gap-4">
              {FREE_HELP.map(({ Icon, title, text, to, cta }) => (
                <Card key={title} className="shadow-soft">
                  <CardContent className="p-5 flex items-start gap-3">
                    <Icon className="w-6 h-6 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground">{title}</h3>
                      <p className="text-sm text-muted-foreground mb-3">{text}</p>
                      <Button asChild size="sm" variant="outline">
                        <Link to={to}>{cta}</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <div className="text-center mt-10">
            <p className="text-muted-foreground mb-2">Want to make a larger gift?</p>
            <Button variant="outline" asChild>
              <a href="mailto:contact@muslimprosnet.com?subject=Larger%20gift">Contact us</a>
            </Button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Donations;
