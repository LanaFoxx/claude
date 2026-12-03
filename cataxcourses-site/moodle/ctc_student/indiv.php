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
