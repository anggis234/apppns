package utils

import (
	"fmt"
	"log"
	"net/smtp"
	"strings"
)

type MailerConfig struct {
	AppURL   string
	Host     string
	Port     string
	User     string
	Password string
	From     string
}

// SendVerificationEmail sends an HTML email containing the account confirmation link.
// When SMTP_HOST is not configured, it logs the verification link to the server console for development.
func SendVerificationEmail(cfg MailerConfig, toEmail, fullName, token string) error {
	baseURL := strings.TrimRight(strings.TrimSpace(cfg.AppURL), "/")
	if baseURL == "" {
		baseURL = "http://localhost:5173"
	}
	verifyURL := fmt.Sprintf("%s/verifikasi-email?token=%s", baseURL, token)

	if strings.TrimSpace(cfg.Host) == "" {
		log.Printf("[MAILER DEV] Link konfirmasi email untuk %s (%s): %s", fullName, toEmail, verifyURL)
		return nil
	}

	from := strings.TrimSpace(cfg.From)
	if from == "" {
		from = cfg.User
	}
	port := strings.TrimSpace(cfg.Port)
	if port == "" {
		port = "587"
	}

	subject := "Konfirmasi Akun Jadi Negri Anda"
	body := fmt.Sprintf(
		`<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
			<h2 style="color:#1d4ed8;margin-top:0;">Selamat Datang di Jadi Negri!</h2>
			<p>Halo <strong>%s</strong>,</p>
			<p>Terima kasih telah mendaftar. Silakan klik tombol di bawah ini untuk mengonfirmasi alamat email Anda (berlaku 24 jam):</p>
			<p style="margin:24px 0;">
				<a href="%s" style="background:#2563eb;color:#ffffff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold;display:inline-block;">
					Konfirmasi Email Saya
				</a>
			</p>
			<p style="font-size:12px;color:#64748b;">Jika tombol tidak berfungsi, salin dan buka tautan berikut di browser:<br/>%s</p>
		</div>`,
		fullName, verifyURL, verifyURL,
	)

	msg := strings.Join([]string{
		"From: Jadi Negri <" + from + ">",
		"To: " + toEmail,
		"Subject: " + subject,
		"MIME-Version: 1.0",
		`Content-Type: text/html; charset="UTF-8"`,
		"",
		body,
	}, "\r\n")

	addr := fmt.Sprintf("%s:%s", cfg.Host, port)
	var auth smtp.Auth
	if cfg.User != "" {
		auth = smtp.PlainAuth("", cfg.User, cfg.Password, cfg.Host)
	}

	if err := smtp.SendMail(addr, auth, from, []string{toEmail}, []byte(msg)); err != nil {
		return fmt.Errorf("gagal mengirim email konfirmasi: %w", err)
	}
	return nil
}

