# Parse Federal-Tax-Law-2026-Lesson-Data.md into JSON for the Moodle build.
# Only mechanical clean-ups: drop empty answer lines, add "$" to bare dollar amounts in one in-video question.
import json, re, sys

src = open(sys.argv[1], encoding='utf-8').read()
lessons = []
for block in re.split(r'\n## Lesson ', src)[1:]:
    head, _, body = block.partition('\n')
    num = int(head.split(':')[0])
    name = head.split(':')[-1].strip()
    L = {'num': num, 'name': name, 'full': head.split(':', 1)[1].strip()}
    L['video'] = re.search(r'- Video: (\S+)', body).group(1)
    L['runtime'] = re.search(r'- Running time: (\S+)', body).group(1)
    L['description'] = re.search(r'- Description: (.+)', body).group(1).strip()
    iv_part, _, exam_part = body.partition('### Final exam question pool')
    # In-video questions.
    ivs = []
    for m in re.finditer(r'\*\*(\d+)\. At (\d+):(\d\d):(\d\d)\*\* — (.+?)\n\n(.*?)(?=\n\*\*\d+\. At |\n### |\Z)', iv_part, re.S):
        secs = int(m.group(2)) * 3600 + int(m.group(3)) * 60 + int(m.group(4))
        answers = []
        for a in re.finditer(r'^- (.*?)(\s\*\*\(correct\)\*\*)?\s*\n\s+Feedback: (.+)$', m.group(6), re.M):
            text = a.group(1).strip()
            if re.fullmatch(r'\d{3,}', text): text = '$' + format(int(text), ',')   # "3000" -> "$3,000"
            answers.append({'text': text, 'correct': bool(a.group(2)), 'feedback': a.group(3).strip()})
        ivs.append({'time': secs, 'question': m.group(5).strip(), 'answers': answers})
    L['inVideo'] = ivs
    # Exam pool.
    ex = []
    for m in re.finditer(r'\*\*(\d+)\.\*\* (.+?)\n\n(.*?)\n\nExplanation: (.+?)(?=\n\n\*\*\d+\.\*\* |\n\n## |\Z)', exam_part, re.S):
        answers = []
        for a in re.finditer(r'^- (.*?)(\s\*\*\(correct\)\*\*)?\s*$', m.group(3), re.M):
            t = a.group(1).strip()
            if not t: continue                     # empty answer lines in the source (Lesson 5)
            answers.append({'text': t, 'correct': bool(a.group(2))})
        ex.append({'n': int(m.group(1)), 'question': m.group(2).strip(), 'answers': answers, 'explanation': m.group(4).strip()})
    L['exam'] = ex
    lessons.append(L)

problems = []
for L in lessons:
    if len(L['inVideo']) != 6: problems.append(f"L{L['num']}: {len(L['inVideo'])} in-video questions")
    for q in L['inVideo']:
        if len(q['answers']) != 4 or sum(a['correct'] for a in q['answers']) != 1: problems.append(f"L{L['num']} IV '{q['question'][:40]}': {len(q['answers'])} answers")
    for q in L['exam']:
        if len(q['answers']) != 4 or sum(a['correct'] for a in q['answers']) != 1: problems.append(f"L{L['num']} exam {q['n']}: {len(q['answers'])} answers, {sum(a['correct'] for a in q['answers'])} correct")
    print(f"Lesson {L['num']} '{L['name']}': {len(L['inVideo'])} in-video, {len(L['exam'])} exam, video {L['video']}, times {[q['time'] for q in L['inVideo']]}")
print('problems:', problems or 'none')
json.dump(lessons, open(sys.argv[2], 'w'), indent=1, ensure_ascii=False)
