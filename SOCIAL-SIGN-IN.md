# Configure social sign-in

Run `npm run db:migrate` to install the account-link and sign-in attempt tables. Keep the provider credentials in `.env.local` for development or in the deployment's environment settings. Use the same database across app instances.

## Google

Create a **Web application** OAuth client in Google Auth Platform and configure the consent screen. For an app in testing, add the Google accounts you will use to its test-user list.

Register the exact callback `http://localhost:3000/api/auth/google/callback` for local testing. For your deployed site, register `https://YOUR-DOMAIN/api/auth/google/callback` and set `APP_BASE_URL` to that HTTPS origin. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then restart Daily.

To keep an existing phone-based account and its orders or restaurant approval, sign into that account first and choose **Link Google account** in Account Settings or the restaurant dashboard. Google sign-in on its own creates a separate account when the Google identity is new. A new restaurant account follows the existing admin approval process.

## Truecaller

Register a **Web** app in the Truecaller developer console with the deployment’s public domain and the HTTPS callback `https://YOUR-DOMAIN/api/auth/truecaller/callback`. Keep `APP_BASE_URL` set to that origin and add the Web app's partner key as `TRUECALLER_PARTNER_KEY`.

On an Android device with Truecaller signed in, choose **Sign in with Truecaller**, open the app from the next button, and approve the request. Daily uses the verified Indian phone number to find or create an account for the role chosen on the sign-in page. Android users can also continue with Daily’s phone verification.

- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
- [Truecaller Web app key and callback](https://docs.truecaller.com/truecaller-sdk/mobile-websites/generating-app-key)
- [Truecaller mobile web support](https://docs.truecaller.com/truecaller-sdk/faqs/mobile-web-sdk)
