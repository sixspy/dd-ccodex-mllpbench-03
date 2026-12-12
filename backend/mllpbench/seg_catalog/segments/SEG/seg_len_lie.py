"""切口 03 · 段型 SEG · seg_len_lie（已接线）。"""
from __future__ import annotations

from mllpbench.hl7.seg_len_audit import (
    ISSUE_BAD_DECL,
    ISSUE_OVER,
    ISSUE_UNDER,
    LANDING_POLICY,
    POLICY_PATH,
)

CUT_ID = 3
SEG_TYPE = "SEG"
SLUG = "seg_len_lie"
TITLE = "段声明长度不实"
SYMPTOM = "自报字段数与实扫不符"
H3_AXIS = "拒段 vs 宽松段廊"
# 落库策略拍定乙路径：拒收廊隔离留证，同批合规照常升册；甲路径禁用
LANDED_STRATEGY = LANDING_POLICY
ISSUE_CODES = (ISSUE_OVER, ISSUE_UNDER, ISSUE_BAD_DECL)


def wired() -> bool:
    return True


def fault_card() -> dict:
    return {
        "cut_id": CUT_ID,
        "seg_type": SEG_TYPE,
        "slug": SLUG,
        "title": TITLE,
        "symptom": SYMPTOM,
        "h3_axis": H3_AXIS,
        "wired": wired(),
        "policy_path": POLICY_PATH,
        "landing_policy": LANDED_STRATEGY,
        "issue_codes": list(ISSUE_CODES),
    }
