import random
import re
import time
from urllib.parse import urlencode

from django.db.models import Q

from apps.exams.models import ExamQuestion

TOPIC_CODE_PREFIX_RE = re.compile(r"(^\s*|·\s+)\d+(?:\.\d+)*\.?\s*-\s*")


def clean_topic_label(raw_topic, fallback=""):
    """Strips internal syllabus numbering codes (e.g. '16.5.0.0.0.- ') and trailing dots for clean student display."""
    text = str(raw_topic or "").strip()
    if not text:
        return str(fallback or "").strip()
    cleaned = TOPIC_CODE_PREFIX_RE.sub(r"\1", text).strip()
    cleaned = re.sub(r"\.+$", "", cleaned).strip()
    return cleaned or str(fallback or "").strip()

OPTION_LETTERS = ("A", "B", "C", "D")
PRACTICE_DEFAULT_COUNT = 12
DIAGNOSTIC_DEFAULT_COUNT = 40
MAX_SESSION_QUESTIONS = 180

UNAM_AREA_SUBJECTS = {
    "area-1": [
        ("matematicas", "Matemáticas", 26, True),
        ("espanol", "Español", 18, False),
        ("fisica", "Física", 16, True),
        ("quimica", "Química", 10, False),
        ("biologia", "Biología", 10, False),
        ("historia-universal", "Historia Universal", 10, False),
        ("historia-mexico", "Historia de México", 10, False),
        ("literatura", "Literatura", 10, False),
        ("geografia", "Geografía", 10, False),
    ],
    "area-2": [
        ("matematicas", "Matemáticas", 24, False),
        ("espanol", "Español", 18, False),
        ("biologia", "Biología", 13, True),
        ("quimica", "Química", 13, True),
        ("fisica", "Física", 12, False),
        ("historia-universal", "Historia Universal", 10, False),
        ("historia-mexico", "Historia de México", 10, False),
        ("literatura", "Literatura", 10, False),
        ("geografia", "Geografía", 10, False),
    ],
    "area-3": [
        ("matematicas", "Matemáticas", 24, False),
        ("espanol", "Español", 18, False),
        ("historia-universal", "Historia Universal", 14, True),
        ("historia-mexico", "Historia de México", 14, True),
        ("fisica", "Física", 10, False),
        ("quimica", "Química", 10, False),
        ("biologia", "Biología", 10, False),
        ("literatura", "Literatura", 10, False),
        ("geografia", "Geografía", 10, False),
    ],
    "area-4": [
        ("matematicas", "Matemáticas", 22, False),
        ("espanol", "Español", 18, False),
        ("filosofia", "Filosofía", 10, True),
        ("literatura", "Literatura", 10, True),
        ("fisica", "Física", 10, False),
        ("quimica", "Química", 10, False),
        ("biologia", "Biología", 10, False),
        ("historia-universal", "Historia Universal", 10, False),
        ("historia-mexico", "Historia de México", 10, False),
        ("geografia", "Geografía", 10, False),
    ],
}

IPN_AREA_SUBJECTS = {
    "ipn-iycfm": [
        ("matematicas", "Matemáticas", 32, True),
        ("comprension-lectora", "Comprensión Lectora", 17, False),
        ("redaccion-indirecta", "Redacción Indirecta", 17, False),
        ("fisica", "Física", 15, True),
        ("quimica", "Química", 14, False),
        ("ingles", "Inglés", 9, False),
        ("historia-mexico", "Historia de México", 8, False),
        ("biologia", "Biología", 8, False),
    ],
    "ipn-cmb": [
        ("matematicas", "Matemáticas", 28, False),
        ("comprension-lectora", "Comprensión Lectora", 17, False),
        ("redaccion-indirecta", "Redacción Indirecta", 17, False),
        ("quimica", "Química", 15, True),
        ("biologia", "Biología", 15, True),
        ("fisica", "Física", 11, False),
        ("ingles", "Inglés", 9, False),
        ("historia-mexico", "Historia de México", 8, False),
    ],
    "ipn-csa": [
        ("matematicas", "Matemáticas", 30, True),
        ("redaccion-indirecta", "Redacción Indirecta", 21, False),
        ("comprension-lectora", "Comprensión Lectora", 17, False),
        ("historia-mexico", "Historia de México", 13, True),
        ("fisica", "Física", 11, False),
        ("quimica", "Química", 10, False),
        ("biologia", "Biología", 9, False),
        ("ingles", "Inglés", 9, False),
    ],
}

EXANI_AREA_PRESETS = {
    "exani2-ing": [
        ("comprension-lectora", "Comprensión Lectora", 30, False),
        ("redaccion-indirecta", "Redacción Indirecta", 30, False),
        ("pensamiento-matematico", "Pensamiento Matemático", 30, False),
        ("calculo", "Cálculo Diferencial e Integral", 24, True),
        ("fisica", "Física", 24, True),
    ],
    "exani2-salud": [
        ("comprension-lectora", "Comprensión Lectora", 30, False),
        ("redaccion-indirecta", "Redacción Indirecta", 30, False),
        ("pensamiento-matematico", "Pensamiento Matemático", 30, False),
        ("premedicina", "Premedicina", 48, True),
    ],
    "exani2-sociales": [
        ("comprension-lectora", "Comprensión Lectora", 30, False),
        ("redaccion-indirecta", "Redacción Indirecta", 30, False),
        ("pensamiento-matematico", "Pensamiento Matemático", 30, False),
        ("administracion", "Administración", 24, True),
        ("economia", "Economía", 24, True),
    ],
    "exani2-humanidades": [
        ("comprension-lectora", "Comprensión Lectora", 30, False),
        ("redaccion-indirecta", "Redacción Indirecta", 30, False),
        ("pensamiento-matematico", "Pensamiento Matemático", 30, False),
        ("literatura", "Literatura", 24, True),
        ("filosofia", "Filosofía", 24, True),
    ],
}

UNAM_DIRECT_SUBJECTS = {
    "matematicas",
    "espanol",
    "fisica",
    "quimica",
    "biologia",
    "historia-universal",
    "historia-mexico",
    "literatura",
    "geografia",
    "filosofia",
}


def _resolve_subject_queryset(subject_id, university_id, area_id):
    """Returns a filtered ExamQuestion queryset only for authentic domain matches (never fabricating modules)."""
    clean_subj = (subject_id or "").strip().lower()
    base_qs = ExamQuestion.objects.filter(is_active=True)

    if clean_subj in UNAM_DIRECT_SUBJECTS:
        return base_qs.filter(subject_id=clean_subj)
    if clean_subj == "calculo":
        return base_qs.filter(subject_id="matematicas").filter(
            Q(topic__startswith="15.") | Q(topic__startswith="16.") | Q(topic__startswith="17.")
        )
    if clean_subj == "aritmetica":
        return base_qs.filter(subject_id="matematicas", topic__startswith="1.")
    if clean_subj == "historia":
        return base_qs.filter(subject_id__in=("historia-mexico", "historia-universal"))
    if clean_subj == "ciencias-experimentales":
        return base_qs.filter(subject_id__in=("fisica", "quimica", "biologia"))
    return ExamQuestion.objects.none()


def _distribute_diagnostic_quotas(subject_specs, target_total=DIAGNOSTIC_DEFAULT_COUNT):
    """Applies Hamilton largest-remainder rounding so diagnostic quotas match area weights and sum to target_total."""
    if not subject_specs:
        return []
    total_weight = sum(item[2] for item in subject_specs) or len(subject_specs)
    exact = [(idx, (item[2] / total_weight) * target_total) for idx, item in enumerate(subject_specs)]
    floors = [max(1, int(val)) for _, val in exact]

    while sum(floors) > target_total:
        # Reduce non-highlighted / largest buckets cleanly while keeping >= 1
        reducible = [i for i, v in enumerate(floors) if v > 1]
        if not reducible:
            break
        idx_max = max(reducible, key=lambda i: (floors[i], not subject_specs[i][3]))
        floors[idx_max] -= 1

    remainders = sorted(
        ((exact[i][1] - int(exact[i][1]), subject_specs[i][3], i) for i in range(len(subject_specs))),
        reverse=True,
    )
    pos = 0
    while sum(floors) < target_total and pos < len(remainders):
        _, _, idx = remainders[pos]
        floors[idx] += 1
        pos += 1

    return [(subject_specs[i][0], subject_specs[i][1], floors[i]) for i in range(len(subject_specs))]


def _resolve_default_specs(university_id, area_id):
    uni = (university_id or "unam").strip().lower()
    area = (area_id or "area-1").strip().lower()
    if uni == "ipn":
        return IPN_AREA_SUBJECTS.get(area) or IPN_AREA_SUBJECTS["ipn-iycfm"]
    if uni == "exani2":
        return EXANI_AREA_PRESETS.get(area) or EXANI_AREA_PRESETS["exani2-ing"]
    return UNAM_AREA_SUBJECTS.get(area) or UNAM_AREA_SUBJECTS["area-1"]


def _build_question_asset_url(question_id, slot, raw_path, university_id="", area_id=""):
    if not str(raw_path or "").strip():
        return None
    params = {}
    if university_id:
        params["university_id"] = university_id
    if area_id:
        params["area_id"] = area_id
    query = f"?{urlencode(params)}" if params else ""
    return f"/exams/assets/{question_id}/{slot}/{query}"


def _serialize_session_question(
    q,
    assigned_subject_id,
    assigned_subject_name,
    *,
    session_university_id="",
    session_area_id="",
):
    opts = q.options if isinstance(q.options, list) and len(q.options) == 4 else ["", "", "", ""]
    idx = q.correct_index if 0 <= int(q.correct_index) <= 3 else 0
    letter = OPTION_LETTERS[idx]
    correct_text = opts[idx] if idx < len(opts) else ""
    clean_topic = clean_topic_label(q.topic, assigned_subject_name or q.subject_name)

    explanation = (q.explanation or "").strip()
    has_exp_image = bool(str(q.explanation_image or "").strip())
    if not explanation and not has_exp_image:
        correct_desc = f"{letter}) {correct_text}" if correct_text else f"Opción {letter}"
        parts = [f"Respuesta correcta: {correct_desc}."]
        if clean_topic:
            parts.append(f"Tema evaluado: {clean_topic}.")
        if q.learning_outcome:
            parts.append(q.learning_outcome.strip())
        explanation = " ".join(parts)

    opt_imgs_raw = (
        q.option_images if isinstance(q.option_images, list) and len(q.option_images) == 4 else []
    )
    option_image_urls = (
        [
            _build_question_asset_url(
                q.id, f"option-{opt_idx}", opt_imgs_raw[opt_idx], session_university_id, session_area_id
            )
            for opt_idx in range(4)
        ]
        if any(str(item or "").strip() for item in opt_imgs_raw)
        else []
    )

    return {
        "id": f"db-{q.subject_id}-{q.source_key}",
        "dbId": str(q.id),
        "sourceKey": q.source_key,
        "subjectId": q.subject_id,
        "subjectName": q.subject_name,
        "assignedSubjectId": assigned_subject_id,
        "assignedSubjectName": assigned_subject_name,
        "topic": clean_topic,
        "readingTitle": (q.reading_title or "").strip(),
        "readingText": (q.reading_text or "").strip(),
        "stem": q.stem,
        "stemImageUrl": _build_question_asset_url(
            q.id, "stem", q.stem_image, session_university_id, session_area_id
        ),
        "options": opts,
        "optionImageUrls": option_image_urls,
        "correctIndex": idx,
        "explanation": explanation,
        "explanationImageUrl": _build_question_asset_url(
            q.id, "explanation", q.explanation_image, session_university_id, session_area_id
        ),
        "guideSubjectId": assigned_subject_id or q.subject_id,
        "paraphraseStatus": q.paraphrase_status,
    }


def _pick_ids_for_subject(subject_id, university_id, area_id, count, exclude_pks):
    qs = _resolve_subject_queryset(subject_id, university_id, area_id)
    candidates = list(qs.exclude(pk__in=exclude_pks).values_list("pk", "areas"))
    if not candidates:
        return []

    uni = (university_id or "unam").strip().lower()
    area = (area_id or "").strip().lower()

    if uni == "unam" and area in UNAM_AREA_SUBJECTS:
        area_matched = [pk for pk, areas in candidates if isinstance(areas, list) and area in areas]
        others = [pk for pk, areas in candidates if not (isinstance(areas, list) and area in areas)]
        primary_pool = area_matched if area_matched else others
        if len(primary_pool) >= count:
            return random.sample(primary_pool, count)
        picked = list(primary_pool)
        random.shuffle(picked)
        remaining = count - len(picked)
        if others and area_matched:
            picked.extend(random.sample(others, min(remaining, len(others))))
        return picked

    all_pks = [pk for pk, _ in candidates]
    if len(all_pks) <= count:
        random.shuffle(all_pks)
        return all_pks
    return random.sample(all_pks, count)


def build_secure_exam_session(
    *,
    exam_mode,
    university_id="unam",
    area_id="area-1",
    area_number="Área I",
    subject_id="",
    subject_name="",
    allocations=None,
    timed_mode=False,
    title="",
):
    """Assembles an authenticated exam session from private DB ExamQuestion records."""
    mode = (exam_mode or "simulador_120").strip().lower()
    uni = (university_id or "unam").strip().lower()
    area = (area_id or "area-1").strip().lower()
    default_specs = _resolve_default_specs(uni, area)

    if mode == "practica_asignatura" and subject_id:
        clean_subj = subject_id.strip().lower()
        clean_name = (subject_name or clean_subj).strip()
        target_allocs = [(clean_subj, clean_name, PRACTICE_DEFAULT_COUNT)]
        instant_feedback = True
    elif mode in {"diagnostico_simple", "diagnostico_completo"}:
        target_allocs = _distribute_diagnostic_quotas(default_specs, DIAGNOSTIC_DEFAULT_COUNT)
        instant_feedback = False
    else:
        if isinstance(allocations, list) and allocations:
            target_allocs = []
            running_total = 0
            for entry in allocations:
                if not isinstance(entry, dict):
                    continue
                sid = str(entry.get("id") or "").strip().lower()
                sname = str(entry.get("name") or sid).strip()
                qty = max(0, int(entry.get("questions") or 0))
                if not sid or qty <= 0:
                    continue
                allowed_qty = min(qty, MAX_SESSION_QUESTIONS - running_total)
                if allowed_qty <= 0:
                    break
                target_allocs.append((sid, sname, allowed_qty))
                running_total += allowed_qty
        else:
            target_allocs = [(sid, sname, qty) for sid, sname, qty, _ in default_specs]
        instant_feedback = False

    used_pks = set()
    picked_specs = []  # list of (pk, assigned_subj_id, assigned_subj_name)
    missing_allocations = []

    for sid, sname, qty in target_allocs:
        chosen_pks = _pick_ids_for_subject(sid, uni, area, qty, used_pks)
        for pk in chosen_pks:
            used_pks.add(pk)
            picked_specs.append((pk, sid, sname))
        if len(chosen_pks) < qty:
            missing_allocations.append(
                {
                    "id": sid,
                    "name": sname,
                    "requested": qty,
                    "filled": len(chosen_pks),
                    "missing": qty - len(chosen_pks),
                }
            )

    question_by_pk = (
        ExamQuestion.objects.in_bulk([pk for pk, _, _ in picked_specs]) if picked_specs else {}
    )
    serialized_questions = []
    for pk, assigned_sid, assigned_sname in picked_specs:
        q_obj = question_by_pk.get(pk)
        if q_obj is not None:
            serialized_questions.append(
                _serialize_session_question(
                    q_obj,
                    assigned_sid,
                    assigned_sname,
                    session_university_id=uni,
                    session_area_id=area,
                )
            )

    # Shuffle order inside diagnostics/simulators? Keep subject order grouped or lightly shuffled within block;
    # keeping grouped or balanced order matches official booklet flow (Matemáticas -> Español -> ...).
    total_db_count = len(serialized_questions)
    total_requested = sum(q for _, _, q in target_allocs)
    duration_limit_seconds = total_requested * 90 if timed_mode else 0

    if mode == "practica_asignatura" and subject_id:
        subtitle = f"Práctica focalizada en {subject_name or subject_id} · Retroalimentación inmediata"
    elif mode in {"diagnostico_simple", "diagnostico_completo"}:
        subtitle = f"{area_number} · Evaluación diagnóstica ({total_requested} reactivos)"
    elif mode == "examen_personalizado":
        subtitle = f"{area_number} · Simulación de {total_requested} reactivos"
    else:
        subtitle = f"{area_number} · Simulación oficial de {total_requested} reactivos"

    return {
        "sessionId": f"db_sess_{int(time.time() * 1000)}",
        "examMode": mode,
        "universityId": uni,
        "areaId": area,
        "subjectId": (subject_id or "").strip().lower(),
        "title": title or f"{area_number} · Evaluación",
        "subtitle": subtitle,
        "timedMode": bool(timed_mode),
        "durationLimitSeconds": duration_limit_seconds,
        "instantFeedbackAllowed": instant_feedback,
        "questions": serialized_questions,
        "missingAllocations": missing_allocations,
        "bankOrigin": "database" if not missing_allocations else ("hybrid" if total_db_count > 0 else "prototype"),
    }
