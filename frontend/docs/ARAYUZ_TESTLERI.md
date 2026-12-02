# StudyGraph AI – Arayüz ve Kullanılabilirlik Testleri (3. Kişi)

## 1. Birim testleri

Komut: `npm.cmd test`, dosya: `src/api/learningLogic.test.js`.
Ek kütüphane gerekmez, Node'un kendi test aracıyla çalışır.

| Test | Sonuç |
|---|---|
| Puan → seviye dönüşümü (eşikler dahil) | Geçti |
| Aynı cevaplar aynı puanı verir (deterministik) | Geçti |
| Örnek grafikte döngü yok | Geçti |
| Döngü oluşturan bağlantı yakalanır | Geçti |
| Topolojik sırada ön koşullar önce gelir | Geçti |
| Dokümandaki senaryo: önce İç İçe Döngüler önerilir | Geçti |
| Ön koşulu eksik ileri konu önerilmez | Geçti |
| Her şey yeterliyse öneri yok | Geçti |
| Tekrar sınavı karar kuralı (0–2 / 3 / 4–5) | Geçti |
| Kolay sınavda tam başarı konuyu "yeterli" yapmaz | Geçti |
| Orta ve zor sınavda puan sınırlanmaz | Geçti |
| İstenen zorlukta ve sayıda soru seçilir, karışıkta dengeli dağılır, soru tekrar etmez | Geçti |
| Backend durum kuralının kopyası (completed / review / study / blocked) | Geçti |
| Backend durumlarından öneri ve engelli konular çıkarılır | Geçti |
| Sınav özeti: kazanım bazında doğru / yanlış / boş ve yüzde | Geçti |
| "Diğer" soru sayısı: 1–50 arası tam sayı kabul edilir | Geçti |
| Çalışma planı: sadece ön koşulları tamam eksik konular, öneriyle aynı sırada | Geçti |
| Gelişim takibi: ilk sınav → şimdiki puan farkı | Geçti |
| Yanlışlarım: yanlış ve boşlar eklenir, sonra doğru çözülen düşer | Geçti |
| Rozetler: ilk sınav, ilk konu, tam isabet, 3 gün seri | Geçti |

**Toplam: 20 test, 20 geçti** (29.11.2026).

Entegrasyon testi (`npm.cmd run test:entegrasyon`): 11 kontrol, hepsi geçti. Ayrıntı: `docs/ENTEGRASYON.md`.

## 2. Arayüz senaryo testleri

Bu senaryolar sahte veri modunda, tarayıcı otomasyonuyla (Chrome) ekranlar tek tek tıklanarak çalıştırıldı.
Konsolda hata çıkmadı.

| # | Senaryo | Beklenen | Sonuç |
|---|---|---|---|
| A1 | Öğrenci olarak giriş | Ders listesi açılır | Geçti |
| A2 | Başlangıç sınavı: 15 soru cevaplanmadan "bitir" | Buton pasif kalır | Geçti |
| A3 | Sınavı bitir | Harita açılır, eksik konular kırmızı, öneri gösterilir | Geçti (öneri: İç İçe Döngüler) |
| A4 | Önerilen konuyu çalış, asistana soru sor | Cevap ve kaynak (not başlığı, sayfa) görünür | Geçti |
| A5 | Tekrar sınavı 5/5 | Puan %33 → %100, "sonraki konuya geç" kararı | Geçti |
| A6 | Güncellenmiş harita | Konu yeşile döner, yeni öneri: Zaman Karmaşıklığı; geçmiş tabloya iki satır | Geçti |
| B1 | Akademisyen yeni ders ekler | Listede "Hazırlanıyor" görünür | Geçti |
| B2 | Kazanım + ön koşul + soru + not eklenir | Ders öğrenciye açılır | Geçti |
| B3 | Öğrenci yeni derste sınav → harita → asistan → tekrar sınavı | Akış yeni dersin verisiyle çalışır | Geçti |
| B4 | Döngü oluşturan ön koşul eklenmeye çalışılır | "Bu bağlantı döngü oluşturur" hatası, eklenmez | Geçti |
| C1 | Yönetici son yöneticinin rolünü değiştirmeye çalışır | "En az bir aktif yönetici kalmalı" hatası | Geçti |
| C2 | Yönetici bir öğrencinin rolünü değiştirir | Rol güncellenir, mesaj çıkar | Geçti |
| D1 | Telefon boyutu (390 px) giriş, ders listesi, harita, tekrar sınavı ayarları | Taşma olmadan görünür | Geçti |
| E1 | Tekrar sınavı ayarı: Kolay + 5 soru (havuzda 3 kolay) | "Bu zorlukta 3 soru var" uyarısı, sınav 3 soruyla açılır | Geçti |
| E2 | Kolay sınavda 3/3 doğru | Puan %69'da sınırlanır, açıklama notu görünür | Geçti |
| E3 | "Farklı ayarlarla tekrar dene" → Karışık + 10 soru, 10/10 | 10 soru gelir, puan %69 → %100, sonraki konu önerilir | Geçti |
| E4 | Ölçüm geçmişi | Satırda zorluk ve soru sayısı yazar | Geçti |
| E5 | Akademisyen soru bankası | Her soruda zorluk etiketi, yeni soruda zorluk seçimi | Geçti |
| E6 | Tekrar sınavında soru sayısı: 5 / 10 / 15 / Diğer | "Diğer"de 60 ve 0 reddedilir, 12 kabul edilir, 12 soru gelir | Geçti |
| E7 | Haritada konuya tıklama | Notu oku, Video izle, Asistana sor, Mini test çöz; ön koşulu eksik ya da tamamlanmış konuda mini test kapalı | Geçti |
| E8 | "Ders notunu oku" | Ders Notları o konuya süzülmüş açılır; menüden açınca tüm notlar | Geçti |
| E9 | "Mini test çöz" | Başlık "Mini Test", 5 soru seçili gelir | Geçti |
| E10 | Ana sayfa çalışma planı | Sadece ön koşulu tamam eksik konular listelenir, her birinde 4 seçenek | Geçti |
| E11 | Sonuçlarım → Gelişimim | Tekrar sınavından sonra "İç İçe Döngüler %0 → %100 (+100)" | Geçti |
| E12 | İlk giriş rehberi | İlk girişte 3 adım; klavyeyle ilerler; ikinci girişte çıkmaz; Profil'den tekrar açılır, Esc ile kapanır | Geçti |
| E13 | Yanlışlarım | Başlangıç sınavındaki 9 yanlış konu sırasıyla listelenir; canlıda doğru cevap gösterilmez, demoda gösterilebilir; "Asistana sor" soruyu asistana taşır | Geçti |
| E14 | Asistan sohbeti | Sayfa değişince sohbet durur, her konunun sohbeti ayrıdır, "Sohbeti temizle" ve çıkış yapınca silinir | Geçti |
| E15 | Erişilebilirlik | Harita kutuları Tab ile gezilir, Enter/Boşluk ile seçilir; ekran okuyucu etiketi (ör. "İç İçe Döngüler: yüzde 0, Eksik, önerilen konu"); seviye simgeleri ✓ ! ✗; "İçeriğe geç" bağlantısı; sayfa değişince odak içeriğe geçer | Geçti |
| E16 | Rozetler | Başlangıçta 1 rozet; mini testte tam puandan sonra "İlk konu" ve "Tam isabet" | Geçti |
| E17 | Karanlık mod | Düğmeyle açılır, seçim saklanır, sayfa yenilenince korunur; giriş ekranı dahil tüm ekranlar okunaklı | Geçti |
| E18 | Tarayıcının geri / ileri tuşları | Geri bir önceki ekrana döner, ileri tekrar ilerler; ana sayfada geri uygulamadan çıkarmaz; çıkış yaptıktan sonra geri giriş ekranında kalır | Geçti |
| E19 | Giriş türü seçimi | Önce Öğrenci / Akademisyen / Yönetici girişi seçilir; kayıt sadece öğrencide; canlıda öğrenci hesabı akademisyen girişinden, yönetici hesabı öğrenci girişinden giremez ve doğru girişe geçiş düğmesi çıkar | Geçti |

## 2b. Canlı mod (backend sözleşmesi) testleri

Ekibin API sözleşmelerine birebir uyan test sunucusuyla, tarayıcıda 30 kontrol çalıştırıldı;
hepsi geçti (28.11.2026). Liste ve yöntem: `docs/ENTEGRASYON.md`, bölüm 4.

## 3. Kullanılabilirlik testi (gerçek kullanıcılarla, YAPILACAK)

Henüz gerçek kullanıcılarla yapılmadı. Sunumdan önce 2–3 arkadaşla aşağıdaki görevler denenip tablo doldurulmalı.

| Görev | Kişi 1 | Kişi 2 | Kişi 3 | Gözlem / takıldığı yer |
|---|---|---|---|---|
| Giriş yapıp Algoritma Analizi sınavına başla | | | | |
| Sınavı bitir ve sıradaki önerilen konuyu bul | | | | |
| Haritada bir konunun ön koşullarını bul | | | | |
| Asistana soru sor ve kaynağı göster | | | | |
| Tekrar sınavında zorluk ve soru sayısını kendine göre ayarla, puanın nasıl değiştiğini söyle | | | | |
| (Akademisyen) Yeni ders ve bir soru ekle | | | | |

Her görev için: başarılı mı (Evet/Hayır), yaklaşık süre, kullanıcının kendi yorumu.

## 4. Bilinen sınırlar

- Canlı mod sözleşmeye uygun test sunucusuyla test edildi; gerçek backend ile canlı deneme ekipçe yapılmalı.
- Asistan cevapları demo modunda ders notu parçalarıdır; gerçek yapay zekâ cevabı RAG servisi bağlanınca gelecek.
