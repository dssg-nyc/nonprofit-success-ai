import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { onAuthChange, fetchRole, signOut } from "../lib/supabase";
import { motion } from "motion/react";

// Components
import Login from "../components/auth/Login";
import ResetPassword from "../components/auth/ResetPassword";
import { admitSignIn, clearLoginIntent, readLoginIntent, setLoginNotice } from "../lib/loginIntent";
import Dashboard from "../components/dashboard/Dashboard";
import BusinessPortal from "../components/business/BusinessPortal";
import ClientJourneyPage from "../components/client/ClientJourneyPage";
import ClientJourneyStepPage from "../components/client/ClientJourneyStepPage";
import LearnHub from "../components/learn/LearnHub";
import LessonPage from "../components/learn/LessonPage";
import PromptLibrary from "../components/learn/PromptLibrary";
import MembershipGate from "../components/learn/membership/MembershipGate";
import CertificatePage from "../components/learn/CertificatePage";
import ImpactPage from "../components/learn/ImpactPage";
import ScoutIntakeForm from "../components/scout/ScoutIntakeForm";
import AdminReview from "../components/admin/AdminReview";
import ArchitectAssessment from "../components/architect/ArchitectAssessment";
import ArchitectPlan from "../components/architect/ArchitectPlan";
import OngoingProjects from "../components/architect/OngoingProjects";
import FirstTimeIntakeGate from "../components/onboarding/FirstTimeIntakeGate";
import NonprofitValidationGate from "../components/onboarding/NonprofitValidationGate";
import SiteHeader from "../components/layout/SiteHeader";
import SiteFooter from "../components/layout/SiteFooter";

import type { AppUser, AppRole } from "../lib/supabase";

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  // True until Supabase reports the restored session (or its absence). Routing before then
  // would bounce a signed-in user on a page reload to /login.
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthChange(async (u) => {
      // The Google redirect lands here with a session. Check the tab the person chose
      // against the profile role before letting the session in. The initial callback has
      // no session, so the intent is kept until a session actually arrives.
      if (u) {
        const nextRole = await fetchRole();
        const verdict = admitSignIn(readLoginIntent(), nextRole, u.email);
        clearLoginIntent();
        if (!verdict.allowed) {
          setLoginNotice(verdict.notice ?? "Sign-in was refused.");
          void signOut();
          setUser(null);
          setRole(null);
          setLoading(false);
          return;
        }
        setUser(u);
        setRole(nextRole);
      } else {
        setUser(null);
        setRole(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleLogout = () => {
    setUser(null);
    setRole(null);
    void signOut();
  };

  const isAdmin = role === "admin";
  // Only a session Supabase issued through Google counts as Google-verified.
  const isGoogle = user?.provider === "google";
  // Staff land on the partner portfolio; a nonprofit client lands on its own journey.
  const home = isAdmin ? "/dashboard" : "/journey";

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

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <SiteHeader
          user={user}
          isAdmin={isAdmin}
          isGoogle={isGoogle}
          onLogout={handleLogout}
        />
        <main className="flex-grow">
          <Routes>
            <Route
              path="/login"
              element={
                user ? <Navigate to={home} /> : <Login />
              }
            />
            {/* Outside the user check: the reset link arrives with a recovery session. */}
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route
              path="/dashboard"
              element={
                !user ? (
                  <Navigate to="/login" />
                ) : isAdmin ? (
                  // Staff are not applicants: the 501(c)(3) check is the IRS registry block on
                  // each application in Admin Review, filed server-side with the Scout intake.
                  <Dashboard />
                ) : (
                  // The portfolio overview is a staff screen. A client's home is its journey.
                  <Navigate to="/journey" replace />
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
                  <FirstTimeIntakeGate user={user}>
                    <ClientJourneyPage userId={user.uid} />
                  </FirstTimeIntakeGate>
                )
              }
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
                  <FirstTimeIntakeGate user={user}>
                    <PromptLibrary />
                  </FirstTimeIntakeGate>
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
                  <FirstTimeIntakeGate user={user}>
                    <LearnHub userId={user.uid} />
                  </FirstTimeIntakeGate>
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
                  <FirstTimeIntakeGate user={user}>
                    <MembershipGate userId={user.uid}><CertificatePage userId={user.uid} defaultName={user.displayName} /></MembershipGate>
                  </FirstTimeIntakeGate>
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
                  <FirstTimeIntakeGate user={user}>
                    <MembershipGate userId={user.uid}><LessonPage userId={user.uid} /></MembershipGate>
                  </FirstTimeIntakeGate>
                )
              }
            />
            <Route
              path="/journey/:stepSlug"
              element={
                user ? (
                  <ClientJourneyStepPage />
                ) : (
                  <Navigate to="/login" />
                )
              }
            />
            <Route
              path="/onboarding"
              element={
                user ? (
                  <NonprofitValidationGate
                    user={user}
                    onComplete={() => {
                      window.location.href = home;
                    }}
                  />
                ) : (
                  <Navigate to="/login" />
                )
              }
            />
            <Route
              path="/business/:id"
              element={
                user ? (
                  <BusinessPortal />
                ) : (
                  <Navigate to="/login" />
                )
              }
            />
            <Route
              path="/apply"
              element={<ScoutIntakeForm />}
            />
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
            {/* Pre-2026-10-13 bookmarks: the two Scout screens are now tabs of Admin Review. */}
            <Route path="/scout/review" element={<Navigate to="/admin/applications" replace />} />
            <Route path="/scout/decisions" element={<Navigate to="/admin/applications" replace />} />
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
          </Routes>
        </main>

        <SiteFooter />
      </div>
    </BrowserRouter>
  );
}
