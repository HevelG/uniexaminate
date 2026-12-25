from collections import defaultdict
from datetime import timedelta
import math
import unicodedata

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Count, Prefetch, Q
from django.utils import timezone

from apps.accounts.models import EducationalRecordAccessLog, LoginLog, Profile, StudentGroup
from apps.exams.models import ExamAttempt, ExamQuestion, StudentStudyGoal, StudyActivityEvent
from apps.exams.permissions import get_instructor_emails, is_teacher_or_vip_user
from apps.exams.session_builder import (
    EXANI_AREA_PRESETS,
    IPN_AREA_SUBJECTS,
    UNAM_AREA_SUBJECTS,
    clean_topic_label,
)

User = get_user_model()

UNIVERSITY_LABELS = {
    "unam": "UNAM",
    "ipn": "IPN",
    "exani2": "EXANI-II",
    "uam": "UAM",
    "other": "Otra Universidad",
}

GOAL_AREA_LABELS = {
    "unam": {
        "area-1": "Área I · Ciencias Físico-Matemáticas e Ingenierías",
        "area-2": "Área II · Ciencias Biológicas, Químicas y de la Salud",
        "area-3": "Área III · Ciencias Sociales",
        "area-4": "Área IV · Humanidades y de las Artes",
    },
    "ipn": {
        "ipn-iycfm": "Área 1 · Ingeniería y Ciencias Físico-Matemáticas (IyCFM)",
        "ipn-cmb": "Área 2 · Ciencias Médico-Biológicas (CMB)",
        "ipn-csa": "Área 3 · Ciencias Sociales y Administrativas (CSA)",
    },
    "exani2": {
        "exani2-ing": "Perfil Ingenierías y Exactas",
        "exani2-salud": "Perfil Ciencias de la Salud",
        "exani2-sociales": "Perfil Económico-Administrativo",
        "exani2-humanidades": "Perfil Humanidades y Artes",
    },
}


def resolve_goal_area_label(university_id: str, area_id: str) -> str:
    """Returns human-readable area/profile label for a university and area slug."""
    uni = (university_id or "unam").strip().lower()
    area = (area_id or "").strip().lower()
    uni_areas = GOAL_AREA_LABELS.get(uni) or GOAL_AREA_LABELS["unam"]
    if area in uni_areas:
        return uni_areas[area]
    for mapping in GOAL_AREA_LABELS.values():
        if area in mapping:
            return mapping[area]
    return area or "Área I"


DOMAIN_AXES = [
    ("matematicas", "Matemáticas"),
    ("comunicacion", "Lectura y Redacción"),
    ("ciencias_exp", "Ciencias Exp."),
    ("sociales", "Sociales e Historia"),
    ("humanidades", "Humanidades e Inglés"),
]

DOMAIN_LABELS = dict(DOMAIN_AXES)

CANONICAL_SUBJECT_ID_MAP = {
    "competencia-lectora": "comprension-lectora",
    "competencia-escrita": "redaccion-indirecta",
}

SUBJECT_DOMAIN_ALIASES = {
    # Matemáticas y Razonamiento Matemático
    "matematicas": ("matematicas", "Matemáticas"),
    "pensamiento-matematico": ("matematicas", "Pensamiento Matemático"),
    "razonamiento-matematico": ("matematicas", "Razonamiento Matemático"),
    "aritmetica": ("matematicas", "Aritmética"),
    "algebra": ("matematicas", "Álgebra"),
    "geometria-trigonometria": ("matematicas", "Geometría y Trigonometría"),
    "geometria-analitica": ("matematicas", "Geometría Analítica"),
    "calculo": ("matematicas", "Cálculo Diferencial e Integral"),
    "probabilidad-estadistica": ("matematicas", "Probabilidad y Estadística"),
    "matematicas-financieras": ("matematicas", "Matemáticas Financieras"),
    # Lectura, Español y Redacción
    "espanol": ("comunicacion", "Español"),
    "comprension-lectora": ("comunicacion", "Comprensión / Competencia Lectora"),
    "competencia-lectora": ("comunicacion", "Comprensión / Competencia Lectora"),
    "redaccion-indirecta": ("comunicacion", "Redacción / Competencia Escrita"),
    "competencia-escrita": ("comunicacion", "Redacción / Competencia Escrita"),
    "literatura": ("comunicacion", "Literatura"),
    # Ciencias Experimentales y de la Salud
    "fisica": ("ciencias_exp", "Física"),
    "quimica": ("ciencias_exp", "Química"),
    "biologia": ("ciencias_exp", "Biología"),
    "ciencias-salud": ("ciencias_exp", "Ciencias de la Salud"),
    "premedicina": ("ciencias_exp", "Premedicina"),
    "ciencias-experimentales": ("ciencias_exp", "Ciencias Experimentales"),
    # Ciencias Sociales e Historia
    "historia-universal": ("sociales", "Historia Universal"),
    "historia-mexico": ("sociales", "Historia de México"),
    "historia": ("sociales", "Historia"),
    "geografia": ("sociales", "Geografía"),
    "derecho": ("sociales", "Derecho"),
    "economia": ("sociales", "Economía"),
    "administracion": ("sociales", "Administración"),
    "psicologia": ("sociales", "Psicología"),
    "ciencias-sociales": ("sociales", "Ciencias Sociales"),
    # Humanidades e Inglés
    "filosofia": ("humanidades", "Filosofía"),
    "ingles": ("humanidades", "Inglés"),
    "ingles-diagnostico": ("humanidades", "Inglés (Diagnóstico B1)"),
    "comprension-ingles": ("humanidades", "Inglés (Comprensión)"),
    "metodologia-investigacion": ("humanidades", "Metodología e Investigación"),
    "etica": ("humanidades", "Ética"),
}


def resolve_subject_meta(subject_id: str, subject_name: str = "", explicit_domain: str = ""):
    """Maps any UNAM/IPN/EXANI-II subject into one of the 5 psychometric radar axes."""
    normalized_id = (subject_id or "").strip().lower()
    if normalized_id in SUBJECT_DOMAIN_ALIASES:
        domain, default_name = SUBJECT_DOMAIN_ALIASES[normalized_id]
        return domain, subject_name or default_name

    if explicit_domain in DOMAIN_LABELS:
        return explicit_domain, subject_name or normalized_id.replace("-", " ").title() or "General"

    probe = f"{normalized_id} {(subject_name or '').lower()}"
    if any(k in probe for k in ("matemat", "calcul", "algebr", "geometr", "aritmet", "probabil")):
        domain = "matematicas"
    elif any(k in probe for k in ("espanol", "lector", "redacc", "literat", "escrit", "comunic")):
        domain = "comunicacion"
    elif any(k in probe for k in ("fisic", "quimic", "biolog", "salud", "anatom")):
        domain = "ciencias_exp"
    elif any(k in probe for k in ("histor", "geograf", "derech", "econom", "admin", "social", "politic")):
        domain = "sociales"
    else:
        domain = "humanidades"

    return domain, subject_name or normalized_id.replace("-", " ").title() or "General"


def _to_local_date(dt):
    if dt is None:
        return None
    if timezone.is_aware(dt):
        return timezone.localdate(dt)
    return dt.date()


def build_student_radar(attempts):
    """Aggregates 5-axis psychometric domain scores and individual subject accuracy."""
    domain_totals = {domain_id: {"answered": 0, "correct": 0} for domain_id, _ in DOMAIN_AXES}
    subject_totals = {}

    for attempt in attempts:
        breakdown = attempt.subject_breakdown or []
        if breakdown:
            for item in breakdown:
                if not isinstance(item, dict):
                    continue
                raw_sid = str(item.get("id") or item.get("subject_id") or "").strip().lower() or "general"
                sid = CANONICAL_SUBJECT_ID_MAP.get(raw_sid, raw_sid)
                raw_name = str(item.get("name") or "")
                # Unify labels for canonicalized transversal aliases to prevent duplicate/ambiguous names
                effective_name = "" if sid in {"comprension-lectora", "redaccion-indirecta"} else raw_name
                domain, label = resolve_subject_meta(
                    sid,
                    effective_name,
                    str(item.get("domain") or ""),
                )
                total = max(0, int(item.get("total") or 0))
                correct = max(0, min(total, int(item.get("correct") or 0)))
                if total == 0:
                    continue

                domain_totals[domain]["answered"] += total
                domain_totals[domain]["correct"] += correct

                entry = subject_totals.setdefault(
                    sid,
                    {
                        "id": sid,
                        "name": label,
                        "domain": domain,
                        "domain_label": DOMAIN_LABELS[domain],
                        "answered": 0,
                        "correct": 0,
                        "attempts": 0,
                    },
                )
                entry["answered"] += total
                entry["correct"] += correct
                entry["attempts"] += 1
        elif attempt.subject_id:
            raw_sid = attempt.subject_id.strip().lower()
            sid = CANONICAL_SUBJECT_ID_MAP.get(raw_sid, raw_sid)
            effective_name = "" if sid in {"comprension-lectora", "redaccion-indirecta"} else (attempt.title or "")
            domain, label = resolve_subject_meta(sid, effective_name)
            domain_totals[domain]["answered"] += attempt.total_questions
            domain_totals[domain]["correct"] += attempt.correct_answers

            entry = subject_totals.setdefault(
                sid,
                {
                    "id": sid,
                    "name": label,
                    "domain": domain,
                    "domain_label": DOMAIN_LABELS[domain],
                    "answered": 0,
                    "correct": 0,
                    "attempts": 0,
                },
            )
            entry["answered"] += attempt.total_questions
            entry["correct"] += attempt.correct_answers
            entry["attempts"] += 1

    axes = []
    for domain_id, label in DOMAIN_AXES:
        bucket = domain_totals[domain_id]
        answered = bucket["answered"]
        correct = bucket["correct"]
        score_pct = round((correct / answered) * 100.0, 1) if answered > 0 else 0.0
        axes.append(
            {
                "id": domain_id,
                "label": label,
                "score_pct": score_pct,
                "answered_questions": answered,
                "correct_questions": correct,
            }
        )

    subjects = []
    for entry in subject_totals.values():
        answered = entry["answered"]
        correct = entry["correct"]
        accuracy_pct = round((correct / answered) * 100.0, 1) if answered > 0 else 0.0
        subjects.append(
            {
                **entry,
                "accuracy_pct": accuracy_pct,
            }
        )
    subjects.sort(key=lambda item: (item["accuracy_pct"], -item["answered"]))

    return {"axes": axes, "subjects": subjects}


def build_heatmap_history(attempts, study_events, login_logs, days=126):
    """Computes a real 126-day activity calendar with zero synthesized entries."""
    today = timezone.localdate()
    start_date = today - timedelta(days=days - 1)

    daily_attempts = defaultdict(int)
    daily_study_events = defaultdict(int)
    daily_logins = defaultdict(int)
    daily_minutes = defaultdict(int)
    active_dates = set()

    for attempt in attempts:
        day = _to_local_date(attempt.created_at)
        if day:
            active_dates.add(day)
            if start_date <= day <= today:
                daily_attempts[day] += 1
                daily_minutes[day] += round((attempt.duration_seconds or 0) / 60)

    for event in study_events:
        day = _to_local_date(event.created_at)
        if day:
            active_dates.add(day)
            if start_date <= day <= today:
                daily_study_events[day] += 1
                daily_minutes[day] += round((event.duration_seconds or 0) / 60)

    for login in login_logs:
        day = _to_local_date(login.created_at)
        if day and start_date <= day <= today:
            daily_logins[day] += 1

    history = []
    for offset in range(days):
        current_day = start_date + timedelta(days=offset)
        attempts_count = daily_attempts[current_day]
        study_count = daily_study_events[current_day]
        logins_count = daily_logins[current_day]
        minutes = daily_minutes[current_day]
        total_actions = attempts_count * 2 + study_count + (1 if logins_count > 0 else 0)

        if attempts_count == 0 and study_count == 0 and logins_count == 0:
            level = 0
        elif attempts_count >= 1 or (attempts_count * 2 + study_count) >= 3 or minutes >= 45:
            level = 3
        elif study_count >= 2 or (study_count >= 1 and logins_count >= 1) or minutes >= 15:
            level = 2
        else:
            level = 1

        history.append(
            {
                "date": current_day.isoformat(),
                "date_label": current_day.strftime("%d/%m/%Y"),
                "level": level,
                "attempts_count": attempts_count,
                "study_events_count": study_count,
                "logins_count": logins_count,
                "study_minutes": minutes,
                "total_actions": total_actions,
            }
        )

    return history, active_dates


def compute_streak_days(active_dates) -> int:
    """Calculates consecutive study/exam days ending today or yesterday."""
    if not active_dates:
        return 0
    cursor = timezone.localdate()
    if cursor not in active_dates:
        yesterday = cursor - timedelta(days=1)
        if yesterday not in active_dates:
            return 0
        cursor = yesterday

    streak = 0
    while cursor in active_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def build_weak_topics_summary(attempts):
    """Returns all weak topics flagged across recent exam attempts sorted by frequency without truncation."""
    counts = defaultdict(int)
    for attempt in attempts:
        for topic in attempt.weak_topics or []:
            text = clean_topic_label(topic)
            if text:
                counts[text] += 1
    ranked = sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))
    return [{"topic": topic, "count": count} for topic, count in ranked]


def _normalize_text_key(raw: str) -> str:
    text = unicodedata.normalize("NFKD", str(raw or "").strip().lower())
    return "".join(ch for ch in text if not unicodedata.combining(ch))


SHORT_SUBJECT_LABELS = {
    "matematicas": "Matemáticas",
    "pensamiento-matematico": "Pens. Mat.",
    "razonamiento-matematico": "Raz. Mat.",
    "aritmetica": "Aritmética",
    "calculo": "Cálculo",
    "probabilidad-estadistica": "Prob. y Est.",
    "matematicas-financieras": "Mat. Fin.",
    "espanol": "Español",
    "comprension-lectora": "Comp. Lectora",
    "competencia-lectora": "Comp. Lectora",
    "redaccion-indirecta": "Redacción",
    "competencia-escrita": "Comp. Escrita",
    "literatura": "Literatura",
    "fisica": "Física",
    "quimica": "Química",
    "biologia": "Biología",
    "ciencias-salud": "C. Salud",
    "premedicina": "Premedicina",
    "ciencias-experimentales": "Ciencias Exp.",
    "historia-universal": "Hist. Univ.",
    "historia-mexico": "Hist. Méx.",
    "historia": "Historia",
    "geografia": "Geografía",
    "derecho": "Derecho",
    "economia": "Economía",
    "administracion": "Admin.",
    "psicologia": "Psicología",
    "ciencias-sociales": "C. Sociales",
    "filosofia": "Filosofía",
    "ingles": "Inglés",
    "ingles-diagnostico": "Inglés B1",
}

EXANI_SPECIFIC_MODULE_WEIGHTS = {
    "premedicina": ("Premedicina", 48),
    "administracion": ("Administración", 24),
    "aritmetica": ("Aritmética", 24),
    "biologia": ("Biología", 24),
    "calculo": ("Cálculo Diferencial e Integral", 24),
    "ciencias-salud": ("Ciencias de la Salud", 24),
    "derecho": ("Derecho", 24),
    "economia": ("Economía", 24),
    "filosofia": ("Filosofía", 24),
    "fisica": ("Física", 24),
    "historia": ("Historia", 24),
    "literatura": ("Literatura", 24),
    "matematicas-financieras": ("Matemáticas Financieras", 24),
    "probabilidad-estadistica": ("Probabilidad y Estadística", 24),
    "psicologia": ("Psicología", 24),
    "quimica": ("Química", 24),
}

IPN_OFFICIAL_140_QUESTIONS = {
    "ipn-iycfm": {
        "matematicas": 37,
        "competencia-lectora": 20,
        "competencia-escrita": 20,
        "fisica": 17,
        "quimica": 17,
        "ingles": 10,
        "historia": 10,
        "biologia": 9,
    },
    "ipn-cmb": {
        "matematicas": 33,
        "competencia-lectora": 20,
        "competencia-escrita": 20,
        "biologia": 17,
        "quimica": 17,
        "fisica": 13,
        "ingles": 10,
        "historia": 10,
    },
    "ipn-csa": {
        "matematicas": 35,
        "competencia-escrita": 24,
        "competencia-lectora": 20,
        "historia": 15,
        "fisica": 13,
        "quimica": 12,
        "biologia": 11,
        "ingles": 10,
    },
}


def _collect_stats_for_aliases(subject_totals, alias_ids):
    answered = 0
    correct = 0
    attempts = 0
    seen = set()
    for aid in alias_ids:
        if aid in seen:
            continue
        seen.add(aid)
        entry = subject_totals.get(aid)
        if not entry:
            continue
        answered += entry.get("answered", 0)
        correct += entry.get("correct", 0)
        attempts += entry.get("attempts", 0)
    accuracy_pct = round((correct / answered) * 100.0, 1) if answered > 0 else None
    return {
        "answered": answered,
        "correct": correct,
        "attempts": attempts,
        "accuracy_pct": accuracy_pct,
        "is_evaluated": answered > 0,
    }


def _map_weak_topics_to_subjects(weak_topics, university_id, route_subjects):
    """Associates serialized weak topic entries ('Subject · Topic') with canonical route subject IDs."""
    by_subject = defaultdict(list)
    unmatched = []

    alias_lookup = {}
    for subj in route_subjects:
        guide_sid = subj["id"]
        for cand in (subj.get("name"), subj.get("short_label"), guide_sid):
            key = _normalize_text_key(cand)
            if key:
                alias_lookup[key] = guide_sid
        for aid in subj.get("_match_ids", ()):
            _, default_name = resolve_subject_meta(aid, "")
            for cand in (aid, default_name):
                key = _normalize_text_key(cand)
                if key:
                    alias_lookup[key] = guide_sid

    if university_id == "ipn":
        for extra in ("historia de mexico", "historia universal", "historia y entorno socioeconomico", "fisica para icfm", "fisica para cmb", "fisica para csa", "espanol"):
            target = "competencia-lectora" if extra == "espanol" else ("fisica" if "fisica" in extra else "historia")
            if any(s["id"] == target for s in route_subjects):
                alias_lookup[extra] = target
    elif university_id == "exani2":
        for extra, target in (
            ("matematicas", "pensamiento-matematico"),
            ("espanol", "comprension-lectora"),
            ("competencia lectora", "comprension-lectora"),
            ("competencia escrita", "redaccion-indirecta"),
            ("ingles", "ingles-diagnostico"),
            ("historia de mexico", "historia"),
            ("historia universal", "historia"),
        ):
            if any(s["id"] == target for s in route_subjects):
                alias_lookup[extra] = target

    db_topic_lookup = None
    fallback_hints = (
        ("biologia", ("division celular", "mitosis", "meiosis", "genetica", "acidos nucleicos", "celula", "fotosintesis", "respiracion celular", "ecologia", "evolucion")),
        ("quimica", ("estructura atomica", "acidos, bases", "escala ph", "enlace", "estequiometria", "tabla periodica", "hidrocarburos", "reaccion", "soluciones", "molaridad")),
        ("fisica", ("termodinamica", "escalas termicas", "cinematica", "leyes de newton", "electromagnetismo", "optica", "ondas", "electrostatica", "ley de ohm", "trabajo y energia")),
        ("espanol", ("funciones de la lengua", "ortografia", "acentuacion", "tilde diacritica", "sintaxis", "modos discursivos", "analogias", "comprension lectora", "oracion")),
        ("matematicas", ("geometria analitica", "distancia entre puntos", "derivada", "integral", "algebra", "trigonometria", "ecuaciones", "limite", "parabola", "logaritmos")),
        ("literatura", ("modernismo", "romanticismo", "figuras retoricas", "genero lirico", "genero narrativo", "genero dramatico")),
        ("geografia", ("coordenadas geograficas", "placas tectonicas", "relieve", "hidrografia", "climatologia")),
        ("historia-mexico", ("revolucion mexicana", "independencia de mexico", "porfiriato", "cardenismo", "leyes de reforma")),
        ("historia-universal", ("revolucion industrial", "guerra fria", "primera guerra", "segunda guerra", "ilustracion")),
        ("filosofia", ("aristoteles", "platon", "etica", "epistemologia", "ontologia")),
    )

    for item in weak_topics:
        full_label = item.get("topic") or ""
        count = item.get("count") or 1
        matched_sid = ""
        topic_only = full_label
        if " · " in full_label:
            prefix, rest = full_label.split(" · ", 1)
            matched_sid = alias_lookup.get(_normalize_text_key(prefix), "")
            if matched_sid:
                topic_only = rest.strip() or full_label
        norm_topic_key = _normalize_text_key(topic_only)
        if not matched_sid:
            matched_sid = alias_lookup.get(norm_topic_key, "")
        if not matched_sid and norm_topic_key:
            if db_topic_lookup is None:
                db_topic_lookup = {}
                for q_sid, q_topic in ExamQuestion.objects.exclude(topic="").values_list("subject_id", "topic").distinct():
                    cleaned_key = _normalize_text_key(clean_topic_label(q_topic))
                    if cleaned_key and cleaned_key not in db_topic_lookup:
                        db_topic_lookup[cleaned_key] = q_sid
            raw_q_sid = db_topic_lookup.get(norm_topic_key)
            if raw_q_sid:
                matched_sid = alias_lookup.get(_normalize_text_key(raw_q_sid), "")
        if not matched_sid and norm_topic_key:
            for hint_sid, phrases in fallback_hints:
                resolved_sid = alias_lookup.get(_normalize_text_key(hint_sid), "")
                if resolved_sid and any(p in norm_topic_key for p in phrases):
                    matched_sid = resolved_sid
                    break
        if matched_sid:
            by_subject[matched_sid].append(
                {
                    "topic": topic_only,
                    "full_label": full_label,
                    "count": count,
                }
            )
        else:
            unmatched.append({"topic": full_label, "full_label": full_label, "count": count})

    return by_subject, unmatched


def build_route_exam_structure(university_id, area_id, radar_subjects_list, weak_topics):
    """Builds exact official subject specs, weights, expected hits, and grouped weak topics for a Route."""
    uni = (university_id or "unam").strip().lower()
    if uni not in {"unam", "ipn", "exani2"}:
        uni = "unam"
    area = (area_id or DEFAULT_AREA_BY_UNIVERSITY.get(uni, "area-1")).strip().lower()

    subject_totals = {s["id"]: s for s in (radar_subjects_list or [])}
    official_scale = resolve_official_question_scale(uni)

    raw_specs = []
    diagnostic_specs = []

    if uni == "unam":
        area_key = area if area in UNAM_AREA_SUBJECTS else "area-1"
        for sid, name, qty, highlighted in UNAM_AREA_SUBJECTS[area_key]:
            raw_specs.append(
                {
                    "id": sid,
                    "name": name,
                    "short_label": SHORT_SUBJECT_LABELS.get(sid, name),
                    "official_questions": qty,
                    "simulator_questions": qty,
                    "section": "prioritaria" if highlighted else "tronco",
                    "section_label": "Prioritaria del Área" if highlighted else "Tronco General UNAM",
                    "is_highlighted": highlighted,
                    "counts_in_score": True,
                    "_match_ids": (sid,),
                }
            )
    elif uni == "ipn":
        area_key = area if area in IPN_AREA_SUBJECTS else "ipn-iycfm"
        ipn_140_map = IPN_OFFICIAL_140_QUESTIONS.get(area_key, IPN_OFFICIAL_140_QUESTIONS["ipn-iycfm"])
        for sid, name, sim_qty, highlighted in IPN_AREA_SUBJECTS[area_key]:
            if sid == "competencia-lectora":
                match_ids = ("comprension-lectora", "competencia-lectora", "espanol")
                guide_sid = "competencia-lectora"
                disp_name = "Competencia Lectora"
            elif sid == "competencia-escrita":
                match_ids = ("redaccion-indirecta", "competencia-escrita")
                guide_sid = "competencia-escrita"
                disp_name = "Competencia Escrita"
            elif sid == "historia-mexico":
                match_ids = ("historia", "historia-mexico", "historia-universal")
                guide_sid = "historia"
                disp_name = "Historia"
            else:
                match_ids = (sid,)
                guide_sid = sid
                disp_name = name
            off_q = ipn_140_map.get(guide_sid, round((sim_qty / 120.0) * 140))
            raw_specs.append(
                {
                    "id": guide_sid,
                    "name": disp_name,
                    "short_label": SHORT_SUBJECT_LABELS.get(guide_sid, disp_name),
                    "official_questions": off_q,
                    "simulator_questions": sim_qty,
                    "section": "prioritaria" if highlighted else "tronco",
                    "section_label": "Prioritaria del Área" if highlighted else "Base IPN",
                    "is_highlighted": highlighted,
                    "counts_in_score": True,
                    "_match_ids": match_ids,
                }
            )
    else:
        area_key = area if area in EXANI_AREA_PRESETS else "exani2-ing"
        transversal_specs = [
            ("comprension-lectora", "Comprensión Lectora", 30, ("comprension-lectora", "competencia-lectora", "espanol")),
            ("redaccion-indirecta", "Redacción Indirecta", 30, ("redaccion-indirecta", "competencia-escrita")),
            ("pensamiento-matematico", "Pensamiento Matemático", 30, ("pensamiento-matematico", "matematicas")),
        ]
        transversal_match_union = set()
        for sid, name, qty, match_ids in transversal_specs:
            transversal_match_union.update(match_ids)
            raw_specs.append(
                {
                    "id": sid,
                    "name": name,
                    "short_label": SHORT_SUBJECT_LABELS.get(sid, name),
                    "official_questions": qty,
                    "simulator_questions": qty,
                    "section": "transversal",
                    "section_label": "Tronco Transversal",
                    "is_highlighted": False,
                    "counts_in_score": True,
                    "_match_ids": match_ids,
                }
            )

        excluded_from_modules = transversal_match_union | {"ingles", "ingles-diagnostico", "comprension-ingles"}
        evaluated_mod_ids = []
        for s_entry in radar_subjects_list or []:
            sid = s_entry.get("id") or ""
            if not sid or sid in excluded_from_modules or (s_entry.get("answered") or 0) <= 0:
                continue
            evaluated_mod_ids.append(sid)

        evaluated_mod_weight = sum(EXANI_SPECIFIC_MODULE_WEIGHTS.get(sid, (sid, 24))[1] for sid in evaluated_mod_ids)
        preset_modules = [
            (sid, name, qty)
            for sid, name, qty, _ in EXANI_AREA_PRESETS[area_key]
            if sid not in transversal_match_union
        ]

        selected_mod_tuples = []
        seen_mods = set()
        for sid in evaluated_mod_ids:
            if sid in seen_mods:
                continue
            seen_mods.add(sid)
            default_name, mod_q = EXANI_SPECIFIC_MODULE_WEIGHTS.get(
                sid, (subject_totals.get(sid, {}).get("name") or sid.replace("-", " ").title(), 24)
            )
            selected_mod_tuples.append((sid, default_name, mod_q, False))

        if evaluated_mod_weight < 48:
            for sid, name, mod_q in preset_modules:
                if sid in seen_mods:
                    continue
                seen_mods.add(sid)
                selected_mod_tuples.append((sid, name, mod_q, True))

        for sid, name, qty, is_preset in selected_mod_tuples:
            match_ids = ("historia", "historia-mexico", "historia-universal") if sid == "historia" else (sid,)
            raw_specs.append(
                {
                    "id": sid,
                    "name": name,
                    "short_label": SHORT_SUBJECT_LABELS.get(sid, name),
                    "official_questions": qty,
                    "simulator_questions": qty,
                    "section": "modulo",
                    "section_label": "Módulos Específicos",
                    "is_highlighted": True,
                    "is_preset": is_preset,
                    "counts_in_score": True,
                    "_match_ids": match_ids,
                }
            )

        diag_stats = _collect_stats_for_aliases(subject_totals, ("ingles-diagnostico", "ingles", "comprension-ingles"))
        if diag_stats["is_evaluated"]:
            diagnostic_specs.append(
                {
                    "id": "ingles-diagnostico",
                    "name": "Inglés (Diagnóstico B1)",
                    "short_label": "Inglés B1",
                    "official_questions": 30,
                    "simulator_questions": 30,
                    "section": "diagnostico",
                    "section_label": "Diagnóstico (sin puntaje global)",
                    "counts_in_score": False,
                    "weight_pct": 0.0,
                    **diag_stats,
                    "expected_hits": None,
                    "lost_hits": None,
                    "weak_topics": [],
                }
            )

    total_scored_questions = sum(item["official_questions"] for item in raw_specs if item.get("counts_in_score")) or official_scale
    all_specs_for_topic_match = raw_specs + [{"id": "ingles-diagnostico", "name": "Inglés", "short_label": "Inglés B1", "_match_ids": ("ingles", "ingles-diagnostico")}]
    weak_by_subject, unmatched_topics = _map_weak_topics_to_subjects(weak_topics, uni, all_specs_for_topic_match)

    subjects_out = []
    evaluated_weight = 0
    weighted_expected_sum = 0.0
    for spec in raw_specs:
        stats = _collect_stats_for_aliases(subject_totals, spec["_match_ids"])
        off_q = spec["official_questions"]
        weight_pct = round((off_q / total_scored_questions) * 100.0, 1) if total_scored_questions > 0 else 0.0
        acc = stats["accuracy_pct"]
        if acc is not None:
            expected_hits = round((acc / 100.0) * off_q, 1)
            lost_hits = round(max(0.0, off_q - expected_hits), 1)
            evaluated_weight += off_q
            weighted_expected_sum += (acc / 100.0) * off_q
        else:
            expected_hits = None
            lost_hits = None

        subj_payload = {
            k: v for k, v in spec.items() if k != "_match_ids"
        }
        subj_payload.update(
            {
                **stats,
                "weight_pct": weight_pct,
                "expected_hits": expected_hits,
                "lost_hits": lost_hits,
                "weak_topics": weak_by_subject.get(spec["id"], []),
            }
        )
        subjects_out.append(subj_payload)

    for d_spec in diagnostic_specs:
        d_spec["weak_topics"] = weak_by_subject.get(d_spec["id"], [])

    # Prioritize for study action: evaluated sorted by highest lost_hits, then pending sorted by highest weight
    evaluated_sorted = sorted(
        [s for s in subjects_out if s["is_evaluated"]],
        key=lambda s: (-(s["lost_hits"] or 0.0), s["accuracy_pct"] or 0.0, -s["official_questions"]),
    )
    pending_sorted = sorted(
        [s for s in subjects_out if not s["is_evaluated"]],
        key=lambda s: (-s["official_questions"], s["name"]),
    )
    subjects_ordered = evaluated_sorted + pending_sorted

    projected_score = None
    projected_pct = None
    if evaluated_weight > 0:
        projected_pct = round((weighted_expected_sum / evaluated_weight) * 100.0, 1)
        projected_score = round((weighted_expected_sum / evaluated_weight) * official_scale)

    return {
        "university_id": uni,
        "area_id": area,
        "official_scale": official_scale,
        "total_scored_questions": total_scored_questions,
        "evaluated_subjects_count": len(evaluated_sorted),
        "total_subjects_count": len(subjects_out),
        "evaluated_weight": evaluated_weight,
        "projected_score": projected_score,
        "projected_pct": projected_pct,
        "subjects": subjects_out,
        "subjects_by_priority": subjects_ordered,
        "diagnostic_subjects": diagnostic_specs,
        "unmatched_weak_topics": unmatched_topics,
    }


def build_suggested_action(goal_dict, summary, radar, weak_topics, attempts, exam_structure=None):
    """Suggests one non-blocking next study action based on diagnostic, exam impact weights, and gaps."""
    raw_uni = (goal_dict.get("target_university") or "unam").strip().lower()
    target_uni_label = UNIVERSITY_LABELS.get(raw_uni, raw_uni.upper())
    target_area = goal_dict.get("target_area_id") or "area-1"
    target_area_label = resolve_goal_area_label(raw_uni, target_area)
    target_pct = goal_dict.get("target_score_pct") or 80
    official_scale = resolve_official_question_scale(raw_uni)

    if summary["total_attempts"] == 0:
        return {
            "kind": "diagnostico",
            "step_badge": "Paso 1 · Diagnóstico Inicial",
            "title": "Mide tu punto de partida en 40 reactivos",
            "description": f"Realiza tu Diagnóstico Inicial (sin cronómetro) para trazar tu telaraña por materia rumbo a {target_uni_label} ({target_area_label}).",
            "cta_label": "Iniciar Diagnóstico",
            "target_route": "/simulador",
            "university_id": raw_uni,
            "area_id": target_area,
            "mode": "diagnostico",
            "priority": "high",
        }

    priority_subjects = (exam_structure or {}).get("subjects_by_priority") or []
    high_impact_gap = next(
        (
            s
            for s in priority_subjects
            if s.get("is_evaluated") and (s.get("accuracy_pct") or 0) < min(target_pct, 75)
        ),
        None,
    )
    if high_impact_gap:
        lost_hits = high_impact_gap.get("lost_hits") or 0
        off_q = high_impact_gap.get("official_questions") or 0
        subj_weak = high_impact_gap.get("weak_topics") or []
        top_topic_hint = f" · Tema clave: {subj_weak[0]['topic']}" if subj_weak else ""
        return {
            "kind": "practica_guiada",
            "step_badge": "Paso 2 · Refuerzo por Impacto",
            "title": f"Refuerza {high_impact_gap['name']} ({high_impact_gap['accuracy_pct']}%)",
            "description": (
                f"Peso de {off_q}/{official_scale} reactivos en tu examen (~{lost_hits} aciertos por recuperar){top_topic_hint}. "
                f"Consulta primero su Ficha PDF y practica 12 reactivos."
            ),
            "cta_label": "Practicar Asignatura",
            "guide_cta_label": "Abrir Ficha PDF",
            "target_route": "/simulador",
            "university_id": raw_uni,
            "area_id": target_area,
            "subject_id": high_impact_gap["id"],
            "mode": "practica_asignatura",
            "priority": "high",
        }

    subjects = radar.get("subjects") or []
    weakest_subject = next((s for s in subjects if s["answered"] > 0 and s["accuracy_pct"] < 65), None)
    if weakest_subject:
        return {
            "kind": "practica_guiada",
            "step_badge": "Paso 2 · Refuerzo Dirigido",
            "title": f"Refuerza {weakest_subject['name']} ({weakest_subject['accuracy_pct']}%)",
            "description": "Es tu asignatura con menor dominio actual. Repasa su Ficha PDF y realiza una práctica focalizada.",
            "cta_label": "Practicar Asignatura",
            "guide_cta_label": "Abrir Ficha PDF",
            "target_route": "/simulador",
            "university_id": raw_uni,
            "area_id": target_area,
            "subject_id": weakest_subject["id"],
            "mode": "practica_asignatura",
            "priority": "high",
        }

    if summary["completed_simulators_120"] == 0 and summary.get("completed_full_simulators", 0) == 0:
        sim_q = official_scale if raw_uni == "exani2" else 120
        return {
            "kind": "simulador_120",
            "step_badge": "Paso 3 · Simulación Real",
            "title": f"Presenta tu Simulador Completo ({sim_q} reactivos)",
            "description": f"Mide tu resistencia y velocidad real bajo las condiciones de {target_uni_label}.",
            "cta_label": f"Ir al Simulador",
            "target_route": "/simulador",
            "university_id": raw_uni,
            "area_id": target_area,
            "mode": "simulador_120",
            "priority": "medium",
        }

    current_pct = (exam_structure or {}).get("projected_pct") or summary["average_score_pct"]
    if current_pct < target_pct:
        top_topic = weak_topics[0]["topic"] if weak_topics else None
        extra = f" Pon atención en: {top_topic}." if top_topic else ""
        return {
            "kind": "examen_personalizado",
            "step_badge": "Paso 3 · Consolidación",
            "title": f"Acércate a tu meta de {target_pct}%",
            "description": f"Tu nivel proyectado en examen es {current_pct}%. Completa un simulador o refuerza materias pendientes.{extra}",
            "cta_label": "Ir al Simulador",
            "target_route": "/simulador",
            "university_id": raw_uni,
            "area_id": target_area,
            "mode": "examen_personalizado" if raw_uni == "exani2" else "simulador_120",
            "priority": "medium",
        }

    return {
        "kind": "consolidacion",
        "step_badge": "Meta Alcanzada",
        "title": "Mantén tu ritmo por encima de la meta",
        "description": "Tu nivel proyectado supera tu objetivo. Realiza un simulador semanal cronometrado para sostener velocidad y precisión.",
        "cta_label": "Nuevo Simulador",
        "target_route": "/simulador",
        "university_id": raw_uni,
        "area_id": target_area,
        "mode": "simulador_120",
        "priority": "normal",
    }


OFFICIAL_QUESTION_SCALE_BY_UNIVERSITY = {
    "unam": 120,
    "ipn": 140,
    "exani2": 138,
}


def resolve_official_question_scale(university_id: str) -> int:
    uni = (university_id or "unam").strip().lower()
    return OFFICIAL_QUESTION_SCALE_BY_UNIVERSITY.get(uni, 120)


def build_achievements(summary, radar, guide_views_count, streak_days, target_university="unam"):
    """Builds 6 UniEXAMínate exam & study accreditation milestones."""
    axes_with_data = [a for a in radar["axes"] if a["answered_questions"] > 0]
    axes_passing = [a for a in axes_with_data if a["score_pct"] >= 70]
    best_score = summary["best_score_pct"]
    scale = resolve_official_question_scale(target_university)
    target_80_hits = round(0.8 * scale)

    return [
        {
            "id": "first_diagnostic",
            "title": "Diagnóstico Inicial",
            "description": "Completa tu primera evaluación diagnóstica para conocer tu nivel inicial por materia.",
            "badge_label": "Evaluación Base",
            "is_unlocked": summary["completed_diagnostics"] >= 1 or summary["total_attempts"] >= 1,
            "progress_pct": 100 if (summary["completed_diagnostics"] >= 1 or summary["total_attempts"] >= 1) else 0,
        },
        {
            "id": "simulator_120",
            "title": "Resistencia 120 Reactivos",
            "description": "Finaliza al menos un simulador completo de 120 preguntas.",
            "badge_label": "Simulador Completo",
            "is_unlocked": summary["completed_simulators_120"] >= 1,
            "progress_pct": 100 if summary["completed_simulators_120"] >= 1 else min(95, summary["total_attempts"] * 25),
        },
        {
            "id": "target_80",
            "title": "Zona de Aceptación (80%+)",
            "description": f"Alcanza un puntaje igual o superior a 80% ({target_80_hits}/{scale} aciertos) en una evaluación.",
            "badge_label": "Alto Desempeño",
            "is_unlocked": best_score >= 80,
            "progress_pct": min(100, round((best_score / 80.0) * 100)) if best_score > 0 else 0,
        },
        {
            "id": "balanced_radar",
            "title": "Equilibrio Multidisciplinario",
            "description": "Supera el 70% de precisión en al menos 3 áreas del perfil de dominio.",
            "badge_label": "3+ Áreas >= 70%",
            "is_unlocked": len(axes_passing) >= 3,
            "progress_pct": min(100, round((len(axes_passing) / 3.0) * 100)),
        },
        {
            "id": "guide_explorer",
            "title": "Lector de Guías y Temarios",
            "description": "Consulta al menos 3 guías de estudio o bibliografías en la sección de Recursos y Guías.",
            "badge_label": "Recursos PDF",
            "is_unlocked": guide_views_count >= 3,
            "progress_pct": min(100, round((guide_views_count / 3.0) * 100)),
        },
        {
            "id": "consistent_habit",
            "title": "Constancia Semanal",
            "description": "Mantén una racha activa de 5 o más días consecutivos de preparación.",
            "badge_label": "Racha >= 5 días",
            "is_unlocked": streak_days >= 5,
            "progress_pct": min(100, round((streak_days / 5.0) * 100)),
        },
    ]


DEFAULT_AREA_BY_UNIVERSITY = {
    "unam": "area-1",
    "ipn": "ipn-iycfm",
    "exani2": "exani2-ing",
}


def serialize_goal(goal_obj, target_university="unam", target_area_id="area-1"):
    today = timezone.localdate()
    if goal_obj is None:
        fallback_uni = (target_university or "unam").strip().lower()
        fallback_area = (target_area_id or DEFAULT_AREA_BY_UNIVERSITY.get(fallback_uni, "area-1")).strip().lower()
        return {
            "target_university": fallback_uni,
            "target_area_id": fallback_area,
            "target_career": "",
            "exam_date": None,
            "days_remaining": None,
            "target_score_pct": 80,
            "daily_study_minutes": 60,
        }
    days_remaining = max(0, (goal_obj.exam_date - today).days) if goal_obj.exam_date else None
    return {
        "target_university": goal_obj.target_university,
        "target_area_id": goal_obj.target_area_id,
        "target_career": goal_obj.target_career,
        "exam_date": goal_obj.exam_date.isoformat() if goal_obj.exam_date else None,
        "days_remaining": days_remaining,
        "target_score_pct": goal_obj.target_score_pct,
        "daily_study_minutes": goal_obj.daily_study_minutes,
    }


def _serialize_attempt_subject_breakdown(raw_breakdown):
    rows = []
    for item in raw_breakdown or []:
        if not isinstance(item, dict):
            continue
        total = max(0, int(item.get("total") or 0))
        if total <= 0:
            continue
        correct = max(0, min(total, int(item.get("correct") or 0)))
        sid = str(item.get("id") or item.get("subject_id") or "").strip().lower() or "general"
        _, default_label = resolve_subject_meta(sid, str(item.get("name") or ""))
        rows.append(
            {
                "id": sid,
                "name": str(item.get("name") or default_label).strip() or default_label,
                "correct": correct,
                "total": total,
                "percent": round((correct / total) * 100.0, 1),
            }
        )
    rows.sort(key=lambda r: (r["percent"], -r["total"]))
    return rows


def _serialize_attempt(attempt):
    scale = resolve_official_question_scale(attempt.university_id)
    score_pct = round(attempt.score_percent, 1)
    return {
        "id": str(attempt.id),
        "title": attempt.title,
        "exam_mode": attempt.exam_mode,
        "exam_mode_label": attempt.get_exam_mode_display(),
        "university_id": attempt.university_id,
        "area_id": attempt.area_id,
        "subject_id": attempt.subject_id,
        "score_percent": score_pct,
        "correct_answers": attempt.correct_answers,
        "total_questions": attempt.total_questions,
        "equivalent_120": attempt.equivalent_120,
        "official_scale": scale,
        "equivalent_score": round((score_pct / 100.0) * scale),
        "duration_seconds": attempt.duration_seconds,
        "timed_mode": attempt.timed_mode,
        "subject_breakdown": _serialize_attempt_subject_breakdown(attempt.subject_breakdown),
        "weak_topics": [clean_topic_label(t) for t in (attempt.weak_topics or []) if clean_topic_label(t)],
        "created_at": attempt.created_at.isoformat(),
    }


def _extract_profile_meta(user, request=None):
    is_directory_hidden = False
    avatar_url = None
    try:
        profile = user.profile
        is_directory_hidden = bool(profile.is_directory_hidden)
        if profile.profile_image:
            avatar_url = request.build_absolute_uri(profile.profile_image.url) if request else profile.profile_image.url
    except Profile.DoesNotExist:
        pass
    return is_directory_hidden, avatar_url


def _compute_student_metrics_from_collections(
    user,
    goal_obj,
    attempts,
    study_events,
    login_logs,
    include_details=True,
    default_university="unam",
    default_area_id="area-1",
):
    """Computes student analytics dictionary purely from in-memory collections."""
    goal_dict = serialize_goal(
        goal_obj,
        target_university=default_university,
        target_area_id=default_area_id,
    )
    attempts_desc = sorted(attempts, key=lambda a: a.created_at, reverse=True)
    attempts_asc = list(reversed(attempts_desc))

    total_attempts = len(attempts_asc)
    simulators_120 = [
        a
        for a in attempts_asc
        if a.exam_mode in {"simulador_120", "examen_personalizado"} and a.total_questions >= 120
    ]
    diagnostics = [a for a in attempts_asc if a.exam_mode in {"diagnostico_simple", "diagnostico_completo"}]

    scores = [a.score_percent for a in attempts_asc]
    total_questions_answered = sum(a.total_questions for a in attempts_asc)
    total_correct_answers = sum(a.correct_answers for a in attempts_asc)
    avg_score = (
        round((total_correct_answers / total_questions_answered) * 100.0, 1)
        if total_questions_answered > 0
        else 0.0
    )
    simulators_questions = sum(a.total_questions for a in simulators_120)
    simulators_correct = sum(a.correct_answers for a in simulators_120)
    simulators_avg_score = (
        round((simulators_correct / simulators_questions) * 100.0, 1)
        if simulators_questions > 0
        else 0.0
    )
    best_score = round(max(scores), 1) if scores else 0.0
    latest_score = round(attempts_desc[0].score_percent, 1) if attempts_desc else 0.0
    target_uni = goal_dict.get("target_university", "unam")
    target_area = goal_dict.get("target_area_id", "area-1")
    official_scale = resolve_official_question_scale(target_uni)
    equivalent_120 = round((avg_score / 100.0) * 120) if total_attempts > 0 else 0
    equivalent_score = round((avg_score / 100.0) * official_scale) if total_attempts > 0 else 0
    min_full_q = 90 if target_uni == "exani2" else 110
    full_simulators = [
        a for a in attempts_asc if a.exam_mode in {"simulador_120", "examen_personalizado"} and a.total_questions >= min_full_q
    ]

    total_seconds = sum((a.duration_seconds or 0) for a in attempts_asc) + sum((e.duration_seconds or 0) for e in study_events)
    total_study_hours = round(total_seconds / 3600.0, 1)
    guide_views_count = sum(
        1
        for e in study_events
        if e.activity_type in {"guide_pdf", "bibliography_pdf", "subject_pdf", "syllabus_review"}
    )

    heatmap_history, active_dates = build_heatmap_history(attempts_asc, study_events, login_logs, days=126)
    streak_days = compute_streak_days(active_dates)

    target_pct = goal_dict["target_score_pct"] or 80
    # Readiness blends achieved average vs user target + breadth of practiced attempts
    readiness_raw = (avg_score / target_pct) * 85.0 + min(15.0, len(simulators_120) * 5.0 + guide_views_count * 1.5)
    readiness_pct = min(100, round(readiness_raw)) if total_attempts > 0 else min(15, guide_views_count * 3)

    last_login_dt = max((l.created_at for l in login_logs), default=None)
    active_days_126 = sum(1 for cell in heatmap_history if cell["level"] > 0)

    # Risk detection heuristic based only on genuine inactivity or low accuracy
    days_since_joined = (timezone.localdate() - _to_local_date(user.date_joined)).days if user.date_joined else 0
    is_at_risk = bool(
        (total_attempts > 0 and avg_score < 60.0)
        or (total_attempts == 0 and days_since_joined >= 14 and active_days_126 == 0)
    )

    radar = build_student_radar(attempts_asc) if include_details else None
    weak_topics = build_weak_topics_summary(attempts_desc) if include_details else []
    exam_structure = (
        build_route_exam_structure(target_uni, target_area, radar["subjects"], weak_topics)
        if include_details and radar
        else None
    )
    projected_score = (
        exam_structure["projected_score"]
        if exam_structure and exam_structure.get("projected_score") is not None
        else equivalent_score
    )
    projected_pct = (
        exam_structure["projected_pct"]
        if exam_structure and exam_structure.get("projected_pct") is not None
        else avg_score
    )

    summary = {
        "total_attempts": total_attempts,
        "completed_simulators_120": len(simulators_120),
        "completed_full_simulators": len(full_simulators),
        "completed_diagnostics": len(diagnostics),
        "average_score_pct": avg_score,
        "simulators_avg_score_pct": simulators_avg_score,
        "best_score_pct": best_score,
        "latest_score_pct": latest_score,
        "equivalent_120": equivalent_120,
        "official_scale": official_scale,
        "equivalent_score": equivalent_score,
        "projected_score": projected_score,
        "projected_pct": projected_pct,
        "readiness_pct": readiness_pct,
        "total_study_hours": total_study_hours,
        "total_questions_answered": total_questions_answered,
        "streak_days": streak_days,
        "guide_views_count": guide_views_count,
        "is_at_risk": is_at_risk,
    }

    login_stats = {
        "total_logins": len(login_logs),
        "last_login": last_login_dt.isoformat() if last_login_dt else None,
        "active_days_126": active_days_126,
        "total_study_hours": total_study_hours,
    }

    if not include_details:
        return {
            "goal": goal_dict,
            "summary": summary,
            "login_stats": login_stats,
        }

    radar["exam_structure"] = exam_structure
    progression = [_serialize_attempt(a) for a in attempts_asc[-24:]]
    attempts_history = [_serialize_attempt(a) for a in attempts_desc[:200]]

    recent_activities = [
        {
            "id": str(e.id),
            "activity_type": e.activity_type,
            "activity_label": e.get_activity_type_display(),
            "university_id": e.university_id,
            "area_id": e.area_id,
            "subject_id": e.subject_id,
            "resource_title": e.resource_title,
            "duration_seconds": e.duration_seconds,
            "created_at": e.created_at.isoformat(),
        }
        for e in sorted(study_events, key=lambda x: x.created_at, reverse=True)[:15]
    ]

    achievements = build_achievements(
        summary,
        radar,
        guide_views_count,
        streak_days,
        target_university=target_uni,
    )
    suggested_action = build_suggested_action(
        goal_dict,
        summary,
        radar,
        weak_topics,
        attempts_asc,
        exam_structure=exam_structure,
    )

    return {
        "goal": goal_dict,
        "summary": summary,
        "radar": radar,
        "score_progression": progression,
        "attempts_history": attempts_history,
        "weak_topics": weak_topics,
        "achievements": achievements,
        "suggested_action": suggested_action,
        "recent_activities": recent_activities,
        "engagement_history": {
            "days": len(heatmap_history),
            "history": heatmap_history,
        },
        "login_stats": login_stats,
    }


def build_student_dashboard_payload(user, request=None, exam_filter="all", area_filter="all"):
    """Builds full analytics payload for an individual student, optionally scoped to one Route."""
    normalized_exam = (exam_filter or "all").strip().lower()
    normalized_area = (area_filter or "all").strip().lower()

    goals_qs = StudentStudyGoal.objects.filter(user=user)
    fallback_uni = "unam"
    fallback_area = "area-1"

    if normalized_exam and normalized_exam != "all":
        fallback_uni = normalized_exam
        fallback_area = (
            normalized_area
            if (normalized_area and normalized_area != "all")
            else DEFAULT_AREA_BY_UNIVERSITY.get(normalized_exam, "area-1")
        )
        route_goals_qs = goals_qs.filter(target_university__iexact=normalized_exam)
        if normalized_area and normalized_area != "all":
            goal_obj = route_goals_qs.filter(target_area_id__iexact=normalized_area).first()
        else:
            goal_obj = route_goals_qs.first()
    else:
        goal_obj = goals_qs.first()

    cutoff = timezone.now() - timedelta(days=126)
    attempts_qs = ExamAttempt.objects.filter(user=user).order_by("created_at")
    study_events_qs = StudyActivityEvent.objects.filter(user=user, created_at__gte=cutoff).order_by("-created_at")

    if normalized_exam and normalized_exam != "all":
        attempts_qs = attempts_qs.filter(university_id__iexact=normalized_exam)
        study_events_qs = study_events_qs.filter(university_id__iexact=normalized_exam)
    if normalized_area and normalized_area != "all":
        attempts_qs = attempts_qs.filter(area_id__iexact=normalized_area)
        study_events_qs = study_events_qs.filter(area_id__iexact=normalized_area)

    attempts = list(attempts_qs)
    study_events = list(study_events_qs)
    login_logs = list(LoginLog.objects.filter(user=user, created_at__gte=cutoff).order_by("-created_at"))

    metrics = _compute_student_metrics_from_collections(
        user,
        goal_obj,
        attempts,
        study_events,
        login_logs,
        include_details=True,
        default_university=fallback_uni,
        default_area_id=fallback_area,
    )

    _, avatar_url = _extract_profile_meta(user, request=request)

    return {
        "student": {
            "id": str(user.id),
            "public_id": user.public_id or str(user.id),
            "full_name": user.full_name or user.username or user.email,
            "email": user.email,
            "avatar_url": avatar_url,
            "student_group": (
                {"id": str(user.student_group.id), "name": user.student_group.name}
                if user.student_group
                else None
            ),
        },
        **metrics,
    }


def get_client_ip(request):
    if not request:
        return None
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def build_instructor_dashboard_payload(
    accessor,
    request=None,
    group_id="all",
    exam_filter="all",
    log_access=False,
    summary_only=True,
    page=1,
    page_size=25,
    search="",
):
    """Aggregates cohort analytics for instructors with batched prefetching, pagination, and FERPA controls."""
    cutoff = timezone.now() - timedelta(days=126)
    week_ago = timezone.now() - timedelta(days=7)
    instructor_emails = get_instructor_emails()
    is_privileged_viewer = bool(accessor and (accessor.is_superuser or accessor.is_staff))

    users_qs = (
        User.objects.filter(account_status="active")
        .select_related("student_group", "profile", "role", "institution")
        .prefetch_related(
            Prefetch("study_goals", queryset=StudentStudyGoal.objects.order_by("-updated_at")),
            Prefetch("exam_attempts", queryset=ExamAttempt.objects.order_by("created_at")),
            Prefetch(
                "study_activities",
                queryset=StudyActivityEvent.objects.filter(created_at__gte=cutoff).order_by("-created_at"),
            ),
            Prefetch("login_logs", queryset=LoginLog.objects.filter(created_at__gte=cutoff).order_by("-created_at")),
        )
        .order_by("first_name", "last_name", "email")
    )

    if group_id == "unassigned":
        users_qs = users_qs.filter(student_group__isnull=True)
    elif group_id and group_id != "all":
        users_qs = users_qs.filter(student_group_id=group_id)

    all_active_users = list(users_qs)
    normalized_exam = (exam_filter or "all").strip().lower()
    needle = (search or "").strip().lower()

    students_payload = []
    student_obj_by_id = {}

    for student in all_active_users:
        attempts = list(student.exam_attempts.all())
        if is_teacher_or_vip_user(student, instructor_emails=instructor_emails) and len(attempts) == 0:
            continue

        is_directory_hidden, avatar_url = _extract_profile_meta(student, request=request)
        if is_directory_hidden and not is_privileged_viewer:
            continue

        study_events = list(student.study_activities.all())
        login_logs = list(student.login_logs.all())
        student_goals = list(student.study_goals.all())
        goal_obj = student_goals[0] if student_goals else None

        if normalized_exam and normalized_exam != "all":
            matching_goal = next(
                (g for g in student_goals if (g.target_university or "").lower() == normalized_exam),
                None,
            )
            filtered_attempts = [a for a in attempts if (a.university_id or "").lower() == normalized_exam]
            filtered_study_events = [e for e in study_events if (e.university_id or "").lower() == normalized_exam]
            if matching_goal is None and not filtered_attempts:
                continue
            goal_obj = matching_goal or goal_obj
            attempts = filtered_attempts
            study_events = filtered_study_events

        if needle:
            hay = " ".join(
                [
                    student.full_name or "",
                    student.username or "",
                    student.email or "",
                    student.public_id or "",
                    goal_obj.target_career if goal_obj else "",
                ]
            ).lower()
            if needle not in hay:
                continue

        metrics = _compute_student_metrics_from_collections(
            student,
            goal_obj,
            attempts,
            study_events,
            login_logs,
            include_details=not summary_only,
        )

        active_recently = (
            any(a.created_at >= week_ago for a in attempts)
            or any(e.created_at >= week_ago for e in study_events)
            or any(l.created_at >= week_ago for l in login_logs)
        )

        sid = str(student.id)
        student_obj_by_id[sid] = student
        students_payload.append(
            {
                "id": sid,
                "public_id": student.public_id or sid,
                "full_name": student.full_name or student.username or student.email,
                "first_name": student.first_name,
                "last_name": student.last_name,
                "email": student.email,
                "avatar_url": avatar_url,
                "is_active": student.is_active,
                "active_last_7d": active_recently,
                "is_directory_hidden": is_directory_hidden,
                "institution": student.institution.name if student.institution else None,
                "student_group": (
                    {"id": str(student.student_group.id), "name": student.student_group.name}
                    if student.student_group
                    else None
                ),
                "date_joined": student.date_joined.isoformat() if student.date_joined else None,
                **metrics,
            }
        )

    with_attempts = [s for s in students_payload if s["summary"]["total_attempts"] > 0]
    avg_cohort_score = (
        round(sum(s["summary"]["average_score_pct"] for s in with_attempts) / len(with_attempts), 1)
        if with_attempts
        else 0.0
    )

    cohort_kpis = {
        "total_students": len(students_payload),
        "active_students_7d": sum(1 for s in students_payload if s["active_last_7d"]),
        "students_with_attempts": len(with_attempts),
        "avg_cohort_score_pct": avg_cohort_score,
        "total_simulators_120": sum(s["summary"]["completed_simulators_120"] for s in students_payload),
        "at_risk_count": sum(1 for s in students_payload if s["summary"]["is_at_risk"]),
    }

    safe_page_size = max(1, min(100, int(page_size or 25)))
    total_count = len(students_payload)
    total_pages = max(1, math.ceil(total_count / safe_page_size)) if total_count > 0 else 1
    safe_page = max(1, min(total_pages, int(page or 1)))
    start_idx = (safe_page - 1) * safe_page_size
    paginated_students = students_payload[start_idx : start_idx + safe_page_size]

    if log_access and accessor and paginated_students:
        client_ip = get_client_ip(request)
        endpoint = request.path if request else "/api/v1/exams/instructor/students-progress/"
        EducationalRecordAccessLog.objects.bulk_create(
            [
                EducationalRecordAccessLog(
                    accessor=accessor,
                    student=student_obj_by_id[item["id"]],
                    endpoint=endpoint,
                    ip_address=client_ip,
                    justification=f"Consulta de tablero docente (filtro grupo={group_id}, examen={exam_filter})",
                )
                for item in paginated_students
                if item["id"] in student_obj_by_id
            ]
        )

    groups_qs = (
        StudentGroup.objects.annotate(
            annotated_student_count=Count("students", filter=Q(students__account_status="active"))
        )
        .order_by("name")
    )
    groups_data = [
        {"id": str(g.id), "name": g.name, "student_count": g.annotated_student_count}
        for g in groups_qs
    ]

    pending_whitelist_emails = []
    if is_privileged_viewer:
        paid_whitelist = {email.lower() for email in getattr(settings, "PAID_WHITELIST", set()) if email}
        if paid_whitelist:
            existing_lower = {
                email.lower()
                for email in User.objects.values_list("email", flat=True)
                if email
            }
            pending_whitelist_emails = sorted(email for email in paid_whitelist if email not in existing_lower)

    return {
        "cohort_kpis": cohort_kpis,
        "pagination": {
            "page": safe_page,
            "page_size": safe_page_size,
            "total_count": total_count,
            "total_pages": total_pages,
            "has_next": safe_page < total_pages,
            "has_previous": safe_page > 1,
        },
        "groups": groups_data,
        "students": paginated_students,
        "pending_whitelist_emails": pending_whitelist_emails,
    }
