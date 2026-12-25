package models

import (
	"fmt"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

// ConferencePage is everything the site shows about a conference; an admin edits it.
type ConferencePage struct {
	Kind        string `json:"kind"` // "XVIII Международная ... конференция"
	Name        string `json:"name"`
	ShortName   string `json:"shortName"` // next to the logo
	Description string `json:"description"`
	Venue       string `json:"venue"`
	City        string `json:"city"`
	Dedication  string `json:"dedication"`

	StartsOn  string `json:"startsOn"` // "YYYY-MM-DD"
	StartTime string `json:"startTime"`
	EndsOn    string `json:"endsOn"`

	Theme      string          `json:"theme"`
	Organizers []PageOrganizer `json:"organizers"`
	Stages     []PageStage     `json:"stages"`
	Blocks     []PageBlock     `json:"blocks"`
}

type PageOrganizer struct {
	Role string `json:"role"`
	Name string `json:"name"`
	Text string `json:"text"`
}

type PageStage struct {
	Title string `json:"title"`
	Text  string `json:"text"`
	From  string `json:"from"`
	To    string `json:"to"`
}

// PageBlock is one block of the main page; the order of the list is the order on the page.
type PageBlock struct {
	ID      string `json:"id"`
	Visible bool   `json:"visible"`
}

var (
	pageThemes = []string{"malachite", "cobalt", "garnet", "plum", "lagoon"}
	pageBlocks = []string{"stages", "sections", "organizers", "support"}
)

// Validate trims the texts, checks the dates and fills in missing blocks.
func (p *ConferencePage) Validate() error {
	for _, f := range []struct {
		value    *string
		label    string
		max      int
		required bool
	}{
		{&p.Kind, "Вид мероприятия", 200, false},
		{&p.Name, "Название", 300, true},
		{&p.ShortName, "Короткое название", 40, true},
		{&p.Description, "Описание", 1000, false},
		{&p.Venue, "Место проведения", 200, false},
		{&p.City, "Город", 100, false},
		{&p.Dedication, "Посвящение", 100, false},
	} {
		if err := cleanText(f.value, f.label, f.max, f.required); err != nil {
			return err
		}
	}

	if _, err := parseClock(p.StartTime); err != nil {
		return err
	}
	if err := checkPeriod(p.StartsOn, p.EndsOn, "конференции"); err != nil {
		return err
	}
	if !slices.Contains(pageThemes, p.Theme) {
		return fmt.Errorf("неизвестная цветовая тема %q", p.Theme)
	}

	if len(p.Organizers) > 12 || len(p.Stages) > 12 {
		return fmt.Errorf("не больше 12 организаторов и 12 этапов")
	}
	for i := range p.Organizers {
		o := &p.Organizers[i]
		if err := cleanText(&o.Name, "Название организатора", 300, true); err != nil {
			return err
		}
		if err := cleanText(&o.Role, "Роль организатора", 100, false); err != nil {
			return err
		}
		if err := cleanText(&o.Text, "Описание организатора", 600, false); err != nil {
			return err
		}
	}
	for i := range p.Stages {
		s := &p.Stages[i]
		if err := cleanText(&s.Title, "Название этапа", 200, true); err != nil {
			return err
		}
		if err := cleanText(&s.Text, "Описание этапа", 600, false); err != nil {
			return err
		}
		if err := checkPeriod(s.From, s.To, "этапа «"+s.Title+"»"); err != nil {
			return err
		}
	}

	seen := map[string]bool{}
	blocks := make([]PageBlock, 0, len(pageBlocks))
	for _, b := range p.Blocks {
		if slices.Contains(pageBlocks, b.ID) && !seen[b.ID] {
			seen[b.ID] = true
			blocks = append(blocks, b)
		}
	}
	for _, id := range pageBlocks {
		if !seen[id] {
			blocks = append(blocks, PageBlock{ID: id, Visible: true})
		}
	}
	p.Blocks = blocks
	return nil
}

// Period returns the opening moment and the end of the last day in Bishkek.
func (p *ConferencePage) Period() (start, end time.Time) {
	loc := time.FixedZone("Asia/Bishkek", 6*60*60)
	start, _ = time.ParseInLocation("2006-01-02 15:04", p.StartsOn+" "+p.StartTime, loc)
	end, _ = time.ParseInLocation("2006-01-02", p.EndsOn, loc)
	return start, end.AddDate(0, 0, 1).Add(-time.Second)
}

func cleanText(value *string, label string, max int, required bool) error {
	*value = strings.TrimSpace(*value)
	if required && *value == "" {
		return fmt.Errorf("заполните поле «%s»", label)
	}
	if utf8.RuneCountInString(*value) > max {
		return fmt.Errorf("поле «%s» длиннее %d символов", label, max)
	}
	return nil
}

func checkPeriod(from, to, what string) error {
	a, errA := time.Parse("2006-01-02", from)
	b, errB := time.Parse("2006-01-02", to)
	if errA != nil || errB != nil {
		return fmt.Errorf("укажите даты %s", what)
	}
	if b.Before(a) {
		return fmt.Errorf("конец %s раньше начала", what)
	}
	return nil
}
