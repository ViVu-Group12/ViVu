# Account UI: exact Figma source alignment

User requested exact Figma UI,24 November2026, then explicitly limited scope to
login/signup for the current account feature. Source file gtDCIwVgmYKBV4n7dkmb7D;
[A5 Sign In](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=51-354)
and [A6 Sign Up](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=51-448).
Read high-fidelity context and reference screenshots through the connected Figma
integration. Group/Expenses and other page frames are outside this request.

## Visual contract

1440x900 reference: photo panel620x900; cream right panel820px. Use the exact supplied
background image and SVG assets locally, never exported full-screen images as UI.
Brand content: horizontal56px, top40px, bottom44px; original logo28px and26px wordmark;
three flex-separated regions. Black44% readability scrim, using the source fill fallback as rendered. Original headline/copy, signup
highlights, login sample-trip panel and signup discovery panel.

Login card: x804,y202,width452px,padding36px horizontal/34px vertical,gap16px.
Signup card: x792,y167,width476px,padding34px horizontal/28px vertical,gap13px.
Both: white,18px radius,subtle#e2e6e3 border,12/32px green shadow. Right utility68px
high,40px horizontal. Google button above email divider and fields.
Playfair Display700 for26px logo and30px/38px headings; Plus Jakarta Sans400/500/600
for12px/16px small text,14px/20px fields/buttons and16px/24px hero paragraphs.
Use existing installed font packages; add weight700 imports. No Tailwind/new stack.

## Existing behavior and intentional adaptations

Keep approved email-first signup: email -> code -> name/password -> explicit login.
The original all-fields-at-once signup is a visual reference, not authorization to
store credentials before verification. Initial signup/code screens use the same card
system; final credentials screen follows A6 layout. Keep display-name semantics and
15-128 Unicode password rule with uppercase,digit,symbol; any meter shows requirement
completion, not an invented strength/security claim. Keep unchecked Remember me
by default and its approved30-day option. Empty inputs never contain sample credentials.

Terms acceptance, legal policy content and password reset are outside the approved
feature. Do not fabricate policy URLs, consent storage or a working reset flow. Note
these source-design omissions explicitly in final evidence; email/code recovery
remains functional. Google availability remains real; disabled configuration is
visibly indicated. Back to Home uses the existing root route, without inventing a
new public homepage. Preserve session restoration, errors, retries and Trip behavior.

## Responsive and accessibility

Keep native form labels, keyboard order, visible focus, password visibility button,
status/alert messages and duplicate-submit prevention. Adapt fixed reference geometry
to natural page flow on short/narrow viewports; no horizontal overflow. At mobile,
compact the brand panel and retain the complete usable form. Scope new CSS to auth
so signed-in Trip styling is preserved. Keep the actual.env unchanged and ignored.

Asset audit: the supplied21c80.png URL returns a640x896 JPEG, byte-identical to
src/assets/auth-background.jpg (170683 bytes), so reuse that exact existing source.
All eight SVGs are downloaded unchanged into src/assets/auth with native root sizes.
AuthBrand.tsx owns only the photo/logo/editorial panels; AccountCard keeps form state.
