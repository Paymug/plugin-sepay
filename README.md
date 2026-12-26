# SePay for Paymug

Take payments in VND with [SePay](https://sepay.vn). The buyer pays on SePay's own checkout page.

## Environment variables

`test` mode uses the `SANDBOX` names, real payments the `LIVE` names.

| Variable | Needed for |
| --- | --- |
| `SEPAY_SANDBOX_MERCHANT_ID`, `SEPAY_LIVE_MERCHANT_ID` | Checkout |
| `SEPAY_SANDBOX_SECRET_KEY`, `SEPAY_LIVE_SECRET_KEY` | Checkout |
| `SEPAY_SANDBOX_IPN_SECRET`, `SEPAY_LIVE_IPN_SECRET` | Marking orders paid |

## Add it to your store

Add `sepay` to `plugins` in `paymug.config.json`, then redeploy. Either shape works:

```json
{ "plugins": ["sepay"] }
```

```json
{ "plugins": { "sepay": "1.0.0" } }
```

The first takes the version your Paymug names, the second exactly that version. The build downloads
it from the `v<version>` tag of this repository.

## Webhook (IPN) address

Copy it from Settings > Payments. It looks like:

- Live: `https://<your store>/api/webhooks/sepay/<userId>/live`
- Test: `https://<your store>/sandbox/api/webhooks/sepay/<userId>/sandbox`

In SePay, set the IPN auth type to `SECRET_KEY` and use the same value as your IPN secret.

- `ORDER_PAID` marks the order paid.
- `TRANSACTION_VOID` marks it failed.
- Other notices are ignored.

## Limits

- VND only, whole amounts. A product priced in another currency needs a VND price through currency conversion.
- One-time payments only. No subscriptions.
- No refunds from Paymug: send the money back by hand.

## Work on it

1. In your Paymug folder: `git clone https://github.com/Paymug/plugin-sepay extensions/plugin-sepay`.
2. A folder with `.git` is used as it is and never replaced by the build.
3. Add `sepay` to `paymug.config.json`.
4. Run `npm test` from the Paymug folder. It runs the tests here too.

The tests need Paymug's plugin kit, so they do not run from this repository alone.

The code may import only `@paymug/plugin-sdk`, `node:crypto` and its own files.

## Licence

Apache 2.0, see [LICENSE](LICENSE).
