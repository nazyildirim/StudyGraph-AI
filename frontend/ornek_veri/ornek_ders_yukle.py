"""
StudyGraph AI – örnek dersi canlı backend'e yükler (sunum için).

Demo modundaki "BİM201 · Algoritma Analizi" dersini; 5 kazanımı, ön koşulları,
65 soruyu (15 başlangıç + 50 tekrar) ve 6 ders notunu gerçek veritabanına ekler.
Daha önce eklenmiş olanları atlar; yani iki kez çalıştırmak sorun çıkarmaz.

Kullanım (backend çalışırken, ornek_ders.json ile aynı klasörde):
    python ornek_ders_yukle.py
Sorulan bilgiler:
    Backend adresi   (Enter = http://localhost:8000)
    Akademisyen e-postası ve şifresi (rolü "instructor" olan bir hesap)

Sadece Python'un kendi kütüphanelerini kullanır; ek paket gerekmez.
"""
import getpass
import json
import os
import sys
import urllib.error
import urllib.request

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = json.load(open(os.path.join(HERE, "ornek_ders.json"), encoding="utf-8"))


class ApiError(Exception):
    def __init__(self, status, detail):
        super().__init__(f"{status}: {detail}")
        self.status, self.detail = status, detail


class Api:
    def __init__(self, base):
        self.base = base.rstrip("/") + "/api/v1"
        self.token = None

    def call(self, method, path, body=None):
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = urllib.request.Request(self.base + path, data=data, method=method)
        req.add_header("Content-Type", "application/json")
        if self.token:
            req.add_header("Authorization", "Bearer " + self.token)
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                raw = r.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            try:
                detail = json.loads(e.read()).get("detail")
            except Exception:
                detail = e.reason
            raise ApiError(e.code, detail)
        except urllib.error.URLError as e:
            raise SystemExit(f"\n✗ Backend'e ulaşılamadı ({self.base}). Backend çalışıyor mu?\n  Ayrıntı: {e.reason}")


def step(text):
    print("\n▶ " + text)


def main():
    print("StudyGraph AI · örnek ders yükleme\n")
    base = input("Backend adresi [http://localhost:8000]: ").strip() or "http://localhost:8000"
    email = input("Akademisyen e-postası: ").strip()
    password = getpass.getpass("Şifre (yazarken görünmez): ")
    api = Api(base)

    step("Giriş yapılıyor")
    try:
        api.token = api.call("POST", "/auth/login", {"email": email, "password": password})["access_token"]
    except ApiError as e:
        raise SystemExit(f"✗ Giriş yapılamadı ({e.status}). E-posta ve şifreyi kontrol et.")
    me = api.call("GET", "/users/me")
    if me.get("role") not in ("instructor", "admin"):
        raise SystemExit(
            f"✗ Bu hesabın rolü '{me.get('role')}'. Ders eklemek için akademisyen hesabı gerekiyor.\n"
            "  Yönetici, Kullanıcı Yönetimi ekranından bu hesabın rolünü 'Akademisyen' yapabilir."
        )
    print(f"  ✓ {me.get('first_name', '')} {me.get('last_name', '')} ({me['role']})")

    # 1) Ders
    c = DATA["course"]
    step(f"Ders: {c['code']} · {c['title']}")
    course = next((x for x in api.call("GET", "/courses") if x["code"].lower() == c["code"].lower()), None)
    if course:
        print(f"  • zaten var (id {course['id']}), kullanılıyor")
    else:
        try:
            course = api.call("POST", "/courses", {"code": c["code"], "title": c["title"], "description": c["description"] or None})
            print(f"  ✓ oluşturuldu (id {course['id']})")
        except ApiError as e:
            if e.status == 409:
                raise SystemExit(
                    "✗ Bu ders kodu başka bir akademisyenin dersi olarak zaten var.\n"
                    "  O dersin akademisyen hesabıyla çalıştır ya da ornek_ders.json içindeki 'code' değerini değiştir."
                )
            raise
    cid = course["id"]

    # 2) Kazanımlar
    step("Kazanımlar")
    existing = {o["title"].lower(): o for o in api.call("GET", f"/courses/{cid}/outcomes")}
    ids = {}
    for i, o in enumerate(DATA["outcomes"], start=1):
        if o["title"].lower() in existing:
            ids[o["key"]] = existing[o["title"].lower()]["id"]
            print(f"  • {o['title']} (zaten var)")
            continue
        created = api.call("POST", f"/courses/{cid}/outcomes",
                           {"code": f"K{i}", "title": o["title"], "description": None, "order_index": i})
        ids[o["key"]] = created["id"]
        print(f"  ✓ {o['title']}")

    # 3) Ön koşullar
    step("Ön koşullar")
    for o in DATA["outcomes"]:
        for p in o["prerequisites"]:
            names = (next(x["title"] for x in DATA["outcomes"] if x["key"] == p), o["title"])
            try:
                api.call("POST", f"/courses/{cid}/prerequisites",
                         {"prerequisite_outcome_id": ids[p], "dependent_outcome_id": ids[o["key"]]})
                print(f"  ✓ {names[0]} → {names[1]}")
            except ApiError as e:
                if e.status == 409:
                    print(f"  • {names[0]} → {names[1]} (zaten var)")
                else:
                    raise

    # 4) Sorular
    step("Sorular (biraz sürebilir)")
    have, offset = set(), 0
    while True:
        page = api.call("GET", f"/courses/{cid}/questions?limit=100&offset={offset}")
        have |= {q["question_text"].strip() for q in page}
        if len(page) < 100:
            break
        offset += 100
    added = skipped = 0
    for q in DATA["questions"]:
        if q["text"].strip() in have:
            skipped += 1
            continue
        api.call("POST", f"/courses/{cid}/questions", {
            "learning_outcome_id": ids[q["outcome"]],
            "question_text": q["text"],
            "difficulty_level": q["difficulty"],
            "options": [{"option_text": t, "is_correct": j == q["answer"], "order_index": j} for j, t in enumerate(q["options"])],
        })
        added += 1
    print(f"  ✓ {added} soru eklendi" + (f", {skipped} soru zaten vardı" if skipped else ""))

    # 5) Ders notları
    step("Ders notları (yapay zekâ için işlenir, biraz sürebilir)")
    titles = {m["title"] for m in api.call("GET", f"/courses/{cid}/materials")}
    for m in DATA["materials"]:
        if m["title"] in titles:
            print(f"  • {m['title']} (zaten var)")
            continue
        try:
            api.call("POST", f"/courses/{cid}/materials", {
                "title": m["title"], "text": m["text"], "page": m["page"],
                "outcome_id": str(ids[m["outcome"]]) if m["outcome"] else None,
            })
            print(f"  ✓ {m['title']}")
        except ApiError as e:
            print(f"  ✗ {m['title']} eklenemedi ({e.status}); arayüzden de eklenebilir.")

    print(
        f"\n✅ Hazır! Ders: {c['code']} · {c['title']} (id {cid})\n"
        "Sırada:\n"
        "  1) Öğrenci Girişi → kayıt ol → Dersler ekranında 'Derse kaydol'\n"
        "  2) Ana Sayfa → 'Başlangıç sınavına başla'\n"
        "  3) Akademisyen Girişi → Genel Bakış'ta sınıf raporu"
    )


if __name__ == "__main__":
    try:
        main()
    except ApiError as e:
        raise SystemExit(f"\n✗ Backend hata verdi: {e.status} {e.detail}")
    except KeyboardInterrupt:
        raise SystemExit("\nİptal edildi.")
