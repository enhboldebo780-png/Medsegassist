# MedSegAssist — Frontend

Дүрс оношилгооны сегментчилэл, тайлбарлалтын туслах системийн веб интерфэйс (судалгааны прототип).
Next.js 15 · React 19 · TypeScript · Tailwind CSS.

Хариуцагч: О. Энхболд (Frontend ба UX)

## Ажиллуулах

```bash
npm install
cp .env.example .env.local   # анхдагчаар mock горим
npm run dev                  # http://localhost:3000
```

Mock горимд дурын имэйл, 4-өөс дээш тэмдэгттэй нууц үгээр нэвтэрнэ. Mock өгөгдөл хөтөч дээр
үүсгэгддэг 256×256 зураг ба маск бөгөөд бодит өвчтөний өгөгдөл биш.

## Backend холбох

1. `.env.local`:
   ```
   NEXT_PUBLIC_API_URL=https://<backend-хаяг>
   NEXT_PUBLIC_USE_MOCK=false
   ```
2. Backend нь **`docs/API_CONTRACT.md`**-д заасан 12 endpoint-ийг хэрэгжүүлнэ. JSON-ийн яг бүтэц нь
   `src/lib/api/types.ts`-д байгаа (хоёр зөрвөл `types.ts` зөв).
3. Шалгах зүйл:
   - CORS: frontend-ийн домэйн, `http://localhost:3000`
   - Маск: **алдагдалгүй PNG label map** (пиксел = ангиллын дугаар). JPEG болохгүй.
   - Зургийн URL-д CORS header байх ёстой, үгүй бол canvas маскийг уншиж чадахгүй.

## Бүтэц

```
src/
  app/
    login/                  S-01 Нэвтрэх (FR-01)
    studies/                S-02 Шинжилгээний жагсаалт (FR-02, 03)
    studies/new/            S-03 Байршуулах (FR-04, 05, 19)
    studies/[id]/           S-04 Харагч: CT/MRI зүсэлттэй, рентген/хэт авиан 2D (FR-06…13, 17, 20, 21)
    studies/[id]/report/    S-05/S-06 Дүгнэлт засах, батлах, татгалзах, PDF (FR-14…16)
  components/
    viewer/ImageViewer.tsx  canvas дээр зураг + эрхтэн/эмгэгийн label map давхарлах
    viewer/LayerPanel.tsx   давхарга асаах/унтраах, тунгалаг байдал
    viewer/ResultPanel.tsx  хэмжилт, AI тайлбар + эх сурвалж, загварын мэдээлэл, асуулт
  lib/
    api/types.ts            ★ Backend-тэй тохирох гэрээ
    api/http.ts             бодит FastAPI client
    api/mock.ts, synth.ts   backend-гүй ажиллах mock
    labelmap.ts             label map → өнгөт давхарга (unit тесттэй)
    dicom.ts                DICOM толгойгоос модаль унших (unit тесттэй)
docs/API_CONTRACT.md        Backend багт өгөх баримт
```

## Шалгах

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Дизайн ба шаардлагатай уялдаа

| Шаардлага | Хаана хэрэгжсэн |
|---|---|
| NFR-05 «Урьдчилсан — эмч батална», «загварын итгэлцэл» | `AiBadge`, `Disclaimer`, жагсаалт ба тайлан |
| FR-20 Илрээгүй үеийн анхааруулга | `ResultPanel` → AI тайлбар таб, `LayerPanel` |
| FR-21 Загварын мэдээлэл | `ResultPanel` → «Загварын мэдээлэл» |
| NFR-07 Өнгө + хэлбэр | Эрхтэн: хүрээ+дүүргэлт; эмгэг: тасархай хүрээ |
| NFR-09 Нууцлал | Зөвхөн нууцалсан ID харуулна |
| NFR-10 Монгол хэл | Бүх текст монгол |

## Мэдэгдэж буй хязгаарлалт

- Харагч нь Cornerstone3D биш, canvas дээр ажилладаг: ML pipeline 256×256 2D PNG гаргадаг тул
  энэ нь хангалттай бөгөөд хөнгөн. Анхны DICOM-г бүтэн нарийвчлалаар харах шаардлага гарвал
  `ImageViewer`-ийг Cornerstone3D-ээр солих боломжтой (props нь ижил хэвээр).
- Нэвтрэлт нь `POST /auth/login` → Bearer token. Supabase Auth ашиглах бол `lib/auth.tsx`-д
  `@supabase/supabase-js`-ийн `signInWithPassword`-ийг холбоно.
- Админ дэлгэц (FR-18, Could) хийгдээгүй.
