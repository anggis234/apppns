package db

import (
	"errors"
	"time"

	"apppns-be/models"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// Seed populates the database with idempotent sample data matching PRD v2.1.
func Seed(gormDB *gorm.DB) error {
	adminUser, err := ensureUser(gormDB, "Admin Al Faiz", "admin@apppns.id", "081111111111", "CPNS", "admin123", models.RoleAdmin)
	if err != nil {
		return err
	}
	if _, err := ensureUser(gormDB, "Budi Santoso", "peserta@apppns.id", "082222222222", "CPNS", "peserta123", models.RoleParticipant); err != nil {
		return err
	}

	if err := ensureAnnouncement(gormDB, adminUser.ID, models.Announcement{
		Title:        "Jadwal Seleksi CPNS 2026 Resmi Dibuka",
		Slug:         "jadwal-seleksi-cpns-2026-resmi-dibuka",
		Content:      "Pendaftaran seleksi CPNS 2026 dibuka mulai bulan ini. Pastikan seluruh dokumen persyaratan dan latihan soal SKD (TWK, TIU, TKP) sudah dipersiapkan dengan matang.",
		ThumbnailURL: "https://placehold.co/800x400?text=CPNS+2026",
		Tag:          "CPNS",
		Status:       models.AnnouncementPublished,
	}); err != nil {
		return err
	}
	if err := ensureAnnouncement(gormDB, adminUser.ID, models.Announcement{
		Title:        "Panduan Nilai Ambang Batas SKD CPNS & PPPK",
		Slug:         "panduan-nilai-ambang-batas-skd-cpns-pppk",
		Content:      "Ketahui passing grade terbaru untuk TWK (65), TIU (80), dan TKP (166) agar strategi pengerjaan tryout 100 menit Anda lebih optimal.",
		ThumbnailURL: "https://placehold.co/800x400?text=Passing+Grade+SKD",
		Tag:          "Tips Belajar",
		Status:       models.AnnouncementPublished,
	}); err != nil {
		return err
	}

	// Program Categories (Privat Al Faiz style)
	catSKD, err := ensureCategory(gormDB, "SKD", "skd", "Ayo taklukkan Ujian SKD CPNS & Kedinasan", "Seleksi Kompetensi Dasar (TWK, TIU, TKP)", 1)
	if err != nil {
		return err
	}
	catSNBT, err := ensureCategory(gormDB, "SNBT", "snbt", "Raih PTN Impian lewat UTBK-SNBT", "Seleksi Nasional Berdasarkan Tes (UTBK-SNBT)", 2)
	if err != nil {
		return err
	}
	catPPPK, err := ensureCategory(gormDB, "PPPK", "pppk", "Siap Lolos Seleksi PPPK", "Pegawai Pemerintah dengan Perjanjian Kerja", 3)
	if err != nil {
		return err
	}
	if _, err := ensureCategory(gormDB, "BUMN", "bumn", "Taklukkan Rekrutmen Bersama BUMN", "Tes Kemampuan Dasar & AKHLAK BUMN", 4); err != nil {
		return err
	}
	if _, err := ensureCategory(gormDB, "Ujian Mandiri", "ujian-mandiri", "Persiapan Ujian Mandiri PTN Favorit", "SIMAK UI, UTUL UGM, SMUP, dan lainnya", 5); err != nil {
		return err
	}

	// Packages
	pkgSKD, err := ensurePackage(gormDB, models.TryoutPackage{
		CategoryID:         catSKD.ID,
		Title:              "TO SKD CPNS 2026 - Part 1",
		Slug:               "to-skd-cpns-2026-part-1",
		Description:        "Simulasi SKD CPNS lengkap mencakup TWK, TIU, dan TKP dengan sistem penilaian passing grade resmi.",
		PackageType:        models.PackageTypeSingle,
		ScoringType:        models.ScoringSKDCPNS,
		TotalQuestions:     5,
		DurationMinutes:    100,
		IsRetakeAllowed:    true,
		ActiveDurationDays: 30,
		IsFree:             true,
		OriginalPrice:      0,
		Status:             models.PackagePublished,
	})
	if err != nil {
		return err
	}

	pkgPPPK, err := ensurePackage(gormDB, models.TryoutPackage{
		CategoryID:         catPPPK.ID,
		Title:              "Tryout PPPK Kompetensi Manajerial & Sosio Kultural",
		Slug:               "tryout-pppk-manajerial-sosio-kultural",
		Description:        "Latihan soal PPPK untuk persiapan seleksi kompetensi manajerial dan sosio kultural.",
		PackageType:        models.PackageTypeSingle,
		ScoringType:        models.ScoringStandard,
		TotalQuestions:     2,
		DurationMinutes:    90,
		IsRetakeAllowed:    true,
		ActiveDurationDays: 30,
		IsFree:             true,
		OriginalPrice:      0,
		Status:             models.PackagePublished,
	})
	if err != nil {
		return err
	}

	pkgSNBT, err := ensurePackage(gormDB, models.TryoutPackage{
		CategoryID:         catSNBT.ID,
		Title:              "Tryout Akbar UTBK SNBT 2026",
		Slug:               "tryout-akbar-utbk-snbt-2026",
		Description:        "Latihan Penalaran Umum dan Pengetahuan Kuantitatif (single-attempt sistem IRT).",
		PackageType:        models.PackageTypeSingle,
		ScoringType:        models.ScoringIRTSNBT,
		TotalQuestions:     2,
		DurationMinutes:    100,
		IsRetakeAllowed:    false,
		ActiveDurationDays: 14,
		IsFree:             true,
		OriginalPrice:      0,
		Status:             models.PackagePublished,
	})
	if err != nil {
		return err
	}

	discount := 75000.0
	if _, err := ensurePackage(gormDB, models.TryoutPackage{
		CategoryID:         catSKD.ID,
		Title:              "Bundling 3 TO SKD CPNS (Monetization Ready)",
		Slug:               "bundling-3-to-skd-cpns",
		Description:        "Paket bundling persiapan SKD CPNS untuk pengujian skema Fase 2.",
		PackageType:        models.PackageTypeBundling,
		ScoringType:        models.ScoringSKDCPNS,
		TotalQuestions:     100,
		DurationMinutes:    100,
		IsRetakeAllowed:    true,
		ActiveDurationDays: 60,
		IsFree:             false,
		OriginalPrice:      120000,
		DiscountPrice:      &discount,
		Status:             models.PackageDraft,
	}); err != nil {
		return err
	}

	if err := seedCPNSQuestions(gormDB, pkgSKD.ID); err != nil {
		return err
	}
	if err := seedPPPKQuestions(gormDB, pkgPPPK.ID); err != nil {
		return err
	}
	if err := seedSNBTQuestions(gormDB, pkgSNBT.ID); err != nil {
		return err
	}

	// Testimonials
	if err := ensureTestimonial(gormDB, models.Testimonial{
		StudentName:      "Andi Pratama",
		AchievementBadge: "SKOR SKD 441 - LOLOS KEMENKEU",
		Content:          "Pembahasan soal TIU dan TKP-nya sangat terstruktur. Timer 100 menitnya melatih manajemen waktu saat ujian asli!",
		AvatarURL:        "https://placehold.co/120x120?text=AP",
		IsFeatured:       true,
	}); err != nil {
		return err
	}
	if err := ensureTestimonial(gormDB, models.Testimonial{
		StudentName:      "Siti Rahmawati",
		AchievementBadge: "LOLOS TEKNIK MESIN IPB",
		Content:          "Tryout SNBT-nya mirip banget sama soal UTBK asli, fitur sync-nya bikin tenang walau WiFi sempat putus.",
		AvatarURL:        "https://placehold.co/120x120?text=SR",
		IsFeatured:       true,
	}); err != nil {
		return err
	}

	// FAQs
	if err := ensureFAQ(gormDB, models.FAQ{
		Category:  "Tryout",
		Question:  "Berapa kali tryout dapat dikerjakan?",
		Answer:    "Paket reguler dapat dikerjakan berulang kali, sedangkan Tryout Akbar / sistem IRT hanya dapat dikerjakan 1 kali.",
		SortOrder: 1,
	}); err != nil {
		return err
	}
	if err := ensureFAQ(gormDB, models.FAQ{
		Category:  "Teknis Website",
		Question:  "Bagaimana jika koneksi terputus atau browser ter-refresh saat ujian?",
		Answer:    "Jawaban Anda tersimpan secara real-time di Redis. Saat halaman dibuka kembali, jawaban dan sisa waktu Anda tetap aman.",
		SortOrder: 2,
	}); err != nil {
		return err
	}

	// Promo Code (Phase 2 readiness)
	if err := ensurePromoCode(gormDB, models.PromoCode{
		Code:          "ALFAIZ2026",
		DiscountType:  models.DiscountPercentage,
		DiscountValue: 20,
		MaxUsage:      100,
		IsActive:      true,
	}); err != nil {
		return err
	}

	return nil
}

func ensureUser(gormDB *gorm.DB, fullName, email, phone, targetExam, password, role string) (*models.User, error) {
	var user models.User
	err := gormDB.Where("email = ?", email).First(&user).Error
	if err == nil {
		if !user.EmailVerified {
			user.EmailVerified = true
			_ = gormDB.Save(&user).Error
		}
		return &user, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}
	user = models.User{
		FullName:      fullName,
		Email:         email,
		PasswordHash:  string(hash),
		PhoneNumber:   phone,
		TargetExam:    targetExam,
		Role:          role,
		IsActive:      true,
		EmailVerified: true,
		CreatedAt:     time.Now().UTC(),
	}
	if err := gormDB.Create(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func ensureAnnouncement(gormDB *gorm.DB, adminID uint, input models.Announcement) error {
	var existing models.Announcement
	err := gormDB.Where("slug = ?", input.Slug).First(&existing).Error
	if err == nil {
		return nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}
	input.CreatedBy = adminID
	return gormDB.Create(&input).Error
}

func ensureCategory(gormDB *gorm.DB, name, slug, tagline, desc string, sortOrder int) (*models.ExamCategory, error) {
	var cat models.ExamCategory
	err := gormDB.Where("slug = ?", slug).First(&cat).Error
	if err == nil {
		return &cat, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	cat = models.ExamCategory{
		Name:        name,
		Slug:        slug,
		Tagline:     tagline,
		Description: desc,
		SortOrder:   sortOrder,
	}
	if err := gormDB.Create(&cat).Error; err != nil {
		return nil, err
	}
	return &cat, nil
}

func ensurePackage(gormDB *gorm.DB, input models.TryoutPackage) (*models.TryoutPackage, error) {
	var pkg models.TryoutPackage
	err := gormDB.Where("slug = ?", input.Slug).First(&pkg).Error
	if err == nil {
		return &pkg, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	if err := gormDB.Create(&input).Error; err != nil {
		return nil, err
	}
	return &input, nil
}

func ensureTestimonial(gormDB *gorm.DB, input models.Testimonial) error {
	var count int64
	if err := gormDB.Model(&models.Testimonial{}).Where("student_name = ?", input.StudentName).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	return gormDB.Create(&input).Error
}

func ensureFAQ(gormDB *gorm.DB, input models.FAQ) error {
	var count int64
	if err := gormDB.Model(&models.FAQ{}).Where("question = ?", input.Question).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	return gormDB.Create(&input).Error
}

func ensurePromoCode(gormDB *gorm.DB, input models.PromoCode) error {
	var count int64
	if err := gormDB.Model(&models.PromoCode{}).Where("code = ?", input.Code).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	return gormDB.Create(&input).Error
}

func ensureQuestion(gormDB *gorm.DB, q models.Question) error {
	var count int64
	if err := gormDB.Model(&models.Question{}).
		Where("package_id = ? AND order_number = ?", q.PackageID, q.OrderNumber).
		Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	return gormDB.Create(&q).Error
}

func seedCPNSQuestions(gormDB *gorm.DB, pkgID uint) error {
	questions := []models.Question{
		{
			PackageID:       pkgID,
			SubCategory:     "TWK",
			OrderNumber:     1,
			QuestionText:    "Nilai-nilai Pancasila sebagai dasar negara Indonesia secara resmi disahkan oleh PPKI pada tanggal...",
			ExplanationText: "Pancasila sebagai dasar negara disahkan oleh PPKI pada tanggal 18 Agustus 1945 bersamaan dengan pengesahan UUD 1945.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "1 Juni 1945", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "B", OptionText: "17 Agustus 1945", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "C", OptionText: "18 Agustus 1945", IsCorrect: true, ScoreWeight: 5},
				{OptionLabel: "D", OptionText: "22 Juni 1945", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "E", OptionText: "29 Mei 1945", IsCorrect: false, ScoreWeight: 0},
			},
		},
		{
			PackageID:       pkgID,
			SubCategory:     "TWK",
			OrderNumber:     2,
			QuestionText:    "Pasal dalam UUD 1945 yang mengatur bahwa kedaulatan berada di tangan rakyat dan dilaksanakan menurut Undang-Undang Dasar adalah...",
			ExplanationText: "Pasal 1 ayat (2) UUD 1945 hasil amandemen menyatakan kedaulatan berada di tangan rakyat dan dilaksanakan menurut UUD.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "Pasal 1 ayat (1)", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "B", OptionText: "Pasal 1 ayat (2)", IsCorrect: true, ScoreWeight: 5},
				{OptionLabel: "C", OptionText: "Pasal 2 ayat (1)", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "D", OptionText: "Pasal 3 ayat (1)", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "E", OptionText: "Pasal 4 ayat (1)", IsCorrect: false, ScoreWeight: 0},
			},
		},
		{
			PackageID:       pkgID,
			SubCategory:     "TIU",
			OrderNumber:     3,
			QuestionText:    "Deret angka: 3, 6, 12, 24, 48, ... Angka berikutnya adalah...",
			ExplanationText: "Pola deret dikalikan 2 pada setiap suku (rasio 2), sehingga 48 × 2 = 96.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "72", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "B", OptionText: "84", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "C", OptionText: "92", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "D", OptionText: "96", IsCorrect: true, ScoreWeight: 5},
				{OptionLabel: "E", OptionText: "108", IsCorrect: false, ScoreWeight: 0},
			},
		},
		{
			PackageID:       pkgID,
			SubCategory:     "TIU",
			OrderNumber:     4,
			QuestionText:    "Jika 5 mesin dapat mencetak 500 lembar dokumen dalam 10 menit, berapa lembar yang dapat dicetak oleh 8 mesin dalam 10 menit?",
			ExplanationText: "Kecepatan per mesin = 500 / 5 = 100 lembar per 10 menit. Untuk 8 mesin = 8 × 100 = 800 lembar.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "650", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "B", OptionText: "750", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "C", OptionText: "800", IsCorrect: true, ScoreWeight: 5},
				{OptionLabel: "D", OptionText: "850", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "E", OptionText: "900", IsCorrect: false, ScoreWeight: 0},
			},
		},
		{
			PackageID:       pkgID,
			SubCategory:     "TKP",
			OrderNumber:     5,
			QuestionText:    "Saat sedang melayani masyarakat di loket pelayanan publik, tiba-tiba sistem antrean mengalami gangguan dan warga mulai mengeluh. Sikap Anda adalah...",
			ExplanationText: "Pada soal TKP aspek Pelayanan Publik, sikap paling optimal adalah tetap tenang, meminta maaf, menjelaskan kondisi secara transparan, serta segera berkoordinasi dengan tim teknis sambil mencatat antrean manual.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "Tetap tenang, memohon maaf, menjelaskan kendala, mencatat antrean manual sementara, dan segera menghubungi tim IT", IsCorrect: true, ScoreWeight: 5},
				{OptionLabel: "B", OptionText: "Meminta warga menunggu sampai sistem kembali normal", IsCorrect: false, ScoreWeight: 3},
				{OptionLabel: "C", OptionText: "Melaporkan ke atasan dan menunggu instruksi lebih lanjut", IsCorrect: false, ScoreWeight: 4},
				{OptionLabel: "D", OptionText: "Menutup loket sementara agar tidak terjadi keributan", IsCorrect: false, ScoreWeight: 2},
				{OptionLabel: "E", OptionText: "Meminta warga datang kembali keesokan harinya", IsCorrect: false, ScoreWeight: 1},
			},
		},
	}

	for _, q := range questions {
		if err := ensureQuestion(gormDB, q); err != nil {
			return err
		}
	}
	return nil
}

func seedPPPKQuestions(gormDB *gorm.DB, pkgID uint) error {
	questions := []models.Question{
		{
			PackageID:       pkgID,
			SubCategory:     "MANAJERIAL",
			OrderNumber:     1,
			QuestionText:    "Dalam rapat tim lintas unit, terjadi perbedaan pendapat yang tajam mengenai jadwal implementasi program. Langkah terbaik Anda sebagai koordinator adalah...",
			ExplanationText: "Koordinator perlu memfasilitasi diskusi objektif berbasis data dan prioritas target bersama.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "Memfasilitasi diskusi berbasis data untuk mencari titik temu sesuai target organisasi", IsCorrect: true, ScoreWeight: 4},
				{OptionLabel: "B", OptionText: "Mengikuti pendapat mayoritas tanpa pembahasan", IsCorrect: false, ScoreWeight: 2},
				{OptionLabel: "C", OptionText: "Menunda keputusan hingga rapat berikutnya", IsCorrect: false, ScoreWeight: 1},
				{OptionLabel: "D", OptionText: "Memilih jadwal sendiri agar cepat selesai", IsCorrect: false, ScoreWeight: 3},
			},
		},
		{
			PackageID:       pkgID,
			SubCategory:     "SOSIO_KULTURAL",
			OrderNumber:     2,
			QuestionText:    "Anda ditempatkan di daerah dengan adat istiadat yang berbeda dari daerah asal Anda. Sikap yang paling tepat adalah...",
			ExplanationText: "Menghormati dan beradaptasi dengan kearifan lokal menunjukkan kepekaan sosial budaya ASN.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "Mempelajari dan menghormati budaya setempat selama tidak bertentangan dengan aturan kerja", IsCorrect: true, ScoreWeight: 5},
				{OptionLabel: "B", OptionText: "Berinteraksi hanya dengan rekan yang berasal dari daerah sama", IsCorrect: false, ScoreWeight: 1},
				{OptionLabel: "C", OptionText: "Bersikap netral tanpa perlu mengenal budaya sekitar", IsCorrect: false, ScoreWeight: 3},
				{OptionLabel: "D", OptionText: "Meminta mutasi ke daerah asal", IsCorrect: false, ScoreWeight: 2},
			},
		},
	}

	for _, q := range questions {
		if err := ensureQuestion(gormDB, q); err != nil {
			return err
		}
	}
	return nil
}

func seedSNBTQuestions(gormDB *gorm.DB, pkgID uint) error {
	questions := []models.Question{
		{
			PackageID:       pkgID,
			SubCategory:     "PENALARAN_UMUM",
			OrderNumber:     1,
			QuestionText:    "Semua peserta tryout yang rajin berlatih memiliki peluang lulus lebih tinggi. Sebagian siswa kelas XII rajin berlatih. Simpulan yang paling tepat adalah...",
			ExplanationText: "Dari premis universal dan partikular positif, dapat disimpulkan sebagian siswa kelas XII memiliki peluang lulus lebih tinggi.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "Semua siswa kelas XII lulus seleksi", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "B", OptionText: "Sebagian siswa kelas XII memiliki peluang lulus lebih tinggi", IsCorrect: true, ScoreWeight: 5},
				{OptionLabel: "C", OptionText: "Tidak ada siswa kelas XII yang rajin berlatih", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "D", OptionText: "Semua peserta tryout adalah siswa kelas XII", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "E", OptionText: "Sebagian peserta tryout tidak lulus", IsCorrect: false, ScoreWeight: 0},
			},
		},
		{
			PackageID:       pkgID,
			SubCategory:     "PENGETAHUAN_KUANTITATIF",
			OrderNumber:     2,
			QuestionText:    "Jika 2x + 6 = 18, maka nilai dari 3x - 4 adalah...",
			ExplanationText: "2x = 12 => x = 6. Maka 3(6) - 4 = 18 - 4 = 14.",
			Options: []models.QuestionOption{
				{OptionLabel: "A", OptionText: "10", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "B", OptionText: "12", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "C", OptionText: "14", IsCorrect: true, ScoreWeight: 5},
				{OptionLabel: "D", OptionText: "16", IsCorrect: false, ScoreWeight: 0},
				{OptionLabel: "E", OptionText: "18", IsCorrect: false, ScoreWeight: 0},
			},
		},
	}

	for _, q := range questions {
		if err := ensureQuestion(gormDB, q); err != nil {
			return err
		}
	}
	return nil
}
