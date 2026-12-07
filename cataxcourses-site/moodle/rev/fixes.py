# Corrections to the 2026 Federal Tax Law exam pool (owner: "fix the questions"). Each entry: lesson, question number
# in the source file, and the new text for the parts that change. Applied to moodle/rev/lessons.json and the course.
import json, sys
FIX = [
 # Lesson 1 Q2: explanation named Forms 1040A / 1040EZ (discontinued after TY2017).
 {'l': 1, 'n': 2, 'explanation': 'Individual taxes are reported through the 1040 Series of forms, most commonly Form 1040 (or Form 1040-SR for taxpayers age 65 or older).'},
 # Lesson 3 Q10: the answer ($42,850) is gross income, not taxable income.
 {'l': 3, 'n': 10, 'question': 'Jeremy is an employee earning $10,450 in wages during the year, and $5,650 in unemployment. Also, he runs an illegal business making an additional $26,750 during the year, of which he spends $10,500 in expenses. What is his (legally correct) gross income?'},
 # Lesson 4 Q7: correct answer read like "Married Filing Separately"; divorced by year end they cannot file as married at all.
 {'l': 4, 'n': 7, 'answer': {'The taxpayers have to file separately, no matter the circumstance': 'Neither can use a married filing status; each files their own return as Single or, if they qualify, Head of Household'}},
 # Lesson 5 Q8: $4,150 was an old gross income limit; TY2026 is $5,300.
 {'l': 5, 'n': 8, 'answer_sub': ['$4,150', '$5,300']},
 # Lesson 5 Q15, Q22, Q23, Q24: tax-year labels.
 {'l': 5, 'n': 15, 'question_sub': ['TY2025', 'TY2026'], 'explanation_sub': ['TY2025', 'TY2026']},
 {'l': 5, 'n': 22, 'question_sub': ['TY2025', 'TY2026'], 'answer_sub': ['TY2023', 'TY2026']},
 {'l': 5, 'n': 23, 'question_sub': ['TY2025', 'TY2026']},
 {'l': 5, 'n': 24, 'question_sub': ['TY2025', 'TY2026']},
]
lessons = json.load(open(sys.argv[1]))
out = []
for f in FIX:
    L = next(x for x in lessons if x['num'] == f['l']); q = next(x for x in L['exam'] if x['n'] == f['n'])
    before = json.dumps(q, ensure_ascii=False)
    if 'question' in f: q['question'] = f['question']
    if 'explanation' in f: q['explanation'] = f['explanation']
    if 'question_sub' in f: q['question'] = q['question'].replace(*f['question_sub'])
    if 'explanation_sub' in f: q['explanation'] = q['explanation'].replace(*f['explanation_sub'])
    for a in q['answers']:
        if 'answer' in f and a['text'] in f['answer']: a['text'] = f['answer'][a['text']]
        if 'answer_sub' in f: a['text'] = a['text'].replace(*f['answer_sub'])
    assert json.dumps(q, ensure_ascii=False) != before, f
    out.append({'lesson': f['l'], 'n': f['n'], 'question': q['question'], 'explanation': q['explanation'], 'answers': [a['text'] for a in q['answers']], 'correct': [a['correct'] for a in q['answers']]})
json.dump(lessons, open(sys.argv[1], 'w'), indent=1, ensure_ascii=False)
json.dump(out, open(sys.argv[2], 'w'), indent=1, ensure_ascii=False)
for o in out: print(f"L{o['lesson']} Q{o['n']}: {o['question'][:90]}")
