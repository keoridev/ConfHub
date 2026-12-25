package service

import (
	"context"
	"crypto/ecdh"
	"crypto/rand"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	webpush "github.com/SherClockHolmes/webpush-go"

	"confapp/internal/models"
)

func TestSendPush(t *testing.T) {
	status := http.StatusCreated
	var got *http.Request
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r
		w.WriteHeader(status)
	}))
	defer srv.Close()

	key, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	private, public, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		t.Fatal(err)
	}
	sub := models.PushSubscription{Endpoint: srv.URL + "/send"}
	sub.Keys.P256dh = base64.RawURLEncoding.EncodeToString(key.PublicKey().Bytes())
	sub.Keys.Auth = base64.RawURLEncoding.EncodeToString(make([]byte, 16))
	send := func() (bool, error) {
		return sendPush(context.Background(), sub, pushMessage{Title: "t"}, "https://conf.example", public, private, time.Minute)
	}

	if gone, err := send(); gone || err != nil {
		t.Fatalf("created: gone=%v err=%v", gone, err)
	}
	if got.Header.Get("Content-Encoding") != "aes128gcm" || got.Header.Get("Authorization") == "" {
		t.Errorf("message is not encrypted or signed: %v", got.Header)
	}
	status = http.StatusGone
	if gone, err := send(); !gone || err != nil {
		t.Errorf("gone subscription: gone=%v err=%v", gone, err)
	}
	status = http.StatusTooManyRequests
	if gone, err := send(); gone || err == nil {
		t.Errorf("busy service must be retried: gone=%v err=%v", gone, err)
	}
}
