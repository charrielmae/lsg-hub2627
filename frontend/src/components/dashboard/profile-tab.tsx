"use client";

import * as React from "react";
import {
  AtSign,
  Award,
  BadgeCheck,
  BookOpenCheck,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Crown,
  Droplet,
  Github,
  GraduationCap,
  Hash,
  Heart,
  HeartHandshake,
  HeartPulse,
  Key,
  Landmark,
  Laptop,
  LifeBuoy,
  Linkedin,
  Loader2,
  Lock,
  MapPin,
  Megaphone,
  Palette,
  Pencil,
  Plug,
  Plus,
  PlusCircle,
  Printer,
  QrCode,
  RotateCw,
  Save,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Vote,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatRoleLabel,
  HubMembership,
  Program,
  updateStudentProfileApi,
  getStudentConcernsApi,
  createStudentConcernApi,
  UserProfile,
} from "@/lib/auth-api";

const PROGRAM_DETAILS: Record<
  Program,
  { fullDegree: string; designatedOrg: string }
> = {
  BSIT: {
    fullDegree: "Bachelor of Science in Information Technology",
    designatedOrg: "Society of Information Technology Students",
  },
  BSIS: {
    fullDegree: "Bachelor of Science in Information Systems",
    designatedOrg: "Information System Students",
  },
  BSCS: {
    fullDegree: "Bachelor of Science in Computer Science",
    designatedOrg: "Computer Science Students",
  },
};

const COUNCIL_REPRESENTATIVES = [
  {
    role: "Governor",
    name: "Ayuban, Charriel Mae M.",
    email: "gov.ccis@carsu.edu.ph",
    accent: "bg-amber-500/15 text-amber-800",
    roleColor: "text-amber-700",
    icon: Crown,
  },
  {
    role: "BSIT Program Councilor",
    name: "Tiposo, Michael",
    email: "bsit.councilor@carsu.edu.ph",
    accent: "bg-ccis-orange/15 text-ccis-orange",
    roleColor: "text-ccis-orange",
    icon: ShieldCheck,
  },
  {
    role: "BSIS Program Councilor",
    name: "Conje, Geno",
    email: "bsis.councilor@carsu.edu.ph",
    accent: "bg-sky-500/15 text-sky-700",
    roleColor: "text-sky-700",
    icon: ShieldCheck,
  },
  {
    role: "BSCS Program Councilor",
    name: "Tener, Birchard Theo",
    email: "bscs.councilor@carsu.edu.ph",
    accent: "bg-emerald-500/15 text-emerald-700",
    roleColor: "text-emerald-700",
    icon: ShieldCheck,
  },
];

const BANNER_THEMES = [
  {
    id: "indigo",
    label: "Council Gold & Ink",
    className:
      "bg-gradient-to-r from-ccis-ink via-ccis-espresso to-ccis-orange/90",
    dotClass: "bg-ccis-orange",
  },
  {
    id: "amber",
    label: "Sunburst Primary",
    className:
      "bg-gradient-to-r from-amber-800 via-ccis-orange to-ccis-primary",
    dotClass: "bg-ccis-primary",
  },
  {
    id: "emerald",
    label: "Civic Emerald",
    className:
      "bg-gradient-to-r from-emerald-950 via-teal-800 to-emerald-700",
    dotClass: "bg-emerald-500",
  },
  {
    id: "slate",
    label: "Executive Slate",
    className: "bg-gradient-to-r from-slate-900 via-indigo-900 to-slate-800",
    dotClass: "bg-indigo-500",
  },
];

const HUB_STATUS_OPTIONS = [
  { label: "At LSG Hub • Available", dot: "bg-emerald-400" },
  { label: "In Class / Lab", dot: "bg-amber-400" },
  { label: "Attending General Assembly", dot: "bg-sky-400" },
  { label: "Open for Peer Concern / Study", dot: "bg-indigo-400" },
];

interface ProfileTabProps {
  user: UserProfile;
  memberships?: HubMembership[];
  onUserUpdated: (updated: UserProfile) => void;
}

type ProfileSubTab = "personal" | "governance" | "services" | "security";

export function ProfileTab({
  user,
  memberships = [],
  onUserUpdated,
}: ProfileTabProps) {
  const sp = user.studentProfile;
  const enrollment = user.studentEnrollment;

  // Real persisted profile fields
  const [fullName, setFullName] = React.useState(user.fullName || "");
  const [username, setUsername] = React.useState(user.username || "");
  const [studentNo, setStudentNo] = React.useState(sp?.student_no || "");
  const [contactNo, setContactNo] = React.useState(sp?.contact_no || "");
  const [regionCode, setRegionCode] = React.useState(sp?.region_code || "");
  const [regionName, setRegionName] = React.useState(sp?.region_name || "");
  const [provinceCode, setProvinceCode] = React.useState(
    sp?.province_code || ""
  );
  const [provinceName, setProvinceName] = React.useState(
    sp?.province_name || ""
  );
  const [cityCode, setCityCode] = React.useState(sp?.city_code || "");
  const [cityName, setCityName] = React.useState(sp?.city_name || "");
  const [barangayCode, setBarangayCode] = React.useState(
    sp?.barangay_code || ""
  );
  const [barangayName, setBarangayName] = React.useState(
    sp?.barangay_name || ""
  );

  // Interactive UI states
  const [subTab, setSubTab] = React.useState<ProfileSubTab>("personal");
  const [isEditing, setIsEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [bannerIdx, setBannerIdx] = React.useState(0);
  const [hubStatus, setHubStatus] = React.useState(HUB_STATUS_OPTIONS[0]);
  const [statusMenuOpen, setStatusMenuOpen] = React.useState(false);
  const [tagline, setTagline] = React.useState(
    "Advocating accessible student tech resources, lab welfare & peer mentorship"
  );
  const [bio, setBio] = React.useState(
    "Active CCIS constituent & student hub member. Navigating lab resources, org clearances, and peer study sessions with the CCIS Local Student Government."
  );
  const [is2FAEnabled, setIs2FAEnabled] = React.useState(true);
  const [githubUrl, setGithubUrl] = React.useState(
    (sp as { github_url?: string } | undefined)?.github_url || ""
  );
  const [linkedinUrl, setLinkedinUrl] = React.useState(
    (sp as { linkedin_url?: string } | undefined)?.linkedin_url || ""
  );
  const [editingLinks, setEditingLinks] = React.useState(false);
  const [savingLinks, setSavingLinks] = React.useState(false);
  const [idModalOpen, setIdModalOpen] = React.useState(false);
  const [idFlipped, setIdFlipped] = React.useState(false);
  const [concernModalOpen, setConcernModalOpen] = React.useState(false);
  const [concernTitle, setConcernTitle] = React.useState("");
  const [concernCategory, setConcernCategory] = React.useState(
    "Facilities & Lab Welfare"
  );
  const [feedbackType, setFeedbackType] = React.useState<"Concern" | "Feedback">(
    "Concern"
  );
  const [feedbackCategory, setFeedbackCategory] = React.useState(
    "Facilities & Lab Welfare"
  );
  const [feedbackSubject, setFeedbackSubject] = React.useState("");
  const [feedbackMessage, setFeedbackMessage] = React.useState("");
  const [feedbackAnonymous, setFeedbackAnonymous] = React.useState(false);
  const [submittingFeedback, setSubmittingFeedback] = React.useState(false);
  const [feedbackList, setFeedbackList] = React.useState<
    Array<{
      id: string;
      type: "Concern" | "Feedback";
      category: string;
      subject: string;
      message: string;
      isAnonymous: boolean;
      senderLabel: string;
      createdAt: string;
    }>
  >([]);

  React.useEffect(() => {
    let active = true;
    getStudentConcernsApi()
      .then((rows) => {
        if (!active) return;
        setFeedbackList(
          rows.map((r) => ({
            id: r.id,
            type: r.type === "Feedback" ? "Feedback" : "Concern",
            category: r.category,
            subject: r.title,
            message: r.message,
            isAnonymous: r.is_anonymous,
            senderLabel: r.is_anonymous
              ? "Anonymous Student"
              : `${user.fullName}${studentNo ? ` (${studentNo})` : ""}`,
            createdAt: new Date(r.created_at).toLocaleDateString(),
          }))
        );
      })
      .catch(() => {
        // ignore initial load error
      });
    return () => {
      active = false;
    };
  }, [user.fullName, studentNo]);
  const [concerns, setConcerns] = React.useState([
    {
      code: "#LSG-2026-041",
      title: "Lab 3 Aircon & Projector Repair Escalation",
      meta: "Facilities & Welfare • Submitted Dec 4, 2026 • Endorsed to Campus Physical Plant",
      status: "Escalated to Dean's Office",
      badgeClass: "bg-amber-500/15 text-amber-800",
    },
    {
      code: "#LSG-2026-048",
      title: "LSG Free Printing Voucher (Capstone Proposal)",
      meta: "Student Services • Submitted Dec 7, 2026 • Ready for pickup at LSG Hub Desk",
      status: "In Review",
      badgeClass: "bg-ccis-orange/15 text-ccis-orange",
    },
    {
      code: "#LSG-2026-029",
      title: "Org Membership Fee & Clearance Verification",
      meta: "Finance & Audit • Verified Nov 19, 2026 • Cleared for AY 2026–2027 Sem 1",
      status: "Resolved",
      badgeClass: "bg-emerald-500/15 text-emerald-800",
    },
  ]);

  React.useEffect(() => {
    setFullName(user.fullName || "");
    setUsername(user.username || "");
    setStudentNo(user.studentProfile?.student_no || "");
    setContactNo(user.studentProfile?.contact_no || "");
    setRegionCode(user.studentProfile?.region_code || "");
    setRegionName(user.studentProfile?.region_name || "");
    setProvinceCode(user.studentProfile?.province_code || "");
    setProvinceName(user.studentProfile?.province_name || "");
    setCityCode(user.studentProfile?.city_code || "");
    setCityName(user.studentProfile?.city_name || "");
    setBarangayCode(user.studentProfile?.barangay_code || "");
    setBarangayName(user.studentProfile?.barangay_name || "");
  }, [user]);

  const approvedProgramMembership = memberships.find(
    (m) =>
      m.user_id === user.id &&
      m.status === "APPROVED" &&
      m.organization?.type === "ORG"
  );

  const programCode = enrollment?.program ?? null;
  const programMeta = programCode ? PROGRAM_DETAILS[programCode] : null;
  const yearLevelDisplay = enrollment?.yearLevel
    ? `${enrollment.yearLevel} Year`
    : "CCIS Constituent";
  const memberOrganizationName =
    enrollment?.organizationName ||
    programMeta?.designatedOrg ||
    approvedProgramMembership?.organization?.name ||
    "CCIS Local Student Government";

  const initials = (user.fullName || "CC")
    .replace(",", "")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const locationDisplay = [barangayName, cityName, provinceName]
    .filter(Boolean)
    .join(", ") || "Butuan City, Caraga";

  function triggerToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }

  function copyValue(text: string, label: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    triggerToast(`${label} copied to clipboard`);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const updated = await updateStudentProfileApi({
        fullName,
        username,
        studentNo,
        contactNo,
        regionCode,
        regionName,
        provinceCode,
        provinceName,
        cityCode,
        cityName,
        barangayCode,
        barangayName,
      });
      onUserUpdated(updated);
      setIsEditing(false);
      triggerToast("Student profile saved successfully!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  function handleAddConcern(e: React.FormEvent) {
    e.preventDefault();
    if (!concernTitle.trim()) return;
    const nextCode = `#LSG-2026-0${50 + concerns.length}`;
    setConcerns((prev) => [
      {
        code: nextCode,
        title: concernTitle.trim(),
        meta: `${concernCategory} • Submitted Just Now • Routed to LSG Welfare Comm.`,
        status: "In Review",
        badgeClass: "bg-ccis-orange/15 text-ccis-orange",
      },
      ...prev,
    ]);
    setConcernTitle("");
    setConcernModalOpen(false);
    setSubTab("services");
    triggerToast(`Concern ${nextCode} submitted to LSG Welfare Helpdesk!`);
  }

  return (
    <div className="space-y-6">
      {/* 1. Hero Profile Card */}
      <section className="overflow-hidden rounded-2xl border border-ccis-ink/15 bg-ccis-paper shadow-sm">
        {/* Customizable Council Cover Banner */}
        <div
          className={`relative h-32 transition-all duration-500 sm:h-40 ${BANNER_THEMES[bannerIdx].className}`}
        >
          <div
            className="absolute inset-0 opacity-15"
            style={{
              backgroundImage: "radial-gradient(#ffffff 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          />

          {/* Top Left: Live Hub Status Selector */}
          <div className="relative z-20 flex flex-wrap items-center gap-2 p-3 sm:p-4">
            <div className="relative">
              <button
                type="button"
                onClick={() => setStatusMenuOpen((o) => !o)}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-3 py-1.5 font-subtext text-xs font-medium text-white backdrop-blur-md transition hover:bg-black/55"
              >
                <span
                  className={`h-2 w-2 animate-pulse rounded-full ${hubStatus.dot}`}
                />
                <span>{hubStatus.label}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
              </button>

              {statusMenuOpen && (
                <div className="absolute left-0 z-30 mt-2 w-60 rounded-xl border border-ccis-ink/15 bg-ccis-paper p-1.5 shadow-xl">
                  <p className="px-2.5 py-1 font-subtext text-[10px] font-bold uppercase tracking-wider text-ccis-espresso/60">
                    Set LSG Hub Status
                  </p>
                  {HUB_STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        setHubStatus(opt);
                        setStatusMenuOpen(false);
                        triggerToast(`Hub status updated: ${opt.label}`);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left font-headline text-xs text-ccis-ink hover:bg-ccis-cream/70"
                    >
                      <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <span className="hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 font-subtext text-[11px] font-medium text-white backdrop-blur-md md:inline-flex">
              <Shield className="h-3.5 w-3.5 text-amber-300" />
              {programCode || "CCIS"} • {yearLevelDisplay} • CCIS Constituency
            </span>
          </div>

          {/* Top Right: Banner Theme Switcher */}
          <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-2.5 py-1.5 backdrop-blur-md sm:right-4 sm:top-4">
            <span className="mr-1 hidden font-subtext text-[10px] text-white/90 sm:inline">
              Theme
            </span>
            {BANNER_THEMES.map((theme, idx) => (
              <button
                key={theme.id}
                type="button"
                title={theme.label}
                onClick={() => setBannerIdx(idx)}
                className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${theme.dotClass} ${
                  bannerIdx === idx
                    ? "ring-2 ring-white"
                    : "ring-1 ring-white/50"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Profile Identity Content */}
        <div className="px-5 pb-6 sm:px-8 sm:pb-7">
          <div className="relative z-10 -mt-12 flex flex-col justify-between gap-4 sm:-mt-14 lg:flex-row lg:items-end">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
              {/* Avatar */}
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-ccis-ink font-display text-3xl font-bold text-ccis-cream shadow-md ring-4 ring-ccis-paper sm:h-28 sm:w-28">
                {initials}
              </div>

              <div className="space-y-1.5 pt-1 sm:pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-ccis-ink sm:text-3xl">
                    {user.fullName}
                  </h2>
                  <Badge variant="default" className="gap-1">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Verified LSG Member
                  </Badge>
                  <Badge variant="cream">{formatRoleLabel(user.role)}</Badge>
                </div>

                <p className="font-headline text-sm font-medium text-ccis-espresso">
                  {programMeta?.fullDegree ||
                    "College of Computing and Information Sciences"}{" "}
                  •{" "}
                  <span className="font-semibold text-ccis-orange">
                    {yearLevelDisplay}
                  </span>
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-xs text-ccis-espresso/85">
                  <button
                    type="button"
                    onClick={() =>
                      copyValue(
                        studentNo || user.email,
                        `Student ID (${studentNo || user.email})`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-md bg-ccis-cream px-2.5 py-1 font-subtext font-semibold text-ccis-ink transition hover:bg-ccis-primary/50"
                  >
                    <Hash className="h-3.5 w-3.5 text-ccis-orange" />
                    <span>{studentNo || "No Student ID"}</span>
                    <Copy className="h-3 w-3 opacity-60" />
                  </button>

                  <span className="inline-flex items-center gap-1.5 rounded-md bg-ccis-orange/10 px-2.5 py-1 font-headline font-medium text-ccis-orange">
                    <Award className="h-3.5 w-3.5" />
                    {memberOrganizationName}
                  </span>

                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-rose-500" />
                    <span>{locationDisplay}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSubTab("personal");
                  setIsEditing((e) => !e);
                }}
              >
                <Pencil className="h-4 w-4 text-ccis-orange" />
                <span>
                  {isEditing ? "Editing Profile..." : "Edit Student Profile"}
                </span>
              </Button>
              <Button
                type="button"
                variant="brand"
                onClick={() => {
                  setIdFlipped(false);
                  setIdModalOpen(true);
                }}
              >
                <QrCode className="h-4 w-4" />
                <span>Digital LSG Pass</span>
              </Button>
            </div>
          </div>

          {/* Tagline, Bio & Focus Areas */}
          <div className="mt-5 space-y-3 border-t border-ccis-ink/10 pt-4">
            {!isEditing ? (
              <div>
                <p className="font-subtext text-[11px] font-bold uppercase tracking-wider text-ccis-orange">
                  {tagline}
                </p>
                <p className="mt-1 max-w-3xl font-headline text-sm leading-relaxed text-ccis-espresso/90">
                  {bio}
                </p>
              </div>
            ) : (
              <div className="max-w-3xl space-y-3 rounded-xl border border-ccis-orange/30 bg-ccis-cream/40 p-4">
                <div className="space-y-1">
                  <Label className="text-xs">Advocacy / Student Tagline</Label>
                  <Input
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Student Bio &amp; Council Notes</Label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-md border border-ccis-ink/20 bg-white px-3 py-2 text-sm text-ccis-ink focus:outline-none focus:ring-2 focus:ring-ccis-orange"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="font-subtext text-[11px] text-ccis-espresso/70">
                Focus Areas:
              </span>
              {[
                "Student Welfare",
                "Peer Mentorship",
                "UI/UX & Web Dev",
                "Hackathon Organizing",
              ].map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-ccis-ink/10 bg-ccis-cream/60 px-2.5 py-1 font-headline text-xs font-medium text-ccis-ink"
                >
                  {tag}
                </span>
              ))}
              <button
                type="button"
                onClick={() => setSubTab("governance")}
                className="ml-1 font-headline text-xs font-semibold text-ccis-orange hover:underline"
              >
                + Manage Committees &amp; Orgs
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 4-Card Quick-Stats Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="font-subtext text-[11px] font-semibold uppercase tracking-wider text-ccis-espresso/75">
              LSG Membership
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-subtext text-[10px] font-bold text-emerald-800">
              Cleared • Sem 1
            </span>
          </div>
          <div className="mt-3">
            <p className="flex items-center gap-1.5 font-display text-lg font-bold text-ccis-ink">
              <Vote className="h-4 w-4 text-ccis-orange" />
              Eligible Voter
            </p>
            <p className="mt-1 font-subtext text-[11px] text-ccis-espresso/75">
              Active CCIS Constituent
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="font-subtext text-[11px] font-semibold uppercase tracking-wider text-ccis-espresso/75">
              Hub Events
            </span>
            <button
              type="button"
              onClick={() => {
                setIdFlipped(true);
                setIdModalOpen(true);
              }}
              className="rounded-md bg-ccis-orange/10 px-2 py-0.5 font-subtext text-[10px] font-semibold text-ccis-orange hover:bg-ccis-orange/20"
            >
              Event QR →
            </button>
          </div>
          <div className="mt-3">
            <p className="font-display text-lg font-bold text-ccis-ink">
              Assemblies Tracked
            </p>
            <p className="mt-1 flex items-center gap-1 font-subtext text-[11px] text-ccis-espresso/75">
              <CalendarCheck className="h-3.5 w-3.5 text-emerald-600" />
              CCIS Townhall &amp; Onboarding
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="font-subtext text-[11px] font-semibold uppercase tracking-wider text-ccis-espresso/75">
              Academic Year
            </span>
            <span className="rounded-md bg-ccis-cream px-2 py-0.5 font-subtext text-[10px] font-semibold text-ccis-espresso">
              1st Sem
            </span>
          </div>
          <div className="mt-3">
            <p className="flex items-center gap-1.5 font-display text-lg font-bold text-ccis-ink">
              <GraduationCap className="h-4 w-4 text-ccis-orange" />
              AY 2026–2027
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-subtext text-[11px] text-ccis-espresso/75">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {programCode || "CCIS"} • {yearLevelDisplay}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-4 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="font-subtext text-[11px] font-semibold uppercase tracking-wider text-ccis-espresso/75">
              LSG Hub Perks
            </span>
            <button
              type="button"
              onClick={() => setSubTab("services")}
              className="font-subtext text-[10px] font-semibold text-ccis-orange hover:underline"
            >
              Services
            </button>
          </div>
          <div className="mt-3">
            <p className="font-display text-lg font-bold text-ccis-ink">
              30 Free Print Pages
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-subtext text-[11px] text-ccis-espresso/75">
              <Key className="h-3.5 w-3.5 text-ccis-orange" />
              Locker #B-14 • Lounge Wi-Fi Active
            </p>
          </div>
        </div>
      </section>

      {/* 3. Main 2-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Main Column (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-ccis-ink/15 bg-ccis-paper shadow-sm">
            {/* Tab Header Strip */}
            <div className="overflow-x-auto border-b border-ccis-ink/15 px-4 sm:px-6">
              <nav className="flex space-x-6" aria-label="Student Profile Tabs">
                {(
                  [
                    {
                      key: "personal",
                      label: "Student & Welfare Profile",
                      icon: UserCheck,
                    },
                    {
                      key: "governance",
                      label: "Student Feedbacks & Concerns",
                      icon: Landmark,
                    },
                    {
                      key: "services",
                      label: "Student Services & Concern Tracker",
                      icon: LifeBuoy,
                    },
                    {
                      key: "security",
                      label: "Privacy, Consent & Security",
                      icon: ShieldCheck,
                    },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = subTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setSubTab(t.key)}
                      className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-4 font-headline text-xs transition-colors sm:text-sm ${
                        active
                          ? "border-ccis-orange font-semibold text-ccis-orange"
                          : "border-transparent font-medium text-ccis-espresso/75 hover:text-ccis-ink"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* TAB 1: Student & Welfare Profile */}
            {subTab === "personal" && (
              <form onSubmit={handleSaveProfile} className="space-y-6 p-5 sm:p-7">
                {(toast || error) && (
                  <div
                    className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 font-subtext text-xs ${
                      error
                        ? "border-red-500/40 bg-red-500/10 text-red-900"
                        : "border-emerald-600/30 bg-emerald-500/10 text-emerald-950"
                    }`}
                  >
                    {!error && <CheckCircle2 className="h-4 w-4 text-emerald-700" />}
                    <span>{error || toast}</span>
                  </div>
                )}

                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-ccis-ink">
                      Constituency &amp; Student Identity
                    </h3>
                    <span className="inline-flex items-center gap-1 font-subtext text-[11px] text-ccis-espresso/70">
                      <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Synced with CCIS Registry
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-ccis-ink/10 bg-ccis-cream/35 p-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="prof-fullname">Full Name</Label>
                      <Input
                        id="prof-fullname"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        readOnly={!isEditing}
                        className={isEditing ? "bg-white" : "bg-white/70"}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="prof-studentno">Student ID Number</Label>
                      <Input
                        id="prof-studentno"
                        value={studentNo}
                        onChange={(e) => setStudentNo(e.target.value)}
                        readOnly={!isEditing}
                        className={
                          isEditing
                            ? "bg-white font-mono"
                            : "bg-white/70 font-mono"
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="prof-username">Username</Label>
                      <Input
                        id="prof-username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        readOnly={!isEditing}
                        className={isEditing ? "bg-white" : "bg-white/70"}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Academic Program</Label>
                      <Input
                        value={
                          programCode
                            ? `${programCode} — ${programMeta?.fullDegree}`
                            : "CCIS"
                        }
                        readOnly
                        className="bg-white/70 font-medium"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Year Level</Label>
                      <Input
                        value={yearLevelDisplay}
                        readOnly
                        className="bg-white/70 font-medium"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Member Organization</Label>
                      <Input
                        value={memberOrganizationName}
                        readOnly
                        className="bg-white/70 font-medium"
                      />
                    </div>
                  </div>
                </div>

                {/* Contact & PSGC Address */}
                <div>
                  <h3 className="mb-3 font-display text-lg font-bold text-ccis-ink">
                    Contact &amp; Caraga Region Address
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1 sm:col-span-2">
                      <Label>University Email</Label>
                      <Input
                        value={user.email}
                        readOnly
                        className="bg-white/70"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="prof-contact">Mobile Number</Label>
                      <Input
                        id="prof-contact"
                        value={contactNo}
                        onChange={(e) => setContactNo(e.target.value)}
                        readOnly={!isEditing}
                        placeholder="e.g. 0918-555-0418"
                        className={isEditing ? "bg-white" : "bg-white/70"}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="reg-name">Region Name</Label>
                      <Input
                        id="reg-name"
                        value={regionName}
                        onChange={(e) => setRegionName(e.target.value)}
                        readOnly={!isEditing}
                        className={isEditing ? "bg-white" : "bg-white/70"}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="prov-name">Province Name</Label>
                      <Input
                        id="prov-name"
                        value={provinceName}
                        onChange={(e) => setProvinceName(e.target.value)}
                        readOnly={!isEditing}
                        className={isEditing ? "bg-white" : "bg-white/70"}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="city-name">City / Municipality</Label>
                      <Input
                        id="city-name"
                        value={cityName}
                        onChange={(e) => setCityName(e.target.value)}
                        readOnly={!isEditing}
                        className={isEditing ? "bg-white" : "bg-white/70"}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="brgy-name">Barangay Name</Label>
                      <Input
                        id="brgy-name"
                        value={barangayName}
                        onChange={(e) => setBarangayName(e.target.value)}
                        readOnly={!isEditing}
                        className={isEditing ? "bg-white" : "bg-white/70"}
                      />
                    </div>
                  </div>
                </div>

                {/* Emergency & Student Welfare Info */}
                <div className="space-y-3 rounded-xl border border-rose-500/25 bg-rose-500/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600">
                        <HeartPulse className="h-4 w-4" />
                      </span>
                      <h4 className="font-headline text-sm font-bold text-ccis-ink">
                        Emergency &amp; Student Welfare Safety Info
                      </h4>
                    </div>
                    <span className="font-subtext text-[11px] font-medium text-rose-700">
                      Used for LSG Off-Campus Events &amp; Clinic Safety
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                    <div>
                      <span className="text-ccis-espresso/70">
                        Emergency Contact
                      </span>
                      <p className="font-semibold text-ccis-ink">
                        Guardian on File
                      </p>
                    </div>
                    <div>
                      <span className="text-ccis-espresso/70">
                        Welfare Status
                      </span>
                      <p className="font-semibold text-emerald-700">
                        Cleared for Activities
                      </p>
                    </div>
                    <div>
                      <span className="text-ccis-espresso/70">Blood Type</span>
                      <p className="inline-flex items-center gap-1 font-bold text-rose-600">
                        <Droplet className="h-3.5 w-3.5" />
                        Registered
                      </p>
                    </div>
                  </div>
                </div>

                {isEditing && (
                  <div className="flex justify-end gap-2 border-t border-ccis-ink/10 pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsEditing(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="brand" disabled={saving}>
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Save Student Profile
                    </Button>
                  </div>
                )}
              </form>
            )}

            {/* TAB 2: Student Feedbacks & Concerns */}
            {subTab === "governance" && (
              <div className="space-y-6 p-5 sm:p-7">
                <div>
                  <h3 className="font-display text-lg font-bold text-ccis-ink">
                    Student Feedbacks &amp; Concerns
                  </h3>
                  <p className="font-headline text-xs text-ccis-espresso/75">
                    Send a concern or feedback to the CCISLSG — choose to
                    submit with your name or anonymously.
                  </p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!feedbackSubject.trim() || !feedbackMessage.trim()) {
                      triggerToast("Please fill in both subject and message.");
                      return;
                    }
                    setSubmittingFeedback(true);
                    try {
                      const saved = await createStudentConcernApi({
                        type: feedbackType,
                        category: feedbackCategory,
                        subject: feedbackSubject.trim(),
                        message: feedbackMessage.trim(),
                        isAnonymous: feedbackAnonymous,
                      });
                      const entry = {
                        id: saved.id,
                        type: feedbackType,
                        category: saved.category,
                        subject: saved.title,
                        message: saved.message,
                        isAnonymous: saved.is_anonymous,
                        senderLabel: saved.is_anonymous
                          ? "Anonymous Student"
                          : `${user.fullName}${studentNo ? ` (${studentNo})` : ""}`,
                        createdAt: "Just now",
                      };
                      setFeedbackList((prev) => [entry, ...prev]);
                      setFeedbackSubject("");
                      setFeedbackMessage("");
                      triggerToast(
                        feedbackAnonymous
                          ? `${feedbackType} submitted anonymously`
                          : `${feedbackType} submitted`
                      );
                    } catch {
                      triggerToast("Could not submit. Please try again.");
                    } finally {
                      setSubmittingFeedback(false);
                    }
                  }}
                  className="space-y-4 rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 p-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-subtext text-[10px] font-bold uppercase tracking-wider text-ccis-espresso/70">
                        Submission Type
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(["Concern", "Feedback"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setFeedbackType(t)}
                            className={`rounded-lg border px-3 py-2 font-headline text-xs font-semibold transition ${
                              feedbackType === t
                                ? "border-ccis-orange bg-ccis-orange text-white"
                                : "border-ccis-ink/15 bg-ccis-paper text-ccis-ink hover:border-ccis-orange/50"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-subtext text-[10px] font-bold uppercase tracking-wider text-ccis-espresso/70">
                        Category
                      </label>
                      <select
                        value={feedbackCategory}
                        onChange={(e) => setFeedbackCategory(e.target.value)}
                        className="w-full rounded-lg border border-ccis-ink/15 bg-ccis-paper px-3 py-2 font-subtext text-xs text-ccis-ink outline-none focus:border-ccis-orange"
                      >
                        <option value="Facilities & Lab Welfare">
                          Facilities &amp; Lab Welfare
                        </option>
                        <option value="Academic & Curriculum">
                          Academic &amp; Curriculum
                        </option>
                        <option value="Events & Org Services">
                          Events &amp; Org Services
                        </option>
                        <option value="Student Welfare & Suggestions">
                          Student Welfare &amp; Suggestions
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-subtext text-[10px] font-bold uppercase tracking-wider text-ccis-espresso/70">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={feedbackSubject}
                      onChange={(e) => setFeedbackSubject(e.target.value)}
                      placeholder="Brief summary of your concern or feedback"
                      className="w-full rounded-lg border border-ccis-ink/15 bg-ccis-paper px-3 py-2 font-subtext text-xs text-ccis-ink outline-none focus:border-ccis-orange"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-subtext text-[10px] font-bold uppercase tracking-wider text-ccis-espresso/70">
                      Details
                    </label>
                    <textarea
                      rows={3}
                      value={feedbackMessage}
                      onChange={(e) => setFeedbackMessage(e.target.value)}
                      placeholder="Share your concern or feedback here..."
                      className="w-full rounded-lg border border-ccis-ink/15 bg-ccis-paper px-3 py-2 font-subtext text-xs text-ccis-ink outline-none focus:border-ccis-orange"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="flex cursor-pointer items-center gap-2 font-subtext text-xs text-ccis-ink">
                      <input
                        type="checkbox"
                        checked={feedbackAnonymous}
                        onChange={(e) => setFeedbackAnonymous(e.target.checked)}
                        className="h-4 w-4 rounded border-ccis-ink/30 text-ccis-orange focus:ring-ccis-orange"
                      />
                      <span>
                        Submit anonymously{" "}
                        <span className="text-ccis-espresso/70">
                          (hides your name &amp; student ID)
                        </span>
                      </span>
                    </label>

                    <Button
                      type="submit"
                      size="sm"
                      disabled={submittingFeedback}
                    >
                      {submittingFeedback
                        ? "Sending..."
                        : `Send ${feedbackType}`}
                    </Button>
                  </div>
                </form>

                <div className="space-y-3 border-t border-ccis-ink/10 pt-4">
                  <h4 className="font-display text-base font-bold text-ccis-ink">
                    Your Submitted Feedbacks &amp; Concerns
                  </h4>
                  {feedbackList.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-ccis-ink/15 bg-ccis-cream/30 p-4 text-center font-subtext text-xs text-ccis-espresso/70">
                      No feedbacks or concerns submitted yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {feedbackList.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-ccis-ink/15 bg-ccis-paper p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={
                                  item.type === "Concern" ? "orange" : "cream"
                                }
                              >
                                {item.type}
                              </Badge>
                              <span className="font-headline text-xs font-bold text-ccis-ink">
                                {item.subject}
                              </span>
                            </div>
                            <Badge variant="cream">
                              {item.isAnonymous ? "Anonymous" : "Identified"}
                            </Badge>
                          </div>
                          <p className="mt-1.5 font-subtext text-xs text-ccis-espresso/85">
                            {item.message}
                          </p>
                          <p className="mt-2 font-subtext text-[11px] text-ccis-espresso/65">
                            {item.category} • {item.senderLabel} •{" "}
                            {item.createdAt}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Student Services & Concern Tracker */}
            {subTab === "services" && (
              <div className="space-y-6 p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-ccis-ink">
                      LSG Student Helpdesk &amp; Concern Tracker
                    </h3>
                    <p className="font-headline text-xs text-ccis-espresso/75">
                      Track submitted welfare grievances, facility repairs, and
                      council requests
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="brand"
                    size="sm"
                    onClick={() => setConcernModalOpen(true)}
                  >
                    <PlusCircle className="h-4 w-4" />
                    Submit Student Concern
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {concerns.map((item) => (
                    <div
                      key={item.code}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-ccis-ink/15 bg-ccis-cream/35 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-subtext text-[11px] font-bold text-ccis-espresso/70">
                            {item.code}
                          </span>
                          <span className="font-headline text-sm font-bold text-ccis-ink">
                            {item.title}
                          </span>
                        </div>
                        <p className="font-subtext text-xs text-ccis-espresso/75">
                          {item.meta}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 self-start rounded-full px-2.5 py-1 font-subtext text-[11px] font-bold sm:self-center ${item.badgeClass}`}
                      >
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Quick Hub Services */}
                <div className="grid grid-cols-1 gap-3 border-t border-ccis-ink/10 pt-4 sm:grid-cols-3">
                  <div className="space-y-2 rounded-xl border border-ccis-ink/15 p-4">
                    <Printer className="h-5 w-5 text-ccis-orange" />
                    <h4 className="font-headline text-sm font-bold text-ccis-ink">
                      Free Hub Printing
                    </h4>
                    <p className="font-subtext text-xs text-ccis-espresso/75">
                      30 B&amp;W pages monthly
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        triggerToast("Print queue #PRN-8942 generated!")
                      }
                    >
                      Queue Print Job
                    </Button>
                  </div>
                  <div className="space-y-2 rounded-xl border border-ccis-ink/15 p-4">
                    <Lock className="h-5 w-5 text-emerald-700" />
                    <h4 className="font-headline text-sm font-bold text-ccis-ink">
                      LSG Student Locker
                    </h4>
                    <p className="font-subtext text-xs text-ccis-espresso/75">
                      Locker #B-14 (CCIS 2F)
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        copyValue("B14-7729", "Locker Combination Code")
                      }
                    >
                      Copy Locker PIN
                    </Button>
                  </div>
                  <div className="space-y-2 rounded-xl border border-ccis-ink/15 p-4">
                    <Plug className="h-5 w-5 text-amber-700" />
                    <h4 className="font-headline text-sm font-bold text-ccis-ink">
                      Hub Gear Borrowing
                    </h4>
                    <p className="font-subtext text-xs text-ccis-espresso/75">
                      HDMI, Extension Cords &amp; Games
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        triggerToast(
                          "Present your Digital LSG Pass at Rm 102 to borrow gear!"
                        )
                      }
                    >
                      Reserve Gear
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Privacy, Consent & Security */}
            {subTab === "security" && (
              <div className="space-y-5 p-5 sm:p-7">
                <div className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-ccis-ink">
                    LSG Directory Visibility &amp; Security
                  </h3>
                  <div className="flex items-center justify-between rounded-xl border border-ccis-ink/15 p-4">
                    <div className="flex items-start gap-3">
                      <Smartphone className="mt-0.5 h-5 w-5 text-emerald-700" />
                      <div>
                        <p className="font-headline text-sm font-bold text-ccis-ink">
                          Two-Factor Authentication (2FA)
                        </p>
                        <p className="font-subtext text-xs text-ccis-espresso/75">
                          Protects your LSG E-Voting ballot &amp; Hub pass
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={is2FAEnabled ? "brand" : "outline"}
                      onClick={() => {
                        setIs2FAEnabled((v) => !v);
                        triggerToast(
                          !is2FAEnabled
                            ? "Two-Factor Authentication enabled"
                            : "Two-Factor Authentication turned off"
                        );
                      }}
                    >
                      {is2FAEnabled ? "ENABLED" : "DISABLED"}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-ccis-ink/15 bg-ccis-cream/35 p-3.5">
                    <div className="flex items-center gap-3">
                      <Laptop className="h-4 w-4 text-ccis-orange" />
                      <div>
                        <p className="font-headline text-xs font-semibold text-ccis-ink">
                          Active Browser Session
                        </p>
                        <p className="font-subtext text-[11px] text-ccis-espresso/75">
                          CCISLSG Digital Hub • Current Session
                        </p>
                      </div>
                    </div>
                    <span className="font-subtext text-[11px] font-semibold text-emerald-700">
                      Active Now
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar (4 cols) */}
        <aside className="space-y-6 lg:col-span-4">
          {/* 1. Digital Student & LSG Pass Preview Card */}
          <div
            onClick={() => {
              setIdFlipped(false);
              setIdModalOpen(true);
            }}
            className="group relative cursor-pointer overflow-hidden rounded-2xl border border-ccis-orange/30 bg-gradient-to-br from-ccis-ink via-ccis-espresso to-ccis-ink p-5 text-ccis-cream shadow-md transition-transform hover:-translate-y-0.5"
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 font-subtext text-[11px] font-bold uppercase tracking-wider text-ccis-primary">
                <Shield className="h-3.5 w-3.5" />
                Digital LSG &amp; Student Pass
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-subtext text-[11px] font-semibold group-hover:bg-white/20">
                <RotateCw className="h-3 w-3" />
                Flip for QR
              </span>
            </div>
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-ccis-orange font-display text-lg font-bold text-white ring-2 ring-white/25">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold uppercase text-white">
                  {user.fullName}
                </p>
                <p className="mt-0.5 font-subtext text-xs text-ccis-cream/80">
                  {studentNo || "CCIS"} • {programCode || "CCIS"}{" "}
                  {enrollment?.yearLevel ? `${enrollment.yearLevel} Yr` : ""}
                </p>
                <p className="mt-0.5 font-subtext text-[11px] font-medium text-emerald-300">
                  ● Cleared Constituent • Voter Pass
                </p>
              </div>
            </div>
          </div>

          {/* 2. ONE Card for Your Council Representatives */}
          <div className="space-y-3 rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-ccis-ink">
                Your Council Representatives
              </h3>
              <Badge variant="cream">CCIS LSG</Badge>
            </div>

            <div className="space-y-2.5">
              {COUNCIL_REPRESENTATIVES.map((rep) => {
                const RepIcon = rep.icon;
                return (
                  <div
                    key={rep.role}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-ccis-ink/10 bg-ccis-cream/40 p-3 transition-all duration-200 hover:border-ccis-ink/25 hover:bg-white hover:shadow-md"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${rep.accent}`}
                      >
                        <RepIcon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <span
                          className={`block font-subtext text-[10px] font-bold uppercase tracking-wider ${rep.roleColor}`}
                        >
                          {rep.role}
                        </span>
                        <p className="truncate font-headline text-xs font-bold text-ccis-ink">
                          {rep.name}
                        </p>
                        <p className="truncate font-subtext text-[11px] text-ccis-espresso/75">
                          {rep.email}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyValue(rep.email, `${rep.role} Email`)}
                      title={`Copy ${rep.role} Email`}
                      className="shrink-0 rounded-lg border border-ccis-ink/15 bg-white p-2 text-ccis-espresso transition-colors hover:text-ccis-orange"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Student Links & Socials */}
          <div className="space-y-3 rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-ccis-ink">
                Student Links &amp; Socials
              </h3>
              {editingLinks ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingLinks(false)}
                    className="font-subtext text-[11px] font-semibold text-ccis-espresso/70 hover:underline"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingLinks}
                    onClick={async () => {
                      setSavingLinks(true);
                      try {
                        await updateStudentProfileApi({
                          githubUrl: githubUrl.trim() || undefined,
                          linkedinUrl: linkedinUrl.trim() || undefined,
                        } as Parameters<typeof updateStudentProfileApi>[0]);
                        setEditingLinks(false);
                        triggerToast("GitHub & LinkedIn links saved");
                      } catch {
                        triggerToast("Could not save links");
                      } finally {
                        setSavingLinks(false);
                      }
                    }}
                    className="font-subtext text-[11px] font-semibold text-ccis-orange hover:underline disabled:opacity-50"
                  >
                    {savingLinks ? "Saving..." : "Save"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingLinks(true)}
                  className="font-subtext text-[11px] font-semibold text-ccis-orange hover:underline"
                >
                  Edit Links
                </button>
              )}
            </div>
            {editingLinks ? (
              <div className="space-y-2.5">
                <div>
                  <label className="mb-1 block font-subtext text-[10px] font-bold uppercase tracking-wider text-ccis-espresso/70">
                    GitHub Profile URL
                  </label>
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/your-username"
                    className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 font-subtext text-xs text-ccis-ink outline-none focus:border-ccis-orange"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-subtext text-[10px] font-bold uppercase tracking-wider text-ccis-espresso/70">
                    LinkedIn Profile URL
                  </label>
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/your-username"
                    className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 font-subtext text-xs text-ccis-ink outline-none focus:border-ccis-orange"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {[
                  {
                    icon: Github,
                    label: githubUrl.trim() || "Add your GitHub link",
                    val: githubUrl.trim(),
                  },
                  {
                    icon: Linkedin,
                    label: linkedinUrl.trim() || "Add your LinkedIn link",
                    val: linkedinUrl.trim(),
                  },
                  {
                    icon: AtSign,
                    label: user.email,
                    val: user.email,
                  },
                ].map((link) => {
                  const LIcon = link.icon;
                  return (
                    <div
                      key={link.label}
                      className="flex items-center justify-between rounded-xl border border-ccis-ink/10 bg-ccis-cream/40 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <LIcon className="h-4 w-4 shrink-0 text-ccis-orange" />
                        <span className="truncate font-subtext text-xs text-ccis-ink">
                          {link.label}
                        </span>
                      </div>
                      {link.val ? (
                        <button
                          type="button"
                          onClick={() => copyValue(link.val, "Link")}
                          className="rounded p-1 text-ccis-espresso/70 hover:text-ccis-orange"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditingLinks(true)}
                          className="font-subtext text-[11px] font-semibold text-ccis-orange hover:underline"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Digital LSG Pass Modal */}
      {idModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setIdModalOpen(false)}
        >
          <div
            className="w-full max-w-md space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 text-white">
              <span className="font-subtext text-xs font-semibold uppercase tracking-wider">
                Official Digital Student &amp; LSG Pass
              </span>
              <button
                type="button"
                onClick={() => setIdModalOpen(false)}
                className="rounded-full bg-white/15 p-1.5 hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              onClick={() => setIdFlipped((f) => !f)}
              className="cursor-pointer rounded-3xl border border-white/20 bg-gradient-to-br from-ccis-ink via-ccis-espresso to-ccis-ink p-6 text-white shadow-2xl"
            >
              {!idFlipped ? (
                <div className="space-y-6 text-center">
                  <div className="flex items-center justify-between text-left">
                    <div>
                      <p className="font-display text-xs font-bold uppercase tracking-wider text-ccis-primary">
                        CCIS Local Student Gov
                      </p>
                      <p className="font-subtext text-[10px] text-white/75">
                        Official Constituent &amp; Voter Pass
                      </p>
                    </div>
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 font-subtext text-[10px] font-bold text-emerald-300">
                      CLEARED AY 26-27
                    </span>
                  </div>

                  <div className="space-y-2 py-3">
                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-ccis-orange font-display text-2xl font-bold text-white ring-4 ring-white/20">
                      {initials}
                    </div>
                    <h4 className="font-display text-xl font-bold">
                      {user.fullName}
                    </h4>
                    <p className="font-headline text-xs text-white/80">
                      {programMeta?.fullDegree || "CCIS"} • {yearLevelDisplay}
                    </p>
                    <p className="mx-auto inline-block rounded-lg bg-black/35 px-3.5 py-1 font-subtext text-sm font-bold tracking-widest">
                      {studentNo || "CCIS-MEMBER"}
                    </p>
                  </div>

                  <p className="font-subtext text-[11px] text-white/75">
                    Tap card to flip for Event QR
                  </p>
                </div>
              ) : (
                <div className="space-y-4 py-4 text-center">
                  <span className="font-subtext text-[11px] font-bold uppercase tracking-wider text-ccis-primary">
                    LSG Event Check-In &amp; Hub Pass
                  </span>
                  <div className="mx-auto inline-block rounded-2xl bg-white p-4 text-ccis-ink">
                    <QrCode className="h-36 w-36" />
                  </div>
                  <p className="font-subtext text-xs text-white/80">
                    {user.fullName} • {studentNo || user.email}
                  </p>
                  <p className="font-subtext text-[11px] text-white/65">
                    Tap card to flip back
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Submit Concern Modal */}
      {concernModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setConcernModalOpen(false)}
        >
          <form
            onSubmit={handleAddConcern}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-ccis-ink/20 bg-ccis-paper p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ccis-ink">
                Submit Student Concern / Request
              </h3>
              <button
                type="button"
                onClick={() => setConcernModalOpen(false)}
                className="text-ccis-espresso/70 hover:text-ccis-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Category</Label>
                <select
                  value={concernCategory}
                  onChange={(e) => setConcernCategory(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-ccis-ink/20 bg-white px-3 text-sm text-ccis-ink"
                >
                  <option value="Facilities & Lab Welfare">
                    Facilities &amp; Lab Welfare
                  </option>
                  <option value="Academic & Enrollment Grievance">
                    Academic &amp; Enrollment Grievance
                  </option>
                  <option value="Student Services & Printing Voucher">
                    Student Services &amp; Printing Voucher
                  </option>
                  <option value="Org Clearance & Financial Aid">
                    Org Clearance &amp; Financial Aid
                  </option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Subject / Concern Title</Label>
                <Input
                  value={concernTitle}
                  onChange={(e) => setConcernTitle(e.target.value)}
                  placeholder="e.g. Request for extra HDMI adapter in Lab 2"
                  required
                />
              </div>
            </div>
            <Button type="submit" variant="brand" className="w-full">
              Submit Ticket to LSG
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
