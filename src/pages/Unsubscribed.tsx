import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MailX } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/** Landing page for one-click unsubscribe links in emails. */
const Unsubscribed = () => {
  const [params] = useSearchParams();
  const failed = params.get("error") === "1";
  useEffect(() => {
    document.title = "Email preferences | Muslim Professionals Network";
  }, []);
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-16">
        <Card className="max-w-md mx-auto shadow-soft">
          <CardContent className="p-8 text-center space-y-4">
            <MailX className="w-12 h-12 text-primary mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">
              {failed ? "That link didn't work" : "Job alerts stopped"}
            </h1>
            <p className="text-muted-foreground">
              {failed
                ? "The link may be incomplete. You can turn job alerts off in Settings instead."
                : "You won't get job alert emails anymore. You can turn them back on any time in Settings."}
            </p>
            <div className="flex justify-center gap-2">
              <Button asChild variant="accent"><Link to="/settings?tab=notifications">Email settings</Link></Button>
              <Button asChild variant="outline"><Link to="/careers">Browse jobs</Link></Button>
            </div>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default Unsubscribed;
