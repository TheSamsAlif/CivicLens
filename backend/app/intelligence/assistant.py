from typing import Dict, List, Literal


Language = Literal["en", "bn"]

KNOWLEDGE_BASE: List[Dict[str, object]] = [
    {
        "topic": "how_to_report",
        "keywords": [
            "report", "submit", "problem", "issue", "photo", "how",
            "রিপোর্ট", "জমা", "সমস্যা", "ছবি", "কিভাবে", "কীভাবে",
        ],
        "answer_en": (
            "To report a civic issue: (1) Sign in and open 'Report a Problem', "
            "(2) Enter a title, choose a category, and describe the issue in Bangla or English, "
            "(3) Optionally attach a JPEG/PNG/WebP photo (max 10 MB), "
            "(4) Click the Dhaka map to pin the location or grant permission for 'Use My Location', "
            "(5) Review your report and click Submit. You will receive a unique tracking code."
        ),
        "answer_bn": (
            "নাগরিক সমস্যা রিপোর্ট করতে: (১) লগ ইন করে 'সমস্যা রিপোর্ট করুন' পাতায় যান, "
            "(২) শিরোনাম, বিভাগ এবং বাংলা বা ইংরেজিতে বিবরণ লিখুন, "
            "(৩) চাইলে একটি JPEG/PNG/WebP ছবি সংযুক্ত করুন (সর্বোচ্চ ১০ মেগাবাইট), "
            "(৪) ম্যাপে ক্লিক করে অথবা অনুমতি দিয়ে 'আমার অবস্থান ব্যবহার করুন' চেপে অবস্থান নির্বাচন করুন, "
            "(৫) তথ্য পর্যালোচনা করে জমা দিন। আপনি একটি ইউনিক ট্র্যাকিং কোড পাবেন।"
        ),
        "source": "CivicLens Documentation — Citizen Reporting Guide",
    },
    {
        "topic": "categories",
        "keywords": [
            "category", "categories", "pothole", "garbage", "waterlogging", "streetlight", "traffic", "choose",
            "বিভাগ", "গর্ত", "আবর্জনা", "ময়লা", "জলাবদ্ধতা", "স্ট্রিটলাইট", "যানজট", "রাস্তা",
        ],
        "answer_en": (
            "CivicLens Phase 1 supports 5 issue categories: "
            "(1) Potholes & Road Damage — craters, cracks, open manholes; "
            "(2) Garbage Accumulation — overflowing bins or uncollected waste piles; "
            "(3) Waterlogging — blocked drains and flooded intersections; "
            "(4) Broken Streetlights — unlit or damaged lamp poles; "
            "(5) Traffic Obstruction — debris or illegal bottlenecks blocking lanes/footpaths."
        ),
        "answer_bn": (
            "CivicLens-এর প্রথম ধাপে ৫টি সমস্যা বিভাগ রয়েছে: "
            "(১) রাস্তার গর্ত ও ক্ষতি — বড় গর্ত, ফাটল বা খোলা ম্যানহোল; "
            "(২) আবর্জনা জমে থাকা — উপচে পড়া ডাস্টবিন বা অব্যবস্থাপিত বর্জ্য; "
            "(৩) জলাবদ্ধতা — বন্ধ ড্রেন ও জমে থাকা পানি; "
            "(৪) নষ্ট স্ট্রিটলাইট — অচল বা ভাঙা রাস্তার বাতি; "
            "(৫) যান চলাচলে বাধা — নির্মাণ সামগ্রী বা অবৈধ বাধায় রাস্তা বন্ধ।"
        ),
        "source": "CivicLens Documentation — Supported Issue Categories",
    },
    {
        "topic": "statuses",
        "keywords": [
            "status", "verified", "progress", "resolved", "rejected", "duplicate", "review", "track",
            "অবস্থা", "স্ট্যাটাস", "যাচাই", "সমাধান", "বাতিল", "ডুপ্লিকেট", "ট্র্যাক",
        ],
        "answer_en": (
            "Report statuses follow this workflow: "
            "Submitted → Under Review → Verified → In Progress → Resolved. "
            "Administrators may also mark a report as Rejected (with an explanation) "
            "or Duplicate (linked to the primary report ID). You can inspect the full history on your Issue Details page."
        ),
        "answer_bn": (
            "রিপোর্টের অবস্থা এই ধাপগুলো অনুসরণ করে: "
            "জমা দেওয়া (Submitted) → পর্যালোচনাধীন (Under Review) → যাচাইকৃত (Verified) → চলমান (In Progress) → সমাধানকৃত (Resolved)। "
            "প্রশাসক প্রয়োজনে কারণ উল্লেখ করে বাতিল (Rejected) বা মূল রিপোর্টের সাথে ডুপ্লিকেট (Duplicate) চিহ্নিত করতে পারেন।"
        ),
        "source": "CivicLens Documentation — Issue Status Workflow",
    },
    {
        "topic": "privacy",
        "keywords": [
            "privacy", "gps", "location", "private", "data", "safe", "duplicate",
            "গোপনীয়তা", "অবস্থান", "নিরাপত্তা", "ব্যক্তিগত",
        ],
        "answer_en": (
            "Privacy & GPS policy: Browser geolocation is requested only when you click 'Use My Location'. "
            "Public map markers omit reporter identities (email/phone) and round coordinates (~11m). "
            "Uploaded original photographs are accessible only to the reporter and authorized administrators. "
            "Potential duplicate reports are never merged automatically."
        ),
        "answer_bn": (
            "গোপনীয়তা নীতি: আপনি 'আমার অবস্থান ব্যবহার করুন' বাটনে ক্লিক করলেই কেবল ব্রাউজারের লোকেশন অনুমতি চাওয়া হয়। "
            "পাবলিক ম্যাপে রিপোর্টারের ব্যক্তিগত তথ্য দেখানো হয় না এবং স্থানাঙ্ক প্রায় ১১ মিটার পর্যন্ত রাউন্ড করা হয়। "
            "আপলোড করা মূল ছবি শুধু রিপোর্টার এবং অনুমোদিত প্রশাসক দেখতে পারেন।"
        ),
        "source": "CivicLens Documentation — Privacy & Security Policy",
    },
]


def _detect_language(message: str, preferred: str | None) -> Language:
    if preferred in ("en", "bn"):
        return preferred  # type: ignore[return-value]
    # Detect Bengali Unicode block (U+0980..U+09FF)
    if any("\u0980" <= ch <= "\u09ff" for ch in message):
        return "bn"
    return "en"


def answer_assistant_query(message: str, preferred_language: str | None = None) -> Dict[str, object]:
    """Answer user questions strictly from approved CivicLens documentation."""
    lang = _detect_language(message, preferred_language)
    lower_msg = message.lower()

    best_entry = None
    best_hits = 0
    for entry in KNOWLEDGE_BASE:
        keywords = entry["keywords"]
        hits = sum(1 for kw in keywords if str(kw) in lower_msg)
        if hits > best_hits:
            best_hits = hits
            best_entry = entry

    if best_entry and best_hits > 0:
        answer = best_entry["answer_bn"] if lang == "bn" else best_entry["answer_en"]
        source = str(best_entry["source"])
        topic = str(best_entry["topic"])
        matched = True
    else:
        matched = False
        topic = "general_guidance"
        source = "CivicLens Documentation Index"
        answer = (
            "আমি CivicLens বাংলা/ইংরেজি সহায়ক। আপনি নিচের বিষয়গুলো নিয়ে প্রশ্ন করতে পারেন: "
            "কিভাবে সমস্যা রিপোর্ট করবেন, ৫টি সমস্যা বিভাগ, রিপোর্টের অবস্থা (স্ট্যাটাস), অথবা গোপনীয়তা নীতি।"
            if lang == "bn"
            else "I am the CivicLens bilingual guide. You can ask about: how to report a problem, "
            "the 5 issue categories, report status meanings, or privacy and GPS rules."
        )

    return {
        "language": lang,
        "topic": topic,
        "matched_documentation": matched,
        "answer": answer,
        "source": source,
        "mode": "approved_documentation_kb",
        "disclaimer": (
            "Responses are grounded strictly in approved CivicLens documentation (no external unverified LLM)."
        ),
    }
