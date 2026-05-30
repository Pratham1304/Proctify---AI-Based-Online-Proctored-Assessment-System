#!/usr/bin/env python3
"""
Seed script — run once to populate the database with test data.
Usage:  cd backend && python seed.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from app.database import SessionLocal
from app.models.user import User, UserRole
from app.models.exam import Exam, Question, ExamAssignment, ExamStatus
from app.core.security import hash_password
import uuid

db = SessionLocal()

print("Seeding database...")

# ── Create admin ──────────────────────────────────────────────────────────────
admin = db.query(User).filter(User.email == "admin@proctify.com").first()
if not admin:
    admin = User(
        email="admin@proctify.com",
        full_name="Platform Admin",
        password=hash_password("Admin@123"),
        role=UserRole.admin,
        is_active=True,
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    print(f"  Created admin: admin@proctify.com / Admin@123")
else:
    admin.full_name = "Platform Admin"
    admin.password = hash_password("Admin@123")
    admin.role = UserRole.admin
    admin.is_active = True
    db.commit()
    db.refresh(admin)
    print(f"  Admin already exists; reset credentials: admin@proctify.com / Admin@123")

# ── Create examiner ───────────────────────────────────────────────────────────
examiner = db.query(User).filter(User.email == "examiner@proctify.com").first()
if not examiner:
    examiner = User(
        email="examiner@proctify.com",
        full_name="Dr. Sarah Johnson",
        password=hash_password("Examiner@123"),
        role=UserRole.examiner,
        is_active=True,
    )
    db.add(examiner)
    db.commit()
    db.refresh(examiner)
    print(f"  Created examiner: examiner@proctify.com / Examiner@123")
else:
    print(f"  Examiner already exists: {examiner.email}")

# ── Create candidates ─────────────────────────────────────────────────────────
candidates = []
candidate_data = [
    ("alice@student.com",   "Alice Chen",    "Student@123"),
    ("bob@student.com",     "Bob Martinez",  "Student@123"),
    ("charlie@student.com", "Charlie Singh", "Student@123"),
]
for email, name, pwd in candidate_data:
    c = db.query(User).filter(User.email == email).first()
    if not c:
        c = User(
            email=email, full_name=name,
            password=hash_password(pwd),
            role=UserRole.candidate, is_active=True,
        )
        db.add(c)
        db.commit()
        db.refresh(c)
        print(f"  Created candidate: {email} / {pwd}")
    else:
        print(f"  Candidate already exists: {email}")
    candidates.append(c)

# ── Create exams ──────────────────────────────────────────────────────────────
exam1 = db.query(Exam).filter(Exam.code == "CS-401").first()
if not exam1:
    exam1 = Exam(
        code="CS-401",
        title="Data Structures & Algorithms",
        subject="Computer Science",
        duration_mins=90,
        passing_score=70,
        status=ExamStatus.active,
        randomize=True,
        created_by=examiner.id,
    )
    db.add(exam1)
    db.commit()
    db.refresh(exam1)
    print(f"  Created exam: CS-401")

    questions_data = [
        ("What is the time complexity of accessing an element in a hash table (average case)?",
         ["O(1)", "O(log n)", "O(n)", "O(n²)"], 0),
        ("Which data structure uses LIFO ordering?",
         ["Queue", "Stack", "Linked List", "Binary Tree"], 1),
        ("In a BST, in-order traversal produces nodes in:",
         ["Random order", "Descending order", "Ascending sorted order", "Only leaf nodes"], 2),
        ("Worst-case time complexity of QuickSort?",
         ["O(n log n)", "O(n²)", "O(n)", "O(log n)"], 1),
        ("Space complexity of Merge Sort?",
         ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 2),
        ("Which traversal uses a queue internally?",
         ["DFS", "BFS", "Inorder", "PostOrder"], 1),
        ("Height of a balanced binary tree with n nodes:",
         ["O(n)", "O(√n)", "O(log n)", "O(n log n)"], 2),
        ("Which sorting algorithm is stable?",
         ["Quick Sort", "Heap Sort", "Merge Sort", "Selection Sort"], 2),
        ("Adjacency matrix space complexity for V vertices:",
         ["O(V)", "O(E)", "O(V+E)", "O(V²)"], 3),
        ("A min-heap guarantees:",
         ["Sorted array", "Root is smallest", "O(1) search", "Balanced tree"], 1),
    ]
    for i, (text, opts, correct) in enumerate(questions_data):
        db.add(Question(exam_id=exam1.id, text=text, options=opts, correct_idx=correct, order_idx=i))
    db.commit()
    print(f"  Added 10 questions to CS-401")
else:
    print(f"  Exam CS-401 already exists")

exam2 = db.query(Exam).filter(Exam.code == "MATH-201").first()
if not exam2:
    exam2 = Exam(
        code="MATH-201",
        title="Calculus Fundamentals",
        subject="Mathematics",
        duration_mins=60,
        passing_score=65,
        status=ExamStatus.scheduled,
        randomize=False,
        created_by=examiner.id,
    )
    db.add(exam2)
    db.commit()
    db.refresh(exam2)
    print(f"  Created exam: MATH-201")

    math_questions = [
        ("What is the derivative of sin(x)?",
         ["cos(x)", "-cos(x)", "sin(x)", "-sin(x)"], 0),
        ("∫x dx equals:",
         ["x²", "x²/2 + C", "2x + C", "x + C"], 1),
        ("The limit of (sin x)/x as x→0 is:",
         ["0", "∞", "1", "undefined"], 2),
        ("Which rule is used for derivative of f(g(x))?",
         ["Product rule", "Quotient rule", "Chain rule", "Power rule"], 2),
        ("Derivative of eˣ is:",
         ["xeˣ⁻¹", "eˣ", "eˣ⁺¹", "ln(x)"], 1),
    ]
    for i, (text, opts, correct) in enumerate(math_questions):
        db.add(Question(exam_id=exam2.id, text=text, options=opts, correct_idx=correct, order_idx=i))
    db.commit()
    print(f"  Added 5 questions to MATH-201")
else:
    print(f"  Exam MATH-201 already exists")

# ── Create additional examiner exams, without candidate assignments ───────────
additional_exams = [
    {
        "code": "PHY-301",
        "title": "Physics: Mechanics",
        "subject": "Physics",
        "duration_mins": 75,
        "passing_score": 65,
        "status": ExamStatus.active,
        "randomize": True,
        "questions": [
            ("Newton's second law states that force equals:",
             ["Mass x acceleration", "Mass x velocity", "Weight x distance", "Power x time"], 0),
            ("The SI unit of force is:",
             ["Joule", "Newton", "Watt", "Pascal"], 1),
            ("Acceleration due to gravity near Earth's surface is approximately:",
             ["4.9 m/s^2", "9.8 m/s^2", "12.8 m/s^2", "19.6 m/s^2"], 1),
            ("Work is calculated as:",
             ["Force x distance", "Mass x speed", "Pressure x volume", "Power / time"], 0),
            ("Which quantity is conserved in an elastic collision?",
             ["Only mass", "Only temperature", "Momentum and kinetic energy", "Only potential energy"], 2),
        ],
    },
    {
        "code": "CHEM-210",
        "title": "Chemistry: Atomic Structure",
        "subject": "Chemistry",
        "duration_mins": 60,
        "passing_score": 70,
        "status": ExamStatus.scheduled,
        "randomize": True,
        "questions": [
            ("The atomic number represents the number of:",
             ["Neutrons", "Protons", "Electrons plus neutrons", "Protons plus neutrons"], 1),
            ("Which particle has a negative charge?",
             ["Proton", "Neutron", "Electron", "Nucleus"], 2),
            ("Isotopes of an element have different numbers of:",
             ["Protons", "Neutrons", "Electrons in neutral atoms", "Atomic numbers"], 1),
            ("The first electron shell can hold a maximum of:",
             ["2 electrons", "4 electrons", "6 electrons", "8 electrons"], 0),
            ("A covalent bond involves:",
             ["Transfer of protons", "Sharing of electrons", "Loss of neutrons", "Formation of plasma"], 1),
        ],
    },
    {
        "code": "ENG-120",
        "title": "English Grammar and Composition",
        "subject": "English",
        "duration_mins": 45,
        "passing_score": 60,
        "status": ExamStatus.active,
        "randomize": False,
        "questions": [
            ("Which sentence is grammatically correct?",
             ["She go to class daily.", "She goes to class daily.", "She going to class daily.", "She gone to class daily."], 1),
            ("A synonym for 'concise' is:",
             ["Brief", "Confusing", "Delayed", "Ordinary"], 0),
            ("Which word is an adjective?",
             ["Quickly", "Beautiful", "Run", "Because"], 1),
            ("The subject of the sentence 'The students completed the exam' is:",
             ["completed", "exam", "students", "the"], 2),
            ("A paragraph should usually contain:",
             ["Only unrelated ideas", "A clear main idea", "No topic sentence", "Only quotations"], 1),
        ],
    },
    {
        "code": "BIO-150",
        "title": "Biology: Cell Fundamentals",
        "subject": "Biology",
        "duration_mins": 60,
        "passing_score": 65,
        "status": ExamStatus.draft,
        "randomize": True,
        "questions": [
            ("The basic unit of life is the:",
             ["Atom", "Cell", "Tissue", "Organ"], 1),
            ("Which organelle is known as the powerhouse of the cell?",
             ["Ribosome", "Mitochondrion", "Nucleus", "Golgi apparatus"], 1),
            ("DNA is primarily located in the:",
             ["Cell wall", "Nucleus", "Cytoplasm only", "Vacuole"], 1),
            ("Plant cells differ from animal cells because plant cells have:",
             ["Cell walls", "No nucleus", "No membrane", "Only mitochondria"], 0),
            ("Photosynthesis mainly occurs in:",
             ["Mitochondria", "Chloroplasts", "Ribosomes", "Lysosomes"], 1),
        ],
    },
    {
        "code": "HIST-110",
        "title": "World History: Modern Era",
        "subject": "History",
        "duration_mins": 50,
        "passing_score": 60,
        "status": ExamStatus.scheduled,
        "randomize": True,
        "questions": [
            ("The Industrial Revolution began first in:",
             ["France", "Britain", "Italy", "Japan"], 1),
            ("World War I began in:",
             ["1815", "1914", "1939", "1945"], 1),
            ("The United Nations was founded after:",
             ["World War I", "World War II", "The Cold War", "The Renaissance"], 1),
            ("The Cold War was mainly a rivalry between:",
             ["Britain and France", "USA and USSR", "China and Japan", "Germany and Italy"], 1),
            ("Decolonization refers to:",
             ["Expansion of empires", "Independence from colonial rule", "Industrial automation", "A trade embargo"], 1),
        ],
    },
]

for exam_data in additional_exams:
    exam = db.query(Exam).filter(Exam.code == exam_data["code"]).first()
    if not exam:
        exam = Exam(
            code=exam_data["code"],
            title=exam_data["title"],
            subject=exam_data["subject"],
            duration_mins=exam_data["duration_mins"],
            passing_score=exam_data["passing_score"],
            status=exam_data["status"],
            randomize=exam_data["randomize"],
            created_by=examiner.id,
        )
        db.add(exam)
        db.commit()
        db.refresh(exam)
        print(f"  Created exam: {exam.code}")

        for i, (text, opts, correct) in enumerate(exam_data["questions"]):
            db.add(Question(exam_id=exam.id, text=text, options=opts, correct_idx=correct, order_idx=i))
        db.commit()
        print(f"  Added {len(exam_data['questions'])} questions to {exam.code}")
    else:
        print(f"  Exam {exam_data['code']} already exists")

# ── Assign candidates to exams ────────────────────────────────────────────────
from app.models.exam import ExamAssignment
for c in candidates:
    for exam in [exam1, exam2]:
        exists = db.query(ExamAssignment).filter(
            ExamAssignment.exam_id == exam.id,
            ExamAssignment.candidate_id == c.id,
        ).first()
        if not exists:
            db.add(ExamAssignment(exam_id=exam.id, candidate_id=c.id))
print(f"  Assigned all candidates to both exams")
db.commit()

print()
print("Seed complete!")
print()
print("Login credentials:")
print("  EXAMINER:  examiner@proctify.com  /  Examiner@123")
print("  ADMIN:     admin@proctify.com     /  Admin@123")
print("  CANDIDATE: alice@student.com      /  Student@123")
print("  CANDIDATE: bob@student.com        /  Student@123")
print("  CANDIDATE: charlie@student.com    /  Student@123")

db.close()
