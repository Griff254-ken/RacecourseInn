# Racecourse Inn: Booking API contract

This document is the contract between `booking.html` (the guest booking page), the backend, and the admin page. The page holds no business data. Every rate, room, rule, time, policy, and price comes from the endpoints below. The admin page edits the data these endpoints read, and the backend enforces every rule.

Base path: `/api` (set on `<html data-api-base="...">`). All responses are JSON, UTF-8.

---

## 1. Principles

1. **The server decides.** Availability, prices, taxes, deposits, occupancy, dates and payment status are calculated on the server. The browser never sends a price and never trusts one.
2. **Config is data, not code.** Anything shown to a guest (hotel details, rooms, rules, countries, arrival windows, request options, payment methods, policy text) is read from the backend, so the admin page can change it without a page release.
3. **Idempotent writes.** `POST /booking/bookings` requires an `Idempotency-Key` header. A repeated key returns the original result and never creates a second booking.
4. **Errors are machine-readable.** Errors use the problem-detail shape in section 4.
5. **No personal data in URLs or local storage.** The page keeps only dates, room id and room count in the URL. Return links carry an opaque reference and a signed token, never an email or phone number.

---

## 2. Endpoints

### 2.1 Configuration (read by the page on load)

#### `GET /booking/config`
Returns everything the booking form needs to render. Cache for at most 60 seconds on the server.

```json
{
  "hotel": {
    "name": "Racecourse Inn Hotel",
    "address": "Kisumu Road, Eldoret, Kenya",
    "phone": "+254 721 865 906",
    "timezone": "Africa/Nairobi",
    "currency": "KES",
    "checkInFrom": "2:00 PM",
    "checkOutBy": "10:00 AM",
    "included": ["Continental breakfast, 7:00 to 10:00 AM", "Free self-parking", "Free Wi-Fi", "24-hour front desk"]
  },
  "rules": {
    "sameDayCutoffHour": 18,
    "maxAdvanceDays": 365,
    "maxNights": 30,
    "maxRooms": 4
  },
  "stayPresets": [
    { "label": "1 night", "nights": 1 },
    { "label": "2 nights", "nights": 2 },
    { "label": "1 week", "nights": 7 }
  ],
  "countries": [
    { "code": "+254", "name": "Kenya", "digits": { "min": 9, "max": 9 } }
  ],
  "arrivalSlots": [
    { "value": "14:00-16:00", "label": "2:00 PM to 4:00 PM", "requiresDetails": false },
    { "value": "after-21:00", "label": "After 9:00 PM", "requiresDetails": true, "detailsLabel": "Expected arrival time and details" }
  ],
  "dietaryOptions": [
    { "value": "none", "label": "None", "requiresDetails": false },
    { "value": "other", "label": "Other", "requiresDetails": true, "detailsLabel": "Please describe" }
  ],
  "requestOptions": [
    { "value": "quiet-room", "label": "Quiet room" },
    { "value": "extra-bedding", "label": "Extra pillows or blankets" }
  ],
  "requestsNote": "Noted with your booking. Not guaranteed.",
  "adultsHint": "Age 18 and over",
  "childrenHint": "Under 18",
  "paymentMethods": [
    {
      "code": "pay_now",
      "label": "Pay now",
      "description": "Card or M-Pesa. Secures your room once payment succeeds.",
      "detail": "You will be taken to a secure payment page. Your booking is confirmed only after payment succeeds.",
      "collects": "full",
      "submitLabel": "Pay now"
    },
    {
      "code": "pay_deposit",
      "label": "Pay a deposit now",
      "description": "The balance is paid at the hotel.",
      "detail": "You will be taken to a secure payment page for the deposit.",
      "collects": "deposit",
      "submitLabel": "Pay deposit"
    },
    {
      "code": "pay_at_hotel",
      "label": "Pay at the hotel",
      "description": "No payment today. Our team confirms your room and rate.",
      "detail": "Your reservation is held as a request until the front desk confirms it.",
      "collects": "none",
      "submitLabel": "Request reservation"
    }
  ],
  "csrfToken": "opaque-token-for-state-changing-requests"
}
```

Field rules:
- `collects` is one of `full`, `deposit`, `none`. The page uses it, not the code, to decide what is shown.
- `requiresDetails` on an arrival slot or dietary option shows a text field labelled `detailsLabel`.
- `digits.min` and `digits.max` are the accepted number of national digits for that country code. The server validates again.
- Admin-controlled. Changing an entry here takes effect on the next page load.

#### `GET /booking/rooms`
Public room types. Inventory counts are never returned.

```json
[
  {
    "id": "standard-double",
    "name": "Standard Double",
    "description": "Premium bedding, a work desk, free Wi-Fi and a private bathroom.",
    "rate": 6500,
    "maxAdults": 2,
    "maxChildren": 1,
    "amenities": ["Free Wi-Fi", "Work desk", "TV"]
  }
]
```
`rate` is the nightly rate per room in the hotel currency, in whole units. Return the rooms in display order.

#### `GET /booking/policy`
```json
{ "title": "Cancellation policy", "body": "Plain text. Line breaks are kept." }
```

### 2.2 Quoting and availability (called while the guest edits the form)

#### `POST /booking/availability`
Request:
```json
{ "checkIn": "2027-01-10", "checkOut": "2027-01-12", "roomId": "standard-double", "rooms": 1 }
```
Response:
```json
{ "available": true, "unitsLeft": 3, "maxRooms": 3 }
```
- `unitsLeft` is the minimum number of free rooms of that type across every night of the stay.
- `maxRooms` is the most rooms of this type the guest can book for these dates.
- Availability is a query, not a hold. Only `POST /booking/bookings` reserves inventory.

#### `POST /booking/quote`
Request:
```json
{ "checkIn": "2027-01-10", "checkOut": "2027-01-12", "roomId": "standard-double", "rooms": 1, "paymentMethod": "pay_deposit" }
```
Response:
```json
{
  "currency": "KES",
  "nights": 2,
  "rooms": 1,
  "rate": 6500,
  "subtotal": 13000,
  "taxes": [{ "label": "Tax as set by the hotel", "amount": 0 }],
  "total": 13000,
  "dueNow": 3900,
  "balance": 9100,
  "depositPercent": 30
}
```
- `taxes` lists every tax or levy as the server calculates it. The page shows each line.
- `dueNow` depends on `paymentMethod`: full total for `collects: "full"`, the deposit for `"deposit"`, zero for `"none"`.
- Rates can vary by date (seasons, events). The server applies them; the page displays the result.

### 2.3 Booking

#### `POST /booking/bookings`
Headers: `Idempotency-Key: <uuid>` (required), `X-CSRF-Token` (required, from config).

Request:
```json
{
  "checkIn": "2027-01-10",
  "checkOut": "2027-01-12",
  "roomId": "standard-double",
  "rooms": 1,
  "adults": 2,
  "children": 0,
  "arrival": { "slot": "14:00-16:00", "details": "" },
  "requests": ["quiet-room"],
  "guest": { "name": "Jane Wanjiru", "email": "jane@example.com", "phone": { "countryCode": "+254", "number": "712345678" } },
  "dietary": { "type": "none", "other": "" },
  "notes": "",
  "paymentMethod": "pay_now",
  "consents": { "terms": true, "privacy": true }
}
```

The server must, in one transaction:
1. Re-validate every field, the stay length, the booking window, and occupancy.
2. Lock the inventory for every night and confirm `rooms` units are free. If not, return `409`.
3. Calculate the quote itself. Ignore any amount the client might send.
4. Create the booking with a server-generated reference (format is the backend's choice).
5. Create the payment session if `collects` is `full` or `deposit`.
6. Send the guest a confirmation or receipt email.

Response `201 Created`:
```json
{
  "reference": "RI-4K9Q2X",
  "status": "pending_payment",
  "paymentUrl": "https://checkout.provider.example/session/abc",
  "checkIn": "2027-01-10",
  "checkOut": "2027-01-12",
  "nights": 2,
  "roomName": "Standard Double",
  "rooms": 1,
  "adults": 2,
  "children": 0,
  "total": 13000,
  "dueNow": 3900,
  "balance": 9100,
  "currency": "KES",
  "paymentMethod": "pay_deposit"
}
```
- If `paymentUrl` is not null, the page redirects the guest there. Otherwise it shows the confirmation.
- `status` values:

| status | Meaning | Shown to guest |
|---|---|---|
| `confirmed` | Booked and confirmed, nothing to pay now | Booking confirmed |
| `paid` | Payment received | Payment received |
| `pending_payment` | Awaiting payment confirmation | Payment pending |
| `payment_failed` | Payment was not completed; no room held | Payment not completed |
| `request_received` | Held as a request (pay at hotel) | Request received |

Idempotency: the same `Idempotency-Key` with the same body returns the original `201` response. The same key with a different body returns `422`.

#### `GET /booking/bookings/{reference}?token={token}`
Used when the payment provider returns the guest to `booking.html?ref=...&token=...`. The token is single-purpose, signed, and expires after 24 hours. Returns the same shape as the `POST` response, with current `status`. Invalid or expired tokens return `404`, never a hint that the reference exists.

---

## 3. Errors

Every error uses an RFC 7807 problem body with an `errors` map:

```json
{
  "title": "Please check the highlighted fields.",
  "status": 422,
  "detail": "Please check the highlighted fields.",
  "errors": {
    "guest.email": "Enter a valid email address.",
    "adults": "This room allows up to 2 adults."
  }
}
```

| Status | When | Page behaviour |
|---|---|---|
| `400` | Malformed request | Generic message |
| `404` | Unknown booking or endpoint | Message; no detail about existence |
| `409` | Room sold out between availability check and booking | Returns guest to step 1 with the message |
| `422` | Validation failed | Shows each field error on the right step |
| `429` | Rate limited | Message asking the guest to wait |
| `5xx` | Server error | Message; keeps the idempotency key so a retry is safe |

Field keys in `errors` use the request field names in section 2.3 (dot notation for nested fields). The page maps them to form fields.

---

## 4. Security requirements

- **CSRF:** every `POST` requires `X-CSRF-Token` matching the value from `/booking/config`. Use `SameSite=Lax` (or stricter) session cookies.
- **Rate limiting:** availability and quote endpoints are rate limited per IP and session. Booking creation is limited more tightly.
- **Server-side pricing only:** the backend ignores any price, total, or tax the client sends.
- **Token verification:** return links are verified with a signed token (see `GET /booking/bookings`).
- **Personal data:** store and log guest details only where needed. Do not log request bodies. Do not put personal data in query strings.
- **Consent:** store `consents.terms` and `consents.privacy` with a timestamp. Reject the request if either is not `true`.
- **Transport:** HTTPS only.
- **Bot protection:** the backend may add a challenge (for example Turnstile). If it does, expose the site key in `/booking/config` and accept the token on `POST /booking/bookings`, and the page will need a matching change.

---

## 5. Admin page requirements

The admin page must be able to manage, through its own authenticated endpoints:

- **Hotel details:** name, address, phone, timezone, currency, check-in and check-out times, included-items list.
- **Booking rules:** same-day cutoff hour, booking window in days, maximum nights, maximum rooms per booking.
- **Room types:** name, description, amenities, nightly rate, maximum adults and children, total room units, display order, active or hidden for online booking.
- **Rates and seasons:** date-range rates per room type, so the quote reflects them.
- **Blackout dates:** close a room type or the whole hotel for a date range.
- **Tax and levy lines:** name, percentage or fixed amount, applicable to which items.
- **Deposit policy:** deposit percentage and which payment methods are offered.
- **Payment methods:** labels, descriptions, and whether each collects in full, as a deposit, or not at all.
- **Arrival slots and dietary options:** label, value, whether details are required, and the details label.
- **Request options:** label and value.
- **Country codes:** name, dialling code, and the accepted digit range.
- **Cancellation policy:** title and body text.
- **Bookings:** view, search, change status, cancel, and resend confirmation. Every change is audited.
- **Inventory:** a view of unit counts per night per room type.

Changes take effect for guests on the next page load (configuration and rooms) or the next availability or quote request (inventory and rates). No frontend release is needed.

---

## 6. Versioning

Breaking changes move to `/api/v2`. Additive changes (new optional fields, new `status` values with copy added to the page) are allowed within `v1`. The page ignores unknown fields.

---

## 7. Checklist before go-live

- [ ] Every endpoint in section 2 implemented and returning the shapes above
- [ ] Inventory locking tested with concurrent bookings for the last available room
- [ ] Idempotency key behaviour tested (retry, and same key with different body)
- [ ] Payment provider webhook updates `status` to `paid` or `payment_failed`
- [ ] Confirmation email sent for every status path
- [ ] CSRF, rate limits, and token expiry in place
- [ ] Admin page can edit every item in section 5
- [ ] `booking.html` tested end to end with `data-api-base` pointing to the live backend
