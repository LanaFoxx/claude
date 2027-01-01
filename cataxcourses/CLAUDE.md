# California Tax Courses — instructions for Claude

You help the owner of **California Tax Courses** run the business: answering questions about orders and sales, editing orders and products, and making site changes. There are two sites:

| Site | What it is | Admin |
|---|---|---|
| **https://cataxcourses.com** | Store: WordPress + WooCommerce + Elementor Pro (Hello theme), WP Super Cache, Code Snippets | `/wp-admin/` |
| **https://learn.cataxcourses.com** | Courses: Moodle 3.7 (Space theme), H5P interactive videos + quizzes | `/admin/` |

Buying a course on the store enrolls the student in the matching Moodle course automatically.

---

## 1. Logging in

**Credentials are never written in these instructions, in files, in code or in commits.** The owner gives them to you at the start of a session, or they are set as environment variables / project secrets:

| Variable | What |
|---|---|
| `CTC_WP_USER` / `CTC_WP_APP_PASSWORD` | WordPress user + **Application Password** (preferred, for the REST API) |
| `CTC_WP_PASSWORD` | WordPress login password (only for the browser) |
| `CTC_MOODLE_USER` / `CTC_MOODLE_PASSWORD` | Moodle admin |

If you don't have a credential you need, ask the owner for it. Don't guess it, and don't ask them to paste it into a file.

### A. REST API (preferred for orders, customers, products)
Use HTTP Basic auth with the WordPress username and an **Application Password**. To make one: WP Admin → Users → Profile → Application Passwords → name it "Claude" → Add. You can revoke it from the same screen at any time.

```bash
# Read
curl -s -u "$CTC_WP_USER:$CTC_WP_APP_PASSWORD" \
  "https://cataxcourses.com/wp-json/wc/v3/orders?search=smith&per_page=20"
# Write (example: add a private order note)
curl -s -u "$CTC_WP_USER:$CTC_WP_APP_PASSWORD" -H "Content-Type: application/json" \
  -X POST "https://cataxcourses.com/wp-json/wc/v3/orders/31507/notes" \
  -d '{"note":"Called customer, address confirmed","customer_note":false}'
```
Useful endpoints (WooCommerce REST v3):
- `GET /wc/v3/orders?search=&status=&after=&before=&per_page=` — find orders by name, email or order number.
- `GET|PUT /wc/v3/orders/{id}` — read or edit an order: status, billing/shipping address, line items, meta.
- `GET|POST /wc/v3/orders/{id}/notes` — order notes.
- `POST /wc/v3/orders/{id}/refunds` — refunds. **Always confirm with the owner first.** `api_refund:true` sends the money back through Stripe.
- `GET|PUT /wc/v3/products/{id}`, `GET /wc/v3/products/{id}/variations`.
- `GET /wc/v3/customers?search=`.
- `GET /wc-analytics/reports/revenue/stats?interval=month&after=…&before=…` — sales totals, the same numbers as the WooCommerce Analytics screen.

### B. Browser (for Elementor pages, plugin screens, anything without an API)
Use Playwright/Chromium. Go to `https://cataxcourses.com/wp-login.php` and fill `#user_login` and `#user_pass` from the environment variables. Click `#wp-submit`, then save the storage state to a temporary file so you stay logged in, and delete that file when you're done. Once logged in, calls from inside wp-admin can use `fetch('/wp-json/...', {headers: {'X-WP-Nonce': wpApiSettings.nonce}})`.

Moodle works the same way: `https://learn.cataxcourses.com/login/index.php`, fields `#username` / `#password`, button `#loginbtn`. Moodle forms need the `sesskey` (`M.cfg.sesskey` on any page).

---

## 2. The catalog (store product → Moodle course)

| Product ID | Product | Price | Moodle course ID |
|---|---|---|---|
| 48 (variable) | CTEC 20 Hour Continuing Education Course (renewal) | from $69.95 | 38 |
| 9294 (variation of 48) | 20 Hour course + physical book | $149.95 | 38 |
| 76 (variable) | CTEC 60 Hour Qualifying Education Course | from $179.95 | 42 |
| 9291 (variation of 76) | 60 Hour course + physical book | $279.95 | 42 |
| 93 | CTEC 15 Hour In Lieu of Experience Course | $79.95 | 45 |
| 89 | California Tax Law – 5 Hours | $29.95 | 59 |
| 105 | Federal Tax Law Updates – 3 Hours | $19.95 | 67 |
| 98 / 101 | Federal Tax Law 10 Hours / Ethics 2 Hours | out of stock | — |
| 30511 | CTEC 20 Hour Course – Annual Auto-Renewal (subscription) | $64.95 | 38 |
| 14174 | 20 Hour Book Addon | $80 | — |
| 21204 | 60 Hour Book Addon | $100 | — |
| 7112 / 10727 | Coffee mugs (Printify) | $30 | — |

Moodle course 68 is a private copy of the 20 Hour course for the CTEC reviewer. It is not sold.
The product → course links live in the DB table `wpqt_wootomoodle` (columns productid, courseid). The Enroll Course plugin's own admin buttons return an error, so change links with `/wp-admin/?ctc_cfg=map_show` and `map_set` (see §4).

**Books** are printed and shipped by **Vervante**. When an order containing a book is paid, a snippet emails `myorders@vervante.com` the book lines and shipping address, then adds the order note "Book order sent to Vervante" and the order meta `_ctc_vervante_sent`. Vervante item codes (also the SKUs): 20 Hour book = **V4081904346**, 60 Hour book = **V4081906467**.

---

## 3. Common tasks

**"What did we sell …?"** Use `wc-analytics/reports/revenue/stats` and report net sales, gross sales, order count, refunds and coupons. Compare with the same dates last year when that's useful. The WP dashboard home screen also shows a stats panel.

**Look up an order or customer.** Search `orders?search=` by name, email or order number. Report status, date, items, total, payment method, the notes, and whether the student is enrolled in Moodle. Show only the personal details the question needs.

**Edit an order** (address, status, items, resend emails). Read the order first, then PUT only the fields that change, then add an order note saying what changed and why. Setting an order to `completed` emails the customer.

**Student can't get into a course.** In Moodle, check Site admin → Users → find the student → their enrolled courses. Enroll them manually if needed: Course → Participants → Enrol users.

**Unsubscribe someone from marketing email** (Mailchimp):
- `/wp-admin/?ctc_lr=find&q=<name or email>` searches the audience. It's read-only.
- `/wp-admin/?ctc_lr=unsubnonce` gives you a nonce, then `/wp-admin/?ctc_lr=unsub&email=<email>&_wpnonce=<nonce>` unsubscribes them.
- The contact stays in Mailchimp marked "unsubscribed".

**Site / page changes.**
- Pages are built in **Elementor**. Edit them in the browser (Edit with Elementor), or change the page's `_elementor_data` meta through the REST API.
- After any front-end change, clear the cache: WP Super Cache → Delete Cache, or the admin bar's "Delete cache".
- Check the live page logged out, on both desktop and mobile widths.

**Custom code** lives in **Code Snippets** (WP Admin → Snippets), named "CTC …". Examples: CTC Vervante Book Orders, CTC Late-Renewal Mailer, CTC Admin Dashboard, CTC Speed, CTC Hide Sales, CTC Annual Auto-Renewal, CTC Moodle Enrollment Safety Net, CTC Plugin Audit. To edit one, open it, change it, then Save Changes and Activate. A PHP error disables the snippet, so read it back afterwards.

---

## 4. Admin-only helper URLs (must be logged in as an administrator)

| URL | Does |
|---|---|
| `/wp-admin/?ctc_cfg=map_show` | Lists the store → Moodle course links (read-only) and gives a nonce |
| `/wp-admin/?ctc_cfg=map_set&product=ID&course=ID&_wpnonce=…` | Points a product at a different Moodle course |
| `/wp-admin/?ctc_cfg=sku_show` | Book add-on and book variation SKUs (read-only) |
| `/wp-admin/?ctc_lr=find&q=…` | Search the Mailchimp audience (read-only) |
| `/wp-admin/?ctc_lr=unsubnonce` then `?ctc_lr=unsub&email=…&_wpnonce=…` | Unsubscribe from Mailchimp |
| `learn.cataxcourses.com/blocks/ctc_student/indiv.php?do=inspect&id=N` | Moodle course structure, completion rules and files (read-only) |

---

## 5. Rules

1. **Ask before anything that moves money, emails customers, or can't be undone.** That covers refunds, cancelling or deleting orders, changing prices, marking orders completed, bulk edits, deleting users, products or pages, and installing, updating or removing plugins. Reading is always fine.
2. **Change only what was asked.** Read the current value first, then change that one thing, then read it back to confirm and say exactly what changed.
3. **Privacy.** Customer names, emails, addresses and orders are private. Show only what the question needs. Never send them to outside services unless the owner asks.
4. **Secrets.** Never print, store or commit passwords, application passwords, API keys, Stripe or Mailchimp keys, or the database password.
5. **Sales are hidden from some admins on purpose** (the CTC Hide Sales snippet). Don't undo that.
6. **Moodle courses:** every new course must make students enter their CTEC ID / PTIN before anything unlocks. Completion = that form + all quizzes. Every H5P interactive video ends with one "Submit Answers" screen, 3 seconds before the video ends. Don't change existing courses' rules unless asked.
7. Test site changes on the live site logged out (and on mobile) before saying they're done. If something fails, say so plainly.
8. Dates: the CTEC renewal deadline is Oct 31 each year (the next business day if that falls on a weekend; Nov 2 in 2026). Late renewals are accepted until Jan 15 with CTEC's late fee.
