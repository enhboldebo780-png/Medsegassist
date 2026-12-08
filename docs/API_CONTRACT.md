# MedSegAssist — Frontend ↔ Backend API гэрээ (v0.1)

Энэ баримт frontend-ийн хүлээж буй REST API-г тодорхойлно. TypeScript-ийн яг ижил төрлүүд нь
`src/lib/api/types.ts`-д байгаа: **хоёр баримт зөрвөл `types.ts` зөв**.

- Суурь хаяг: `NEXT_PUBLIC_API_URL` (жишээ `https://medsegassist-api.onrender.com`)
- JSON талбар бүр **camelCase**. FastAPI/Pydantic дээр:
  ```python
  from pydantic import BaseModel, ConfigDict
  from pydantic.alias_generators import to_camel

  class CamelModel(BaseModel):
      model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
  ```
  Route бүрт `response_model_by_alias=True` (анхдагч утга) байх ёстой.
- Нэвтрэлт: `Authorization: Bearer <token>`. Token хүчингүй бол `401`.
- Алдаа: HTTP 4xx/5xx + `{"detail": "<монгол мессеж>", "code": "<заавал биш>"}`. Frontend `detail`-ийг хэрэглэгчид шууд харуулна.
- CORS: Vercel домэйн болон `http://localhost:3000`-ийг зөвшөөрнө.
- Огноо: ISO 8601 (`2026-12-08T09:12:00Z`).
- Өвчтөний нэр, РД API-аар хэзээ ч ирэхгүй, зөвхөн нууцалсан ID (NFR-09).

## Endpoint-ийн жагсаалт

| # | Method | Path | Body | Хариу | FR / UC |
|---|---|---|---|---|---|
| 1 | POST | `/auth/login` | `{email, password}` | `LoginResponse` | FR-01 / UC-01 |
| 2 | GET | `/studies` | query: `q, modality, status, date` | `Study[]` | FR-02, FR-03 |
| 3 | POST | `/studies` | `multipart/form-data`: `file, modality, bodyPart, organ?, note?` | `Study` (`status: "processing"`) | FR-04, 05, 19 / UC-02 |
| 4 | GET | `/studies/{id}` | — | `Study` (явцтай) | UC-02 |
| 5 | POST | `/studies/{id}/retry` | — | `Study` | UC-02 E2 |
| 6 | GET | `/studies/{id}/result` | — | `AnalysisResult` | FR-06…13, 20, 21 / UC-03, 04 |
| 7 | POST | `/studies/{id}/chat` | `{question}` | `ChatMessage` | FR-17 / UC-07 |
| 8 | GET | `/studies/{id}/report` | — | `Report` | UC-05 |
| 9 | PUT | `/studies/{id}/report` | `{text}` | `Report` | FR-14 |
| 10 | POST | `/studies/{id}/report/approve` | `{text}` | `Report` | FR-15 |
| 11 | POST | `/studies/{id}/report/reject` | `{reason}` (хоосон бол 422) | `Report` | FR-15 |
| 12 | GET | `/studies/{id}/report.pdf` | — | `application/pdf` | FR-16 / UC-06 |

`/studies/{id}/result` нь шинжилгээ боловсруулагдаж байхад эсвэл алдаатай үед `409` буцаана.

## Боловсруулалтын явц (2 шаттай pipeline)

`POST /studies` хариугаа **шууд** (AI дуусахыг хүлээлгүй) буцаана. Frontend `GET /studies/{id}`-г
2 секунд тутам дуудаж `stage`-ийг харуулна:

```
upload → organ → pathology → explanation → done
         (1-р шат)  (2-р шат)   (RAG + LLM)
```

`stage = "done"` болоход `status = "ready"`. Алдаа гарвал `status = "error"`, `errorMessage` бөглөнө.
FastAPI дээр `BackgroundTasks` эсвэл queue ашиглаж болно.

## Маскийн формат (Q-1-ийн санал)

ML pipeline 256×256 2D зураг гаргадаг тул зүсэлт бүрт **3 PNG** өгнө:

| Талбар | Агуулга |
|---|---|
| `imageUrl` | 8-bit саарал зураг. CT бол −200…300 HU цонхоор 0–255 болгосон |
| `organMaskUrl` | **label map**: пикселийн утга = `LabelDef.value` (kind `organ`), 0 = дэвсгэр |
| `pathologyMaskUrl` | **label map**: пикселийн утга = `LabelDef.value` (kind `pathology`), 0 = дэвсгэр |

- PNG нь **алдагдалгүй, grayscale эсвэл RGB** байна (frontend R сувгийг уншина). JPEG болохгүй: утга эвдэрнэ.
- Илрэл байхгүй зүсэлтэд бүтэн хар PNG эсвэл `null`.
- URL нь backend-ийн static хаяг эсвэл Supabase Storage-ийн signed URL байж болно. Хөтчөөс `<img>`-ээр
  ачаалагдана, тиймээс **CORS header** (`Access-Control-Allow-Origin`) заавал. Үгүй бол canvas
  пикселийг уншиж чадахгүй ("tainted canvas").
- X-ray, хэт авиан: `slices` массив 1 элементтэй.

Python жишээ:

```python
import numpy as np
from PIL import Image
# pred: (256, 256) int массив, утга нь ангиллын индекс
Image.fromarray(pred.astype(np.uint8), mode="L").save(path, format="PNG")
```

## Жишээ хариу: `GET /studies/CT-0142/result`

```json
{
  "studyId": "CT-0142",
  "width": 256,
  "height": 256,
  "pixelSpacingMm": [1.5, 1.5],
  "labels": [
    {"kind": "organ", "value": 1, "key": "liver", "name": "Элэг", "color": "#F59E0B"},
    {"kind": "organ", "value": 2, "key": "spleen", "name": "Дэлүү"},
    {"kind": "pathology", "value": 1, "key": "liver_tumor", "name": "Элэгний хавдар", "color": "#E11D48"}
  ],
  "slices": [
    {"index": 0, "imageUrl": "https://…/CT-0142/img_000.png",
     "organMaskUrl": "https://…/CT-0142/organ_000.png",
     "pathologyMaskUrl": "https://…/CT-0142/path_000.png"}
  ],
  "defaultSliceIndex": 11,
  "findings": [
    {"labelValue": 1, "name": "Элэгний хавдар", "confidence": 0.87, "sliceIndices": [9, 10, 11, 12, 13]}
  ],
  "measurements": [
    {"kind": "organ", "labelValue": 1, "name": "Элэг", "sliceIndex": 11,
     "areaPixels": 6120, "areaCm2": 137.7, "percentOfOrgan": null},
    {"kind": "pathology", "labelValue": 1, "name": "Элэгний хавдар", "sliceIndex": 11,
     "areaPixels": 380, "areaCm2": 8.6, "percentOfOrgan": 6.2}
  ],
  "explanation": {
    "text": "Элэгний баруун дэлбэнд … голомт тэмдэглэгдсэн [1]. … зөвлөсөн [2].",
    "citations": [
      {"id": 1, "title": "Сегментчиллийн загварын гаралт", "source": "unet_ct_mc_guided.pt"},
      {"id": 2, "title": "<удирдамжийн нэр>", "source": "<хуудас>"}
    ]
  },
  "model": {
    "pathologyModel": "unet_ct_mc_guided.pt",
    "organModel": "TotalSegmentator",
    "dataset": "FLARE PancancerCTSeg",
    "testDice": 0.376,
    "diceKind": "олон ангилал"
  }
}
```

Анхаарах зүйл:

- `confidence` бол **загварын итгэлцэл** (0–1), эмнэлзүйн магадлал биш. UI үүнийг тэгж нэрлэнэ (NFR-05).
- `findings: []` = загвар эмгэг илрүүлээгүй. UI «илрээгүй нь эмгэггүй гэсэн үг биш» гэсэн анхааруулга харуулна (FR-20).
- `pixelSpacingMm` мэдэгдэхгүй бол `null`, `areaCm2` ч `null`. UI пиксел ба %-иар харуулна (Q-6).
- `explanation.text` доторх `[n]` нь `citations[].id`-тай таарах ёстой.
- `labels[].color` заавал биш. Өгөөгүй бол frontend өөрийн палитраас өгнө.

## Бусад төрлүүд

`Study`, `Report`, `ChatMessage`, `LoginResponse` болон бусдыг `src/lib/api/types.ts`-аас харна уу.
Тайлбар бүр тэнд комментоор бичигдсэн.

## Нээлттэй асуулт (судалгааны баримтын Q-1…Q-8)

- **Q-1** Маскийн формат: дээрх label map PNG-г санал болгож байна. ML баг зөвшөөрөх үү?
- **Q-2** CT-ийн нэг шинжилгээ хэдэн секунд боловсруулагдах вэ? (Frontend 60 с-ээс удаан бол жагсаалт руу буцаахыг санал болгоно.)
- **Q-6** `pixelSpacingMm`-ийг 256×256 болгосны дараа тооцож буцаах уу?
- **Q-7** Ангиллын монгол нэр (`labels[].name`)-ийг хэн батлах вэ?
- **Q-8** `model.testDice`-ийг API-д оруулах уу?
