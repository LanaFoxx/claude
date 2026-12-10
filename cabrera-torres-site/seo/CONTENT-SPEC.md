# Cabrera Torres Law — SEO page content spec

Each page is ONE JSON file: `seo/content/<n>-<slug>.json` (e.g. `01-car-accident-lawyer.json`, slug = URL without slashes, `es-` prefix for Spanish).
The page plan (keyword, related terms, intent, purpose, links) is in `seo/page-plan.json`. Follow it exactly.

## JSON shape
```json
{
  "n": 1,
  "url": "/car-accident-lawyer/",
  "lang": "en",                      // "es" for Spanish pages
  "focusKeyword": "car accident lawyer Gwinnett County",
  "seoTitle": "...",                 // <= 60 characters, primary keyword near the start, ends with "| Cabrera Torres Law" only if it fits
  "metaDescription": "...",          // 140-155 characters, includes keyword + a reason to call
  "eyebrow": "Car Accident Lawyer",  // 2-5 words, shown small above the H1
  "h1": "...",                       // contains the primary keyword naturally; Title Case; NOT all caps
  "intro": ["paragraph", "paragraph"],   // 2 short paragraphs (40-70 words each); first sentence answers the search
  "sections": [
    { "h2": "...", "paragraphs": ["..."], "bullets": ["..."], "subsections": [{ "h3": "...", "paragraphs": ["..."] }] }
  ],                                  // 4-6 sections; bullets/subsections optional
  "faqs": [{ "q": "...", "a": "..." }],   // 4-6 real questions people search; answers 40-90 words
  "results": ["$1.2M"],              // OPTIONAL: amounts from the approved list below that fit this page; [] if none fit
  "related": ["/truck-accident-lawyer/", "..."],   // 3-5 internal URLs from the plan's "links"
  "ctaHeading": "...",               // short, e.g. "Talk to a Gwinnett car accident lawyer today"
  "ctaText": "..."                   // 1-2 sentences
}
```
Plain text only in strings (no HTML, no markdown). Body length: 800-1,100 words per page (intro + sections + FAQ answers).

## Voice
- Warm, direct, confident; written for an injured person or their family, not for lawyers. Short sentences, second person ("you").
- Brand line used sparingly: "There's strength in your story." Firm positioning: bilingual (English/Spanish), Gwinnett roots, trial-ready preparation, personal attention.
- Spanish pages: natural Latin American Spanish, formal "usted", written natively (not a translation). Tagline in Spanish: "Hay fuerza en tu historia."

## Firm facts you may use (nothing else about the firm)
- Cabrera Torres Law Firm · 1770 Indian Trail Lilburn Rd NW, Suite 350, Norcross, GA 30093 · 770-777-HURT
- Founder & Managing Attorney Jennifer Cabrera-Torres, Esq.: born in Atlanta, raised in Gwinnett County by immigrant parents; 20 years in personal injury law (before becoming an attorney she was a personal injury trial paralegal); fluent in English and Spanish; Member, Million Dollar Advocates Forum.
- Free, confidential case review. Fee wording (use exactly when fees come up): "Attorney fees are contingent on recovery; case expenses are addressed separately under our written fee agreement."
- Calls answered 24/7; home visits available.
- Approved case results (use ONLY these, with their real case type; always follow with "Prior results do not guarantee a similar outcome."):
  $1.2M truck collision (shoulder surgery) · $550K tractor-trailer turned into client's lane at a Gwinnett intersection · $500K highway rear-end crash (cervical disc replacement) · $495K driver failed to yield turning left (ACL tear) · $490K multi-vehicle crash (spine surgery) · $425K head-on crash by drunk driver · $278K driver failed to yield, totaled vehicle · $275K slip and fall at a national retail chain (surgery) · $250K slip and fall at an international hotel chain (faulty plumbing) · $245K hit-and-run by a drunk driver who fled · $230K products liability, industrial equipment manufacturer.

## Georgia law you may rely on (state it generally; cite the code section only where noted)
- Deadline: generally 2 years from the injury for personal injury (O.C.G.A. § 9-3-33); 4 years for property damage. A minor's deadline is generally paused until age 18. Claims against a city, county or the state may require a written notice much sooner (as little as 6 months for a city). Always say "exceptions apply, call early".
- Partial fault: Georgia's modified comparative negligence (O.C.G.A. § 51-12-33): recovery is reduced by your share of fault and barred if you are 50% or more at fault.
- Wrongful death: the claim belongs first to the surviving spouse and children, then parents, then the estate; it seeks the "full value of the life" of the person who died; the estate can separately recover medical and funeral expenses and pain and suffering before death.
- Dog bites (O.C.G.A. § 51-2-7): an owner can be liable when the dog was dangerous or vicious and the owner was careless in managing it or let it run loose; breaking a local leash law can show this.
- Uninsured/underinsured motorist (UM/UIM): insurers must offer UM; Georgia policies can be "added on" (stacks on top of the at-fault driver's coverage) or "reduced by"; UM can apply in hit-and-runs.
- Bicycles: drivers must leave at least 3 feet when passing a cyclist where practicable.
- Hit-and-run: drivers involved in a crash must stop and help; a fleeing driver can still be identified, and UM coverage can pay when they are not.
- Drunk driving: punitive damages are not capped in Georgia when the at-fault driver was under the influence.
- Trucks: federal FMCSA rules (hours of service, driver qualification, maintenance, cargo securement) apply; electronic logging devices and "black box" data must be preserved quickly; the trucking company, broker, loader or maintenance shop may share responsibility.
- Rideshare: Uber and Lyft carry up to $1 million in liability coverage while a driver is on a trip; coverage is lower when the app is on but no ride is accepted.
- Motorcycles: Georgia requires helmets for all riders.
- Premises: owners must use ordinary care to keep premises safe for invitees; evidence such as surveillance video disappears quickly.

## Hard rules (attorney advertising)
- No guarantees or promises of outcomes, amounts or timelines. No "best", "top", "#1", "expert", "specialist" or "specialized". No invented statistics, rankings, reviews, awards or case results.
- No invented local facts. City pages may use only well-known, verifiable facts: major roads and interstates, the city's general location in Gwinnett, that the Gwinnett County courthouse (Gwinnett Justice and Administration Center) is in Lawrenceville, nearby landmarks everyone knows (e.g. Mall of Georgia in Buford, Gas South District in Duluth). No crash counts, populations, or named intersections claimed as "most dangerous".
- Each city page must be substantially different from the others (different local roads, scenarios, sections and FAQs) — never a template with the name swapped.
- Don't promise anything about case expenses beyond the exact fee wording above.
- Avoid legal advice phrasing; say "generally" and invite a free consultation.
