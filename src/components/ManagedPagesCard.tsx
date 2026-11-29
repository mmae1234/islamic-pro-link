import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Building2, Landmark } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Managed = { id: string; name: string | null; kind: string; logo_url: string | null; verified: boolean; is_owner: boolean };

/** Dashboard: business/organization pages this member manages (not owns). */
const ManagedPagesCard = () => {
  const { data = [] } = useQuery({
    queryKey: ["my-managed-businesses"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_managed_businesses" as never);
      if (error) throw error;
      return ((data ?? []) as Managed[]).filter((b) => !b.is_owner);
    },
  });
  if (data.length === 0) return null;
  return (
    <Card className="shadow-soft">
      <CardHeader>
        <CardTitle className="text-lg">Pages you manage</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.map((b) => (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
            <span className="flex items-center gap-2 font-medium text-foreground">
              {b.kind === "organization" ? <Landmark className="w-4 h-4 text-primary" /> : <Building2 className="w-4 h-4 text-primary" />}
              {b.name || "Unnamed page"}
            </span>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="accent">
                <Link to={`/dashboard/business?id=${b.id}`}>Manage</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to={`/business/${b.id}`}>View</Link>
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default ManagedPagesCard;
