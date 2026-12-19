"use client";

import * as React from "react";

export type Locale = "en" | "bn";

const TRANSLATIONS = {
  en: {
    citizenPortal: "Citizen Portal",
    overview: "Overview",
    reportProblem: "Report a Problem",
    myReports: "My Reports",
    notifications: "Notifications",
    profileSettings: "Profile Settings",
    signOut: "Sign Out",
    switchToAdmin: "Switch to Admin View",
    backHome: "Back to Landing Page",
    welcomePrefix: "Welcome back",
    submitNewReport: "Report a Problem",
    totalReports: "My Submitted Reports",
    activeReports: "Active / In Progress",
    resolvedReports: "Resolved Reports",
    unreadAlerts: "Unread Notifications",
    loadingReports: "Loading your reports from backend...",
    noReportsTitle: "No reports submitted yet",
    noReportsDesc: "Submit your first Dhaka civic infrastructure report with photo and map location.",
    reportId: "Report ID",
    category: "Category",
    submittedDate: "Submitted",
    location: "Location",
    status: "Status",
    verification: "Verification",
    photoStep: "Photo Evidence",
    detailsStep: "Issue Details",
    locationStep: "Map Location",
    reviewStep: "Review & Submit",
    useMyLocation: "Use My Location",
    geolocationHint: "Click the map to place a pin, or grant browser permission to use your current location.",
    submitReport: "Submit Report",
    submitting: "Submitting report...",
    nextStep: "Continue",
    prevStep: "Back",
  },
  bn: {
    citizenPortal: "নাগরিক পোর্টাল",
    overview: "সংক্ষিপ্ত বিবরণ",
    reportProblem: "সমস্যা রিপোর্ট করুন",
    myReports: "আমার রিপোর্টসমূহ",
    notifications: "নোটিফিকেশন",
    profileSettings: "প্রোফাইল সেটিংস",
    signOut: "লগ আউট",
    switchToAdmin: "অ্যাডমিন ভিউতে যান",
    backHome: "মূল পাতায় ফিরুন",
    welcomePrefix: "স্বাগতম",
    submitNewReport: "নতুন রিপোর্ট করুন",
    totalReports: "আমার মোট রিপোর্ট",
    activeReports: "চলমান রিপোর্ট",
    resolvedReports: "সমাধানকৃত রিপোর্ট",
    unreadAlerts: "অপঠিত নোটিফিকেশন",
    loadingReports: "সার্ভার থেকে আপনার রিপোর্ট লোড হচ্ছে...",
    noReportsTitle: "এখনও কোনো রিপোর্ট জমা দেওয়া হয়নি",
    noReportsDesc: "ছবি ও ম্যাপের অবস্থানসহ আপনার প্রথম ঢাকার নাগরিক সমস্যা রিপোর্ট করুন।",
    reportId: "রিপোর্ট আইডি",
    category: "বিভাগ",
    submittedDate: "জমার তারিখ",
    location: "অবস্থান",
    status: "অবস্থা",
    verification: "যাচাইকরণ",
    photoStep: "সমস্যার ছবি",
    detailsStep: "বিস্তারিত তথ্য",
    locationStep: "ম্যাপ অবস্থান",
    reviewStep: "পর্যালোচনা ও জমা",
    useMyLocation: "আমার অবস্থান ব্যবহার করুন",
    geolocationHint: "ম্যাপে ক্লিক করে পিন বসান অথবা অনুমতি দিয়ে আপনার বর্তমান অবস্থান ব্যবহার করুন।",
    submitReport: "রিপোর্ট জমা দিন",
    submitting: "জমা হচ্ছে...",
    nextStep: "পরবর্তী ধাপ",
    prevStep: "পেছনে",
  },
} as const;

type TranslationKey = keyof (typeof TRANSLATIONS)["en"];

interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = React.createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = React.useState<Locale>(() => {
    if (typeof window === "undefined") return "en";
    const saved = window.localStorage.getItem("civiclens_locale");
    return saved === "bn" || saved === "en" ? saved : "en";
  });

  const setLocale = React.useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem("civiclens_locale", next);
  }, []);

  const toggleLocale = React.useCallback(() => {
    setLocale(locale === "en" ? "bn" : "en");
  }, [locale, setLocale]);

  const t = React.useCallback(
    (key: TranslationKey) => TRANSLATIONS[locale][key] ?? TRANSLATIONS.en[key],
    [locale]
  );

  const value = React.useMemo(
    () => ({ locale, setLocale, toggleLocale, t }),
    [locale, setLocale, toggleLocale, t]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = React.useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }
  return ctx;
}
