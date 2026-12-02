# StudyGraph AI — Sunum Öncesi RAG ve Backend Kritik Düzeltme Raporu

- **Tarih:** 1 Aralık 2026
- **Branch:** `feature/rag-presentation-fixes` (taban: `origin/feature/rag-system` @ `7f13292`)
- **Kapsam:** RAG `code_example` modu düzeltmesi, Ollama (`qwen3:4b`) yanıt süresi optimizasyonu, gerçek uçtan uca RAG testi ve Auth / RBAC / Question Bank / Exams regression doğrulaması.
- **Referans QA Raporu:** `docs/QA_FULL_SYSTEM_REPORT.md` (`local/full-system-test` @ `02fc2d5`)

---

## 1. Tespit Edilen Sorunlar

1. **RAG `code_example` Modunun Kod Üretmemesi (`DEF-03`):**
   - `mode="code_example"` (`AnswerMode.PYTHON_EXAMPLE`) ile yapılan gerçek Ollama (`qwen3:4b`) sorgularında model, Markdown fenced code block (` ```python ... ``` `) içeren bir kod örneği üretmek yerine ders materyalindeki metni özetledi (`has_code_block: false`).
   - Ders materyallerinde doğrudan kod bulunmadığında model, yeni açıklayıcı örnek kod yazıp bunu "materyalden türetilmiş örnek" olarak etiketleyemedi.
2. **RAG Yanıt Sürelerinin Yüksek Olması ve Cold-Start / KV-Cache Kayıpları (`DEF-03`):**
   - QA raporunda `topic_explanation` 22.60 sn, `code_example` 24.02 sn, `exercise` 37.15 sn ve tarayıcı sorgusu >45 sn olarak ölçülmüştü.
   - `OllamaLLMClient` payload'ında `keep_alive` parametresi gönderilmediği için Ollama varsayılan 5 dakika sonunda modeli VRAM'den boşaltıyor, soğuk yeniden yükleme (+3.1 sn) ve tam prompt yeniden değerlendirme (+6.35 sn) gecikmesine yol açıyordu.
   - `PromptBuilder`, moda özel yönergeyi (`_MODE_INSTRUCTIONS[mode]`) ve `retry_hint`'i `system_prompt` içine eklediği için mod değişiminde `system_prompt` değişiyor, Ollama'nın KV-cache öneki bozuluyor (`prompt_eval_s` 0.08 sn yerine 3.6–6.3 sn sürüyordu).
   - `exercise` modunda uzunluk/format kısıtı olmadığı için `qwen3:4b` önce tüm PDF içeriğini özetleyip sonra soru üretiyor (243+ token → 21–37 sn).
   - `code_example` modunda `llm_max_output_tokens=512` sınırı JSON-escaped kod yanıtları için kesilme (JSON truncation → retry → 2× gecikme) riski taşıyordu; ayrıca küçük yerel modellerin nadiren kapanış ` ``` ` işaretini unutması Markdown render bozulmasına yol açabiliyordu.
3. **Not — Qwen3 `think` Davranışı İncelemesi:**
   - Mevcut `OllamaLLMClient` kodunda `"think": False` **zaten aktif** olduğu ve Ollama `0.40.18` ile `thinking_chars = 0` döndüğü ölçümlerle doğrulandı. Dolayısıyla gecikmenin kaynağı Qwen3 thinking modu değil; donanım sınırları (Apple M1, 8 GB RAM, 3.8 GB swap kullanımı altında ~12–15.5 tok/sn), `keep_alive` eksikliği, KV-cache invalidation ve aşırı uzun/tekrarlı yanıt üretimi olarak belirlendi.

---

## 2. Sorunların Kök Nedenleri

| Sorun | Kök Neden | Etki |
|---|---|---|
| `code_example` modunda kod yerine özet dönmesi | `_BASE_SYSTEM_PROMPT` Kural 1'in ("Base your answer ONLY on the excerpts inside `<course_materials>`") PDF'te birebir geçmeyen açıklayıcı kod yazma yönergesiyle çelişmesi + mod yönergesinin `system_prompt` içinde üretime uzak kalması nedeniyle 4B modelin varsayılan özetlemeye düşmesi. | `qwen3:4b` her seferinde materyali özetledi, kod bloğu üretmedi. |
| Mod geçişlerinde yüksek `prompt_eval_s` (3.6–6.3 sn) | `mode_instruction` ve `retry_hint` metinlerinin `system_prompt`'a eklenmesi nedeniyle Ollama KV-cache prefix'inin her mod değişiminde geçersiz olması. | Her sorguda gereksiz 3–6 sn prefill gecikmesi. |
| Oturum arası soğuk yükleme (+3.1 sn + prefill) | `OllamaLLMClient` içinde `keep_alive` gönderilmemesi (Ollama varsayılanı 5 dk). | Kısa aralardan sonra ilk soruda cold-start gecikmesi. |
| `exercise` modunun 21–37 sn sürmesi | Çıktı formatı ve uzunluk sınırı verilmediği için modelin tüm materyali tekrar özetlemesi (240+ token). | Donanım hızı (~13–15 tok/sn) nedeniyle gereksiz 10–25 sn ek süre. |
| Kod yanıtlarında JSON kesilme / kapanmamış fence riski | `max_output_tokens=512` değerinin JSON kaçış karakterli kod yanıtlarında yetersiz kalabilmesi ve tek sayılı ` ``` ` kapanış kontrolünün olmaması. | Retry nedeniyle 2× gecikme veya bozuk Markdown çıktısı. |

---

## 3. Değiştirilen Dosyalar

Yalnızca sorumlu olunan backend RAG modülleri ve ilgili test/örnek yapılandırma dosyaları güncellenmiştir. **Frontend dosyalarına, diğer ekip üyelerinin modüllerine ve veritabanı şemasına dokunulmamıştır.**

- `backend/app/rag/generation/prompt_builder.py`
- `backend/app/rag/generation/ollama_client.py`
- `backend/app/services/rag_assistant_service.py`
- `backend/app/core/config.py`
- `backend/app/api/dependencies/rag.py`
- `backend/.env.example`
- `backend/tests/rag/test_generation_and_assistant.py`
- `docs/RAG_PRESENTATION_FIX_REPORT.md` (bu rapor)

---

## 4. Yapılan Düzeltmeler ve Gerekçeleri

1. **`PromptBuilder` (`backend/app/rag/generation/prompt_builder.py`):**
   - Kural 1 netleştirildi: Olgusal bilgiler yalnızca `<course_materials>` içinden alınır; `code_example` veya `exercise` modunda materyaldeki kavramları uygulayan **yeni açıklayıcı kod / alıştırma** üretilebileceği, ancak bunun **asla materyalden birebir alıntı gibi gösterilmeyeceği** açıkça belirtildi.
   - `system_prompt` tüm modlar ve retry'lar için **sabit** bırakıldı (Ollama KV-cache prefix yeniden kullanımı).
   - Mod yönergesi (`<task>...</task>`) ve `retry_hint`, `user_prompt` sonuna (üretime en yakın konuma) taşındı.
   - `AnswerMode.PYTHON_EXAMPLE` yönergesi 3 zorunlu parçalı yapıya kavuşturuldu:
     - (a) Materyalden türetilmiş örnek olduğuna dair 1 cümlelik uyarı (`"Aşağıdaki kod, ders materyalindeki bilgilere dayanarak hazırlanmış örnek bir uygulamadır; materyalden birebir alınmamıştır."`),
     - (b) Kapatılmış, kısa (8–15 satır) Markdown fenced code block (` ```python ... ``` `),
     - (c) Kapanış ` ``` ` sonrası `Açıklama:` / `Explanation:` ile başlayan ve `[S#]` kaynak atfı içeren kısa mantık açıklaması.
   - `AnswerMode.EXPLAIN` (en fazla ~120 kelime / 2 kısa paragraf) ve `AnswerMode.EXERCISE` (3 kısa satır: Alıştırma + İpucu + Beklenen cevap `[S#]`) için özlülük kısıtları eklendi.
   - Prompt injection koruması (`untrusted_data="true"`), `[S#]` kaynak atıf kuralları ve yetersiz kaynak reddi (`sufficient_context: false`) tamamen korundu.
2. **`OllamaLLMClient` (`backend/app/rag/generation/ollama_client.py`):**
   - `keep_alive` parametresi (varsayılan `"30m"`) `/api/chat` payload'ına eklendi; sunum boyunca model VRAM'de sıcak tutulur.
   - `think: False`, loopback URL kısıtı ve strict JSON doğrulaması korundu.
   - `_close_unbalanced_code_fence()` yardımcı fonksiyonu eklendi: model kapanış ` ``` ` işaretini unutursa güvenli biçimde kapatır, dengeli bloklara dokunmaz.
3. **`RagAssistantService` (`backend/app/services/rag_assistant_service.py`):**
   - `CODE_EXAMPLE_MIN_OUTPUT_TOKENS = 768` ve `_max_output_tokens_for(mode, configured)` eklendi. `code_example` modunda JSON kesilip retry tetiklenmesini önlemek için minimum 768 token tabanı uygulanır; `explain` ve `exercise` modları mevcut `512` sınırında kalır.
4. **Yapılandırma (`backend/app/core/config.py`, `backend/app/api/dependencies/rag.py`, `backend/.env.example`):**
   - `Settings.ollama_keep_alive` (`default="30m"`, regex doğrulamalı `^-?\d+(\.\d+)?[smh]?$`) eklendi ve `get_llm_client()` üzerinden `OllamaLLMClient`'a bağlandı.
5. **RAG Regression Testleri (`backend/tests/rag/test_generation_and_assistant.py`):**
   - KV-cache `system_prompt` sabitliği, `<task>` yerleşimi ve `PYTHON_EXAMPLE` yönerge doğrulaması.
   - `OllamaLLMClient` `keep_alive` payload'ı ve dengesiz ` ``` ` fence onarım testi.
   - `Settings.ollama_keep_alive` varsayılan ve doğrulama testi.
   - `RagAssistantService` `PYTHON_EXAMPLE` token tabanı (`768`) ve kaynaklı kod bloğu yanıtı testi.

---

## 5. Değişiklik Öncesi ve Sonrası Performans Karşılaştırması

- **Donanım ve Ortam:** Apple M1, **8 GB RAM** (ölçüm sırasında ~3.8 GB swap aktif, `llama-server` ~3.75 GB, Docker + Python + Chrome + IDE açık), Ollama `0.40.18`, model `qwen3:4b` (4.0B, `Q4_K_M`, 100% GPU, `num_ctx=4096`, `think=false`).
- **Ölçüm Yöntemi:** Aynı Zeta-Sort PDF içeriği ve aynı sorularla değişiklik öncesi (baseline) ve sonrası (v2/v3 + gerçek E2E API) ölçümleri.

### Doğrudan Ollama Pipeline Benchmark (`bench_ollama.py`)

| Senaryo / Mod | Öncesi (QA Raporu) | Öncesi (Baseline) | Sonrası (Warm) | Sonrası (KV-Cache Tekrar) | Değerlendirme |
|---|---:|---:|---:|---:|---|
| **Cold-Start (`explain`)** | — | **15.37 sn** (`load=3.10s`, `prompt_eval=6.35s`, `eval=5.84s`, 93 tok) | — (`keep_alive="30m"` ile oturum içi cold-start engellendi) | — | Model 30 dk boyunca VRAM'de kalır. |
| **Warm `explain` (`topic_explanation`)** | 22.60 sn | **7.27 sn** (`eval=7.15s`, 97 tok) | **9.84 sn** (`prompt_eval=0.88s`, 96 tok) | **9.80 sn** (`prompt_eval=0.08s`, 123 tok) | **10 sn altında**, `[S1]` kaynaklı ve doğru. |
| **Warm `code_example` (`python_example`)** | 24.02 sn *(kod üretmedi!)* | **12.49 sn** *(132 tok, kod yok, özet)* | **26.72 sn** *(v2, 344 tok, kod var)* / **35.33 sn** *(v3, 388 tok, kod + `Açıklama:`)* | **19.94 sn** *(v2, `prompt_eval=0.08s`, 259 tok)* | Artık gerçek Python kod bloğu + açıklama + `[S1]` üretiyor. Token sayısı ~260–388 olduğu için M1 8 GB (~12–15 tok/sn) üzerinde 20–35 sn sürüyor. |
| **Warm `exercise`** | 37.15 sn | **21.42 sn** *(243 tok, özet+soru)* | **12.47 sn** *(150 tok)* | **12.25 sn** *(`prompt_eval=0.10s`, 143 tok)* | **%42–%67 hızlandı** (hedef 10–15 sn aralığında!). |
| **Materyal Dışı Soru (E2E API)** | 0.09 sn | — | **0.11 sn** (`grounded=False`, Ollama çağrılmaz) | — | Halüsinasyon engelleme korundu. |

**Hedef 10–15 sn Değerlendirmesi:**
- `topic_explanation` (~9.8 sn) ve `exercise` (~12.3 sn) warm durumda **10–15 sn hedefine ulaştı**.
- `code_example` modu gerçek kod + uyarı + `Açıklama:` ürettiği için ~260–390 çıktı tokenı gerektiriyor; Apple M1 8 GB RAM'de `qwen3:4b` üretim hızı fiziksel olarak **11.8–15.5 token/sn** aralığında olduğundan `code_example` yanıtları **20–37 sn** sürmektedir. Bu donanım sınırıdır; kaliteyi veya kaynak gösterimini bozmadan daha fazla düşürmek mümkün değildir ve frontend'deki 90 sn timeout (`liveApi.js:577`) içinde güvenle tamamlanmaktadır.
- `prompt_build_ms` < 0.5 ms, ONNX `multilingual-e5-small` embedding + PG retrieval < 110 ms'dir; toplam sürenin >%95'i LLM token üretiminden kaynaklanmaktadır.

---

## 6. Backend Test Sonuçları

| Test Paketi | Ortam / Kapsam | Başarılı | Başarısız | Atlanan | Süre |
|---|---|---:|---:|---:|---:|
| **Branch Unit & API Testleri** (`feature/rag-presentation-fixes`) | `backend/` (`pytest -q --tb=short`) | **304** | **0** | **3** | 3.58 sn |
| **Full-Stack Unit & API Testleri** (`local/full-system-test` + RAG fix patch) | Auth (`role="instructor"`), RBAC, RAG, Question Bank, Exams | **369** | **0** | **3** | 4.23 sn |

*(Not: 3 atlanan test, yalnızca `STUDYGRAPH_RUN_REAL_LLM_TESTS=1` veya gerçek model bayrağı ile çalışan opt-in testlerdir. Yeni eklenen 4 RAG regression testi dahil tüm testler geçmiştir.)*

---

## 7. PostgreSQL Integration Test Sonuçları

Tüm PostgreSQL integration testleri mevcut canlı veritabanına (`5432`) **hiç dokunulmadan**, geçici izole `studygraph-rag-fix-qa-pg` (`127.0.0.1:5433`) container'ı ve `STUDYGRAPH_ALLOW_DESTRUCTIVE_DB_TESTS=1` güvenlik kilidi ile çalıştırılmıştır:

| Test Paketi | Kapsam | Başarılı | Başarısız | Atlanan | Süre |
|---|---|---:|---:|---:|---:|
| **Branch PG Integration** (`feature/rag-presentation-fixes`) | Alembic `0001–0004`, Auth flow, registration concurrency, last-admin concurrency, RAG repos/vectorstore/retrieval/assistant/API | **42** | **0** | **1** | 6.79 sn |
| **Full-Stack PG Integration** (`local/full-system-test` + RAG fix patch) | Yukarıdakiler + Alembic `0005`, Question Bank & Exams PG integration | **68** | **0** | **1** | 11.67 sn |

---

## 8. Gerçek Uçtan Uca RAG, Auth/RBAC ve Assessment Test Sonuçları

İzole PostgreSQL (`5433`, `studygraph_ragfix_e2e`, Alembic `0005` head) + geçici FastAPI backend (`127.0.0.1:8001`) + gerçek ONNX `multilingual-e5-small` + gerçek Ollama `qwen3:4b` ile çalıştırılmıştır.

### 8.1 Akademisyen ve Öğrenci RAG Senaryoları

| Senaryo | HTTP | Süre | Grounded / Model | Kaynak (Citation) | Beklenen vs Gerçekleşen | Sonuç |
|---|---:|---:|---|---|---|---|
| **Akademisyen PDF Yükleme (`POST /courses/1/materials/upload`)** | `201` | < 2 sn | `intfloat/multilingual-e5-small` (384 dim) | 1 chunk (620 kar., sayfa 1, `embedding IS NOT NULL`) | PDF metni çıkarıldı, chunk'landı, embedding PG'ye yazıldı ve retrieval için hazır. | **PASS** |
| **Öğrenci: Konu Anlatımı (`topic_explanation`)** | `200` | **17.88 sn** *(ilk API çağrısı)* | `grounded=True`, `qwen3:4b`, `fallback=False` | 1 doğrulanmış kaynak (`chunk_id=1`, `score=0.8818`) | `O(n log log n)`, `42 eleman`, `Insertion Sort` ve `cache locality` doğru aktarıldı + `[S1]`. | **PASS** |
| **Öğrenci: Kod Örneği (`code_example`)** | `200` | **36.85 sn** | `grounded=True`, `qwen3:4b`, `fallback=False` | 1 doğrulanmış kaynak (`chunk_id=1`, `score=0.8853`) | Materyalden türetilmiş örnek uyarısı + dengeli ` ```python ... ``` ` kod bloğu (`def zeta_sort(arr): ...`) + `Açıklama:` ve `[S1]` kaynak atfı üretildi. | **PASS** |
| **Öğrenci: Alıştırma (`exercise`)** | `200` | **16.08 sn** | `grounded=True`, `qwen3:4b`, `fallback=False` | 1 doğrulanmış kaynak (`chunk_id=1`, `score=0.8706`) | Türetilmiş alıştırma etiketi + `n=10000` senaryolu kısa soru + İpucu + Beklenen cevap (`100 [S1]`). | **PASS** |
| **Öğrenci: Materyal Dışı Soru (Halüsinasyon Testi)** | `200` | **0.11 sn** | `grounded=False`, `model=None`, `fallback=False` | 0 kaynak | Ollama çağrılmadan 110 ms'de Türkçe yetersiz kaynak reddi döndü. | **PASS** |

### 8.2 Authentication, Authorization & Ownership Regression

| Kontrol | HTTP / Sonuç | Durum |
|---|---|---|
| Öğrenci kaydı (`role="student"`) | `201 Created` | **PASS** |
| Akademisyen kaydı (`role="instructor"`) | `201 Created`, `role="instructor"` | **PASS** |
| Yetki yükseltme engeli (`role="admin"`) | `422 Unprocessable Content` | **PASS** |
| Öğrenci / Akademisyen girişi & hatalı parola | `200 OK` / `401 Unauthorized` | **PASS** |
| Geçersiz / bozuk JWT doğrulaması | `401 Unauthorized` | **PASS** |
| `create_admin` CLI + Admin `/admin/users` listeleme | CLI OK, `200 OK` | **PASS** |
| Öğrenci & Akademisyenin `/admin/users` erişim engeli | `403 Forbidden` | **PASS** |
| Son aktif admin pasifleştirme & rol düşürme engeli | `409 Conflict` (ayrıca PG concurrency testi PASS) | **PASS** |
| Başka akademisyenin materyal listeleme / yükleme engeli | `404 Not Found` (ownership izolasyonu) | **PASS** |
| Kayıtsız öğrencinin materyal & RAG erişim engeli | `404 Not Found` | **PASS** |
| Ders yönetimi / kazanım yazma / self-enrollment / sınıf raporu | Backend'de henüz geliştirilmemiş (kapsam dışı) | **BLOCKED (Not Implemented)** |

### 8.3 Question Bank ve Exams Regression

| Kontrol | HTTP / Sonuç | Durum |
|---|---|---|
| Soru oluşturma (6 soru, 3 kazanım), listeleme, güncelleme | `201` / `200` / `200` | **PASS** |
| Başka akademisyen & öğrencinin soru bankası erişim engeli | `404` / `403` | **PASS** |
| Başlangıç sınavı oluşturma (`POST /exams/initial`) ve gönderim (`submit`) | `201` / `200` (sunucu puanlaması: `2/6` doğru) | **PASS** |
| Sınav geçmişi (`GET /exams/history`) | `200 OK` (`1` kayıt) | **PASS** |
| Tekrar sınavı (`POST /exams/retest`) ön koşul grafiği hedeflemesi | `201 Created` — bloklu `LO3` atlanıp yalnızca `LO2` hedeflendi | **PASS** |

---

## 9. Gerçek Tarayıcı Test Sonuçları

- **Durum:** **NOT RUN (Ortam İzolasyonu Nedeniyle Çalıştırılmadı)**
- **Gerekçe:** Mevcut çalışan canlı frontend (`http://localhost:5174`, `vite --mode canli`) `local/full-system-test` üzerindeki eski backend'e (`127.0.0.1:8000`) proxy edilmektedir. Önceden çalışan servisleri kapatmama ve frontend dosyalarını/diğer worktree'leri değiştirmeme kuralı gereği `5174` üzerinden düzeltilmiş RAG kodu doğrudan tarayıcıda koşturulmamıştır.
- **Doğrulanan Uyumluluk:** Frontend'in `liveApi.js:573-588` adaptörü `POST /api/v1/courses/{courseId}/assistant` ucunu `mode: 'topic_explanation' | 'code_example' | 'exercise'` ve `timeout: 90000` (90 sn) ile çağırmaktadır. Düzeltilmiş backend aynı API sözleşmesiyle izole `8001` üzerinde uçtan uca doğrulanmış, tüm modların 90 sn eşiğinin oldukça altında (`0.11–36.85 sn`) tamamladığı kanıtlanmıştır.
- **Öneri:** Branch merge edilip canlı backend (`8000`) yeniden başlatıldıktan sonra tarayıcıda `Çalış & Asistan` ekranında `Kod Örneği` moduyla 1 kez hızlı smoke test yapılmalıdır.

---

## 10. Frontend veya Diğer Ekip Üyelerinden Kaynaklanan Eksiklikler

Aşağıdaki maddeler kapsam dışı olup bu çalışmada değiştirilmemiştir:

1. **Akademisyen Kayıt Arayüzü Uyumsuzluğu (`DEF-01` — Frontend):** Backend `976ff14` ile `role: "instructor"` desteklerken `frontend/src/pages/LoginPage.jsx:202-218` ve `frontend/src/api/liveApi.js:133-147` bunu henüz göndermiyor.
2. **Port Çakışması (`DEF-02` — Operasyon):** `5173` portunda demo `vite`, `5174` portunda canlı `vite --mode canli` açık.
3. **Kayıtsız Öğrenci 404 İstek Fırtınası (`DEF-05` — Frontend):** `HomePage.jsx` / `NotesPage.jsx`.
4. **Henüz Geliştirilmemiş Servisler (`BLOCKED`):** Ders yönetimi CRUD API, öğrenci self-enrollment API, kazanım/ön koşul yazma API, sınıf raporu API, şifre sıfırlama akışı.
5. **Diğer Backend Bulgusu (`DEF-04` — Kapsam Dışı):** `/api/v1/learning-analyses` (öğrenme analizi modülü) kimliksiz erişime açık ve `SanitizedValidationRoute` kullanmıyor.

---

## 11. Çözülemeyen Sorunlar ve Blocker'lar

- **Donanım Kaynaklı `code_example` Süresi (Kısıt):** Apple M1 8 GB RAM üzerinde `qwen3:4b` token üretim hızı ~12–15 tok/sn olduğu için ~260–390 tokenlık kod + açıklama yanıtları 20–37 sn sürmektedir (`topic_explanation` ve `exercise` 10–16 sn). Daha hızlı `code_example` için daha yüksek RAM/GPU veya daha küçük bir model gerekir (model değiştirme izinsiz yapılmadı).
- **Canlı Tarayıcı Smoke Testi:** Düzeltmeler `local/full-system-test` / canlı `8000` sunucusuna henüz alınmadığı için tarayıcıda canlı doğrulama onay ve merge sonrasına kalmıştır.

---

## 12. Git Branch ve Değişiklik Özeti

- **Aktif Branch:** `feature/rag-presentation-fixes`
- **Taban Commit:** `origin/feature/rag-system` (`7f13292`) — yalnızca sorumlu olunan RAG kod tabanı üzerindedir; diğer ekip arkadaşlarının commit'leri dahil edilmemiştir. `local/full-system-test` remote'a gönderilmemiştir.
- **Değişiklik Özeti (`git diff --stat`):** 7 kod/test dosyası (`+223 / -22` satır) + `docs/RAG_PRESENTATION_FIX_REPORT.md`.
- **Güvenlik Kontrolü:** `git diff --check` temiz (0 hata), `.env` veya herhangi bir gizli anahtar/parola sızıntısı yok. Geçici test container'ı (`studygraph-rag-fix-qa-pg`) ve geçici dosyalar temizlendi; mevcut çalışan servisler (`5432`, `8000`, `5173`, `5174`, `11434`) korundu.
- **Git İşlemi:** Onay beklendiği için `commit`, `push`, `PR` veya `merge` **henüz yapılmamıştır**.

---

## 13. Sunum Öncesi Yapılması Gerekenler

1. **[Onay Sonrası — Git]** `feature/rag-presentation-fixes` branch'indeki değişiklikleri commit/push edip PR açın (veya sunum makinesindeki canlı backend'e merge edin).
2. **[Kritik — Operasyon]** Port `5173`'teki demo modu `vite` sürecini kapatıp `npm run dev:canli` ile canlı frontend'i `http://localhost:5173` üzerinde çalıştırın.
3. **[Önemli — Warm-Up]** Sunumdan 2–3 dakika önce Ollama `qwen3:4b` modeline tek bir ısınma sorusu gönderin (`keep_alive="30m"` sayesinde model 30 dakika boyunca VRAM'de sıcak kalacaktır). Ayrıca sunum sırasında gereksiz bellek tüketen uygulamaları (ekstra Chrome sekmeleri, kullanılmayan IDE/servisler) kapatarak 8 GB RAM üzerindeki swap baskısını azaltın.
4. **[Önemli — Tarayıcı Smoke Test]** Canlı backend güncellendikten sonra `Çalış & Asistan` ekranında `Kod Örneği` modunu tarayıcıdan 1 kez doğrulayın.
5. **[Ekip Koordinasyonu]** Sunumda akademisyen kayıt ekranı gösterilecekse frontend ekibi `LoginPage.jsx` ve `liveApi.js` dosyalarını `role: "instructor"` sözleşmesine güncellemeli.

---

## 14. Sunuma Hazırlık Değerlendirmesi

**Karar:** **CONDITIONAL GO (Koşullu Hazır)**

- **Backend & RAG Hazırlığı (`GO`):**
  - `code_example` modu artık gerçek, dengeli Markdown fenced code block (` ```python ... ``` `), materyalden türetilmiş örnek uyarısı, kısa `Açıklama:` ve doğrulanmış `[S#]` kaynakları üretmektedir.
  - `topic_explanation` (~10–18 sn) ve `exercise` (~12–16 sn) yanıt süreleri belirgin biçimde iyileştirilmiş, `keep_alive="30m"` ve sabit `system_prompt` KV-cache ile gereksiz soğuk yükleme ve prefill gecikmeleri giderilmiştir.
  - Materyal dışı soruları reddetme (`0.11 sn`), Auth/RBAC/Ownership, Question Bank ve Exams regression testlerinin tamamı (**369 unit/API + 68 PostgreSQL integration + gerçek Ollama E2E**) sıfır hata ile geçmiştir.
- **Koşullar (Sunum Öncesi):**
  1. Bu branch'in canlı sunum backend'ine alınması ve tarayıcıdan 1 kez `code_example` smoke testi yapılması,
  2. `5173` portundaki demo/canlı ayrımının düzeltilmesi,
  3. Sunum öncesi model warm-up yapılması ve M1 8 GB RAM üzerinde `code_example` yanıtlarının 20–35 sn sürebileceğinin bilinerek sunum akışının planlanması.
