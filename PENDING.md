# Approved but not built (as of 2026-12-19 22:30)

Apply with the NEXT build the parent requests. Do not build for this alone.

1. Weeks 1-2 note text -> replace with exactly:
   «الصورة دي توضيحية للطريق من التلقيح للانغراس، مش شكل الجنين في الأسبوع ده. العد بيبدأ من أول الدورة، والحمل نفسه بيبدأ في الأسبوع ٣.»
   Location: assets/app/index.html, the `stagenote` string in viewWeek (currently
   «العد بيبدأ من أول الدورة، والحمل نفسه بيبدأ في الأسبوع ٣.»), still weeks 1-2 only.
   Test T5f asserts the old text -> update its `want` string to match.

2. Week 4 stays as is (٢ مم + بذرة خشخاش, from the NHS dataset). Do NOT blank it.
   Weeks 1-3 stay empty ("لسه مفيش قياس" / "بداية الحمل").

Current built version: v7 (APK id 1PG1kM8ps-_8XhMZcrwb7BRISUETy3T7z, source 16hycdFm-p1Gp6Hj6uCdVxqKoga81ndIv), 38/38 tests.
