package goodreads

// NanoHive addition. One call to Goodreads' search page returns, per work,
// the rating numbers and the "best book" edition. That is everything a
// community score needs, so the ratings endpoint (main.go) uses this instead
// of SearchBooks, which fetches ten result pages plus every book's details
// (~200 calls) and fails whole when any one of them does.

import (
	"context"
	"strconv"
	"strings"
)

type WorkHit struct {
	BookId        string `xml:"best_book>id"`
	Title         string `xml:"best_book>title"`
	Author        string `xml:"best_book>author>name"`
	ImageUrl      string `xml:"best_book>image_url"`
	PublishedYear string `xml:"original_publication_year"`
	RatingsCount  string `xml:"ratings_count"`
	AverageRating string `xml:"average_rating"`
}

func (h WorkHit) Count() int {
	n, err := strconv.Atoi(strings.TrimSpace(h.RatingsCount))
	if err != nil {
		return 0
	}
	return n
}

func (h WorkHit) Average() float64 {
	f, err := strconv.ParseFloat(strings.TrimSpace(h.AverageRating), 64)
	if err != nil {
		return 0
	}
	return f
}

// SearchWorks runs one Goodreads search (first page, 20 works). field is
// "title", "author" or "all"; "all" is what an ISBN query needs.
func (c *Client) SearchWorks(ctx context.Context, query string, field string) ([]WorkHit, error) {
	query = strings.TrimSpace(query)
	if query == "" {
		return nil, nil
	}
	if field == "" {
		field = "title"
	}
	params := map[string]string{"q": query, "search[field]": field, "page": "1"}
	var out struct {
		Works []WorkHit `xml:"search>results>work"`
	}
	if err := c.get(ctx, "search/index.xml", params, &out); err != nil {
		return nil, err
	}
	return out.Works, nil
}

// BookHit is one book read by its id: the edition asked for, with the WORK's
// rating numbers (all editions together, the same numbers a search shows).
type BookHit struct {
	Id            string
	Title         string
	Author        string
	ImageUrl      string
	PublishedYear string
	RatingsCount  int
	AverageRating float64
}

// BookById reads book/show for one id (#36 pasted links, #40 refreshing).
// Its own lean struct on purpose: the stock Book type declares ratings_sum
// as an int and Goodreads now sends "543190.75", so GetBookById fails to
// parse most books.
func (c *Client) BookById(ctx context.Context, id string) (BookHit, error) {
	var out struct {
		Book struct {
			Id       string `xml:"id"`
			Title    string `xml:"title"`
			ImageUrl string `xml:"image_url"`
			Authors  []struct {
				Name string `xml:"name"`
			} `xml:"authors>author"`
			Work struct {
				RatingsSum   string `xml:"ratings_sum"`
				RatingsCount string `xml:"ratings_count"`
				Year         string `xml:"original_publication_year"`
			} `xml:"work"`
		} `xml:"book"`
	}
	if err := c.get(ctx, "book/show.xml", map[string]string{"id": id}, &out); err != nil {
		return BookHit{}, err
	}
	b := out.Book
	h := BookHit{Id: strings.TrimSpace(b.Id), Title: strings.TrimSpace(b.Title), ImageUrl: strings.TrimSpace(b.ImageUrl), PublishedYear: strings.TrimSpace(b.Work.Year)}
	if len(b.Authors) > 0 {
		h.Author = strings.TrimSpace(b.Authors[0].Name)
	}
	sum, _ := strconv.ParseFloat(strings.TrimSpace(b.Work.RatingsSum), 64)
	cnt, _ := strconv.ParseFloat(strings.TrimSpace(b.Work.RatingsCount), 64)
	if cnt > 0 {
		h.RatingsCount = int(cnt)
		h.AverageRating = float64(int(sum/cnt*100+0.5)) / 100
	}
	return h, nil
}
