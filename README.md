# MLLPBench 医院 HL7/MLLP 接口机母仓

**所属领域**：系统与存储 · 畸形字节流对抗编解码  
**场景**：住院系统集成 · HL7 v2 文本经 MLLP 帧界（`0x0B` … `0x1C 0x0D`）进出；消息**落地册**与**拒收廊**分轨。

与 `50-walseg`（WAL 页式段卷）、`pulsegrid` / `ribwave` / `drumcan` 线**架构正交**：本仓不使用 WAL 页或槽本，切口通过 **段型目录**（`seg_catalog/segments/<段型>/`）发现登记。

## 一键起栈

```bash
docker compose up -d --build
```

浏览器打开：`http://127.0.0.1:15428/`  
默认值班账号：`mllp01` / `mllp01`

## 本地开发（秒级 pytest）

```powershell
cd projects/51-mllpbench
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
$env:PYTHONPATH="backend"
$env:MLLPBENCH_DB="data/mllpbench.sqlite"
$env:MLLPBENCH_FIXTURES="fixtures"
uvicorn mllpbench.app:app --host 127.0.0.1 --port 15426
```

另开终端：

```powershell
pytest -q
python scripts/count_loc.py
```

## 目录要点

| 路径 | 说明 |
| --- | --- |
| `backend/mllpbench/framing/` | MLLP 编解码与字节流扫描 |
| `backend/mllpbench/hl7/` | 段扫描、转义、校验 |
| `backend/mllpbench/router/` | 院内路由档案与环检测 |
| `backend/mllpbench/ledger/` | 落地册 / 拒收廊 / 归档读 |
| `backend/mllpbench/seg_catalog/` | **段型目录**切口登记（15 空桩） |
| `static/` | Vue3 控制台：入站大厅、落地册、拒收廊、段型目录 |
| `fixtures/` | 患者名册、归档 HL7 样本 |

## 环境变量

- `MLLPBENCH_DB`：SQLite 路径（默认 `data/mllpbench.sqlite`）
- `MLLPBENCH_FIXTURES`：种子目录（默认 `fixtures`）

## 切口空桩（段型目录）

共 15 个 slug，见 `ops/plans/50-52_系统存储_畸形字节流_三仓切口规划.md` 中 `51-mllpbench` 表；除下列已接线切口外，其余 `wired()` 均为 `false`，供后续功能题埋雷。

### mllpbench-03 · SEG · seg_len_lie（已接线，乙路径）

SEG 段带长度头 `SEG|LEN|<声明字节长度>|`，检验口按字节对账
（`backend/mllpbench/hl7/seg_len_audit.py`）：声明长度 > 实际剩余字节余量判
`seg_len_lie_over`，短报判 `seg_len_lie_under`，声明值不可解析判
`seg_len_lie_bad_decl`。

落库策略拍定**乙路径 `reject_corridor_isolate`**（甲路径整批连坐明确禁用，
常量 `DISALLOWED_POLICY` 留档）：

- 虚报段消息单独剥入**拒收廊**持久化留证（原报、字节数、口径入 detail），
  **正式落地册零增、不占在途深度**；
- 同批 MLLP 字节包里各段长度吻合的合规消息照常升册，拒收与落地各自计账；
- 双通道并发同一虚报段经存储写锁串行化，两边均拒、无一双升册。

复现样本：`fixtures/hl7_samples/ml_slg_03.hl7`（控制号 ML-SLG-03，声明 5000 字节、
实际余量 16 字节，越界 4984 字节），同批混装包 `fixtures/bytes/ml_slg_03_batch.b64`。
检验口端点：`POST /api/ingest/sample_slg03` 与 `/api/ingest/sample_slg03_batch`。
运行时验证见 `tests/test_seg_len_lie.py`（含 400 轮轰炸零崩溃与拒收尾延迟预算）。