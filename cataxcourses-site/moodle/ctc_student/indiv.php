<?php
// Site admin: individual courses split from the 20 Hour course.
// RULE for every new course (see moodle/COURSE-RULES.md): every section after "Enter Your CTEC ID and PTIN" waits for
// that form, and course completion includes it, so no certificate is issued before the CTEC ID / PTIN is entered.
// Existing courses (20 Hour, 5 Hour, 60 Hour, 15 Hour) are left as they are.
//   ?do=inspect&id=38   read-only: sections, activities (completion + availability), course completion criteria,
//                       certificate elements, course files. Plain text.
//   ?do=build3h (POST, sesskey; files pdf + cert)  create "Federal Tax Law Updates - 3 Hours | 2026 Updated" from the
//                       20 Hour course (id 38): CTEC ID step, PDF, the Tax Law Updates section (2 videos, 2 quizzes),
//                       certificate / evaluation / next steps. New PDF and certificate image, completion = CTEC ID +
//                       both quizzes, certificate after both quizzes passed, CTEC reporting 6280-CE-00006.
require_once(__DIR__ . '/../../config.php');
require_login();
if (!is_siteadmin()) { throw new moodle_exception('nopermissions', 'error', '', 'site admin'); }
header('Content-Type: text/plain; charset=utf-8');
global $DB, $CFG;
$do = optional_param('do', 'inspect', PARAM_ALPHANUM);
$id = optional_param('id', 38, PARAM_INT);

if ($do === 'inspect') {
    $course = get_course($id);
    echo "COURSE $id: {$course->fullname} | short {$course->shortname} | cat {$course->category} | visible {$course->visible} | completion {$course->enablecompletion} | format {$course->format}\n";
    $modinfo = get_fast_modinfo($course);
    foreach ($modinfo->get_section_info_all() as $s) {
        echo "\n[section {$s->section} id {$s->id}] " . get_section_name($course, $s) . ($s->availability ? "  AVAIL " . $s->availability : '') . "\n";
        foreach ($modinfo->sections[$s->section] ?? [] as $cmid) {
            $cm = $modinfo->get_cm($cmid);
            echo "   cm {$cm->id} {$cm->modname}#{$cm->instance} \"{$cm->name}\" vis {$cm->visible} completion {$cm->completion}"
                . ($cm->completiongradeitemnumber !== null ? " grade" : '') . ($cm->completionview ? " view" : '')
                . ($cm->availability ? "\n       AVAIL " . $cm->availability : '') . "\n";
            if ($cm->modname === 'quiz') {
                $q = $DB->get_record('quiz', ['id' => $cm->instance], 'grade, sumgrades, attempts, completionpass, timelimit');
                $gi = $DB->get_record('grade_items', ['itemtype' => 'mod', 'itemmodule' => 'quiz', 'iteminstance' => $cm->instance], 'gradepass, grademax');
                echo "       quiz grade {$q->grade} pass " . ($gi ? $gi->gradepass : '?') . " completionpass {$q->completionpass} attempts {$q->attempts} slots " . $DB->count_records('quiz_slots', ['quizid' => $cm->instance]) . "\n";
            }
            if ($cm->modname === 'resource') {
                $ctx = context_module::instance($cm->id);
                foreach (get_file_storage()->get_area_files($ctx->id, 'mod_resource', 'content', 0, 'id', false) as $f) {
                    echo "       file " . $f->get_filename() . ' ' . $f->get_filesize() . " bytes  " . moodle_url::make_pluginfile_url($ctx->id, 'mod_resource', 'content', 0, $f->get_filepath(), $f->get_filename())->out(false) . "\n";
                }
            }
            if ($cm->modname === 'customcert') {
                $cc = $DB->get_record('customcert', ['id' => $cm->instance]);
                echo "       customcert template {$cc->templateid} requiredtime {$cc->requiredtime}\n";
                foreach ($DB->get_records_sql('SELECT e.id, e.name, e.element, e.data FROM {customcert_elements} e JOIN {customcert_pages} p ON p.id = e.pageid WHERE p.templateid = ? ORDER BY p.sequence, e.sequence', [$cc->templateid]) as $e) {
                    echo "         el {$e->id} {$e->element} \"{$e->name}\": " . substr(str_replace("\n", ' ', strip_tags((string) $e->data)), 0, 160) . "\n";
                }
            }
        }
    }
    echo "\nCOURSE COMPLETION CRITERIA\n";
    foreach ($DB->get_records('course_completion_criteria', ['course' => $id]) as $c) {
        echo "  type {$c->criteriatype} module {$c->module} cm {$c->moduleinstance}\n";
    }
    foreach ($DB->get_records('course_completion_aggr_methd', ['course' => $id]) as $a) echo "  aggr criteriatype {$a->criteriatype} method {$a->method}\n";
    $enrol = $DB->get_records('enrol', ['courseid' => $id], '', 'id, enrol, status');
    echo "\nENROL METHODS: " . implode(', ', array_map(function ($e) { return $e->enrol . ($e->status ? '(off)' : ''); }, $enrol)) . "\n";
    echo "QUESTION CATEGORY in course ctx: " . $DB->count_records('question_categories', ['contextid' => context_course::instance($id)->id]) . "\n";
}

if ($do === 'build3h') {
    require_sesskey();
    require_once($CFG->dirroot . '/course/lib.php');
    require_once($CFG->dirroot . '/backup/util/includes/backup_includes.php');
    require_once($CFG->dirroot . '/backup/util/includes/restore_includes.php');
    require_once($CFG->libdir . '/completionlib.php');
    core_php_time_limit::raise(1800);
    raise_memory_limit(MEMORY_HUGE);
    $SRC = 38;
    $NAME = 'Federal Tax Law Updates - 3 Hours | 2026 Updated';
    $CTEC = '6280-CE-00006';
    $keepcm = [688, 720, 704, 705, 706, 707, 710, 711, 712];     // CTEC ID, PDF, updates videos+quizzes, cert, evaluation, next steps
    $keepsec = [243, 244, 247, 249];
    if ($DB->record_exists('course', ['shortname' => $NAME])) { echo "A course named '$NAME' already exists; nothing done.\n"; die; }
    if (empty($_FILES['pdf']['tmp_name']) || empty($_FILES['cert']['tmp_name'])) { echo "Missing pdf / cert upload.\n"; die; }

    // 1. New course.
    $src = get_course($SRC);
    $course = create_course((object) ['fullname' => $NAME, 'shortname' => $NAME, 'category' => $src->category, 'format' => 'topics',
        'enablecompletion' => 1, 'visible' => 1, 'numsections' => 4, 'summary' => '', 'summaryformat' => FORMAT_HTML, 'startdate' => time(), 'showgrades' => 1]);
    echo "1. course {$course->id} created\n";

    // 2. Import the chosen sections/activities from the 20 Hour course.
    $bc = new backup_controller(backup::TYPE_1COURSE, $SRC, backup::FORMAT_MOODLE, backup::INTERACTIVE_YES, backup::MODE_IMPORT, $USER->id);
    $plan = $bc->get_plan();
    foreach ($plan->get_tasks() as $task) {
        foreach ($task->get_settings() as $setting) {
            $n = $setting->get_name();
            if (preg_match('/^section_(\d+)_included$/', $n, $m)) { $setting->set_value(in_array((int) $m[1], $keepsec)); }
            else if (preg_match('/^[a-z0-9]+_(\d+)_included$/', $n, $m) && $task instanceof backup_activity_task) { $setting->set_value(in_array((int) $m[1], $keepcm)); }
        }
    }
    $bc->finish_ui();
    $bc->execute_plan();
    $backupid = $bc->get_backupid();
    $bc->destroy();
    $rc = new restore_controller($backupid, $course->id, backup::INTERACTIVE_NO, backup::MODE_IMPORT, $USER->id, backup::TARGET_EXISTING_DELETING);
    $rc->execute_precheck();
    $rc->execute_plan();
    $rc->destroy();
    echo "2. imported\n";

    // 3. Find the new activities.
    rebuild_course_cache($course->id, true);
    $modinfo = get_fast_modinfo($course->id);
    $cms = [];
    foreach ($modinfo->get_cms() as $cm) { $cms[] = $cm; echo "   cm {$cm->id} {$cm->modname} '{$cm->name}' section {$cm->sectionnum}\n"; }
    $by = function ($mod, $re) use ($cms) { foreach ($cms as $cm) { if ($cm->modname === $mod && preg_match($re, $cm->name)) { return $cm; } } return null; };
    $feedback = $by('feedback', '/CTEC ID/i');
    $pdf = $by('resource', '/PDF/i');
    $q1 = $by('quiz', '/^1\./');
    $q2 = $by('quiz', '/^2\./');
    $cert = $by('customcert', '/Certificate/i');
    if (!$feedback || !$pdf || !$q1 || !$q2 || !$cert) { echo "Missing an activity after import; stopping (course {$course->id} left for inspection).\n"; die; }

    // 4. Sections: drop the empty ones (restored sections keep the 20 Hour course's numbering), then name them by
    //    what they hold; the certificate section unlocks after both quizzes are passed.
    $course = get_course($course->id);
    foreach (array_reverse($DB->get_records('course_sections', ['course' => $course->id], 'section')) as $sec) {
        if ((int) $sec->section > 0 && trim((string) $sec->sequence) === '') { course_delete_section($course, (int) $sec->section, true); }
    }
    rebuild_course_cache($course->id, true);
    $modinfo = get_fast_modinfo($course->id);
    $secof = function ($cm) use ($modinfo) { return $modinfo->get_cm($cm->id)->get_section_info(); };
    $plan4 = [[$feedback, 'Federal Tax Law Updates - 3 Hours (2026)', null], [$pdf, 'Course PDF Download', null],
        [$q1, 'Federal Tax Law Updates - 3 Hours', json_encode(['op' => '&', 'c' => [['type' => 'completion', 'cm' => (int) $feedback->id, 'e' => 1]], 'showc' => [true]])],
        [$cert, 'Certificates, Your Next Steps, and Student Evaluation Form',
            json_encode(['op' => '&', 'c' => [['type' => 'completion', 'cm' => (int) $q1->id, 'e' => 2], ['type' => 'completion', 'cm' => (int) $q2->id, 'e' => 2], ['type' => 'completion', 'cm' => (int) $feedback->id, 'e' => 1]], 'showc' => [true, true, true]])]];
    foreach ($plan4 as [$cm, $name, $avail]) {
        $sec = $secof($cm);
        $upd = (object) ['id' => $sec->id, 'name' => $name];
        if ($avail) { $upd->availability = $avail; }
        $DB->update_record('course_sections', $upd);
        echo "   section {$sec->section}: $name" . ($avail ? ' (unlocks after both quizzes)' : '') . "\n";
    }
    rebuild_course_cache($course->id, true);
    echo "4. sections set\n";

    // 5. PDF.
    $fs = get_file_storage();
    $pctx = context_module::instance($pdf->id);
    $fs->delete_area_files($pctx->id, 'mod_resource', 'content');
    $fs->create_file_from_pathname(['contextid' => $pctx->id, 'component' => 'mod_resource', 'filearea' => 'content', 'itemid' => 0, 'filepath' => '/',
        'filename' => 'Federal Tax Law Updates - 3 Hours (2026).pdf'], $_FILES['pdf']['tmp_name']);
    $DB->set_field('resource', 'name', 'Federal Tax Law Updates - 3 Hours PDF (2026 Updated) Click here for download', ['id' => $pdf->instance]);
    $DB->set_field('resource', 'revision', $DB->get_field('resource', 'revision', ['id' => $pdf->instance]) + 1, ['id' => $pdf->instance]);
    echo "5. PDF replaced\n";

    // 6. Certificate.
    $cc = $DB->get_record('customcert', ['id' => $cert->instance]);
    $DB->set_field('customcert', 'name', 'CTEC 3 Hour Federal Tax Law Updates Certificate of Completion', ['id' => $cc->id]);
    $DB->set_field('customcert_templates', 'name', 'CTEC 3 Hour Federal Tax Law Updates Certificate of Completion', ['id' => $cc->templateid]);
    $cctx = context_module::instance($cert->id);
    $fname = 'Federal Tax Law Updates 3 Hour Cert 2026.png';
    $fs->delete_area_files($cctx->id, 'mod_customcert', 'image');
    $fs->create_file_from_pathname(['contextid' => $cctx->id, 'component' => 'mod_customcert', 'filearea' => 'image', 'itemid' => 0, 'filepath' => '/', 'filename' => $fname], $_FILES['cert']['tmp_name']);
    foreach ($DB->get_records_sql('SELECT e.* FROM {customcert_elements} e JOIN {customcert_pages} p ON p.id = e.pageid WHERE p.templateid = ? AND e.element = ?', [$cc->templateid, 'bgimage']) as $el) {
        $data = json_decode($el->data, true) ?: [];
        $data['contextid'] = $cctx->id; $data['filearea'] = 'image'; $data['itemid'] = 0; $data['filepath'] = '/'; $data['filename'] = $fname;
        $DB->set_field('customcert_elements', 'data', json_encode($data), ['id' => $el->id]);
    }
    echo "6. certificate image + name set\n";

    // 7. Course completion: CTEC ID form + both quizzes, all required.
    $DB->delete_records('course_completion_criteria', ['course' => $course->id]);
    $DB->delete_records('course_completion_aggr_methd', ['course' => $course->id]);
    foreach ([[$feedback, 'feedback'], [$q1, 'quiz'], [$q2, 'quiz']] as [$cm, $mod]) {
        $DB->insert_record('course_completion_criteria', (object) ['course' => $course->id, 'criteriatype' => COMPLETION_CRITERIA_TYPE_ACTIVITY, 'module' => $mod, 'moduleinstance' => $cm->id]);
    }
    foreach ([null, COMPLETION_CRITERIA_TYPE_ACTIVITY] as $t) {
        $DB->insert_record('course_completion_aggr_methd', (object) ['course' => $course->id, 'criteriatype' => $t, 'method' => COMPLETION_AGGREGATION_ALL, 'value' => null]);
    }
    echo "7. completion criteria set\n";

    // 8. CTEC reporting.
    $map = trim((string) get_config('local_ctecreport', 'coursemap'));
    if (strpos($map, $course->id . '=') === false) { set_config('coursemap', $map . "\n" . $course->id . '=' . $CTEC, 'local_ctecreport'); }
    echo "8. CTEC reporting: {$course->id}={$CTEC}\n";
    rebuild_course_cache($course->id, true);
    echo "DONE course {$course->id}: " . (new moodle_url('/course/view.php', ['id' => $course->id]))->out(false) . "\n";
}

// ?do=enrol&id=N (sesskey): add the manual enrolment method the store's enrollment script uses (if missing).
if ($do === 'enrol') {
    require_sesskey();
    $course = get_course($id);
    if ($DB->record_exists('enrol', ['courseid' => $id, 'enrol' => 'manual'])) { echo "manual enrolment already there\n"; }
    else { $iid = enrol_get_plugin('manual')->add_default_instance($course); echo "manual enrolment added (instance $iid)\n"; }
    foreach ($DB->get_records('enrol', ['courseid' => $id]) as $e) echo "  {$e->enrol} status {$e->status} role {$e->roleid}\n";
}
// ?do=lesson&id=N: read-only text of the lessons in course N.
if ($do === 'lesson') {
    foreach ($DB->get_records('lesson', ['course' => $id]) as $l) {
        echo "LESSON {$l->id} {$l->name}\n";
        foreach ($DB->get_records('lesson_pages', ['lessonid' => $l->id], 'id') as $pg) echo "  -- {$pg->title}\n  " . trim(preg_replace('/\s+/', ' ', html_to_text($pg->contents, 0, false))) . "\n";
    }
}

// ?do=gate&id=N (sesskey; &apply=1 to save): every section after the "Enter Your CTEC ID and PTIN" form waits for that
// form to be submitted (added to the section's existing conditions). Without &apply only reports what would change.
// Also lists enrolled students: form submitted, quizzes passed, certificate issued, course complete.
if ($do === 'gate') {
    require_sesskey();
    $apply = optional_param('apply', 0, PARAM_INT);
    $course = get_course($id);
    $modinfo = get_fast_modinfo($course);
    $form = null;
    foreach ($modinfo->get_cms() as $cm) { if ($cm->modname === 'feedback' && stripos($cm->name, 'CTEC ID') !== false) { $form = $cm; break; } }
    if (!$form) { echo "No CTEC ID form in course $id\n"; die; }
    $formsec = $form->sectionnum;
    foreach ($modinfo->get_section_info_all() as $sec) {
        if ($sec->section <= $formsec) { continue; }
        $tree = $sec->availability ? json_decode($sec->availability, true) : null;
        if (!$tree || ($tree['op'] ?? '&') !== '&') { $tree = ['op' => '&', 'c' => $tree ? [$tree] : [], 'showc' => $tree ? [true] : []]; }
        $has = false;
        foreach ($tree['c'] as $c) { if (($c['type'] ?? '') === 'completion' && (int) ($c['cm'] ?? 0) === (int) $form->id) { $has = true; } }
        $name = get_section_name($course, $sec);
        if ($has) { echo "section {$sec->section} '$name': already waits for the form\n"; continue; }
        $tree['c'][] = ['type' => 'completion', 'cm' => (int) $form->id, 'e' => 1];
        $tree['showc'] = array_pad($tree['showc'] ?? [], count($tree['c']), true);
        echo "section {$sec->section} '$name': " . ($apply ? 'now waits' : 'would wait') . " for the form  " . json_encode($tree) . "\n";
        if ($apply) { $DB->set_field('course_sections', 'availability', json_encode($tree), ['id' => $sec->id]); }
    }
    if ($apply) { rebuild_course_cache($id, true); }
    echo "\nSTUDENTS\n";
    $quizzes = array_filter($modinfo->get_cms(), function ($cm) { return $cm->modname === 'quiz'; });
    $cert = null; foreach ($modinfo->get_cms() as $cm) { if ($cm->modname === 'customcert') { $cert = $cm; } }
    $users = $DB->get_records_sql('SELECT DISTINCT u.id, u.firstname, u.lastname FROM {user_enrolments} ue JOIN {enrol} e ON e.id = ue.enrolid JOIN {user} u ON u.id = ue.userid WHERE e.courseid = ? AND u.deleted = 0', [$id]);
    foreach ($users as $u) {
        $st = function ($cm) use ($u) { return (int) $GLOBALS['DB']->get_field('course_modules_completion', 'completionstate', ['coursemoduleid' => $cm->id, 'userid' => $u->id]); };
        $qs = implode(',', array_map($st, $quizzes));
        $issued = $cert ? $DB->record_exists('customcert_issues', ['customcertid' => $cert->instance, 'userid' => $u->id]) : false;
        $done = $DB->get_field('course_completions', 'timecompleted', ['course' => $id, 'userid' => $u->id]);
        echo "  user {$u->id} {$u->firstname} {$u->lastname}: form " . $st($form) . " quizzes [$qs] certificate " . ($issued ? 'issued' : 'no') . " course " . ($done ? 'complete' : 'not complete') . "\n";
    }
}

// ?do=ungate&id=N&sections=2,3 (sesskey): undo do=gate on the listed sections — removes only the "CTEC ID form
// submitted" condition, everything else in the section's conditions stays.
if ($do === 'ungate') {
    require_sesskey();
    $list = array_filter(array_map('intval', explode(',', optional_param('sections', '', PARAM_SEQUENCE))));
    $course = get_course($id);
    $modinfo = get_fast_modinfo($course);
    $form = null;
    foreach ($modinfo->get_cms() as $cm) { if ($cm->modname === 'feedback' && stripos($cm->name, 'CTEC ID') !== false) { $form = $cm; break; } }
    foreach ($modinfo->get_section_info_all() as $sec) {
        if (!in_array((int) $sec->section, $list, true) || !$form || !$sec->availability) { continue; }
        $tree = json_decode($sec->availability, true);
        $keep = []; $show = [];
        foreach ($tree['c'] as $i => $c) {
            if (($c['type'] ?? '') === 'completion' && (int) ($c['cm'] ?? 0) === (int) $form->id) { continue; }
            $keep[] = $c; $show[] = $tree['showc'][$i] ?? true;
        }
        $tree['c'] = $keep; $tree['showc'] = $show;
        $DB->set_field('course_sections', 'availability', json_encode($tree), ['id' => $sec->id]);
        echo "section {$sec->section} '" . get_section_name($course, $sec) . "': form condition removed -> " . json_encode($tree) . "\n";
    }
    rebuild_course_cache($id, true);
}

// ?do=hvpinfo&cm=690&quiz=691 : read-only — the interactive video's library + JSON, available H5P library versions,
// the quiz's settings and review options, and the mod_hvp / mod_quiz versions.
if ($do === 'hvpinfo') {
    $cmid = optional_param('cm', 690, PARAM_INT);
    $qcm = optional_param('quiz', 691, PARAM_INT);
    $cm = get_coursemodule_from_id('hvp', $cmid, 0, false, MUST_EXIST);
    $h = $DB->get_record('hvp', ['id' => $cm->instance]);
    $lib = $DB->get_record('hvp_libraries', ['id' => $h->main_library_id]);
    echo "mod_hvp version " . get_config('mod_hvp', 'version') . " | quiz " . get_config('mod_quiz', 'version') . "\n";
    echo "HVP {$h->id} '{$h->name}' library {$lib->machine_name} {$lib->major_version}.{$lib->minor_version}.{$lib->patch_version}\n";
    foreach (['disable', 'embed_type', 'content_type', 'filtered'] as $f) { if (property_exists($h, $f)) { echo "  $f: " . substr((string) $h->$f, 0, 80) . "\n"; } }
    echo "JSON (" . strlen($h->json_content) . " bytes):\n" . substr($h->json_content, 0, 6000) . "\n";
    echo "\nLIBRARIES\n";
    foreach ($DB->get_records_select('hvp_libraries', "machine_name IN ('H5P.InteractiveVideo','H5P.MultiChoice','H5P.Video','H5P.SingleChoiceSet','H5PEditor.InteractiveVideo')", null, 'machine_name, major_version, minor_version') as $l) {
        echo "  {$l->id} {$l->machine_name} {$l->major_version}.{$l->minor_version}.{$l->patch_version} runnable {$l->runnable}\n";
    }
    $qc = get_coursemodule_from_id('quiz', $qcm, 0, false, MUST_EXIST);
    $q = $DB->get_record('quiz', ['id' => $qc->instance]);
    echo "\nQUIZ {$q->id} '{$q->name}' preferredbehaviour {$q->preferredbehaviour} attempts {$q->attempts} grademethod {$q->grademethod} shuffleanswers {$q->shuffleanswers} questionsperpage {$q->questionsperpage} navmethod {$q->navmethod}\n";
    foreach (['reviewattempt', 'reviewcorrectness', 'reviewmarks', 'reviewspecificfeedback', 'reviewgeneralfeedback', 'reviewrightanswer', 'reviewoverallfeedback'] as $f) echo "  $f {$q->$f}\n";
    foreach ($DB->get_records_sql('SELECT s.slot, q.id, q.qtype, q.name, q.category FROM {quiz_slots} s JOIN {question} q ON q.id = s.questionid WHERE s.quizid = ? ORDER BY s.slot', [$q->id]) as $r) { echo "  slot {$r->slot} q{$r->id} {$r->qtype} cat {$r->category} {$r->name}\n"; if ($r->slot >= 2) { break; } }
}

// ?do=buildrev (POST, sesskey; files lessons = JSON from moodle/rev/parse.py, template = an Interactive Video's
// jsonContent): "CTEC 20 Hour Continuing Education | 2026 Updated (CTEC Reviewer)" = a copy of the 2026 20 Hour
// course (id 38) whose Federal Tax Law section is replaced by the five 2026 lessons (Federal Direct CY2026): interactive
// video (YouTube, 6 required multiple-choice stops, no skipping forward, no solutions) + a 10-question quiz drawn from
// the lesson's pool (70% to pass, unlimited attempts, review shows marks only). Lessons unlock in order; every section
// after the CTEC ID / PTIN form waits for it; course completion = form + all quizzes + the five videos. Not linked to
// the store and not reported to CTEC. The live course is not touched.
if ($do === 'buildrev') {
    require_sesskey();
    require_once($CFG->dirroot . '/course/lib.php');
    require_once($CFG->dirroot . '/backup/util/includes/backup_includes.php');
    require_once($CFG->dirroot . '/backup/util/includes/restore_includes.php');
    require_once($CFG->libdir . '/completionlib.php');
    require_once($CFG->libdir . '/questionlib.php');
    require_once($CFG->dirroot . '/mod/quiz/locallib.php');
    require_once($CFG->dirroot . '/question/engine/bank.php');
    core_php_time_limit::raise(3600);
    raise_memory_limit(MEMORY_HUGE);
    $SRC = 38;
    $NAME = 'CTEC 20 Hour Continuing Education | 2026 Updated (CTEC Reviewer)';
    if ($DB->record_exists('course', ['shortname' => $NAME])) { echo "A course named '$NAME' already exists; nothing done.\n"; die; }
    $lessons = json_decode(file_get_contents($_FILES['lessons']['tmp_name']), true);
    $tpl = json_decode(file_get_contents($_FILES['template']['tmp_name']), true);
    if (count($lessons) !== 5 || empty($tpl['interactiveVideo'])) { echo "Bad input.\n"; die; }

    // 1. Copy the whole 20 Hour course.
    $src = get_course($SRC);
    $course = create_course((object) ['fullname' => $NAME, 'shortname' => $NAME, 'category' => $src->category, 'format' => 'topics',
        'enablecompletion' => 1, 'visible' => 1, 'summary' => '', 'summaryformat' => FORMAT_HTML, 'startdate' => time(), 'showgrades' => 1]);
    $bc = new backup_controller(backup::TYPE_1COURSE, $SRC, backup::FORMAT_MOODLE, backup::INTERACTIVE_YES, backup::MODE_IMPORT, $USER->id);
    $bc->finish_ui(); $bc->execute_plan(); $backupid = $bc->get_backupid(); $bc->destroy();
    $rc = new restore_controller($backupid, $course->id, backup::INTERACTIVE_NO, backup::MODE_IMPORT, $USER->id, backup::TARGET_EXISTING_DELETING);
    $rc->execute_precheck(); $rc->execute_plan(); $rc->destroy();
    if (!$DB->record_exists('enrol', ['courseid' => $course->id, 'enrol' => 'manual'])) { enrol_get_plugin('manual')->add_default_instance($course); }
    rebuild_course_cache($course->id, true);
    echo "1. course {$course->id} copied from course $SRC\n";

    // 2. The federal section's activities, in page order.
    $modinfo = get_fast_modinfo($course->id);
    $fedsec = null;
    foreach ($modinfo->get_section_info_all() as $s) { if (stripos((string) $s->name, 'Federal Tax Law - 10') !== false) { $fedsec = $s; } }
    if (!$fedsec) { echo "Federal section not found; stopping.\n"; die; }
    $videos = []; $quizzes = [];
    foreach ($modinfo->sections[$fedsec->section] as $cmid) { $cm = $modinfo->get_cm($cmid); if ($cm->modname === 'hvp') { $videos[] = $cm; } else if ($cm->modname === 'quiz') { $quizzes[] = $cm; } }
    if (count($videos) !== 6 || count($quizzes) !== 6) { echo "Expected 6 videos + 6 quizzes, found " . count($videos) . '+' . count($quizzes) . "; stopping.\n"; die; }
    course_delete_module($videos[5]->id); course_delete_module($quizzes[5]->id);
    echo "2. old chapter 6 (Recordkeeping) removed from the copy\n";

    $uuid = function () { return sprintf('%04x%04x-%04x-4%03x-%04x-%012x', mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xfff), mt_rand(0x8000, 0xbfff), mt_rand(0, 0xffffffffffff)); };
    $p = function ($t) { return '<p>' . htmlspecialchars($t, ENT_QUOTES, 'UTF-8') . "</p>\n"; };
    $dv = function ($t) { return '<div>' . htmlspecialchars($t, ENT_QUOTES, 'UTF-8') . "</div>\n"; };
    $mcTpl = null;
    foreach ($tpl['interactiveVideo']['assets']['interactions'] as $it) { if (($it['libraryTitle'] ?? '') === 'Multiple Choice') { $mcTpl = $it; break; } }
    $ctx = context_course::instance($course->id);
    $top = question_get_top_category($ctx->id, true);
    $fedcms = [];
    foreach ($lessons as $i => $L) {
        $n = $L['num'];
        // 3a. Interactive video.
        $v = $videos[$i];
        $json = $tpl;
        $json['interactiveVideo']['video']['files'] = [['path' => $L['video'], 'mime' => 'video/YouTube', 'copyright' => ['license' => 'U']]];
        $json['interactiveVideo']['video']['startScreenOptions']['title'] = $L['name'];
        $ints = [];
        foreach ($L['inVideo'] as $q) {
            $it = $mcTpl;
            $it['duration'] = ['from' => $q['time'], 'to' => $q['time'] + 10];
            $it['pause'] = true;
            $it['displayType'] = 'poster';
            $it['adaptivity'] = ['correct' => ['allowOptOut' => false, 'message' => ''], 'wrong' => ['allowOptOut' => false, 'message' => 'Please review the answer feedback and try again.'], 'requireCompletion' => true];
            $it['action']['subContentId'] = $uuid();
            $it['action']['params']['question'] = $p($q['question']);
            $it['action']['params']['answers'] = array_map(function ($a) use ($dv) {
                return ['correct' => (bool) $a['correct'], 'text' => $dv($a['text']), 'tipsAndFeedback' => ['tip' => '', 'chosenFeedback' => $dv($a['feedback']), 'notChosenFeedback' => '']];
            }, $q['answers']);
            $it['action']['params']['behaviour']['enableSolutionsButton'] = false;
            $it['action']['params']['behaviour']['enableRetry'] = true;
            $it['action']['params']['behaviour']['randomAnswers'] = true;
            $it['action']['params']['behaviour']['passPercentage'] = 100;
            $it['action']['metadata'] = ['contentType' => 'Multiple Choice', 'license' => 'U', 'title' => 'Review question'];
            $ints[] = $it;
        }
        $json['interactiveVideo']['assets']['interactions'] = $ints;
        $json['override']['preventSkipping'] = true;
        $json['override']['showSolutionButton'] = 'off';
        $vname = "$n. {$L['name']} - Click Here To Watch Course Webinar";
        $DB->update_record('hvp', (object) ['id' => $v->instance, 'name' => $vname, 'intro' => $p($L['description']), 'introformat' => FORMAT_HTML,
            'json_content' => json_encode($json, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 'filtered' => '', 'timemodified' => time()]);
        $DB->update_record('course_modules', (object) ['id' => $v->id, 'showdescription' => 1, 'completion' => COMPLETION_TRACKING_AUTOMATIC, 'completiongradeitemnumber' => 0, 'completionview' => 0]);
        $DB->set_field('grade_items', 'itemname', $vname, ['itemtype' => 'mod', 'itemmodule' => 'hvp', 'iteminstance' => $v->instance, 'courseid' => $course->id]);

        // 3b. Question category + exam pool.
        $catid = $DB->insert_record('question_categories', (object) ['name' => "Federal Tax Law 2026 - Lesson $n: {$L['name']}", 'contextid' => $ctx->id,
            'info' => '', 'infoformat' => FORMAT_HTML, 'stamp' => make_unique_id_code(), 'parent' => $top->id, 'sortorder' => 999]);
        $qtype = question_bank::get_qtype('multichoice');
        foreach ($L['exam'] as $k => $q) {
            $ed = function ($t) { return ['text' => $t, 'format' => FORMAT_HTML]; };
            $form = (object) ['category' => "$catid,{$ctx->id}", 'name' => "L$n Q" . ($k + 1) . ': ' . core_text::substr($q['question'], 0, 80),
                'questiontext' => $ed($p($q['question'])), 'generalfeedback' => $ed($p($q['explanation'])), 'defaultmark' => 1, 'penalty' => 0.3333333,
                'single' => 1, 'shuffleanswers' => 1, 'answernumbering' => 'abc', 'noanswers' => count($q['answers']), 'shownumcorrect' => 0,
                'answer' => [], 'fraction' => [], 'feedback' => [],
                'correctfeedback' => $ed(''), 'partiallycorrectfeedback' => $ed(''), 'incorrectfeedback' => $ed('')];
            foreach ($q['answers'] as $a) { $form->answer[] = $ed($p($a['text'])); $form->fraction[] = $a['correct'] ? 1.0 : 0.0; $form->feedback[] = $ed(''); }
            $qobj = (object) ['category' => $catid, 'qtype' => 'multichoice', 'createdby' => $USER->id];
            $qtype->save_question($qobj, $form);
        }

        // 3c. Quiz: 10 random questions from the pool, 70% to pass, unlimited attempts, review = marks only.
        $qc = $quizzes[$i];
        $quiz = $DB->get_record('quiz', ['id' => $qc->instance], '*', MUST_EXIST);
        $DB->delete_records('quiz_slot_tags', ['slotid' => 0]);
        foreach ($DB->get_records('quiz_slots', ['quizid' => $quiz->id]) as $slot) { $DB->delete_records('quiz_slot_tags', ['slotid' => $slot->id]); }
        $DB->delete_records('quiz_slots', ['quizid' => $quiz->id]);
        $qname = "$n. {$L['name']} - Quiz";
        $DB->update_record('quiz', (object) ['id' => $quiz->id, 'name' => $qname, 'grade' => 10, 'attempts' => 0, 'preferredbehaviour' => 'deferredfeedback',
            'shuffleanswers' => 1, 'reviewcorrectness' => 0, 'reviewspecificfeedback' => 0, 'reviewgeneralfeedback' => 0, 'reviewrightanswer' => 0, 'timemodified' => time()]);
        $quiz = $DB->get_record('quiz', ['id' => $quiz->id]);
        $quiz->cmid = $qc->id;
        quiz_add_random_questions($quiz, 0, $catid, 10, false);
        quiz_update_sumgrades($quiz);
        $DB->set_field('grade_items', 'itemname', $qname, ['itemtype' => 'mod', 'itemmodule' => 'quiz', 'iteminstance' => $quiz->id, 'courseid' => $course->id]);
        $DB->set_field('grade_items', 'grademax', 10, ['itemtype' => 'mod', 'itemmodule' => 'quiz', 'iteminstance' => $quiz->id, 'courseid' => $course->id]);
        $DB->set_field('grade_items', 'gradepass', 7, ['itemtype' => 'mod', 'itemmodule' => 'quiz', 'iteminstance' => $quiz->id, 'courseid' => $course->id]);
        $DB->update_record('course_modules', (object) ['id' => $qc->id, 'completion' => COMPLETION_TRACKING_AUTOMATIC, 'completiongradeitemnumber' => 0]);
        $DB->set_field('quiz', 'completionpass', 1, ['id' => $quiz->id]);
        $fedcms[] = [$v, $qc];
        echo "3. lesson $n: video + " . count($L['inVideo']) . " stops, quiz with 10 of " . count($L['exam']) . " pool questions\n";
    }

    // 4. Unlock order: video N after quiz N-1 passed; quiz N after video N complete.
    foreach ($fedcms as $i => [$v, $qc]) {
        if ($i > 0) { $DB->set_field('course_modules', 'availability', json_encode(['op' => '&', 'c' => [['type' => 'completion', 'cm' => (int) $fedcms[$i - 1][1]->id, 'e' => COMPLETION_COMPLETE_PASS]], 'showc' => [true]]), ['id' => $v->id]); }
        $DB->set_field('course_modules', 'availability', json_encode(['op' => '&', 'c' => [['type' => 'completion', 'cm' => (int) $v->id, 'e' => COMPLETION_COMPLETE]], 'showc' => [true]]), ['id' => $qc->id]);
    }
    rebuild_course_cache($course->id, true);
    echo "4. lessons unlock in order\n";

    // 5. Sections after the CTEC ID form wait for it; certificate section = form + every quiz passed.
    $modinfo = get_fast_modinfo($course->id);
    $form = null; $cert = null; $allq = []; $allv = [];
    foreach ($modinfo->get_cms() as $cm) {
        if ($cm->modname === 'feedback' && stripos($cm->name, 'CTEC ID') !== false) { $form = $cm; }
        if ($cm->modname === 'customcert') { $cert = $cm; }
        if ($cm->modname === 'quiz') { $allq[] = $cm; }
    }
    foreach ($fedcms as [$v, $qc]) { $allv[] = $v; }
    foreach ($modinfo->get_section_info_all() as $s) {
        if ($s->section <= $form->sectionnum) { continue; }
        if ($cert && (int) $s->section === (int) $cert->sectionnum) {
            $c = array_map(function ($q) { return ['type' => 'completion', 'cm' => (int) $q->id, 'e' => COMPLETION_COMPLETE_PASS]; }, $allq);
            $c[] = ['type' => 'completion', 'cm' => (int) $form->id, 'e' => COMPLETION_COMPLETE];
            $tree = ['op' => '&', 'c' => $c, 'showc' => array_fill(0, count($c), true)];
        } else {
            $tree = $s->availability ? json_decode($s->availability, true) : ['op' => '&', 'c' => [], 'showc' => []];
            $has = false; foreach ($tree['c'] as $c) { if ((int) ($c['cm'] ?? 0) === (int) $form->id) { $has = true; } }
            if (!$has) { $tree['c'][] = ['type' => 'completion', 'cm' => (int) $form->id, 'e' => COMPLETION_COMPLETE]; $tree['showc'] = array_pad($tree['showc'] ?? [], count($tree['c']), true); }
        }
        $DB->set_field('course_sections', 'availability', json_encode($tree), ['id' => $s->id]);
    }
    echo "5. sections wait for the CTEC ID form; certificate after all " . count($allq) . " quizzes\n";

    // 6. Course completion: form + every quiz + the five new videos.
    $DB->delete_records('course_completion_criteria', ['course' => $course->id]);
    $DB->delete_records('course_completion_aggr_methd', ['course' => $course->id]);
    foreach (array_merge([[$form, 'feedback']], array_map(function ($q) { return [$q, 'quiz']; }, $allq), array_map(function ($v) { return [$v, 'hvp']; }, $allv)) as [$cm, $mod]) {
        $DB->insert_record('course_completion_criteria', (object) ['course' => $course->id, 'criteriatype' => COMPLETION_CRITERIA_TYPE_ACTIVITY, 'module' => $mod, 'moduleinstance' => $cm->id]);
    }
    foreach ([null, COMPLETION_CRITERIA_TYPE_ACTIVITY] as $t) { $DB->insert_record('course_completion_aggr_methd', (object) ['course' => $course->id, 'criteriatype' => $t, 'method' => COMPLETION_AGGREGATION_ALL, 'value' => null]); }
    rebuild_course_cache($course->id, true);
    echo "6. completion = CTEC ID form + " . count($allq) . " quizzes + " . count($allv) . " videos\n";
    echo "DONE course {$course->id}: " . (new moodle_url('/course/view.php', ['id' => $course->id]))->out(false) . "\n";
}

// ?do=rmpdf&id=N (sesskey): remove the course PDF and its section from course N (reviewer course only).
if ($do === 'rmpdf') {
    require_sesskey();
    require_once($CFG->dirroot . '/course/lib.php');
    $course = get_course($id);
    if (stripos($course->fullname, 'CTEC Reviewer') === false) { echo "Only for the CTEC Reviewer course.\n"; die; }
    $modinfo = get_fast_modinfo($course);
    foreach ($modinfo->get_cms() as $cm) {
        if ($cm->modname === 'resource') {
            $secnum = $cm->sectionnum; $secname = get_section_name($course, $cm->get_section_info());
            course_delete_module($cm->id);
            echo "removed '{$cm->name}'\n";
            $sec = $DB->get_record('course_sections', ['course' => $id, 'section' => $secnum]);
            if ($sec && trim((string) $sec->sequence) === '' && stripos($secname, 'PDF') !== false) { course_delete_section(get_course($id), $secnum, true); echo "removed empty section '$secname'\n"; }
        }
    }
    rebuild_course_cache($id, true);
}

// ?do=fixq&id=N (POST, sesskey; file fixes = JSON from moodle/rev/fixes.py): update the reviewer course's exam questions.
if ($do === 'fixq') {
    require_sesskey();
    require_once($CFG->libdir . '/questionlib.php');
    $ctx = context_course::instance($id);
    $fixes = json_decode(file_get_contents($_FILES['fixes']['tmp_name']), true);
    $p = function ($t) { return '<p>' . htmlspecialchars($t, ENT_QUOTES, 'UTF-8') . "</p>\n"; };
    foreach ($fixes as $f) {
        $cat = $DB->get_record_select('question_categories', 'contextid = ? AND ' . $DB->sql_like('name', '?'), [$ctx->id, 'Federal Tax Law 2026 - Lesson ' . $f['lesson'] . ':%']);
        $q = $cat ? $DB->get_record_select('question', 'category = ? AND ' . $DB->sql_like('name', '?'), [$cat->id, 'L' . $f['lesson'] . ' Q' . $f['n'] . ':%']) : null;
        if (!$q) { echo "NOT FOUND L{$f['lesson']} Q{$f['n']}\n"; continue; }
        $DB->update_record('question', (object) ['id' => $q->id, 'questiontext' => $p($f['question']), 'generalfeedback' => $p($f['explanation']),
            'name' => 'L' . $f['lesson'] . ' Q' . $f['n'] . ': ' . core_text::substr($f['question'], 0, 80), 'timemodified' => time()]);
        $answers = array_values($DB->get_records('question_answers', ['question' => $q->id], 'id'));
        foreach ($answers as $i => $a) {
            if (!isset($f['answers'][$i])) { continue; }
            $DB->update_record('question_answers', (object) ['id' => $a->id, 'answer' => $p($f['answers'][$i]), 'fraction' => $f['correct'][$i] ? 1.0 : 0.0]);
        }
        if (method_exists('question_bank', 'notify_question_edited')) { question_bank::notify_question_edited($q->id); }
        echo "updated L{$f['lesson']} Q{$f['n']} (question {$q->id}, " . count($answers) . " answers)\n";
    }
}

// ?do=ivend (POST, sesskey; file ends = JSON {"cmid": seconds, ...}; apply=1 to save, otherwise preview only):
// give each interactive video exactly one submit screen, at the given second (the end of that video), so every video
// ends with the submit button and the summary. A question placed at/after the end is moved to 15 s before it.
if ($do === 'ivend') {
    require_sesskey();
    $apply = optional_param('apply', 0, PARAM_INT);
    $ends = json_decode(file_get_contents($_FILES['ends']['tmp_name']), true);
    foreach ($ends as $cmid => $t) {
        $cm = get_coursemodule_from_id('hvp', (int) $cmid, 0, false, MUST_EXIST);
        $h = $DB->get_record('hvp', ['id' => $cm->instance], 'id, json_content', MUST_EXIST);
        $j = json_decode($h->json_content);
        if (!$j || !isset($j->interactiveVideo->assets)) { echo "cm $cmid: not an interactive video, skipped\n"; continue; }
        $t = (int) $t;
        $old = array_map(function ($e) { return (int) round($e->time); }, $j->interactiveVideo->assets->endscreens ?? []);
        $late = 0;
        foreach ($j->interactiveVideo->assets->interactions ?? [] as $i) {
            // A question placed after the end of the video can never be reached: move it to just before the submit screen.
            if (isset($i->duration->from) && $i->duration->from >= $t - 5) {
                $len = max(1, ($i->duration->to ?? $i->duration->from) - $i->duration->from);
                $i->duration->from = $t - 15; $i->duration->to = min($t - 1, $t - 15 + $len); $late++;
            }
        }
        $label = sprintf('%d:%02d:%02d Submit screen', intdiv($t, 3600), intdiv($t % 3600, 60), $t % 60);
        $j->interactiveVideo->assets->endscreens = [(object) ['time' => $t, 'label' => $label]];
        echo "cm $cmid course {$cm->course} \"{$cm->name}\": submit screen [" . implode(',', $old) . "] -> $t ($label)" . ($late ? "  moved $late question(s) that sat past the end to " . ($t - 15) . "s" : '') . "\n";
        if ($apply) {
            $DB->update_record('hvp', (object) ['id' => $h->id, 'json_content' => json_encode($j, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                'filtered' => '', 'timemodified' => time()]);
        }
    }
    echo $apply ? "saved\n" : "preview only (add apply=1 to save)\n";
}

// ?do=reviewer&id=N (POST username, password, firstname, lastname, email; sesskey): create (or update the password of)
// the CTEC reviewer's account and enrol it as a student in course N only.
if ($do === 'reviewer') {
    require_sesskey();
    require_once($CFG->dirroot . '/user/lib.php');
    require_once($CFG->dirroot . '/enrol/manual/lib.php');
    $course = get_course($id);
    if (stripos($course->fullname, 'CTEC Reviewer') === false) { echo "Only for the CTEC Reviewer course.\n"; die; }
    $username = core_text::strtolower(required_param('username', PARAM_USERNAME));
    $password = required_param('password', PARAM_RAW);
    $u = $DB->get_record('user', ['username' => $username, 'mnethostid' => $CFG->mnet_localhost_id, 'deleted' => 0]);
    if ($u) {
        update_internal_user_password($u, $password);
        echo "account '$username' already existed (user {$u->id}); password set\n";
    } else {
        $new = (object) ['username' => $username, 'password' => $password, 'firstname' => required_param('firstname', PARAM_TEXT),
            'lastname' => required_param('lastname', PARAM_TEXT), 'email' => required_param('email', PARAM_EMAIL), 'auth' => 'manual',
            'confirmed' => 1, 'mnethostid' => $CFG->mnet_localhost_id, 'lang' => $CFG->lang, 'timezone' => '99'];
        $uid = user_create_user($new, true, false);
        $u = $DB->get_record('user', ['id' => $uid]);
        echo "account '$username' created (user {$u->id})\n";
    }
    set_user_preference('auth_forcepasswordchange', 0, $u);
    $inst = $DB->get_record('enrol', ['courseid' => $id, 'enrol' => 'manual'], '*', MUST_EXIST);
    $role = $DB->get_field('role', 'id', ['shortname' => 'student']);
    enrol_get_plugin('manual')->enrol_user($inst, $u->id, $role, time(), 0);
    $courses = enrol_get_users_courses($u->id, true, 'id, fullname');
    echo "enrolled as student; enrolled courses: " . implode(' | ', array_map(function ($c) { return "{$c->id} {$c->fullname}"; }, $courses)) . "\n";
    echo "login check: " . (authenticate_user_login($username, $password) ? 'password works' : 'PASSWORD FAILED') . "\n";
}

// ?do=reviewerunlock&id=N&username=U (sesskey): mark the "Enter Your CTEC ID and PTIN" form complete for the reviewer
// only (completion override), so the reviewer course opens without a CTEC ID. Reviewer course only.
if ($do === 'reviewerunlock') {
    require_sesskey();
    require_once($CFG->libdir . '/completionlib.php');
    $course = get_course($id);
    if (stripos($course->fullname, 'CTEC Reviewer') === false) { echo "Only for the CTEC Reviewer course.\n"; die; }
    $u = $DB->get_record('user', ['username' => required_param('username', PARAM_USERNAME), 'deleted' => 0], '*', MUST_EXIST);
    $form = null;
    foreach (get_fast_modinfo($course)->get_cms() as $cm) { if ($cm->modname === 'feedback' && stripos($cm->name, 'CTEC ID') !== false) { $form = $cm; } }
    $c = new completion_info($course);
    $c->update_state($form, COMPLETION_COMPLETE, $u->id, true);
    $st = $c->get_data($form, false, $u->id);
    echo "user {$u->username}: CTEC ID form completion state {$st->completionstate} (overridden by " . ($st->overrideby ?? '?') . ")\n";
}
