import { useEffect, useState } from "react";
import {
  Bell,
  BookOpen,
  CalendarCheck,
  MailCheck,
  MessageSquare,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { Button, Modal, cn } from "./ui";
import Logo from "./Logo";

const GUIDES = {
  admin: {
    label: "Organizer / Admin",
    shortLabel: "Organizer",
    icon: ShieldCheck,
    tone: "from-indigo-500 to-violet-600",
    intro: "Everything from creating an expo to checking the final numbers.",
    steps: [
      {
        title: "Create & publish an expo",
        text: "Open Expos → Create expo. Add a title, theme, venue, dates and upload a cover image, then set status to published.",
      },
      {
        title: "Build the floor plan",
        text: "Open the expo → Floor plan tab. Generate booths, click a booth and assign an approved exhibitor or release it.",
      },
      {
        title: "Review exhibitor applications",
        text: "Applications tab → Review → Approve or Reject with a note. Approved exhibitors can reserve a booth and are notified instantly.",
      },
      {
        title: "Manage the schedule",
        text: "Schedule tab → Add session with speaker, stage, capacity and timings. Attendees who registered for the expo can book it.",
      },
      {
        title: "Keep the community trusted",
        text: "Users tab shows who is verified or blocked. Resend verification emails, manually verify someone, block abusive accounts or delete them.",
      },
      {
        title: "Reply to messages & feedback",
        text: "Use Messages for direct chats and Feedback to respond and mark issues as resolved.",
      },
      {
        title: "Track performance",
        text: "The Dashboard (7–365 day range, CSV export) and each expo's Analytics tab show registrations, booth occupancy and top sessions.",
      },
    ],
  },
  exhibitor: {
    label: "Exhibitor",
    shortLabel: "Exhibitor",
    icon: Store,
    tone: "from-sky-500 to-blue-600",
    intro: "Verify your email, apply for expos, get a booth and tell people what you make.",
    steps: [
      {
        title: "Verify your email address",
        text: "After signing up, open the verification link we emailed you (valid 24 hours). You can only log in once your email is verified — resend it from the Register or Login page if needed.",
      },
      {
        title: "Apply to exhibit",
        text: "Browse Expos → open an expo → Apply to exhibit with your company name, description, products, website and optional supporting documents (PDF/DOC/images). Wait for organizer approval.",
      },
      {
        title: "Reserve your booth",
        text: "Once approved, open the expo's Floor plan tab, click an available booth and hit Reserve this booth. You can update booth details or release it any time while the expo is active.",
      },
      {
        title: "Complete your company profile",
        text: "Go to My Profile to upload your company logo and update description, products & services, website and staff. Edit booth details from your Dashboard.",
      },
      {
        title: "Connect with attendees",
        text: "Attendees can message you from your profile or the expo. Reply from Messages and keep an eye on the notification bell.",
      },
      {
        title: "Share feedback",
        text: "Use Feedback to report issues or suggest improvements. Organizer replies arrive as notifications.",
      },
    ],
  },
  attendee: {
    label: "Attendee",
    shortLabel: "Attendee",
    icon: Users,
    tone: "from-emerald-500 to-teal-600",
    intro: "Verify your email, find expos, book sessions and plan your visit.",
    steps: [
      {
        title: "Verify your email address",
        text: "After signing up, open the verification link sent to your inbox (valid 24 hours). Login is unlocked as soon as your email is verified — you can resend the link any time.",
      },
      {
        title: "Register for an expo",
        text: "Browse Expos → open a published or ongoing expo → Register for expo. Registered expos appear on your Dashboard.",
      },
      {
        title: "Book & bookmark sessions",
        text: "Inside an expo's Schedule tab, book the sessions you want to attend or bookmark them to decide later. Booking requires expo registration, an active expo and a session that has not ended yet.",
      },
      {
        title: "Plan your day",
        text: "My Schedule lists your booked and bookmarked sessions. Add a session to your phone calendar (.ics) or export all upcoming sessions.",
      },
      {
        title: "Discover exhibitors",
        text: "Open Exhibitors to search and filter companies by expo, category or product, view their profiles and message them directly.",
      },
      {
        title: "Chat & feedback",
        text: "Messages keeps all your conversations in one inbox — start new chats from the directory, see read receipts and load older history. Feedback is for questions or problems.",
      },
      {
        title: "Stay in the loop",
        text: "The bell icon collects real-time notifications — bookings, replies and updates — saved to your account, while toasts pop up instantly.",
      },
    ],
  },
};

const ROLE_ORDER = ["admin", "exhibitor", "attendee"];

export default function GuideModal({ open, onClose, role = "attendee" }) {
  const [activeRole, setActiveRole] = useState(role);

  useEffect(() => {
    if (open) setActiveRole(role);
  }, [open, role]);

  const guide = GUIDES[activeRole] || GUIDES.attendee;
  const Icon = guide.icon;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="How to use EventSphere"
      maxWidth="max-w-2xl"
      footer={
        <>
          <span className="mr-auto hidden items-center gap-1.5 text-[11px] text-slate-400 sm:inline-flex">
            <BookOpen size={13} /> Full guide: EventSphere-User-Guide.txt
          </span>
          <Button onClick={onClose} size="sm">
            Got it
          </Button>
        </>
      }
    >
      <div className="mb-4 flex items-center gap-3">
        <Logo size={38} />
        <div className="leading-tight">
          <p className="text-sm font-bold text-slate-900">EventSphere</p>
          <p className="text-[11px] text-slate-500">Quick start guide by role</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
        {ROLE_ORDER.map((r) => {
          const g = GUIDES[r];
          const RoleIcon = g.icon;
          const active = activeRole === r;
          return (
            <button
              key={r}
              type="button"
              onClick={() => setActiveRole(r)}
              className={cn(
                "inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold transition sm:px-3 sm:text-sm",
                active
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <RoleIcon size={15} />
              {g.shortLabel}
              {r === role && (
                <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-600">
                  You
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex items-start gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${guide.tone} text-white shadow-lg`}
        >
          <Icon size={22} />
        </div>
        <div>
          <h4 className="text-base font-bold text-slate-900">{guide.label} quick start</h4>
          <p className="mt-0.5 text-sm text-slate-500">{guide.intro}</p>
        </div>
      </div>

      <ol className="mt-5 space-y-3">
        {guide.steps.map((step, i) => (
          <li
            key={step.title}
            className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-indigo-600 ring-1 ring-inset ring-indigo-100">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">{step.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 sm:text-[13px]">
                {step.text}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl bg-indigo-50/70 px-3.5 py-2.5 text-[11px] font-medium text-indigo-700">
        <span className="inline-flex items-center gap-1.5">
          <MailCheck size={13} /> Verify your email before your first login
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Bell size={13} /> Notifications stay saved to your account
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare size={13} /> Messages update without a refresh
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarCheck size={13} /> Export sessions to your calendar
        </span>
      </div>
    </Modal>
  );
}
