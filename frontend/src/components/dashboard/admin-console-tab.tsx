"use client";

import * as React from "react";
import { getStudentConcernsApi } from "@/lib/auth-api";
import { toast as toastNotify } from "@/components/ui/toast";

const RECENT_EVENTS_STORAGE_KEY = "ccislsg_recent_events";
const RECENT_EVENTS_UPDATED_EVENT = "ccislsg_recent_events_updated";

function loadCustomEventSlides() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
import {
  Award,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Landmark,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Pencil,
  Plus,
  PlusCircle,
  QrCode,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import type { UserProfile } from "@/lib/auth-api";

interface AdminConsoleTabProps {
  user: UserProfile;
}

interface FeedbackEntry {
  id: string;
  isAnonymous: boolean;
  studentName: string;
  studentId: string;
  block: string;
  category: string;
  subject: string;
  message: string;
  timestamp: string;
  status: "Pending Review" | "Acknowledged" | "Resolved";
}

interface UpcomingEventItem {
  id: number;
  title: string;
  dateDisplay: string;
  timeDisplay: string;
  venue: string;
  category: string;
  audience: string;
  description: string;
}

interface BenefitItem {
  id: number;
  title: string;
  description: string;
  category: "Student Benefit" | "Operational Control";
  enabled: boolean;
}

interface CouncilSeat {
  role: string;
  name: string;
  email: string;
  term: string;
  badge: string;
  accent: "amber" | "indigo" | "sky" | "emerald";
}

const INITIAL_FEEDBACK: FeedbackEntry[] = [
  {
    id: "FB-2026-101",
    isAnonymous: false,
    studentName: "Maya Angela Reyes",
    studentId: "2024-10842",
    block: "BSCS 3-B",
    category: "Hub Operations",
    subject: "Extended Wi-Fi & Study Hours at CCIS Hub Lounge",
    message:
      "Could we keep the LSG Hub Lounge open until 8:00 PM during finals week? Many commuting students need stable Wi-Fi and power outlets between late afternoon exams.",
    timestamp: "2 hours ago",
    status: "Pending Review",
  },
  {
    id: "FB-2026-102",
    isAnonymous: true,
    studentName: "Anonymous Student",
    studentId: "Identity Hidden",
    block: "Protected Constituent",
    category: "Academic Welfare",
    subject: "Request for Standardized Lab Rubric Feedback Before Finals",
    message:
      "Some laboratory sections have not received mid-term practical scores yet. Hoping the council can coordinate with faculty so we know our standing prior to finals.",
    timestamp: "4 hours ago",
    status: "Pending Review",
  },
  {
    id: "FB-2026-103",
    isAnonymous: false,
    studentName: "Gabriel Cruz Navarro",
    studentId: "2024-11209",
    block: "BSIT 2-A",
    category: "Facilities & Lab Ops",
    subject: "Lab 3 Air Conditioning & HDMI Adapter Availability",
    message:
      "Two AC vents in Computer Lab 3 are blowing warm air during afternoon sessions, and our block needed an extra HDMI-to-USB-C adapter for capstone demos.",
    timestamp: "Yesterday",
    status: "Acknowledged",
  },
  {
    id: "FB-2026-104",
    isAnonymous: true,
    studentName: "Anonymous Student",
    studentId: "Identity Hidden",
    block: "Protected Constituent",
    category: "Mental Health & Student Care",
    subject: "Peer Wellness Check-In & Quiet Break Corner Suggestion",
    message:
      "Thank you for the free printing perks! Suggesting a quiet decompression corner or peer counseling schedule board inside the Hub for stressed freshmen.",
    timestamp: "Dec 7, 2026",
    status: "Pending Review",
  },
  {
    id: "FB-2026-105",
    isAnonymous: false,
    studentName: "Clarisse Joy Lim",
    studentId: "2023-09415",
    block: "BSIS 3-A",
    category: "Clearance & Org Perks",
    subject: "Smooth Digital QR Clearance Verification Feedback",
    message:
      "The new Digital LSG Pass QR made org clearance signing super fast for our entire BSIS 3-A block. Great job to the council tech team!",
    timestamp: "Dec 6, 2026",
    status: "Resolved",
  },
];

const INITIAL_EVENTS: UpcomingEventItem[] = [
  {
    id: 1,
    title: "CCIS General Assembly & Semestral Clearance Signing",
    dateDisplay: "Dec 12, 2026",
    timeDisplay: "1:00 PM",
    venue: "CCIS Auditorium",
    category: "General Assembly",
    audience: "All CCIS",
    description:
      "Mandatory assembly for block reps and constituents. Bring your Digital LSG Pass QR for instant clearance verification.",
  },
  {
    id: 2,
    title: "Finals Week Study Lounge & Free Coffee Drive",
    dateDisplay: "Dec 14, 2026",
    timeDisplay: "8:00 AM – 8:00 PM",
    venue: "LSG Hub Lounge Rm 102",
    category: "Welfare Drive",
    audience: "All CCIS",
    description:
      "Extended lounge hours, free brewed coffee, charging stations, and 30 free B&W print pages for cleared students.",
  },
  {
    id: 3,
    title: "BSCS & BSIT Curriculum Townhall Consultation",
    dateDisplay: "Dec 17, 2026",
    timeDisplay: "3:30 PM",
    venue: "CCIS AVR / Hybrid Zoom",
    category: "Townhall",
    audience: "BSCS & BSIT",
    description:
      "Open dialogue with Program Councilors and department chairs regarding 2nd Semester lab software and electives.",
  },
];

const INITIAL_BENEFITS: BenefitItem[] = [
  {
    id: 1,
    title: "Free Printing Quota (30 pages/sem)",
    description: "Allow cleared students to queue B&W prints at Hub Desk",
    category: "Student Benefit",
    enabled: true,
  },
  {
    id: 2,
    title: "Self-Service Locker Requests",
    description: "Enable waitlist & PIN retrieval in Student Hub",
    category: "Student Benefit",
    enabled: true,
  },
  {
    id: 3,
    title: "Student Concern Submissions",
    description: "Accept new welfare & lab repair tickets from students",
    category: "Operational Control",
    enabled: true,
  },
  {
    id: 4,
    title: "Voter Clearance Auto-Sync",
    description: "Sync org fee receipts with COMELEC voter eligibility",
    category: "Operational Control",
    enabled: true,
  },
];

const INITIAL_SEATS: CouncilSeat[] = [
  {
    role: "House Representative",
    name: "Mikee Quintos",
    email: "house.rep.ccis@campus.edu.ph",
    term: "AY 2026–2027 • CCIS",
    badge: "Active Representative",
    accent: "amber",
  },
  {
    role: "BSIT Program Councilor",
    name: "Michael Tiposo",
    email: "bsit.councilor@campus.edu.ph",
    term: "AY 2026–2027 • BSIT",
    badge: "Active Councilor",
    accent: "indigo",
  },
  {
    role: "BSIS Program Councilor",
    name: "Geno Conje",
    email: "bsis.councilor@campus.edu.ph",
    term: "AY 2026–2027 • BSIS",
    badge: "Active Councilor",
    accent: "sky",
  },
  {
    role: "BSCS Program Councilor (Convener)",
    name: "Birchard Theo Tener",
    email: "bscs.councilor@campus.edu.ph",
    term: "AY 2026–2027 • BSCS",
    badge: "Convener",
    accent: "emerald",
  },
];

export function AdminConsoleTab({ user }: AdminConsoleTabProps) {
  const [adminMode, setAdminMode] = React.useState("Term Active • Elections Open");
  const [adminModeDot, setAdminModeDot] = React.useState("bg-emerald-500");
  const [modeMenuOpen, setModeMenuOpen] = React.useState(false);

  const [ayLabel, setAyLabel] = React.useState("AY 2026–2027");
  const [semLabel, setSemLabel] = React.useState("1st Semester");
  const [ayInput, setAyInput] = React.useState("AY 2026–2027");
  const [semInput, setSemInput] = React.useState("1st Semester");

  const [govOnDuty, setGovOnDuty] = React.useState(true);
  const [seats, setSeats] = React.useState<CouncilSeat[]>(INITIAL_SEATS);
  const [editingSeatIdx, setEditingSeatIdx] = React.useState<number | null>(
    null
  );
  const [seatName, setSeatName] = React.useState("");
  const [seatEmail, setSeatEmail] = React.useState("");
  const [seatTerm, setSeatTerm] = React.useState("");

  const [benefits, setBenefits] = React.useState<BenefitItem[]>(() => {
    if (typeof window === "undefined") return INITIAL_BENEFITS;
    try {
      const raw = window.localStorage.getItem("ccislsg_benefits");
      if (raw) {
        const parsed = JSON.parse(raw) as BenefitItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_BENEFITS;
  });

  React.useEffect(() => {
    try {
      window.localStorage.setItem("ccislsg_benefits", JSON.stringify(benefits));
      window.dispatchEvent(new Event("ccislsg_benefits_updated"));
    } catch {
      // ignore
    }
  }, [benefits]);
  const [benefitModalOpen, setBenefitModalOpen] = React.useState(false);
  const [editingBenefitIdx, setEditingBenefitIdx] = React.useState<number | null>(
    null
  );
  const [benefitTitle, setBenefitTitle] = React.useState("");
  const [benefitDesc, setBenefitDesc] = React.useState("");
  const [benefitCategory, setBenefitCategory] = React.useState<
    "Student Benefit" | "Operational Control"
  >("Student Benefit");
  const [benefitEnabled, setBenefitEnabled] = React.useState(true);

  const [feedbackEntries, setFeedbackEntries] =
    React.useState<FeedbackEntry[]>(INITIAL_FEEDBACK);

  function saveFeedbackStatus(
    id: string,
    status: FeedbackEntry["status"]
  ) {
    try {
      const raw = window.localStorage.getItem("ccislsg_feedback_statuses");
      const map = raw ? (JSON.parse(raw) as Record<string, FeedbackEntry["status"]>) : {};
      map[id] = status;
      window.localStorage.setItem(
        "ccislsg_feedback_statuses",
        JSON.stringify(map)
      );
    } catch {
      // ignore
    }
  }

  React.useEffect(() => {
    const loadStudentConcerns = async () => {
      try {
        const raw = window.localStorage.getItem("ccislsg_student_concerns");
        const parsed = raw ? (JSON.parse(raw) as FeedbackEntry[]) : [];
        let apiEntries: FeedbackEntry[] = [];
        try {
          const apiConcerns = await getStudentConcernsApi();
          apiEntries = apiConcerns.map((c) => ({
            id: c.id,
            isAnonymous: c.is_anonymous,
            studentName: c.is_anonymous
              ? "Anonymous Student"
              : c.sender_name || "CCIS Student",
            studentId: c.is_anonymous ? "" : c.student_no || "",
            block: c.is_anonymous ? "" : c.program || "",
            category: c.category,
            subject: c.title,
            message: c.message,
            timestamp: new Date(c.created_at).toLocaleDateString(),
            status: "Pending Review",
          }));
        } catch {
          // ignore if offline
        }
        const statusRaw = window.localStorage.getItem(
          "ccislsg_feedback_statuses"
        );
        const statusMap = statusRaw
          ? (JSON.parse(statusRaw) as Record<string, FeedbackEntry["status"]>)
          : {};
        const seen = new Set<string>();
        const combined = [
          ...apiEntries,
          ...(Array.isArray(parsed) ? parsed : []),
          ...INITIAL_FEEDBACK,
        ]
          .filter((f) => {
            if (seen.has(f.id)) return false;
            seen.add(f.id);
            return true;
          })
          .map((f) =>
            statusMap[f.id] ? { ...f, status: statusMap[f.id] } : f
          );
        setFeedbackEntries(combined);
      } catch {
        // ignore
      }
    };
    loadStudentConcerns();
    window.addEventListener("ccislsg_concerns_updated", loadStudentConcerns);
    window.addEventListener("storage", loadStudentConcerns);
    return () => {
      window.removeEventListener(
        "ccislsg_concerns_updated",
        loadStudentConcerns
      );
      window.removeEventListener("storage", loadStudentConcerns);
    };
  }, []);
  const [feedbackModalOpen, setFeedbackModalOpen] = React.useState(false);
  const [feedbackFilter, setFeedbackFilter] = React.useState<
    "All" | "Named" | "Anonymous"
  >("All");

  const [events, setEvents] = React.useState<UpcomingEventItem[]>(() => {
    if (typeof window === "undefined") return INITIAL_EVENTS;
    try {
      const raw = window.localStorage.getItem("ccislsg_upcoming_events");
      if (raw) {
        const parsed = JSON.parse(raw) as UpcomingEventItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_EVENTS;
  });

  React.useEffect(() => {
    try {
      window.localStorage.setItem(
        "ccislsg_upcoming_events",
        JSON.stringify(events)
      );
    } catch {
      // ignore
    }
  }, [events]);
  const [eventsModalOpen, setEventsModalOpen] = React.useState(false);
  const [newEventTitle, setNewEventTitle] = React.useState("");
  const [newEventDate, setNewEventDate] = React.useState("2026-12-15");
  const [newEventTime, setNewEventTime] = React.useState("14:00");
  const [newEventVenue, setNewEventVenue] = React.useState("");
  const [newEventCategory, setNewEventCategory] =
    React.useState("General Assembly");
  const [newEventAudience, setNewEventAudience] = React.useState("All CCIS");
  const [newEventDesc, setNewEventDesc] = React.useState("");

  const [qrModalOpen, setQrModalOpen] = React.useState(false);
  const [qrCheckInTotal, setQrCheckInTotal] = React.useState(184);

  const [annModalOpen, setAnnModalOpen] = React.useState(false);
  const [eventImageUrl, setEventImageUrl] = React.useState<string | null>(null);
  const [annTitle, setAnnTitle] = React.useState("");
  const [annBody, setAnnBody] = React.useState("");

  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setEditingSeatIdx(null);
      setBenefitModalOpen(false);
      setFeedbackModalOpen(false);
      setEventsModalOpen(false);
      setAnnModalOpen(false);
      setQrModalOpen(false);
      setModeMenuOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3000);
  }

  const activeFeedback = feedbackEntries.filter((f) => f.status !== "Resolved");
  const namedCount = activeFeedback.filter((f) => !f.isAnonymous).length;
  const anonCount = activeFeedback.filter((f) => f.isAnonymous).length;

  const filteredFeedback = feedbackEntries.filter((item) => {
    if (feedbackFilter === "Named") return !item.isAnonymous;
    if (feedbackFilter === "Anonymous") return item.isAnonymous;
    return true;
  });

  function openEditSeat(idx: number) {
    const s = seats[idx];
    setEditingSeatIdx(idx);
    setSeatName(s.name);
    setSeatEmail(s.email);
    setSeatTerm(s.term);
  }

  function saveSeat() {
    if (editingSeatIdx === null || !seatName.trim() || !seatEmail.trim()) return;
    setSeats((prev) =>
      prev.map((s, i) =>
        i === editingSeatIdx
          ? {
              ...s,
              name: seatName.trim(),
              email: seatEmail.trim(),
              term: seatTerm.trim() || s.term,
            }
          : s
      )
    );
    setEditingSeatIdx(null);
    showToast("Council leadership roster updated!");
  }

  function openBenefitModal(idx: number | null) {
    setEditingBenefitIdx(idx);
    if (idx !== null && benefits[idx]) {
      setBenefitTitle(benefits[idx].title);
      setBenefitDesc(benefits[idx].description);
      setBenefitCategory(benefits[idx].category);
      setBenefitEnabled(benefits[idx].enabled);
    } else {
      setBenefitTitle("");
      setBenefitDesc("");
      setBenefitCategory("Student Benefit");
      setBenefitEnabled(true);
    }
    setBenefitModalOpen(true);
  }

  function saveBenefit() {
    if (!benefitTitle.trim() || !benefitDesc.trim()) {
      showToast("Please enter both a title and description");
      return;
    }
    if (editingBenefitIdx !== null) {
      setBenefits((prev) =>
        prev.map((b, i) =>
          i === editingBenefitIdx
            ? {
                ...b,
                title: benefitTitle.trim(),
                description: benefitDesc.trim(),
                category: benefitCategory,
                enabled: benefitEnabled,
              }
            : b
        )
      );
      showToast(`Updated "${benefitTitle.trim()}"`);
    } else {
      setBenefits((prev) => [
        ...prev,
        {
          id: Date.now(),
          title: benefitTitle.trim(),
          description: benefitDesc.trim(),
          category: benefitCategory,
          enabled: benefitEnabled,
        },
      ]);
      showToast(`Added "${benefitTitle.trim()}"`);
    }
    setBenefitModalOpen(false);
  }

  function addEventManually() {
    if (!newEventTitle.trim() || !newEventDate || !newEventVenue.trim()) {
      showToast("Please enter Event Title, Date, and Venue");
      return;
    }
    const dateObj = new Date(newEventDate + "T00:00:00");
    const dateDisplay = isNaN(dateObj.getTime())
      ? newEventDate
      : dateObj.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });

    let timeDisplay = newEventTime || "TBA";
    if (newEventTime.includes(":")) {
      const [hStr, mStr] = newEventTime.split(":");
      let h = parseInt(hStr, 10);
      const ampm = h >= 12 ? "PM" : "AM";
      h = h % 12 || 12;
      timeDisplay = `${h}:${mStr} ${ampm}`;
    }

    setEvents((prev) => [
      {
        id: Date.now(),
        title: newEventTitle.trim(),
        dateDisplay,
        timeDisplay,
        venue: newEventVenue.trim(),
        category: newEventCategory,
        audience: newEventAudience,
        description: newEventDesc.trim(),
      },
      ...prev,
    ]);
    setNewEventTitle("");
    setNewEventVenue("");
    setNewEventDesc("");
    showToast(`Added "${newEventTitle.trim()}" to Upcoming Events!`);
  }

  const seatAccentMap = {
    amber:
      "border-amber-200/80 bg-amber-50/40 text-amber-700 icon-bg-amber-100",
    indigo:
      "border-ccis-orange/30 bg-ccis-orange/5 text-ccis-orange icon-bg-ccis-orange/15",
    sky: "border-sky-200/80 bg-sky-50/40 text-sky-700 icon-bg-sky-100",
    emerald:
      "border-emerald-200/80 bg-emerald-50/40 text-emerald-700 icon-bg-emerald-100",
  };

  return (
    <div className="space-y-6">
      {/* 1. Top Admin Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ccis-ink/15 bg-ccis-paper/95 p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ccis-orange text-white shadow-sm shadow-ccis-orange/25">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-ccis-ink sm:text-base">
                CCIS LSG • Admin Console
              </span>
            </div>
            <p className="text-[11px] text-ccis-espresso/75">
              {ayLabel} • {semLabel} • Governance &amp; Operations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAnnModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ccis-orange px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-ccis-orange/90"
          >
            <Megaphone className="h-3.5 w-3.5" />
            <span>+ Upload Recent Event</span>
          </button>

          <div className="hidden items-center gap-2 rounded-xl border border-ccis-ink/15 bg-ccis-cream/45 py-1 pl-2 pr-3 sm:flex">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 font-display text-xs font-bold text-amber-700">
              AA
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold text-ccis-ink">
                {user.fullName || "Arthur John Atup"}
              </p>
              <p className="text-[10px] font-medium text-amber-600">
                {user.role || "USG President"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Executive Governance KPI Strip (4 Bento Cards) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1 */}
        <div className="flex flex-col justify-between rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-ccis-espresso/75">
              Verified Constituents
            </span>
            <span className="inline-flex items-center rounded-full border border-amber-200/70 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
              +14 pending
            </span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <p className="font-display text-xl font-bold text-ccis-ink">
                1,248{" "}
                <span className="text-sm font-medium text-ccis-espresso/60">
                  / 1,290
                </span>
              </p>
              <span className="text-xs font-bold text-emerald-600">
                96.7% Cleared
              </span>
            </div>
            <p className="mt-1 text-xs text-ccis-espresso/75">
              Eligible for LSG Elections &amp; Hub Perks
            </p>
          </div>
        </div>

        {/* KPI 2: Students Feedback & Concern */}
        <button
          type="button"
          onClick={() => setFeedbackModalOpen(true)}
          className="group flex flex-col justify-between rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-5 text-left shadow-xs transition-all hover:border-ccis-orange hover:shadow-md"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-ccis-espresso/75">
              Students Feedback &amp; Concern
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-ccis-orange/25 bg-ccis-orange/10 px-2 py-0.5 text-[11px] font-bold text-ccis-orange">
              <Shield className="h-3 w-3" /> Anonymous &amp; Named
            </span>
          </div>
          <div className="mt-3 w-full">
            <p className="font-display text-xl font-bold text-ccis-ink">
              {activeFeedback.length}{" "}
              {activeFeedback.length === 1 ? "Submission" : "Submissions"}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs">
              <span className="text-ccis-espresso/75">
                {namedCount} Named • {anonCount} Anonymous
              </span>
              <span className="font-semibold text-ccis-orange transition-transform group-hover:translate-x-0.5">
                Tap to view →
              </span>
            </div>
          </div>
        </button>

        {/* KPI 3: Upcoming Events */}
        <button
          type="button"
          onClick={() => setEventsModalOpen(true)}
          className="group flex flex-col justify-between rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-5 text-left shadow-xs transition-all hover:border-emerald-400 hover:shadow-md"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-ccis-espresso/75">
              Upcoming Events
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/70 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
              <Calendar className="h-3 w-3" /> LSG Calendar
            </span>
          </div>
          <div className="mt-3 w-full">
            <p className="font-display text-xl font-bold text-ccis-ink">
              {events.length} Scheduled
            </p>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1 text-ccis-espresso/75">
                <EyeOff className="h-3 w-3 text-ccis-espresso/60" /> Events hidden
              </span>
              <span className="font-semibold text-emerald-600 transition-transform group-hover:translate-x-0.5">
                Tap to view &amp; add →
              </span>
            </div>
          </div>
        </button>

        {/* KPI 4: Academic Year */}
        <div className="flex flex-col justify-between rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-ccis-espresso/75">
              Academic Year
            </span>
            <span className="rounded-md bg-ccis-orange/10 px-2 py-0.5 text-[11px] font-semibold text-ccis-orange">
              Active Term
            </span>
          </div>
          <div className="mt-3">
            <p className="font-display text-xl font-bold text-ccis-ink">
              {ayLabel}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-ccis-espresso/75">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {semLabel}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Main Admin Workspace Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left 8 cols */}
        <div className="space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-ccis-ink/15 bg-ccis-paper shadow-xs">
            <div className="border-b border-ccis-ink/15 px-6">
              <div className="flex items-center gap-2 border-b-2 border-ccis-orange py-4 text-sm font-semibold text-ccis-orange">
                <SlidersHorizontal className="h-4 w-4" />
                <span>Council &amp; Hub Settings</span>
              </div>
            </div>

            <div className="space-y-7 p-5 sm:p-6">
              {/* Council Roster Management (4 Seats) */}
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-ccis-ink">
                      Council &amp; Representative Roster
                    </h2>
                    <p className="text-xs text-ccis-espresso/75">
                      Official CCIS Student Council Representatives &amp;
                      Program Councilors
                    </p>
                  </div>
                  <span className="rounded-full bg-ccis-orange/10 px-2.5 py-1 text-[11px] font-bold text-ccis-orange">
                    4 Council Seats
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {seats.map((seat, idx) => (
                    <div
                      key={seat.role}
                      className={`space-y-3 rounded-xl border p-4 ${
                        seat.accent === "amber"
                          ? "border-amber-200/80 bg-amber-50/30"
                          : seat.accent === "indigo"
                            ? "border-ccis-orange/30 bg-ccis-orange/5"
                            : seat.accent === "sky"
                              ? "border-sky-200/80 bg-sky-50/30"
                              : "border-emerald-200/80 bg-emerald-50/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              seat.accent === "amber"
                                ? "bg-amber-100 text-amber-700"
                                : seat.accent === "indigo"
                                  ? "bg-ccis-orange/15 text-ccis-orange"
                                  : seat.accent === "sky"
                                    ? "bg-sky-100 text-sky-600"
                                    : "bg-emerald-100 text-emerald-600"
                            }`}
                          >
                            {idx === 0 ? (
                              <Landmark className="h-5 w-5" />
                            ) : idx === 3 ? (
                              <Award className="h-5 w-5" />
                            ) : (
                              <UserCheck className="h-5 w-5" />
                            )}
                          </div>
                          <div>
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider ${
                                seatAccentMap[seat.accent]
                              }`}
                            >
                              {seat.role}
                            </span>
                            <h3 className="text-sm font-bold text-ccis-ink">
                              {seat.name}
                            </h3>
                            <p className="text-xs text-ccis-espresso/75">
                              {seat.email}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditSeat(idx)}
                          className="rounded-lg border border-ccis-ink/15 bg-ccis-paper p-1.5 text-ccis-espresso hover:text-ccis-orange"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between border-t border-ccis-ink/10 pt-2 text-[11px]">
                        <span className="text-ccis-espresso/75">
                          Term: {seat.term}
                        </span>
                        <span className="font-semibold text-emerald-600">
                          ● {seat.badge}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Student Benefits & Operational Controls */}
              <div className="border-t border-ccis-ink/10 pt-5">
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-ccis-ink">
                      Student Benefits &amp; Operational
                    </h3>
                    <p className="text-xs text-ccis-espresso/75">
                      Manage active student privileges, quotas, and operational
                      controls
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBenefitModal(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-ccis-orange px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-ccis-orange/90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+ Add Benefit / Control</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {benefits.map((item, idx) => (
                    <div
                      key={item.id}
                      className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-all ${
                        item.enabled
                          ? "border-ccis-ink/15 bg-ccis-paper"
                          : "border-ccis-ink/15 bg-ccis-cream/40 opacity-75"
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                              item.category === "Student Benefit"
                                ? "border-emerald-200/70 bg-emerald-50 text-emerald-700"
                                : "border-ccis-orange/25 bg-ccis-orange/10 text-ccis-orange"
                            }`}
                          >
                            {item.category}
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              item.enabled
                                ? "text-emerald-600"
                                : "text-ccis-espresso/60"
                            }`}
                          >
                            {item.enabled ? "● Active" : "○ Disabled"}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-ccis-ink">
                          {item.title}
                        </p>
                        <p className="text-[11px] leading-snug text-ccis-espresso/75">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setBenefits((prev) =>
                              prev.map((b, i) =>
                                i === idx ? { ...b, enabled: checked } : b
                              )
                            );
                            showToast(
                              `${item.title}: ${checked ? "Enabled" : "Disabled"}`
                            );
                          }}
                          className="h-4 w-4 cursor-pointer rounded accent-ccis-orange"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openBenefitModal(idx)}
                            className="rounded-lg border border-ccis-ink/15 bg-ccis-cream/40 p-1.5 text-ccis-espresso/75 hover:text-ccis-orange"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBenefits((prev) =>
                                prev.filter((_, i) => i !== idx)
                              );
                              showToast(`Deleted "${item.title}"`);
                            }}
                            className="rounded-lg border border-ccis-ink/15 bg-ccis-cream/40 p-1.5 text-ccis-espresso/75 hover:text-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Academic Year & Semester Configuration */}
              <div className="border-t border-ccis-ink/10 pt-5">
                <h3 className="mb-3.5 font-display text-base font-bold text-ccis-ink">
                  Academic Year &amp; Term Window Configuration
                </h3>
                <div className="grid grid-cols-1 gap-3.5 rounded-xl border border-ccis-ink/15 bg-ccis-cream/45 p-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-ccis-espresso">
                      Academic Year
                    </label>
                    <input
                      type="text"
                      value={ayInput}
                      onChange={(e) => setAyInput(e.target.value)}
                      className="w-full rounded-lg border border-ccis-ink/15 bg-ccis-paper px-3 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-ccis-espresso">
                      Active Semester
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={semInput}
                        onChange={(e) => setSemInput(e.target.value)}
                        className="w-full rounded-lg border border-ccis-ink/15 bg-ccis-paper px-3 py-1.5 text-xs font-semibold"
                      >
                        <option value="1st Semester">1st Semester</option>
                        <option value="2nd Semester">2nd Semester</option>
                        <option value="Midyear Term">Midyear Term</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setAyLabel(ayInput.trim() || "AY 2026–2027");
                          setSemLabel(semInput);
                          showToast("Academic term settings applied!");
                        }}
                        className="shrink-0 rounded-lg bg-ccis-orange px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-ccis-orange/90"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 cols */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:col-span-4">
          {/* Executive Council Desk */}
          <div className="space-y-3.5 rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-ccis-ink">
                Executive Council Desk
              </h3>
              <span className="text-[11px] font-semibold text-ccis-espresso/60">
                USG Executive
              </span>
            </div>

            <div className="space-y-2 rounded-xl border border-ccis-ink/15 bg-ccis-cream/35 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <Crown className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                      USG President
                    </span>
                    <p className="truncate text-xs font-bold text-ccis-ink">
                      {user.fullName || "Arthur John Atup"}
                    </p>
                    <p className="truncate text-[11px] text-ccis-espresso/75">
                      {user.email || "usg.president@campus.edu.ph"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      user.email || "usg.president@campus.edu.ph"
                    );
                    showToast("USG President Email copied to clipboard");
                  }}
                  className="shrink-0 rounded-lg border border-ccis-ink/15 bg-ccis-paper p-2 text-ccis-espresso hover:text-ccis-orange"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between border-t border-ccis-ink/10 pt-1.5">
                <span
                  className={`text-[11px] font-semibold ${
                    govOnDuty ? "text-emerald-600" : "text-ccis-espresso/60"
                  }`}
                >
                  {govOnDuty
                    ? "● Online • Executive Office"
                    : "○ Away • In Session / Meeting"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGovOnDuty((v) => !v);
                    showToast("USG President duty status updated");
                  }}
                  className="text-[11px] font-semibold text-ccis-orange hover:underline"
                >
                  Toggle Status
                </button>
              </div>
            </div>
          </div>

          {/* Pending Approvals & Quick Actions */}
          <div className="space-y-3 rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-5 shadow-xs">
            <h3 className="font-display text-sm font-bold text-ccis-ink">
              Pending Approvals &amp; Quick Actions
            </h3>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setFeedbackModalOpen(true)}
                className="flex w-full items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-100"
              >
                <span className="flex items-center gap-2">
                  <MessageSquareWarning className="h-4 w-4" /> View Students
                  Feedback &amp; Concern
                </span>
                <span>↗</span>
              </button>

              <button
                type="button"
                onClick={() => setEventsModalOpen(true)}
                className="flex w-full items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <span className="flex items-center gap-2">
                  <CalendarPlus className="h-4 w-4" /> Manage Upcoming Events
                </span>
                <span>↗</span>
              </button>

              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="flex w-full items-center justify-between rounded-xl border border-ccis-orange/30 bg-ccis-orange/10 px-3.5 py-2.5 text-xs font-semibold text-ccis-orange hover:bg-ccis-orange/15"
              >
                <span className="flex items-center gap-2">
                  <QrCode className="h-4 w-4" /> Launch Event QR Check-In
                </span>
                <span>↗</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* MODAL: Edit Council Seat */}
      {editingSeatIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                Edit {seats[editingSeatIdx]?.role}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSeatIdx(null)}
                className="text-ccis-espresso/60 hover:text-ccis-espresso"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Officer Full Name
                </label>
                <input
                  type="text"
                  value={seatName}
                  onChange={(e) => setSeatName(e.target.value)}
                  className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Official LSG Email
                </label>
                <input
                  type="email"
                  value={seatEmail}
                  onChange={(e) => setSeatEmail(e.target.value)}
                  className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Block / Term Note
                </label>
                <input
                  type="text"
                  value={seatTerm}
                  onChange={(e) => setSeatTerm(e.target.value)}
                  className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={saveSeat}
              className="w-full rounded-xl bg-ccis-orange py-2.5 text-xs font-semibold text-white hover:bg-ccis-orange/90"
            >
              Update Council Roster
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Student Benefit / Operational Control */}
      {benefitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {editingBenefitIdx !== null
                  ? "Edit Student Benefit / Control"
                  : "Add Student Benefit / Control"}
              </h3>
              <button
                type="button"
                onClick={() => setBenefitModalOpen(false)}
                className="text-ccis-espresso/60 hover:text-ccis-espresso"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Benefit or Control Title *
                </label>
                <input
                  type="text"
                  value={benefitTitle}
                  onChange={(e) => setBenefitTitle(e.target.value)}
                  placeholder="e.g. Free Printing Quota (30 pages/sem)"
                  className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Description / Operational Rule *
                </label>
                <textarea
                  rows={2}
                  value={benefitDesc}
                  onChange={(e) => setBenefitDesc(e.target.value)}
                  className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Category Tag
                </label>
                <select
                  value={benefitCategory}
                  onChange={(e) =>
                    setBenefitCategory(
                      e.target.value as
                        | "Student Benefit"
                        | "Operational Control"
                    )
                  }
                  className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 text-xs"
                >
                  <option value="Student Benefit">Student Benefit</option>
                  <option value="Operational Control">
                    Operational Control
                  </option>
                </select>
              </div>
              <label className="flex cursor-pointer items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  checked={benefitEnabled}
                  onChange={(e) => setBenefitEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-ccis-orange"
                />
                <span className="text-xs font-semibold">
                  Active / Enabled immediately
                </span>
              </label>
            </div>
            <button
              type="button"
              onClick={saveBenefit}
              className="w-full rounded-xl bg-ccis-orange py-2.5 text-xs font-semibold text-white hover:bg-ccis-orange/90"
            >
              Save Benefit / Control
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Students Feedback & Concern Viewer */}
      {feedbackModalOpen && (
        <div className="fixed inset-0 z-[100] !mt-0 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-ccis-ink/15 bg-ccis-paper shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-ccis-ink/15 p-5 sm:p-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-ccis-orange/25 bg-ccis-orange/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ccis-orange">
                    Constituent Voice Inbox
                  </span>
                  <span className="text-xs font-semibold text-ccis-espresso/75">
                    {namedCount} Named • {anonCount} Anonymous (
                    {feedbackEntries.length} Total)
                  </span>
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-ccis-ink">
                  Students Feedback &amp; Concern
                </h3>
                <p className="text-xs text-ccis-espresso/75">
                  Review both identified student submissions and
                  privacy-protected anonymous concerns.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackModalOpen(false)}
                className="rounded-xl bg-ccis-cream/60 p-1.5 text-ccis-espresso/75 hover:text-ccis-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-b border-ccis-ink/15 bg-ccis-cream/50 px-5 py-3 sm:px-6">
              {(["All", "Named", "Anonymous"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFeedbackFilter(f)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    feedbackFilter === f
                      ? "bg-ccis-orange text-white"
                      : "border border-ccis-ink/15 bg-ccis-paper text-ccis-espresso hover:bg-ccis-cream/60"
                  }`}
                >
                  {f === "All" ? "All Submissions" : `${f} Only`}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-5 sm:p-6">
              {filteredFeedback.map((item) => (
                <div
                  key={item.id}
                  className={`space-y-2.5 rounded-xl border p-4 ${
                    item.isAnonymous
                      ? "border-ccis-ink/20 bg-ccis-cream/45"
                      : "border-ccis-ink/15 bg-ccis-paper"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-ccis-ink">
                          {item.studentName}
                        </span>
                        {!item.isAnonymous && item.studentName && (
                          <span className="rounded bg-ccis-orange/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ccis-orange">
                            {item.studentName}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-ccis-espresso/60">
                        {item.category} • {item.timestamp}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        item.status === "Resolved"
                          ? "bg-emerald-100 text-emerald-700"
                          : item.status === "Acknowledged"
                            ? "bg-ccis-orange/15 text-ccis-orange"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.status === "Acknowledged" && (
                        <Eye className="h-3 w-3" />
                      )}
                      {item.status === "Resolved" && (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {item.status}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-ccis-ink sm:text-sm">
                      {item.subject}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-ccis-espresso">
                      {item.message}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ccis-ink/10 pt-2">
                    <span className="font-mono text-[10px] text-ccis-espresso/60">
                      {item.id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {item.status === "Pending Review" && (
                        <button
                          type="button"
                          onClick={() => {
                            setFeedbackEntries((prev) =>
                              prev.map((f) =>
                                f.id === item.id
                                  ? { ...f, status: "Acknowledged" }
                                  : f
                              )
                            );
                            saveFeedbackStatus(item.id, "Acknowledged");
                            showToast(`Feedback ${item.id} marked as Acknowledged`);
                          }}
                          className="rounded-lg bg-ccis-orange/10 px-2.5 py-1 text-[11px] font-semibold text-ccis-orange hover:bg-ccis-orange/15"
                        >
                          Acknowledge
                        </button>
                      )}
                      {item.status !== "Resolved" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setFeedbackEntries((prev) =>
                              prev.map((f) =>
                                f.id === item.id
                                  ? { ...f, status: "Resolved" }
                                  : f
                              )
                            );
                            saveFeedbackStatus(item.id, "Resolved");
                            showToast(`Feedback ${item.id} marked as Resolved`);
                          }}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          Mark Resolved
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-emerald-600">
                          Completed
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Upcoming Events Manager */}
      {eventsModalOpen && (
        <div className="fixed inset-0 z-[100] !mt-0 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-ccis-ink/15 bg-ccis-paper shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-ccis-ink/15 p-5 sm:p-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-emerald-200/70 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    LSG Event Schedule
                  </span>
                  <span className="text-xs font-semibold text-ccis-espresso/75">
                    {events.length} Scheduled
                  </span>
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-ccis-ink">
                  Upcoming LSG Events
                </h3>
                <p className="text-xs text-ccis-espresso/75">
                  View scheduled council assemblies and manually add new
                  upcoming events for CCIS students.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEventsModalOpen(false)}
                className="rounded-xl bg-ccis-cream/60 p-1.5 text-ccis-espresso/75 hover:text-ccis-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-5 sm:p-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <h4 className="font-display text-xs font-bold uppercase tracking-wider text-ccis-espresso/75">
                  Scheduled Events
                </h4>
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="space-y-2 rounded-xl border border-ccis-ink/15 bg-ccis-paper p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md border border-emerald-200/60 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            {ev.category}
                          </span>
                          <span className="rounded-md bg-ccis-cream/60 px-2 py-0.5 text-[10px] font-semibold text-ccis-espresso">
                            {ev.audience}
                          </span>
                        </div>
                        <h5 className="text-xs font-bold text-ccis-ink sm:text-sm">
                          {ev.title}
                        </h5>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEvents((prev) =>
                            prev.filter((e) => e.id !== ev.id)
                          );
                          showToast("Upcoming event removed");
                        }}
                        className="rounded-lg p-1.5 text-ccis-espresso/60 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-ccis-orange">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {ev.dateDisplay} •{" "}
                        {ev.timeDisplay}
                      </span>
                      <span className="inline-flex items-center gap-1 text-ccis-espresso/75">
                        <MapPin className="h-3 w-3 text-rose-500" /> {ev.venue}
                      </span>
                    </div>
                    {ev.description && (
                      <p className="text-xs text-ccis-espresso/75">{ev.description}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-3 self-start rounded-2xl border border-ccis-ink/15 bg-ccis-cream/60 p-4 lg:col-span-5">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                    <CalendarPlus className="h-4 w-4" />
                  </div>
                  <h4 className="font-display text-sm font-bold text-ccis-ink">
                    + Add Upcoming Event
                  </h4>
                </div>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    placeholder="Event Title *"
                    className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-paper px-3 py-1.5 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={newEventDate}
                      onChange={(e) => setNewEventDate(e.target.value)}
                      className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-paper px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="time"
                      value={newEventTime}
                      onChange={(e) => setNewEventTime(e.target.value)}
                      className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-paper px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    value={newEventVenue}
                    onChange={(e) => setNewEventVenue(e.target.value)}
                    placeholder="Venue / Location *"
                    className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-paper px-3 py-1.5 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newEventCategory}
                      onChange={(e) => setNewEventCategory(e.target.value)}
                      className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-paper px-2.5 py-1.5 text-xs"
                    >
                      <option value="General Assembly">General Assembly</option>
                      <option value="Townhall">Townhall</option>
                      <option value="Workshop">Workshop</option>
                      <option value="Welfare Drive">Welfare Drive</option>
                    </select>
                    <select
                      value={newEventAudience}
                      onChange={(e) => setNewEventAudience(e.target.value)}
                      className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-paper px-2.5 py-1.5 text-xs"
                    >
                      <option value="All CCIS">All CCIS</option>
                      <option value="BSCS">BSCS</option>
                      <option value="BSIT">BSIT</option>
                      <option value="BSIS">BSIS</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={newEventDesc}
                    onChange={(e) => setNewEventDesc(e.target.value)}
                    placeholder="Short description..."
                    className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-paper px-3 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={addEventManually}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>Save Upcoming Event</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: New Announcement */}
      {annModalOpen && (
        <div className="fixed inset-0 z-[100] !mt-0 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                Publish Official LSG Hub Bulletin
              </h3>
              <button
                type="button"
                onClick={() => setAnnModalOpen(false)}
                className="text-ccis-espresso/60 hover:text-ccis-espresso"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Bulletin Title"
                className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 text-xs"
              />
              <textarea
                rows={3}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Message summary..."
                className="w-full rounded-xl border border-ccis-ink/15 bg-ccis-cream/40 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") {
                    setEventImageUrl(reader.result);
                  }
                };
                reader.readAsDataURL(file);
              }}
              className="w-full rounded-xl border border-ccis-ink/20 bg-ccis-cream/40 px-3 py-2 text-xs text-ccis-ink"
            />
            <button
              type="button"
              onClick={async () => {
                if (!annTitle.trim() || (!annBody.trim() && !eventImageUrl)) {
                  showToast("Please enter a title and image or summary");
                  return;
                }
                await toastNotify.promise(
                  new Promise<void>((resolve, reject) => {
                    try {
                      if (eventImageUrl) {
                        const existing = loadCustomEventSlides();
                        const next = [
                          {
                            id: `custom-${Date.now()}`,
                            src: eventImageUrl,
                            tag: "CCIS HIGHLIGHT",
                            title: annTitle.trim(),
                            subtitle:
                              annBody.trim() ||
                              "Uploaded by CCISLSG Admin for the Overview Recent Events showcase.",
                            dateLabel: "2026",
                          },
                          ...existing,
                        ];
                        window.localStorage.setItem(
                          RECENT_EVENTS_STORAGE_KEY,
                          JSON.stringify(next)
                        );
                        window.dispatchEvent(
                          new Event(RECENT_EVENTS_UPDATED_EVENT)
                        );
                      }
                      resolve();
                    } catch (err) {
                      reject(err);
                    }
                  }),
                  {
                    loading: "Publishing event…",
                    success: "Event published to Overview.",
                    error: "Image is too large for browser storage.",
                  }
                );
                setAnnTitle("");
                setAnnBody("");
                setEventImageUrl(null);
                setAnnModalOpen(false);
              }}
              className="w-full rounded-xl bg-ccis-orange py-2.5 text-xs font-semibold text-white hover:bg-ccis-orange/90"
            >
              Publish to Student Hub
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Event QR Check-In */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-[100] !mt-0 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-ccis-ink/15 bg-ccis-paper p-6 text-center shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                LSG Event QR Check-In
              </span>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="text-ccis-espresso/60 hover:text-ccis-espresso"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-ccis-espresso/75">
              CCIS Townhall &amp; Final Clearance Assembly • Auditorium
            </p>
            <div className="relative mx-auto flex h-44 w-44 items-center justify-center overflow-hidden rounded-2xl border-2 border-indigo-500/60 bg-slate-900">
              <QrCode className="h-24 w-24 text-white/25" />
              <span className="absolute bottom-2 font-mono text-[10px] text-emerald-300">
                READY TO SCAN PASS
              </span>
            </div>
            <div className="rounded-xl bg-ccis-cream/40 p-2.5 text-xs text-ccis-espresso">
              Checked in today:{" "}
              <strong className="text-ccis-orange">{qrCheckInTotal}</strong>{" "}
              constituents
            </div>
            <button
              type="button"
              onClick={() => {
                setQrCheckInTotal((c) => c + 1);
                showToast("Pass verified! Attendance logged.");
              }}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Simulate Student Pass Scan
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-ccis-ink/15 bg-ccis-paper px-4 py-3 text-xs font-semibold text-ccis-ink shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
