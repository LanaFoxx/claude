# Rules for new Moodle courses (learn.cataxcourses.com)

Apply these to every **new** course. Existing courses (20 Hour, 5 Hour, 60 Hour, 15 Hour) are left as they are
(owner's decision, Dec 3 2026).

1. **CTEC ID & PTIN first.** The course starts with the "Enter Your CTEC ID and PTIN" feedback form. Every section
   after it — PDF, lessons/quizzes, and the certificate section — has the restriction *"Activity completion: Enter
   Your CTEC ID and PTIN must be marked complete"*. Nothing can be opened, and no certificate issued, until the form
   is submitted.
   - Tool: `blocks/ctc_student/indiv.php?do=gate&id=COURSEID&sesskey=…` shows what would change; add `&apply=1` to
     save. `do=ungate&id=…&sections=…` removes it again.
2. **Course completion** = the CTEC ID form + every quiz (all required). The certificate section also requires every
   quiz passed. So certificate ⇔ 100% complete.
3. **Own PDF and certificate** with the course name, hours, CTEC course number and IRS course number
   (`moodle/indiv/make3h.py`, `moodle/indiv/makecert.py` are the templates).
4. **Manual enrolment** must exist on the course (the store's enrollment script uses it).
5. **CTEC reporting:** add `COURSEID=CTEC-NUMBER` to Site admin → Local plugins → CTEC completion reporting →
   Courses to report.
6. **Store link:** the WooCommerce product → Moodle course link lives in `wpqt_wootomoodle` (the Enroll Course
   plugin's own Add/Delete buttons return HTTP 500). Change it with `/wp-admin/?ctc_cfg=map_show` then
   `?ctc_cfg=map_set&product=ID&course=ID&_wpnonce=…` (CTC Plugin Audit snippet). Link first, then set the product
   in stock.
7. Test: open the course as a student would — before the form only the form is available; after it the lessons; after
   all quizzes the certificate; course shows 100%.

## Interactive videos (H5P)
- Every interactive video ends with exactly one submit screen, placed 3 seconds before the end of the video, so every
  video shows the "Submit Answers" button and the score summary.
- No question may sit after the submit screen (or past the end of the video): students could never reach it.
- To check or fix a course: read each video's length, then POST `ends` = {"cmid": length-3} to
  `blocks/ctc_student/indiv.php?do=ivend` (preview), then again with `apply=1`. Done for courses 38, 42, 45, 59, 67, 68
  on 2026-12-23, so next year's copies of these courses inherit it.
