import { useState } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { Users, Briefcase, Building2, Landmark, GraduationCap } from "lucide-react";

// "organization" is a business account with kind = organization (mosque, MSA,
// association, charity, school). Stored server-side as role "business".
// "student" is a professional account that starts with a current school.
export type AccountType = "visitor" | "professional" | "student" | "business" | "organization";

/** Account type as stored in profiles.role. */
export const backendAccountType = (t: AccountType) =>
  t === "organization" ? "business" : t === "student" ? "professional" : t;

interface RoleSelectionProps {
  defaultValue?: AccountType;
  onSubmit: (value: AccountType) => void;
  onBack?: () => void;
}

// Professional first and preselected: the directory only grows from
// professional profiles.
const roleOptions: Array<{
  id: AccountType;
  title: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
  recommended?: boolean;
}> = [
  {
    id: "professional",
    title: "I'm a working professional",
    description:
      "Get a profile in the directory, connect with other Muslim professionals, and find or offer mentorship. Job seekers welcome.",
    Icon: Briefcase,
    recommended: true,
  },
  {
    id: "student",
    title: "I'm a student",
    description: "Find mentors, internships and Muslim professionals in your field. Same profile as professionals, with your school first.",
    Icon: GraduationCap,
  },
  {
    id: "business",
    title: "I represent a business",
    description: "List your business so members can find your services and team.",
    Icon: Building2,
  },
  {
    id: "organization",
    title: "I represent an organization",
    description: "Mosque, student association, professional association, charity or school. Get listed and post events.",
    Icon: Landmark,
  },
  {
    id: "visitor",
    title: "I'm just looking",
    description: "Browse and message members without a profile of your own. You can add one later.",
    Icon: Users,
  },
];

export const RoleSelection = ({ defaultValue = "professional", onSubmit, onBack }: RoleSelectionProps) => {
  const [value, setValue] = useState<AccountType>(defaultValue);

  return (
    <div className="space-y-6" role="region" aria-label="Select account type">
      <RadioGroup value={value} onValueChange={(v) => setValue(v as AccountType)} className="grid gap-4">
        {roleOptions.map(({ id, title, description, Icon, recommended }) => (
          <label
            key={id}
            htmlFor={`role-${id}`}
            className="flex items-start gap-4 p-4 border border-border rounded-xl bg-card hover:bg-accent/5 focus-within:ring-2 focus-within:ring-ring cursor-pointer"
          >
            <RadioGroupItem id={`role-${id}`} value={id} className="mt-1" aria-labelledby={`label-${id}`} />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Icon className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                <span id={`label-${id}`} className="font-semibold text-foreground">
                  {title}
                </span>
                {recommended && (
                  <span className="text-xs font-medium text-primary bg-primary/10 rounded-full px-2 py-0.5">
                    Recommended
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-1">{description}</p>
            </div>
          </label>
        ))}
      </RadioGroup>

      <div className="flex gap-3">
        {onBack && (
          <Button variant="outline" className="flex-1" onClick={onBack} aria-label="Go back">
            Back
          </Button>
        )}
        <Button className="flex-1" variant="hero" onClick={() => onSubmit(value)} aria-label="Continue">
          Continue
        </Button>
      </div>
    </div>
  );
};

export default RoleSelection;
