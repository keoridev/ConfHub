package models

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestTalkToPublicHidesContacts(t *testing.T) {
	email, phone := "private@example.com", "+996700000000"
	talk := Talk{
		Title:       "Доклад",
		AuthorEmail: &email,
		CoAuthors:   []CoAuthor{{Name: "Соавтор", Email: &email, Phone: &phone}},
	}

	data, err := json.Marshal(talk.ToPublic())
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(data), email) || strings.Contains(string(data), phone) {
		t.Errorf("public talk leaks contacts: %s", data)
	}
	if !strings.Contains(string(data), "Соавтор") {
		t.Errorf("public talk lost the co-author: %s", data)
	}
	if talk.CoAuthors[0].Email == nil {
		t.Error("ToPublic must not modify the original talk")
	}
}
