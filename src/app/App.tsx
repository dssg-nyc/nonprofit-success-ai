import { useState, useEffect, lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { onAuthChange, fetchRole, signOut, supabase } from "../lib/supabase";
import { motion } from "motion/react";

// Components
import Login from "../components/auth/Login";
import ResetPassword from "../components/auth/ResetPassword";
import {
  admitSignIn,
  cameInAsVolunteer,
  clearLoginIntent,
  forgetDoor,
  readLoginIntent,
  rememberDoor,
  setLoginNotice,
  volunteersEnabled,
  missionPreviewEnabled,
} from "../lib/loginIntent";
import { trainingEnabled, trainingPreviewRole, trainingRoleAfter } from "../lib/trainingGate";
import { pendingTrainingInvite } from "../lib/trainingInvite";
import { feedbackRole, isLearner } from "../lib/feedback";
import SiteHeader from "../components/layout/SiteHeader";
import MarginRain from "../components/layout/MarginRain";
import RevealOnScroll from "../components/layout/RevealOnScroll";
import SiteFooter from "../components/layout/SiteFooter";
import { RouteErrorBoundary } from "../components/RouteErrorBoundary";
import { PageViews } from "../components/PageViews";

import type { AppUser, AppRole } from "../lib/supabase";

// Screens the sign-in page never needs are fetched when first opened, to keep the first load small.
// A signed-in client's screens load on demand, so the sign-in page does not carry the
// lessons, prompts and schemas behind them.
const ClientJourneyPage = lazy(() => import("../components/client/ClientJourneyPage"));
const ClientJourneyStepPage = lazy(() => import("../components/client/ClientJourneyStepPage"));
const ProjectBrief = lazy(() => import("../components/client/ProjectBrief"));
const MembershipGate = lazy(() => import("../components/learn/membership/MembershipGate"));
const MonthlyFeedback = lazy(() => import("../components/feedback/MonthlyFeedback"));
const JoinInvite = lazy(() => import("../components/volunteer/JoinInvite"));
const VolunteerHome = lazy(() => import("../components/volunteer/VolunteerHome"));
const TrainingWorkspace = lazy(() => import("../components/training/TrainingWorkspace"));
const JoinTraining = lazy(() => import("../components/training/JoinTraining"));
const MissionPreview = lazy(() => import("../components/mission/MissionPreview"));
const Dashboard = lazy(() => import("../components/dashboard/Dashboard"));
const BusinessPortal = lazy(() => import("../components/business/BusinessPortal"));
const LearnHub = lazy(() => import("../components/learn/LearnHub"));
const LessonPage = lazy(() => import("../components/learn/LessonPage"));
const PromptLibrary = lazy(() => import("../components/learn/PromptLibrary"));
const CertificatePage = lazy(() => import("../components/learn/CertificatePage"));
const ImpactPage = lazy(() => import("../components/learn/ImpactPage"));
const AdminReview = lazy(() => import("../components/admin/AdminReview"));
const ArchitectAssessment = lazy(() => import("../components/architect/ArchitectAssessment"));
const ArchitectPlan = lazy(() => import("../components/architect/ArchitectPlan"));
const OngoingProjects = lazy(() => import("../components/architect/OngoingProjects"));

export default function App() {
  return (
    <BrowserRouter>
      <PageViews />
      <Portal />
    </BrowserRouter>
  );
}

function Portal() {
  const { pathname, search } = useLocation();
  const [user, setUser] = useState<AppUser | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  // True until Supabase reports the restored session (or its absence). Routing before then
  // would bounce a signed-in user on a page reload to /login.
  const [loading, setLoading] = useState(true);
  // "fellow", "associate", "ended", "unknown" if it could not be read, or null for anyone never enrolled (#124).
  const [trainingRole, setTrainingRole] = useState<string | null>(null);

  // True when the role lookup itself failed. The signed-in user is kept, but no role is
  // guessed: a failed lookup read as "not admin" would silently show staff the partner view.
  const [roleFailed, setRoleFailed] = useState(false);

  // Bumped by "Try again": the listener below subscribes again, which re-reads the session.
  const [roleAttempt, setRoleAttempt] = useState(0);

  useEffect(() => {
    // One sign-in arrives as several events. Once an account is refused, the rest of its events
    // must not let it in by another door while the sign-out is still on its way.
    let refused: string | null = null;
    // Whose training role we hold. A lookup that fails later keeps it.
    let known: { uid: string; role: string | null } | null = null;
    const unsubscribe = onAuthChange(async (u) => {
      // The Google redirect lands here with a session. Check the tab the person chose
      // against the profile role before letting the session in. The initial callback has
      // no session, so the intent is kept until a session actually arrives.
      if (u) {
        // Read before the wait, so that every event of this sign-in sees the same tab.
        const intent = readLoginIntent();
        if (!intent && refused === u.uid) return;
        const result = await fetchRole();
        if (result.status === "error") {
          // The login intent is kept so a retry is checked the same way.
          setUser(u);
          setRole(null);
          setRoleFailed(true);
          setLoading(false);
          return;
        }
        const nextRole = result.role;
        const verdict = admitSignIn(intent, nextRole, u.email);
        if (!verdict.allowed) {
          if (refused === u.uid && !readLoginIntent()) return;
          refused = u.uid;
          clearLoginIntent();
          setLoginNotice(verdict.notice ?? "Sign-in was refused.", intent ?? undefined);
          void signOut();
          setUser(null);
          setRole(null);
          setRoleFailed(false);
          setLoading(false);
          return;
        }
        clearLoginIntent();
        rememberDoor(u.uid, intent);
        if (trainingEnabled()) {
          const before = known?.uid === u.uid ? known.role : null;
          let found = trainingRoleAfter(await supabase.rpc("my_training_role"), before);
          if (found === "unknown") found = trainingRoleAfter(await supabase.rpc("my_training_role"), before);
          known = { uid: u.uid, role: found };
          setTrainingRole(found);
        }
        setUser(u);
        setRole(nextRole);
        setRoleFailed(false);
      } else {
        setUser(null);
        setRole(null);
        setRoleFailed(false);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [roleAttempt]);

  const retryRole = () => {
    setLoading(true);
    setRoleAttempt((n) => n + 1);
  };

  const handleLogout = () => {
    forgetDoor();
    setUser(null);
    setRole(null);
    setTrainingRole(null);
    setRoleFailed(false);
    void signOut();
  };

  const isAdmin = role === "admin";
  // Only a session Supabase issued through Google counts as Google-verified.
  const isGoogle = user?.provider === "google";
  // Staff land on the partner portfolio; a nonprofit client lands on its own journey.
  // Staff who pick the Volunteers tab see the volunteer home too, so they can try it.
  const isVolunteer = volunteersEnabled() && !!user && cameInAsVolunteer(user.uid);
  const inTraining = trainingRole === "fellow" || trainingRole === "associate";
  const home = trainingEnabled() && pendingTrainingInvite() ? "/training/join" : trainingRole === "ended" && !isAdmin ? "/training" : inTraining && !isAdmin ? "/training" : isVolunteer ? "/volunteer" : isAdmin ? "/dashboard" : "/journey";

  // Development and the test site only: sample data for a role, never a real one.
  const preview = pathname.startsWith("/training") ? trainingPreviewRole(search, isAdmin || undefined) : null;
  const learner = preview ?? (inTraining && !isAdmin ? trainingRole : null);
  const feedbackAs = feedbackRole(role, isVolunteer, trainingRole);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-base">
        <motion.div
          animate={{ scale: [1, 1.1, 1], rotate: [0, 90, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="w-12 h-12 bg-dssg-blue rounded-xl"
        />
      </div>
    );
  }

  if (roleFailed && user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-bg-base px-6 text-center">
        <h1 className="text-xl font-display font-bold text-dssg-blue">We could not check your account</h1>
        <p className="max-w-md text-sm text-slate-500">
          Your sign-in worked, but loading your role failed. Check your connection and try again.
        </p>
        <div className="flex gap-3">
          <button
            onClick={retryRole}
            className="bg-slate-900 text-white font-bold px-6 py-2 rounded-xl hover:bg-slate-800 transition-all"
          >
            Try again
          </button>
          <button
            onClick={handleLogout}
            className="border border-slate-200 text-slate-600 font-bold px-6 py-2 rounded-xl hover:bg-slate-50 transition-all"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <MarginRain />
      <RevealOnScroll />
      <SiteHeader
        user={user}
        isAdmin={isAdmin}
        isVolunteer={isVolunteer}
        isGoogle={isGoogle}
        training={learner && !isAdmin && { label: learner === "fellow" ? "Fellow" : "Associate", home: preview ? `/training?preview=${preview}` : "/training" }}
        onLogout={handleLogout}
      />
      <main className="flex-grow">
        {/* Not for staff previews of the training path, or anyone we cannot label (#157). */}
        {user && feedbackAs && !preview && (
          <Suspense fallback={null}>
            <MonthlyFeedback key={user.uid} uid={user.uid} role={feedbackAs} learner={isLearner(role, trainingRole)} />
          </Suspense>
        )}
        {/* A screen that throws, or whose file is gone after a deploy, shows a message here
            and leaves the header and footer in place (#145). */}
        <RouteErrorBoundary resetKey={pathname}>
        <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
        <Routes>
          <Route
            path="/login"
            element={
              user ? <Navigate to={home} /> : <Login />
            }
          />
          {/* Test site only (#108): a walkthrough of the mission, with nothing saved. */}
          <Route path="/mission-preview" element={missionPreviewEnabled() ? <MissionPreview /> : <Navigate to="/" replace />} />
          {/* Outside the user check: the reset link arrives with a recovery session. */}
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/dashboard"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAdmin ? (
                <Dashboard />
              ) : (
                // The portfolio overview is a staff screen. A client's home is its journey.
                <Navigate to={home} replace />
              )
            }
          />
          <Route
            path="/journey"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAdmin ? (
                <ClientJourneyPage userId={user.uid} />
              ) : (
                <ClientJourneyPage userId={user.uid} />
              )
            }
          />
          {/* Training path (#124): see trainingGate for where it is switched on. */}
          <Route path="/training/join" element={trainingEnabled() ? <JoinTraining uid={user?.uid ?? null} /> : <Navigate to="/" replace />} />
          <Route
            path="/training/:section?"
            element={
              preview ? (
                <TrainingWorkspace key={preview} userId={user?.uid ?? "preview"} preview={preview} />
              ) : !user ? (
                <Navigate to="/login" />
              ) : isAdmin ? (
                // Staff are not enrolled, so their tab opens the sample views.
                <Navigate to="/training?preview=fellow" replace />
              ) : inTraining || trainingRole === "unknown" ? (
                // Unknown: the workspace asks again, and offers a retry if it cannot load.
                <TrainingWorkspace userId={user.uid} preview={null} />
              ) : trainingRole === "ended" ? (
                <JoinTraining uid={user.uid} ended />
              ) : (
                <Navigate to={home} replace />
              )
            }
          />
          {/* Volunteers (#108): hidden unless the flag is on. */}
          <Route
            path="/volunteer"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : volunteersEnabled() ? (
                <VolunteerHome />
              ) : (
                <Navigate to={home} replace />
              )
            }
          />
          <Route
            path="/join/:code"
            element={volunteersEnabled() ? <JoinInvite uid={user?.uid ?? null} /> : <Navigate to="/" replace />}
          />
          {/* Learning Hub (#82): the prompt library is free to every signed-in member. */}
          <Route
            path="/learn"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAdmin ? (
                <PromptLibrary />
              ) : (
                <PromptLibrary />
              )
            }
          />
          {/* Lessons, badges, certificates: available with membership (0011_learning_membership). */}
          <Route
            path="/learn/lessons"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAdmin ? (
                <LearnHub userId={user.uid} isStaff />
              ) : (
                <LearnHub userId={user.uid} />
              )
            }
          />
          {/* Staff only: aggregates under 0010_learning_impact's staff read policy. */}
          <Route
            path="/learn/impact"
            element={!user ? <Navigate to="/login" /> : isAdmin ? <ImpactPage /> : <Navigate to="/learn" />}
          />
          <Route path="/learn/templates" element={<Navigate to="/learn" replace />} />
          <Route
            path="/learn/certificate/:trackId"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAdmin ? (
                <MembershipGate userId={user.uid} isStaff><CertificatePage userId={user.uid} defaultName={user.displayName} /></MembershipGate>
              ) : (
                <MembershipGate userId={user.uid}><CertificatePage userId={user.uid} defaultName={user.displayName} /></MembershipGate>
              )
            }
          />
          <Route
            path="/learn/:trackId/:lessonId"
            element={
              !user ? (
                <Navigate to="/login" />
              ) : isAdmin ? (
                <MembershipGate userId={user.uid} isStaff><LessonPage userId={user.uid} /></MembershipGate>
              ) : (
                <MembershipGate userId={user.uid}><LessonPage userId={user.uid} /></MembershipGate>
              )
            }
          />
          <Route
            path="/journey/brief"
            element={user ? <ProjectBrief userId={user.uid} /> : <Navigate to="/login" />}
          />
          <Route
            path="/journey/:stepSlug"
            element={
              user ? (
                <ClientJourneyStepPage userId={user.uid} />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route path="/onboarding" element={<Navigate to="/journey" replace />} />
          <Route
            path="/business/:id"
            element={
              user ? (
                <BusinessPortal isAdmin={isAdmin} />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route path="/apply" element={<Navigate to="/journey" replace />} />
          <Route
            path="/admin/:section?"
            element={
              user && isAdmin ? (
                <AdminReview />
              ) : (
                <Navigate to={user ? "/dashboard" : "/login"} />
              )
            }
          />
          <Route path="/scout/review" element={<Navigate to="/admin" replace />} />
          <Route path="/scout/decisions" element={<Navigate to="/admin" replace />} />
          <Route
            path="/projects"
            element={user && isAdmin ? <OngoingProjects /> : <Navigate to={user ? "/dashboard" : "/login"} />}
          />
          <Route
            path="/architect/assess/:intakeId"
            element={
              user && isAdmin ? (
                <ArchitectAssessment />
              ) : (
                <Navigate to={user ? "/dashboard" : "/login"} />
              )
            }
          />
          <Route
            path="/architect/plan/:intakeId"
            element={
              user && isAdmin ? (
                <ArchitectPlan />
              ) : (
                <Navigate to={user ? "/dashboard" : "/login"} />
              )
            }
          />
          <Route
            path="/"
            element={<Navigate to={user ? home : "/login"} />}
          />
          {/* An address that matches nothing would otherwise show an empty page. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        </RouteErrorBoundary>
      </main>

      <SiteFooter />
    </div>
  );
}
