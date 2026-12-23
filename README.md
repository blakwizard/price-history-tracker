# Price History Tracker

A Chrome extension that tells you if a price is good before you buy. Open a product, press **Track this price**, and it keeps the price history in your browser.

Works on Amazon, eBay, Walmart, Best Buy, Flipkart, Jumia, Konga and Slot.

- `ext/`: the extension. Plain JavaScript, no build step.
- `server/`: sends the optional email alerts (Cloudflare Worker, D1, Resend). It never checks prices and doesn't keep watchlists.
- `test/`: tests for the price reader, the server, and a full run in Chrome.

## Run it
Open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and choose `ext/`.

## Test it
```
npm install
npm test
```

## The email service
`npx wrangler deploy` puts it online. It needs one secret, `RESEND_API_KEY`. Tables are created on first use.
