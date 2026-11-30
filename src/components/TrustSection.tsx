import { Link } from "react-router-dom";
import { ShieldCheck, EyeOff, Scale, Building2, SlidersHorizontal, BadgeDollarSign } from "lucide-react";

const POINTS = [
  {
    Icon: Building2,
    title: "Independent and community-run",
    text: "Run by Tajdeed Tech, a small Muslim-owned company. Not funded by, or affiliated with, any government agency.",
  },
  {
    Icon: BadgeDollarSign,
    title: "No ads, no data selling",
    text: "We don't show ads, don't use ad trackers, and never sell or rent your information.",
  },
  {
    Icon: EyeOff,
    title: "Only professional information",
    text: "We never ask about your religious practice, sect, mosque or immigration status. Your profile is about your work.",
  },
  {
    Icon: Scale,
    title: "Legal requests",
    text: "We share member data with authorities only when legally compelled (a subpoena or court order), share only what it requires, and tell you first unless the law forbids it.",
  },
  {
    Icon: SlidersHorizontal,
    title: "You're in control",
    text: "Hide your profile from visitors, choose who can message you, block anyone, and delete your account at any time.",
  },
];

/** Plain-language privacy promises (About, homepage, Help). */
const TrustSection = ({ compact = false }: { compact?: boolean }) => (
  <section aria-labelledby="trust-heading" className={compact ? "py-14 sm:py-16 bg-muted/20" : "py-16 sm:py-20"}>
    <div className="container mx-auto px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <ShieldCheck className="w-10 h-10 text-primary mx-auto mb-3" aria-hidden="true" />
          <h2 id="trust-heading" className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-3">
            Your privacy and trust
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Built by the community, for the community. Here's what we promise about your information.
          </p>
        </div>
        <div className={`grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3`}>
          {POINTS.map(({ Icon, title, text }) => (
            <div key={title} className="rounded-xl border bg-card p-5 shadow-soft">
              <div className="flex items-center gap-2 mb-2">
                <Icon className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                <h3 className="font-semibold text-foreground">{title}</h3>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
        <p className="text-center text-sm text-muted-foreground mt-8">
          Details in our <Link to="/privacy" className="text-primary hover:underline">Privacy Policy</Link>. Questions?{" "}
          <a href="mailto:contact@muslimprosnet.com" className="text-primary hover:underline">contact@muslimprosnet.com</a>
        </p>
      </div>
    </div>
  </section>
);

export default TrustSection;
