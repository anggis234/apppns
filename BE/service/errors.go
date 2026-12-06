package service

import "errors"

var (
	ErrNotFound      = errors.New("resource not found")
	ErrConflict      = errors.New("resource already exists")
	ErrUnauthorized  = errors.New("invalid credentials")
	ErrForbidden     = errors.New("forbidden")
	ErrBadRequest    = errors.New("invalid request")
	ErrExamExpired   = errors.New("exam time has expired and was auto-submitted")
	ErrExamCompleted = errors.New("exam attempt already completed")
)

