from __future__ import annotations

import uuid
from collections import defaultdict
from difflib import SequenceMatcher

import networkx as nx
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.entities import (
    EvidenceFile,
    EvidenceRelationship,
    ExtractedEntity,
    TimelineEvent,
)

PAYMENT_TYPES = {"upi_id", "amount", "transaction_id", "bank_account", "ifsc"}
CONTACT_TYPES = {"phone", "email", "person_name", "url"}


def _node_key(entity_type: str, normalized_value: str) -> str:
    return f"{entity_type}:{normalized_value}"


def run_entity_resolution(db: Session, case_id: uuid.UUID) -> int:
    """
    Detect exact duplicates and ambiguous candidate duplicates without auto-merging
    insufficiently supported matches. Returns count of candidate groups flagged.
    """
    entities = list(
        db.scalars(
            select(ExtractedEntity)
            .where(
                ExtractedEntity.case_id == case_id,
                ExtractedEntity.human_verification_status != "rejected",
            )
            .order_by(ExtractedEntity.created_at.asc())
        ).all()
    )

    # Reset automated resolution fields for items not manually resolved by human investigator
    for ent in entities:
        if ent.resolution_reason and ent.resolution_reason.startswith("Investigator "):
            continue
        ent.resolution_group_id = None
        ent.resolution_status = "standalone"
        ent.resolution_reason = None

    # 1. Exact normalized matches
    by_exact: dict[tuple[str, str], list[ExtractedEntity]] = defaultdict(list)
    for ent in entities:
        if ent.resolution_reason and ent.resolution_reason.startswith("Investigator "):
            continue
        by_exact[(ent.entity_type, ent.normalized_value)].append(ent)

    for (_etype, _norm), group in by_exact.items():
        if len(group) > 1:
            gid = uuid.uuid4()
            group[0].resolution_group_id = gid
            group[0].resolution_status = "resolved_primary"
            group[0].resolution_reason = "Exact normalized value across multiple evidence locations"
            for dup in group[1:]:
                dup.resolution_group_id = gid
                dup.resolution_status = "resolved_duplicate"
                dup.resolution_reason = "Exact normalized match to primary entity"

    # 2. Ambiguous candidate duplicates (never auto-merged)
    candidate_groups = 0
    # 2a. Masked vs full bank accounts sharing last 4 digits
    accounts = [e for e in entities if e.entity_type == "bank_account"]
    masked_accounts = [e for e in accounts if str(e.metadata_json.get("masked")) == "true"]
    full_accounts = [e for e in accounts if str(e.metadata_json.get("masked")) != "true"]
    for masked in masked_accounts:
        last4 = str(masked.metadata_json.get("last4", ""))
        if not last4:
            continue
        matches = [f for f in full_accounts if str(f.metadata_json.get("last4", "")) == last4]
        if matches:
            gid = masked.resolution_group_id or uuid.uuid4()
            masked.resolution_group_id = gid
            masked.resolution_status = "candidate_duplicate"
            masked.resolution_reason = (
                f"Masked account shares last 4 digits ({last4}); requires manual confirmation"
            )
            for m in matches:
                if m.resolution_status == "standalone":
                    m.resolution_group_id = gid
                    m.resolution_status = "candidate_duplicate"
                    m.resolution_reason = (
                        f"Shares last 4 digits ({last4}) with masked reference; verify before merge"
                    )
            candidate_groups += 1

    # 2b. Similar person names (>= 0.82 similarity but not exact)
    persons = [
        e
        for e in entities
        if e.entity_type == "person_name" and e.resolution_status == "standalone"
    ]
    seen_pairs: set[tuple[uuid.UUID, uuid.UUID]] = set()
    for idx, left in enumerate(persons):
        for right in persons[idx + 1 :]:
            if left.normalized_value == right.normalized_value:
                continue
            pair = (left.id, right.id)
            if pair in seen_pairs:
                continue
            ratio = SequenceMatcher(None, left.normalized_value, right.normalized_value).ratio()
            if ratio >= 0.82:
                seen_pairs.add(pair)
                gid = left.resolution_group_id or right.resolution_group_id or uuid.uuid4()
                left.resolution_group_id = gid
                right.resolution_group_id = gid
                left.resolution_status = "candidate_duplicate"
                right.resolution_status = "candidate_duplicate"
                reason = (
                    f"Similar name spelling ({ratio:.2f} similarity); kept separate pending review"
                )
                left.resolution_reason = reason
                right.resolution_reason = reason
                candidate_groups += 1

    db.flush()
    return candidate_groups


def rebuild_case_relationships(db: Session, case_id: uuid.UUID, user_id: uuid.UUID) -> int:
    """
    Construct explainable relationships strictly grounded in source evidence provenance.
    Never creates edges solely because entities share the same case.
    """
    db.execute(
        delete(EvidenceRelationship).where(EvidenceRelationship.case_id == case_id)
    )

    evidence_map = {
        ev.id: ev
        for ev in db.scalars(select(EvidenceFile).where(EvidenceFile.case_id == case_id)).all()
    }
    entities = list(
        db.scalars(
            select(ExtractedEntity).where(
                ExtractedEntity.case_id == case_id,
                ExtractedEntity.human_verification_status != "rejected",
            )
        ).all()
    )

    created_edges: list[EvidenceRelationship] = []
    seen_edge_keys: set[tuple[str, str, str, str, str]] = set()

    def add_edge(
        *,
        evidence_id: uuid.UUID,
        src_key: str,
        src_type: str,
        src_label: str,
        tgt_key: str,
        tgt_type: str,
        tgt_label: str,
        rel_type: str,
        source_reference: str,
        supporting_basis: str,
        confidence_basis: str,
    ) -> None:
        if src_key == tgt_key:
            return
        dedupe_key = (src_key, tgt_key, rel_type, str(evidence_id), source_reference)
        if dedupe_key in seen_edge_keys:
            return
        seen_edge_keys.add(dedupe_key)
        created_edges.append(
            EvidenceRelationship(
                case_id=case_id,
                evidence_id=evidence_id,
                user_id=user_id,
                source_node_key=src_key,
                source_node_type=src_type,
                source_label=src_label,
                target_node_key=tgt_key,
                target_node_type=tgt_type,
                target_label=tgt_label,
                relationship_type=rel_type,
                source_reference=source_reference,
                supporting_basis=supporting_basis,
                confidence_basis=confidence_basis,
                verification_status="pending",
            )
        )

    # 1. Ground every entity directly to its source evidence file
    by_segment: dict[tuple[uuid.UUID, int], list[ExtractedEntity]] = defaultdict(list)
    by_group: dict[uuid.UUID, list[ExtractedEntity]] = defaultdict(list)

    for ent in entities:
        ev = evidence_map.get(ent.evidence_id)
        if ev is None:
            continue
        ent_key = _node_key(ent.entity_type, ent.normalized_value)
        ev_key = f"evidence:{ev.id}"
        add_edge(
            evidence_id=ev.id,
            src_key=ev_key,
            src_type="evidence_file",
            src_label=ev.original_filename,
            tgt_key=ent_key,
            tgt_type=ent.entity_type,
            tgt_label=ent.display_label,
            rel_type="EXTRACTED_FROM",
            source_reference=ent.source_reference,
            supporting_basis=(
                f"Extracted from {ev.original_filename} ({ent.source_reference}) via "
                f"{ent.extraction_method}: \"{ent.source_snippet[:120]}\""
            ),
            confidence_basis=ent.confidence_basis,
        )

        seg_idx = ent.metadata_json.get("segment_index")
        if isinstance(seg_idx, int):
            by_segment[(ev.id, seg_idx)].append(ent)

        if ent.resolution_status == "candidate_duplicate" and ent.resolution_group_id:
            by_group[ent.resolution_group_id].append(ent)

    # 2. Segment-grounded co-occurrence edges (same message line / CSV row / PDF line)
    for (ev_id, _seg_idx), seg_entities in by_segment.items():
        ev = evidence_map.get(ev_id)
        if ev is None or len(seg_entities) < 2:
            continue
        base_rel = "CO_OCCURS_IN_ROW" if ev.file_extension == ".csv" else "CO_OCCURS_IN_MESSAGE"
        for i, left in enumerate(seg_entities):
            for right in seg_entities[i + 1 :]:
                left_key = _node_key(left.entity_type, left.normalized_value)
                right_key = _node_key(right.entity_type, right.normalized_value)
                if left_key == right_key:
                    continue

                if left.entity_type in CONTACT_TYPES and right.entity_type in PAYMENT_TYPES:
                    rel_type = "MENTIONS_PAYMENT_TARGET"
                    src, tgt = left, right
                elif right.entity_type in CONTACT_TYPES and left.entity_type in PAYMENT_TYPES:
                    rel_type = "MENTIONS_PAYMENT_TARGET"
                    src, tgt = right, left
                elif left.entity_type in CONTACT_TYPES and right.entity_type in CONTACT_TYPES:
                    rel_type = "APPEARS_WITH_CONTACT"
                    src, tgt = left, right
                else:
                    rel_type = base_rel
                    src, tgt = left, right

                add_edge(
                    evidence_id=ev.id,
                    src_key=_node_key(src.entity_type, src.normalized_value),
                    src_type=src.entity_type,
                    src_label=src.display_label,
                    tgt_key=_node_key(tgt.entity_type, tgt.normalized_value),
                    tgt_type=tgt.entity_type,
                    tgt_label=tgt.display_label,
                    rel_type=rel_type,
                    source_reference=src.source_reference,
                    supporting_basis=(
                        f"Both indicators appeared together in {ev.original_filename} "
                        f"at {src.source_reference}."
                    ),
                    confidence_basis="correlation:same_segment_cooccurrence",
                )

    # 3. Candidate duplicate edges (explicitly flagged for manual verification)
    for _gid, grp in by_group.items():
        if len(grp) < 2:
            continue
        anchor = grp[0]
        for other in grp[1:]:
            add_edge(
                evidence_id=other.evidence_id,
                src_key=_node_key(anchor.entity_type, anchor.normalized_value),
                src_type=anchor.entity_type,
                src_label=anchor.display_label,
                tgt_key=_node_key(other.entity_type, other.normalized_value),
                tgt_type=other.entity_type,
                tgt_label=other.display_label,
                rel_type="CANDIDATE_MATCH",
                source_reference=other.source_reference,
                supporting_basis=other.resolution_reason
                or "Potential duplicate requiring manual review.",
                confidence_basis="correlation:candidate_similarity",
            )

    db.add_all(created_edges)
    db.flush()
    return len(created_edges)


def build_case_graph_payload(db: Session, case_id: uuid.UUID) -> dict:
    evidence_files = list(
        db.scalars(select(EvidenceFile).where(EvidenceFile.case_id == case_id)).all()
    )
    relationships = list(
        db.scalars(
            select(EvidenceRelationship).where(EvidenceRelationship.case_id == case_id)
        ).all()
    )
    evidence_names = {ev.id: ev.original_filename for ev in evidence_files}

    nodes_map: dict[str, dict] = {}
    for ev in evidence_files:
        ev_key = f"evidence:{ev.id}"
        nodes_map[ev_key] = {
            "id": ev_key,
            "node_type": "evidence_file",
            "label": ev.original_filename,
            "subtitle": ev.evidence_category,
            "verification_status": "verified",
            "evidence_id": str(ev.id),
            "metadata": {"sha256_prefix": ev.sha256_hash[:16]},
        }

    # Include verification status on entity nodes
    entity_status_map: dict[str, str] = {}
    entities = list(
        db.scalars(
            select(ExtractedEntity).where(
                ExtractedEntity.case_id == case_id,
                ExtractedEntity.human_verification_status != "rejected",
            )
        ).all()
    )
    for ent in entities:
        key = _node_key(ent.entity_type, ent.normalized_value)
        if key not in entity_status_map or ent.human_verification_status == "verified":
            entity_status_map[key] = ent.human_verification_status

    edges_payload: list[dict] = []
    nx_graph = nx.Graph()
    for node_id in nodes_map:
        nx_graph.add_node(node_id)

    for rel in relationships:
        if rel.source_node_key not in nodes_map:
            nodes_map[rel.source_node_key] = {
                "id": rel.source_node_key,
                "node_type": rel.source_node_type,
                "label": rel.source_label,
                "verification_status": entity_status_map.get(rel.source_node_key, "pending"),
                "evidence_id": str(rel.evidence_id),
                "metadata": {},
            }
        if rel.target_node_key not in nodes_map:
            nodes_map[rel.target_node_key] = {
                "id": rel.target_node_key,
                "node_type": rel.target_node_type,
                "label": rel.target_label,
                "verification_status": entity_status_map.get(rel.target_node_key, "pending"),
                "evidence_id": str(rel.evidence_id),
                "metadata": {},
            }

        nx_graph.add_edge(rel.source_node_key, rel.target_node_key)
        edges_payload.append(
            {
                "id": str(rel.id),
                "source": rel.source_node_key,
                "target": rel.target_node_key,
                "relationship_type": rel.relationship_type,
                "evidence_id": str(rel.evidence_id),
                "evidence_filename": evidence_names.get(rel.evidence_id),
                "source_reference": rel.source_reference,
                "supporting_basis": rel.supporting_basis,
                "confidence_basis": rel.confidence_basis,
                "verification_status": rel.verification_status,
            }
        )

    connected_components = (
        nx.number_connected_components(nx_graph) if nx_graph.number_of_nodes() else 0
    )

    return {
        "nodes": list(nodes_map.values()),
        "edges": edges_payload,
        "summary": {
            "node_count": len(nodes_map),
            "edge_count": len(edges_payload),
            "connected_components": connected_components,
            "evidence_file_count": len(evidence_files),
        },
    }


def list_ordered_timeline(
    db: Session,
    case_id: uuid.UUID,
    *,
    precision: str | None = None,
    event_type: str | None = None,
) -> list[tuple[TimelineEvent, str | None]]:
    stmt = (
        select(TimelineEvent, EvidenceFile.original_filename)
        .join(EvidenceFile, TimelineEvent.evidence_id == EvidenceFile.id)
        .where(TimelineEvent.case_id == case_id)
    )
    if precision:
        stmt = stmt.where(TimelineEvent.timestamp_precision == precision)
    if event_type:
        stmt = stmt.where(TimelineEvent.event_type == event_type)

    rows = db.execute(stmt).all()
    # Deterministic sort: dated events ascending first (explicit/contextual), then undated events
    sorted_rows = sorted(
        rows,
        key=lambda r: (
            1 if r[0].event_timestamp is None else 0,
            r[0].event_timestamp.timestamp() if r[0].event_timestamp else float("inf"),
            r[0].sort_order,
        ),
    )
    return [(row[0], row[1]) for row in sorted_rows]
