# Gmail and Google sign-in configuration

Code integration and simulated-provider tests are distinct from live activation.
No live recipient was emailed and no Google consent flow is claimed by this rebuild.
Use an existing authorized Gmail sender; a new mailbox/paid Workspace subscription
is not required by the code. Account credentials, consent and recovery settings
must be managed by their owner, outside Git and chat.

## Email sender

The default local mode is preview, explicitly labeled in the verification screen.
For real delivery set MAIL_MODE=gmail in ignored .env.rebuild. Configure the owner
sender in .env or .env.rebuild using GMAIL and GMAIL_PASSWORD (an owner-issued App
Password, not an ordinary account password). SMTP_USER/SMTP_APP_PASSWORD are aliases.
Alternatively configure SMTP_USER, SMTP_CLIENT_ID, SMTP_CLIENT_SECRET and
SMTP_REFRESH_TOKEN for OAuth2. The adapter uses smtp.gmail.com:465 with TLS.
Never use VITE_ variables for credentials. Restart the API after changing settings.

Google documents App Password eligibility and its two-step-verification prerequisite
in [Account Help](https://support.google.com/accounts/answer/185833); availability
can depend on account policies. See also [Nodemailer Gmail guidance](https://nodemailer.com/usage/using-gmail/).
No new provider account or consent setting is created automatically by this repository.

No User/password is created on failed/unfinished signup delivery. Resend obeys a 60-second
cooldown and five dispatch attempts per rolling hour, including failed attempts.
Only the current successfully accepted challenge can verify the account. SMTP
acceptance does not prove inbox receipt; a live check must observe the recipient inbox.

## Google client

Configure an owner-controlled Google OAuth web client. Put GOOGLE_CLIENT_ID and
GOOGLE_CLIENT_SECRET in ignored configuration. For the default local origin, the
exact callback is http://127.0.0.1:5173/api/v1/auth/google/callback. Production needs
its own exact HTTPS origin/callback. The Google button reports configured availability;
that is not proof a configured client is valid or consent has completed.

The server requests openid/email/profile, uses authorization code with PKCE, state,
nonce and independent browser binding, and validates signed ID-token claims through
the official library. Stable subject identifies returning accounts; an email match
never links or verifies an existing password account. Use its existing sign-in
method on collision. Account linking and adding a password to a Google-only account
are outside this increment.

Reference: [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).
Automated signed-token/callback fixtures do not contact Google or certify live consent.
