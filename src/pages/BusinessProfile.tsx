import OpportunityCard from "@/components/OpportunityCard";
import { useOpportunities } from "@/lib/opportunities";
import { formatPhone } from "@/lib/formatPhone";
import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Mail, Phone, Globe, Building2, Users, ExternalLink, ArrowRight, Heart, MessageCircle, Flag, MapPin, BadgeCheck, Landmark, MoreVertical, CheckCircle2, Circle, Info, Briefcase, Send } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import BlockUserButton from "@/components/BlockUserButton";
import ReportDialog from "@/components/ReportDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/errors";
import { orgTypeLabel } from "@/lib/orgTypes";
import EventCard from "@/components/EventCard";
import { useEvents } from "@/hooks/queries/useOrganizations";

interface BusinessAccount {
  id: string;
  owner_id: string;
  name: string | null;
  bio: string | null;
  services: string | null;
  sector: string | null;
  occupations: string[] | null;
  country: string | null;
  state: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  logo_url: string | null;
  cover_url?: string | null;
  status: string;
  kind?: string | null;
  org_type?: string | null;
  verified?: boolean | null;
  address_line1?: string | null;
  address_line2?: string | null;
  postal_code?: string | null;
  facebook_url?: string | null;
  instagram_url?: string | null;
  linkedin_url?: string | null;
  twitter_url?: string | null;
  youtube_url?: string | null;
  tiktok_url?: string | null;
  whatsapp_number?: string | null;
  telegram_url?: string | null;
}

interface TeamMemberProfile {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
}

const setSeo = (title: string, description?: string, canonicalUrl?: string) => {
  document.title = title;
  if (description) {
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', description);
  }
  if (canonicalUrl) {
    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);
  }
};

const BusinessProfile = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { toast } = useToast();

const [business, setBusiness] = useState<BusinessAccount | null>(null);
const [reportOpen, setReportOpen] = useState(false);
const [team, setTeam] = useState<TeamMemberProfile[]>([]);
const [loading, setLoading] = useState(true);
const [linking, setLinking] = useState(false);
const [alreadyLinked, setAlreadyLinked] = useState<boolean>(false);
const [linkBlocked, setLinkBlocked] = useState<boolean>(false);
const [favoriteBusinessIds, setFavoriteBusinessIds] = useState<string[]>([]);

  const canonical = useMemo(() => `${window.location.origin}/business/${id}`, [id]);

  useEffect(() => {
    if (id) setSeo('Business Profile – Muslim Pros', 'View business details, services, and team', canonical);
  }, [id, canonical]);

  // Load this user's business favorites from DB
  useEffect(() => {
    const loadFavs = async () => {
      if (!user) {
        setFavoriteBusinessIds([]);
        return;
      }
      const { data } = await supabase
        .from('favorites')
        .select('business_id')
        .eq('user_id', user.id)
        .not('business_id', 'is', null);
      setFavoriteBusinessIds(
        (data ?? [])
          .map((r) => r.business_id)
          .filter((id): id is string => !!id),
      );
    };
    loadFavs();
  }, [user]);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      try {
        // The base shape comes from the SECURITY DEFINER RPC (safe public fields).
        // We may merge in private contact fields below if RLS allows the read.
        let biz: Partial<BusinessAccount> | null = null;

        // Single-row lookup via SECURITY DEFINER RPC (returns safe public fields only)
        const { data: rpcResult, error: rpcErr } = await supabase.rpc('get_business_by_id', { _id: id });
        if (rpcErr) {
          console.error('Business lookup error', rpcErr);
        }
        const row = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
        if (row) biz = row as Partial<BusinessAccount>;
        
        // Contact details (email, phone, address, social links) are shown to
        // signed-in members only (get_business_contact; owner decision).
        if (user && biz) {
          const { data: contactRows } = await supabase.rpc('get_business_contact' as never, { _business_id: id } as never);
          const contact = Array.isArray(contactRows) ? contactRows[0] : contactRows;
          if (contact) {
            biz = { ...biz, ...(contact as Partial<BusinessAccount>) };
          }
        }
        
        if (biz) setBusiness(biz as unknown as BusinessAccount);

        // Load approved team via SECURITY DEFINER RPC (single call, RLS-safe)
        const { data: teamRows } = await supabase.rpc('get_business_team', { _business_id: id });
        if (teamRows && teamRows.length > 0) {
          setTeam(
            teamRows.map((t) => ({
              user_id: t.user_id,
              first_name: t.first_name,
              last_name: t.last_name,
              avatar_url: t.avatar_url,
            })) as TeamMemberProfile[],
          );
        } else {
          setTeam([]);
        }

// Check existing link status and rejection count
if (user) {
  const { data: existingActive } = await supabase
    .from('professional_business_links')
    .select('id, status')
    .eq('business_id', id)
    .eq('professional_user_id', user.id)
    .in('status', ['pending','approved']);
  setAlreadyLinked((existingActive?.length ?? 0) > 0);

  const { data: rejectedRows } = await supabase
    .from('professional_business_links')
    .select('id')
    .eq('business_id', id)
    .eq('professional_user_id', user.id)
    .eq('status', 'rejected');
  setLinkBlocked((rejectedRows?.length ?? 0) >= 2);
}
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, user]);

  const isFavorited = business ? favoriteBusinessIds.includes(business.id) : false;
  const toggleFavorite = async () => {
    if (!business) return;
    if (!user) {
      toast({ title: 'Please sign in', description: 'You must be logged in to save favorites.', variant: 'destructive' });
      return;
    }
    const wasFav = isFavorited;
    // Optimistic update
    setFavoriteBusinessIds(prev => wasFav ? prev.filter(x => x !== business.id) : [...prev, business.id]);
    try {
      if (wasFav) {
        const { error } = await supabase
          .from('favorites')
          .delete()
          .eq('user_id', user.id)
          .eq('business_id', business.id);
        if (error) throw error;
        toast({ title: 'Removed from favorites', description: business.name ? `${business.name} removed from your favorites.` : 'Business removed.' });
      } else {
        const { error } = await supabase
          .from('favorites')
          .insert({ user_id: user.id, business_id: business.id });
        if (error) throw error;
        toast({ title: 'Added to favorites', description: business.name ? `${business.name} saved to your favorites.` : 'Business saved.' });
      }
    } catch (e: unknown) {
      // Roll back
      setFavoriteBusinessIds(prev => wasFav ? [...prev, business.id] : prev.filter(x => x !== business.id));
      toast({ title: 'Could not update favorite', description: getErrorMessage(e) || 'Please try again later.', variant: 'destructive' });
    }
  };

const handleRequestLink = async () => {
  if (!user || !id) {
    toast({ title: 'Please sign in', description: 'You must be logged in to request linking.', variant: 'destructive' });
    return;
  }
  if (linkBlocked) {
    toast({ title: 'Linking disabled', description: 'This business declined your request twice, so you can\'t send another. You can still message them.', variant: 'destructive' });
    return;
  }
  try {
    setLinking(true);
    const { error } = await supabase
      .from('professional_business_links')
      .insert({ business_id: id, professional_user_id: user.id, status: 'pending' });
    if (error) throw error;
    toast({ title: 'Request sent', description: 'Your link request is pending approval.' });
    setAlreadyLinked(true);
  } catch (e: unknown) {
    toast({ title: 'Could not send request', description: getErrorMessage(e) || 'Try again later.', variant: 'destructive' });
  } finally {
    setLinking(false);
  }
};

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <p className="text-muted-foreground">Loading business profile...</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <Card className="shadow-soft">
            <CardContent className="py-10 text-center">
              <Building2 className="w-10 h-10 mx-auto text-muted-foreground" />
              {user ? (
                <>
                  <h1 className="mt-4 text-2xl font-bold text-foreground">Page not found</h1>
                  <p className="text-muted-foreground mt-2">This page may have been removed, or is waiting for approval.</p>
                </>
              ) : (
                <>
                  <h1 className="mt-4 text-2xl font-bold text-foreground">Sign in to view this page</h1>
                  <p className="text-muted-foreground mt-2">Business and organization pages are for members. Joining is free.</p>
                  <div className="mt-5 flex justify-center gap-2">
                    <Button asChild variant="hero"><Link to="/signup">Join free</Link></Button>
                    <Button asChild variant="outline"><Link to="/login">Sign in</Link></Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  const fullLocation = [business.city, business.state, business.country].filter(Boolean).join(', ');
  const isOrg = business.kind === 'organization';
  const isOwner = !!user && user.id === business.owner_id;
  const noun = isOrg ? 'organization' : 'business';
  const address = business.address_line1
    ? [business.address_line1, business.address_line2, business.postal_code].filter(Boolean).join(', ')
    : null;
  const socials = ([
    ['LinkedIn', business.linkedin_url],
    ['Facebook', business.facebook_url],
    ['Instagram', business.instagram_url],
    ['X (Twitter)', business.twitter_url],
    ['YouTube', business.youtube_url],
    ['TikTok', business.tiktok_url],
    ['Telegram', business.telegram_url],
    ['WhatsApp', business.whatsapp_number ? `https://wa.me/${business.whatsapp_number.replace(/\D/g, '')}` : null],
  ] as const).filter(([, u]) => !!u) as Array<readonly [string, string]>;
  const hasContact = !!(business.email || business.phone || business.website || address || socials.length);
  const websiteHost = (() => { try { return business.website ? new URL(business.website).hostname.replace(/^www\./, '') : null; } catch { return business.website; } })();

  const checklist = [
    { label: 'Add your logo', done: !!business.logo_url },
    { label: 'Add a cover photo', done: !!business.cover_url },
    { label: 'Write an About', done: !!business.bio },
    ...(isOrg ? [] : [{ label: 'List your services', done: !!business.services }, { label: 'Pick your sector', done: !!business.sector }]),
    { label: 'Add your city', done: !!business.city },
    { label: 'Add an email, phone or website', done: !!(business.email || business.phone || business.website) },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <article className="max-w-5xl mx-auto space-y-8">
          {/* Header */}
          <Card className="shadow-soft overflow-hidden">
            <div
              className="h-32 sm:h-48 bg-center bg-cover"
              aria-hidden="true"
              style={business.cover_url
                ? { backgroundImage: `url("${business.cover_url}")` }
                : { backgroundImage: "radial-gradient(hsl(0 0% 100% / 0.12) 1px, transparent 1px), var(--gradient-primary)", backgroundSize: "18px 18px, auto" }}
            />
            <CardContent className="pt-0">
              <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-5">
                <Avatar className="h-24 w-24 sm:h-28 sm:w-28 -mt-12 sm:-mt-14 shrink-0 rounded-xl ring-4 ring-background shadow-md bg-background">
                  <AvatarImage src={business.logo_url || undefined} alt={`${business.name || 'Business'} logo`} className="object-contain" />
                  <AvatarFallback className="rounded-xl text-3xl font-semibold bg-primary text-primary-foreground">
                    {isOrg ? <Landmark className="w-10 h-10" /> : (business.name?.[0] || '?').toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0 sm:pt-4">
                  <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                    {business.name || (isOrg ? 'Unnamed organization' : 'Unnamed business')}
                  </h1>
                  {fullLocation && (
                    <p className="flex items-center text-sm text-muted-foreground mt-1">
                      <MapPin className="w-4 h-4 mr-1.5 shrink-0" /> {fullLocation}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mt-4">
                {isOrg ? (
                  <Badge className="gap-1 bg-primary/10 text-primary border-primary/20 hover:bg-primary/10">
                    <Landmark className="w-3.5 h-3.5" /> {orgTypeLabel(business.org_type)}
                  </Badge>
                ) : (
                  <Badge className="gap-1 bg-primary/10 text-primary border-primary/20 hover:bg-primary/10">
                    <Building2 className="w-3.5 h-3.5" /> Muslim-owned business
                  </Badge>
                )}
                {business.verified && (
                  <Badge className="gap-1 bg-accent/20 text-foreground border-accent/40 hover:bg-accent/20">
                    <BadgeCheck className="w-3.5 h-3.5" /> {isOrg ? 'Approved' : 'Verified'}
                  </Badge>
                )}
                {!isOrg && business.sector && <Badge variant="outline">{business.sector}</Badge>}
                {(business.occupations ?? []).slice(0, 4).map((o) => <Badge key={o} variant="outline">{o}</Badge>)}
              </div>
              {isOrg && !business.verified && (
                <p className="text-sm text-muted-foreground mt-3">Waiting for approval. Only you and the site admin can see this page.</p>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-5">
                {isOwner ? (
                  <Button variant="accent" size="sm" asChild>
                    <Link to="/edit-business-profile">Edit {noun} profile</Link>
                  </Button>
                ) : (
                  <>
                    {user && business.owner_id && (
                      <Button variant="hero" size="sm" asChild>
                        <Link to={`/messages?recipient=${business.owner_id}&name=${encodeURIComponent(business.name || 'Business')}`}>
                          <MessageCircle className="w-4 h-4 mr-2" /> Message
                        </Link>
                      </Button>
                    )}
                    {business.website && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={business.website} target="_blank" rel="noopener noreferrer">
                          <Globe className="w-4 h-4 mr-2" /> Website <ExternalLink className="w-3.5 h-3.5 ml-1" />
                        </a>
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={toggleFavorite}>
                      <Heart className={`w-4 h-4 mr-2 ${isFavorited ? 'fill-current text-favorite' : ''}`} /> {isFavorited ? 'Saved' : 'Save'}
                    </Button>
                    {user && business.owner_id && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="More options">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setReportOpen(true)} className="text-destructive">
                            <Flag className="w-4 h-4 mr-2" /> Report
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <div className="w-full">
                              <BlockUserButton
                                targetUserId={business.owner_id}
                                targetUserName={business.name || `this ${noun}`}
                                variant="ghost"
                                size="sm"
                                className="w-full justify-start p-0 h-auto text-destructive hover:text-destructive"
                              />
                            </div>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    {!user && <p className="text-sm text-muted-foreground ml-1">Sign in to message this {noun}.</p>}
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Main column */}
            <div className="lg:col-span-2 space-y-6">
              {isOwner && doneCount < checklist.length && (
                <Card className="shadow-soft border-accent/40">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Complete your {noun} page</CardTitle>
                    <p className="text-sm text-muted-foreground">Complete pages get more visits and messages. {doneCount} of {checklist.length} done.</p>
                    <Progress value={(doneCount / checklist.length) * 100} className="h-2" />
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {checklist.map((c) => (
                      <div key={c.label} className={`flex items-center gap-2 ${c.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                        {c.done ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <Circle className="w-4 h-4 text-muted-foreground" />}
                        {c.label}
                      </div>
                    ))}
                    <Button asChild variant="accent" size="sm" className="mt-2">
                      <Link to="/edit-business-profile">Finish my page</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}

              {business.bio && (
                <Card className="shadow-soft">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg"><Info className="w-5 h-5 text-primary" /> About</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-foreground leading-relaxed whitespace-pre-wrap">{business.bio}</p>
                  </CardContent>
                </Card>
              )}

              {!isOrg && business.services && (
                <Card className="shadow-soft">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg"><Briefcase className="w-5 h-5 text-primary" /> Services</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-foreground leading-relaxed whitespace-pre-wrap">{business.services}</p>
                  </CardContent>
                </Card>
              )}

              {isOrg && <OrgEventsSection orgId={business.id} signedIn={!!user} />}
              <OpenPostsSection businessId={business.id} signedIn={!!user} />

              {!business.bio && !business.services && !isOwner && (
                <p className="text-center text-muted-foreground">This {noun} hasn't added a description yet.</p>
              )}
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {hasContact ? (
                <Card className="shadow-soft">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg"><Send className="w-5 h-5 text-primary" /> Contact</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {address && <p className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" /> {address}</p>}
                    {business.phone && (
                      <a href={`tel:${business.phone}`} className="flex items-center gap-2 text-primary hover:underline"><Phone className="w-4 h-4" /> {formatPhone(business.phone)}</a>
                    )}
                    {business.email && (
                      <a href={`mailto:${business.email}`} className="flex items-center gap-2 text-primary hover:underline break-all"><Mail className="w-4 h-4 shrink-0" /> {business.email}</a>
                    )}
                    {business.website && (
                      <a href={business.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:underline break-all"><Globe className="w-4 h-4 shrink-0" /> {websiteHost}</a>
                    )}
                    {socials.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {socials.map(([label, url]) => (
                          <Button key={label} asChild variant="outline" size="sm" className="h-7 text-xs">
                            <a href={url} target="_blank" rel="noopener noreferrer">{label}</a>
                          </Button>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : !user ? (
                <Card className="shadow-soft">
                  <CardContent className="pt-6 text-sm text-muted-foreground">
                    Contact details are shown to signed-in members. <Link to="/login" className="text-primary hover:underline">Sign in</Link>
                  </CardContent>
                </Card>
              ) : null}

              {(team.length > 0 || (user && !isOwner)) && (
                <Card className="shadow-soft">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg"><Users className="w-5 h-5 text-primary" /> {isOrg ? 'Members' : 'Team'}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {team.map((m) => (
                      <Link key={m.user_id} to={`/profile/${m.user_id}`} className="flex items-center gap-3 p-2 -mx-2 rounded-lg hover:bg-muted/50 transition-smooth">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={m.avatar_url || undefined} alt="" />
                          <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                            {`${(m.first_name?.[0] || '?')}${(m.last_name?.[0] || '')}`.toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium text-foreground text-sm">{[m.first_name, m.last_name].filter(Boolean).join(' ') || 'Member'}</span>
                        <ArrowRight className="w-3.5 h-3.5 ml-auto text-muted-foreground" />
                      </Link>
                    ))}
                    {team.length === 0 && <p className="text-sm text-muted-foreground">No one listed yet.</p>}
                    {user && !isOwner && (
                      <Button variant="outline" size="sm" className="w-full" onClick={handleRequestLink} disabled={linking || alreadyLinked || linkBlocked}>
                        {alreadyLinked ? 'Request sent' : linkBlocked ? 'Linking disabled' : isOrg ? "I'm a member" : 'I work here'}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </article>
        {user && business.owner_id && user.id !== business.owner_id && (
          <ReportDialog
            open={reportOpen}
            onOpenChange={setReportOpen}
            accusedId={business.owner_id}
            accusedName={business.name || (isOrg ? 'this organization' : 'this business')}
            businessId={business.id}
            reportType="listing"
          />
        )}
      </main>
      <Footer />
    </div>
  );
};

export default BusinessProfile;

/** Upcoming events on an organization's page. */
function OrgEventsSection({ orgId, signedIn }: { orgId: string; signedIn: boolean }) {
  const { data: events = [], isLoading } = useEvents(orgId, signedIn);
  if (isLoading || events.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-foreground">Upcoming events</h2>
      {events.map((e) => (
        <EventCard key={e.id} event={e} signedIn={signedIn} showOrg={false} />
      ))}
    </section>
  );
}

/** Open jobs / volunteer roles on a business or organization page. */
function OpenPostsSection({ businessId, signedIn }: { businessId: string; signedIn: boolean }) {
  const { data: items = [], isLoading } = useOpportunities({ businessId }, signedIn);
  if (isLoading || items.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-foreground">Open opportunities</h2>
      {items.map((o) => (
        <OpportunityCard key={o.id} item={o} signedIn={signedIn} showBusiness={false} />
      ))}
    </section>
  );
}
